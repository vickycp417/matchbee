# Task 18: Create AI Service Recommendation Routes and Controller

## Implementation Summary

This document outlines the implementation of Task 18: Create AI Service recommendation routes and controller.

## Files Created

1. **services/ai-service/src/controllers/recommendationController.ts**
   - Handles HTTP requests for recommendations
   - Validates request body using express-validator
   - Calls RecommendationService to generate recommendations
   - Returns formatted response with recommendations, cache status, and TTL

2. **services/ai-service/src/routes/recommendations.ts**
   - Defines POST /api/recommendations endpoint
   - Implements comprehensive request validation:
     - userId: required string
     - latitude: required float (-90 to 90)
     - longitude: required float (-180 to 180)
     - mode: required enum (ninja, roam, backdoor, swipesizzle)
     - limit: optional integer (1-100, default 20)
     - filters: optional object with:
       - ageRange: { min, max } (18-120)
       - distance: integer (1-500 km)
       - interests: array of strings
   - Applies serviceAuthMiddleware for JWT token validation
   - Returns structured response with recommendations and metadata

3. **services/ai-service/src/services/recommendation/recommendationService.ts**
   - Core recommendation generation logic
   - Implements caching with 5-minute TTL
   - Generates recommendations with:
     - userId: identifier of recommended user
     - score: overall compatibility score (0-1)
     - photoScores: array of photo quality scores
     - faceAnalysis: facial feature analysis with quality metric
     - modeAdjustment: mode-specific score adjustment
   - Placeholder implementation for MVP (will be replaced in Task 22)

4. **services/ai-service/src/services/recommendation/cacheService.ts**
   - MongoDB-backed caching service
   - Stores cache entries with TTL
   - Automatic expiration using MongoDB TTL index
   - Methods: get(), set(), delete(), clear(), getStats()
   - Graceful error handling (cache failures don't break service)

5. **services/ai-service/src/routes/__tests__/recommendations.test.ts**
   - Comprehensive test suite for recommendations endpoint
   - Tests authentication, validation, and response format
   - Tests all valid modes and filter combinations
   - Tests edge cases and error conditions

## Requirements Mapping

### Requirement 2.1: AI Service Architecture
✅ WHEN the AI Service starts, THEN it SHALL initialize on port 5001 with all recommendation, scoring, and analysis routes
- Implementation: Routes registered in app.ts, service runs on port 5001

### Requirement 2.2: Recommendation Generation
✅ WHEN the Core API requests recommendations, THEN the AI Service SHALL generate personalized recommendations using enhanced scoring algorithms
- Implementation: RecommendationService.getRecommendations() generates recommendations with scoring

### Requirement 4.1: Inter-Service Communication
✅ WHEN Core API needs recommendations, THEN it SHALL call `POST /api/recommendations` on AI Service with user context
- Implementation: POST /api/recommendations endpoint accepts all required parameters

## Endpoint Specification

### POST /api/recommendations

**Authentication:** Service JWT token required (Bearer token in Authorization header)

**Request Body:**
```json
{
  "userId": "user123",
  "latitude": 40.7128,
  "longitude": -74.0060,
  "mode": "ninja",
  "limit": 20,
  "filters": {
    "ageRange": { "min": 25, "max": 35 },
    "distance": 50,
    "interests": ["travel", "music"]
  }
}
```

**Response (Success - 200):**
```json
{
  "success": true,
  "recommendations": [
    {
      "userId": "user456",
      "score": 0.92,
      "photoScores": [0.85, 0.90, 0.88],
      "faceAnalysis": { "quality": 0.95, "features": {} },
      "modeAdjustment": 0.05
    }
  ],
  "cached": false,
  "ttl": 300,
  "count": 1
}
```

**Response (Validation Error - 400):**
```json
{
  "success": false,
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "details": [...]
}
```

**Response (Authentication Error - 401):**
```json
{
  "success": false,
  "message": "Service authentication required",
  "code": "NO_SERVICE_TOKEN"
}
```

## Validation Rules

1. **userId**: Required, non-empty string
2. **latitude**: Required, float between -90 and 90
3. **longitude**: Required, float between -180 and 180
4. **mode**: Required, one of: ninja, roam, backdoor, swipesizzle
5. **limit**: Optional, integer between 1 and 100 (default: 20)
6. **filters.ageRange.min**: Optional, integer >= 18
7. **filters.ageRange.max**: Optional, integer <= 120
8. **filters.ageRange**: min must be <= max
9. **filters.distance**: Optional, integer between 1 and 500
10. **filters.interests**: Optional, array of strings

## Caching Strategy

- Cache key: `recommendations:{userId}:{mode}:{filters}`
- TTL: 5 minutes (300 seconds)
- Storage: MongoDB collection with automatic expiration
- Cache hit returns cached results with `cached: true`
- Cache miss generates new recommendations with `cached: false`

## Mode-Specific Adjustments

- ninja: +0.05 adjustment
- roam: +0.03 adjustment
- backdoor: +0.02 adjustment
- swipesizzle: +0.01 adjustment

## Testing

Run tests with:
```bash
npm test -- services/ai-service/src/routes/__tests__/recommendations.test.ts
```

Test coverage includes:
- Authentication validation
- Request body validation
- All valid modes
- Optional filters
- Edge cases and error conditions
- Response format validation

## Future Improvements (Task 22)

The current implementation uses placeholder recommendation generation. Task 22 will:
1. Implement actual recommendation engine with ML scoring
2. Query User collection for candidates
3. Apply photo scoring ML models
4. Apply face analysis
5. Apply mode-specific scoring adjustments
6. Return top N recommendations sorted by score

## Integration Notes

- Requires SERVICE_JWT_SECRET environment variable
- Requires MongoDB connection (MONGODB_URI)
- Requires express-validator for request validation
- Integrates with existing error handling middleware
- Follows existing logging patterns
