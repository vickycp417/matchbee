import 'dart:io';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart' as fcm;
import '../../../shared/models/notification/notification_item.dart';
import '../../../shared/models/notification/notification_settings.dart';
import '../../../shared/models/notification/notification_stats.dart';
import 'notification_api_service.dart';
import 'firebase_notification_service.dart';
import 'package:flutter/foundation.dart';


class NotificationService {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final NotificationApiService _apiService = NotificationApiService();

  /// Initialize the notification service
  Future<void> initialize() async {
    await FirebaseNotificationService.initialize();
  }

  /// Register FCM token
  Future<bool> registerFCMToken() async {
    try {
      // Check if Firebase is available
      if (Firebase.apps.isEmpty) {
        if (kDebugMode) {
          print('Firebase not initialized, skipping FCM token registration');
        }
        return false;
      }

      final messaging = fcm.FirebaseMessaging.instance;
      final token = await messaging.getToken();

      if (token != null) {
        final deviceType = Platform.isIOS ? 'ios' : 'android';
        final response = await _apiService.registerFCMToken(token, deviceType);
        return response['success'] == true;
      }
      return false;
    } catch (e) {
      if (kDebugMode) {
        print('Error registering FCM token: $e');
      }
      return false;
    }
  }

  /// Get notification settings
  Future<NotificationSettings?> getSettings() async {
    try {
      final response = await _apiService.getNotificationSettings();
      if (response['success'] == true) {
        return NotificationSettings.fromJson(response['settings']);
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting notification settings: $e');
      }
      return null;
    }
  }

  /// Update notification settings
  Future<bool> updateSettings(NotificationSettings settings) async {
    try {
      final response = await _apiService.updateNotificationSettings(
        settings.toJson(),
      );
      return response['success'] == true;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating notification settings: $e');
      }
      return false;
    }
  }

  /// Get notification history
  Future<List<NotificationItem>> getHistory({
    int page = 1,
    int limit = 20,
    String? type,
  }) async {
    try {
      final response = await _apiService.getNotificationHistory(
        page: page,
        limit: limit,
      );

      if (response['success'] == true) {
        final List<dynamic> notifications = response['notifications'];
        return notifications
            .map((json) => NotificationItem.fromJson(json))
            .toList();
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error getting notification history: $e');
      }
      return [];
    }
  }

  /// Mark notification as opened
  Future<bool> markAsOpened(String notificationId) async {
    try {
      final response = await _apiService.markNotificationAsOpened(
        notificationId,
      );
      return response['success'] == true;
    } catch (e) {
      if (kDebugMode) {
        print('Error marking notification as opened: $e');
      }
      return false;
    }
  }

  /// Get notification statistics
  Future<NotificationStats?> getStats() async {
    try {
      final response = await _apiService.getNotificationStats();
      if (response['success'] == true) {
        return NotificationStats.fromJson(response);
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting notification stats: $e');
      }
      return null;
    }
  }

  /// Check if notifications are enabled for a specific type
  Future<bool> isNotificationEnabled(String type) async {
    final settings = await getSettings();
    if (settings == null) return true; // Default to enabled

    switch (type) {
      case 'new_match':
        return settings.matchesEnabled;
      case 'new_message':
        return settings.messagesEnabled;
      case 'someone_liked_you':
        return settings.likesEnabled;
      case 'super_like_received':
        return settings.superLikesEnabled;
      case 'profile_view':
        return settings.profileViewsEnabled;
      case 'swipe_fatigue_recovered':
        return settings.swipeFatigueEnabled;
      case 'popularity_boost':
        return settings.popularityBoostEnabled;
      case 'location_match':
        return settings.locationMatchesEnabled;
      case 'safety_alert':
        return settings.safetyAlertsEnabled;
      case 'weekly_recap':
        return settings.weeklyRecapEnabled;
      default:
        return true;
    }
  }

  /// Get unread notification count
  Future<int> getUnreadCount() async {
    final notifications = await getHistory(limit: 100);
    return notifications.where((n) => n.isUnread).length;
  }

  /// Force re-register FCM token (useful for debugging)
  Future<bool> forceRegisterFCMToken() async {
    try {
      // Check if Firebase is available
      if (Firebase.apps.isEmpty) {
        if (kDebugMode) {
          print('Firebase not initialized, cannot register FCM token');
        }
        return false;
      }

      final messaging = fcm.FirebaseMessaging.instance;
      
      // Delete current token and get a new one
      await messaging.deleteToken();
      final newToken = await messaging.getToken();

      if (newToken != null) {
        final deviceType = Platform.isIOS ? 'ios' : 'android';
        final response = await _apiService.registerFCMToken(newToken, deviceType);
        if (kDebugMode) {
          print('Force FCM token registration result: ${response['success']}');
        }
        return response['success'] == true;
      }
      return false;
    } catch (e) {
      if (kDebugMode) {
        print('Error force registering FCM token: $e');
      }
      return false;
    }
  }
}
