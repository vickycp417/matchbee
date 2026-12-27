import fs from 'fs/promises';
import path from 'path';
import { FileEncryptionService, EncryptedFile } from './fileEncryptionService';

export interface StoredEncryptedFile {
  fileId: string;
  filePath: string;
  metadata: {
    originalName: string;
    mimeType: string;
    size: number;
    keyId: string;
    checksum: string;
    uploadedAt: Date;
    uploadedBy?: string;
  };
}

export interface FileStorageOptions {
  baseDirectory?: string;
  createDirectories?: boolean;
  maxFileSize?: number;
}

/**
 * Secure encrypted file storage service
 * Handles storage and retrieval of encrypted files with metadata
 */
export class EncryptedFileStorageService {
  private encryptionService: FileEncryptionService;
  private baseDirectory: string;
  private maxFileSize: number;

  constructor(options: FileStorageOptions = {}) {
    this.encryptionService = new FileEncryptionService();
    this.baseDirectory = options.baseDirectory || path.join(process.cwd(), 'uploads', 'encrypted');
    this.maxFileSize = options.maxFileSize || 50 * 1024 * 1024; // 50MB default
    
    if (options.createDirectories !== false) {
      this.ensureDirectoryExists();
    }
  }

  /**
   * Stores an encrypted file to disk
   */
  async storeEncryptedFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    uploadedBy?: string
  ): Promise<StoredEncryptedFile> {
    if (fileBuffer.length > this.maxFileSize) {
      throw new Error(`File size exceeds maximum allowed size of ${this.maxFileSize} bytes`);
    }

    // Encrypt the file
    const encryptedFile = await this.encryptionService.encryptFile(
      fileBuffer,
      originalName,
      mimeType
    );

    // Generate secure file ID and path
    const fileId = this.encryptionService.generateSecureFileId();
    const filePath = this.generateFilePath(fileId);

    // Create directory structure if needed
    await this.ensureDirectoryExists(path.dirname(filePath));

    // Store encrypted file data
    const fileData = this.serializeEncryptedFile(encryptedFile);
    await fs.writeFile(filePath, fileData);

    // Create metadata
    const storedFile: StoredEncryptedFile = {
      fileId,
      filePath,
      metadata: {
        originalName: encryptedFile.originalName,
        mimeType: encryptedFile.mimeType,
        size: encryptedFile.size,
        keyId: encryptedFile.keyId,
        checksum: encryptedFile.checksum,
        uploadedAt: new Date(),
        uploadedBy
      }
    };

    // Store metadata separately
    await this.storeMetadata(fileId, storedFile.metadata);

    // Securely wipe the original buffer
    this.encryptionService.secureWipe(fileBuffer);

    return storedFile;
  }

  /**
   * Retrieves and decrypts a file from storage
   */
  async retrieveDecryptedFile(fileId: string): Promise<{
    data: Buffer;
    metadata: StoredEncryptedFile['metadata'];
  }> {
    const filePath = this.generateFilePath(fileId);
    const metadataPath = this.generateMetadataPath(fileId);

    // Check if file exists
    try {
      await fs.access(filePath);
      await fs.access(metadataPath);
    } catch {
      throw new Error(`File not found: ${fileId}`);
    }

    // Load encrypted file data
    const fileData = await fs.readFile(filePath);
    const encryptedFile = this.deserializeEncryptedFile(fileData);

    // Load metadata
    const metadata = await this.loadMetadata(fileId);

    // Decrypt the file
    const decryptedFile = await this.encryptionService.decryptFile(encryptedFile);

    return {
      data: decryptedFile.data,
      metadata
    };
  }

  /**
   * Gets file metadata without decrypting the file
   */
  async getFileMetadata(fileId: string): Promise<StoredEncryptedFile['metadata']> {
    return await this.loadMetadata(fileId);
  }

  /**
   * Deletes an encrypted file and its metadata
   */
  async deleteFile(fileId: string): Promise<void> {
    const filePath = this.generateFilePath(fileId);
    const metadataPath = this.generateMetadataPath(fileId);

    try {
      // Delete file and metadata
      await Promise.all([
        fs.unlink(filePath).catch(() => {}), // Ignore if file doesn't exist
        fs.unlink(metadataPath).catch(() => {}) // Ignore if metadata doesn't exist
      ]);
    } catch (error) {
      console.error(`Error deleting file ${fileId}:`, error);
      throw new Error(`Failed to delete file: ${fileId}`);
    }
  }

  /**
   * Validates file integrity
   */
  async validateFileIntegrity(fileId: string): Promise<boolean> {
    try {
      const filePath = this.generateFilePath(fileId);
      const fileData = await fs.readFile(filePath);
      const encryptedFile = this.deserializeEncryptedFile(fileData);
      
      return await this.encryptionService.validateFileIntegrity(encryptedFile);
    } catch {
      return false;
    }
  }

  /**
   * Lists all stored files with metadata
   */
  async listFiles(limit: number = 100, offset: number = 0): Promise<{
    files: Array<{ fileId: string; metadata: StoredEncryptedFile['metadata'] }>;
    total: number;
  }> {
    try {
      const files = await fs.readdir(this.baseDirectory);
      const metadataFiles = files.filter(f => f.endsWith('.metadata.json'));
      
      const total = metadataFiles.length;
      const paginatedFiles = metadataFiles.slice(offset, offset + limit);
      
      const fileList = await Promise.all(
        paginatedFiles.map(async (metadataFile) => {
          const fileId = metadataFile.replace('.metadata.json', '');
          const metadata = await this.loadMetadata(fileId);
          return { fileId, metadata };
        })
      );

      return { files: fileList, total };
    } catch {
      return { files: [], total: 0 };
    }
  }

  /**
   * Re-encrypts a file with a new key (for key rotation)
   */
  async reencryptFile(fileId: string, newKeyId: string): Promise<void> {
    const filePath = this.generateFilePath(fileId);
    
    // Load current encrypted file
    const fileData = await fs.readFile(filePath);
    const encryptedFile = this.deserializeEncryptedFile(fileData);
    
    // Re-encrypt with new key
    const reencryptedFile = await this.encryptionService.reencryptFile(encryptedFile, newKeyId);
    
    // Store re-encrypted file
    const newFileData = this.serializeEncryptedFile(reencryptedFile);
    await fs.writeFile(filePath, newFileData);
    
    // Update metadata
    const metadata = await this.loadMetadata(fileId);
    metadata.keyId = newKeyId;
    await this.storeMetadata(fileId, metadata);
  }

  /**
   * Generates file path for storage
   */
  private generateFilePath(fileId: string): string {
    // Create subdirectories based on file ID for better organization
    const subDir1 = fileId.substring(0, 2);
    const subDir2 = fileId.substring(2, 4);
    return path.join(this.baseDirectory, subDir1, subDir2, `${fileId}.enc`);
  }

  /**
   * Generates metadata file path
   */
  private generateMetadataPath(fileId: string): string {
    const subDir1 = fileId.substring(0, 2);
    const subDir2 = fileId.substring(2, 4);
    return path.join(this.baseDirectory, subDir1, subDir2, `${fileId}.metadata.json`);
  }

  /**
   * Ensures directory exists
   */
  private async ensureDirectoryExists(dirPath?: string): Promise<void> {
    const targetPath = dirPath || this.baseDirectory;
    try {
      await fs.mkdir(targetPath, { recursive: true });
    } catch (error) {
      // Directory might already exist, ignore error
    }
  }

  /**
   * Serializes encrypted file for storage
   */
  private serializeEncryptedFile(encryptedFile: EncryptedFile): Buffer {
    const metadata = {
      keyId: encryptedFile.keyId,
      iv: encryptedFile.iv,
      tag: encryptedFile.tag,
      originalName: encryptedFile.originalName,
      mimeType: encryptedFile.mimeType,
      size: encryptedFile.size,
      checksum: encryptedFile.checksum
    };

    const metadataBuffer = Buffer.from(JSON.stringify(metadata), 'utf8');
    const metadataLength = Buffer.alloc(4);
    metadataLength.writeUInt32BE(metadataBuffer.length, 0);

    return Buffer.concat([metadataLength, metadataBuffer, encryptedFile.encryptedData]);
  }

  /**
   * Deserializes encrypted file from storage
   */
  private deserializeEncryptedFile(fileData: Buffer): EncryptedFile {
    const metadataLength = fileData.readUInt32BE(0);
    const metadataBuffer = fileData.subarray(4, 4 + metadataLength);
    const encryptedData = fileData.subarray(4 + metadataLength);

    const metadata = JSON.parse(metadataBuffer.toString('utf8'));

    return {
      encryptedData,
      keyId: metadata.keyId,
      iv: metadata.iv,
      tag: metadata.tag,
      originalName: metadata.originalName,
      mimeType: metadata.mimeType,
      size: metadata.size,
      checksum: metadata.checksum
    };
  }

  /**
   * Stores file metadata
   */
  private async storeMetadata(fileId: string, metadata: StoredEncryptedFile['metadata']): Promise<void> {
    const metadataPath = this.generateMetadataPath(fileId);
    await this.ensureDirectoryExists(path.dirname(metadataPath));
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
  }

  /**
   * Loads file metadata
   */
  private async loadMetadata(fileId: string): Promise<StoredEncryptedFile['metadata']> {
    const metadataPath = this.generateMetadataPath(fileId);
    const metadataContent = await fs.readFile(metadataPath, 'utf8');
    const metadata = JSON.parse(metadataContent);
    
    // Convert date strings back to Date objects
    metadata.uploadedAt = new Date(metadata.uploadedAt);
    
    return metadata;
  }

  /**
   * Gets storage statistics
   */
  async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    oldestFile: Date | null;
    newestFile: Date | null;
  }> {
    try {
      const { files } = await this.listFiles(1000); // Get up to 1000 files for stats
      
      if (files.length === 0) {
        return {
          totalFiles: 0,
          totalSize: 0,
          oldestFile: null,
          newestFile: null
        };
      }

      const totalSize = files.reduce((sum, file) => sum + file.metadata.size, 0);
      const dates = files.map(file => file.metadata.uploadedAt);
      const oldestFile = new Date(Math.min(...dates.map(d => d.getTime())));
      const newestFile = new Date(Math.max(...dates.map(d => d.getTime())));

      return {
        totalFiles: files.length,
        totalSize,
        oldestFile,
        newestFile
      };
    } catch {
      return {
        totalFiles: 0,
        totalSize: 0,
        oldestFile: null,
        newestFile: null
      };
    }
  }
}

export default EncryptedFileStorageService;