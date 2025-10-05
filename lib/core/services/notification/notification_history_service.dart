import '../../../shared/models/notification/notification_item.dart';
import 'notification_api_service.dart';
import 'package:flutter/foundation.dart';


class NotificationHistoryService {
  static final NotificationApiService _apiService = NotificationApiService();

  static Future<List<NotificationItem>> getHistory({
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

  static Future<bool> markAsOpened(String notificationId) async {
    try {
      final response = await _apiService.markNotificationAsOpened(notificationId);
      return response['success'] == true;
    } catch (e) {
      if (kDebugMode) {
        print('Error marking notification as opened: $e');
      }
      return false;
    }
  }
}
