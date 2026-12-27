# Quick Start Guide - Dating App Microservices

## ✅ All Services Running

```
✅ Core API (5000)     - npm run start
✅ AI Service (5001)   - npm run dev
✅ Worker Service (5002) - npm run dev
```

## 🎯 Single Port for UI

**Use this URL in your frontend:**
```
http://localhost:5000
```

That's it! The API Gateway handles routing to all microservices.

---

## 📋 Quick API Examples

### 1. Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'
```

### 2. Get Recommendations (AI Service)
```bash
curl -X POST http://localhost:5000/api/recommendations \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId":"user123",
    "latitude":40.7128,
    "longitude":-74.0060,
    "mode":"swipesizzle",
    "limit":20
  }'
```

### 3. Send Message
```bash
curl -X POST http://localhost:5000/api/chats/chat123/messages \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"content":"Hello!","messageType":"text"}'
```

### 4. Record Swipe (Worker Service)
```bash
curl -X POST http://localhost:5000/api/events/swipe \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId":"user123",
    "targetUserId":"user456",
    "action":"like",
    "mode":"swipesizzle"
  }'
```

### 5. Get Gamification Stats (Worker Service)
```bash
curl -X GET http://localhost:5000/api/gamification/stats \
  -H "Authorization: Bearer TOKEN"
```

---

## 🔧 Service Management

### Start Services
```bash
# Terminal 1: Core API
cd services/core-api
npm run start

# Terminal 2: AI Service
cd services/ai-service
npm run dev

# Terminal 3: Worker Service
cd services/worker-service
npm run dev
```

### Stop Services
```bash
# Windows PowerShell
Stop-Process -Id 21  # Core API
Stop-Process -Id 17  # AI Service
Stop-Process -Id 20  # Worker Service
```

### Check Service Status
```bash
# Health check
curl http://localhost:5000/api/health
```

---

## 📚 API Endpoints by Service

### Core API (Direct)
- `/api/auth/*` - Authentication
- `/api/users/*` - User management
- `/api/matches/*` - Matching
- `/api/chats/*` - Messaging
- `/api/filters/*` - Filters
- `/api/modes/*` - Mode switching
- `/api/health` - Health check

### AI Service (via Gateway)
- `/api/recommendations/*` - Get recommendations
- `/api/analysis/*` - Photo/face analysis
- `/api/discovery/*` - Discovery categories

### Worker Service (via Gateway)
- `/api/events/*` - Event processing
- `/api/notifications/*` - Notifications
- `/api/gamification/*` - Gamification
- `/api/jobs/*` - Job management

---

## 🗄️ Database

**MongoDB Atlas**
- Project: vickyproject-4149f
- Database: dating-app
- Connection: Automatic (via .env)

---

## 🔐 Authentication

All protected endpoints require:
```
Authorization: Bearer <JWT_TOKEN>
```

Get token from login endpoint:
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'
```

Response includes `token` field.

---

## 📝 Environment Variables

Located in `.env` files:

**Core API** (`services/core-api/.env`)
```
PORT=5000
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your_jwt_secret
AI_SERVICE_URL=http://localhost:5001
WORKER_SERVICE_URL=http://localhost:5002
```

**AI Service** (`services/ai-service/.env`)
```
PORT=5001
MONGODB_URI=mongodb+srv://...
SERVICE_JWT_SECRET=your_service_jwt_secret
```

**Worker Service** (`services/worker-service/.env`)
```
PORT=5002
MONGODB_URI=mongodb+srv://...
SERVICE_JWT_SECRET=your_service_jwt_secret
FIREBASE_PROJECT_ID=vickyproject-4149f
```

---

## 🐛 Troubleshooting

### Service Won't Start
1. Check if port is already in use
2. Verify MongoDB connection
3. Check `.env` file configuration
4. Review error logs

### API Gateway Not Routing
1. Ensure all services are running
2. Check service URLs in `.env`
3. Verify network connectivity
4. Check firewall settings

### Authentication Failed
1. Verify JWT token is valid
2. Check token expiration
3. Ensure JWT_SECRET matches
4. Include `Authorization: Bearer TOKEN` header

---

## 📊 Architecture

```
Frontend (UI)
    ↓
http://localhost:5000 (Single Port)
    ↓
Core API + Gateway
    ├─→ Core API endpoints
    ├─→ AI Service (5001)
    └─→ Worker Service (5002)
    ↓
MongoDB Atlas
```

---

## ✨ Features

✅ User authentication & profiles
✅ AI-powered recommendations
✅ Real-time chat messaging
✅ Swipe-based matching
✅ Gamification & rewards
✅ Push notifications
✅ Multiple dating modes
✅ Photo analysis
✅ Face detection

---

## 📖 Documentation

- `API_GATEWAY_DOCUMENTATION.md` - Complete API reference
- `MICROSERVICES_RUNNING.md` - Service details
- `services/core-api/IMPLEMENTATION_NOTES.md` - Implementation details

---

## 🚀 Next Steps

1. ✅ All services running
2. ✅ API Gateway configured
3. ✅ Single port access ready
4. → Update UI to use `http://localhost:5000`
5. → Test all endpoints
6. → Deploy to production

---

## 💡 Tips

- Use Postman for API testing
- Check logs for debugging
- Monitor service health regularly
- Keep services running in separate terminals
- Use `npm run dev` for development (auto-reload)
- Use `npm run start` for production

---

**Ready to go! 🎉**

Your dating app is running on a single port with full microservices architecture!
