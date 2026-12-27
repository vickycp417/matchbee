# Ninja Secret Chat API Documentation

## Overview
The Ninja Secret Chat system allows users to send anonymous messages to other users with ninja profiles, creating individual chat rooms that can later be revealed to show real identities.

## API Endpoints

### 1. Send Profile Secret Message

**Endpoint:** `POST /api/ninja/profile-secret-message`

**Description:** Send an anonymous secret message to any user with an active ninja profile (no match required)

#### Request
```json
{
  "recipientId": "670ba4969e9e7e69ec98b966",
  "message": "Hey! This is a secret message 💌"
}
```

#### Headers
```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

#### Response (Success - 200)
```json
{
  "success": true,
  "message": "Secret message sent",
  "chatId": "67123abc456def789012345",
  "secretMessage": "Hey! This is a secret message 💌",
  "senderName": "MysteryMuse"
}
```

#### Response (Error - 400)
```json
{
  "success": false,
  "message": "Secret message must be 100 characters or less",
  "error": "MESSAGE_TOO_LONG"
}
```

#### Response (Error - 404)
```json
{
  "success": false,
  "message": "User does not have ninja mode enabled",
  "error": "NINJA_MODE_DISABLED"
}
```

#### Response (Error - 403)
```json
{
  "success": false,
  "message": "User does not accept secret messages",
  "error": "SECRET_MESSAGES_DISABLED"
}
```

---

### 2. Get Secret Chats List

**Endpoint:** `GET /api/ninja/secret-chats`

**Description:** Retrieve all secret chats for the authenticated user (individual chats)

#### Request
```
GET /api/ninja/secret-chats?page=1&limit=20
```

#### Headers
```
Authorization: Bearer <jwt_token>
```

#### Response (Success - 200)
```json
{
  "success": true,
  "chats": [
    {
      "_id": "67123abc456def789012345",
      "type": "profile_secret",
      "isRevealed": false,
      "anonymousMessages": 3,
      "participant": {
        "anonymousName": "ShadowWalker",
        "isAnonymous": true
      },
      "lastMessage": {
        "content": "Looking forward to your reply!",
        "timestamp": "2024-10-12T10:30:00.000Z",
        "isAnonymous": true,
        "senderId": null
      },
      "updatedAt": "2024-10-12T10:30:00.000Z",
      "createdAt": "2024-10-12T09:15:00.000Z"
    },
    {
      "_id": "67123abc456def789012346",
      "type": "profile_secret",
      "isRevealed": false,
      "anonymousMessages": 1,
      "participant": {
        "anonymousName": "StardustPilot",
        "isAnonymous": true
      },
      "lastMessage": {
        "content": "Hey there! Nice to meet you anonymously 😊",
        "timestamp": "2024-10-12T09:45:00.000Z",
        "isAnonymous": true,
        "senderId": null
      },
      "updatedAt": "2024-10-12T09:45:00.000Z",
      "createdAt": "2024-10-12T09:45:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "hasMore": false
  }
}
```

#### Response (Error - 401)
```json
{
  "success": false,
  "message": "Invalid token",
  "error": "UNAUTHORIZED"
}
```

---

### 3. Reveal Profile Secret Chat

**Endpoint:** `POST /api/ninja/reveal-profile-chat`

**Description:** Convert a secret anonymous chat to a normal chat with real identities

#### Request
```json
{
  "chatId": "67123abc456def789012345"
}
```

#### Headers
```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

#### Response (Success - 200)
```json
{
  "success": true,
  "message": "Chat revealed successfully",
  "regularChatId": "67123def789abc012345678",
  "transferredMessages": 5,
  "revealedUsers": [
    "Manju Kumar",
    "Vicky Sharma"
  ]
}
```

#### Response (Error - 404)
```json
{
  "success": false,
  "message": "Chat not found",
  "error": "CHAT_NOT_FOUND"
}
```

#### Response (Error - 403)
```json
{
  "success": false,
  "message": "Not authorized for this chat",
  "error": "UNAUTHORIZED_CHAT_ACCESS"
}
```

#### Response (Error - 400)
```json
{
  "success": false,
  "message": "This is not a profile secret chat",
  "error": "INVALID_CHAT_TYPE"
}
```

---

## Flow Diagrams

### 1. Individual Secret Chat Flow

```
User A (Manju)           Ninja Service            User V (Vicky)
      |                        |                        |
      |  POST /profile-secret  |                        |
      |  message               |                        |
      |----------------------->|                        |
      |                        |                        |
      |  ✅ Message sent       |   🔔 Push Notification |
      |  Chat ID: ABC123       |   "MysteryMuse sent    |
      |<-----------------------|   you a secret message"|
      |                        |----------------------->|
      |                        |                        |
      
User B (ShadowWalker)    Ninja Service            User V (Vicky)
      |                        |                        |
      |  POST /profile-secret  |                        |
      |  message               |                        |
      |----------------------->|                        |
      |                        |                        |
      |  ✅ Message sent       |   🔔 Push Notification |
      |  Chat ID: DEF456       |   "ShadowWalker sent   |
      |<-----------------------|   you a secret message"|
      |                        |----------------------->|
      |                        |                        |

Result: V has 2 SEPARATE individual chats (not group chat)
- Chat ABC123: V ↔ MysteryMuse (User A)
- Chat DEF456: V ↔ ShadowWalker (User B)
```

### 2. Secret Chat List Flow

```
User V (Vicky)           Ninja Service
      |                        |
      |  GET /secret-chats     |
      |----------------------->|
      |                        |
      |  📋 List of individual |
      |  secret chats:         |
      |  - Chat 1: MysteryMuse |
      |  - Chat 2: ShadowWalker|
      |<-----------------------|
      |                        |
```

### 3. Reveal Chat Flow

```
User V (Vicky)           Ninja Service            User A (Manju)
      |                        |                        |
      |  POST /reveal-profile  |                        |
      |  -chat                 |                        |
      |  { chatId: "ABC123" }  |                        |
      |----------------------->|                        |
      |                        |                        |
      |  ✅ Chat revealed      |   🔔 Push Notification |
      |  Regular Chat ID: XYZ  |   "Vicky revealed the  |
      |  Transferred: 5 msgs   |   secret chat"         |
      |<-----------------------|----------------------->|
      |                        |                        |
      |  Now both can see      |   Now both can see     |
      |  real names & pics     |   real names & pics    |
```

---

## Notification Templates

### Secret Message Notification
```json
{
  "title": "You received a secret message 💌",
  "body": "{senderAnonymousName} sent you a secret message",
  "data": {
    "type": "ninja_secret_message",
    "chatId": "67123abc456def789012345",
    "senderAnonymousName": "MysteryMuse"
  }
}
```

**Note:** Message content is NOT included in notifications for privacy.

### Chat Revealed Notification
```json
{
  "title": "Secret chat revealed! 🎭",
  "body": "{revealerName} revealed your secret conversation",
  "data": {
    "type": "ninja_chat_revealed",
    "regularChatId": "67123def789abc012345678",
    "revealerName": "Vicky Sharma"
  }
}
```

---

## Error Codes

| Code | Description |
|------|-------------|
| `MESSAGE_TOO_LONG` | Secret message exceeds 100 characters |
| `NINJA_MODE_DISABLED` | Target user doesn't have ninja mode enabled |
| `SECRET_MESSAGES_DISABLED` | Target user doesn't accept secret messages |
| `CHAT_NOT_FOUND` | Chat ID doesn't exist |
| `UNAUTHORIZED_CHAT_ACCESS` | User not participant in chat |
| `INVALID_CHAT_TYPE` | Attempting to reveal non-secret chat |
| `UNAUTHORIZED` | Invalid or missing JWT token |

---

## Key Features

### ✅ **Individual Chats**
- Each sender creates a **separate chat** with recipient
- NO group chats - each conversation is 1-on-1
- Recipient sees multiple individual chats, not one combined chat

### ✅ **Anonymous Privacy**
- Sender identity hidden until reveal
- Only anonymous names shown (e.g., "MysteryMuse", "ShadowWalker")
- Message content not shown in push notifications

### ✅ **Reveal Mechanism**
- Any participant can reveal the chat
- Converts secret chat to normal chat
- Transfers all message history
- Shows real names and profile pictures

### ✅ **No Match Required**
- Send secret messages to any user with ninja profile
- Profile-based messaging (not match-based)
- Immediate delivery without swiping/matching

---

## Usage Examples

### Frontend Integration

```javascript
// Send secret message
const sendSecretMessage = async (recipientId, message) => {
  const response = await fetch('/api/ninja/profile-secret-message', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      recipientId,
      message
    })
  });
  
  return response.json();
};

// Get secret chats
const getSecretChats = async () => {
  const response = await fetch('/api/ninja/secret-chats', {
    headers: {
      'Authorization': `Bearer ${userToken}`
    }
  });
  
  return response.json();
};

// Reveal chat
const revealChat = async (chatId) => {
  const response = await fetch('/api/ninja/reveal-profile-chat', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      chatId
    })
  });
  
  return response.json();
};
```

This documentation provides complete API specifications for implementing the ninja secret chat system with proper individual chat handling, reveal functionality, and notification management.