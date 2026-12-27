# MatchGPT Architecture & Flow Diagrams

## 1. HIGH-LEVEL SYSTEM ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────┐
│                     FLUTTER APP (UI LAYER)                      │
├─────────────────────────────────────────────────────────────────┤
│  Auth  │ Matching │ Chat │ Discovery │ Profile │ Gamification   │
│ Screen │ Screen   │      │ Screen    │ Screen  │ Screen         │
└────────────────────────────────────────────────────────────────┬┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    PROVIDER STATE MANAGEMENT                    │
├─────────────────────────────────────────────────────────────────┤
│  ThemeManager │ LikesNotificationService │ Custom Providers     │
└────────────────────────────────────────────────────────────────┬┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      CORE SERVICES LAYER                        │
├─────────────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ MATCHING SERVICES                                        │   │
│ │ • UnifiedMatchingService (Main orchestrator)             │   │
│ │ • Match/Swipe/Discovery APIs                             │   │
│ │ • Fatigue Management                                     │   │
│ └──────────────────────────────────────────────────────────┘   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ AUTH & SECURITY                                          │   │
│ │ • AuthApiService (Login/Register)                        │   │
│ │ • GoogleAuthService (OAuth)                              │   │
│ │ • TokenManager (JWT handling)                            │   │
│ │ • ApiEncryptionService (E2E encryption)                  │   │
│ └──────────────────────────────────────────────────────────┘   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ LOCATION & ROAMING                                       │   │
│ │ • LocationService (GPS tracking)                         │   │
│ │ • SecureLocationSharingService (Encrypted sharing)       │   │
│ │ • RoamActivityService (Activity tracking)                │   │
│ └──────────────────────────────────────────────────────────┘   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ GAMIFICATION & ENGAGEMENT                                │   │
│ │ • GamificationIntegrationService (Points/Challenges)     │   │
│ │ • ChallengeService (Challenge management)                │   │
│ └──────────────────────────────────────────────────────────┘   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ COMMUNICATION                                            │   │
│ │ • ChatService (Messaging)                                │   │
│ │ • FirebaseNotificationService (Push notifications)       │   │
│ │ • LikesNotificationService (Like alerts)                 │   │
│ └──────────────────────────────────────────────────────────┘   │
│ ┌──────────────────────────────────────────────────────────┐   │
│ │ UTILITIES                                                │   │
│ │ • ApiService (HTTP client)                               │   │
│ │ • PreferencesService (Local storage)                     │   │
│ │ • ModeService (Dating mode switching)                    │   │
│ │ • BackgroundService (Background tasks)                   │   │
│ └──────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────┬┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    EXTERNAL INTEGRATIONS                        │
├─────────────────────────────────────────────────────────────────┤
│ Firebase │ Google Auth │ Geolocator │ Encryption │ Local Storage│
└─────────────────────────────────────────────────────────────────┘
```


## 2. MATCHING FLOW (Core Feature)

```
USER OPENS MATCHING SCREEN
        │
        ▼
┌─────────────────────────────┐
│ UnifiedMatchingService      │
│ .getRecommendations()       │
└──────────┬──────────────────┘
           │
           ├─→ Get Current Mode (SwipeSizzle/NinjaMode/etc)
           │
           ├─→ Get Auth Token (TokenManager)
           │
           ├─→ Build Request with:
           │   • Mode
           │   • Location (lat/long)
           │   • Limit & Page
           │
           ▼
┌─────────────────────────────┐
│ ApiService.get()            │
│ /api/matches/recommendations│
└──────────┬──────────────────┘
           │
           ├─→ Add Auth Headers
           │
           ├─→ Handle Encryption
           │   (ApiEncryptionService)
           │
           ▼
┌─────────────────────────────┐
│ BACKEND API                 │
│ Returns Profile List        │
└──────────┬──────────────────┘
           │
           ├─→ Check Status Code
           │   • 200-299: Success
           │   • 429: Fatigue (swipe limit)
           │   • 400+: Error
           │
           ▼
┌─────────────────────────────┐
│ Parse Response              │
│ UnifiedMatchResponse        │
│ • users[]                   │
│ • fatigueStatus             │
│ • pagination                │
└──────────┬──────────────────┘
           │
           ▼
┌─────────────────────────────┐
│ Display Profiles in UI      │
│ MatchesScreen Widget        │
└─────────────────────────────┘
```

## 3. SWIPE ACTION FLOW

```
USER SWIPES (LEFT/RIGHT/SUPER)
        │
        ▼
┌──────────────────────────────────┐
│ UnifiedMatchingService           │
│ .swipeProfile()                  │
│ • targetUserId                   │
│ • swipeType (like/pass/super)    │
└──────────┬───────────────────────┘
           │
           ├─→ Get Current Mode
           │
           ├─→ Get Auth Token
           │
           ├─→ Build Request Body:
           │   {
           │     swipeType: "like",
           │     mode: "swipeSizzle"
           │   }
           │
           ▼
┌──────────────────────────────────┐
│ ApiService.post()                │
│ /api/matches/swipe/{userId}      │
└──────────┬───────────────────────┘
           │
           ├─→ Encrypt Request
           │
           ├─→ Send with Auth Header
           │
           ▼
┌──────────────────────────────────┐
│ BACKEND PROCESSES SWIPE          │
│ • Check if already swiped        │
│ • Check fatigue limits           │
│ • Check for match                │
│ • Award gamification points      │
└──────────┬───────────────────────┘
           │
           ├─→ Response:
           │   {
           │     success: true,
           │     isMatch: true/false,
           │     matchId: "...",
           │     fatigueTriggered: false
           │   }
           │
           ▼
┌──────────────────────────────────┐
│ GamificationIntegrationService   │
│ .onSwipeAction()                 │
│ • Award points                   │
│ • Update challenges              │
│ • Check achievements             │
└──────────┬───────────────────────┘
           │
           ▼
┌──────────────────────────────────┐
│ Update UI                        │
│ • Show match notification        │
│ • Update swipe counter           │
│ • Load next profile              │
└──────────────────────────────────┘
```

## 4. AUTHENTICATION FLOW

```
USER LAUNCHES APP
        │
        ▼
┌──────────────────────────────┐
│ Check Stored Token           │
│ TokenManager.getValidToken() │
└──────────┬───────────────────┘
           │
           ├─→ Token exists & valid?
           │   YES → Go to Home
           │   NO  → Go to Auth
           │
           ▼
┌──────────────────────────────┐
│ AuthApiService               │
│ • Login (email/password)     │
│ • Register (new user)        │
│ • Google OAuth               │
└──────────┬───────────────────┘
           │
           ├─→ GoogleAuthService
           │   .signInWithGoogle()
           │
           ├─→ Get ID Token
           │
           ├─→ Send to Backend
           │   /api/auth/login
           │
           ▼
┌──────────────────────────────┐
│ Backend Validates            │
│ • Verify credentials         │
│ • Generate JWT Token         │
│ • Create/Update User         │
└──────────┬───────────────────┘
           │
           ├─→ Response:
           │   {
           │     token: "jwt...",
           │     user: {...},
           │     refreshToken: "..."
           │   }
           │
           ▼
┌──────────────────────────────┐
│ TokenManager                 │
│ .saveToken()                 │
│ Store in SecureStorage       │
└──────────┬───────────────────┘
           │
           ├─→ Initialize Services:
           │   • LocationService
           │   • FirebaseNotifications
           │   • PreferencesService
           │
           ▼
┌──────────────────────────────┐
│ Navigate to Home/Onboarding  │
└──────────────────────────────┘
```

## 5. LOCATION & ROAMING FLOW

```
USER ENABLES LOCATION SHARING
        │
        ▼
┌────────────────────────────────────┐
│ LocationService                    │
│ .checkLocationStatus()             │
└──────────┬─────────────────────────┘
           │
           ├─→ Check Permissions:
           │   • Available
           │   • Disabled
           │   • Denied
           │   • Denied Forever
           │
           ▼
┌────────────────────────────────────┐
│ Request Permission if Needed       │
│ geolocator.requestPermission()     │
└──────────┬─────────────────────────┘
           │
           ├─→ Permission Granted?
           │   YES → Continue
           │   NO  → Show Error
           │
           ▼
┌────────────────────────────────────┐
│ Get Current Location               │
│ geolocator.getCurrentPosition()    │
└──────────┬─────────────────────────┘
           │
           ├─→ Latitude & Longitude
           │
           ▼
┌────────────────────────────────────┐
│ SecureLocationSharingService       │
│ .shareLocation()                   │
│ • Encrypt location data            │
│ • Add timestamp                    │
└──────────┬─────────────────────────┘
           │
           ├─→ ApiService.post()
           │   /api/location/share
           │
           ▼
┌────────────────────────────────────┐
│ RoamActivityService                │
│ .recordActivity()                  │
│ • Track user movement              │
│ • Update activity status           │
│ • Notify matches                   │
└──────────┬─────────────────────────┘
           │
           ▼
┌────────────────────────────────────┐
│ Background Service                 │
│ Periodic Location Updates          │
│ (Every 5-15 minutes)               │
└────────────────────────────────────┘
```

## 6. CHAT & MESSAGING FLOW

```
USER OPENS CHAT WITH MATCH
        │
        ▼
┌──────────────────────────────┐
│ UnifiedMatchingService       │
│ .getChats()                  │
└──────────┬───────────────────┘
           │
           ├─→ Get Current Mode
           │
           ├─→ ApiService.getDecrypted()
           │   /api/matches/chats
           │
           ▼
┌──────────────────────────────┐
│ Decrypt Response             │
│ ApiEncryptionService         │
│ • Decrypt message content    │
│ • Verify signatures          │
└──────────┬───────────────────┘
           │
           ▼
┌──────────────────────────────┐
│ Parse Chat List              │
│ Display in ChatScreen        │
└──────────┬───────────────────┘
           │
           ▼
USER SENDS MESSAGE
        │
        ▼
┌──────────────────────────────┐
│ ChatService                  │
│ .sendMessage()               │
│ • Message text               │
│ • Recipient ID               │
└──────────┬───────────────────┘
           │
           ├─→ Encrypt Message
           │   ApiEncryptionService
           │
           ├─→ ApiService.post()
           │   /api/chat/send
           │
           ▼
┌──────────────────────────────┐
│ Backend Stores Message       │
│ • Save encrypted message     │
│ • Update chat timestamp      │
│ • Trigger notification       │
└──────────┬───────────────────┘
           │
           ├─→ FirebaseNotificationService
           │   Send push to recipient
           │
           ▼
┌──────────────────────────────┐
│ Update UI                    │
│ • Show message in chat       │
│ • Update last message        │
│ • Mark as sent               │
└──────────────────────────────┘
```

## 7. GAMIFICATION FLOW

```
USER PERFORMS ACTION (Swipe/Match/Message)
        │
        ▼
┌────────────────────────────────────┐
│ GamificationIntegrationService     │
│ .onSwipeAction()                   │
│ .onMatchAction()                   │
│ .onMessageAction()                 │
└──────────┬─────────────────────────┘
           │
           ├─→ Calculate Points:
           │   • Like: +10 pts
           │   • Match: +50 pts
           │   • Message: +5 pts
           │   • Super Like: +25 pts
           │
           ▼
┌────────────────────────────────────┐
│ Update User Points                 │
│ ApiService.post()                  │
│ /api/gamification/points           │
└──────────┬─────────────────────────┘
           │
           ├─→ Check Challenges:
           │   • Daily challenges
           │   • Weekly challenges
           │   • Seasonal challenges
           │
           ▼
┌────────────────────────────────────┐
│ ChallengeService                   │
│ .updateChallengeProgress()         │
│ • Check if challenge completed     │
│ • Award bonus points               │
│ • Unlock achievements              │
└──────────┬─────────────────────────┘
           │
           ├─→ Check Leaderboard:
           │   • Update rank
           │   • Compare with friends
           │
           ▼
┌────────────────────────────────────┐
│ Update UI                          │
│ • Show points earned               │
│ • Display challenge progress       │
│ • Update leaderboard               │
│ • Show achievement unlocked        │
└────────────────────────────────────┘
```

## 8. NOTIFICATION FLOW

```
BACKEND EVENT TRIGGERED
(New Like / Match / Message)
        │
        ▼
┌──────────────────────────────┐
│ Backend Sends FCM Message    │
│ Firebase Cloud Messaging     │
└──────────┬───────────────────┘
           │
           ├─→ FirebaseNotificationService
           │   .initialize()
           │   • Get FCM Token
           │   • Register handlers
           │
           ▼
┌──────────────────────────────┐
│ App Receives Notification    │
│ • Foreground handler         │
│ • Background handler         │
│ • Terminated handler         │
└──────────┬───────────────────┘
           │
           ├─→ LikesNotificationService
           │   .onLikeReceived()
           │   • Update like count
           │   • Show badge
           │
           ├─→ FlutterLocalNotifications
           │   .show()
           │   • Display notification
           │   • Play sound
           │   • Vibrate
           │
           ▼
┌──────────────────────────────┐
│ User Taps Notification       │
│ Navigate to Relevant Screen  │
│ • Likes → Likes Screen       │
│ • Match → Chat Screen        │
│ • Message → Chat Screen      │
└──────────────────────────────┘
```

## 9. ENCRYPTION & SECURITY FLOW

```
SENSITIVE DATA (Messages/Location)
        │
        ▼
┌────────────────────────────────────┐
│ ApiEncryptionService               │
│ .encryptData()                     │
└──────────┬─────────────────────────┘
           │
           ├─→ Generate/Retrieve Keys:
           │   • Public key (recipient)
           │   • Private key (sender)
           │
           ├─→ Encryption Algorithm:
           │   • RSA for key exchange
           │   • AES for data
           │   • HMAC for integrity
           │
           ▼
┌────────────────────────────────────┐
│ Encrypted Payload                  │
│ {                                  │
│   "encryptedData": "...",          │
│   "encryptedKey": "...",           │
│   "iv": "...",                     │
│   "signature": "..."               │
│ }                                  │
└──────────┬─────────────────────────┘
           │
           ├─→ ApiService.post()
           │   Send to Backend
           │
           ▼
┌────────────────────────────────────┐
│ Backend Receives                   │
│ • Verify signature                 │
│ • Decrypt with private key         │
│ • Process data                     │
│ • Re-encrypt for recipient         │
└──────────┬─────────────────────────┘
           │
           ▼
┌────────────────────────────────────┐
│ Recipient Receives                 │
│ ApiEncryptionService               │
│ .decryptData()                     │
│ • Verify signature                 │
│ • Decrypt with private key         │
│ • Display plaintext                │
└────────────────────────────────────┘
```

## 10. MODE SWITCHING FLOW

```
USER SWITCHES DATING MODE
(SwipeSizzle → NinjaMode → etc)
        │
        ▼
┌──────────────────────────────┐
│ ModeService                  │
│ .switchActiveMode()          │
└──────────┬───────────────────┘
           │
           ├─→ Validate Mode:
           │   • Check if available
           │   • Check user access
           │
           ├─→ ApiService.post()
           │   /api/modes/switch
           │   { mode: "ninjaMode" }
           │
           ▼
┌──────────────────────────────┐
│ Backend Updates              │
│ • Set active mode            │
│ • Load mode-specific rules   │
│ • Reset mode state           │
└──────────┬───────────────────┘
           │
           ├─→ UnifiedMatchingService
           │   .switchMode()
           │   • Update cache
           │   • Clear old data
           │
           ▼
┌──────────────────────────────┐
│ Reload Matching Screen       │
│ • Fetch new recommendations  │
│ • Apply mode-specific UI     │
│ • Update rules display       │
└──────────────────────────────┘
```


## 11. DATA MODELS & RELATIONSHIPS

```
┌─────────────────────────────────────────────────────────────┐
│                    UNIFIED MATCH MODELS                     │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  UnifiedMatchResponse                                       │
│  ├─ users: List<UnifiedUserProfile>                        │
│  ├─ fatigueStatus: FatigueStatusModel                      │
│  ├─ pagination: PaginationModel                            │
│  └─ message: String                                        │
│                                                             │
│  UnifiedUserProfile                                        │
│  ├─ id: String                                             │
│  ├─ name: String                                           │
│  ├─ age: int                                               │
│  ├─ photos: List<String>                                   │
│  ├─ bio: String                                            │
│  ├─ location: LocationData                                 │
│  ├─ interests: List<String>                                │
│  ├─ distance: double                                       │
│  └─ isOnline: bool                                         │
│                                                             │
│  UnifiedSwipeResponse                                      │
│  ├─ success: bool                                          │
│  ├─ swipeType: String (like/pass/super)                    │
│  ├─ isMatch: bool                                          │
│  ├─ matchId: String?                                       │
│  ├─ fatigueTriggered: bool                                 │
│  └─ message: String                                        │
│                                                             │
│  UnifiedMatch                                              │
│  ├─ id: String                                             │
│  ├─ user: UnifiedUserProfile                               │
│  ├─ matchedAt: DateTime                                    │
│  ├─ lastMessage: String?                                   │
│  ├─ unreadCount: int                                       │
│  └─ isOnline: bool                                         │
│                                                             │
│  FatigueStatusModel                                        │
│  ├─ isFatigued: bool                                       │
│  ├─ swipesLeft: int                                        │
│  ├─ resetTime: DateTime?                                   │
│  └─ warningMessage: String                                 │
│                                                             │
│  GamificationModels                                        │
│  ├─ UserPoints                                             │
│  │  ├─ totalPoints: int                                    │
│  │  ├─ dailyPoints: int                                    │
│  │  └─ rank: int                                           │
│  ├─ Challenge                                              │
│  │  ├─ id: String                                          │
│  │  ├─ title: String                                       │
│  │  ├─ progress: int                                       │
│  │  ├─ target: int                                         │
│  │  └─ reward: int                                         │
│  └─ Achievement                                            │
│     ├─ id: String                                          │
│     ├─ name: String                                        │
│     ├─ unlockedAt: DateTime?                               │
│     └─ icon: String                                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 12. SERVICE LAYER DEPENDENCIES

```
┌─────────────────────────────────────────────────────────────┐
│              SERVICE DEPENDENCY GRAPH                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  UnifiedMatchingService (MAIN ORCHESTRATOR)                │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: ModeService                                │
│  ├─ depends on: TokenManager                               │
│  └─ depends on: GamificationIntegrationService             │
│                                                             │
│  ApiService (HTTP CLIENT)                                  │
│  ├─ depends on: TokenManager                               │
│  ├─ depends on: ApiEncryptionService                       │
│  └─ depends on: ApiConfig                                  │
│                                                             │
│  ApiEncryptionService (E2E ENCRYPTION)                     │
│  ├─ depends on: EncryptionConfigService                    │
│  ├─ uses: crypto (RSA/AES)                                 │
│  └─ uses: flutter_secure_storage                           │
│                                                             │
│  TokenManager (JWT MANAGEMENT)                             │
│  ├─ depends on: PreferencesService                         │
│  ├─ depends on: flutter_secure_storage                     │
│  └─ handles: Token refresh/validation                      │
│                                                             │
│  LocationService (GPS TRACKING)                            │
│  ├─ depends on: geolocator                                 │
│  ├─ depends on: permission_handler                         │
│  └─ depends on: SecureLocationSharingService               │
│                                                             │
│  SecureLocationSharingService (ENCRYPTED LOCATION)         │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: ApiEncryptionService                       │
│  └─ depends on: RoamActivityService                        │
│                                                             │
│  ChatService (MESSAGING)                                   │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: ApiEncryptionService                       │
│  └─ depends on: FirebaseNotificationService                │
│                                                             │
│  GamificationIntegrationService (POINTS/CHALLENGES)        │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: ChallengeService                           │
│  └─ depends on: PreferencesService                         │
│                                                             │
│  FirebaseNotificationService (PUSH NOTIFICATIONS)          │
│  ├─ depends on: firebase_messaging                         │
│  ├─ depends on: flutter_local_notifications                │
│  └─ depends on: LikesNotificationService                   │
│                                                             │
│  AuthApiService (AUTHENTICATION)                           │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: GoogleAuthService                          │
│  ├─ depends on: TokenManager                               │
│  └─ depends on: PreferencesService                         │
│                                                             │
│  ModeService (MODE MANAGEMENT)                             │
│  ├─ depends on: ApiService                                 │
│  ├─ depends on: PreferencesService                         │
│  └─ handles: Mode switching/caching                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 13. FEATURE MODULES OVERVIEW

```
┌─────────────────────────────────────────────────────────────┐
│                    FEATURE MODULES                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  AUTH MODULE                                               │
│  ├─ Screens: LoginScreen, RegisterScreen, OtpScreen       │
│  ├─ Services: AuthApiService, GoogleAuthService           │
│  └─ Flow: Email/Google login → OTP → Home                 │
│                                                             │
│  MATCHING MODULE (CORE)                                    │
│  ├─ Screens: MatchesScreen, MatchDetailsScreen            │
│  ├─ Services: UnifiedMatchingService                       │
│  └─ Features: Swipe, Like, Pass, Super Like               │
│                                                             │
│  DISCOVERY MODULE                                          │
│  ├─ Screens: DiscoveryScreen                               │
│  ├─ Services: DiscoveryService                             │
│  └─ Features: Categorized profiles, Filters               │
│                                                             │
│  CHAT MODULE                                               │
│  ├─ Screens: ChatListScreen, ChatDetailScreen             │
│  ├─ Services: ChatService, EncryptionService              │
│  └─ Features: Messaging, Media sharing, Encryption        │
│                                                             │
│  PROFILE MODULE                                            │
│  ├─ Screens: ProfileScreen, EditProfileScreen             │
│  ├─ Services: ProfileService                               │
│  └─ Features: Edit info, Upload photos, Preferences       │
│                                                             │
│  GAMIFICATION MODULE                                       │
│  ├─ Screens: ChallengesScreen, LeaderboardScreen          │
│  ├─ Services: GamificationIntegrationService              │
│  └─ Features: Points, Challenges, Achievements            │
│                                                             │
│  NINJA MODE MODULE                                         │
│  ├─ Screens: NinjaSecretChatScreen                         │
│  ├─ Services: NinjaSecretChatService                       │
│  └─ Features: Secret messaging, Encrypted chats           │
│                                                             │
│  NOTIFICATIONS MODULE                                      │
│  ├─ Screens: NotificationsScreen                           │
│  ├─ Services: FirebaseNotificationService                  │
│  └─ Features: Push notifications, Like alerts             │
│                                                             │
│  ROAMING MODULE                                            │
│  ├─ Screens: RoamingScreen                                 │
│  ├─ Services: LocationService, RoamActivityService        │
│  └─ Features: Location sharing, Activity tracking         │
│                                                             │
│  MODES MODULE                                              │
│  ├─ Screens: ModeSwitchScreen                              │
│  ├─ Services: ModeService                                  │
│  └─ Features: SwipeSizzle, NinjaMode, etc.                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 14. DATA FLOW: REQUEST → RESPONSE

```
┌──────────────────────────────────────────────────────────────┐
│                    REQUEST LIFECYCLE                         │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  1. UI LAYER (Widget)                                        │
│     └─→ Calls Service Method                                │
│                                                              │
│  2. SERVICE LAYER                                            │
│     ├─→ Validate Input                                      │
│     ├─→ Get Auth Token (TokenManager)                       │
│     ├─→ Prepare Request Body                                │
│     └─→ Call ApiService                                     │
│                                                              │
│  3. ENCRYPTION LAYER (Optional)                             │
│     ├─→ Encrypt sensitive data                              │
│     ├─→ Add signature                                       │
│     └─→ Return encrypted payload                            │
│                                                              │
│  4. HTTP CLIENT (ApiService)                                │
│     ├─→ Add Auth Headers                                    │
│     ├─→ Add Content-Type                                    │
│     ├─→ Make HTTP Request                                   │
│     └─→ Receive Response                                    │
│                                                              │
│  5. RESPONSE HANDLING                                        │
│     ├─→ Check Status Code                                   │
│     │   ├─ 200-299: Success                                │
│     │   ├─ 401: Unauthorized (refresh token)               │
│     │   ├─ 429: Rate Limited (fatigue)                     │
│     │   └─ 400+: Error                                     │
│     ├─→ Decrypt if needed                                   │
│     └─→ Parse JSON                                          │
│                                                              │
│  6. MODEL CONVERSION                                         │
│     ├─→ Convert to Dart Model                               │
│     ├─→ Validate Data                                       │
│     └─→ Return to Service                                   │
│                                                              │
│  7. SERVICE PROCESSING                                       │
│     ├─→ Update local cache                                  │
│     ├─→ Trigger side effects                                │
│     │   (Gamification, Notifications, etc.)                │
│     └─→ Return to UI                                        │
│                                                              │
│  8. UI UPDATE                                                │
│     ├─→ Update State                                        │
│     ├─→ Rebuild Widget                                      │
│     └─→ Display to User                                     │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

## 15. ERROR HANDLING STRATEGY

```
┌──────────────────────────────────────────────────────────────┐
│                  ERROR HANDLING FLOW                         │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ERROR OCCURS                                                │
│  ├─ Network Error                                            │
│  ├─ Parsing Error                                            │
│  ├─ Authentication Error                                     │
│  ├─ Encryption Error                                         │
│  └─ Business Logic Error                                     │
│                                                              │
│  ▼                                                            │
│                                                              │
│  CATCH & LOG                                                 │
│  ├─ LoggerUtil.error()                                       │
│  ├─ debugPrint()                                             │
│  └─ Firebase Crashlytics (optional)                          │
│                                                              │
│  ▼                                                            │
│                                                              │
│  DETERMINE ERROR TYPE                                        │
│  ├─ Is it recoverable?                                       │
│  ├─ Should retry?                                            │
│  ├─ Should show user?                                        │
│  └─ Should fallback?                                         │
│                                                              │
│  ▼                                                            │
│                                                              │
│  HANDLE GRACEFULLY                                           │
│  ├─ Return default/empty response                            │
│  ├─ Show user-friendly error message                         │
│  ├─ Offer retry option                                       │
│  ├─ Fallback to cached data                                  │
│  └─ Continue app execution                                   │
│                                                              │
│  ▼                                                            │
│                                                              │
│  SPECIAL CASES                                               │
│  ├─ 401 Unauthorized                                         │
│  │  └─→ Refresh token or redirect to login                  │
│  ├─ 429 Rate Limited                                         │
│  │  └─→ Show fatigue message, disable swiping               │
│  ├─ Network Timeout                                          │
│  │  └─→ Retry with exponential backoff                      │
│  ├─ Graphics/Rendering Error                                │
│  │  └─→ Log but don't crash app                             │
│  └─ Image Loading Error                                      │
│     └─→ Show placeholder, continue                          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

## 16. CACHING STRATEGY

```
┌──────────────────────────────────────────────────────────────┐
│                    CACHING LAYERS                            │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  MEMORY CACHE (Runtime)                                      │
│  ├─ Current Mode (ModeService)                               │
│  ├─ User Profile (ProfileService)                            │
│  ├─ Recent Recommendations (UnifiedMatchingService)          │
│  └─ Gamification Points (GamificationService)                │
│  └─ TTL: Session duration                                    │
│                                                              │
│  LOCAL STORAGE (SharedPreferences)                           │
│  ├─ User Preferences                                         │
│  ├─ Filter Settings                                          │
│  ├─ Last Known Location                                      │
│  ├─ Notification Settings                                    │
│  └─ TTL: Persistent                                          │
│                                                              │
│  SECURE STORAGE (flutter_secure_storage)                     │
│  ├─ JWT Token                                                │
│  ├─ Refresh Token                                            │
│  ├─ Encryption Keys                                          │
│  ├─ Sensitive User Data                                      │
│  └─ TTL: Persistent (until logout)                           │
│                                                              │
│  IMAGE CACHE (Flutter)                                       │
│  ├─ Profile Photos                                           │
│  ├─ User Avatars                                             │
│  ├─ UI Assets                                                │
│  └─ TTL: App session                                         │
│                                                              │
│  INVALIDATION TRIGGERS                                       │
│  ├─ User logout                                              │
│  ├─ Token refresh                                            │
│  ├─ Mode switch                                              │
│  ├─ Manual refresh                                           │
│  └─ Time-based expiry                                        │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

## 17. INITIALIZATION SEQUENCE

```
main()
  │
  ├─→ WidgetsFlutterBinding.ensureInitialized()
  │
  ├─→ GraphicsOptimizer.initialize()
  │
  ├─→ _configureGraphicsSettings()
  │   └─→ SystemChannels configuration
  │
  ├─→ _configureRenderer()
  │   ├─→ SystemChrome.setEnabledSystemUIMode()
  │   ├─→ SystemChrome.setPreferredOrientations()
  │   └─→ SystemChrome.setSystemUIOverlayStyle()
  │
  ├─→ _initializeFirebase()
  │   ├─→ Firebase.initializeApp()
  │   ├─→ FirebaseNotificationService.initialize()
  │   └─→ FirebaseNotificationService.getFCMToken()
  │
  ├─→ ANRDetector().start()
  │
  ├─→ PreferencesService().initialize()
  │
  ├─→ PerformancePreferences.autoConfigurePerformance()
  │
  ├─→ WidgetsBinding.addPostFrameCallback()
  │   └─→ _initializeLocationService()
  │       ├─→ LocationService.checkLocationStatus()
  │       └─→ LocationService.updateLocationSilently()
  │
  └─→ runApp(MyApp())
      └─→ MatchGPTApp()
          ├─→ MultiProvider setup
          ├─→ ThemeManager
          ├─→ LikesNotificationService
          └─→ MaterialApp with routes
```

## 18. KEY DESIGN PATTERNS

```
┌──────────────────────────────────────────────────────────────┐
│                  DESIGN PATTERNS USED                        │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  SINGLETON PATTERN                                           │
│  ├─ UnifiedMatchingService                                   │
│  ├─ ApiService                                               │
│  ├─ TokenManager                                             │
│  ├─ LocationService                                          │
│  ├─ PreferencesService                                       │
│  └─ Purpose: Single instance across app                      │
│                                                              │
│  PROVIDER PATTERN (State Management)                         │
│  ├─ ThemeManager (ChangeNotifier)                            │
│  ├─ LikesNotificationService (ChangeNotifier)                │
│  └─ Purpose: Reactive UI updates                             │
│                                                              │
│  FACTORY PATTERN                                             │
│  ├─ Model.fromJson() factories                               │
│  ├─ Service creation                                         │
│  └─ Purpose: Object creation abstraction                     │
│                                                              │
│  REPOSITORY PATTERN                                          │
│  ├─ Services act as repositories                             │
│  ├─ Abstract data sources                                    │
│  └─ Purpose: Separation of concerns                          │
│                                                              │
│  OBSERVER PATTERN                                            │
│  ├─ Provider listeners                                       │
│  ├─ Stream subscriptions                                     │
│  └─ Purpose: Event-driven updates                            │
│                                                              │
│  STRATEGY PATTERN                                            │
│  ├─ Different encryption strategies                          │
│  ├─ Different auth methods                                   │
│  └─ Purpose: Flexible algorithm selection                    │
│                                                              │
│  DECORATOR PATTERN                                           │
│  ├─n
 Patterayerh Service Lwitrchitecture n AleaType:** Chitecture on
**Arcplicati Apter DatingPT - FlutatchG M26
**App:**nuary 30, 20ted:** Ja

**Genera`

---
``──────────┘───────────────────────────────────────────────────
└─   │                                                        │
│   s           serviceltiplemuface to d internifiePurpose: U  └─    │
│                       s  ex subsystemfies compl─ Simpli │
│  ├                                  ervicehingSatcdMifie│  ├─ Un   │
                                           TTERN PAACADE│
│  F                                                           │
│     ore      fying cmodity without tionalifuncAdd : rpose Pu│  └─      │
              ingandlror hyption, eruth, encr ├─ Adds a│ │
                     t        ienTP cl HTvice wraps ApiSer