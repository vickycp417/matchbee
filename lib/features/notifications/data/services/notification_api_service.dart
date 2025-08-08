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
    final response = await _apiService.get('/api/notifications/settings', headers: headers);
    return jsonDecode(response.body);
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
    final response = await _apiService.get(
      '/api/notifications/history?page=$page&limit=$limit',
      headers: headers,
    );
    return jsonDecode(response.body);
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
    final response = await _apiService.get('/api/notifications/stats', headers: headers);
    return jsonDecode(response.body);
  }
}
