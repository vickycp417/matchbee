# Ninja Mode Implementation - Unified Chat System

## Overview
This implementation removes the separate `NinjaChat` model and secret message functionality, instead using a unified `Chat` model with a separate `UserProfileReveal` model to track profile visibility between users.

## Key Changes Made

### 1. Removed Secret Message System
- ❌ Removed `sendProfileSecretMessage()` method
- ❌ Removed `sendSecretMessage()` method  
- ❌ Removed `getProfileSecretChats()` method
- ❌ Removed `revealProfileSecretChat()` method

### 2. Added Profile Reveal System
- ✅ Created `UserProfileReveal` model to track 1-to-1 user profile visibility
- ✅ Added `requestProfileReveal()` method
- ✅ Added `respondToProfileReveal()` method
- ✅ Added `getProfileRevealRequests()` method
- ✅ Added `canSeeFullProfile()` method

### 3. Unified Chat Model Usage
- ✅ All ninja chats now use the existing `Chat` model with `mode: 'ninja'`
- ✅ Chat anonymity is determined by `UserProfileReveal` status, not chat-specific fields
- ✅ Messages show anonymous senders until profiles are revealed

## New Models

### UserProfileReveal
```typescript
{
  userA: ObjectId,           // First user
  userB: ObjectId,           // Second user  
  revealStatus: 'pending' | 'revealed' | 'rejected',
  requestedBy: ObjectId,     // Who requested the reveal
  requestedAt: Date,
  respondedAt: Date,
  respondedBy: ObjectId,     // Who responded
  mode: 'ninja',            // Which mode this reveal is for
  isActive: Boolean
}
```

### NinjaChatRequest
```typescript
{
  fromUserId: ObjectId,      // User sending the first message
  toUserId: ObjectId,        // User receiving the request
  chatId: ObjectId,          // Associated chat
  firstMessage: String,      // The first message content
  messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice',
  requestStatus: 'pending' | 'accepted' | 'rejected',
  requestedAt: Date,
  respondedAt: Date,
  expiresAt: Date,          // Auto-expire after 24 hours
  isActive: Boolean,
  
  // Media info for non-text messages
  mediaUrl: String,
  imageWidth: Number,
  imageHeight: Number,
  voiceDuration: Number,
  voiceFormat: String
}
```

### Updated Chat Model
```typescript
// Added to existing Chat model:
{
  chatAccepted: Boolean,     // For ninja mode - whether chat has been accepted
  chatAcceptedAt: Date      // When the chat was accepted
}
```

## Updated Flow

### 1. Anonymous Matching
1. Users swipe on anonymous profiles (limited info + blurred pics)
2. Mutual likes create a match
3. Chat is created using unified `Chat` model with `mode: 'ninja'`

### 2. First Message & Chat Request
1. User A sends first message to User B: `sendFirstMessage(fromUserId, toUserId, message)`
2. This creates a `NinjaChatRequest` with status 'pending'
3. Chat is created but marked as `chatAccepted: false`
4. User B receives notification about the chat request

### 3. Chat Acceptance/Rejection
1. User B can accept or reject: `respondToChatRequest(userId, requestId, 'accept'|'reject')`
2. If **accepted**: Chat is marked as `chatAccepted: true` and first message is added
3. If **rejected**: Chat is deleted and request is marked as rejected
4. Requests auto-expire after 24 hours

### 4. Anonymous Chatting (After Acceptance)
1. Users can chat normally using existing chat endpoints
2. Messages show anonymous senders (senderId is hidden in responses)
3. Profile pictures and full names are not shown
4. Only accepted chats appear in chat lists

### 5. Profile Reveal Process
1. Either user can request profile reveal: `requestProfileReveal(userId, targetUserId)`
2. Target user receives notification and can respond: `respondToProfileReveal(userId, revealId, 'accept'|'reject')`
3. If accepted, both users can now see full profiles and real names in chat
4. All existing chats between these users are updated to show real identities

### 6. Post-Reveal
1. Chat messages now show real sender information
2. Users can see full profiles, clear pictures, and real names
3. Chat continues normally like other modes

## API Endpoints

### Profile Management
- `POST /ninja/profile` - Create ninja profile
- `GET /ninja/profile` - Get ninja profile  
- `PUT /ninja/profile` - Update ninja profile

### Matching & Swiping
- `GET /ninja/profiles` - Get anonymous profiles for swiping
- `POST /ninja/swipe` - Anonymous swipe (like/pass)
- `GET /ninja/matches` - Get ninja matches

### Profile Reveals
- `POST /ninja/reveal/request` - Request profile reveal
- `POST /ninja/reveal/respond` - Respond to reveal request
- `GET /ninja/reveal/requests?type=sent|received` - Get reveal requests
- `GET /ninja/profile/visibility/:targetUserId` - Check if can see full profile

### Chat Requests
- `POST /ninja/chat/first-message` - Send first message (creates chat request)
- `POST /ninja/chat/respond` - Respond to chat request (accept/reject)
- `GET /ninja/chat/requests?type=sent|received` - Get chat requests

### Chat
- `GET /ninja/chats` - Get ninja chats (only accepted chats, uses unified chat system)
- `GET /ninja/chats/:chatId/history` - Get chat history (anonymous until revealed)
- All other chat endpoints work normally (send message, upload media, etc.) but require accepted chat

## Benefits of This Approach

### 1. Simplified Architecture
- ✅ Single chat system for all modes
- ✅ No duplicate chat functionality
- ✅ Easier to maintain and debug

### 2. Better User Experience  
- ✅ Single chat history per user pair
- ✅ Seamless transition from anonymous to revealed
- ✅ Consistent chat interface across all modes
- ✅ **Chat acceptance prevents unwanted messages**

### 3. Flexible Profile Visibility
- ✅ Profile reveal is independent of chat
- ✅ Can extend to other modes in future
- ✅ Clear separation of concerns

### 4. Reusable Components
- ✅ Uses existing chat endpoints and UI
- ✅ Uses existing notification system
- ✅ Uses existing media upload functionality

### 5. **Enhanced Privacy & Control**
- ✅ **Users must accept chats before conversation begins**
- ✅ **First message preview in request**
- ✅ **Auto-expiring requests (24 hours)**
- ✅ **Prevents spam and unwanted messages**

## Implementation Notes

### Chat Service Updates
- Added `canSeeFullProfileInNinja()` helper function
- Updated `getChatHistoryService()` to hide sender info for unrevealed ninja chats
- Updated `getUserChatsService()` to show anonymous participant info for unrevealed chats

### Ninja Service Updates  
- Removed all secret message related methods
- Added profile reveal management methods
- Updated chat creation to use unified `Chat` model
- Updated chat retrieval to check reveal status

### Database Changes
- ✅ New `UserProfileReveal` collection
- ✅ Existing `Chat` model works as-is
- ✅ No migration needed for existing chats

## Future Enhancements
- Add time limits for reveal requests
- Add reveal request notifications
- Extend reveal system to other modes
- Add reveal analytics and insights