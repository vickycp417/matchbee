# User PII Encryption Implementation Guide

## Overview

This guide explains how personally identifiable information (PII) is encrypted and protected in the Dating Application database.

---

## What is PII?

Personally Identifiable Information includes:
- Email address
- Full name
- Date of birth
- Phone number
- Home address/location
- Job/employment information
- Education history
- Medical information
- Financial information
- Biometric data

---

## Encrypted PII Fields

The following fields are encrypted in the User model:

### Required PII (Always Encrypted)
- **Email** - User email address (searchable with hash)
- **Name** - User full name
- **Date of Birth** - User age information
- **Bio** - User self-description

### Optional PII (Encrypted if Provided)
- **Interests** - User interests and hobbies
- **Location** - User GPS coordinates
- **Height** - Physical attribute
- **Weight** - Physical attribute
- **Hometown** - User home location
- **Job** - Employment information
- **Education** - Educational background

### Non-PII Fields (Not Encrypted)
- Gender preferences
- Exercise preferences
- Drinking/smoking preferences
- Relationship status
- Profile pictures (stored separately)
- Timestamps

---

## Encryption Technology

### Algorithm
- **Type**: AES-256-GCM (Advanced Encryption Standard with Galois/Counter Mode)
- **Key Size**: 256-bit
- **Authentication**: AEAD (Authenticated Encryption with Associated Data)

### Key Management
- **Key Storage**: Environment variable `MESSAGE_ENCRYPTION_KEY`
- **Key Rotation**: Supported (version field tracks key version)
- **Key Backup**: Must be stored securely (AWS Secrets Manager, Azure Key Vault)

### Storage Format
```typescript
interface EncryptedPIIField {
  data: string;              // Encrypted data (base64)
  keyId: string;             // Key version identifier
  iv: string;                // Initialization vector (base64)
  tag: string;               // Authentication tag (base64)
  type: string;              // Data type indicator
  preserveFormat?: boolean;  // Whether to preserve original format
  searchable?: boolean;      // Whether field is searchable
}
```

---

## Implementation

### User Model Changes

The User model includes:

1. **Encrypted field storage**:
```typescript
email_encrypted?: EncryptedPIIField;
email_hash?: string;        // For searching

name_encrypted?: EncryptedPIIField;
dateOfBirth_encrypted?: EncryptedPIIField;
bio_encrypted?: EncryptedPIIField;
// ... other PII fields
```

2. **Encryption metadata**:
```typescript
_encryptionMetadata?: {
  version: string;           // Encryption scheme version
  encryptedAt: Date;         // When encryption occurred
  encryptedFields: string[]; // Which fields are encrypted
}
```

3. **Encryption methods**:
```typescript
encryptSensitiveFields(): Promise<void>;
decryptSensitiveFields(): Promise<void>;
isFieldEncrypted(fieldName: string): boolean;
searchByEncryptedField(fieldName: string, value: any): Promise<IUser[]>;
```

### Database Schema

```javascript
// Before encryption
{
  _id: ObjectId,
  email: "user@example.com",
  name: "John Doe",
  dateOfBirth: ISODate("1990-01-15"),
  bio: "Love hiking and coffee",
  location: {
    type: "Point",
    coordinates: [-118.2437, 34.0522]
  }
}

// After encryption
{
  _id: ObjectId,
  email_encrypted: {
    data: "AsgD8k2jN...",
    keyId: "v1",
    iv: "abcd1234...",
    tag: "xyz789..."
  },
  email_hash: "sha256_hash_of_email",
  name_encrypted: { ... },
  dateOfBirth_encrypted: { ... },
  bio_encrypted: { ... },
  location_encrypted: { ... },
  _encryptionMetadata: {
    version: "1.0",
    encryptedAt: ISODate("2024-01-31"),
    encryptedFields: ["email", "name", "dateOfBirth", "bio", "location"]
  }
}
```

---

## Setup Instructions

### 1. Generate Encryption Key

```bash
# Generate a 256-bit encryption key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Output: 0a1b2c3d4e5f... (64 hex characters)
```

### 2. Configure Environment

Add to `.env`:
```env
MESSAGE_ENCRYPTION_KEY=0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a
```

### 3. Run Migration Script

For existing users, run the migration to encrypt PII:

```bash
cd local-testing
npx ts-node migrate-encrypt-user-pii.ts
```

**Output**:
```
============================================================
USER PII ENCRYPTION MIGRATION
============================================================
Starting at: 2024-01-31T12:00:00.000Z

[Migration] Connecting to MongoDB...
[Migration] ✓ Connected to MongoDB
[Migration] Found 150 users to process
[Migration] Starting encryption process...

(1/150) Encrypting PII for user 507f1f77bcf86cd799439011...
         - Email: user1@example.com
         - Name: John Doe
         - Bio: Love hiking...

...

============================================================
MIGRATION SUMMARY
============================================================
Total Users:      150
Encrypted:        150
Skipped:          0
Errors:           0
Duration:         2345ms (2.35s)
============================================================

[Migration] ✓ PII encryption migration complete!
```

### 4. Verify Encryption

Check that encryption was successful:

```bash
# Query database directly
mongo dating-app --eval "
db.users.findOne({}, { email_encrypted: 1, _encryptionMetadata: 1 })
"

# Or use the migration verification
npx ts-node local-testing/migrate-encrypt-user-pii.ts
```

---

## Usage in Application

### Encrypting User Data

When creating/updating a user:

```typescript
import { FieldEncryptionService } from '../services/security/encryption/fieldEncryption';

// Create user with sensitive data
const user = new User({
  email: 'user@example.com',
  name: 'John Doe',
  dateOfBirth: new Date('1990-01-15'),
  bio: 'Love hiking'
});

// Encrypt sensitive fields before saving
await user.encryptSensitiveFields();
await user.save();
```

### Decrypting User Data

When retrieving user data:

```typescript
// Fetch user from database
const user = await User.findById(userId);

// Decrypt sensitive fields for display
await user.decryptSensitiveFields();

// Now access plaintext data
console.log(user.email);    // "user@example.com"
console.log(user.name);     // "John Doe"
```

### Searching Encrypted Fields

For searchable fields (email), we use hashing:

```typescript
// Find user by encrypted email
const emailHash = SHA256('user@example.com');
const user = await User.findOne({ email_hash: emailHash });
```

---

## Security Considerations

### ✅ What is Protected

- Data at rest in database is encrypted
- Encryption key is never stored in code
- Each encryption has unique IV (initialization vector)
- Authentication tag prevents tampering
- Key versioning allows future key rotation

### ⚠️ What is Not Protected

- Data in memory (RAM) is plaintext after decryption
- Logs may contain plaintext data (sanitize logs!)
- Data in transit uses HTTPS encryption (separate)
- Backups must be encrypted separately
- Deleted data can potentially be recovered (use secure deletion)

### ⚠️ Threats Protected Against

- ✅ **Data breach**: Encrypted data is unreadable without key
- ✅ **Unauthorized access**: Encryption requires secret key
- ✅ **Tampering**: AEAD authentication detects modifications
- ⚠️ **Memory attacks**: Requires additional protections (TLS, secure hardware)
- ⚠️ **Compromise of application server**: If attacker has memory access

---

## Operations

### Key Rotation

If encryption key is compromised:

```bash
# 1. Generate new key
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2. Update environment
# Edit .env: MESSAGE_ENCRYPTION_KEY=new_key_here

# 3. Run re-encryption
npx ts-node local-testing/migrate-encrypt-user-pii.ts --rotate

# 4. Verify all users re-encrypted with new key
```

### Database Backup

For encrypted data:

```bash
# Backup with encryption key
mongodump --uri "mongodb://localhost/dating-app" \
  --archive=backup_encrypted.archive

# Store backup securely
# Also store encryption key separately!
cp .env env_backup.secure
chmod 600 env_backup.secure

# In production:
# - Store backup in encrypted S3/Azure Blob
# - Store key in Secrets Manager
# - Separate key and backup storage
```

### Decryption for Data Recovery

In case of data loss:

```bash
# 1. Restore from encrypted backup
mongorestore --archive=backup_encrypted.archive

# 2. Set correct encryption key in .env
# 3. Application automatically decrypts on read

# 4. If key is lost:
# - Data cannot be recovered
# - This is why key backup is critical!
```

---

## Testing

### Unit Tests

```typescript
describe('User PII Encryption', () => {
  it('should encrypt email on save', async () => {
    const user = new User({
      email: 'test@example.com',
      name: 'Test User'
    });
    
    await user.encryptSensitiveFields();
    await user.save();
    
    // Verify encrypted in database
    const savedUser = await User.findById(user._id);
    expect(savedUser.email_encrypted).toBeDefined();
    expect(savedUser.email_encrypted.data).not.toBe('test@example.com');
  });
  
  it('should decrypt email on load', async () => {
    const user = await User.findById(userId);
    await user.decryptSensitiveFields();
    
    expect(user.email).toBe('test@example.com');
  });
  
  it('should find user by encrypted email', async () => {
    const user = await User.searchByEncryptedField('email', 'test@example.com');
    expect(user.length).toBeGreaterThan(0);
  });
});
```

### Integration Tests

```typescript
describe('User Registration with Encryption', () => {
  it('should encrypt PII during registration', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'newuser@example.com',
        name: 'New User',
        password: 'SecurePass123!',
        dateOfBirth: '1995-06-15'
      });
    
    expect(response.status).toBe(201);
    
    // Verify database
    const user = await User.findOne({ email_hash: sha256('newuser@example.com') });
    expect(user.email_encrypted).toBeDefined();
  });
});
```

---

## Troubleshooting

### Issue: "Decryption Failed" Error

```
Error: Decryption failed: Authentication tag mismatch
```

**Causes**:
1. Wrong encryption key in .env
2. Corrupted encrypted data in database
3. Data encrypted with different key

**Solution**:
```bash
# Check encryption key
echo $MESSAGE_ENCRYPTION_KEY

# Verify key length (should be 64 hex chars)
echo -n "$MESSAGE_ENCRYPTION_KEY" | wc -c

# Restore from backup with correct key
```

### Issue: Can't Find User by Email

```
User.searchByEncryptedField('email', 'user@example.com') returns empty
```

**Causes**:
1. Email not encrypted (uses plaintext search)
2. Email hash doesn't match
3. User not found in database

**Solution**:
```typescript
// Method 1: Decrypt and search in memory
const users = await User.find({});
const target = users.find(u => {
  u.decryptSensitiveFields();
  return u.email === 'user@example.com';
});

// Method 2: Create email hash
const emailHash = SHA256('user@example.com');
const user = await User.findOne({ email_hash: emailHash });
```

### Issue: Encryption Migration Takes Too Long

**Solution**:
```bash
# Process in batches
# Edit migrate-encrypt-user-pii.ts line X:

// Process 100 users at a time
const batchSize = 100;
for (let i = 0; i < users.length; i += batchSize) {
  const batch = users.slice(i, i + batchSize);
  await Promise.all(batch.map(u => encryptUser(u)));
}
```

---

## Compliance

### GDPR Compliance

✅ **Data Protection**:
- Personal data encrypted at rest
- Data processing documented
- Key management documented

⚠️ **Data Subject Rights**:
- Right to access: Decrypt and provide
- Right to delete: Implement secure deletion
- Right to portability: Export encrypted or plaintext

### CCPA Compliance

✅ **California Privacy Rights**:
- Data minimization: Only collect necessary PII
- Encryption: At-rest encryption implemented
- Opt-out: Provide data deletion option

### Data Retention

```
Policy:
- Active users: Keep encrypted
- Inactive users (2 years): Delete
- Deleted users: Secure deletion after 30 days
- Backups: Encrypted, keep for 90 days
```

---

## Production Checklist

Before deploying encrypted PII:

- [ ] Encryption key generated and stored in Secrets Manager
- [ ] Key is never in .env file (environment variable only)
- [ ] Migration script tested on staging
- [ ] All users migrated and verified
- [ ] Backups encrypted and key backed up
- [ ] Database encryption at rest enabled
- [ ] TLS/HTTPS enforced for transit
- [ ] Logs do not contain plaintext PII
- [ ] Audit logging enabled for encryption operations
- [ ] Key rotation policy documented
- [ ] Incident response plan for key compromise
- [ ] GDPR/CCPA compliance verified

---

## References

### Files

- [User Model](../services/core-api/src/models/User.ts)
- [Migration Script](../local-testing/migrate-encrypt-user-pii.ts)
- [FieldEncryptionService](../services/core-api/src/services/security/encryption/fieldEncryption.ts)
- [PIIEncryptionService](../services/core-api/src/utils/piiEncryption.ts)

### Standards

- [AES-256-GCM Specification](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-38d.pdf)
- [OWASP Encryption Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Encryption_Cheat_Sheet.html)
- [NIST Cryptographic Key Management](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf)

---

**Last Updated**: 2024  
**Status**: Production Ready  
**Security Level**: High (AES-256-GCM)
