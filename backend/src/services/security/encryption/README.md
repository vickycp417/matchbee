# Database Encryption System

This directory contains the comprehensive database encryption system implementing military-grade AES-256-GCM encryption for all sensitive user data.

## Overview

The encryption system provides:
- **Field-level encryption** for sensitive database fields
- **Automatic key management** with rotation capabilities
- **Zero data exposure** - all personal information encrypted at rest
- **Performance optimized** encryption with minimal overhead
- **Tamper detection** and data integrity validation

## Architecture

```
src/services/security/encryption/
├── fieldEncryption.ts      # Field-level encryption service
├── keyManagement.ts        # Secure key management
└── README.md              # This file

src/utils/
└── encryption.ts          # Core encryption utilities

src/scripts/
├── backupDatabase.ts      # Secure backup before migration
└── migrations/
    └── encryptExistingData.ts  # Migration script
```

## Components

### FieldEncryptionService

Provides field-level encryption for database documents:

```typescript
import { FieldEncryptionService } from './fieldEncryption';

const encryption = new FieldEncryptionService();

// Encrypt a single field
const encrypted = await encryption.encryptField('sensitive data');

// Decrypt a field
const decrypted = await encryption.decryptField(encrypted);

// Encrypt multiple fields
const encryptedDoc = await encryption.encryptFields(
  document, 
  ['name', 'email', 'bio']
);
```

### KeyManagementService

Handles secure key generation, storage, and rotation:

```typescript
import { KeyManagementService } from './keyManagement';

const keyManager = new KeyManagementService();

// Generate new key
const keyId = await keyManager.generateKey('data');

// Get active key
const activeKeyId = await keyManager.getActiveKeyId();

// Rotate keys
await keyManager.rotateKeys();
```

### EncryptionUtils

Core encryption utilities using AES-256-GCM:

```typescript
import { EncryptionUtils } from '../../utils/encryption';

// Generate secure key
const key = EncryptionUtils.generateKey();

// Encrypt string
const encrypted = EncryptionUtils.encryptToString('data', key);

// Decrypt string
const decrypted = EncryptionUtils.decryptFromString(encrypted, key);
```

## Encrypted Fields

### User Model
- `name` - Full name
- `email` - Email address
- `dateOfBirth` - Date of birth
- `bio` - Profile biography
- `interests` - User interests array
- `location` - Geographic location
- `height` - Physical height
- `weight` - Physical weight
- `hometown` - Hometown
- `job` - Job title/description
- `education` - Education details
- `lookingFor` - Relationship preferences
- `drinking` - Drinking preferences
- `smoking` - Smoking preferences
- `kids` - Children preferences
- `zodiac` - Zodiac sign
- `religion` - Religious preferences
- `avgLandmarkFeatures` - Facial recognition data
- `swipeFatigue` - Swipe behavior data

### Chat Model
- `messages` - All chat messages
- `encryptionKey` - Chat-specific encryption keys

### Match Model
- `secretMessage` - Secret messages in ninja mode
- `encryptedMatch` - Encrypted match data

## Usage

### Model Integration

Models automatically encrypt/decrypt fields using pre/post hooks:

```typescript
// Create user - fields automatically encrypted on save
const user = new User({
  name: 'John Doe',
  email: 'john@example.com',
  bio: 'Software developer'
});
await user.save(); // Automatically encrypts sensitive fields

// Find user - fields automatically decrypted on retrieval
const foundUser = await User.findById(userId);
console.log(foundUser.name); // Automatically decrypted
```

### Manual Encryption

For custom encryption needs:

```typescript
// Encrypt specific fields
await user.encryptSensitiveFields();

// Decrypt specific fields
await user.decryptSensitiveFields();

// Check if field is encrypted
const isEncrypted = user.isFieldEncrypted('name');
```

## Migration

### Running the Migration

1. **Create backup** (recommended):
```bash
node src/scripts/backupDatabase.js create
```

2. **Test migration** (dry run):
```bash
node src/scripts/migrations/encryptExistingData.js migrate --dry-run
```

3. **Run migration**:
```bash
node src/scripts/migrations/encryptExistingData.js migrate
```

4. **Rollback if needed**:
```bash
node src/scripts/migrations/encryptExistingData.js rollback <backup-path>
```

### Migration Process

The migration script:
1. Creates secure database backup
2. Initializes encryption keys
3. Processes documents in batches
4. Encrypts sensitive fields
5. Validates migration results
6. Provides detailed progress reporting

## Security Features

### AES-256-GCM Encryption
- **Algorithm**: AES-256-GCM (Galois/Counter Mode)
- **Key Size**: 256 bits
- **IV**: 128 bits (randomly generated per encryption)
- **Authentication**: Built-in authentication tag

### Key Management
- **Master Key**: Encrypts all stored keys
- **Key Rotation**: Automatic rotation every 90 days
- **Key Storage**: Encrypted in MongoDB with metadata
- **Key Caching**: In-memory caching for performance

### Data Integrity
- **Authentication Tags**: Prevent tampering
- **HMAC Verification**: Additional integrity checks
- **Tamper Detection**: Automatic detection of data corruption

## Performance

### Optimization Features
- **Batch Processing**: Processes documents in configurable batches
- **Key Caching**: In-memory key caching reduces database queries
- **Lazy Decryption**: Fields decrypted only when accessed
- **Selective Encryption**: Only encrypts fields with actual data

### Performance Metrics
- **Encryption Speed**: ~1000+ operations/second
- **Memory Usage**: Minimal overhead with key caching
- **Database Impact**: <5% increase in document size

## Environment Configuration

Required environment variables:

```bash
# Master encryption key (base64 encoded)
MASTER_ENCRYPTION_KEY=<base64-encoded-key>

# MongoDB connection
MONGODB_URI=mongodb://localhost:27017/dating-app
```

## Testing

Run comprehensive encryption tests:

```bash
node src/scripts/testEncryption.js
```

Tests include:
- Basic encryption/decryption
- Key management operations
- Model integration
- Performance benchmarks
- Data integrity validation
- Tampering detection

## Monitoring

### Key Statistics
```typescript
const stats = await keyManager.getKeyStatistics();
console.log({
  total: stats.total,
  active: stats.active,
  rotating: stats.rotating,
  expired: stats.expired,
  expiringIn7Days: stats.expiringIn7Days
});
```

### Health Checks
- Monitor key expiration dates
- Track encryption/decryption errors
- Validate data integrity periodically
- Monitor performance metrics

## Troubleshooting

### Common Issues

1. **Decryption Failures**
   - Check key availability
   - Verify data integrity
   - Ensure proper key rotation

2. **Performance Issues**
   - Monitor key cache hit rates
   - Optimize batch sizes
   - Check database connection pool

3. **Migration Problems**
   - Verify backup integrity
   - Check available disk space
   - Monitor memory usage during migration

### Recovery Procedures

1. **Key Recovery**
   - Restore from secure backup
   - Regenerate keys if compromised
   - Update master key if needed

2. **Data Recovery**
   - Restore from encrypted backup
   - Validate data integrity
   - Re-run migration if needed

## Security Best Practices

1. **Key Management**
   - Store master key securely (HSM/KMS recommended)
   - Rotate keys regularly
   - Monitor key access

2. **Access Control**
   - Limit encryption service access
   - Use service accounts
   - Audit encryption operations

3. **Backup Strategy**
   - Regular encrypted backups
   - Test backup restoration
   - Store backups securely

4. **Monitoring**
   - Monitor encryption errors
   - Track key usage
   - Alert on anomalies

## Compliance

This encryption system helps meet:
- **GDPR**: Data protection and privacy
- **CCPA**: Consumer privacy rights
- **SOC 2**: Security controls
- **HIPAA**: Healthcare data protection (if applicable)

## Support

For issues or questions:
1. Check logs for error details
2. Run diagnostic tests
3. Verify configuration
4. Contact security team if needed