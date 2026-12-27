# Ninja Mode API - Detailed Request/Response Examples

## 🔍 **Profile Reveal APIs**

### 1. **Request Profile Reveal**
```
POST /api/ninja/reveal/request
```

**Headers:**
```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "targetUserId": "687e6a12f6284cc47ef9a08e"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Profile reveal requested",
    "revealId": "64f8a1b2c3d4e5f6789012ab"
  }
}
```

**Error Responses:**
```json
// 401 - Not authenticated
{
  "success": false,
  "message": "User not authenticated"
}

// 400 - Cannot request from yourself
{
  "success": false,
  "message": "Cannot request reveal from yourself"
}

// 400 - Already requested
{
  "success": false,
  "message": "Reveal request already pending"
}

// 400 - Already revealed
{
  "success": false,
  "message": "Profiles already revealed"
}
```

---

### 2. **Respond to Profile Reveal Request**
```
POST /api/ninja/reveal/respond
```

**Request Body:**
```json
{
  "revealId": "64f8a1b2c3d4e5f6789012ab",
  "decision": "accept"
}
```

**Decision Options:** `"accept"` | `"reject"`

**Success Response (200) - Accept:**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Profile reveal accepted",
    "revealStatus": "revealed"
  }
}
```

**Success Response (200) - Reject:**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Profile reveal rejected",
    "revealStatus": "rejected"
  }
}
```

**Error Responses:**
```json
// 400 - Reveal not found
{
  "success": false,
  "message": "Reveal request not found"
}

// 400 - Not authorized
{
  "success": false,
  "message": "Not authorized to respond to this reveal request"
}

// 400 - No longer pending
{
  "success": false,
  "message": "Reveal request is no longer pending"
}
```

---

### 3. **Get Profile Reveal Requests**
```
GET /api/ninja/reveal/requests?type=received
```

**Query Parameters:**
- `type`: `"sent"` | `"received"` (default: `"received"`)

**Success Response (200) - Received Requests:**
```json
{
  "success": true,
  "data": {
    "requests": [
      {
        "_id": "64f8a1b2c3d4e5f6789012ab",
        "revealStatus": "pending",
        "requestedAt": "2024-01-15T10:30:00.000Z",
        "respondedAt": null,
        "otherUser": {
          "_id": "687b9b38717b4d9258c89f66",
          "anonymousName": "MysteryUser1"
        },
        "isRevealed": false
      }
    ],
    "total": 1
  }
}
```

**Success Response (200) - Sent Requests:**
```json
{
  "success": true,
  "data": {
    "requests": [
      {
        "_id": "64f8a1b2c3d4e5f6789012ab",
        "revealStatus": "revealed",
        "requestedAt": "2024-01-15T10:30:00.000Z",
        "respondedAt": "2024-01-15T10:35:00.000Z",
        "otherUser": {
          "_id": "687e6a12f6284cc47ef9a08e",
          "name": "John Doe"
        },
        "isRevealed": true
      }
    ],
    "total": 1
  }
}
```

---

### 4. **Check Profile Visibility**
```
GET /api/ninja/profile/visibility/687e6a12f6284cc47ef9a08e
```

**Success Response (200) - Can See:**
```json
{
  "success": true,
  "data": {
    "canSeeFullProfile": true,
    "userId": "687e6a12f6284cc47ef9a08e"
  }
}
```

**Success Response (200) - Cannot See:**
```json
{
  "success": true,
  "data": {
    "canSeeFullProfile": false,
    "userId": "687e6a12f6284cc47ef9a08e"
  }
}
```

---

## 💬 **Chat Request APIs**

### 1. **Send First Message (Creates Chat Request)**
```
POST /api/ninja/chat/first-message
```

**Request Body:**
```json
{
  "toUserId": "687e6a12f6284cc47ef9a08e",
  "message": "Hey! I saw your profile and would love to chat 😊",
  "messageType": "text"
}
```

**Alternative (Backward Compatibility):**
```json
{
  "toUserId": "687e6a12f6284cc47ef9a08e",
  "firstMessage": "Hey! I saw your profile and would love to chat 😊",
  "messageType": "text"
}
```

**With Media Info (for image/voice messages):**
```json
{
  "toUserId": "687e6a12f6284cc47ef9a08e",
  "message": "Check out this photo!",
  "messageType": "image",
  "mediaInfo": {
    "mediaUrl": "https://res.cloudinary.com/example/image.jpg",
    "mediaPublicId": "chat-images/ninja/abc123",
    "imageWidth": 800,
    "imageHeight": 600
  }
}
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Chat request sent",
    "requestId": "64f8a1b2c3d4e5f6789012cd",
    "chatId": "64f8a1b2c3d4e5f6789012ef"
  }
}
```

**Error Responses:**
```json
// 401 - Not authenticated
{
  "success": false,
  "message": "User not authenticated"
}

// 400 - Missing target user
{
  "success": false,
  "message": "Target user ID is required"
}

// 400 - Missing message
{
  "success": false,
  "message": "Message content is required"
}

// 400 - Message to yourself
{
  "success": false,
  "message": "Cannot send message to yourself"
}

// 400 - No ninja profile
{
  "success": false,
  "message": "You must have a ninja profile to send messages"
}

// 400 - Target no ninja profile
{
  "success": false,
  "message": "Target user does not have ninja mode enabled"
}

// 400 - Already pending
{
  "success": false,
  "message": "You already have a pending chat request with this user"
}

// 400 - Chat already exists
{
  "success": false,
  "message": "Chat already exists between these users"
}
```

---

### 2. **Respond to Chat Request**
```
POST /api/ninja/chat/respond
```

**Request Body:**
```json
{
  "requestId": "64f8a1b2c3d4e5f6789012cd",
  "decision": "accept"
}
```

**Decision Options:** `"accept"` | `"reject"`

**Success Response (200) - Accept:**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Chat request accepted",
    "chatId": "64f8a1b2c3d4e5f6789012ef"
  }
}
```

**Success Response (200) - Reject:**
```json
{
  "success": true,
  "data": {
    "success": true,
    "message": "Chat request rejected"
  }
}
```

**Error Responses:**
```json
// 400 - Request not found
{
  "success": false,
  "message": "Chat request not found"
}

// 400 - Not authorized
{
  "success": false,
  "message": "Not authorized to respond to this request"
}

// 400 - No longer pending
{
  "success": false,
  "message": "Chat request is no longer pending"
}

// 400 - Request expired
{
  "success": false,
  "message": "Chat request has expired"
}
```

---

### 3. **Get Chat Requests**
```
GET /api/ninja/chat/requests?type=received
```

**Query Parameters:**
- `type`: `"sent"` | `"received"` (default: `"received"`)

**Success Response (200) - Received Requests:**
```json
{
  "success": true,
  "data": {
    "requests": [
      {
        "_id": "64f8a1b2c3d4e5f6789012cd",
        "chatId": "64f8a1b2c3d4e5f6789012ef",
        "firstMessage": "Hey! I saw your profile and would love to chat 😊",
        "messageType": "text",
        "requestStatus": "pending",
        "requestedAt": "2024-01-15T10:30:00.000Z",
        "expiresAt": "2024-01-16T10:30:00.000Z",
        "otherUser": {
          "_id": "687b9b38717b4d9258c89f66",
          "anonymousName": "MysteryUser1"
        }
      }
    ],
    "total": 1
  }
}
```

**Success Response (200) - Sent Requests:**
```json
{
  "success": true,
  "data": {
    "requests": [
      {
        "_id": "64f8a1b2c3d4e5f6789012cd",
        "chatId": "64f8a1b2c3d4e5f6789012ef",
        "firstMessage": "Hey! I saw your profile and would love to chat 😊",
        "messageType": "text",
        "requestStatus": "pending",
        "requestedAt": "2024-01-15T10:30:00.000Z",
        "expiresAt": "2024-01-16T10:30:00.000Z",
        "otherUser": {
          "_id": "687e6a12f6284cc47ef9a08e",
          "anonymousName": "SecretAgent2"
        }
      }
    ],
    "total": 1
  }
}
```

**Success Response (200) - With Media Info:**
```json
{
  "success": true,
  "data": {
    "requests": [
      {
        "_id": "64f8a1b2c3d4e5f6789012cd",
        "chatId": "64f8a1b2c3d4e5f6789012ef",
        "firstMessage": "Check out this photo!",
        "messageType": "image",
        "requestStatus": "pending",
        "requestedAt": "2024-01-15T10:30:00.000Z",
        "expiresAt": "2024-01-16T10:30:00.000Z",
        "mediaUrl": "https://res.cloudinary.com/example/image.jpg",
        "imageWidth": 800,
        "imageHeight": 600,
        "otherUser": {
          "_id": "687b9b38717b4d9258c89f66",
          "anonymousName": "MysteryUser1"
        }
      }
    ],
    "total": 1
  }
}
```

---

## 🔄 **Complete Flow Example**

### **Step 1: User A sends first message to User B**
```bash
POST /api/ninja/chat/first-message
{
  "toUserId": "USER_B_ID",
  "message": "Hi! Love your anonymous profile 😊",
  "messageType": "text"
}
```

### **Step 2: User B checks received requests**
```bash
GET /api/ninja/chat/requests?type=received
```

### **Step 3: User B accepts the request**
```bash
POST /api/ninja/chat/respond
{
  "requestId": "REQUEST_ID_FROM_STEP_2",
  "decision": "accept"
}
```

### **Step 4: Both users can now chat anonymously**
```bash
GET /api/ninja/chats  # See accepted chats
POST /api/chat/send   # Use regular chat endpoints
```

### **Step 5: User A requests profile reveal**
```bash
POST /api/ninja/reveal/request
{
  "targetUserId": "USER_B_ID"
}
```

### **Step 6: User B accepts reveal**
```bash
POST /api/ninja/reveal/respond
{
  "revealId": "REVEAL_ID_FROM_STEP_5",
  "decision": "accept"
}
```

### **Step 7: Both users can now see full profiles**
```bash
GET /api/ninja/profile/visibility/USER_B_ID  # Returns true
# Chat continues with real identities visible
```

---

## 📝 **Field Validation Rules**

### **Message Content:**
- ✅ Required: Yes
- ✅ Min Length: 1 character (after trim)
- ✅ Max Length: 1000 characters
- ✅ Auto-trim whitespace

### **User IDs:**
- ✅ Required: Yes
- ✅ Format: Valid MongoDB ObjectId
- ✅ Must exist in database
- ✅ Must have active ninja profile

### **Message Types:**
- ✅ `"text"` (default)
- ✅ `"emoji"`
- ✅ `"image"`
- ✅ `"gif"`
- ✅ `"voice"`

### **Decision Values:**
- ✅ `"accept"`
- ✅ `"reject"`

### **Request Expiry:**
- ✅ Chat requests: 24 hours
- ✅ Profile reveals: No expiry (manual response required)