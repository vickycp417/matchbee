/// Enum for location sharing status
enum LocationSharingStatus {
  inactive,
  active,
  expired,
  revoked,
  paused,
}

/// Enum for location sharing permission levels
enum LocationSharingPermission {
  none,
  approximate, // City/area level
  precise, // Exact coordinates
  realtime, // Live location updates
}

/// Enum for location sharing safety levels
enum LocationSharingSafetyLevel {
  low,
  medium,
  high,
  maximum,
}

/// Model for secure location sharing between users
class LocationShare {
  final String id;
  final String sharerId; // User sharing their location
  final String recipientId; // User receiving the location
  final String? activityId; // Optional activity context
  final LocationSharingPermission permission;
  final LocationSharingSafetyLevel safetyLevel;
  final LocationSharingStatus status;
  final DateTime startTime;
  final DateTime expiryTime;
  final Duration? maxDuration;
  final LocationShareSettings settings;
  final LocationShareSafety safety;
  final DateTime createdAt;
  final DateTime updatedAt;
  final String? revokeReason;
  final Map<String, dynamic>? metadata;

  LocationShare({
    required this.id,
    required this.sharerId,
    required this.recipientId,
    this.activityId,
    required this.permission,
    this.safetyLevel = LocationSharingSafetyLevel.medium,
    this.status = LocationSharingStatus.inactive,
    required this.startTime,
    required this.expiryTime,
    this.maxDuration,
    required this.settings,
    required this.safety,
    required this.createdAt,
    required this.updatedAt,
    this.revokeReason,
    this.metadata,
  });

  factory LocationShare.fromJson(Map<String, dynamic> json) {
    return LocationShare(
      id: json['id'] ?? json['_id'] ?? '',
      sharerId: json['sharerId'] ?? json['sharer_id'] ?? '',
      recipientId: json['recipientId'] ?? json['recipient_id'] ?? '',
      activityId: json['activityId'] ?? json['activity_id'],
      permission: _parseLocationSharingPermission(json['permission']),
      safetyLevel: _parseLocationSharingSafetyLevel(json['safetyLevel'] ?? json['safety_level']),
      status: _parseLocationSharingStatus(json['status']),
      startTime: DateTime.parse(json['startTime'] ?? json['start_time'] ?? DateTime.now().toIso8601String()),
      expiryTime: DateTime.parse(json['expiryTime'] ?? json['expiry_time'] ?? DateTime.now().add(Duration(hours: 1)).toIso8601String()),
      maxDuration: json['maxDuration'] != null || json['max_duration'] != null
          ? Duration(seconds: json['maxDuration'] ?? json['max_duration'])
          : null,
      settings: LocationShareSettings.fromJson(json['settings'] ?? {}),
      safety: LocationShareSafety.fromJson(json['safety'] ?? {}),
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
      'recipientId': recipientId,
      'activityId': activityId,
      'permission': permission.name,
      'safetyLevel': safetyLevel.name,
      'status': status.name,
      'startTime': startTime.toIso8601String(),
      'expiryTime': expiryTime.toIso8601String(),
      'maxDuration': maxDuration?.inSeconds,
      'settings': settings.toJson(),
      'safety': safety.toJson(),
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'revokeReason': revokeReason,
      'metadata': metadata,
    };
  }

  static LocationSharingPermission _parseLocationSharingPermission(String? permission) {
    switch (permission?.toLowerCase()) {
      case 'approximate':
        return LocationSharingPermission.approximate;
      case 'precise':
        return LocationSharingPermission.precise;
      case 'realtime':
        return LocationSharingPermission.realtime;
      default:
        return LocationSharingPermission.none;
    }
  }

  static LocationSharingSafetyLevel _parseLocationSharingSafetyLevel(String? level) {
    switch (level?.toLowerCase()) {
      case 'low':
        return LocationSharingSafetyLevel.low;
      case 'high':
        return LocationSharingSafetyLevel.high;
      case 'maximum':
        return LocationSharingSafetyLevel.maximum;
      default:
        return LocationSharingSafetyLevel.medium;
    }
  }

  static LocationSharingStatus _parseLocationSharingStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'active':
        return LocationSharingStatus.active;
      case 'expired':
        return LocationSharingStatus.expired;
      case 'revoked':
        return LocationSharingStatus.revoked;
      case 'paused':
        return LocationSharingStatus.paused;
      default:
        return LocationSharingStatus.inactive;
    }
  }

  // Helper getters
  bool get isActive => status == LocationSharingStatus.active && DateTime.now().isBefore(expiryTime);
  bool get isExpired => status == LocationSharingStatus.expired || DateTime.now().isAfter(expiryTime);
  bool get canRevoke => status == LocationSharingStatus.active || status == LocationSharingStatus.paused;
  Duration get remainingTime => isActive ? expiryTime.difference(DateTime.now()) : Duration.zero;
  bool get isRealtime => permission == LocationSharingPermission.realtime;

  LocationShare copyWith({
    String? id,
    String? sharerId,
    String? recipientId,
    String? activityId,
    LocationSharingPermission? permission,
    LocationSharingSafetyLevel? safetyLevel,
    LocationSharingStatus? status,
    DateTime? startTime,
    DateTime? expiryTime,
    Duration? maxDuration,
    LocationShareSettings? settings,
    LocationShareSafety? safety,
    DateTime? createdAt,
    DateTime? updatedAt,
    String? revokeReason,
    Map<String, dynamic>? metadata,
  }) {
    return LocationShare(
      id: id ?? this.id,
      sharerId: sharerId ?? this.sharerId,
      recipientId: recipientId ?? this.recipientId,
      activityId: activityId ?? this.activityId,
      permission: permission ?? this.permission,
      safetyLevel: safetyLevel ?? this.safetyLevel,
      status: status ?? this.status,
      startTime: startTime ?? this.startTime,
      expiryTime: expiryTime ?? this.expiryTime,
      maxDuration: maxDuration ?? this.maxDuration,
      settings: settings ?? this.settings,
      safety: safety ?? this.safety,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      revokeReason: revokeReason ?? this.revokeReason,
      metadata: metadata ?? this.metadata,
    );
  }
}

/// Settings for location sharing
class LocationShareSettings {
  final bool autoExpire;
  final bool notifyOnAccess;
  final bool allowScreenshots;
  final bool showExactLocation;
  final int updateIntervalSeconds;
  final double accuracyRadiusMeters;
  final List<String> allowedTimeRanges; // e.g., ["09:00-18:00"]
  final bool requireConfirmation;
  final Map<String, dynamic>? customSettings;

  LocationShareSettings({
    this.autoExpire = true,
    this.notifyOnAccess = true,
    this.allowScreenshots = false,
    this.showExactLocation = false,
    this.updateIntervalSeconds = 300, // 5 minutes default
    this.accuracyRadiusMeters = 100.0,
    this.allowedTimeRanges = const [],
    this.requireConfirmation = true,
    this.customSettings,
  });

  factory LocationShareSettings.fromJson(Map<String, dynamic> json) {
    return LocationShareSettings(
      autoExpire: json['autoExpire'] ?? json['auto_expire'] ?? true,
      notifyOnAccess: json['notifyOnAccess'] ?? json['notify_on_access'] ?? true,
      allowScreenshots: json['allowScreenshots'] ?? json['allow_screenshots'] ?? false,
      showExactLocation: json['showExactLocation'] ?? json['show_exact_location'] ?? false,
      updateIntervalSeconds: json['updateIntervalSeconds'] ?? json['update_interval_seconds'] ?? 300,
      accuracyRadiusMeters: (json['accuracyRadiusMeters'] ?? json['accuracy_radius_meters'] ?? 100.0).toDouble(),
      allowedTimeRanges: json['allowedTimeRanges'] != null || json['allowed_time_ranges'] != null
          ? List<String>.from(json['allowedTimeRanges'] ?? json['allowed_time_ranges'])
          : [],
      requireConfirmation: json['requireConfirmation'] ?? json['require_confirmation'] ?? true,
      customSettings: json['customSettings'] ?? json['custom_settings'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'autoExpire': autoExpire,
      'notifyOnAccess': notifyOnAccess,
      'allowScreenshots': allowScreenshots,
      'showExactLocation': showExactLocation,
      'updateIntervalSeconds': updateIntervalSeconds,
      'accuracyRadiusMeters': accuracyRadiusMeters,
      'allowedTimeRanges': allowedTimeRanges,
      'requireConfirmation': requireConfirmation,
      'customSettings': customSettings,
    };
  }
}

/// Safety features for location sharing
class LocationShareSafety {
  final bool emergencyContactNotification;
  final List<String> emergencyContactIds;
  final bool automaticRevocation;
  final List<LocationSafeTrigger> safeTriggers;
  final LocationSafetyProtocol? protocol;
  final bool panicButtonEnabled;
  final String? checkInFrequency; // e.g., "hourly", "every_30_minutes"
  final DateTime? lastCheckIn;
  final Map<String, dynamic>? safetyMetadata;

  LocationShareSafety({
    this.emergencyContactNotification = false,
    this.emergencyContactIds = const [],
    this.automaticRevocation = true,
    this.safeTriggers = const [],
    this.protocol,
    this.panicButtonEnabled = true,
    this.checkInFrequency,
    this.lastCheckIn,
    this.safetyMetadata,
  });

  factory LocationShareSafety.fromJson(Map<String, dynamic> json) {
    return LocationShareSafety(
      emergencyContactNotification: json['emergencyContactNotification'] ?? json['emergency_contact_notification'] ?? false,
      emergencyContactIds: json['emergencyContactIds'] != null || json['emergency_contact_ids'] != null
          ? List<String>.from(json['emergencyContactIds'] ?? json['emergency_contact_ids'])
          : [],
      automaticRevocation: json['automaticRevocation'] ?? json['automatic_revocation'] ?? true,
      safeTriggers: (json['safeTriggers'] ?? json['safe_triggers'] as List<dynamic>?)
          ?.map((t) => LocationSafeTrigger.fromJson(t))
          .toList() ?? [],
      protocol: json['protocol'] != null ? LocationSafetyProtocol.fromJson(json['protocol']) : null,
      panicButtonEnabled: json['panicButtonEnabled'] ?? json['panic_button_enabled'] ?? true,
      checkInFrequency: json['checkInFrequency'] ?? json['check_in_frequency'],
      lastCheckIn: json['lastCheckIn'] != null || json['last_check_in'] != null
          ? DateTime.parse(json['lastCheckIn'] ?? json['last_check_in'])
          : null,
      safetyMetadata: json['safetyMetadata'] ?? json['safety_metadata'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'emergencyContactNotification': emergencyContactNotification,
      'emergencyContactIds': emergencyContactIds,
      'automaticRevocation': automaticRevocation,
      'safeTriggers': safeTriggers.map((t) => t.toJson()).toList(),
      'protocol': protocol?.toJson(),
      'panicButtonEnabled': panicButtonEnabled,
      'checkInFrequency': checkInFrequency,
      'lastCheckIn': lastCheckIn?.toIso8601String(),
      'safetyMetadata': safetyMetadata,
    };
  }
}

/// Safety trigger for automatic location sharing management
class LocationSafeTrigger {
  final String id;
  final String type; // 'time_limit', 'location_boundary', 'inactivity', 'panic'
  final String condition;
  final String action; // 'revoke', 'notify', 'extend', 'alert'
  final bool isActive;
  final Map<String, dynamic>? parameters;

  LocationSafeTrigger({
    required this.id,
    required this.type,
    required this.condition,
    required this.action,
    this.isActive = true,
    this.parameters,
  });

  factory LocationSafeTrigger.fromJson(Map<String, dynamic> json) {
    return LocationSafeTrigger(
      id: json['id'] ?? json['_id'] ?? '',
      type: json['type'] ?? '',
      condition: json['condition'] ?? '',
      action: json['action'] ?? '',
      isActive: json['isActive'] ?? json['is_active'] ?? true,
      parameters: json['parameters'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'condition': condition,
      'action': action,
      'isActive': isActive,
      'parameters': parameters,
    };
  }
}

/// Safety protocol for location sharing
class LocationSafetyProtocol {
  final String id;
  final String name;
  final String description;
  final List<LocationSafetyStep> steps;
  final Map<String, String> emergencyProcedures;
  final List<String> emergencyContactIds;
  final bool isActive;

  LocationSafetyProtocol({
    required this.id,
    required this.name,
    required this.description,
    this.steps = const [],
    this.emergencyProcedures = const {},
    this.emergencyContactIds = const [],
    this.isActive = true,
  });

  factory LocationSafetyProtocol.fromJson(Map<String, dynamic> json) {
    return LocationSafetyProtocol(
      id: json['id'] ?? json['_id'] ?? '',
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      steps: (json['steps'] as List<dynamic>?)
          ?.map((s) => LocationSafetyStep.fromJson(s))
          .toList() ?? [],
      emergencyProcedures: Map<String, String>.from(json['emergencyProcedures'] ?? json['emergency_procedures'] ?? {}),
      emergencyContactIds: json['emergencyContactIds'] != null || json['emergency_contact_ids'] != null
          ? List<String>.from(json['emergencyContactIds'] ?? json['emergency_contact_ids'])
          : [],
      isActive: json['isActive'] ?? json['is_active'] ?? true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'steps': steps.map((s) => s.toJson()).toList(),
      'emergencyProcedures': emergencyProcedures,
      'emergencyContactIds': emergencyContactIds,
      'isActive': isActive,
    };
  }
}

/// Safety step for location sharing protocols
class LocationSafetyStep {
  final String id;
  final int order;
  final String title;
  final String description;
  final bool isRequired;
  final String? triggerCondition;
  final Map<String, dynamic>? additionalInfo;

  LocationSafetyStep({
    required this.id,
    required this.order,
    required this.title,
    required this.description,
    this.isRequired = true,
    this.triggerCondition,
    this.additionalInfo,
  });

  factory LocationSafetyStep.fromJson(Map<String, dynamic> json) {
    return LocationSafetyStep(
      id: json['id'] ?? json['_id'] ?? '',
      order: json['order'] ?? 0,
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      isRequired: json['isRequired'] ?? json['is_required'] ?? true,
      triggerCondition: json['triggerCondition'] ?? json['trigger_condition'],
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'order': order,
      'title': title,
      'description': description,
      'isRequired': isRequired,
      'triggerCondition': triggerCondition,
      'additionalInfo': additionalInfo,
    };
  }
}

/// Current location data for sharing
class SharedLocationData {
  final String shareId;
  final double latitude;
  final double longitude;
  final double? accuracy;
  final double? altitude;
  final double? speed;
  final double? heading;
  final DateTime timestamp;
  final bool isApproximate;
  final Map<String, dynamic>? metadata;

  SharedLocationData({
    required this.shareId,
    required this.latitude,
    required this.longitude,
    this.accuracy,
    this.altitude,
    this.speed,
    this.heading,
    required this.timestamp,
    this.isApproximate = false,
    this.metadata,
  });

  factory SharedLocationData.fromJson(Map<String, dynamic> json) {
    return SharedLocationData(
      shareId: json['shareId'] ?? json['share_id'] ?? '',
      latitude: (json['latitude'] ?? json['lat'] ?? 0.0).toDouble(),
      longitude: (json['longitude'] ?? json['lng'] ?? json['lon'] ?? 0.0).toDouble(),
      accuracy: json['accuracy']?.toDouble(),
      altitude: json['altitude']?.toDouble(),
      speed: json['speed']?.toDouble(),
      heading: json['heading']?.toDouble(),
      timestamp: DateTime.parse(json['timestamp'] ?? DateTime.now().toIso8601String()),
      isApproximate: json['isApproximate'] ?? json['is_approximate'] ?? false,
      metadata: json['metadata'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'shareId': shareId,
      'latitude': latitude,
      'longitude': longitude,
      'accuracy': accuracy,
      'altitude': altitude,
      'speed': speed,
      'heading': heading,
      'timestamp': timestamp.toIso8601String(),
      'isApproximate': isApproximate,
      'metadata': metadata,
    };
  }
}

/// Response model for location sharing status
class LocationShareStatusResponse {
  final String shareId;
  final LocationSharingStatus status;
  final DateTime? expiryTime;
  final Duration? remainingTime;
  final LocationSharingPermission permission;
  final bool canRevoke;
  final bool canExtend;
  final SharedLocationData? currentLocation;
  final DateTime lastUpdated;

  LocationShareStatusResponse({
    required this.shareId,
    required this.status,
    this.expiryTime,
    this.remainingTime,
    required this.permission,
    this.canRevoke = false,
    this.canExtend = false,
    this.currentLocation,
    required this.lastUpdated,
  });

  factory LocationShareStatusResponse.fromJson(Map<String, dynamic> json) {
    return LocationShareStatusResponse(
      shareId: json['shareId'] ?? json['share_id'] ?? '',
      status: LocationShare._parseLocationSharingStatus(json['status']),
      expiryTime: json['expiryTime'] != null || json['expiry_time'] != null
          ? DateTime.parse(json['expiryTime'] ?? json['expiry_time'])
          : null,
      remainingTime: json['remainingTime'] != null || json['remaining_time'] != null
          ? Duration(seconds: json['remainingTime'] ?? json['remaining_time'])
          : null,
      permission: LocationShare._parseLocationSharingPermission(json['permission']),
      canRevoke: json['canRevoke'] ?? json['can_revoke'] ?? false,
      canExtend: json['canExtend'] ?? json['can_extend'] ?? false,
      currentLocation: json['currentLocation'] != null || json['current_location'] != null
          ? SharedLocationData.fromJson(json['currentLocation'] ?? json['current_location'])
          : null,
      lastUpdated: DateTime.parse(json['lastUpdated'] ?? json['last_updated'] ?? DateTime.now().toIso8601String()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'shareId': shareId,
      'status': status.name,
      'expiryTime': expiryTime?.toIso8601String(),
      'remainingTime': remainingTime?.inSeconds,
      'permission': permission.name,
      'canRevoke': canRevoke,
      'canExtend': canExtend,
      'currentLocation': currentLocation?.toJson(),
      'lastUpdated': lastUpdated.toIso8601String(),
    };
  }
}