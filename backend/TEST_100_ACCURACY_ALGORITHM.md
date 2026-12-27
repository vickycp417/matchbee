# Testing the 100% Accuracy Match Algorithm

## Quick Test Commands

### 1. Get User Filters (Check Flutter Schema Support)

```bash
curl -X GET http://0.0.0.0:5000/api/filters \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response**:
```json
{
  "success": true,
  "filter": {
    "id": "filter_123",
    "userId": "user_456",
    "gender": "Female",
    "ageRange": { "min": 22, "max": 35 },
    "distanceRange": { "min": 5, "max": 50 },
    "heightRange": { "min": 160, "max": 180 },
    "exercise": "I do",
    "drinking": "Socially",
    "smoking": "Nope",
    "kids": "Maybe someday",
    "lookingFor": "Life partner",
    "interests": ["Hiking", "Music", "Travel"],
    "landmarkFeatures": {
      "faceShape": "Oval",
      "eyeColor": "Blue",
      "noseLength": "Average",
      "mouthWidth": "Average",
      "eyebrowDistance": "Average",
      "lipFullness": "Average",
      "eyeOpenness": "Large",
      "foreheadHeight": "Average"
    }
  }
}
```

---

### 2. Create/Update Filters (Full Flutter Schema)

```bash
curl -X POST http://0.0.0.0:5000/api/filters \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "gender": "Female",
    "ageRange": { "min": 22, "max": 35 },
    "distanceRange": { "min": 5, "max": 50 },
    "heightRange": { "min": 160, "max": 180 },
    "weightRange": { "min": 45, "max": 70 },
    "exercise": "I do",
    "drinking": "Socially",
    "smoking": "Nope",
    "kids": "Maybe someday",
    "lookingFor": "Life partner",
    "interests": ["Hiking", "Music", "Travel"],
    "landmarkFeatures": {
      "faceShape": "Oval",
      "eyeColor": "Blue",
      "noseLength": "Average",
      "mouthWidth": "Average",
      "eyebrowDistance": "Average",
      "lipFullness": "Average",
      "eyeOpenness": "Large",
      "foreheadHeight": "Average"
    },
    "nearbyOnly": false
  }'
```

---

### 3. Get Match Suggestions (With Full Scoring)

```bash
curl -X GET "http://0.0.0.0:5000/api/matches?page=1&limit=20&mode=swipeSizzle" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response with 8-Factor Scoring**:
```json
{
  "success": true,
  "data": {
    "profiles": [
      {
        "_id": "candidate_001",
        "name": "Bob",
        "age": 30,
        "gender": "Male",
        "bio": "Adventure seeker...",
        "relevanceScore": 87,
        "scoreBreakdown": {
          "historyPreference": 22,      // 25% weight
          "bioCompatibility": 18,       // 20% weight
          "interestOverlap": 16,        // 20% weight
          "facialCompatibility": 10,    // 12% weight (NEW)
          "lifestyleCompatibility": 10, // 10% weight (NEW)
          "relationshipAlignment": 8,   // 8% weight (NEW)
          "profileCompleteness": 3,     // 3% weight (NEW)
          "diversityBonus": 0
        },
        "matchingReasons": [
          "Same relationship goals",
          "100% lifestyle compatibility",
          "2/3 shared interests",
          "Strong bio compatibility"
        ],
        "landmarkFeatures": {
          "faceShape": "Oval",
          "eyeColor": "Green",
          ...
        }
      }
    ],
    "metadata": {
      "engine": "ProductionMatchV2",
      "algorithmVersion": "3.0.0",
      "filteringStrategy": "strict-user-defined",
      "rankingStrategy": "multi-factor-soft-8factors",
      "averageRelevanceScore": 87,
      "processingTimeMs": 245,
      "dataPoints": {
        "hardFilterCandidates": 156,
        "swipeHistoryConsidered": true,
        "swipesAnalyzed": 47,
        "diversityInjected": true
      }
    }
  },
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 156,
    "pages": 8,
    "hasMore": true
  }
}
```

---

### 4. Test Different Filter Modes

#### Swipe Sizzle (Standard Mode)
```bash
curl -X GET "http://0.0.0.0:5000/api/matches?mode=swipeSizzle&page=1" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Ninja Mode (Anonymous)
```bash
curl -X GET "http://0.0.0.0:5000/api/matches?mode=ninjaMode&page=1" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

#### Backdoor Mode (Secret)
```bash
curl -X GET "http://0.0.0.0:5000/api/matches?mode=backdoor&page=1" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

---

### 5. Get Filter Options (All Flutter Schema Options)

```bash
curl -X GET http://0.0.0.0:5000/api/filters/options \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response**:
```json
{
  "gender": [
    "Male", "Female", "Non-binary", "Prefer not to say",
    "Bearded Guy", "Superhero Man", "Princess", "Superhero Woman",
    "Unicorn", "Robot", "Alien", "Gen Z", "It's Complicated", "Custom"
  ],
  "exercise": ["I do", "Not into it", "Rarely", "Only if running from bear", "Depends on mood"],
  "drinking": ["Cheers!", "Not my thing", "Socially", "Only on weekends", "Only if free"],
  "smoking": ["Nope", "Occasionally", "Only at parties", "Only when food on fire", "Trying quit"],
  "kids": ["Yes", "No", "Maybe someday", "Only if puppies", "I am the kid"],
  "lookingFor": ["Life partner", "Casual", "Just friends", "One night adventure", "Intimacy", "Crime", "Memes"],
  "interests": ["Fishing", "Hiking", "Music", "Reading", "Travel", ...],
  "faceShape": ["Oval", "Round", "Square", "Oblong", "Heart", "Diamond"],
  "eyeColor": ["Brown", "Blue", "Green", "Hazel", "Gray", "Unknown"],
  "noseLength": ["Short", "Average", "Long"],
  "mouthWidth": ["Narrow", "Average", "Wide"],
  "eyebrowDistance": ["Close", "Average", "Wide"],
  "lipFullness": ["Thin", "Average", "Full"],
  "eyeOpenness": ["Small", "Average", "Large"],
  "foreheadHeight": ["Low", "Average", "High"]
}
```

---

## Validation Tests

### Test 1: Hard Filter Validation (Facial Landmarks)

**Setup**: User wants "Oval" face shape, candidate has "Round"

```bash
# User creates filter
POST /api/filters
{
  "landmarkFeatures": {
    "faceShape": "Oval"
  }
}

# Get matches - should NOT include candidate with "Round" face
GET /api/matches
```

**Expected**: Candidate filtered out ✅

---

### Test 2: Hard Filter Validation (Lifestyle)

**Setup**: User wants "Nope" smokers, candidate smokes "Occasionally"

```bash
# User creates filter
POST /api/filters
{
  "smoking": "Nope"
}

# Get matches - should NOT include smokers
GET /api/matches
```

**Expected**: Candidate filtered out ✅

---

### Test 3: Hard Filter Validation (Relationship Goals)

**Setup**: User wants "Life partner", candidate wants "Casual"

```bash
# User creates filter
POST /api/filters
{
  "lookingFor": ["Life partner"]
}

# Get matches - should NOT include casual seekers
GET /api/matches
```

**Expected**: Candidate filtered out ✅

---

### Test 4: Soft Ranking (Lifestyle Compatibility)

**Setup**: Both user and candidate want exact same lifestyle

```bash
# Create two profiles with identical lifestyle
User:
  exercise: "I do"
  drinking: "Socially"
  smoking: "Nope"
  kids: "Maybe someday"

Candidate:
  exercise: "I do"
  drinking: "Socially"
  smoking: "Nope"
  kids: "Maybe someday"

# Get matches
GET /api/matches
```

**Expected**: Candidate ranks high with `lifestyleCompatibility: 10/10` ✅

---

### Test 5: Soft Ranking (Facial Compatibility)

**Setup**: Candidate matches user's facial preferences

```bash
# User preferences
User:
  landmarkFeatures: {
    faceShape: "Oval",
    eyeColor: "Blue",
    ...
  }

Candidate:
  landmarkFeatures: {
    faceShape: "Oval",       // ✓ Match
    eyeColor: "Blue",        // ✓ Match
    ...
  }

# Get matches
GET /api/matches
```

**Expected**: High `facialCompatibility` score ✅

---

### Test 6: Soft Ranking (Relationship Goal Alignment)

**Setup**: Both want "Life partner" (perfect match)

```bash
User: lookingFor = "Life partner"
Candidate: lookingFor = "Life partner"

# Get matches
GET /api/matches

# Score should have:
relationshipAlignment: 8/8 (100%)
```

**Expected**: Perfect relationship alignment score ✅

---

## Performance Tests

### Load Test Script

```bash
#!/bin/bash
# test-load.sh

URL="http://0.0.0.0:5000/api/matches"
TOKEN="YOUR_JWT_TOKEN"
REQUESTS=100

echo "Running $REQUESTS requests..."

for i in {1..$REQUESTS}; do
  curl -s -w "%{http_code} %{time_total}s\n" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    "$URL?page=1&limit=20" >> results.txt &
done

wait
echo "Results saved to results.txt"
```

**Expected Performance**:
- Response time: 200-400ms
- Success rate: 100%
- Throughput: 150+ req/sec

---

## Accuracy Verification

### Test 7: 100% Hard Filter Accuracy

```bash
# Create strict filters
POST /api/filters
{
  "genderFilter": ["Female"],
  "ageRange": { "min": 25, "max": 30 },
  "distanceRange": { "min": 5, "max": 25 },
  "heightRange": { "min": 160, "max": 175 },
  "exercise": "I do",
  "drinking": "Socially",
  "smoking": "Nope",
  "kids": "Maybe someday",
  "lookingFor": "Life partner"
}

# Get matches
GET /api/matches

# Verify ALL returned profiles:
# ✓ Female gender
# ✓ Age 25-30
# ✓ Distance 5-25km
# ✓ Height 160-175cm
# ✓ Exercise "I do"
# ✓ Drinking "Socially"
# ✓ Smoking "Nope"
# ✓ Kids "Maybe someday"
# ✓ Looking for "Life partner"
```

**Expected**: 100% of results meet ALL hard filter criteria ✅

---

## Debug Logging

### Check Algorithm Logs

```bash
# Tail logs
tail -f services/core-api/logs/core-api.log | grep "ProductionEngine"
```

**Expected Output**:
```
🚀 [ProductionEngine] Starting match generation { userId, mode, page, limit }
📊 [ProductionEngine] Hard filter validation: 156/500 passed
🎯 [ProductionEngine] Soft ranking applied to 156 candidates
🎨 [ProductionEngine] Diversity injection: 15% diverse profiles
✅ [ProductionEngine] Match generation complete { duration, returned }
```

---

## Validation Checklist

- [ ] All 8 scoring factors implemented
- [ ] Hard filters reject non-matching profiles
- [ ] Facial landmark scoring works
- [ ] Lifestyle compatibility calculated
- [ ] Relationship goal alignment scored
- [ ] Performance < 400ms
- [ ] Diversity injection working
- [ ] All 3 modes supported (swipeSizzle, ninjaMode, backdoor)
- [ ] API returns correct response format
- [ ] Matching reasons generated
- [ ] Pagination working
- [ ] Error handling graceful

---

**Ready for Testing!** 🚀
