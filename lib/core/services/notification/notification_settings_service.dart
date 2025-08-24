import '../../../shared/models/notification/notification_settings.dart';
import 'notification_api_service.dart';

class NotificationSettingsService {
  static final NotificationApiService _apiService = NotificationApiService();

  static Future<NotificationSettings?> getSettings() async {
    try {
      final response = await _apiService.getNotificationSettings();
      if (response['success'] == true) {
        return NotificationSettings.fromJson(response['settings']);
      }
      return null;
    } catch (e) {
      print('Error getting notification settings: $e');
      return null;
    }
  }

  static Future<bool> updateSettings(NotificationSettings settings) async {
    try {
      final response = await _apiService.updateNotificationSettings(
        settings.toJson(),
      );
      return response['success'] == true;
    } catch (e) {
      print('Error updating notification settings: $e');
      return false;
    }
  }
}
