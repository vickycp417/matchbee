import multer from 'multer';
import path from 'path';
import { encryptedImageUpload, encryptedVoiceUpload, encryptedMediaUpload } from './encryptedFileUpload';
import { scanningMiddleware } from './security/scanningMiddleware';

// Configure multer for file uploads
const storage = multer.memoryStorage();

// File filter for images and audio
const fileFilter = (req: any, file: Express.Multer.File, cb: any) => {
  // Allowed image types
  const imageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  
  // Allowed audio types
  const audioTypes = [
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 
    'audio/m4a', 'audio/aac', 'audio/webm'
  ];

  const allowedTypes = [...imageTypes, ...audioTypes];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`), false);
  }
};

// Create multer upload instance
export const uploadChatMedia = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for voice messages
    files: 1 // Only one file at a time
  }
});

// Specific middleware for images only
export const uploadChatImage = multer({
  storage: storage,
  fileFilter: (req: any, file: Express.Multer.File, cb: any) => {
    const imageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (imageTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for images
    files: 1
  }
});

// Specific middleware for voice messages only
export const uploadVoiceMessage = multer({
  storage: storage,
  fileFilter: (req: any, file: Express.Multer.File, cb: any) => {
    const audioTypes = [
      'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 
      'audio/m4a', 'audio/aac', 'audio/webm'
    ];
    if (audioTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only audio files are allowed'), false);
    }
  },
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB limit for voice messages
    files: 1
  }
});

// Encrypted file upload alternatives (recommended for new implementations)
export const uploadChatImageEncrypted = encryptedImageUpload.single('image');
export const uploadVoiceMessageEncrypted = encryptedVoiceUpload.single('voice');
export const uploadChatMediaEncrypted = encryptedMediaUpload.single('media');

// Enhanced upload middleware with security scanning
export const uploadChatMediaWithScanning = (userId?: string) => [
  uploadChatMedia.single('media'),
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'chat'
  })
];

export const uploadChatImageWithScanning = (userId?: string) => [
  uploadChatImage.single('image'),
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'chat'
  })
];

export const uploadVoiceMessageWithScanning = (userId?: string) => [
  uploadVoiceMessage.single('voice'),
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'chat'
  })
];

export const uploadProfileImageWithScanning = (userId?: string) => [
  uploadChatImage.single('profileImage'),
  scanningMiddleware.scanUploadedFile({
    userId,
    source: 'profile'
  })
];

// Error handling middleware
export const handleMulterError = (error: any, req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        message: 'File too large. Maximum size is 50MB for voice messages and 10MB for images.' 
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        message: 'Too many files. Only one file allowed per message.' 
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ 
        message: 'Unexpected file field. Use "media" field for file uploads.' 
      });
    }
  }
  
  if (error.message.includes('Invalid file type') || error.message.includes('Only')) {
    return res.status(400).json({ message: error.message });
  }

  // Handle security scanning errors
  if (error.code === 'MALWARE_DETECTED') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'MALWARE_DETECTED',
        message: 'File contains malware and cannot be uploaded'
      }
    });
  }

  if (error.code === 'INAPPROPRIATE_CONTENT') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'INAPPROPRIATE_CONTENT',
        message: 'Content violates community guidelines'
      }
    });
  }

  if (error.code === 'SCAN_ERROR') {
    return res.status(500).json({
      success: false,
      error: {
        code: 'SCAN_ERROR',
        message: 'File security scan failed. Please try again.'
      }
    });
  }
  
  next(error);
};