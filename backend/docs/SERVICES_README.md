# Microservices Architecture

This project has been refactored from a monolithic architecture into three independent microservices. Each service is responsible for a specific domain and can be deployed, scaled, and updated independently.

## Service Overview

### 1. Core API Service (`services/core-api/`)

**Port:** 5000

**Responsibilities:**
- User authentication and session management
- User profile management (CRUD operations)
- Match recording and swipe logic
- Chat message management
- Filter management (per mode)
- Mode switching and profile transformations
- All existing frontend-facing API endpoints

**Data Ownership:**
- User collection (exclusive write)
- Match collection (exclusive write)
- Chat collection (exclusive write)
- Filter collection (exclusive write)
- Mode-specific profile collections

**Key Routes:**
```
POST   /api/auth/login
POST   /api/auth/register
GET    /api/users/:id
PUT    /api/users/:id
POST   /api/matches/swipe
GET    /api/matches/recommendations
GET    /api/chats/:matchId
POST   /api/chats/:matchId/messages
GET    /api/filters
PUT    /api/filters
POST   /api/modes/switch
```

**External Dependencies:**
- MongoDB (shared instance)
- AI Service (HTTP calls for recommendations)
- Worker Service (HTTP calls for events)

---

### 2. AI Service (`services/ai-service/`)

**Port:** 5001

**Responsibilities:**
- Generate personalized recommendations using ML models
- Score profiles using photo and face analysis
- Analyze photos for quality and face detection
- Analyze faces for features and compatibility
- Manage discovery categories
- Apply mode-specific scoring adjustments
- Cache recommendation results

**Data Ownership:**
- RecommendationCache collection (exclusive write)
- DiscoveryCategory collection (exclusive write)
- PhotoAnalysisResult collection (exclusive write)
- FaceAnalysisResult collection (exclusive write)

**Key Routes:**
```
POST   /api/recommendations
POST   /api/analysis/photos
POST   /api/analysis/faces
GET    /api/discovery/categories
POST   /api/discovery/reset
GET    /api/health
```

**External Dependencies:**
- MongoDB (shared instance, read-only for User/Match/Chat/Filter)
- TensorFlow.js (ML models)
- Face-api.js (face detection)

**Note:** AI Service is stateless and reads User/Match/Filter data directly from MongoDB. This is acceptable for MVP but creates tight coupling. Future improvement: Core API should provide user/filter snapshots via HTTP API.

---

### 3. Worker Service (`services/worker-service/`)

**Port:** 5002

**Responsibilities:**
- Process swipe events from Core API
- Process match events from Core API
- Generate and queue notifications
- Deliver notifications (Firebase, Email, In-app)
- Update gamification stats and badges
- Run scheduled cron jobs (hourly ninja expiration, daily resets)
- Manage challenges and rewards

**Data Ownership:**
- Notification collection (exclusive write)
- Gamification collection (exclusive write)
- Challenge collection (exclusive write)
- JobStatus collection (exclusive write)

**Key Routes:**
```
POST   /api/events/swipe
POST   /api/events/match
POST   /api/notifications/queue
POST   /api/gamification/update
GET    /api/jobs/status
POST   /api/jobs/retry
GET    /api/health
```

**External Dependencies:**
- MongoDB (shared instance, read-only for User/Match/Chat/Filter)
- Firebase Admin SDK (push notifications)
- Nodemailer (email notifications)
- node-cron (job scheduling)

**Background Jobs:**
- Hourly: Expire ninja matches
- Daily (midnight): Reset swipe limits, reset challenges, update leaderboards
- Continuous: Process notification queue

---

## Shared Utilities (`services/shared/`)

Common utilities and API contracts shared across all services:

- `api-contracts/` - Inter-service HTTP API contracts
- `utils/` - Shared utilities (logger, JWT, error handler)
- `types/` - Shared TypeScript types

---

## Getting Started

### Local Development with Docker Compose

```bash
# Start all services with MongoDB
docker-compose up

# Services will be available at:
# - Core API: http://localhost:5000
# - AI Service: http://localhost:5001
# - Worker Service: http://localhost:5002
# - MongoDB: mongodb://localhost:27017
```

### Individual Service Development

Each service can be developed independently:

```bash
# Core API
cd services/core-api
npm install
npm run dev

# AI Service
cd services/ai-service
npm install
npm run dev

# Worker Service
cd services/worker-service
npm install
npm run dev
```

---

## Environment Configuration

Each service requires environment variables. See `.env.example` in each service directory for required variables.

**Core API (.env):**
```
PORT=5000
NODE_ENV=production
DATABASE_URL=mongodb://...
JWT_SECRET=...
SERVICE_JWT_SECRET=...
AI_SERVICE_URL=http://ai-service:5001
WORKER_SERVICE_URL=http://worker-service:5002
```

**AI Service (.env):**
```
PORT=5001
NODE_ENV=production
DATABASE_URL=mongodb://...
SERVICE_JWT_SECRET=...
CACHE_TTL=300
```

**Worker Service (.env):**
```
PORT=5002
NODE_ENV=production
DATABASE_URL=mongodb://...
SERVICE_JWT_SECRET=...
FIREBASE_CONFIG=...
SMTP_CONFIG=...
```

---

## Inter-Service Communication

Services communicate via HTTP APIs with JWT authentication:

### Core API → AI Service
- `POST /api/recommendations` - Get personalized recommendations
- `POST /api/analysis/photos` - Analyze photo quality
- `POST /api/analysis/faces` - Analyze facial features
- `GET /api/discovery/categories` - Get discovery categories

### Core API → Worker Service
- `POST /api/events/swipe` - Record swipe event
- `POST /api/events/match` - Record match event
- `POST /api/notifications/queue` - Queue notification
- `POST /api/gamification/update` - Update gamification

**Error Handling:**
- Retry logic with exponential backoff (1s, 2s, 4s, max 3 retries)
- Circuit breaker pattern for cascading failures
- Graceful degradation when services are unavailable

---

## Data Consistency

- Each service owns its data and has exclusive write access
- Services read shared data (User, Match, Chat, Filter) from MongoDB
- Event publishing ensures eventual consistency
- Local caching reduces inter-service calls

---

## Monitoring & Health Checks

Each service exposes a health check endpoint:

```
GET /health (Core API)
GET /api/health (AI Service)
GET /api/health (Worker Service)
```

Health checks verify:
- Database connectivity
- Service dependencies
- ML model availability (AI Service)
- Job scheduler status (Worker Service)

---

## Backward Compatibility

All existing API endpoints remain unchanged:
- Same paths, methods, and response formats
- No client-side code changes required
- All existing business logic preserved
- All existing database collections unchanged

---

## Monolith Archive

The original monolithic code has been archived in `backup/monolith-archive/src/` for reference. This archive contains:
- Original service implementations
- Original route handlers
- Original business logic

The monolith code is no longer used in production but is kept for reference during the transition period.

---

## Deployment

### Docker Images

Each service has its own Dockerfile:
- `services/core-api/Dockerfile`
- `services/ai-service/Dockerfile`
- `services/worker-service/Dockerfile`

### Docker Compose

For local development and testing:
```bash
docker-compose up
```

### Production Deployment

Each service can be deployed independently using:
- Kubernetes
- AWS ECS
- Docker Swarm
- Any container orchestration platform

---

## Troubleshooting

### Service Communication Issues
1. Check service URLs in environment variables
2. Verify services are running and healthy
3. Check logs for retry attempts and circuit breaker status

### Database Issues
1. Verify MongoDB connection string
2. Check database permissions
3. Verify collections exist

### Performance Issues
1. Check cache hit rates in AI Service
2. Monitor inter-service call latency
3. Check database query performance

---

## Future Improvements

1. **AI Service Statelessness:** Replace direct MongoDB reads with Core API snapshots
2. **Event Sourcing:** Implement event sourcing for better auditability
3. **Message Queue:** Add Kafka/RabbitMQ for asynchronous communication
4. **Service Mesh:** Implement Istio for advanced traffic management
5. **GraphQL Gateway:** Add GraphQL gateway for flexible client queries

---

## Support

For issues or questions about the microservices architecture, refer to:
- `.kiro/specs/microservices-refactor/design.md` - Detailed design document
- `.kiro/specs/microservices-refactor/requirements.md` - Requirements document
- `.kiro/specs/microservices-refactor/tasks.md` - Implementation tasks
