import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';
import 'api_encryption_service.dart';

/// Service for managing encryption configuration and settings
class EncryptionConfigService {
  static final EncryptionConfigService _instance = EncryptionConfigService._internal();
  factory EncryptionConfigService() => _instance;
  EncryptionConfigService._internal();

  final ApiEncryptionService _encryptionService = ApiEncryptionService();
  
  // Configuration settings
  bool _encryptionEnabled = true;
  bool _forceEncryption = false;
  int _keyRotationHours = 24;
  // Updated per auth_encryption.md: ALL auth endpoints require mandatory encryption
  final List<String> _excludedEndpoints = [
    '/api/health',
    '/api/version',
  ];

  /// Initialize encryption configuration
  Future<void> initialize() async {
    try {
      await _encryptionService.initialize();
      developer.log('EncryptionConfigService initialized', name: 'EncryptionConfigService');
    } catch (e) {
      developer.log('Failed to initialize encryption config: $e', name: 'EncryptionConfigService');
      rethrow;
    }
  }

  /// Check if encryption is enabled globally
  bool get isEncryptionEnabled => _encryptionEnabled;

  /// Enable or disable encryption globally
  void setEncryptionEnabled(bool enabled) {
    _encryptionEnabled = enabled;
    developer.log('Encryption ${enabled ? 'enabled' : 'disabled'}', name: 'EncryptionConfigService');
  }

  /// Check if force encryption is enabled (encrypt even excluded endpoints)
  bool get isForceEncryptionEnabled => _forceEncryption;

  /// Enable or disable force encryption
  void setForceEncryption(bool enabled) {
    _forceEncryption = enabled;
    developer.log('Force encryption ${enabled ? 'enabled' : 'disabled'}', name: 'EncryptionConfigService');
  }

  /// Get key rotation interval in hours
  int get keyRotationHours => _keyRotationHours;

  /// Set key rotation interval
  void setKeyRotationHours(int hours) {
    if (hours < 1) {
      throw ArgumentError('Key rotation hours must be at least 1');
    }
    _keyRotationHours = hours;
    developer.log('Key rotation interval set to $hours hours', name: 'EncryptionConfigService');
  }

  /// Get list of excluded endpoints
  List<String> get excludedEndpoints => List.unmodifiable(_excludedEndpoints);

  /// Add endpoint to exclusion list
  void addExcludedEndpoint(String endpoint) {
    if (!_excludedEndpoints.contains(endpoint)) {
      _excludedEndpoints.add(endpoint);
      developer.log('Added excluded endpoint: $endpoint', name: 'EncryptionConfigService');
    }
  }

  /// Remove endpoint from exclusion list
  void removeExcludedEndpoint(String endpoint) {
    if (_excludedEndpoints.remove(endpoint)) {
      developer.log('Removed excluded endpoint: $endpoint', name: 'EncryptionConfigService');
    }
  }

  /// Check if endpoint should be encrypted based on configuration
  bool shouldEncryptEndpoint(String endpoint) {
    if (!_encryptionEnabled) return false;
    if (_forceEncryption) return true;
    
    return _encryptionService.shouldEncryptEndpoint(endpoint);
  }

  /// Get comprehensive encryption status
  Future<EncryptionStatus> getEncryptionStatus() async {
    try {
      final serviceStatus = await _encryptionService.getEncryptionStatus();
      final isAvailable = await _encryptionService.isEncryptionAvailable();
      
      return EncryptionStatus(
        enabled: _encryptionEnabled,
        available: isAvailable,
        forceEncryption: _forceEncryption,
        keyRotationHours: _keyRotationHours,
        excludedEndpoints: _excludedEndpoints,
        serviceStatus: serviceStatus,
      );
    } catch (e) {
      developer.log('Failed to get encryption status: $e', name: 'EncryptionConfigService');
      return EncryptionStatus(
        enabled: _encryptionEnabled,
        available: false,
        forceEncryption: _forceEncryption,
        keyRotationHours: _keyRotationHours,
        excludedEndpoints: _excludedEndpoints,
        serviceStatus: {'error': e.toString()},
      );
    }
  }

  /// Test encryption functionality
  Future<EncryptionTestResult> testEncryption() async {
    final testStartTime = DateTime.now();
    final results = <String, dynamic>{};
    
    try {
      // Test 1: Service initialization
      results['initialization'] = await _testInitialization();
      
      // Test 2: Basic encryption/decryption
      results['basicEncryption'] = await _testBasicEncryption();
      
      // Test 3: Endpoint filtering
      results['endpointFiltering'] = await _testEndpointFiltering();
      
      // Test 4: Key rotation
      results['keyRotation'] = await _testKeyRotation();
      
      // Test 5: Error handling
      results['errorHandling'] = await _testErrorHandling();
      
      final testDuration = DateTime.now().difference(testStartTime);
      
      return EncryptionTestResult(
        success: results.values.every((result) => result['success'] == true),
        duration: testDuration,
        results: results,
      );
    } catch (e) {
      final testDuration = DateTime.now().difference(testStartTime);
      developer.log('Encryption test failed: $e', name: 'EncryptionConfigService');
      
      return EncryptionTestResult(
        success: false,
        duration: testDuration,
        results: {'error': e.toString()},
      );
    }
  }

  /// Test service initialization
  Future<Map<String, dynamic>> _testInitialization() async {
    try {
      await _encryptionService.initialize();
      final status = await _encryptionService.getEncryptionStatus();
      
      return {
        'success': status['enabled'] == true,
        'message': 'Service initialized successfully',
        'details': status,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Service initialization failed',
        'error': e.toString(),
      };
    }
  }

  /// Test basic encryption and decryption
  Future<Map<String, dynamic>> _testBasicEncryption() async {
    try {
      final testData = {
        'message': 'Test encryption message',
        'timestamp': DateTime.now().toIso8601String(),
        'number': 12345,
        'boolean': true,
      };

      final encrypted = await _encryptionService.encryptRequest(testData);
      final decrypted = await _encryptionService.decryptResponse(encrypted);

      final success = _deepEquals(testData, decrypted);

      return {
        'success': success,
        'message': success ? 'Encryption/decryption successful' : 'Data mismatch after encryption/decryption',
        'originalData': testData,
        'decryptedData': decrypted,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Encryption/decryption failed',
        'error': e.toString(),
      };
    }
  }

  /// Test endpoint filtering logic
  Future<Map<String, dynamic>> _testEndpointFiltering() async {
    try {
      final testCases = [
        {'endpoint': '/api/auth/register', 'shouldEncrypt': true},
        {'endpoint': '/api/auth/refresh', 'shouldEncrypt': true}, // Updated per documentation
        {'endpoint': '/api/auth/getin', 'shouldEncrypt': true},
        {'endpoint': '/api/auth/google', 'shouldEncrypt': true},
        {'endpoint': '/api/auth/otp/verify', 'shouldEncrypt': true},
        {'endpoint': '/api/interests/search', 'shouldEncrypt': true}, // Interest endpoints are encrypted
        {'endpoint': '/api/interests/correct-bio', 'shouldEncrypt': true},
        {'endpoint': '/api/places/autocomplete', 'shouldEncrypt': true}, // Places endpoints are encrypted
        {'endpoint': '/api/health', 'shouldEncrypt': false},
        {'endpoint': '/api/version', 'shouldEncrypt': false},
      ];

      final results = <Map<String, dynamic>>[];
      bool allPassed = true;

      for (final testCase in testCases) {
        final endpoint = testCase['endpoint'] as String;
        final expected = testCase['shouldEncrypt'] as bool;
        final actual = shouldEncryptEndpoint(endpoint);
        final passed = actual == expected;
        
        if (!passed) allPassed = false;
        
        results.add({
          'endpoint': endpoint,
          'expected': expected,
          'actual': actual,
          'passed': passed,
        });
      }

      return {
        'success': allPassed,
        'message': allPassed ? 'All endpoint filtering tests passed' : 'Some endpoint filtering tests failed',
        'results': results,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Endpoint filtering test failed',
        'error': e.toString(),
      };
    }
  }

  /// Test key rotation functionality
  Future<Map<String, dynamic>> _testKeyRotation() async {
    try {
      final initialStatus = await _encryptionService.getEncryptionStatus();
      final initialKeyAge = initialStatus['keyAge'];

      // Force key rotation
      await _encryptionService.forceKeyRotation();

      final newStatus = await _encryptionService.getEncryptionStatus();
      final newKeyAge = newStatus['keyAge'];

      final success = newKeyAge != null && (newKeyAge as int) < (initialKeyAge as int? ?? 0);

      return {
        'success': success,
        'message': success ? 'Key rotation successful' : 'Key rotation may have failed',
        'initialKeyAge': initialKeyAge,
        'newKeyAge': newKeyAge,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Key rotation test failed',
        'error': e.toString(),
      };
    }
  }

  /// Test error handling
  Future<Map<String, dynamic>> _testErrorHandling() async {
    try {
      // Test with invalid data
      final invalidEncryptedData = {
        'encrypted': true,
        'data': 'invalid_base64_data',
        'iv': 'invalid_iv',
        'tag': 'invalid_tag',
      };

      try {
        await _encryptionService.decryptResponse(invalidEncryptedData);
        return {
          'success': false,
          'message': 'Error handling failed - should have thrown exception',
        };
      } catch (e) {
        return {
          'success': true,
          'message': 'Error handling successful - properly caught invalid data',
          'caughtError': e.toString(),
        };
      }
    } catch (e) {
      return {
        'success': false,
        'message': 'Error handling test failed',
        'error': e.toString(),
      };
    }
  }

  /// Deep equality check for maps
  bool _deepEquals(Map<String, dynamic> a, Map<String, dynamic> b) {
    if (a.length != b.length) return false;
    
    for (final key in a.keys) {
      if (!b.containsKey(key)) return false;
      if (a[key] != b[key]) return false;
    }
    
    return true;
  }

  /// Force key rotation for testing or security purposes
  Future<void> forceKeyRotation() async {
    await _encryptionService.forceKeyRotation();
    developer.log('Forced key rotation completed', name: 'EncryptionConfigService');
  }

  /// Clear all encryption data
  Future<void> clearEncryptionData() async {
    await _encryptionService.clearEncryptionData();
    developer.log('Encryption data cleared', name: 'EncryptionConfigService');
  }

  /// Get debug information for troubleshooting
  Future<Map<String, dynamic>> getDebugInfo() async {
    try {
      final status = await getEncryptionStatus();
      
      return {
        'configService': {
          'encryptionEnabled': _encryptionEnabled,
          'forceEncryption': _forceEncryption,
          'keyRotationHours': _keyRotationHours,
          'excludedEndpoints': _excludedEndpoints,
        },
        'encryptionStatus': status.toMap(),
        'platform': {
          'isDebugMode': kDebugMode,
          'isProfileMode': kProfileMode,
          'isReleaseMode': kReleaseMode,
        },
        'timestamp': DateTime.now().toIso8601String(),
      };
    } catch (e) {
      return {
        'error': e.toString(),
        'timestamp': DateTime.now().toIso8601String(),
      };
    }
  }
}

/// Represents the current encryption status
class EncryptionStatus {
  final bool enabled;
  final bool available;
  final bool forceEncryption;
  final int keyRotationHours;
  final List<String> excludedEndpoints;
  final Map<String, dynamic> serviceStatus;

  const EncryptionStatus({
    required this.enabled,
    required this.available,
    required this.forceEncryption,
    required this.keyRotationHours,
    required this.excludedEndpoints,
    required this.serviceStatus,
  });

  Map<String, dynamic> toMap() {
    return {
      'enabled': enabled,
      'available': available,
      'forceEncryption': forceEncryption,
      'keyRotationHours': keyRotationHours,
      'excludedEndpoints': excludedEndpoints,
      'serviceStatus': serviceStatus,
    };
  }

  @override
  String toString() {
    return 'EncryptionStatus(enabled: $enabled, available: $available, forceEncryption: $forceEncryption)';
  }
}

/// Represents the result of encryption testing
class EncryptionTestResult {
  final bool success;
  final Duration duration;
  final Map<String, dynamic> results;

  const EncryptionTestResult({
    required this.success,
    required this.duration,
    required this.results,
  });

  Map<String, dynamic> toMap() {
    return {
      'success': success,
      'duration': duration.inMilliseconds,
      'results': results,
    };
  }

  @override
  String toString() {
    return 'EncryptionTestResult(success: $success, duration: ${duration.inMilliseconds}ms)';
  }
}