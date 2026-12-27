import 'dart:math' as math;
import 'package:matchgpt/shared/models/user_model.dart';

/// Enum for location sharing status
enum LocationShareStatus {
  pending,
  active,
  paused,
  expired,
  revoked,
  completed,
}

/// Enum for location sharing permission levels
enum LocationSharePermission {
  approximate, // General area only
  precise,     // Exact coordinates
  realtime,    // Live tracking
}

/// Enum for location sharing safety levels
enum LocationShareSafetyLevel {
  low,    // Basic safety features
  medium, // Standard safety features
  high,   // Enhanced safety features
}

/// Main location sharing model
class LocationShare {
  final String id;
  final String sharerId;
  final UserModel? sharer;
  final String recipientId;
  final UserModel? recipient;
  final String? activityId;
  final LocationSharePermission permission;
  final LocationShareStatus status;
  final DateTime startTime;
  final DateTime endTime;
  final Duration duration;
  final LocationShareSafetyLevel safetyLevel;
  final LocationShareSettings settings;
  final LocationShareSafety safety;
  final LocationData? currentLocation;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? revokeReason;
  final Map<String, dynamic>? metadata;

  LocationShare({
    required this.id,
    required this.sharerId,
    this.sharer,
    required this.recipientId,
    this.recipient,
    this.activityId,
    required this.permission,
    this.status = LocationShareStatus.pending,
    required this.startTime,
    required this.endTime,
    required this.duration,
    this.safetyLevel = LocationShareSafetyLevel.medium,
    required this.settings,
    required this.safety,
    this.currentLocation,
    required this.createdAt,
    required this.updatedAt,
    this.revokeReason,
    this.metadata,
  });

  factory LocationShare.fromJson(Map<String, dynamic> json) {
    return LocationShare(
      id: json['id'] ?? json['_id'] ?? '',
      sharerId: json['sharerId'] ?? json['sharer_id'] ?? '',
      sharer: json['sharer'] != null ? UserModel.fromJson(json['sharer']) : null,
      recipientId: json['recipientId'] ?? json['recipient_id'] ?? '',
      recipient: json['recipient'] != null ? UserModel.fromJson(json['recipient']) : null,
      activityId: json['activityId'] ?? json['activity_id'],
      permission: _parseLocationSharePermission(json['permission']),
      status: _parseLocationShareStatus(json['status']),
      startTime: DateTime.parse(json['startTime'] ?? json['start_time'] ?? DateTime.now().toIso8601String()),
      endTime: DateTime.parse(json['endTime'] ?? json['end_time'] ?? DateTime.now().add(Duration(hours: 1)).toIso8601String()),
      duration: Duration(seconds: json['duration'] ?? 3600),
      safetyLevel: _parseLocationShareSafetyLevel(json['safetyLevel'] ?? json['safety_level']),
      settings: LocationShareSettings.fromJson(json['settings'] ?? {}),
      safety: LocationShareSafety.fromJson(json['safety'] ?? {}),
      currentLocation: json['currentLocation'] != null || json['current_location'] != null
          ? LocationData.fromJson(json['currentLocation'] ?? json['current_location'])
          : null,
      createdAt: DateTime.parse(json['createdAt'] ?? json['created_at'] ?? DateTime.now().toIso8601String()),
      updatedAt: DateTime.parse(json['updatedAt'] ?? json['updated_at'] ?? DateTime.now().toIso8601String()),
      revokeReason: json['revokeReason'] ?? json['revoke_reason'],
      metadata: json['metadata'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'sharerId': sharerId,
      'sharer': sharer?.toJson(),
      'recipientId': recipientId,
      'recipient': recipient?.toJson(),
      'activityId': activityId,
      'permission': permission.name,
      'status': status.name,
      'startTime': startTime.toIso8601String(),
      'endTime': endTime.toIso8601String(),
      'duration': duration.inSeconds,
      'safetyLevel': safetyLevel.name,
      'settings': settings.toJson(),
      'safety': safety.toJson(),
      'currentLocation': currentLocation?.toJson(),
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'revokeReason': revokeReason,
      'metadata': metadata,
    };
  }

  static LocationSharePermission _parseLocationSharePermission(String? permission) {
    switch (permission?.toLowerCase()) {
      case 'precise':
        return LocationSharePermission.precise;
      case 'realtime':
        return LocationSharePermission.realtime;
      default:
        return LocationSharePermission.approximate;
    }
  }

  static LocationShareStatus _parseLocationShareStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'active':
        return LocationShareStatus.active;
      case 'paused':
        return LocationShareStatus.paused;
      case 'expired':
        return LocationShareStatus.expired;
      case 'revoked':
        return LocationShareStatus.revoked;
      case 'completed':
        return LocationShareStatus.completed;
      default:
        return LocationShareStatus.pending;
    }
  }

  static LocationShareSafetyLevel _parseLocationShareSafetyLevel(String? level) {
    switch (level?.toLowerCase()) {
      case 'high':
        return LocationShareSafetyLevel.high;
      case 'low':
        return LocationShareSafetyLevel.low;
      default:
        return LocationShareSafetyLevel.medium;
    }
  }

  // Helper getters
  bool get isActive => status == LocationShareStatus.active;
  bool get isPaused => status == LocationShareStatus.paused;
  bool get isExpired => status == LocationShareStatus.expired || DateTime.now().isAfter(endTime);
  bool get isRevoked => status == LocationShareStatus.revoked;
  bool get canExtend => isActive && !isExpired;
  bool get canPause => isActive && !isExpired;
  bool get canResume => isPaused && !isExpired;
  Duration get remainingTime => isExpired ? Duration.zero : endTime.difference(DateTime.now());
}

/// Location sharing settings model
class LocationShareSettings {
  final bool allowExtension;
  final bool allowPause;
  final bool showAccuracy;
  final bool enableNotifications;
  final int updateInterval; // seconds
  final double? accuracyThreshold; // meters
  final bool autoRevoke;
  final List<String> allowedActions;
  final Map<String, dynamic>? customSettings;

  LocationShareSettings({
    this.allowExtension = true,
    this.allowPause = true,
    this.showAccuracy = true,
    this.enableNotifications = true,
    this.updateInterval = 30,
    this.accuracyThreshold,
    this.autoRevoke = true,
    this.allowedActions = const ['view', 'track'],
    this.customSettings,
  });

  factory LocationShareSettings.fromJson(Map<String, dynamic> json) {
    return LocationShareSettings(
      allowExtension: json['allowExtension'] ?? json['allow_extension'] ?? true,
      allowPause: json['allowPause'] ?? json['allow_pause'] ?? true,
      showAccuracy: json['showAccuracy'] ?? json['show_accuracy'] ?? true,
      enableNotifications: json['enableNotifications'] ?? json['enable_notifications'] ?? true,
      updateInterval: json['updateInterval'] ?? json['update_interval'] ?? 30,
      accuracyThreshold: json['accuracyThreshold']?.toDouble() ?? json['accuracy_threshold']?.toDouble(),
      autoRevoke: json['autoRevoke'] ?? json['auto_revoke'] ?? true,
      allowedActions: json['allowedActions'] != null
          ? List<String>.from(json['allowedActions'])
          : (json['allowed_actions'] != null
              ? List<String>.from(json['allowed_actions'])
              : ['view', 'track']),
      customSettings: json['customSettings'] ?? json['custom_settings'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'allowExtension': allowExtension,
      'allowPause': allowPause,
      'showAccuracy': showAccuracy,
      'enableNotifications': enableNotifications,
      'updateInterval': updateInterval,
      'accuracyThreshold': accuracyThreshold,
      'autoRevoke': autoRevoke,
      'allowedActions': allowedActions,
      'customSettings': customSettings,
    };
  }
}

/// Location sharing safety configuration model
class LocationShareSafety {
  final bool enableSafetyChecks;
  final bool requireSafeLocation;
  final bool enableEmergencyContacts;
  final List<String> emergencyContactIds;
  final bool enablePanicButton;
  final bool enableAutoAlert;
  final int autoAlertTimeout; // minutes
  final List<SafetyRule> safetyRules;
  final Map<String, dynamic>? emergencyProcedures;

  LocationShareSafety({
    this.enableSafetyChecks = true,
    this.requireSafeLocation = true,
    this.enableEmergencyContacts = true,
    this.emergencyContactIds = const [],
    this.enablePanicButton = true,
    this.enableAutoAlert = true,
    this.autoAlertTimeout = 60,
    this.safetyRules = const [],
    this.emergencyProcedures,
  });

  factory LocationShareSafety.fromJson(Map<String, dynamic> json) {
    return LocationShareSafety(
      enableSafetyChecks: json['enableSafetyChecks'] ?? json['enable_safety_checks'] ?? true,
      requireSafeLocation: json['requireSafeLocation'] ?? json['require_safe_location'] ?? true,
      enableEmergencyContacts: json['enableEmergencyContacts'] ?? json['enable_emergency_contacts'] ?? true,
      emergencyContactIds: json['emergencyContactIds'] != null
          ? List<String>.from(json['emergencyContactIds'])
          : (json['emergency_contact_ids'] != null
              ? List<String>.from(json['emergency_contact_ids'])
              : []),
      enablePanicButton: json['enablePanicButton'] ?? json['enable_panic_button'] ?? true,
      enableAutoAlert: json['enableAutoAlert'] ?? json['enable_auto_alert'] ?? true,
      autoAlertTimeout: json['autoAlertTimeout'] ?? json['auto_alert_timeout'] ?? 60,
      safetyRules: (json['safetyRules'] ?? json['safety_rules'] as List<dynamic>?)
          ?.map((r) => SafetyRule.fromJson(r))
          .toList() ?? [],
      emergencyProcedures: json['emergencyProcedures'] ?? json['emergency_procedures'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'enableSafetyChecks': enableSafetyChecks,
      'requireSafeLocation': requireSafeLocation,
      'enableEmergencyContacts': enableEmergencyContacts,
      'emergencyContactIds': emergencyContactIds,
      'enablePanicButton': enablePanicButton,
      'enableAutoAlert': enableAutoAlert,
      'autoAlertTimeout': autoAlertTimeout,
      'safetyRules': safetyRules.map((r) => r.toJson()).toList(),
      'emergencyProcedures': emergencyProcedures,
    };
  }
}

/// Safety rule model for location sharing
class SafetyRule {
  final String id;
  final String name;
  final String description;
  final String type; // 'time', 'location', 'distance', 'behavior'
  final Map<String, dynamic> conditions;
  final String action; // 'alert', 'revoke', 'notify'
  final bool isActive;
  final int priority; // 1-5, 5 being highest

  SafetyRule({
    required this.id,
    required this.name,
    required this.description,
    required this.type,
    required this.conditions,
    required this.action,
    this.isActive = true,
    this.priority = 1,
  });

  factory SafetyRule.fromJson(Map<String, dynamic> json) {
    return SafetyRule(
      id: json['id'] ?? json['_id'] ?? '',
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      type: json['type'] ?? '',
      conditions: json['conditions'] ?? {},
      action: json['action'] ?? '',
      isActive: json['isActive'] ?? json['is_active'] ?? true,
      priority: json['priority'] ?? 1,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'type': type,
      'conditions': conditions,
      'action': action,
      'isActive': isActive,
      'priority': priority,
    };
  }
}

/// Location data model for sharing
class LocationData {
  final double latitude;
  final double longitude;
  final double? accuracy;
  final double? altitude;
  final double? speed;
  final double? heading;
  final DateTime timestamp;
  final String? address;
  final bool isApproximate;
  final Map<String, dynamic>? additionalInfo;

  LocationData({
    required this.latitude,
    required this.longitude,
    this.accuracy,
    this.altitude,
    this.speed,
    this.heading,
    required this.timestamp,
    this.address,
    this.isApproximate = false,
    this.additionalInfo,
  });

  factory LocationData.fromJson(Map<String, dynamic> json) {
    return LocationData(
      latitude: (json['latitude'] ?? json['lat'] ?? 0.0).toDouble(),
      longitude: (json['longitude'] ?? json['lng'] ?? json['lon'] ?? 0.0).toDouble(),
      accuracy: json['accuracy']?.toDouble(),
      altitude: json['altitude']?.toDouble(),
      speed: json['speed']?.toDouble(),
      heading: json['heading']?.toDouble(),
      timestamp: DateTime.parse(json['timestamp'] ?? DateTime.now().toIso8601String()),
      address: json['address'],
      isApproximate: json['isApproximate'] ?? json['is_approximate'] ?? false,
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'latitude': latitude,
      'longitude': longitude,
      'accuracy': accuracy,
      'altitude': altitude,
      'speed': speed,
      'heading': heading,
      'timestamp': timestamp.toIso8601String(),
      'address': address,
      'isApproximate': isApproximate,
      'additionalInfo': additionalInfo,
    };
  }

  // Helper methods
  double distanceTo(LocationData other) {
    // Simple distance calculation (Haversine formula would be more accurate)
    const double earthRadius = 6371000; // meters
    final double lat1Rad = latitude * (math.pi / 180);
    final double lat2Rad = other.latitude * (math.pi / 180);
    final double deltaLatRad = (other.latitude - latitude) * (math.pi / 180);
    final double deltaLngRad = (other.longitude - longitude) * (math.pi / 180);

    final double a = math.sin(deltaLatRad / 2) * math.sin(deltaLatRad / 2) +
        math.cos(lat1Rad) * math.cos(lat2Rad) *
        math.sin(deltaLngRad / 2) * math.sin(deltaLngRad / 2);
    final double c = 2 * math.asin(math.sqrt(a));

    return earthRadius * c;
  }

  bool get isRecent => DateTime.now().difference(timestamp).inMinutes < 5;
  bool get isAccurate => accuracy != null && accuracy! < 50; // within 50 meters
}

/// Location sharing request model
class LocationShareRequest {
  final String recipientId;
  final String? activityId;
  final LocationSharePermission permission;
  final Duration duration;
  final LocationShareSafetyLevel safetyLevel;
  final LocationShareSettings? settings;
  final LocationShareSafety? safety;
  final String? message;
  final Map<String, dynamic>? metadata;

  LocationShareRequest({
    required this.recipientId,
    this.activityId,
    required this.permission,
    required this.duration,
    this.safetyLevel = LocationShareSafetyLevel.medium,
    this.settings,
    this.safety,
    this.message,
    this.metadata,
  });

  Map<String, dynamic> toJson() {
    return {
      'recipientId': recipientId,
      'activityId': activityId,
      'permission': permission.name,
      'duration': duration.inSeconds,
      'safetyLevel': safetyLevel.name,
      'settings': settings?.toJson(),
      'safety': safety?.toJson(),
      'message': message,
      'metadata': metadata,
    };
  }
}

/// Location sharing response model
class LocationShareResponse {
  final bool success;
  final String? message;
  final LocationShare? locationShare;
  final Map<String, dynamic>? error;

  LocationShareResponse({
    required this.success,
    this.message,
    this.locationShare,
    this.error,
  });

  factory LocationShareResponse.fromJson(Map<String, dynamic> json) {
    return LocationShareResponse(
      success: json['success'] ?? false,
      message: json['message'],
      locationShare: json['locationShare'] != null || json['location_share'] != null
          ? LocationShare.fromJson(json['locationShare'] ?? json['location_share'])
          : null,
      error: json['error'],
    );
  }
}