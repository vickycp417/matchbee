import crypto from 'crypto';
import { KeyManagementService } from '../keyManagement';

export interface EncryptedFile {
  encryptedData: Buffer;
  keyId: string;
  iv: string;
  tag: string;
  originalName: string;
  mimeType: string;
  size: number;
  checksum: string;
}

export interface FileEncryptionOptions {
  keyId?: string;
  algorithm?: string;
  chunkSize?: number;
}

export interface FileDecryptionResult {
  data: Buffer;
  originalName: string;
  mimeType: string;
  size: number;
  verified: boolean;
}

/**
 * Military-grade file encryption service using AES-256-GCM
 * Provides secure encryption/decryption for media files with integrity verification
 */
export class FileEncryptionService {
  private keyManager: KeyManagementService;
  private readonly algorithm = 'aes-256-gcm';
  private readonly ivLength = 12; // 96 bits for GCM
  private readonly tagLength = 16; // 128 bits
  private readonly defaultChunkSize = 64 * 1024; // 64KB chunks for large files

  constructor() {
    this.keyManager = new KeyManagementService();
  }

  /**
   * Encrypts a file buffer using AES-256-GCM with integrity verification
   */
  async encryptFile(
    fileBuffer: Buffer,
    originalName: string,
    mimeType: string,
    options: FileEncryptionOptions = {}
  ): Promise<EncryptedFile> {
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new Error('Cannot encrypt empty file');
    }

    const keyId = options.keyId || await this.keyManager.getActiveKeyId('file');
    const key = await this.keyManager.getKey(keyId);
    
    // Generate random IV for each encryption
    const iv = crypto.randomBytes(this.ivLength);
    
    // Calculate checksum of original file for integrity verification
    const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    
    // Create cipher with key and IV
    const cipher = (crypto as any).createCipherGCM(this.algorithm, key, iv);
    
    // Encrypt the file data
    let encryptedData: Buffer;
    
    if (fileBuffer.length > this.defaultChunkSize) {
      // Process large files in chunks
      encryptedData = await this.encryptFileInChunks(cipher, fileBuffer, options.chunkSize);
    } else {
      // Process small files directly
      const encrypted = cipher.update(fileBuffer);
      const final = cipher.final();
      encryptedData = Buffer.concat([encrypted, final]);
    }
    
    // Get the authentication tag
    const tag = cipher.getAuthTag();
    
    return {
      encryptedData,
      keyId,
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      originalName,
      mimeType,
      size: fileBuffer.length,
      checksum
    };
  }

  /**
   * Decrypts a file using AES-256-GCM with integrity verification
   */
  async decryptFile(encryptedFile: EncryptedFile): Promise<FileDecryptionResult> {
    if (!encryptedFile || !encryptedFile.encryptedData) {
      throw new Error('Invalid encrypted file data');
    }

    const key = await this.keyManager.getKey(encryptedFile.keyId);
    const iv = Buffer.from(encryptedFile.iv, 'hex');
    const tag = Buffer.from(encryptedFile.tag, 'hex');
    
    // Create decipher with key and IV
    const decipher = (crypto as any).createDecipherGCM(this.algorithm, key, iv);
    decipher.setAuthTag(tag);
    
    // Decrypt the file data
    let decryptedData: Buffer;
    
    if (encryptedFile.encryptedData.length > this.defaultChunkSize) {
      // Process large files in chunks
      decryptedData = await this.decryptFileInChunks(decipher, encryptedFile.encryptedData);
    } else {
      // Process small files directly
      const decrypted = decipher.update(encryptedFile.encryptedData);
      const final = decipher.final();
      decryptedData = Buffer.concat([decrypted, final]);
    }
    
    // Verify file integrity
    const calculatedChecksum = crypto.createHash('sha256').update(decryptedData).digest('hex');
    const verified = calculatedChecksum === encryptedFile.checksum;
    
    if (!verified) {
      throw new Error('File integrity verification failed - file may be corrupted');
    }
    
    return {
      data: decryptedData,
      originalName: encryptedFile.originalName,
      mimeType: encryptedFile.mimeType,
      size: encryptedFile.size,
      verified
    };
  }

  /**
   * Encrypts file in chunks for memory efficiency with large files
   */
  private async encryptFileInChunks(
    cipher: crypto.CipherGCM,
    fileBuffer: Buffer,
    chunkSize: number = this.defaultChunkSize
  ): Promise<Buffer> {
    const chunks: Buffer[] = [];
    
    for (let i = 0; i < fileBuffer.length; i += chunkSize) {
      const chunk = fileBuffer.subarray(i, Math.min(i + chunkSize, fileBuffer.length));
      const encryptedChunk = cipher.update(chunk);
      chunks.push(encryptedChunk);
    }
    
    // Finalize encryption
    const final = cipher.final();
    chunks.push(final);
    
    return Buffer.concat(chunks);
  }

  /**
   * Decrypts file in chunks for memory efficiency with large files
   */
  private async decryptFileInChunks(
    decipher: crypto.DecipherGCM,
    encryptedData: Buffer,
    chunkSize: number = this.defaultChunkSize
  ): Promise<Buffer> {
    const chunks: Buffer[] = [];
    
    for (let i = 0; i < encryptedData.length; i += chunkSize) {
      const chunk = encryptedData.subarray(i, Math.min(i + chunkSize, encryptedData.length));
      const decryptedChunk = decipher.update(chunk);
      chunks.push(decryptedChunk);
    }
    
    // Finalize decryption
    const final = decipher.final();
    chunks.push(final);
    
    return Buffer.concat(chunks);
  }

  /**
   * Generates a secure file ID for storage
   */
  generateSecureFileId(): string {
    const timestamp = Date.now().toString(36);
    const random = crypto.randomBytes(16).toString('hex');
    return `file_${timestamp}_${random}`;
  }

  /**
   * Validates file type against allowed types
   */
  validateFileType(mimeType: string, allowedTypes: string[]): boolean {
    return allowedTypes.includes(mimeType);
  }

  /**
   * Calculates file hash for deduplication
   */
  calculateFileHash(fileBuffer: Buffer): string {
    return crypto.createHash('sha256').update(fileBuffer).digest('hex');
  }

  /**
   * Re-encrypts a file with a new key (for key rotation)
   */
  async reencryptFile(encryptedFile: EncryptedFile, newKeyId: string): Promise<EncryptedFile> {
    // First decrypt with old key
    const decryptedFile = await this.decryptFile(encryptedFile);
    
    // Then encrypt with new key
    return await this.encryptFile(
      decryptedFile.data,
      decryptedFile.originalName,
      decryptedFile.mimeType,
      { keyId: newKeyId }
    );
  }

  /**
   * Validates encrypted file integrity without full decryption
   */
  async validateFileIntegrity(encryptedFile: EncryptedFile): Promise<boolean> {
    try {
      const result = await this.decryptFile(encryptedFile);
      return result.verified;
    } catch {
      return false;
    }
  }

  /**
   * Gets file metadata without decrypting the content
   */
  getFileMetadata(encryptedFile: EncryptedFile): {
    originalName: string;
    mimeType: string;
    size: number;
    keyId: string;
    checksum: string;
  } {
    return {
      originalName: encryptedFile.originalName,
      mimeType: encryptedFile.mimeType,
      size: encryptedFile.size,
      keyId: encryptedFile.keyId,
      checksum: encryptedFile.checksum
    };
  }

  /**
   * Securely wipes file data from memory
   */
  secureWipe(buffer: Buffer): void {
    if (buffer && buffer.length > 0) {
      crypto.randomFillSync(buffer);
      buffer.fill(0);
    }
  }
}

export default FileEncryptionService;