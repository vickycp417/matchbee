# Ninja Secret Message — End-to-end Flow

Purpose
- This document describes the end-to-end flow for the "secret message" feature in Ninja mode. It covers TWO types of secret messages:
  1. **Profile Secret Messages**: Send anonymous message to any user from their profile (no match required)
  2. **Match Secret Messages**: Send anonymous message during matched ninja reveal window
- Aimed at UI and mobile developers who need the API shape, notification behavior, socket events, UI states, and test cases.

## Flow Types

### 1. Profile Secret Message Flow (NEW)
Users can send anonymous messages directly from any profile screen without matching first.

High-level overview:
1. User views someone's profile on home/search/profile screen
2. Taps "Send Secret Message" button
3. Server creates/finds a profile-based NinjaChat (no matchId)
4. Message is stored anonymously and notification sent
5. Recipient can view and respond anonymously
6. No timer/reveal mechanism - stays anonymous until manual reveal

### 2. Match Secret Message Flow (EXISTING)  
During ninja matches with 60s reveal window, users can send one secret message before deciding to reveal.

High-level overview:
1. Two users mutually match in Ninja (anonymous) mode. A 60s reveal window starts.
2. Before reveal, either matched user may send a single secret (anonymous) message.
3. When the sender posts the secret message, the server saves it and notifies recipient.
4. Recipient can read the message (anonymously) via the chat API.
5. If reveal happens, all messages show real sender identities.

## How it works

### Profile Secret Message Flow (Step-by-step)

**Sender Side:**
1. User browses profiles on home/discovery screen
2. Views someone's profile and taps "Send Secret Message" 
3. Types anonymous message (≤100 chars)
4. App calls `POST /api/ninja/profile-secret-message { targetUserId, message }`
5. Server validates: target exists, accepts secrets, sender has ninja profile
6. Server creates/finds NinjaChat with `profileSecretChat: true, matchId: null`
7. Message stored anonymously, lastMessage updated, notification triggered
8. Sender sees success toast and can navigate to chat

**Recipient Side:**
1. Receives push notification: "You received a secret message 💌"
2. Taps notification → app opens ninja chat screen
3. App calls `GET /api/ninja/chat/:chatId` to fetch messages
4. Messages display with sender masked as "Anonymous" (senderId: null)
5. Can reply anonymously creating ongoing conversation
6. No reveal timer - stays anonymous until manual reveal

**Key Features:**
- No matching required - send to any user with ninja profile
- Persistent anonymous chat (no expiration)
- Recipient must allow secret messages in ninja settings
- Creates ongoing conversation thread between users

### Match Secret Message Flow (Step-by-step)

**Match Creation:**
1. Two users swipe right on each other in ninja mode
2. Server creates mutual match with 60-second reveal countdown
3. Both users get match notification with timer
4. NinjaChat created with `matchId`, `timerActive: true`

**Secret Message During Timer:**
1. Either user can send ONE secret message before timer expires
2. App calls `POST /api/ninja/secret-message { matchId, message }`
3. Server validates: match exists, not revealed, no previous secret sent
4. Message stored on Match record AND appended to NinjaChat
5. Other user gets notification with message preview
6. Recipient reads via `GET /api/ninja/chat/:matchId` (sender masked)

**Reveal Decision:**
1. Before timer expires, either user can choose reveal/sneak-away
2. **Reveal**: `POST /api/ninja/reveal { matchId, decision: 'reveal' }`
   - Both users see real profiles and identities
   - Chat continues with normal identities visible
   - All previous messages show real senders
3. **Sneak-away**: Match deleted, chat removed, both users notified
4. **Timer expires**: Auto sneak-away, match expires

**Key Features:**
- Time-limited decision window (60 seconds)
- Only one secret message per match
- Tied to mutual matching system
- Forces reveal/sneak decision

### Technical Implementation Details

**Database Structure:**
```javascript
// Match-based secret message
{
  matchId: ObjectId("..."),           // Links to Match record
  profileSecretChat: false,           // Match-based chat
  isRevealed: false,                  // Controls sender masking
  timerActive: true,                  // 60s countdown active
  revealCountdown: Date,              // Timer deadline
  messages: [...]
}

// Profile-based secret message  
{
  matchId: null,                      // No match required
  profileSecretChat: true,            // Profile-based chat
  isRevealed: false,                  // Always anonymous initially
  timerActive: false,                 // No timer pressure
  revealCountdown: null,              // No deadline
  messages: [...]
}
```

**Message Masking Logic:**
- `isRevealed: false` → `senderId: null, anonymous: true`
- `isRevealed: true` → `senderId: {user object}, anonymous: false`
- Frontend shows "Anonymous" vs real profile based on this flag

**Notification Flow:**
1. `NotificationTriggerService.onNinjaSecretMessage()` called
2. Builds push payload with preview and metadata
3. FCM sends to recipient's device(s)
4. App handles notification tap → navigate to ninja chat
5. Optional: Socket.io emits real-time event for instant UI updates

Sequence (detailed)
- Sender flow
  1. Validate message on client: non-empty, length <= 100 chars.
  2. POST /api/ninja/secret-message { matchId, message } (Authorization required).
  3. On success: update local chat list (lastMessage) and local chat view with an anonymous message. Optionally show a success toast.
  4. If using sockets, optimistically append masked message and reconcile when server ack arrives.

- Server flow (already implemented in `NinjaService.sendSecretMessage`)
  1. Verify match exists, mode === 'ninja', user is a participant.
  2. Enforce: match not revealed, secret not already sent, message length <= 100.
  3. Save secret on Match (secretMessage, secretMessageSender).
  4. Append an anonymous message object to NinjaChat.messages, set `lastMessage` and increment `anonymousMessages`.
  5. Call NotificationTriggerService.onNinjaSecretMessage(...) which builds and sends `ninja_secret_message` push.
  6. Return success payload to sender.

- Recipient flow
  1. Receives push notification (or socket event) including preview and matchId.
  2. On notification tap / app open, navigate to Ninja chat screen for matchId.
  3. Call GET /api/ninja/chat/:matchId?page=1&limit=50 (Authorization required).
  4. Server returns chat + messages. If `chat.isRevealed === false` then messages have `senderId: null` (masked) but full message content is included.
  5. Render messages as anonymous; show reveal countdown (if timerActive and revealCountdown present).

## APIs (summary)

### Profile Secret Message APIs
- **POST /api/ninja/profile-secret-message**
  - Auth required
  - Body: { targetUserId: string, message: string }
  - Success (200): { success: true, message: 'Secret message sent', chatId: string, secretMessage: string }
  - Errors: 400 (validation), 401, 403 (target doesn't allow), 404 (user not found)

- **GET /api/ninja/chat/:chatId?page=1&limit=50** (same endpoint, but for profile chats)
  - Auth required
  - Returns profile-based chat messages (always anonymous until manual reveal)

### Match Secret Message APIs
- **POST /api/ninja/secret-message**
  - Auth required
  - Body: { matchId: string, message: string }
  - Success (200): { success: true, message: 'Secret message sent', secretMessage: string }
  - Errors: 400 (validation), 401, 403 (not participant), 404 (match not found), 409 (already sent)

- **GET /api/ninja/chat/:matchId?page=1&limit=50**
  - Auth required
  - Success (200): { chat: { _id, matchId, isRevealed, revealCountdown, timerActive, anonymousMessages, participants, lastMessage }, messages: [ ... ], pagination }
  - Messages are masked when `isRevealed === false` (senderId:null, anonymous:true). After reveal, sender info is provided.

### Common APIs
- **POST /api/ninja/reveal** (only for matched flows)
  - Body { matchId, decision: 'reveal'|'sneak-away' }
  - Reveal sets `revealStatus='revealed'`, marks chat `isRevealed` and notifies both users.

Notification payload (push)
- type: 'ninja_secret_message'
- data object includes: { chatId, matchId, senderId, senderName (for preview only), preview }
- Body example:
{
  "type": "ninja_secret_message",
  "title": "You received a secret message 💌",
  "body": "Someone sent you a secret message: \"Hey — love your vibe!\"",
  "data": { "matchId": "<id>", "chatId": "<id>", "preview": "Hey — love..." }
}

Socket events (recommended)
- ninja:message
  - Payload: { matchId, chatId, preview, timestamp, anonymous: true }
  - Client: if chat open and matchId matches → append masked message; if closed → update chat list preview/unread count.

- ninja:reveal
  - Payload: { matchId, chatId, revealedProfiles }
  - Client: refresh matches & chat to show real identities.

- ninja:sneak-away
  - Payload: { matchId }
  - Client: remove or mark chat expired.

UI states and components
- Chat List item (Ninja)
  - Participant name: 'Mystery Match' when not revealed
  - Last message: from `chat.lastMessage` (server updated on secret send)
  - Unread badge/anonymousMessages counter

- Chat screen
  - Header: Mystery Match or real profile (if revealed)
  - Messages list:
    - Unrevealed: messages show content but sender label = 'Anonymous' and avatar placeholder
    - Revealed: messages show sender profile and normal chat UI
  - Reveal controls: show countdown and reveal/sneak-away action buttons while timerActive
  - Send secret message UI: only before reveal and only if secret not sent

Edge cases and UX notes
- Single secret per match: block UI send if server returns 'Secret message already sent'.
- Message length: enforce <= 100 chars client-side and handle server 400.
- Reveal race: after any reveal/sneak-away action, refresh match & chat from server (don't rely on local state alone).
- Offline / push reliability: use socket event when available; otherwise fall back to push + API fetch.

Testing checklist
- Sender sends secret → recipient receives push and/or socket event → recipient opens chat and sees masked message.
- Sending >100 chars returns 400.
- Attempt to send after reveal returns an error.
- Reveal within countdown shows real profiles on both clients.
- Sneak-away removes chat and notifies both clients.

## UI Implementation Examples

### Profile Screen Integration
```javascript
// Profile screen - send secret message button
const sendProfileSecretMessage = async (targetUserId, message) => {
  try {
    const response = await axios.post('/api/ninja/profile-secret-message', {
      targetUserId,
      message
    }, { headers: { Authorization: `Bearer ${token}` } });
    
    // Show success and navigate to chat
    showToast('Secret message sent!');
    navigateToNinjaChat(response.data.chatId);
  } catch (error) {
    if (error.response?.data?.details === 'User does not accept secret messages') {
      showToast('This user doesn\'t accept secret messages');
    } else {
      showToast('Failed to send message');
    }
  }
};
```

### Match Flow Integration  
```javascript
// Existing match secret message (during reveal window)
const sendMatchSecretMessage = async (matchId, message) => {
  try {
    await axios.post('/api/ninja/secret-message', {
      matchId,
      message
    }, { headers: { Authorization: `Bearer ${token}` } });
    
    showToast('Secret message sent!');
    refreshChatView();
  } catch (error) {
    handleMatchSecretError(error);
  }
};
```

Questions / Follow-ups
- Want a React component skeleton for the chat UI (with socket + API integration)?
- Want an example FCM payload handler for Android/iOS/web to deep-link into the ninja chat?

---
Document created for UI and mobile engineers. Save this as `docs/NinjaSecretMessageFlow.md` in the repo to share with the team.