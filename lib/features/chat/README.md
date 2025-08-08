# Chat API Usage for UI Implementation

This document outlines how to use the chat API endpoints in the fishing app.

## API Endpoints

### 1. Get User's Matches
```dart
// GET /api/matches
const getMatches = async (token) => {
  const response = await fetch('/api/matches', {
    headers: {'Authorization': `Bearer ${token}`}
  });
  return await response.json();
};
```

### 2. Create or Get Chat Room
```dart
// GET /api/chats/match/:matchId
const getChatRoom = async (token, matchId) => {
  const response = await fetch(`/api/chats/match/${matchId}`, {
    headers: {'Authorization': `Bearer ${token}`}
  });
  return await response.json();
};
```

### 3. Get Chat History
```dart
// GET /api/chats/:chatId/messages?page=1&limit=50
const getChatHistory = async (token, chatId, page = 1, limit = 50) => {
  const response = await fetch(`/api/chats/${chatId}/messages?page=${page}&limit=${limit}`, {
    headers: {'Authorization': `Bearer ${token}`}
  });
  return await response.json();
};
```

### 4. Send a Message
```dart
// POST /api/chats/:chatId/messages
const sendMessage = async (token, chatId, content) => {
  const response = await fetch(`/api/chats/${chatId}/messages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      content,
      messageType: 'text'
    })
  });
  return await response.json();
};
```

### 5. Mark Messages as Seen
```dart
// PUT /api/chats/:chatId/seen
const markMessagesAsSeen = async (token, chatId) => {
  const response = await fetch(`/api/chats/${chatId}/seen`, {
    method: 'PUT',
    headers: {'Authorization': `Bearer ${token}`}
  });
  return await response.json();
};
```

## UI Implementation Tips

### Match List Screen:
- Display all matches with profile pictures and names
- Show last message preview if available
- Clicking on a match opens the chat

### Chat Screen:
- Display messages in a scrollable container
- Show sender's name and profile picture
- Different styling for sent vs received messages
- Input field at bottom for new messages
- Mark messages as seen when chat is opened

### Real-time Updates:
- Consider implementing WebSockets for real-time message delivery
- Periodically poll for new messages if WebSockets aren't available

### AI Suggestions Feature:
- Add a special input mode for slash commands (e.g., "/😉 hello")
- Display AI suggestions in a carousel or dropdown