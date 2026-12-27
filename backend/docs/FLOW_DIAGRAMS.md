# Detailed Flow Diagrams

## SWIPE FLOW

```
USER SEES PROFILE CARD
        ↓
    ┌───────────────┐
    │ SWIPE LEFT    │  SWIPE RIGHT
    │ (PASS)        │  (LIKE)
    └───────────────┘
        ↓                ↓
   SEND PASS         SEND LIKE
   REQUEST           REQUEST
        ↓                ↓
   POST /api/matches/swipe/:targetUserId
   {
     swipeType: "pass"
   }
        ↓                ↓
   SERVER RECORDS    SERVER RECORDS
   IN MATCH          IN MATCH
   COLLECTION        COLLECTION
        ↓                ↓
   CHECK IF           CHECK IF
   MUTUAL MATCH       MUTUAL MATCH
        ↓                ↓
   NO MATCH           MUTUAL MATCH
   FOUND              FOUND!
        ↓                ↓
   CONTINUE           CREATE MATCH
   SWIPING            NOTIFY BOTH
        ↓                ↓
   SHOW NEXT          SHOW MATCH
   PROFILE            SCREEN
```

## AUTHENTICATION FLOW

```
┌─────────────────────────────────────────────────────────┐
│                  USER LAUNCHES APP                       │
└─────────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────────┐
│         CHECK LOCAL STORAGE FOR JWT TOKEN                │
└─────────────────────────────────────────────────────────┘
                        ↓
            ┌───────────┴───────────┐
            ↓                       ↓
      TOKEN EXISTS            NO TOKEN
            ↓                       ↓
    VALIDATE TOKEN          SHOW LOGIN SCREEN
            ↓                       ↓
    ┌───────┴────────┐      USER ENTERS
    ↓                ↓      EMAIL & PASSWORD
  VALID          EXPIRED        ↓
    ↓                ↓      POST /api/auth/login
  USE TOKEN    REFRESH TOKEN    ↓
    ↓                ↓      SERVER VALIDATES
    │                │      CREDENTIALS
    │                ↓           ↓
    │          GET NEW       ┌────┴────┐
    │          TOKEN         ↓         ↓
    │                    VALID     INVALID
    │                      ↓         ↓
    └──────────┬───────────┘    SHOW ERROR
               ↓
        STORE JWT TOKEN
        IN LOCAL STORAGE
               ↓
        FETCH USER PROFILE
               ↓
        LOAD HOME SCREEN
```

## RECOMMENDATION GENERATION FLOW

```
┌──────────────────────────────────────────────────────────────┐
│  GET /api/matches/recommendations?mode=swipeSizzle           │
└──────────────────────────────────────────────────────────────┘
                        ↓
┌──────────────────────────────────────────────────────────────┐
│  STEP 1: VALIDATE REQUEST                                    │
│  ├─ Check JWT Token            