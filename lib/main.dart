import 'package:firebase_core/firebase_core.dart';
import 'package:matchgpt/features/notifications/data/services/firebase_notification_service.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'app/app.dart';
import 'core/services/location_service.dart';
import 'core/services/background_service.dart';
import 'core/services/preferences_service.dart';
import 'core/utils/anr_detector.dart';
import 'core/utils/logger_util.dart';
import 'firebase_options.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize Firebase with error handling
  await _initializeFirebase();

  // Start ANR detection in debug mode
  ANRDetector().start();

  // Initialize preferences service early to prevent blocking
  PreferencesService().initialize();

  // Initialize location service in background after app starts
  WidgetsBinding.instance.addPostFrameCallback((_) {
    _initializeLocationService();
  });

  runApp(MyApp());
}

Future<void> _initializeFirebase() async {
  try {
    // Skip Firebase initialization on Windows during development
    if (defaultTargetPlatform == TargetPlatform.windows) {
      LoggerUtil.info('Skipping Firebase initialization on Windows platform');
      return;
    }

    // Check if Firebase configuration is properly set up
    final options = DefaultFirebaseOptions.currentPlatform;
    if (options.projectId == 'your-project-id') {
      LoggerUtil.info(
        'Firebase not configured - using placeholder config. Run "flutterfire configure" to set up.',
      );
      return;
    }

    // Initialize Firebase
    await Firebase.initializeApp(options: options);
    await FirebaseNotificationService.initialize();
    LoggerUtil.info('Firebase initialized successfully');

    // Get FCM token immediately for debugging
    await FirebaseNotificationService.getFCMToken();

    // Debug auth token status
    await FirebaseNotificationService.debugAuthToken();
  } catch (e) {
    LoggerUtil.error('Failed to initialize Firebase: $e');
    LoggerUtil.info('App will continue without push notifications');
  }
}

void _initializeLocationService() {
  // Use background service to prevent ANR
  BackgroundService().executeWithTimeout(() async {
    final locationService = LocationService();
    final status = await locationService.checkLocationStatus();

    switch (status) {
      case LocationStatus.available:
        // Update location in background when app starts
        locationService.updateLocationSilently();
        break;
      case LocationStatus.serviceDisabled:
        LoggerUtil.info(
          'Location services are disabled. Please enable them in device settings.',
        );
        break;
      case LocationStatus.permissionDenied:
        LoggerUtil.info(
          'Location permission denied. The app will request permission when needed.',
        );
        break;
      case LocationStatus.permissionDeniedForever:
        LoggerUtil.info(
          'Location permission permanently denied. Please enable in app settings.',
        );
        break;
      case LocationStatus.error:
        LoggerUtil.error('Error checking location status.');
        break;
    }
  }, timeout: const Duration(seconds: 3));
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MatchGPTApp();
  }
}
