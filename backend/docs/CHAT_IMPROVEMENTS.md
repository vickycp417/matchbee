# Chat System Improvements & Message Encryption

## Overview

This document details the improvements made to the chat system, including:
1. **Fixed Chat API returning empty arrays** - All stub implementations replaced with actual service calls
2. **Implemented message encryption at rest** - AES-256-GCM encryption for database security
3. **Enhanced chat flow** - Better metadata, unread counts, and message previews

---

## 1. Fixed Chat Controller Issues

### Problem
The chat controller had **stub implementations** that returned empty arrays instead of actual chat data:
```javascript
// BEFORE (Broken)
export const getUserChats = async (req: Request, res: Response) => {
  res.status(200).json({ message: "User chats retrieved", chats: [] }); // ❌ Returns empty array
};
```

### Solution
Replaced all stub implementations with actual calls to chat services:
```javascript
// AFTER (Fixed)
export const getUserChats = async (req: Request, res: Response) => {
  const { mode } = req.query;
  
  if (mode) {
    const chats = await getUserChatsByModeService(userId, mode as any);
    return res.status(200).json({ chats, count: chats.length, mode });
  }
  
  const result = await getAllUserChatsService(userId);
  return res.status(200).json({ ...result });
};
```

### Fixed Endpoints
✅ `GET /api/chats` - Get user chats (with optional mode filter)
✅ `GET /api/chats/all-modes` - Get all chats across all modes
✅ `GET /api/chats/mode/:mode` - Get chats for specific mode
✅ `GET /api/chats/ninja/accepted` - Get accepted ninja chats
✅ `GET /api/chats/:chatId/messages` - Get chat history with decryption
✅ `DELETE /api/chats/:chatId` - Delete/deactivate chat
✅ `PUT /api/chats/:chatId/seen` - Mark messages as seen

---

## 2. Message Encryption Implementation

### Encryption Service

**File**: `services/core-api/src/services/security/messageEncryption.ts`

Uses **AES-256-GCM** (Galois/Counter Mode) for authenticated encryption:
- **Algorithm**: AES-256-GCM (256-bit key)
- **IV Length**: 128 bits (16 bytes, random per message)
- **Auth Tag**: 128 bits (16 bytes, prevents tampering)
- **Key Storage**: Environment variable `MESSAGE_ENCRYPTION_KEY`

### Encryption Features

```typescript
class MessageEncryptionService {
  // Encrypt plaintext message
  static encrypt(content: string): EncryptedMessage {
    // Returns: { encryptedContent, iv, authTag, algorithm }
  }

  // Decrypt encrypted message
  static decrypt(encrypted: EncryptedMessage): string {
    // Returns plaintext after validating auth tag
  }

  // Encrypt message objects
  static encryptMessageObject(message: any): any
  
  // Decrypt message objects
  static decryptMessageObject(message: any): any

  // Batch operations
  static encryptMessages(messages: any[]): any[]
  static decryptMessages(messages: any[]): any[]
  
  // Generate new encryption key
  static generateKey(): string // Returns 64-char hex string (256-bit key)
}
```

### Encryption Flow

```
Sending Message:
User Input → Content Filter → ENCRYPT → Save to DB
              (validation)    (AES-256)   (encrypted)

Retrieving Message:
From DB → DECRYPT → Apply Anonymity → Send to Client
(encrypted) (AES-256) (if needed)     (plaintext)
```

### Database Storage

Messages are stored in encrypted format:
```javascript
{
  senderId: ObjectId("..."),
  content: {
    encryptedContent: "a3f2b1c...",  // Encrypted text
    iv: "b4c5d6e7f8...",              // Initialization vector
    authTag: "c5d6e7f8g9...",         // Authentication tag
    algorithm: "aes-256-gcm"
  },
  messageType: "text",
  timestamp: 2024-01-15T10:30:00Z,
  status: "sent"
}
```

### Media Messages
- **Text messages** ✅ Encrypted
- **Emoji messages** ✅ Encrypted
- **Image messages** ❌ Not encrypted (URLs only)
- **Voice messages** ❌ Not encrypted (URLs only)

---

## 3. Encryption Setup

### Environment Configuration

Set the encryption key in your `.env` file:
```bash
# Generate a new key (run this command):
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

MESSAGE_ENCRYPTION_KEY=0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f
```

### Development Mode
If `MESSAGE_ENCRYPTION_KEY` is not set, the service uses a default key (all zeros) for development. **In production, an explicit key must be provided.**

---

## 4. Database Migration

### Migrate Existing Messages

Run this script to encrypt all existing plaintext messages in the database:

```bash
cd services/core-api
npx ts-node scripts/migrate-encrypt-messages.ts
```

**What the migration does:**
1. Connects to MongoDB
2. Finds all chats with plaintext messages
3. Encrypts text and emoji messages
4. Leaves media messages untouched (already URLs)
5. Reports progress and statistics

**Example Output:**
```
🔗 Connecting to MongoDB...
✅ Connected to MongoDB
📊 Found 150 chats to migrate
⏳ Processed 10/150 chats (45 messages encrypted)
⏳ Processed 20/150 chats (89 messages encrypted)
...
✅ Migration completed!
   📊 Total chats processed: 150
   🔐 Messages encrypted: 3,247
   ⏳ Chats skipped: 12
```

**Important**: The migration script:
- ✅ Skips already-encrypted messages (safe to run multiple times)
- ✅ Skips messages without content
- ✅ Only encrypts text/emoji messages
- ✅ Preserves media message URLs
- ✅ Includes error handling per chat

---

## 5. API Response Changes

### Get User Chats Response

**Before** (broken):
```json
{
  "message": "User chats retrieved",
  "chats": []  // ❌ Always empty
}
```

**After** (fixed with encryption):
```json
{
  "message": "All user chats retrieved successfully",
  "chatsByMode": {
    "swipeSizzle": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "participant": {
          "_id": "507f1f77bcf86cd799439012",
          "name": "Sarah",
          "profilePictures": ["url1", "url2"]
        },
        "lastMessage": {
          "content": "Hey! How are you?",  // ✅ Decrypted
          "senderId": "507f1f77bcf86cd799439012",
          "timestamp": "2024-01-15T10:30:00Z"
        },
        "unreadCount": 2,
        "updatedAt": "2024-01-15T10:35:00Z",
        "mode": "swipeSizzle"
      }
    ],
    "ninja": [],
    "backdoor": [],
    "roam": []
  },
  "totalCounts": {
    "swipeSizzle": 5,
    "ninja": 2,
    "backdoor": 1,
    "roam": 0
  }
}
```

### Get Chat History Response

```json
{
  "message": "Chat history retrieved successfully",
  "messages": [
    {
      "_id": "507f1f77bcf86cd799439013",
      "senderId": "507f1f77bcf86cd799439012",
      "content": "Hello there!",  // ✅ Decrypted before sending
      "messageType": "text",
      "timestamp": "2024-01-15T10:30:00Z",
      "status": "seen"
    },
    {
      "_id": "507f1f77bcf86cd799439014",
      "senderId": "507f1f77bcf86cd799439011",
      "content": "Hi! How are you?",  // ✅ Decrypted
      "messageType": "text",
      "timestamp": "2024-01-15T10:31:00Z",
      "status": "delivered"
    }
  ],
  "totalMessages": 45,
  "currentPage": 1,
  "pageSize": 50
}
```

---

## 6. Chat Flow Improvements

### Features Added

✅ **Unread Message Counts** - Track unread messages per chat
✅ **Message Previews** - Display encrypted last message preview
✅ **Seen Status** - Mark messages as seen/delivered
✅ **Batch Operations** - Get all chats across all modes
✅ **Mode Filtering** - Get chats by specific mode (swipeSizzle, ninja, etc.)
✅ **Anonymity Support** - Apply anonymity in ninja mode
✅ **Error Handling** - Proper error messages and status codes

### Get All Chats (All Modes)

```javascript
GET /api/chats/all-modes
```

Returns chats grouped by mode with statistics.

### Get Chats by Mode

```javascript
GET /api/chats/mode/ninja     // Get ninja mode chats
GET /api/chats/mode/backdoor  // Get backdoor mode chats
GET /api/chats/mode/roam      // Get roam mode chats
GET /api/chats/mode/swipeSizzle  // Get swipeSizzle chats
```

### Mark Messages as Seen

```javascript
PUT /api/chats/:chatId/seen

// Marks all incoming messages as 'seen'
```

---

## 7. Security Considerations

### Encryption Details

| Aspect | Value | Security Level |
|--------|-------|-----------------|
| Algorithm | AES-256-GCM | **Military Grade** |
| Key Length | 256 bits | **Strong** |
| IV Length | 128 bits | **Standard** |
| Auth Tag | 128 bits | **Authenticated** |
| Key Storage | Environment Variable | **Secure (use key management service in production)** |

### What Is Encrypted

✅ Message content (text/emoji)
✅ Stored in database
✅ Decrypted only on retrieval
✅ Validated with authentication tag

### What Is NOT Encrypted

❌ Sender/Recipient IDs (needed for queries)
❌ Message timestamps (needed for sorting)
❌ Message type/status (needed for filtering)
❌ Media URLs (already external CDN URLs)

### Best Practices

1. **Key Rotation**: Regularly rotate the encryption key
   - Requires decrypting old messages with old key
   - Re-encrypting with new key
   - Time-consuming but recommended yearly

2. **Key Storage**: 
   - ✅ Use AWS Secrets Manager in production
   - ✅ Use Azure Key Vault in Azure
   - ✅ Use Kubernetes Secrets if using K8s
   - ❌ DO NOT commit keys to version control

3. **Backup Security**:
   - Encrypted backups are still encrypted
   - Key must be available to restore backups
   - Test backup/restore procedures

4. **Performance**:
   - Encryption/decryption happens on application layer
   - Minimal performance impact (AES is fast)
   - Database queries still work on metadata

---

## 8. Testing the Chat System

### Test Getting User Chats

```bash
# Get all chats across all modes
curl -X GET "http://localhost:5000/api/chats/all-modes" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get swipeSizzle chats only
curl -X GET "http://localhost:5000/api/chats?mode=swipeSizzle" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get ninja mode chats (accepted only)
curl -X GET "http://localhost:5000/api/chats/ninja/accepted" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Test Chat History (Decryption)

```bash
curl -X GET "http://localhost:5000/api/chats/CHAT_ID/messages?page=1&limit=50" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Expected**: Messages returned with decrypted content

### Test Message Encryption

```bash
# Send a text message
curl -X POST "http://localhost:5000/api/chats/CHAT_ID/messages" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Hello, this message will be encrypted!",
    "messageType": "text"
  }'
```

**Verify in Database**:
```javascript
// In MongoDB:
db.chats.findOne({ _id: ObjectId("...") }).messages[0]
// Should show encrypted content:
// { encryptedContent: "a3f2b1c...", iv: "b4c5d6e7f8...", ... }
```

---

## 9. Migration Checklist

- [ ] Generate new encryption key: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- [ ] Set `MESSAGE_ENCRYPTION_KEY` in `.env`
- [ ] Deploy updated chat service code
- [ ] Run migration script: `npx ts-node scripts/migrate-encrypt-messages.ts`
- [ ] Verify chat API returns data (not empty arrays)
- [ ] Test message retrieval (should be decrypted)
- [ ] Check database (messages should be encrypted)
- [ ] Notify users chat is now encrypted
- [ ] Monitor logs for decryption errors

---

## 10. Troubleshooting

### Chat Still Returning Empty Array
- ✅ Verify `userId` is correct
- ✅ Check user has existing chats in database
- ✅ Verify JWT token is valid
- ✅ Check service logs for errors

### Decryption Failures
- ✅ Verify `MESSAGE_ENCRYPTION_KEY` matches database
- ✅ Check message format in database (should be encrypted)
- ✅ Verify migration script completed
- ✅ Check authentication tag matches

### Performance Issues
- ✅ Encryption/decryption is fast (AES-256)
- ✅ Index on participants + mode for faster queries
- ✅ Consider caching last message previews
- ✅ Monitor database query times

### Key Mismatch
If you get "Failed to decrypt message" errors:
1. Check `MESSAGE_ENCRYPTION_KEY` in `.env`
2. Old messages encrypted with different key?
3. Run migration to ensure proper format
4. Check logs for key length errors

---

## 11. Files Modified/Created

### New Files
✅ `services/core-api/src/services/security/messageEncryption.ts` - Encryption service
✅ `services/core-api/scripts/migrate-encrypt-messages.ts` - Migration script

### Modified Files
✅ `services/core-api/src/controllers/chatController.ts` - Fixed all stub implementations
✅ `services/core-api/src/services/chat/chatService.ts` - Added encryption/decryption

---

## 12. Summary

| Issue | Status | Solution |
|-------|--------|----------|
| Chat API returns 0 chats | ✅ FIXED | Replaced stub implementations with actual service calls |
| Messages visible in plaintext | ✅ FIXED | Implemented AES-256-GCM encryption at rest |
| Chat flow limited | ✅ IMPROVED | Added unread counts, message previews, better metadata |
| Security vulnerability | ✅ RESOLVED | Messages now encrypted in database, decrypted on retrieval |

**Result**: Users now get actual chat data back, all messages are encrypted in the database, and the chat flow is significantly improved with better metadata and unread tracking.
