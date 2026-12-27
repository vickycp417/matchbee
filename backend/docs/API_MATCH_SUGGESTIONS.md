# Match Suggestions API - Response Format

## Endpoint: `GET /api/matches?mode=swipeSizzle&page=1&limit=20`

## ✅ Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "profiles": [
      {
        "_id": "507f1f77bcf86cd799439011",
        "name": "Sarah",
        "age": 26,
        "gender": "female",
        "bio": "Adventure seeker 🌍 Love hiking and trying new restaurants. Looking for something genuine!",
        "interests": ["travel", "hiking", "cooking", "reading"],
        "profilePictures": [
          "https://cdn.example.com/sarah-1.jpg",
          "https://cdn.example.com/sarah-2.jpg",
          "https://cdn.example.com/sarah-3.jpg"
        ],
        "location": {
          "type": "Point",
          "coordinates": [-74.0060, 40.7128]
        },
        "relevanceScore": 87,
        "scoreBreakdown": {
          "historyPreference": 35,
          "bioCompatibility": 28,
          "interestOverlap": 18,
          "profileCompleteness": 10
        },
        "matchingReasons": [
          "Matches your preferences",
          "Bio shows good compatibility",
          "85% interest match",
          "Complete profile"
        ]
      },
      {
        "_id": "507f1f77bcf86cd799439012",
        "name": "Jessica",
        "age": 25,
        "gender": "female",
        "bio": "Artist 🎨 Coffee enthusiast. Let's have deep conversations over cappuccino ☕",
        "interests": ["art", "coffee", "music", "travel"],
        "profilePictures": [
          "https://cdn.example.com/jessica-1.jpg",
          "https://cdn.example.com/jessica-2.jpg"
        ],
        "location": {
          "type": "Point",
          "coordinates": [-74.0050, 40.7140]
        },
        "relevanceScore": 82,
        "scoreBreakdown": {
          "historyPreference": 32,
          "bioCompatibility": 26,
          "interestOverlap": 16,
          "profileCompleteness": 8
        },
        "matchingReasons": [
          "Matches your preferences",
          "75% interest match",
          "Bio shows good compatibility"
        ]
      },
      {
        "_id": "507f1f77bcf86cd799439013",
        "name": "Emma",
        "age": 27,
        "gender": "female",
        "bio": "Tech entrepreneur | Yoga | Dog lover 🐕",
        "interests": ["tech", "yoga", "fitness", "reading"],
        "profilePictures": [
          "https://cdn.example.com/emma-1.jpg",
          "https://cdn.example.com/emma-2.jpg",
          "https://cdn.example.com/emma-3.jpg",
          "https://cdn.example.com/emma-4.jpg"
        ],
        "location": {
          "type": "Point",
          "coordinates": [-74.0070, 40.7110]
        },
        "relevanceScore": 76,
        "scoreBreakdown": {
          "historyPreference": 30,
          "bioCompatibility": 24,
          "interestOverlap": 14,
          "profileCompleteness": 10
        },
        "matchingReasons": [
          "60% interest match",
          "Complete profile"
        ]
      }
    ],
    "recommendations": {
      "matchAlgorithm": "filtered-intelligent",
      "averageRelevanceScore": 82,
      "dataPoints": {
        "userHistoryConsidered": true,
        "swipesAnalyzed": 45,
        "filtersApplied": true
      }
    }
  },
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 127,
    "pages": 7,
    "hasMore": true
  }
}
```

## 📊 Score Breakdown Explanation

### Relevance Score Components (0-100):

| Component | Max Points | Calculation |
|-----------|-----------|---|
| **historyPreference** | 40 | Based on similarity to previously liked profiles |
| **bioCompatibility** | 30 | AI-based bio analysis (intent, tone, interests) |
| **interestOverlap** | 20 | Percentage of shared interests with user |
| **profileCompleteness** | 10 | How complete the profile is (pics, bio, info) |

### Example Score Analysis:

```
Profile: Sarah (Score: 87)
├─ historyPreference (35/40): ✅ Similar to past likes
├─ bioCompatibility (28/30): ✅ Bio intent aligns with user's
├─ interestOverlap (18/20): ✅ 85% shared interests
└─ profileCompleteness (10/10): ✅ 3+ photos, full bio

Total: 87/100 = Highly Compatible Match
```

## 🔄 Response When Using Filters

If user has set filters (age range, distance, interests):

```json
{
  "success": true,
  "data": {
    "profiles": [ /* ... */ ],
    "recommendations": {
      "matchAlgorithm": "filtered-intelligent",
      "averageRelevanceScore": 79,
      "dataPoints": {
        "userHistoryConsidered": true,
        "swipesAnalyzed": 32,
        "filtersApplied": true
      }
    }
  },
  "pagination": { /* ... */ }
}
```

**Difference**: 
- Filters are applied **first** (hard constraints)
- Profiles are ranked within filtered set
- Only profiles matching ALL filter criteria are returned

## 📋 Response When Insufficient Data

If user has limited swipe history:

```json
{
  "success": true,
  "data": {
    "profiles": [ /* ... */ ],
    "recommendations": {
      "matchAlgorithm": "intelligent",
      "averageRelevanceScore": 55,
      "dataPoints": {
        "userHistoryConsidered": false,
        "swipesAnalyzed": 0,
        "filtersApplied": false
      }
    }
  },
  "pagination": { /* ... */ }
}
```

**Note**: Without swipe history, the algorithm:
- Uses default matching logic
- Still applies user filters (if set)
- Returns profiles gracefully

## ❌ Error Response (500)

If the matching service fails:

```json
{
  "success": false,
  "message": "Unable to generate match suggestions",
  "error": "Database connection error",
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "hasMore": false
  }
}
```

Service automatically falls back to default matching logic.

## 🎯 Bio Analysis Examples

### Intent Detection:
- "Looking for something serious" → `intent: 'relationship'`
- "Just here for fun!" → `intent: 'casual'`
- "Let's grab coffee and chat" → `intent: 'friendship'` or `casual`
- No clear intent → `intent: 'undefined'` (Compatible with any)

### Tone Analysis:
- Enthusiastic: Contains `!`, emojis, positive language
- Formal: "Looking for", "Serious about"
- Neutral: Standard bio description

### Interest Extraction:
Keywords detected: `travel`, `fitness`, `music`, `food`, `books`, `art`, `tech`, `sports`, `cooking`, `hiking`, etc.

## 💡 Example Matching Reasons

```
- "Matches your preferences" → High historyPreference score
- "Bio shows good compatibility" → High bioCompatibility score
- "75% interest match" → Good interestOverlap
- "Complete profile" → Full profileCompleteness
- "Potential match based on filters" → Default fallback message
```

## 🔌 Integration Notes

1. **User can request specific page**: `?page=2` (returns different set)
2. **Customizable limit**: `?limit=10` (default 20)
3. **Mode-specific**: Each dating mode (swipeSizzle, ninja, etc.) has own matches
4. **Sorting**: Results always sorted by relevanceScore (highest first)
5. **No duplicates**: Already swiped profiles are filtered out
6. **Fresh data**: Scores recalculated on each request based on latest history

## 📈 Algorithm Preference Flow

```
1. User Request (/api/matches)
   ↓
2. Check User Filters
   ├─ NO FILTERS → Use inferred preferences from history
   └─ HAS FILTERS → Apply filters first (hard constraints)
   ↓
3. Get Candidate Profiles
   ↓
4. Score Each Profile
   ├─ historyPreference (40 pts)
   ├─ bioCompatibility (30 pts)
   ├─ interestOverlap (20 pts)
   └─ profileCompleteness (10 pts)
   ↓
5. Sort by Total Score (Descending)
   ↓
6. Paginate & Return Results
   ↓
7. If Error → Fallback to Default Matching
```

---

**Version**: 1.0  
**Last Updated**: 2026-01-31  
**Status**: ✅ User-centric AI matching algorithm implemented
