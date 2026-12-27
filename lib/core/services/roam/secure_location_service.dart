import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/roam/roam_models_barrel.dart';

/// Secure location sharing service with comprehensive safety features
class SecureLocationService {
  static final SecureLocationService _instance = SecureLocationService._internal();
  factory SecureLocationService() => _instance;
  SecureLocationService._internal();

  final ApiService _apiService = ApiService();

  // Core Location Sharing Methods

  /// Create a secure location share with time-limited controls
  Future<LocationShareResponse?> createSecureLocationShare({
    required String recipientId,
    String? activityId,
    required LocationSharePermission permission,
    required Duration duration,
    LocationShareSafetyLevel safetyLevel = LocationShareSafetyLevel.medium,
    LocationShareSettings? customSettings,
    LocationShareSafety? customSafety,
    String? message,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        return LocationShareResponse(
          success: false,
          message: 'Authentication required',
          error: {'code': 'AUTH_REQUIRED'},
        );
      }

      // Create request with recommended settings if not provided
      final request = LocationShareRequest(
        recipientId: recipientId,
        activityId: activityId,
        permission: permission,
        duration: duration,
        safetyLevel: safetyLevel,
        settings: customSettings ?? getRecommendedSettings(duration, permission),
        safety: customSafety ?? getRecommendedSafety(permission, safetyLevel),
        message: message,
      );

      // Validate request
      final validation = _validateLocationShareRequest(request);
      if (!validation.isValid) {
        return LocationShareResponse(
          success: false,
          message: validation.message,
          error: {'code': 'VALIDATION_ERROR', 'details': validation.errors},
        );
      }

      if (kDebugMode) {
        print('Creating secure location share: ${request.toJson()}');
      }

      final response = await _apiService.post(
        '/api/roam/location/share/secure',
        request.toJson(),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Secure location share response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return LocationShareResponse.fromJson(data);
      }

      final errorData = json.decode(response.body);
      return LocationShareResponse(
        success: false,
        message: errorData['message'] ?? 'Failed to create location share',
        error: errorData,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error creating secure location share: $e');
      }
      return LocationShareResponse(
        success: false,
        message: 'Network error occurred',
        error: {'code': 'NETWORK_ERROR', 'message': e.toString()},
      );
    }
  }

  /// Get active location shares with security details
  Future<List<LocationShare>> getActiveLocationShares({
    String? type, // 'shared', 'received', 'all'
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      String endpoint = '/api/roam/location/shares/secure';
      if (type != null) {
        endpoint += '?type=$type';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get active location shares response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final shares = data['data'] ?? data['shares'] ?? [];
        return shares.map<LocationShare>((share) => LocationShare.fromJson(share)).toList();
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error getting active location shares: $e');
      }
      return [];
    }
  }

  /// Update location share with time-limited controls
  Future<bool> updateLocationShareControls(
    String shareId, {
    Duration? extendDuration,
    LocationShareSettings? newSettings,
    LocationShareSafety? newSafety,
    String? reason,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = <String, dynamic>{};
      
      if (extendDuration != null) {
        // Validate extension duration (max 4 hours additional)
        if (extendDuration.inHours > 4) {
          if (kDebugMode) {
            print('Extension duration too long: ${extendDuration.inHours} hours');
          }
          return false;
        }
        requestBody['extendDuration'] = extendDuration.inSeconds;
      }
      
      if (newSettings != null) {
        requestBody['settings'] = newSettings.toJson();
      }
      
      if (newSafety != null) {
        requestBody['safety'] = newSafety.toJson();
      }

      if (reason != null) {
        requestBody['reason'] = reason;
      }

      if (requestBody.isEmpty) return false;

      requestBody['updatedAt'] = DateTime.now().toIso8601String();

      if (kDebugMode) {
        print('Update location share controls request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/controls',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Update location share controls response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating location share controls: $e');
      }
      return false;
    }
  }

  /// Pause location sharing temporarily
  Future<bool> pauseLocationShare(String shareId, {String? reason}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': 'paused',
        'pausedAt': DateTime.now().toIso8601String(),
        if (reason != null) 'pauseReason': reason,
      };

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/status',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Pause location share response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error pausing location share: $e');
      }
      return false;
    }
  }

  /// Resume paused location sharing
  Future<bool> resumeLocationShare(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': 'active',
        'resumedAt': DateTime.now().toIso8601String(),
      };

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/status',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Resume location share response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error resuming location share: $e');
      }
      return false;
    }
  }

  /// Revoke location sharing immediately
  Future<bool> revokeLocationShare(String shareId, {String? reason}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': 'revoked',
        'revokedAt': DateTime.now().toIso8601String(),
        if (reason != null) 'revokeReason': reason,
      };

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/status',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Revoke location share response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error revoking location share: $e');
      }
      return false;
    }
  }

  // Safety Features

  /// Activate safety features for location sharing
  Future<bool> activateSafetyFeatures(
    String shareId,
    List<String> features,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'safetyFeatures': features,
        'activatedAt': DateTime.now().toIso8601String(),
      };

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/safety/activate',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Activate safety features response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error activating safety features: $e');
      }
      return false;
    }
  }

  /// Trigger emergency protocol
  Future<bool> triggerEmergencyProtocol(
    String shareId, {
    String emergencyType = 'general',
    String? message,
    LocationData? lastKnownLocation,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'emergencyType': emergencyType,
        'message': message,
        'lastKnownLocation': lastKnownLocation?.toJson(),
        'triggeredAt': DateTime.now().toIso8601String(),
        'priority': 'high',
      };

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/emergency',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Trigger emergency protocol response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error triggering emergency protocol: $e');
      }
      return false;
    }
  }

  /// Get safety status for location share
  Future<Map<String, dynamic>?> getSafetyStatus(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/location/share/$shareId/safety/status',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get safety status response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting safety status: $e');
      }
      return null;
    }
  }

  /// Send safety check-in
  Future<bool> sendSafetyCheckIn(
    String shareId, {
    String status = 'safe',
    String? message,
    LocationData? currentLocation,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': status,
        'message': message,
        'currentLocation': currentLocation?.toJson(),
        'checkInTime': DateTime.now().toIso8601String(),
      };

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/safety/checkin',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Send safety check-in response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error sending safety check-in: $e');
      }
      return false;
    }
  }

  // Helper Methods

  /// Validate location share request
  LocationShareValidation _validateLocationShareRequest(LocationShareRequest request) {
    final errors = <String>[];

    // Check recipient ID
    if (request.recipientId.isEmpty) {
      errors.add('Recipient ID is required');
    }

    // Check duration limits
    if (request.duration.inMinutes < 15) {
      errors.add('Minimum sharing duration is 15 minutes');
    }
    if (request.duration.inHours > 24) {
      errors.add('Maximum sharing duration is 24 hours');
    }

    // Validate permission and safety level combination
    if (request.permission == LocationSharePermission.realtime && 
        request.safetyLevel == LocationShareSafetyLevel.low) {
      errors.add('Real-time tracking requires at least medium safety level');
    }

    // Check settings validation
    if (request.settings != null) {
      if (request.settings!.updateInterval < 30) {
        errors.add('Minimum update interval is 30 seconds');
      }
      if (request.settings!.updateInterval > 600) {
        errors.add('Maximum update interval is 10 minutes');
      }
    }

    return LocationShareValidation(
      isValid: errors.isEmpty,
      message: errors.isEmpty ? 'Valid request' : 'Validation failed',
      errors: errors,
    );
  }

  /// Get recommended settings based on duration and permission
  LocationShareSettings getRecommendedSettings(Duration duration, LocationSharePermission permission) {
    int updateInterval;
    List<String> allowedActions;
    bool allowExtension;

    switch (permission) {
      case LocationSharePermission.realtime:
        updateInterval = 30; // 30 seconds for real-time
        allowedActions = ['view', 'track', 'navigate'];
        allowExtension = duration.inHours < 4;
        break;
      case LocationSharePermission.precise:
        updateInterval = 120; // 2 minutes for precise
        allowedActions = ['view', 'track'];
        allowExtension = duration.inHours < 8;
        break;
      case LocationSharePermission.approximate:
        updateInterval = 300; // 5 minutes for approximate
        allowedActions = ['view'];
        allowExtension = duration.inHours < 12;
        break;
    }

    return LocationShareSettings(
      allowExtension: allowExtension,
      allowPause: true,
      showAccuracy: permission != LocationSharePermission.approximate,
      enableNotifications: true,
      updateInterval: updateInterval,
      accuracyThreshold: permission == LocationSharePermission.realtime ? 10.0 : 50.0,
      autoRevoke: true,
      allowedActions: allowedActions,
    );
  }

  /// Get recommended safety configuration
  LocationShareSafety getRecommendedSafety(LocationSharePermission permission, LocationShareSafetyLevel level) {
    switch (level) {
      case LocationShareSafetyLevel.high:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: true,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: permission == LocationSharePermission.realtime ? 15 : 30,
          safetyRules: _getHighSafetyRules(permission),
        );
      case LocationShareSafetyLevel.medium:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: permission == LocationSharePermission.realtime,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: permission == LocationSharePermission.realtime ? 30 : 60,
          safetyRules: _getMediumSafetyRules(permission),
        );
      case LocationShareSafetyLevel.low:
        return LocationShareSafety(
          enableSafetyChecks: false,
          requireSafeLocation: false,
          enableEmergencyContacts: false,
          enablePanicButton: false,
          enableAutoAlert: false,
          safetyRules: _getLowSafetyRules(),
        );
    }
  }

  /// Get high-level safety rules
  List<SafetyRule> _getHighSafetyRules(LocationSharePermission permission) {
    return [
      SafetyRule(
        id: 'timeout_alert',
        name: 'Timeout Alert',
        description: 'Alert if no location update within timeout period',
        type: 'time',
        conditions: {'timeout_minutes': permission == LocationSharePermission.realtime ? 15 : 30},
        action: 'alert',
        priority: 5,
      ),
      SafetyRule(
        id: 'unsafe_location',
        name: 'Unsafe Location',
        description: 'Alert if location is in unsafe area',
        type: 'location',
        conditions: {'check_safety_database': true},
        action: 'alert',
        priority: 4,
      ),
      SafetyRule(
        id: 'extended_inactivity',
        name: 'Extended Inactivity',
        description: 'Auto-revoke after extended inactivity',
        type: 'behavior',
        conditions: {'inactivity_hours': 2},
        action: 'revoke',
        priority: 3,
      ),
    ];
  }

  /// Get medium-level safety rules
  List<SafetyRule> _getMediumSafetyRules(LocationSharePermission permission) {
    return [
      SafetyRule(
        id: 'timeout_alert',
        name: 'Timeout Alert',
        description: 'Alert if no location update within timeout period',
        type: 'time',
        conditions: {'timeout_minutes': permission == LocationSharePermission.realtime ? 30 : 60},
        action: 'alert',
        priority: 3,
      ),
      SafetyRule(
        id: 'extended_inactivity',
        name: 'Extended Inactivity',
        description: 'Auto-revoke after extended inactivity',
        type: 'behavior',
        conditions: {'inactivity_hours': 4},
        action: 'revoke',
        priority: 2,
      ),
    ];
  }

  /// Get low-level safety rules
  List<SafetyRule> _getLowSafetyRules() {
    return [
      SafetyRule(
        id: 'auto_expire',
        name: 'Auto Expire',
        description: 'Automatically expire at end time',
        type: 'time',
        conditions: {'auto_expire': true},
        action: 'revoke',
        priority: 1,
      ),
    ];
  }

  /// Get available safety features
  List<Map<String, dynamic>> getAvailableSafetyFeatures() {
    return [
      {
        'id': 'panic_button',
        'name': 'Panic Button',
        'description': 'Emergency button to immediately alert contacts',
        'icon': '🚨',
        'category': 'emergency',
      },
      {
        'id': 'auto_checkin',
        'name': 'Auto Check-in',
        'description': 'Automatic safety check-ins at regular intervals',
        'icon': '✅',
        'category': 'monitoring',
      },
      {
        'id': 'safe_location_only',
        'name': 'Safe Locations Only',
        'description': 'Only share location when in verified safe areas',
        'icon': '🏢',
        'category': 'location',
      },
      {
        'id': 'emergency_contacts',
        'name': 'Emergency Contacts',
        'description': 'Notify emergency contacts of location sharing',
        'icon': '👥',
        'category': 'contacts',
      },
      {
        'id': 'time_limits',
        'name': 'Strict Time Limits',
        'description': 'Automatically revoke sharing at specified time',
        'icon': '⏰',
        'category': 'time',
      },
    ];
  }

  /// Get duration presets for location sharing
  List<Map<String, dynamic>> getDurationPresets() {
    return [
      {
        'duration': Duration(minutes: 15),
        'name': '15 minutes',
        'description': 'Quick meetup',
        'icon': '⚡',
        'recommended_for': ['coffee', 'quick_chat'],
      },
      {
        'duration': Duration(minutes: 30),
        'name': '30 minutes',
        'description': 'Short activity',
        'icon': '☕',
        'recommended_for': ['coffee', 'lunch'],
      },
      {
        'duration': Duration(hours: 1),
        'name': '1 hour',
        'description': 'Standard meetup',
        'icon': '🍽️',
        'recommended_for': ['lunch', 'drinks'],
      },
      {
        'duration': Duration(hours: 2),
        'name': '2 hours',
        'description': 'Extended activity',
        'icon': '🎬',
        'recommended_for': ['movie', 'dinner'],
      },
      {
        'duration': Duration(hours: 4),
        'name': '4 hours',
        'description': 'Half day',
        'icon': '🌅',
        'recommended_for': ['hiking', 'shopping'],
      },
      {
        'duration': Duration(hours: 8),
        'name': '8 hours',
        'description': 'Full day',
        'icon': '🌞',
        'recommended_for': ['day_trip', 'event'],
      },
    ];
  }
}

/// Location share validation result
class LocationShareValidation {
  final bool isValid;
  final String message;
  final List<String> errors;

  LocationShareValidation({
    required this.isValid,
    required this.message,
    required this.errors,
  });
}