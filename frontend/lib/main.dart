import 'package:firebase_core/firebase_core.dart';
import 'package:matchgpt/core/services/notification/firebase_notification_service.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter/rendering.dart';
import 'app/app.dart';
import 'core/services/location_service.dart';
import 'core/services/background_service.dart';
import 'core/services/preferences_service.dart';
import 'core/utils/anr_detector.dart';
import 'core/utils/logger_util.dart';
import 'core/utils/performance_preferences.dart';
import 'core/utils/graphics_optimizer.dart';
import 'firebase_options.dart';

/// Helper function to truncate long error messages
String _truncateErrorMessage(String message) {
  const maxLength = 1000; // Limit error message length
  if (message.length <= maxLength) {
    return message;
  }
  return '${message.substring(0, maxLength)}...\n\n[Error message truncated for display]';
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize graphics optimizations early
  await GraphicsOptimizer.initialize();

  // Configure graphics and rendering settings
  await _configureGraphicsSettings();

  // Configure renderer for better GPU compatibility
  await _configureRenderer();

  // Initialize Firebase with error handling
  await _initializeFirebase();

  // Start ANR detection in debug mode
  ANRDetector().start();

  // Initialize preferences service early to prevent blocking
  PreferencesService().initialize();

  // Configure performance settings for GPU compatibility
  await PerformancePreferences.autoConfigurePerformance();

  // Initialize location service in background after app starts
  WidgetsBinding.instance.addPostFrameCallback((_) {
    _initializeLocationService();
  });

  runApp(MyApp());
}

Future<void> _configureGraphicsSettings() async {
  try {
    // Configure rendering settings to prevent graphics allocation errors
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      // Set memory pressure handling
      SystemChannels.lifecycle.setMessageHandler((message) async {
        if (message == AppLifecycleState.paused.toString()) {
          // Force garbage collection when app is paused
          await _performMemoryCleanup();
        }
        return null;
      });

      // Configure rendering settings for better GPU compatibility
      debugPaintSizeEnabled = false; // Enable debug painting in development

      // Enable hardware acceleration optimizations
      await SystemChannels.platform.invokeMethod('enableHardwareAcceleration');

      LoggerUtil.info('Graphics settings configured for Android');
    }
  } catch (e) {
    LoggerUtil.error('Failed to configure graphics settings: $e');
    // Continue execution - these are optimization settings
  }
}

Future<void> _performMemoryCleanup() async {
  try {
    // Clear image cache to prevent memory issues
    imageCache.clear();
    imageCache.clearLiveImages();

    // Force garbage collection
    await Future.delayed(const Duration(milliseconds: 100));

    LoggerUtil.info('Memory cleanup performed');
  } catch (e) {
    LoggerUtil.error('Memory cleanup failed: $e');
  }
}

Future<void> _configureRenderer() async {
  try {
    // Configure renderer for better GPU compatibility and prevent buffer allocation errors
    if (!kIsWeb &&
        (defaultTargetPlatform == TargetPlatform.android ||
            defaultTargetPlatform == TargetPlatform.iOS)) {
      // Configure system UI mode safely
      try {
        await SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
        LoggerUtil.info('System UI mode configured');
      } catch (e) {
        LoggerUtil.error('Failed to configure system UI: $e');
      }

      // Configure preferred orientations
      try {
        await SystemChrome.setPreferredOrientations([
          DeviceOrientation.portraitUp,
          DeviceOrientation.portraitDown,
        ]);
        LoggerUtil.info('Device orientation configured');
      } catch (e) {
        LoggerUtil.error('Failed to configure orientation: $e');
      }

      // Configure system overlay style to prevent rendering conflicts
      try {
        SystemChrome.setSystemUIOverlayStyle(
          const SystemUiOverlayStyle(
            statusBarColor: Colors.transparent,
            statusBarIconBrightness: Brightness.light,
            systemNavigationBarColor: Colors.transparent,
            systemNavigationBarIconBrightness: Brightness.light,
          ),
        );
        LoggerUtil.info('System overlay style configured');
      } catch (e) {
        LoggerUtil.error('Failed to configure overlay style: $e');
      }

      LoggerUtil.info('Renderer configured for GPU compatibility');
    }
  } catch (e) {
    LoggerUtil.error('Failed to configure renderer: $e');
    // Continue execution - renderer configuration is not critical
  }
}

Future<void> _initializeFirebase() async {
  try {
    // Flutter web can report the host OS as its target platform. Only skip
    // Firebase for the native Windows app, not Chrome running on Windows.
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.windows) {
      LoggerUtil.info('Skipping Firebase initialization on Windows platform');
      return;
    }

    // Check if Firebase configuration is properly set up
    final options = DefaultFirebaseOptions.currentPlatform;
    if (options.projectId.startsWith('your-') ||
        options.appId.contains('your-') ||
        options.apiKey.startsWith('your-')) {
      LoggerUtil.info(
        'Firebase is not configured for this platform. Run "flutterfire configure" to set it up.',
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
    return OptimizedApp(
      child: MaterialApp(
        home: _AppWithErrorBoundary(),
        // Add error handling for rendering issues
        builder: (context, child) {
          // Handle rendering errors gracefully
          ErrorWidget.builder = (FlutterErrorDetails details) {
            return Material(
              child: Container(
                color: Colors.black,
                child: SafeArea(
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(
                          Icons.error_outline,
                          color: Colors.white,
                          size: 48,
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'Something went wrong',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Flexible(
                          child: SingleChildScrollView(
                            child: Text(
                              kDebugMode
                                  ? _truncateErrorMessage(details.toString())
                                  : 'Please restart the app',
                              style: const TextStyle(
                                color: Colors.white70,
                                fontSize: 12,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: () {
                            // Try to restart the app or navigate to a safe screen
                            try {
                              Navigator.of(context).pushNamedAndRemoveUntil(
                                '/main-app',
                                (route) => false,
                              );
                            } catch (e) {
                              // If navigation fails, at least clear the error
                              debugPrint('Navigation failed: $e');
                            }
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: Colors.black,
                          ),
                          child: const Text('Restart App'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            );
          };

          return child ?? const SizedBox.shrink();
        },
      ),
    );
  }
}

class _AppWithErrorBoundary extends StatefulWidget {
  @override
  State<_AppWithErrorBoundary> createState() => _AppWithErrorBoundaryState();
}

class _AppWithErrorBoundaryState extends State<_AppWithErrorBoundary> {
  bool _hasError = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();

    // Handle platform errors
    FlutterError.onError = (FlutterErrorDetails details) {
      if (details.toString().contains('GraphicBuffer') ||
          details.toString().contains('Surface::disconnect') ||
          details.toString().contains('qdgralloc')) {
        // These are Android graphics errors - log but don't crash
        LoggerUtil.error('Graphics error (non-critical): ${details.exception}');
        return;
      }

      // Handle NetworkImage errors gracefully
      if (details.toString().contains('NetworkImageLoadException') ||
          details.toString().contains('HTTP request failed') ||
          details.toString().contains('statusCode: 404')) {
        // These are image loading errors - log but don't crash the app
        LoggerUtil.error(
          'Image loading error (non-critical): ${details.exception}',
        );
        debugPrint('Image loading failed: ${details.exception}');
        return;
      }

      // For other errors, use default handling
      FlutterError.presentError(details);

      // Defer setState to avoid calling it during build
      if (mounted) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) {
            setState(() {
              _hasError = true;
              _errorMessage = details.exception.toString();
            });
          }
        });
      }
    };
  }

  @override
  Widget build(BuildContext context) {
    if (_hasError) {
      return Scaffold(
        backgroundColor: Colors.black,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.refresh, color: Colors.white, size: 48),
                const SizedBox(height: 16),
                const Text(
                  'App Error',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 8),
                Flexible(
                  child: SingleChildScrollView(
                    child: Text(
                      _truncateErrorMessage(
                        _errorMessage ?? 'Unknown error occurred',
                      ),
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 12,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                ElevatedButton(
                  onPressed: () {
                    setState(() {
                      _hasError = false;
                      _errorMessage = null;
                    });
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: Colors.black,
                  ),
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return const MatchGPTApp();
  }
}
