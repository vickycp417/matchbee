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