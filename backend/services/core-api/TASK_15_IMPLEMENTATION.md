# Task 15 Implementation: Update Core API Match Controller to Call Worker Service for Events

## Overview
This implementation adds asynchronous event queuing for Worker Service communication in the Core API. When users swipe or create matches, events are queued locally and processed asynchronously without blocking the API response.

## Files Created

### 1. EventQueue Model (`src/models/EventQueue.ts`)
- Mongoose model for persisting events to MongoDB
- Tracks event status: pending, processing, completed, failed
- Includes retry count and error tracking
- Indexes for efficient querying of pending and failed events

**Key Fields:**
- `eventType`: 'swipe' or 'match'
- `userId`, `targetUserId`: User IDs involved
- `matchId`: Match ID (for match events)
- `swipeType`: 'like' or 'pass' (for swipe events)
- `mode`: Game mode (swipeSizzle, ninja, roam, backdoor)
- `status`: Current processing status
- `retryCount`: Number of retry attempts
- `payload`: Full event data for Worker Service

### 2. EventQueueService (`src/services/match/eventQueueService.ts`)
- Manages event queuing and processing
- Provides functions:
  - `queueSwipeEvent()`: Queue a swipe event
  - `queueMatchEvent()`: Queue a match event
  - `processPendingEvents()`: Process pending events (called periodically)
  - `retryFailedEvents()`: Retry failed events with backoff
  - `getEventQueueStats()`: Get queue statistics
  - `cleanupOldEvents()`: Clean up completed events older than 7 days

**Key Features:**
- Asynchronous event processing
- Exponential backoff retry logic (1s, 2s, 4s)
- Max 3 retries per event
- Automatic cleanup of old events

### 3. EventProcessor (`src/services/match/eventProcessor.ts`)
- Background job processor that runs periodically
- Manages three intervals:
  - **Processing interval** (5 seconds): Process pending events
  - **Retry interval** (30 seconds): Retry failed events
  - **Cleanup interval** (1 hour): Clean up old completed events

**Key Functions:**
- `startEventProcessor()`: Start background processing
- `stopEventProcessor()`: Stop background processing (graceful shutdown)
- `getEventProcessorStatus()`: Get processor status and queue stats

### 4. Updated matchService (`src/services/match/matchService.ts`)
- Modified `swipeProfileService()` to queue events asynchronously
- When a swipe is recorded:
  1. Swipe is saved to Match collection immediately
  2. Swipe event is queued for Worker Service (non-blocking)
  3. If mutual match detected, match events are queued for both users
  4. Response is returned immediately to client

**Key Changes:**
- Added imports for Worker Service client and event queue service
- Swipe events are queued asynchronously with `.catch()` to prevent blocking
- Match events are queued for both users when mutual match occurs
- No waiting for Worker Service responses

### 5. Updated matchController (`src/controllers/matchController.ts`)
- Fixed `swipeProfile()` response format
- Returns immediately with swipe result
- Fixed fatigue status error handling

### 6. Updated Core API App (`src/app.ts`)
- Event processor is started during app initialization
- Graceful shutdown handlers for SIGTERM and SIGINT
- Event processor is stopped before server closes

## How It Works

### Swipe Flow
```
1. Client sends: POST /api/matches/swipe/:targetUserId
2. Core API validates request
3. Core API records swipe in Match collection
4. Core API checks for mutual match
5. Core API queues swipe event (async, non-blocking)
6. IF mutual match:
   - Core API queues match events for both users (async)
7. Core API returns response immediately to client
8. Background processor picks up queued events
9. Background processor calls Worker Service
10. Worker Service processes events (gamification, notifications, etc.)
```

### Event Processing Flow
```
1. Event Processor starts on app initialization
2. Every 5 seconds: Process pending events
   - Fetch up to 10 pending events
   - Call Worker Service for each event
   - Mark as completed or failed
3. Every 30 seconds: Retry failed events
   - Fetch events that failed and haven't been retried recently
   - Retry with exponential backoff
4. Every hour: Clean up old events
   - Delete completed events older than 7 days
```

### Retry Logic
- **Max retries**: 3
- **Backoff**: 1s, 2s, 4s
- **Retry condition**: Event failed and last retry was >30 seconds ago
- **Final state**: After 3 retries, event marked as failed

## Requirements Met

✅ **Requirement 1.4**: Core API records swipes and detects mutual matches
✅ **Requirement 1.9**: Core API publishes events to Worker Service asynchronously
✅ **Requirement 4.5**: Core API calls Worker Service for swipe events
✅ **Requirement 4.6**: Core API calls Worker Service for match events
✅ **Requirement 4.9**: Retry logic with exponential backoff implemented
✅ **Requirement 8.3**: Error handling and resilience patterns implemented

## Key Features

1. **Asynchronous Processing**: Events are queued and processed in background, not blocking API responses
2. **Local Event Queue**: Events persisted to MongoDB for reliability
3. **Retry Logic**: Failed events are retried with exponential backoff
4. **Circuit Breaker**: Worker Service client includes circuit breaker pattern
5. **Graceful Shutdown**: Event processor stops cleanly on SIGTERM/SIGINT
6. **Monitoring**: Event queue statistics available for monitoring
7. **Cleanup**: Old completed events automatically cleaned up

## Testing

Two test suites created:

### 1. EventQueueService Tests (`src/services/match/__tests__/eventQueueService.test.ts`)
- Tests event queuing functionality
- Tests event persistence
- Tests queue statistics
- Tests event processing

### 2. Match Service Integration Tests (`src/services/match/__tests__/matchServiceWorkerIntegration.test.ts`)
- Tests asynchronous swipe processing
- Tests event queuing on swipe
- Tests match event queuing
- Tests immediate response to client
- Tests payload correctness
- Tests resilience when Worker Service is unavailable

## Configuration

No additional configuration required. The event processor starts automatically when the Core API starts.

## Monitoring

Event queue status can be monitored via:
```typescript
const { getEventProcessorStatus } = require('./services/match/eventProcessor');
const status = await getEventProcessorStatus();
// Returns: { running: boolean, stats: { pending, processing, completed, failed, total } }
```

## Future Improvements

1. Add metrics/monitoring endpoint for event queue status
2. Add admin endpoint to manually retry failed events
3. Add event queue dashboard
4. Implement dead letter queue for permanently failed events
5. Add distributed tracing for event processing
