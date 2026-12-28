import 'package:flutter_test/flutter_test.dart';
import 'package:matchgpt/core/services/encryption/encryption_config_service.dart';

void main() {
  group('Encryption Configuration Validation Tests', () {
    late EncryptionConfigService configService;

    setUp(() {
      configService = EncryptionConfigService();
    });

    test('should have correct default configuration', () {
      expect(configService.isEncryptionEnabled, isTrue);
      expect(configService.isForceEncryptionEnabled, isFalse);
      expect(configService.keyRotationHours, equals(24));
      expect(configService.excludedEndpoints, isNotEmpty);
    });

    test('should allow enabling and disabling encryption', () {
      // Test enabling
      configService.setEncryptionEnabled(true);
      expect(configService.isEncryptionEnabled, isTrue);

      // Test disabling
      configService.setEncryptionEnabled(false);
      expect(configService.isEncryptionEnabled, isFalse);

      // Reset to default
      configService.setEncryptionEnabled(true);
    });

    test('should allow configuring force encryption', () {
      // Test enabling force encryption
      configService.setForceEncryption(true);
      expect(configService.isForceEncryptionEnabled, isTrue);

      // Test disabling force encryption
      configService.setForceEncryption(false);
      expect(configService.isForceEncryptionEnabled, isFalse);
    });

    test('should validate key rotation hours', () {
      // Test valid values
      configService.setKeyRotationHours(12);
      expect(configService.keyRotationHours, equals(12));

      configService.setKeyRotationHours(48);
      expect(configService.keyRotationHours, equals(48));

      // Test invalid values
      expect(() => configService.setKeyRotationHours(0), throwsArgumentError);
      expect(() => configService.setKeyRotationHours(-1), throwsArgumentError);
    });

    test('should manage excluded endpoints correctly', () {
      final initialCount = configService.excludedEndpoints.length;

      // Test adding endpoint
      configService.addExcludedEndpoint('/api/test/endpoint');
      expect(configService.excludedEndpoints.length, equals(initialCount + 1));
      expect(configService.excludedEndpoints, contains('/api/test/endpoint'));

      // Test adding duplicate endpoint (should not increase count)
      configService.addExcludedEndpoint('/api/test/endpoint');
      expect(configService.excludedEndpoints.length, equals(initialCount + 1));

      // Test removing endpoint
      configService.removeExcludedEndpoint('/api/test/endpoint');
      expect(configService.excludedEndpoints.length, equals(initialCount));
      expect(configService.excludedEndpoints, isNot(contains('/api/test/endpoint')));
    });

    test('should determine encryption correctly based on configuration', () {
      // Test with encryption enabled
      configService.setEncryptionEnabled(true);
      configService.setForceEncryption(false);
      
      expect(configService.shouldEncryptEndpoint('/api/users/location'), isTrue);
      expect(configService.shouldEncryptEndpoint('/api/auth/refresh'), isTrue);

      // Test with encryption disabled
      configService.setEncryptionEnabled(false);
      expect(configService.shouldEncryptEndpoint('/api/user/profile'), isFalse);
      expect(configService.shouldEncryptEndpoint('/api/matches'), isFalse);

      // Test with force encryption enabled
      configService.setEncryptionEnabled(true);
      configService.setForceEncryption(true);
      expect(configService.shouldEncryptEndpoint('/api/auth/refresh'), isTrue);
      expect(configService.shouldEncryptEndpoint('/api/health'), isTrue);

      // Reset to defaults
      configService.setEncryptionEnabled(true);
      configService.setForceEncryption(false);
    });

    test('should provide immutable excluded endpoints list', () {
      final endpoints = configService.excludedEndpoints;
      
      // Should not be able to modify the returned list
      expect(() => endpoints.add('/api/test'), throwsUnsupportedError);
    });

    test('should handle EncryptionStatus correctly', () {
      const status = EncryptionStatus(
        enabled: true,
        available: true,
        forceEncryption: false,
        keyRotationHours: 24,
        excludedEndpoints: ['/api/health'],
        serviceStatus: {'test': 'data'},
      );

      final map = status.toMap();
      expect(map['enabled'], isTrue);
      expect(map['available'], isTrue);
      expect(map['forceEncryption'], isFalse);
      expect(map['keyRotationHours'], equals(24));
      expect(map['excludedEndpoints'], equals(['/api/health']));
      expect(map['serviceStatus'], equals({'test': 'data'}));

      final statusString = status.toString();
      expect(statusString, contains('enabled: true'));
      expect(statusString, contains('available: true'));
      expect(statusString, contains('forceEncryption: false'));
    });

    test('should handle EncryptionTestResult correctly', () {
      final result = EncryptionTestResult(
        success: true,
        duration: const Duration(milliseconds: 500),
        results: {'test1': 'passed', 'test2': 'passed'},
      );

      final map = result.toMap();
      expect(map['success'], isTrue);
      expect(map['duration'], equals(500));
      expect(map['results'], equals({'test1': 'passed', 'test2': 'passed'}));

      final resultString = result.toString();
      expect(resultString, contains('success: true'));
      expect(resultString, contains('duration: 500ms'));
    });
  });
}
