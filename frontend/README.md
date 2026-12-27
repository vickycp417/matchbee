# MatchBee Flutter client

This directory contains the Flutter mobile and web client.

## Requirements

- Flutter SDK with Dart 3.7.2 or newer
- Firebase project configuration for platforms that use Firebase Authentication or Cloud Messaging
- MatchBee backend reachable on port 5000

## Configure Firebase

The generated Firebase files are intentionally local and ignored by Git. From this directory, run:

```sh
dart pub global activate flutterfire_cli
flutterfire configure
```

This generates `lib/firebase_options.dart` and the platform Firebase files needed by the Android and iOS builds.

## Run

```sh
flutter pub get
flutter run
```

Android emulators use `http://10.0.2.2:5000` by default. For a physical device, iOS simulator, or web build, pass the backend URL explicitly:

```sh
flutter run --dart-define=API_BASE_URL=http://<your-backend-host>:5000
```

API request logging is off by default. Enable it only during local debugging with `--dart-define=ENABLE_VERBOSE_API_LOGGING=true`.
