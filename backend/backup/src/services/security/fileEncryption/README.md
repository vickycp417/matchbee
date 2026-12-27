# File Encryption Service

This module provides military-grade file encryption capabilities for the dating application, ensuring that all uploaded media files are encrypted at rest and securely managed throughout their lifecycle.

## Features

- **AES-256-GCM Encryption**: Military-grade encryption for all file data
- **Integrity Verification**: SHA-256 checksums to detect file corruption
- **Secure Key Management**: Automatic key rotation and secure storage
- **Memory Efficient**: Chunked processing for large files
- **Access Control**: Fine-grained permissions and audit logging
- **Secure Deletion**: Proper memory wiping and secure file removal

## Components

### FileEncryptionService

Core encryption service that handles file encryption/decryption operations.

```typescript
import { FileEncryptionService } from '../services/security/fileEncryption';

const encryptionService = new FileEncryptionService();

// Encrypt a file
const encryptedFile = await encryptionService.encryptFile(
  fileBuffer,
  'photo.jpg',
  'image/jpeg'
);

// Decrypt a file
const decryptedFile = await encryptionService.decryptFile(encryptedFile);
```

### EncryptedFileStorageService

Handles secure storage and retrieval of encrypted files on disk.

```typescript
import { EncryptedFileStorageService } from '../services/security/fileEncryption';

const storageService = new EncryptedFileStorageService();

// Store an encrypted file
const storedFile = await storageService.storeEncryptedFile(
  fileBuffer,
  'photo.jpg',
  'image/jpeg',
  'user123'
);

// Retrieve and decrypt a file
const { data, metadata } = await storageService.retrieveDecryptedFile(storedFile.fileId);
```

### SecureFileRetrievalService

Provides secure file serving with authentication and authorization.

```typescript
import { SecureFileRetrievalService } from '../services/security/fileEncryption';

const retrievalService = new SecureFileRetrievalService();

// Serve a file with access control
await retrievalService.serveFile(fileId, req, res, {
  requireAuth: true,
  allowedUsers: ['user123'],
  maxAge: 3600
});
```

### EncryptedFileUploadMiddleware

Express middleware for handling encrypted file uploads.

```typescript
import { encryptedImageUpload, encryptedVoiceUpload } from '../middleware/encryptedFileUpload';

// Use in routes
router.post('/upload-image', encryptedImageUpload.single('image'), (req, res) => {
  // File is automatically encrypted and stored
  // Access via req.encryptedFile
  const { fileId, originalName, mimeType, size } = req.encryptedFile;
  
  res.json({ success: true, fileId });
});
```

## Usage Examples

### Basic File Upload with Encryption

```typescript
// Route handler
router.post('/upload', encryptedImageUpload.single('file'), async (req, res) => {
  if (!req.encryptedFile) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const { fileId, originalName, mimeType, size } = req.encryptedFile;
  
  // Save file reference to database
  await saveFileReference({
    fileId,
    originalName,
    mimeType,
    size,
    userId: req.user.id
  });

  res.json({ 
    success: true, 
    fileId,
    message: 'File uploaded and encrypted successfully' 
  });
});
```

### Serving Encrypted Files

```typescript
// Route handler for file serving
router.get('/files/:fileId', authMiddleware, async (req, res) => {
  const retrievalService = new SecureFileRetrievalService();
  
  await retrievalService.serveFile(req.params.fileId, req, res, {
    requireAuth: true,
    maxAge: 3600, // 1 hour cache
    downloadMode: req.query.download === 'true'
  });
});
```

### Multiple File Upload

```typescript
router.post('/upload-multiple', encryptedMediaUpload.array('files', 5), async (req, res) => {
  if (!req.encryptedFiles || req.encryptedFiles.length === 0) {
    return res.status(400).json({ error: 'No files uploaded' });
  }

  const fileIds = req.encryptedFiles.map(file => file.fileId);
  
  // Save file references to database
  for (const file of req.encryptedFiles) {
    await saveFileReference({
      fileId: file.fileId,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      userId: req.user.id
    });
  }

  res.json({ 
    success: true, 
    fileIds,
    count: req.encryptedFiles.length 
  });
});
```

## Configuration

### Environment Variables

```bash
# Master encryption key (base64 encoded)
MASTER_ENCRYPTION_KEY=your-base64-encoded-master-key

# File storage directory
ENCRYPTED_FILES_DIR=/path/to/encrypted/files

# Maximum file size (bytes)
MAX_FILE_SIZE=52428800  # 50MB
```

### Storage Configuration

```typescript
const storageService = new EncryptedFileStorageService({
  baseDirectory: '/secure/uploads',
  maxFileSize: 50 * 1024 * 1024, // 50MB
  createDirectories: true
});
```

### Upload Middleware Configuration

```typescript
const customUpload = new EncryptedFileUploadMiddleware({
  maxFileSize: 10 * 1024 * 1024, // 10MB
  allowedMimeTypes: ['image/jpeg', 'image/png'],
  maxFiles: 5
});
```

## Security Features

### Encryption Details

- **Algorithm**: AES-256-GCM (Galois/Counter Mode)
- **Key Size**: 256 bits
- **IV Size**: 96 bits (12 bytes)
- **Tag Size**: 128 bits (16 bytes)
- **Key Rotation**: Automatic every 90 days

### Access Control

- **Authentication**: Required for all file operations
- **Authorization**: User-based and role-based access control
- **Audit Logging**: All file access and operations are logged
- **IP Restrictions**: Optional IP-based access control

### File Integrity

- **Checksums**: SHA-256 hash verification
- **Tamper Detection**: Automatic integrity validation
- **Corruption Recovery**: Failed integrity checks prevent file serving

## API Endpoints

### File Upload
- `POST /api/files/upload` - Upload and encrypt a single file
- `POST /api/files/upload-multiple` - Upload and encrypt multiple files

### File Access
- `GET /api/files/:fileId` - Serve an encrypted file
- `GET /api/files/:fileId/info` - Get file metadata
- `GET /api/files/:fileId?download=true` - Force download mode

### File Management
- `DELETE /api/files/:fileId` - Delete an encrypted file
- `POST /api/files/:fileId/validate` - Validate file integrity

## Error Handling

The service provides comprehensive error handling:

```typescript
try {
  const encryptedFile = await encryptionService.encryptFile(buffer, name, type);
} catch (error) {
  if (error.message.includes('Cannot encrypt empty file')) {
    // Handle empty file error
  } else if (error.message.includes('Encryption key not found')) {
    // Handle key management error
  } else {
    // Handle general encryption error
  }
}
```

## Performance Considerations

### Memory Usage
- Files are processed in 64KB chunks for memory efficiency
- Original file buffers are securely wiped after encryption
- Streaming support for large files

### Storage Optimization
- Files are organized in subdirectories for better filesystem performance
- Metadata is stored separately for quick access
- Automatic cleanup of expired files

### Caching
- Encryption keys are cached in memory for performance
- File metadata caching for frequently accessed files
- HTTP cache headers for client-side caching

## Monitoring and Maintenance

### Key Rotation
```typescript
const keyManager = new KeyManagementService();

// Check keys that need rotation
const keysToRotate = await keyManager.getKeysForRotation();

// Perform key rotation
await keyManager.rotateKeys();
```

### Storage Cleanup
```typescript
const storageService = new EncryptedFileStorageService();

// Get storage statistics
const stats = await storageService.getStorageStats();

// Clean up old files (implement based on retention policy)
```

### Health Checks
```typescript
// Validate file integrity
const isValid = await storageService.validateFileIntegrity(fileId);

// Check key management health
const keyStats = await keyManager.getKeyStatistics();
```

## Migration from Unencrypted Storage

To migrate existing unencrypted files:

1. **Backup existing files**
2. **Encrypt existing files** using the migration script
3. **Update database references** to use new file IDs
4. **Test file retrieval** thoroughly
5. **Remove old unencrypted files** after verification

```typescript
// Example migration script
async function migrateFile(oldFilePath: string, userId: string) {
  const fileBuffer = await fs.readFile(oldFilePath);
  const fileName = path.basename(oldFilePath);
  const mimeType = mime.lookup(fileName) || 'application/octet-stream';
  
  const storedFile = await storageService.storeEncryptedFile(
    fileBuffer,
    fileName,
    mimeType,
    userId
  );
  
  return storedFile.fileId;
}
```

## Testing

The module includes comprehensive tests for all components:

```bash
# Run encryption service tests
npm test -- --testPathPattern=fileEncryption

# Run integration tests
npm test -- --testPathPattern=fileUpload.integration
```

## Troubleshooting

### Common Issues

1. **File not found errors**: Check file ID format and storage directory permissions
2. **Decryption failures**: Verify key availability and file integrity
3. **Upload failures**: Check file size limits and MIME type restrictions
4. **Performance issues**: Monitor memory usage and consider chunking for large files

### Debug Mode

Enable debug logging:

```typescript
process.env.DEBUG_FILE_ENCRYPTION = 'true';
```

This implementation provides enterprise-grade security for file storage while maintaining performance and usability.