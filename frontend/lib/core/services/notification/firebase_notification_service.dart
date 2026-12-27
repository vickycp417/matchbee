import 'dart:convert';
import 'dart:io';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter/material.dart';
import 'notification_api_service.dart';
import '../token_manager.dart';
import '../../utils/logger_util.dart';
import 'package:flutter/foundation.dart';

// Background message handler
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  if (kDebugMode) {
    print('Handling a background message: ${message.messageId}');
  }
}

class FirebaseNotificationService {
  static final FlutterLocalNotificationsPlugin _localNotifications =
      FlutterLocalNotificationsPlugin();
  static final NotificationApiService _apiService = NotificationApiService();

  // Global navigator key for navigation without context
  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  static Future<void> initialize() async {
    try {
      // Initialize local notifications
      const AndroidInitializationSettings androidSettings =
          AndroidInitializationSettings('@mipmap/ic_launcher');
      const DarwinInitializationSettings iosSettings =
          DarwinInitializationSettings(
            requestAlertPermission: true,
            requestBadgePermission: true,
            requestSoundPermission: true,
          );
      const InitializationSettings settings = InitializationSettings(
        android: androidSettings,
        iOS: iosSettings,
      );

      await _localNotifications.initialize(
        settings,
        onDidReceiveNotificationResponse: _onNotificationTapped,
      );

      // Check if Firebase is initialized before proceeding
      if (Firebase.apps.isEmpty) {
        LoggerUtil.info('Firebase not initialized, skipping FCM setup');
        return;
      }

      // Initialize Firebase messaging
      await _requestPermissions();
      _setupMessageHandlers();
      await _registerFCMToken();
    } catch (e) {
      LoggerUtil.error('Error initializing Firebase notification service: $e');
    }
  }

  static Future<void> _requestPermissions() async {
    try {
      final messaging = FirebaseMessaging.instance;
      final settings = await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
        provisional: false,
      );
      LoggerUtil.info(
        'FCM Permission granted: ${settings.authorizationStatus}',
      );
    } catch (e) {
      LoggerUtil.error('Error requesting FCM permissions: $e');
    }
  }

  static Future<void> _registerFCMToken() async {
    try {
      // Wait for user to be authenticated before registering token
      final tokenManager = TokenManager();
      final authToken = await tokenManager.getValidToken();

      if (authToken == null) {
        LoggerUtil.info(
          'User not authenticated, skipping FCM token registration',
        );
        return;
      }

      final messaging = FirebaseMessaging.instance;
      final token = await messaging.getToken();

      if (token != null) {
        if (kDebugMode) {
          print('FCM Token: $token');
        }
        LoggerUtil.info('FCM Token: $token');

        final deviceType = Platform.isIOS ? 'ios' : 'android';
        final response = await _apiService.registerFCMToken(token, deviceType);

        if (response['success'] == true) {
          LoggerUtil.info('FCM token registered successfully');
        } else {
          LoggerUtil.error(
            'Failed to register FCM token: ${response['message']}',
          );
        }
      }

      // Listen for token refresh
      messaging.onTokenRefresh.listen((newToken) async {
        if (kDebugMode) {
          print('FCM Token Refreshed: $newToken');
        }
        LoggerUtil.info('FCM Token Refreshed: $newToken');

        final deviceType = Platform.isIOS ? 'ios' : 'android';
        try {
          await _apiService.registerFCMToken(newToken, deviceType);
          LoggerUtil.info('FCM token refreshed and registered successfully');
        } catch (e) {
          LoggerUtil.error('Error registering refreshed FCM token: $e');
        }
      });
    } catch (e) {
      LoggerUtil.error('Error registering FCM token: $e');
    }
  }

  static void _setupMessageHandlers() {
    // Set background message handler
    FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

    // Foreground messages
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      if (kDebugMode) {
        print('Received foreground message: ${message.notification?.title}');
      }
      _showLocalNotification(message);
    });

    // App opened from notification
    FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
      if (kDebugMode) {
        print('App opened from notification: ${message.data}');
      }
      _handleNotificationTap(message);
    });

    // Check for initial message (app opened from terminated state)
    FirebaseMessaging.instance.getInitialMessage().then((
      RemoteMessage? message,
    ) {
      if (message != null) {
        if (kDebugMode) {
          print('App opened from terminated state: ${message.data}');
        }
        _handleNotificationTap(message);
      }
    });
  }

  static Future<void> _showLocalNotification(RemoteMessage message) async {
    const AndroidNotificationDetails androidDetails =
        AndroidNotificationDetails(
          'dating_app_channel',
          'Dating App Notifications',
          channelDescription: 'Notifications for matches, messages, and more',
          importance: Importance.high,
          priority: Priority.high,
          showWhen: true,
        );
    const DarwinNotificationDetails iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
    );
    const NotificationDetails details = NotificationDetails(
      android: androidDetails,
      iOS: iosDetails,
    );

    await _localNotifications.show(
      message.hashCode,
      message.notification?.title ?? 'New Notification',
      message.notification?.body ?? 'You have a new notification',
      details,
      payload: jsonEncode(message.data),
    );
  }

  static void _onNotificationTapped(NotificationResponse response) {
    if (response.payload != null) {
      final data = jsonDecode(response.payload!);
      _handleNotificationData(data);
    }
  }

  static void _handleNotificationTap(RemoteMessage message) {
    _handleNotificationData(message.data);
  }

  static void _handleNotificationData(Map<String, dynamic> data) {
    final notificationType = data['type'];
    final notificationId = data['notificationId'];

    // Mark as opened
    if (notificationId != null) {
      _apiService.markNotificationAsOpened(notificationId);
    }

    // Navigate based on notification type
    switch (notificationType) {
      case 'new_match':
        _navigateToMatches(data);
        break;
      case 'new_message':
        _navigateToChat(data);
        break;
      case 'ninja_secret_message':
      case 'ninja_chat_request':
      case 'ninja_profile_reveal':
        _navigateToNinjaChat(data);
        break;
      case 'someone_liked_you':
      case 'super_like_received':
        _navigateToLikes(data);
        break;
      case 'profile_view':
        _navigateToProfileViews(data);
        break;
      default:
        _navigateToNotifications();
    }
  }

  static void _navigateToMatches(Map<String, dynamic> data) {
    final context = navigatorKey.currentContext;
    if (context != null) {
      Navigator.of(context).pushNamed('/matches');
    }
  }

  static void _navigateToChat(Map<String, dynamic> data) {
    final context = navigatorKey.currentContext;
    final chatId = data['chatId'];
    if (context != null && chatId != null) {
      Navigator.of(context).pushNamed('/chat', arguments: {'chatId': chatId});
    }
  }

  static void _navigateToNinjaChat(Map<String, dynamic> data) {
    final context = navigatorKey.currentContext;

    if (context != null) {
      // For ninja notifications, navigate to chat list where user can see their ninja chats
      // The unified system will handle showing the appropriate chat
      Navigator.of(context).pushNamed('/chats');
    }
  }

  static void _navigateToLikes(Map<String, dynamic> data) {
    final context = navigatorKey.currentContext;
    if (context != null) {
      Navigator.of(context).pushNamed('/likes');
    }
  }

  static void _navigateToProfileViews(Map<String, dynamic> data) {
    final context = navigatorKey.currentContext;
    if (context != null) {
      // Since there's no specific profile-views route, navigate to profile
      Navigator.of(context).pushNamed('/profile');
    }
  }

  static void _navigateToNotifications() {
    final context = navigatorKey.currentContext;
    if (context != null) {
      Navigator.of(context).pushNamed('/notifications');
    }
  }

  // Method to manually get and print FCM token for debugging
  static Future<String?> getFCMToken() async {
    try {
      if (Firebase.apps.isEmpty) {
        LoggerUtil.info('Firebase not initialized');
        return null;
      }

      final messaging = FirebaseMessaging.instance;
      final token = await messaging.getToken();

      if (token != null) {
        if (kDebugMode) {
          print('Manual FCM Token Request: $token');
        }
        LoggerUtil.info('Manual FCM Token Request: $token');
      }

      return token;
    } catch (e) {
      LoggerUtil.error('Error getting FCM token manually: $e');
      return null;
    }
  }

  // Debug method to check auth token status
  static Future<void> debugAuthToken() async {
    try {
      final tokenManager = TokenManager();
      final token = await tokenManager.getValidToken();
      final tokenInfo = await tokenManager.getTokenInfo();

      if (kDebugMode) {
        print('=== AUTH TOKEN DEBUG ===');
      }
      if (kDebugMode) {
        print('Token exists: ${token != null}');
      }
      if (token != null) {
        if (kDebugMode) {
          print(
            'Token (first 50 chars): ${token.substring(0, token.length > 50 ? 50 : token.length)}...',
          );
        }
      }
      if (kDebugMode) {
        print('Token info: $tokenInfo');
      }
      if (kDebugMode) {
        print('========================');
      }

      LoggerUtil.info('Auth token debug completed');
    } catch (e) {
      if (kDebugMode) {
        print('Error debugging auth token: $e');
      }
      LoggerUtil.error('Error debugging auth token: $e');
    }
  }
}
