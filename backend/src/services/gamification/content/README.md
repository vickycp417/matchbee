# Emergency Swipe Service

The EmergencySwipeService provides alternative ways for users to earn swipes when they've exhausted both their free daily swipes and points balance. This service implements four different methods for earning emergency swipes with appropriate usage limits and cooldown periods.

## Features

### 1. Ad-Based Swipes
- **Reward**: 3 swipes (30 points equivalent)
- **Daily Limit**: 10 ads
- **Cooldown**: 5 minutes between ads
- **Requirements**: Watch full 30-second advertisement

### 2. Mini-Challenge Swipes
- **Reward**: 5 swipes (50 points equivalent)
- **Daily Limit**: 5 challenges
- **Cooldown**: 15 minutes between challenges
- **Requirements**: Complete quick challenge task

### 3. Content Upload Swipes
- **Reward**: 8 swipes (80 points equivalent)
- **Daily Limit**: 3 uploads
- **Cooldown**: 30 minutes between uploads
- **Requirements**: Upload quality photo/video content

### 4. Friend Referral Swipes
- **Reward**: 20 swipes (200 points equivalent)
- **Daily Limit**: 2 referrals
- **Cooldown**: 60 minutes between referrals
- **Requirements**: Friend must complete registration

## Usage

### Basic Service Usage

```typescript
import { EmergencySwipeService } from './emergencySwipeService';

const emergencyService = new EmergencySwipeService();
await emergencyService.initialize();

// Get available options for a user
const options = await emergencyService.getEmergencyOptions(userId);

// Award swipes for watching an ad
const reward = await emergencyService.watchAdForSwipes(userId, adId);
```

### API Endpoints

The service is exposed through REST API endpoints:

- `GET /api/emergency-swipes/options` - Get available emergency options
- `GET /api/emergency-swipes/limits` - Check usage limits
- `POST /api/emergency-swipes/watch-ad` - Award swipes for ad viewing
- `POST /api/emergency-swipes/mini-challenge` - Award swipes for challenge completion
- `POST /api/emergency-swipes/upload-content` - Award swipes for content upload
- `POST /api/emergency-swipes/refer-friend` - Award swipes for friend referral

### Example API Response

```json
{
  "success": true,
  "data": {
    "options": [
      {
        "method": "ad",
        "swipesAwarded": 3,
        "pointsEquivalent": 30,
        "available": true,
        "cooldownRemaining": 0,
        "description": "Watch a 30-second ad to earn 3 swipes",
        "requirements": ["Watch full advertisement"]
      }
    ]
  }
}
```

## Integration Points

### With Ad Service
The service integrates with the existing AdService to track ad impressions and validate ad completion.

### With Challenge System
Mini-challenges are validated through the existing challenge system to ensure legitimate completion.

### With Content System
Content uploads are validated to ensure they meet quality standards and belong to the requesting user.

### With Referral System
Friend referrals are validated to ensure the referred user is new and has completed registration.

## Abuse Prevention

### Usage Limits
- Daily limits prevent excessive usage of each method
- Limits reset at midnight local time
- Counters are tracked in the UserGamification model

### Cooldown Periods
- Prevent rapid successive usage of the same method
- Different cooldown periods for each method based on value
- Cooldowns are enforced server-side

### Validation
- All rewards require validation of the underlying action
- Server-side verification prevents client-side manipulation
- Integration with existing systems ensures authenticity

## Error Handling

The service provides comprehensive error handling for:
- Invalid user IDs or missing gamification profiles
- Exceeded usage limits or active cooldowns
- Failed validations for ads, challenges, content, or referrals
- Database connection issues or transaction failures

## Monitoring and Analytics

The service tracks:
- Total emergency swipes used per user
- Usage patterns across different methods
- Success/failure rates for each method
- Daily and weekly usage statistics

This data is stored in the UserGamification model and can be used for:
- Optimizing reward values and limits
- Identifying abuse patterns
- Improving user experience
- Revenue optimization for ad-based rewards