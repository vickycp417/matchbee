# FCM Token Registration Implementation

## Problem Solved
The app was showing "0 Active FCM Tokens" and "No active tokens for user" in logs, causing all push notifications to fail because mobile devices weren't properly registered with Firebase Cloud Messaging.

## Solution Implemented

### 1. Dependencies Added
- Enabled `firebase_core: ^2.24.2` and `firebase_messaging: ^14.7.10` in `pubspec.yaml`
- These were previously commented out for Windows build compatibility

### 2. Firebase Configuration
- Created `lib/firebase_options.dart` with placeholder Firebase configuration
- **IMPORTANT**: You need to replace the placeholder values with your actual Firebase project configuration
- Run `flutterfire configure` to generate proper configuration for your Firebase project

### 3. FCM Token Registration Flow

#### Automatic Registration
1. **App Initialization** (`lib/main.dart`):
   - Firebase is initialized with proper configuration
   - FirebaseNotificationService is initialized

2. **After Authentication** (`lib/features/auth/presentation/screens/email_input_screen.dart`):
   - FCM token is registered immediately after successful OTP verification
   - Token is sent to backend with device type (iOS/Android)

3. **App Launch** (`lib/features/auth/presentation/screens/splash_screen.dart`):
   - For already authenticated users, FCM token is re-registered on app launch
   - Ensures token stays current even if it changes

#### Token Refresh Handling
- Automatic token refresh listener in `FirebaseNotificationService`
- When Firebase generates a new token, it's automatically sent to backend

### 4. Backend Integration
The FCM token registration calls your existing API endpoint:
```
POST /api/notifications/register-token
{
  "fcmToken": "actual-firebase-token",
  "deviceType": "android" | "ios"
}
```

### 5. Debug Functionality
Added a debug button in Notification Settings screen:
- Navigate to Settings → Notifications
- Scroll to "Debug" section
- Click "Test" button to force register FCM token
- Shows success/failure feedback

### 6. Key Files Modified

#### Core Services
- `lib/features/notifications/data/services/firebase_notification_service.dart` - Full Firebase integration
- `lib/features/notifications/data/services/notification_service.dart` - FCM token registration methods
- `lib/features/notifications/data/services/notification_api_service.dart` - Backend API calls

#### Authentication Flow
- `lib/main.dart` - Firebase initialization
- `lib/features/auth/presentation/screens/email_input_screen.dart` - Post-login token registration
- `lib/features/auth/presentation/screens/splash_screen.dart` - App launch token registration

#### Debug Interface
- `lib/features/notifications/presentation/screens/notification_settings_screen.dart` - Debug button

## Next Steps

### 1. Firebase Project Setup
You need to set up a Firebase project and configure it:

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Install FlutterFire CLI
dart pub global activate flutterfire_cli

# Configure Firebase for your Flutter project
flutterfire configure
```

This will generate the proper `firebase_options.dart` file with your actual project configuration.

### 2. Backend Verification
Ensure your backend endpoint `/api/notifications/register-token` is working and storing FCM tokens properly.

### 3. Testing
1. Run the app on a physical device (FCM doesn't work on emulators)
2. Complete the login flow
3. Check your backend logs to see if FCM tokens are being registered
4. Use the debug button in notification settings to test manual registration

### 4. Platform-Specific Setup

#### Android
- Ensure `google-services.json` is in `android/app/`
- Add Firebase configuration to `android/app/build.gradle`

#### iOS
- Ensure `GoogleService-Info.plist` is in `ios/Runner/`
- Configure APNs certificates in Firebase Console

## Expected Behavior After Implementation

1. **On Login**: FCM token automatically registered with backend
2. **On App Launch**: Token re-registered for authenticated users
3. **Token Refresh**: New tokens automatically sent to backend
4. **Backend Logs**: Should show successful FCM token registrations
5. **Push Notifications**: Should start working for registered devices

## Troubleshooting

If FCM tokens still aren't registering:

1. Check Firebase project configuration
2. Verify backend endpoint is receiving and storing tokens
3. Test on physical device (not emulator)
4. Check device permissions for notifications
5. Use the debug button to test manual registration
6. Check Firebase Console for project setup issues

The implementation ensures FCM tokens are properly registered and maintained, solving the "0 Active FCM Tokens" issue.