import { Router, Request, Response } from 'express';
import { SecureFileRetrievalService } from '../services/security/fileEncryption';
import authMiddleware from '../middleware/auth';
import { apiEncryptionMiddleware, addEncryptionHeaders } from '../middleware/security/apiEncryptionMiddleware';

const router = Router();
const fileRetrievalService = new SecureFileRetrievalService();

// Apply API encryption middleware to secure file routes
router.use(apiEncryptionMiddleware({
  enabled: true,
  encryptResponses: true,
  encryptRequests: true,
  skipRoutes: [], // Encrypt all secure file routes
  skipMethods: ['OPTIONS']
}));

// Add encryption headers
router.use(addEncryptionHeaders());

/**
 * GET /api/files/:fileId
 * Serves an encrypted file with proper authentication and authorization
 */
router.get('/:fileId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { fileId } = req.params;
    const { download } = req.query;

    await fileRetrievalService.serveFile(fileId, req, res, {
      requireAuth: true,
      downloadMode: download === 'true',
      maxAge: 3600 // 1 hour cache
    });
  } catch (error) {
    console.error('Error serving file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to serve file'
    });
  }
});

/**
 * GET /api/files/:fileId/info
 * Gets file metadata without serving the actual file content
 */
router.get('/:fileId/info', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { fileId } = req.params;
    const userId = (req as any).user?.id;

    const context = {
      userId,
      userRole: (req as any).user?.role,
      ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      requestId: (req as any).requestId || 'unknown'
    };

    const fileInfo = await fileRetrievalService.getFileInfo(fileId, context, {
      requireAuth: true
    });

    if (!fileInfo) {
      return res.status(404).json({
        success: false,
        message: 'File not found or access denied'
      });
    }

    res.json({
      success: true,
      data: fileInfo
    });
  } catch (error) {
    console.error('Error getting file info:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get file information'
    });
  }
});

/**
 * DELETE /api/files/:fileId
 * Deletes an encrypted file with proper authorization
 */
router.delete('/:fileId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { fileId } = req.params;
    const userId = (req as any).user?.id;

    const context = {
      userId,
      userRole: (req as any).user?.role,
      ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      requestId: (req as any).requestId || 'unknown'
    };

    const deleted = await fileRetrievalService.deleteFile(fileId, context, {
      requireAuth: true,
      allowedUsers: [userId] // Users can only delete their own files unless admin
    });

    if (!deleted) {
      return res.status(403).json({
        success: false,
        message: 'Access denied or file not found'
      });
    }

    res.json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete file'
    });
  }
});

/**
 * POST /api/files/:fileId/validate
 * Validates file integrity
 */
router.post('/:fileId/validate', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { fileId } = req.params;
    
    const isValid = await fileRetrievalService.validateFileIntegrity(fileId);

    res.json({
      success: true,
      data: {
        fileId,
        valid: isValid
      }
    });
  } catch (error) {
    console.error('Error validating file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to validate file'
    });
  }
});

/**
 * GET /api/files/secure/:fileId
 * Serves files using secure temporary URLs (for future implementation)
 */
router.get('/secure/:fileId', async (req: Request, res: Response) => {
  try {
    const { fileId } = req.params;
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Security token required'
      });
    }

    // TODO: Implement token validation
    // For now, redirect to regular file serving with auth
    res.redirect(`/api/files/${fileId}`);
  } catch (error) {
    console.error('Error serving secure file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to serve secure file'
    });
  }
});

export default router;