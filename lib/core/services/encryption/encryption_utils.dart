import 'dart:developer' as developer;
import 'encryption_config_service.dart';
import '../api_service.dart';

/// Utility class for encryption-related operations
class EncryptionUtils {
  static final EncryptionConfigService _configService = EncryptionConfigService();
  static final ApiService _apiService = ApiService();

  /// Initialize encryption system
  static Future<bool> initializeEncryption() async {
    try {
      await _configService.initialize();
      developer.log('Encryption system initialized successfully', name: 'EncryptionUtils');
      return true;
    } catch (e) {
      developer.log('Failed to initialize encryption system: $e', name: 'EncryptionUtils');
      return false;
    }
  }

  /// Get comprehensive encryption status for debugging
  static Future<Map<String, dynamic>> getSystemStatus() async {
    try {
      return await _apiService.getEncryptionDebugInfo();
    } catch (e) {
      developer.log('Failed to get encryption system status: $e', name: 'EncryptionUtils');
      return {
        'error': e.toString(),
        'timestamp': DateTime.now().toIso8601String(),
      };
    }
  }

  /// Run comprehensive encryption tests
  static Future<bool> runEncryptionTests() async {
    try {
      final result = await _apiService.testEncryption();
      final success = result['success'] as bool? ?? false;
      
      if (success) {
        developer.log('All encryption tests passed', name: 'EncryptionUtils');
      } else {
        developer.log('Some encryption tests failed: ${result['results']}', name: 'EncryptionUtils');
      }
      
      return success;
    } catch (e) {
      developer.log('Encryption tests failed with error: $e', name: 'EncryptionUtils');
      return false;
    }
  }

  /// Check if encryption is working properly
  static Future<bool> isEncryptionHealthy() async {
    try {
      final isAvailable = await _apiService.isEncryptionAvailable();
      final isEnabled = _apiService.isEncryptionEnabled;
      
      return isAvailable && isEnabled;
    } catch (e) {
      developer.log('Encryption health check failed: $e', name: 'EncryptionUtils');
      return false;
    }
  }

  /// Enable encryption with optional force mode
  static void enableEncryption({bool force = false}) {
    _apiService.setEncryptionEnabled(true);
    _configService.setForceEncryption(force);
    developer.log('Encryption enabled (force: $force)', name: 'EncryptionUtils');
  }

  /// Disable encryption (for debugging or emergency situations)
  static void disableEncryption() {
    _apiService.setEncryptionEnabled(false);
    developer.log('Encryption disabled', name: 'EncryptionUtils');
  }

  /// Perform emergency key rotation
  static Future<bool> emergencyKeyRotation() async {
    try {
      await _apiService.forceKeyRotation();
      developer.log('Emergency key rotation completed', name: 'EncryptionUtils');
      return true;
    } catch (e) {
      developer.log('Emergency key rotation failed: $e', name: 'EncryptionUtils');
      return false;
    }
  }

  /// Get encryption configuration summary
  static Future<Map<String, dynamic>> getConfigurationSummary() async {
    try {
      final status = await _apiService.getEncryptionStatus();
      
      return {
        'enabled': status['enabled'],
        'available': status['available'],
        'forceEncryption': status['forceEncryption'],
        'keyRotationHours': status['keyRotationHours'],
        'excludedEndpointsCount': (status['excludedEndpoints'] as List?)?.length ?? 0,
        'serviceStatus': status['serviceStatus'],
      };
    } catch (e) {
      return {
        'error': e.toString(),
        'timestamp': DateTime.now().toIso8601String(),
      };
    }
  }

  /// Log encryption status for debugging
  static Future<void> logEncryptionStatus() async {
    try {
      final summary = await getConfigurationSummary();
      developer.log('Encryption Status: $summary', name: 'EncryptionUtils');
    } catch (e) {
      developer.log('Failed to log encryption status: $e', name: 'EncryptionUtils');
    }
  }

  /// Validate encryption configuration
  static Future<List<String>> validateConfiguration() async {
    final issues = <String>[];
    
    try {
      final status = await _apiService.getEncryptionStatus();
      
      if (status['enabled'] != true) {
        issues.add('Encryption is not enabled');
      }
      
      if (status['available'] != true) {
        issues.add('Encryption service is not available');
      }
      
      final keyRotationHours = status['keyRotationHours'] as int?;
      if (keyRotationHours == null || keyRotationHours < 1) {
        issues.add('Invalid key rotation interval');
      }
      
      final excludedEndpoints = status['excludedEndpoints'] as List?;
      if (excludedEndpoints == null || excludedEndpoints.isEmpty) {
        issues.add('No excluded endpoints configured');
      }
      
      // Run a quick test
      final testResult = await _apiService.testEncryption();
      if (testResult['success'] != true) {
        issues.add('Encryption functionality test failed');
      }
      
    } catch (e) {
      issues.add('Configuration validation failed: $e');
    }
    
    return issues;
  }

  /// Get recommendations for encryption configuration
  static Future<List<String>> getConfigurationRecommendations() async {
    final recommendations = <String>[];
    
    try {
      final status = await _apiService.getEncryptionStatus();
      
      final keyRotationHours = status['keyRotationHours'] as int? ?? 24;
      if (keyRotationHours > 48) {
        recommendations.add('Consider reducing key rotation interval to 24-48 hours for better security');
      }
      
      final forceEncryption = status['forceEncryption'] as bool? ?? false;
      if (!forceEncryption) {
        recommendations.add('Consider enabling force encryption for maximum security in production');
      }
      
      final excludedEndpoints = status['excludedEndpoints'] as List? ?? [];
      if (excludedEndpoints.length > 10) {
        recommendations.add('Review excluded endpoints list - too many exclusions may reduce security');
      }
      
      // Check if running in debug mode
      final debugInfo = await _apiService.getEncryptionDebugInfo();
      final platform = debugInfo['platform'] as Map<String, dynamic>? ?? {};
      if (platform['isDebugMode'] == true) {
        recommendations.add('Encryption is running in debug mode - ensure production settings for release');
      }
      
    } catch (e) {
      recommendations.add('Unable to analyze configuration: $e');
    }
    
    return recommendations;
  }
}