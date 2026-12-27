import { Request, Response } from 'express';
import { EncryptedFileStorageService } from './encryptedFileStorage';

export interface FileAccessOptions {
  requireAuth?: boolean;
  allowedUsers?: string[];
  allowedRoles?: string[];
  maxAge?: number; // Cache control max-age in seconds
  downloadMode?: boolean; // Force download vs inline display
}

export interface FileAccessContext {
  userId?: string;
  userRole?: string;
  ipAddress: string;
  userAgent: string;
  requestId: string;
}

/**
 * Secure file retrieval service for encrypted files
 * Handles authentication, authorization, and secure file serving
 */
export class SecureFileRetrievalService {
  private storageService: EncryptedFileStorageService;

  constructor() {
    this.storageService = new EncryptedFileStorageService();
  }

  /**
   * Serves an encrypted file with proper security headers and access control
   */
  async serveFile(
    fileId: string,
    req: Request,
    res: Response,
    options: FileAccessOptions = {}
  ): Promise<void> {
    try {
      // Create access context
      const context: FileAccessContext = {
        userId: (req as any).user?.id,
        userRole: (req as any).user?.role,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.get('User-Agent') || 'unknown',
        requestId: (req as any).requestId || 'unknown'
      };

      // Validate access permissions
      if (!this.validateAccess(context, options)) {
        return this.sendAccessDenied(res);
      }

      // Retrieve and decrypt the file
      const { data, metadata } = await this.storageService.retrieveDecryptedFile(fileId);

      // Log file access for audit trail
      this.logFileAccess(fileId, context, metadata);

      // Set security headers
      this.setSecurityHeaders(res, metadata, options);

      // Set content headers
      res.set({
        'Content-Type': metadata.mimeType,
        'Content-Length': data.length.toString(),
        'Content-Disposition': options.downloadMode 
          ? `attachment; filename="${this.sanitizeFilename(metadata.originalName)}"` 
          : `inline; filename="${this.sanitizeFilename(metadata.originalName)}"`
      });

      // Send the decrypted file data
      res.send(data);

    } catch (error) {
      console.error(`Error serving file ${fileId}:`, error);
      
      if (error instanceof Error && error.message.includes('not found')) {
        return this.sendNotFound(res);
      }
      
      return this.sendServerError(res);
    }
  }

  /**
   * Gets file metadata without serving the actual file content
   */
  async getFileInfo(
    fileId: string,
    context: FileAccessContext,
    options: FileAccessOptions = {}
  ): Promise<{
    fileId: string;
    originalName: string;
    mimeType: string;
    size: number;
    uploadedAt: Date;
    uploadedBy?: string;
  } | null> {
    try {
      // Validate access permissions
      if (!this.validateAccess(context, options)) {
        return null;
      }

      const metadata = await this.storageService.getFileMetadata(fileId);
      
      return {
        fileId,
        originalName: metadata.originalName,
        mimeType: metadata.mimeType,
        size: metadata.size,
        uploadedAt: metadata.uploadedAt,
        uploadedBy: metadata.uploadedBy
      };
    } catch {
      return null;
    }
  }

  /**
   * Validates file integrity without serving the file
   */
  async validateFileIntegrity(fileId: string): Promise<boolean> {
    try {
      return await this.storageService.validateFileIntegrity(fileId);
    } catch {
      return false;
    }
  }

  /**
   * Deletes a file with proper authorization
   */
  async deleteFile(
    fileId: string,
    context: FileAccessContext,
    options: FileAccessOptions = {}
  ): Promise<boolean> {
    try {
      // Validate delete permissions (stricter than read permissions)
      if (!this.validateDeleteAccess(context, options)) {
        return false;
      }

      await this.storageService.deleteFile(fileId);
      
      // Log file deletion for audit trail
      this.logFileDeletion(fileId, context);
      
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Creates a temporary secure URL for file access
   */
  generateSecureUrl(
    fileId: string,
    expiresIn: number = 3600, // 1 hour default
    context: FileAccessContext
  ): string {
    // Generate a secure token that includes file ID, expiration, and user context
    const payload = {
      fileId,
      expiresAt: Date.now() + (expiresIn * 1000),
      userId: context.userId,
      ipAddress: context.ipAddress
    };

    // In a real implementation, this would use JWT or similar secure token
    const token = Buffer.from(JSON.stringify(payload)).toString('base64url');
    
    return `/api/files/secure/${fileId}?token=${token}`;
  }

  /**
   * Validates access permissions
   */
  private validateAccess(context: FileAccessContext, options: FileAccessOptions): boolean {
    // Check if authentication is required
    if (options.requireAuth && !context.userId) {
      return false;
    }

    // Check allowed users
    if (options.allowedUsers && options.allowedUsers.length > 0) {
      if (!context.userId || !options.allowedUsers.includes(context.userId)) {
        return false;
      }
    }

    // Check allowed roles
    if (options.allowedRoles && options.allowedRoles.length > 0) {
      if (!context.userRole || !options.allowedRoles.includes(context.userRole)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Validates delete access permissions (stricter than read)
   */
  private validateDeleteAccess(context: FileAccessContext, options: FileAccessOptions): boolean {
    // Delete always requires authentication
    if (!context.userId) {
      return false;
    }

    // Check if user has admin role for deletion
    if (context.userRole !== 'admin' && context.userRole !== 'moderator') {
      // Only allow users to delete their own files
      if (options.allowedUsers && !options.allowedUsers.includes(context.userId)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Sets security headers for file responses
   */
  private setSecurityHeaders(
    res: Response,
    metadata: any,
    options: FileAccessOptions
  ): void {
    // Cache control
    const maxAge = options.maxAge || 3600; // 1 hour default
    res.set('Cache-Control', `private, max-age=${maxAge}`);

    // Security headers
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });

    // Content Security Policy for media files
    if (metadata.mimeType.startsWith('image/')) {
      res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'");
    } else if (metadata.mimeType.startsWith('audio/') || metadata.mimeType.startsWith('video/')) {
      res.set('Content-Security-Policy', "default-src 'none'; media-src 'self'");
    }
  }

  /**
   * Sanitizes filename for safe HTTP headers
   */
  private sanitizeFilename(filename: string): string {
    // Remove or replace potentially dangerous characters
    return filename
      .replace(/[^\w\s.-]/g, '_') // Replace special chars with underscore
      .replace(/\s+/g, '_') // Replace spaces with underscore
      .substring(0, 255); // Limit length
  }

  /**
   * Logs file access for audit trail
   */
  private logFileAccess(
    fileId: string,
    context: FileAccessContext,
    metadata: any
  ): void {
    console.log('File Access:', {
      fileId,
      originalName: metadata.originalName,
      userId: context.userId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      timestamp: new Date().toISOString(),
      requestId: context.requestId
    });
  }

  /**
   * Logs file deletion for audit trail
   */
  private logFileDeletion(fileId: string, context: FileAccessContext): void {
    console.log('File Deletion:', {
      fileId,
      userId: context.userId,
      ipAddress: context.ipAddress,
      timestamp: new Date().toISOString(),
      requestId: context.requestId
    });
  }

  /**
   * Sends access denied response
   */
  private sendAccessDenied(res: Response): void {
    res.status(403).json({
      success: false,
      message: 'Access denied'
    });
  }

  /**
   * Sends not found response
   */
  private sendNotFound(res: Response): void {
    res.status(404).json({
      success: false,
      message: 'File not found'
    });
  }

  /**
   * Sends server error response
   */
  private sendServerError(res: Response): void {
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
}

export default SecureFileRetrievalService;