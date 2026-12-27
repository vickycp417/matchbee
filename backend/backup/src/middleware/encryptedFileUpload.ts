import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { EncryptedFileStorageService } from '../services/security/fileEncryption';

// Extend Express Request to include encrypted file info
declare global {
  namespace Express {
    interface Request {
      encryptedFiles?: Array<{
        fileId: string;
        originalName: string;
        mimeType: string;
        size: number;
        fieldName: string;
      }>;
      encryptedFile?: {
        fileId: string;
        originalName: string;
        mimeType: string;
        size: number;
        fieldName: string;
      };
    }
  }
}

export interface EncryptedUploadOptions {
  maxFileSize?: number;
  allowedMimeTypes?: string[];
  maxFiles?: number;
  fieldName?: string;
}

/**
 * Encrypted file upload middleware that encrypts files before storage
 */
export class EncryptedFileUploadMiddleware {
  private storageService: EncryptedFileStorageService;
  private multerUpload: multer.Multer;

  constructor(options: EncryptedUploadOptions = {}) {
    this.storageService = new EncryptedFileStorageService({
      maxFileSize: options.maxFileSize || 50 * 1024 * 1024 // 50MB default
    });

    // Configure multer to use memory storage
    this.multerUpload = multer({
      storage: multer.memoryStorage(),
      fileFilter: this.createFileFilter(options.allowedMimeTypes),
      limits: {
        fileSize: options.maxFileSize || 50 * 1024 * 1024,
        files: options.maxFiles || 1
      }
    });
  }

  /**
   * Creates file filter for multer
   */
  private createFileFilter(allowedMimeTypes?: string[]) {
    return (req: any, file: Express.Multer.File, cb: any) => {
      if (allowedMimeTypes && !allowedMimeTypes.includes(file.mimetype)) {
        return cb(new Error(`Invalid file type. Allowed types: ${allowedMimeTypes.join(', ')}`), false);
      }
      cb(null, true);
    };
  }

  /**
   * Middleware for single file upload with encryption
   */
  single(fieldName: string, options: EncryptedUploadOptions = {}) {
    const upload = this.multerUpload.single(fieldName);
    
    return async (req: Request, res: Response, next: NextFunction) => {
      upload(req, res, async (err) => {
        if (err) {
          return this.handleUploadError(err, req, res, next);
        }

        if (!req.file) {
          return next();
        }

        try {
          // Get user ID from request for audit trail
          const uploadedBy = (req as any).user?.id || 'anonymous';

          // Encrypt and store the file
          const storedFile = await this.storageService.storeEncryptedFile(
            req.file.buffer,
            req.file.originalname,
            req.file.mimetype,
            uploadedBy
          );

          // Add encrypted file info to request
          req.encryptedFile = {
            fileId: storedFile.fileId,
            originalName: storedFile.metadata.originalName,
            mimeType: storedFile.metadata.mimeType,
            size: storedFile.metadata.size,
            fieldName
          };

          // Remove the original file buffer from memory for security
          delete req.file;

          next();
        } catch (error) {
          console.error('File encryption error:', error);
          return res.status(500).json({
            success: false,
            message: 'Failed to encrypt and store file'
          });
        }
      });
    };
  }

  /**
   * Middleware for multiple file upload with encryption
   */
  array(fieldName: string, maxCount: number, options: EncryptedUploadOptions = {}) {
    const upload = this.multerUpload.array(fieldName, maxCount);
    
    return async (req: Request, res: Response, next: NextFunction) => {
      upload(req, res, async (err) => {
        if (err) {
          return this.handleUploadError(err, req, res, next);
        }

        if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
          return next();
        }

        try {
          // Get user ID from request for audit trail
          const uploadedBy = (req as any).user?.id || 'anonymous';

          // Encrypt and store all files
          const encryptedFiles = await Promise.all(
            req.files.map(async (file) => {
              const storedFile = await this.storageService.storeEncryptedFile(
                file.buffer,
                file.originalname,
                file.mimetype,
                uploadedBy
              );

              return {
                fileId: storedFile.fileId,
                originalName: storedFile.metadata.originalName,
                mimeType: storedFile.metadata.mimeType,
                size: storedFile.metadata.size,
                fieldName
              };
            })
          );

          // Add encrypted files info to request
          req.encryptedFiles = encryptedFiles;

          // Remove the original file buffers from memory for security
          delete req.files;

          next();
        } catch (error) {
          console.error('File encryption error:', error);
          return res.status(500).json({
            success: false,
            message: 'Failed to encrypt and store files'
          });
        }
      });
    };
  }

  /**
   * Middleware for multiple fields with files
   */
  fields(fields: Array<{ name: string; maxCount?: number }>, options: EncryptedUploadOptions = {}) {
    const upload = this.multerUpload.fields(fields);
    
    return async (req: Request, res: Response, next: NextFunction) => {
      upload(req, res, async (err) => {
        if (err) {
          return this.handleUploadError(err, req, res, next);
        }

        if (!req.files || typeof req.files !== 'object') {
          return next();
        }

        try {
          // Get user ID from request for audit trail
          const uploadedBy = (req as any).user?.id || 'anonymous';

          const encryptedFiles: Array<{
            fileId: string;
            originalName: string;
            mimeType: string;
            size: number;
            fieldName: string;
          }> = [];

          // Process files from all fields
          for (const [fieldName, files] of Object.entries(req.files)) {
            if (Array.isArray(files)) {
              for (const file of files) {
                const storedFile = await this.storageService.storeEncryptedFile(
                  file.buffer,
                  file.originalname,
                  file.mimetype,
                  uploadedBy
                );

                encryptedFiles.push({
                  fileId: storedFile.fileId,
                  originalName: storedFile.metadata.originalName,
                  mimeType: storedFile.metadata.mimeType,
                  size: storedFile.metadata.size,
                  fieldName
                });
              }
            }
          }

          // Add encrypted files info to request
          req.encryptedFiles = encryptedFiles;

          // Remove the original file buffers from memory for security
          delete req.files;

          next();
        } catch (error) {
          console.error('File encryption error:', error);
          return res.status(500).json({
            success: false,
            message: 'Failed to encrypt and store files'
          });
        }
      });
    };
  }

  /**
   * Handle upload errors
   */
  private handleUploadError(error: any, req: Request, res: Response, next: NextFunction) {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File too large. Maximum size exceeded.'
        });
      }
      if (error.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: 'Too many files. Maximum file count exceeded.'
        });
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          success: false,
          message: 'Unexpected file field.'
        });
      }
    }

    if (error.message.includes('Invalid file type')) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    console.error('Upload error:', error);
    return res.status(500).json({
      success: false,
      message: 'File upload failed'
    });
  }
}

// Create default instances for common use cases
const defaultUpload = new EncryptedFileUploadMiddleware();

// Image upload middleware
export const encryptedImageUpload = new EncryptedFileUploadMiddleware({
  maxFileSize: 10 * 1024 * 1024, // 10MB
  allowedMimeTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
});

// Voice message upload middleware
export const encryptedVoiceUpload = new EncryptedFileUploadMiddleware({
  maxFileSize: 25 * 1024 * 1024, // 25MB
  allowedMimeTypes: [
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg',
    'audio/m4a', 'audio/aac', 'audio/webm'
  ]
});

// General media upload middleware
export const encryptedMediaUpload = new EncryptedFileUploadMiddleware({
  maxFileSize: 50 * 1024 * 1024, // 50MB
  allowedMimeTypes: [
    // Images
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
    // Audio
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg',
    'audio/m4a', 'audio/aac', 'audio/webm',
    // Video (if needed)
    'video/mp4', 'video/webm', 'video/ogg'
  ]
});

export default defaultUpload;