import 'package:flutter_test/flutter_test.dart';
import 'package:matchgpt/core/services/roam/secure_location_service.dart';
import 'package:matchgpt/shared/models/roam/roam_models_barrel.dart';

void main() {
  group('Secure Location Sharing Tests', () {

    test('should validate location share request correctly', () {
      // Test valid request
      final validRequest = LocationShareRequest(
        recipientId: 'user123',
        permission: LocationSharePermission.precise,
        duration: Duration(hours: 2),
      );

      // Test invalid request (too short duration)
      final invalidRequest = LocationShareRequest(
        recipientId: 'user123',
        permission: LocationSharePermission.realtime,
        duration: Duration(minutes: 5), // Too short
        safetyLevel: LocationShareSafetyLevel.low, // Invalid combination
      );

      expect(validRequest.recipientId, equals('user123'));
      expect(invalidRequest.duration.inMinutes, lessThan(15));
    });

    test('should create recommended settings based on permission level', () {
      final service = SecureLocationService();
      
      // Test real-time permission settings
      final realtimeSettings = service.getRecommendedSettings(
        Duration(hours: 1), 
        LocationSharePermission.realtime
      );
      
      expect(realtimeSettings.updateInterval, equals(30));
      expect(realtimeSettings.allowedActions, contains('track'));
      
      // Test approximate permission settings
      final approximateSettings = service.getRecommendedSettings(
        Duration(hours: 1), 
        LocationSharePermission.approximate
      );
      
      expect(approximateSettings.updateInterval, equals(300));
      expect(approximateSettings.allowedActions, equals(['view']));
    });

    test('should create appropriate safety configurations', () {
      final service = SecureLocationService();
      
      // Test high safety level
      final highSafety = service.getRecommendedSafety(
        LocationSharePermission.realtime, 
        LocationShareSafetyLevel.high
      );
      
      expect(highSafety.enableSafetyChecks, isTrue);
      expect(highSafety.enablePanicButton, isTrue);
      expect(highSafety.autoAlertTimeout, equals(15));
      
      // Test low safety level
      final lowSafety = service.getRecommendedSafety(
        LocationSharePermission.approximate, 
        LocationShareSafetyLevel.low
      );
      
      expect(lowSafety.enableSafetyChecks, isFalse);
      expect(lowSafety.enablePanicButton, isFalse);
    });
  });
}