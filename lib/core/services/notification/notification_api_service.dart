import 'dart:convert';

import 'package:matchgpt/core/core.dart';


/// Notifications API service for dating app
class NotificationApiService {
  static final NotificationApiService _instance = NotificationApiService._internal();
  factory NotificationApiService() => _instance;
  NotificationApiService._internal();

  final ApiService _apiService = ApiService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // ==================== NOTIFICATIONS ====================

  /// Register FCM token for push notifications
  Future<Map<String, dynamic>> registerFCMToken(
    String fcmToken,
    String deviceType,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post('/api/notifications/register-token', {
      'fcmToken': fcmToken,
      'deviceType': deviceType,
    }, headers: headers);
    return jsonDecode(response.body);
  }

  /// Get notification settings
  Future<Map<String, dynamic>> getNotificationSettings() async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted('/api/notifications/settings', headers: headers);
  }

  /// Update notification settings
  Future<Map<String, dynamic>> updateNotificationSettings(
    Map<String, dynamic> settings,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.put(
      '/api/notifications/settings',
      settings,
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get notification history
  Future<Map<String, dynamic>> getNotificationHistory({
    int page = 1,
    int limit = 20,
  }) async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted(
      '/api/notifications/history?page=$page&limit=$limit',
      headers: headers,
    );
  }

  /// Mark notification as opened
  Future<Map<String, dynamic>> markNotificationAsOpened(
    String notificationId,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.patch(
      '/api/notifications/$notificationId/opened',
      {},
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get notification stats
  Future<Map<String, dynamic>> getNotificationStats() async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted('/api/notifications/stats', headers: headers);
  }

  // ==================== NINJA ANONYMITY NOTIFICATIONS ====================

  /// Get ninja-specific notifications with anonymity preserved
  Future<Map<String, dynamic>> getNinjaNotifications({
    int page = 1,
    int limit = 20,
    bool includeRevealed = false,
  }) async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted(
      '/api/notifications/ninja?page=$page&limit=$limit&includeRevealed=$includeRevealed',
      headers: headers,
    );
  }

  /// Send anonymous notification for ninja interactions
  Future<Map<String, dynamic>> sendAnonymousNotification({
    required String recipientId,
    required String notificationType,
    required Map<String, dynamic> anonymousContent,
    String? mysteryLevel,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/notifications/ninja/send',
      {
        'recipientId': recipientId,
        'notificationType': notificationType,
        'anonymousContent': anonymousContent,
        if (mysteryLevel != null) 'mysteryLevel': mysteryLevel,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Update notification content after ninja profile reveal
  Future<Map<String, dynamic>> updateNotificationAfterReveal({
    required String notificationId,
    required Map<String, dynamic> revealedContent,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.patch(
      '/api/notifications/ninja/$notificationId/reveal',
      {
        'revealedContent': revealedContent,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get notification content based on reveal status
  Future<Map<String, dynamic>> getNotificationContent({
    required String notificationId,
    required bool isRevealed,
  }) async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted(
      '/api/notifications/ninja/$notificationId/content?revealed=$isRevealed',
      headers: headers,
    );
  }

  /// Mark ninja notification as viewed anonymously
  Future<Map<String, dynamic>> markNinjaNotificationViewed({
    required String notificationId,
    required bool maintainAnonymity,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.patch(
      '/api/notifications/ninja/$notificationId/viewed',
      {
        'maintainAnonymity': maintainAnonymity,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get ninja notification settings
  Future<Map<String, dynamic>> getNinjaNotificationSettings() async {
    final headers = await _getAuthHeaders();
    return await _apiService.getDecrypted('/api/notifications/ninja/settings', headers: headers);
  }

  /// Update ninja notification settings
  Future<Map<String, dynamic>> updateNinjaNotificationSettings({
    bool? allowAnonymousNotifications,
    bool? showCompatibilityHints,
    bool? notifyOnGhostModeInteraction,
    String? anonymityLevel,
    bool? autoRevealAfterMatch,
  }) async {
    final headers = await _getAuthHeaders();
    final requestBody = <String, dynamic>{};
    
    if (allowAnonymousNotifications != null) {
      requestBody['allowAnonymousNotifications'] = allowAnonymousNotifications;
    }
    if (showCompatibilityHints != null) {
      requestBody['showCompatibilityHints'] = showCompatibilityHints;
    }
    if (notifyOnGhostModeInteraction != null) {
      requestBody['notifyOnGhostModeInteraction'] = notifyOnGhostModeInteraction;
    }
    if (anonymityLevel != null) {
      requestBody['anonymityLevel'] = anonymityLevel;
    }
    if (autoRevealAfterMatch != null) {
      requestBody['autoRevealAfterMatch'] = autoRevealAfterMatch;
    }

    final response = await _apiService.put(
      '/api/notifications/ninja/settings',
      requestBody,
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get anonymous notification templates
  Future<Map<String, dynamic>> getAnonymousNotificationTemplates({
    String? mysteryLevel,
    String? notificationType,
  }) async {
    final headers = await _getAuthHeaders();
    final queryParams = <String, String>{};
    
    if (mysteryLevel != null) queryParams['mysteryLevel'] = mysteryLevel;
    if (notificationType != null) queryParams['notificationType'] = notificationType;
    
    final queryString = queryParams.isNotEmpty
        ? '?${queryParams.entries.map((e) => '${e.key}=${e.value}').join('&')}'
        : '';
    
    return await _apiService.getDecrypted(
      '/api/notifications/ninja/templates$queryString',
      headers: headers,
    );
  }

  /// Process notification for ghost mode users
  Future<Map<String, dynamic>> processGhostModeNotification({
    required String notificationId,
    required bool senderInGhostMode,
    required bool recipientInGhostMode,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/notifications/ninja/ghost-mode',
      {
        'notificationId': notificationId,
        'senderInGhostMode': senderInGhostMode,
        'recipientInGhostMode': recipientInGhostMode,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get notification preview for different anonymity levels
  Future<Map<String, dynamic>> getNotificationPreview({
    required String notificationType,
    required String mysteryLevel,
    required Map<String, dynamic> content,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/notifications/ninja/preview',
      {
        'notificationType': notificationType,
        'mysteryLevel': mysteryLevel,
        'content': content,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Batch update notifications after profile reveal
  Future<Map<String, dynamic>> batchUpdateNotificationsAfterReveal({
    required String chatId,
    required Map<String, dynamic> revealedUserInfo,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/notifications/ninja/batch-reveal',
      {
        'chatId': chatId,
        'revealedUserInfo': revealedUserInfo,
      },
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get notification analytics for ninja mode
  Future<Map<String, dynamic>> getNinjaNotificationAnalytics({
    String? timeRange,
    bool? includeAnonymous,
  }) async {
    final headers = await _getAuthHeaders();
    final queryParams = <String, String>{};
    
    if (timeRange != null) queryParams['timeRange'] = timeRange;
    if (includeAnonymous != null) queryParams['includeAnonymous'] = includeAnonymous.toString();
    
    final queryString = queryParams.isNotEmpty
        ? '?${queryParams.entries.map((e) => '${e.key}=${e.value}').join('&')}'
        : '';
    
    return await _apiService.getDecrypted(
      '/api/notifications/ninja/analytics$queryString',
      headers: headers,
    );
  }
}
