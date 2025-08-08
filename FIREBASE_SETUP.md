# Firebase Setup Guide

This guide will help you set up Firebase for your Flutter dating app to enable push notifications.

## 🔥 Firebase Console Setup

### 1. Create Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Create a project"
3. Enter project name (e.g., "fishing-dating-app")
4. Enable Google Analytics (optional)
5. Click "Create project"

### 2. Add Android App
1. In Firebase console, click "Add app" → Android
2. Enter package name: `com.example.fishing` (or your custom package name)
3. Enter app nickname: "Fishing Dating App"
4. Download `google-services.json`
5. Place it in `android/app/` directory (already done)

### 3. Add iOS App (if needed)
1. Click "Add app" → iOS
2. Enter bundle ID from `ios/Runner/Info.plist`
3. Download `GoogleService-Info.plist`
4. Add to `ios/Runner/` directory

## 📱 Enable Firebase Cloud Messaging

### 1. In Firebase Console
1. Go to "Cloud Messaging" in left sidebar
2. Click "Get started"
3. No additional setup needed for basic messaging

### 2. For iOS (Additional Steps)
1. Go to Project Settings → Cloud Messaging
2. Upload APNs certificate or key
3. Enable "Cloud Messaging API (Legacy)" if needed

## 🔧 Flutter Configuration

### 1. Dependencies (Already Added)
```yaml
dependencies:
  firebase_core: ^2.24.2
  firebase_messaging: ^14.7.10
  flutter_local_notifications: ^16.3.2
```

### 2. Enable Firebase in main.dart
Uncomment these lines in `lib/main.dart`:
```dart
// TODO: Initialize Firebase when properly configured
await Firebase.initializeApp();
await FirebaseNotificationService.initialize();
```

### 3. Enable Navigator Key in app.dart
Uncomment this line in `lib/app/app.dart`:
```dart
navigatorKey: FirebaseNotificationService.navigatorKey,
```

## 🛠️ Build Configuration

### Android Configuration (Already Done)
- ✅ `google-services.json` in `android/app/`
- ✅ Google Services plugin in `android/app/build.gradle.kts`
- ✅ Google Services classpath in `android/build.gradle.kts`
- ✅ Firebase permissions in `AndroidManifest.xml`

### iOS Configuration (If Needed)
1. Add `GoogleService-Info.plist` to `ios/Runner/`
2. Update `ios/Runner/Info.plist` with notification permissions
3. Configure APNs certificates in Firebase Console

## 🧪 Testing

### 1. Test Token Registration
```dart
final notificationService = NotificationService();
final success = await notificationService.registerFCMToken();
print('FCM Token registered: $success');
```

### 2. Send Test Notification
1. Go to Firebase Console → Cloud Messaging
2. Click "Send your first message"
3. Enter title and body
4. Select your app
5. Send test message

## 🚨 Troubleshooting

### Common Issues

1. **Build Fails with Firebase**
   - Ensure `google-services.json` is in correct location
   - Check package name matches Firebase configuration
   - Run `flutter clean` and rebuild

2. **Notifications Not Received**
   - Check device permissions
   - Verify FCM token registration
   - Test with Firebase Console first

3. **iOS Build Issues**
   - Ensure `GoogleService-Info.plist` is added to Xcode project
   - Check bundle ID matches Firebase configuration
   - Configure APNs certificates

### Debug Commands
```bash
# Clean and rebuild
flutter clean
flutter pub get
flutter run

# Check Firebase configuration
flutter packages pub run firebase_core:configure
```

## 📋 Checklist

- [ ] Firebase project created
- [ ] Android app added to Firebase
- [ ] `google-services.json` downloaded and placed
- [ ] iOS app added (if needed)
- [ ] `GoogleService-Info.plist` downloaded and placed (iOS)
- [ ] Firebase initialization uncommented in main.dart
- [ ] Navigator key uncommented in app.dart
- [ ] App builds successfully
- [ ] FCM token registration works
- [ ] Test notification received

## 🎯 Next Steps

Once Firebase is properly configured:

1. **Uncomment Firebase initialization** in main.dart
2. **Uncomment navigator key** in app.dart
3. **Test the notification system** using the demo screen
4. **Configure your backend** to send notifications via FCM
5. **Customize notification appearance** and behavior

Your notification system is ready to use once Firebase is properly set up! 🚀