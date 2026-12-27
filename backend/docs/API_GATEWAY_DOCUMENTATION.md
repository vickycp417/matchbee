# API Gateway - Single Port Access ✅

## Overview

The API Gateway provides a **single entry point** for all microservices. The UI only needs to call **port 5000** instead of managing multiple ports.

```
UI/Frontend
    ↓
Port 5000 (Core API + Gateway)
    ├─→ Core API endpoints (Auth, Users, Matches, Chats, etc.)
    ├─→ AI Service endpoints (Recommendations, Analysis, Discovery)
    └─→ Worker Service endpoints (Events, Notifications, Gamification, Jobs)
```

## Single Port Access

### Base URL
```
http://localhost:5000
```

All requests go through this single port. The gateway automatically routes them to the appropriate microservice.

## API Endpoints

### Core API Endpoints (Direct on Port 5000)

#### Authentication
```
POST   /api/auth/login
POST   /api/auth/register
POST   /api/auth/logout
GET    /api/auth/verify
```

#### Users
```
GET    /api/users/:id
PUT    /api/users/:id
POST   /api/users/profile
GET    /api/users/profile
DELETE /api/users/:id
```

#### Matches
```
POST   /api/matches/swipe
GET    /api/matches/recommendations
GET    /api/matches/:id
GET    /api/matches/history
```

#### Chats
```
GET    /api/chats
GET    /api/chats/:chatId
POST   /api/chats/:chatId/messages
GET    /api/chats/:chatId/history
```

#### Filters
```
GET    /api/filters
PUT    /api/filters
POST   /api/filters/reset
```

#### Modes
```
POST   /api/modes/switch
GET    /api/modes/current
GET    /api/modes/available
```

#### Other Core Endpoints
```
GET    /api/health
GET    /api/otp/send
POST   /api/otp/verify
GET    /api/place/search
GET    /api/interests
POST   /api/interests/update
```

---

### AI Service Endpoints (Routed via Gateway)

#### Recommendations
```
POST   /api/recommendations
GET    /api/recommendations/cached
POST   /api/recommendations/refresh
```

#### Photo Analysis
```
POST   /api/analysis/photos
GET    /api/analysis/photos/:id
```

#### Face Analysis
```
POST   /api/analysis/faces
GET    /api/analysis/faces/:id
```

#### Discovery
```
GET    /api/discovery/categories
POST   /api/discovery/reset
GET    /api/discovery/:categoryId
```

#### AI Health
```
GET    /api/health
```

---

### Worker Service Endpoints (Routed via Gateway)

#### Events
```
POST   /api/events/swipe
POST   /api/events/match
POST   /api/events/message
GET    /api/events/status
```

#### Notifications
```
POST   /api/notifications/queue
GET    /api/notifications/pending
POST   /api/notifications/send
GET    /api/notifications/history
```

#### Gamification
```
POST   /api/gamification/update
GET    /api/gamification/stats
GET    /api/gamification/badges
GET    /api/gamification/leaderboard
```

#### Jobs
```
GET    /api/jobs/status
POST   /api/jobs/retry
GET    /api/jobs/history
```

---

## Example Requests

### Login (Core API)
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

### Get Recommendations (AI Service via Gateway)
```bash
curl -X POST http://localhost:5000/api/recommendations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "userId": "user123",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "mode": "swipesizzle",
    "limit": 20
  }'
```

### Send Message (Core API)
```bash
curl -X POST http://localhost:5000/api/chats/chat123/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "content": "Hello!",
    "messageType": "text"
  }'
```

### Record Swipe Event (Worker Service via Gateway)
```bash
curl -X POST http://localhost:5000/api/events/swipe \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "userId": "user123",
    "targetUserId": "user456",
    "action": "like",
    "mode": "swipesizzle"
  }'
```

### Get Gamification Stats (Worker Service via Gateway)
```bash
curl -X GET http://localhost:5000/api/gamification/stats \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## How the Gateway Works

### Request Flow

1. **UI sends request** to `http://localhost:5000/api/recommendations`
2. **Core API receives** the request
3. **Gateway checks** the path pattern
4. **Gateway forwards** to appropriate service:
   - `/api/recommendations*` → AI Service (5001)
   - `/api/analysis*` → AI Service (5001)
   - `/api/discovery*` → AI Service (5001)
   - `/api/events*` → Worker Service (5002)
   - `/api/notifications*` → Worker Service (5002)
   - `/api/gamification*` → Worker Service (5002)
   - `/api/jobs*` → Worker Service (5002)
   - All other paths → Core API (5000)
5. **Service processes** the request
6. **Gateway returns** response to UI

### Error Handling

If a microservice is unavailable, the gateway returns:
```json
{
  "success": false,
  "message": "Service unavailable",
  "code": "SERVICE_UNAVAILABLE"
}
```

---

## Configuration

### Environment Variables

The gateway uses these environment variables (set in `.env`):

```env
# Core API
PORT=5000
NODE_ENV=development

# Service URLs (for gateway routing)
AI_SERVICE_URL=http://localhost:5001
WORKER_SERVICE_URL=http://localhost:5002
```

### Service URLs

- **Core API**: `http://localhost:5000`
- **AI Service**: `http://localhost:5001` (internal only)
- **Worker Service**: `http://localhost:5002` (internal only)

---

## Benefits

✅ **Single Port**: UI only needs to know about port 5000
✅ **Transparent Routing**: Gateway handles service discovery
✅ **Backward Compatible**: All existing endpoints work
✅ **Error Handling**: Graceful degradation if services are down
✅ **Request Forwarding**: Headers and authentication are preserved
✅ **Logging**: All requests are logged for debugging

---

## Testing

### Health Check
```bash
curl http://localhost:5000/api/health
```

### Test All Services
```bash
# Core API
curl http://localhost:5000/api/health

# AI Service (via gateway)
curl http://localhost:5000/api/health

# Worker Service (via gateway)
curl http://localhost:5000/api/health
```

---

## Troubleshooting

### Service Unavailable Error
- Check if all microservices are running
- Verify service URLs in `.env`
- Check firewall/network connectivity

### Request Timeout
- Increase timeout in gateway configuration
- Check service logs for errors
- Verify database connectivity

### Authentication Issues
- Ensure JWT token is included in headers
- Check token expiration
- Verify JWT_SECRET is consistent across services

---

## Next Steps

1. Update UI to use `http://localhost:5000` as base URL
2. Remove hardcoded port numbers from UI code
3. Test all endpoints through the gateway
4. Monitor gateway logs for any issues
5. Deploy to production with proper load balancing

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend/UI                              │
│              (Single Port: 5000)                            │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │   Core API (Port 5000)         │
        │  + API Gateway                 │
        │  + Auth, Users, Matches, Chats │
        └────────────────────────────────┘
                    │
        ┌───────────┼───────────┐
        │           │           │
        ▼           ▼           ▼
    ┌────────┐ ┌────────┐ ┌────────┐
    │   AI   │ │ Worker │ │MongoDB │
    │Service │ │Service │ │ Atlas  │
    │(5001)  │ │(5002)  │ │        │
    └────────┘ └────────┘ └────────┘
```

---

## Summary

The API Gateway provides a **monolithic experience** while maintaining a **microservices architecture**. The UI can call a single port (5000) and the gateway transparently routes requests to the appropriate microservice.

**No changes needed in UI code** - just use `http://localhost:5000` as the base URL!
