# Dating App Architecture & Flow Diagrams

## 1. SYSTEM ARCHITECTURE OVERVIEW

```
┌─────────────────────────────────────────────────────────────────┐
│                        FLUTTER MOBILE APP                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │  UI Layer    │  │  Auth Module │  │  Encryption  │           │
│  │  (Screens)   │  │  (JWT)       │  │  (AES-256)   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    HTTP/HTTPS (Encrypted)
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    EXPRESS.JS BACKEND SERVER                     │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    API ROUTES LAYER                       │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │   │
│  │  │  Auth    │  │ Matches  │  │ Filters  │  │  Chat    │ │   │
│  │  │ Routes   │  │ Routes   │  │ Routes   │  │ Routes   │ │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘ │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              ↓                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  MIDDLEWARE LAYER                         │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │ Auth         │  │ Encryption   │  │ Error        │   │   │
│  │  │ Middleware   │  │ Middleware   │  │ Handling     │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              ↓                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  SERVICES LAYER                           │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │ Matching     │  │ Filtering    │  │ User         │   │   │
│  │  │ Service      │  │ Service      │  │ Service      │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │ AI/ML        │  │ Analytics    │  │ Encryption   │   │   │
│  │  │ Service      │  │ Service      │  │ Service      │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              ↓                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  DATA ACCESS LAYER                        │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │ User Model   │  │ Match Model  │  │ Filter Model │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘   │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                      DATABASE LAYER                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │  MongoDB     │  │  Redis Cache │  │  File Store  │           │
│  │  (Main DB)   │  │  (Sessions)  │  │  (Images)    │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└─────────────────────────────────────────────────────────────────┘
```

## 2. MATCHING FLOW DIAGRAM

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER OPENS APP                                │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              1. AUTHENTICATION CHECK                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Validate JWT Token                                     │   │
│  │ - Check Token Expiry                                     │   │
│  │ - Refresh if needed                                      │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              2. GET USER LOCATION                                │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Request GPS Location                                   │   │
│  │ - Update Location in Database                            │   │
│  │ - Encrypt Location Data                                  │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              3. FETCH USER FILTERS                               │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Get Filter for Current Mode (swipeSizzle, ninja, etc)  │   │
│  │ - Load Gender, Age, Distance Preferences                 │   │
│  │ - Load Lifestyle Preferences                             │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              4. BUILD RECOMMENDATION QUERY                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Step 1: Get Mode-Enabled Users                           │   │
│  │   - Query UserModes collection                           │   │
│  │   - Filter users with current mode enabled               │   │
│  │   - Result: 62 users                                     │   │
│  │                                                          │   │
│  │ Step 2: Exclude Current User                             │   │
│  │   - Remove current user from list                        │   │
│  │   - Result: 61 users                                     │   │
│  │                                                          │   │
│  │ Step 3: Apply Demographic Filters                        │   │
│  │   - Gender filter (Female)                               │   │
│  │   - Age range filter (18-40)                             │   │
│  │   - Result: 40 users                                     │   │
│  │                                                          │   │
│  │ Step 4: Apply Location Filter (if nearbyOnly=true)       │   │
│  │   - Geospatial query within distance range               │   │
│  │   - Result: Filtered by location                         │   │
│  │                                                          │   │
│  │ Step 5: Exclude Already Swiped Users                     │   │
│  │   - Query Match collection                               │   │
│  │   - Remove users already swiped                          │   │
│  │   - Result: New recommendations only                     │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              5. EXECUTE DATABASE QUERY                           │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ MongoDB Query:                                           │   │
│  │ {                                                        │   │
│  │   _id: { $in: [61 user ObjectIds] },                     │   │
│  │   gender: "Female"                                       │   │
│  │ }                                                        │   │
│  │                                                          │   │
│  │ Result: 40 user documents                                │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              6. AI SCORING & RANKING                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Calculate Compatibility Score                          │   │
│  │ - Analyze Profile Features                               │   │
│  │ - Rank by AI Score                                       │   │
│  │ - Result: Sorted user list                               │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              7. ENCRYPT RESPONSE                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Encrypt user data with AES-256-GCM                     │   │
│  │ - Add nonce and auth tag                                 │   │
│  │ - Return encrypted response                              │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              8. SEND TO FLUTTER APP                              │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Response: {                                              │   │
│  │   success: true,                                         │   │
│  │   encrypted: true,                                       │   │
│  │   data: "encrypted_hex_string",                          │   │
│  │   keyId: "frontend-key",                                 │   │
│  │   nonce: "hex_nonce",                                    │   │
│  │   timestamp: 1769709759036                               │   │
│  │ }                                                        │   │
│  │                                                          │   │
│  │ Size: ~64KB (40 user profiles)                           │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              9. FLUTTER APP DECRYPTS                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Decrypt with AES-256-GCM                               │   │
│  │ - Verify auth tag                                        │   │
│  │ - Parse JSON                                             │   │
│  │ - Display user cards                                     │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              10. USER SWIPES                                     │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - User swipes LEFT (Pass) or RIGHT (Like)                │   │
│  │ - Send encrypted swipe action to server                  │   │
│  │ - Server records in Match collection                     │   │
│  │ - Check for mutual match                                 │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## 3. FILTER MANAGEMENT FLOW

```
┌─────────────────────────────────────────────────────────────────┐
│                  USER OPENS FILTER SETTINGS                      │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              1. FETCH CURRENT FILTERS                            │
│  GET /api/filters/mode/:mode                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Query Filter collection                                │   │
│  │ - Match userId + mode                                    │   │
│  │ - Return filter preferences                              │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              2. DISPLAY FILTER UI                                │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Gender Selector                                        │   │
│  │ - Age Range Slider (18-40)                               │   │
│  │ - Distance Range Slider (1-50 km)                        │   │
│  │ - Interests Multi-select                                 │   │
│  │ - Lifestyle Preferences                                  │   │
│  │ - Nearby Only Toggle                                     │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              3. USER MODIFIES FILTERS                            │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Change age range to 20-35                              │   │
│  │ - Select interests: Travel, Music, Sports                │   │
│  │ - Enable nearby only                                     │   │
│  │ - Select exercise preference                             │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              4. SAVE FILTERS                                     │
│  PUT /api/filters/mode/:mode                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ Request Body (Encrypted):                                │   │
│  │ {                                                        │   │
│  │   ageRange: { min: 20, max: 35 },                        │   │
│  │   interests: ["Travel", "Music", "Sports"],              │   │
│  │   nearbyOnly: true,                                      │   │
│  │   exercise: "Regular"                                    │   │
│  │ }                                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              5. SERVER VALIDATES & UPDATES                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Decrypt request                                        │   │
│  │ - Validate filter values                                 │   │
│  │ - Update Filter document in MongoDB                      │   │
│  │ - Invalidate cache                                       │   │
│  │ - Return success response                                │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│              6. NEXT RECOMMENDATIONS USE NEW FILTERS             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Advanced Filter Engine applies new filters             │   │
│  │ - Returns users matching new criteria                    │   │
│  │ - Age 20-35, interested in Travel/Music/Sports           │   │
│  │ - Within nearby distance                                 │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## 4. ENCRYPTION FLOW

```
┌─────────────────────────────────────────────────────────────────┐
│                    REQUEST ENCRYPTION                            │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  1. FLUTTER APP PREPARES DATA                                    │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ {                                                        │   │
│  │   latitude: 37.4219983,                                  │   │
│  │   longitude: -122.084                                    │   │
│  │ }                                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  2. ENCRYPT WITH AES-256-GCM                                     │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Key: FRONTEND_ENCRYPTION_KEY (32 bytes)                │   │
│  │ - Nonce: Random 12 bytes                                 │   │
│  │ - Algorithm: AES-256-GCM                                 │   │
│  │ - Output: Ciphertext + Auth Tag                          │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  3. SEND ENCRYPTED REQUEST                                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ PUT /api/users/location                                  │   │
│  │ {                                                        │   │
│  │   encryptedData: "ciphertext:authTag",                   │   │
│  │   keyId: "frontend-key",                                 │   │
│  │   nonce: "hex_nonce"                                     │   │
│  │ }                                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    RESPONSE ENCRYPTION                           │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  1. SERVER PROCESSES REQUEST                                     │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Decrypt request with FRONTEND_ENCRYPTION_KEY           │   │
│  │ - Validate auth tag                                      │   │
│  │ - Extract latitude/longitude                             │   │
│  │ - Update user location in DB                             │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  2. PREPARE RESPONSE DATA                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ {                                                        │   │
│  │   success: true,                                         │   │
│  │   message: "Location updated"                            │   │
│  │ }                                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  3. ENCRYPT RESPONSE                                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Generate random nonce (12 bytes)                       │   │
│  │ - Encrypt JSON with AES-256-GCM                          │   │
│  │ - Generate auth tag                                      │   │
│  │ - Format: ciphertext:authTag (hex)                       │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  4. SEND ENCRYPTED RESPONSE                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ {                                                        │   │
│  │   success: true,                                         │   │
│  │   encrypted: true,                                       │   │
│  │   data: "encrypted_hex_string",                          │   │
│  │   keyId: "frontend-key",                                 │   │
│  │   nonce: "hex_nonce",                                    │   │
│  │   timestamp: 1769709759036                               │   │
│  │ }                                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│  5. FLUTTER APP DECRYPTS                                         │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │ - Extract nonce from response                            │   │
│  │ - Decrypt with same key                                  │   │
│  │ - Verify auth tag                                        │   │
│  │ - Parse JSON                                             │   │
│  │ - Display success message                                │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## 5. DATABASE SCHEMA

```
USERS Collection
├── _id: ObjectId
├── email: String (encrypted)
├── name: String (encrypted)
├── dateOfBirth: Date
├── gender: String
├── profilePictures: [String]
├── bio: String (encrypted)
├── location: { type: Point, coordinates: [lng, lat] }
├── interests: [String]
├── exercise: String
├── drinking: String
├── smoking: String
├── lookingFor: [String]
├── kids: String
├── zodiac: String
├── religion: String
├── profileScore: Number
├── lastActive: Date
└── blockedUsers: [ObjectId]

FILTERS Collection
├── _id: ObjectId
├── userId: ObjectId (ref: Users)
├── mode: String (swipeSizzle|ninja|backdoor|roam)
├── gender: String
├── ageRange: { min: Number, max: Number }
├── distanceRange: { min: Number, max: Number }
├── heightRange: { min: Number, max: Number }
├── weightRange: { min: Number, max: Number }
├── interests: [String]
├── exercise: String
├── drinking: String
├── smoking: String
├── lookingFor: [String]
├── nearbyOnly: Boolean
├── landmarkFeatures: Object
└── createdAt: Date

MATCHES Collection
├── _id: ObjectId
├── userId: ObjectId (ref: Users)
├── targetUserId: ObjectId (ref: Users)
├── mode: String
├── swipeType: String (like|pass)
├── timestamp: Date
└── isMatch: Boolean

USER_MODES Collection
├── _id: ObjectId
├── userId: ObjectId (ref: Users)
├── modes: {
│   swipeSizzle: Boolean,
│   ninja: Boolean,
│   backdoor: Boolean,
│   roam: Boolean
│ }
├── currentActiveMode: String
└── setupCompleted: Object
```

## 6. API ENDPOINTS SUMMARY

```
AUTHENTICATION
├── POST /api/auth/register
├── POST /api/auth/login
├── POST /api/auth/refresh-token
└── POST /api/auth/logout

USERS
├── GET /api/users/profile
├── PUT /api/users/profile
├── PUT /api/users/location
└── GET /api/users/:userId

MATCHES & RECOMMENDATIONS
├── GET /api/matches/recommendations?mode=swipeSizzle
├── POST /api/matches/swipe/:targetUserId
├── GET /api/matches?mode=swipeSizzle
├── GET /api/matches/likes
├── DELETE /api/matches/:targetUserId
└── GET /api/matches/stats

FILTERS
├── GET /api/filters/mode/:mode
├── PUT /api/filters/mode/:mode
├── DELETE /api/filters/mode/:mode
├── GET /api/filters/all-modes
└── GET /api/filters/options

MODES
├── GET /api/modes
├── PUT /api/modes/:mode
└── POST /api/modes/:mode/setup

CHAT
├── GET /api/chat/conversations
├── GET /api/chat/:conversationId
├── POST /api/chat/send
└── DELETE /api/chat/:conversationId
```

## 7. KEY COMPONENTS EXPLAINED

### Advanced Filter Engine
- Builds optimized MongoDB queries
- Applies demographic filters (gender, age, height, weight)
- Applies lifestyle filters (exercise, drinking, smoking)
- Applies location filters (geospatial queries)
- Caches results for performance
- Suggests relaxed filters if no results found

### Matching Service
- Gets mode-enabled users
- Excludes current user
- Applies user filters
- Excludes already swiped users
- Calculates AI recommendation scores
- Returns paginated results

### Encryption Service
- AES-256-GCM encryption
- Encrypts requests and responses
- Manages encryption keys
- Validates auth tags
- Handles nonce generation

### AI Recommendation Engine
- Analyzes user profiles
- Calculates compatibility scores
- Ranks users by score
- Provides match reasons
- Learns from user interactions
```
