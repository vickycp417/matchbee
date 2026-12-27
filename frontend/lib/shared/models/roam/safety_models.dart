/// Enum for safety feature types
enum SafetyFeatureType {
  publicLocation,
  wellLit,
  securityCameras,
  crowdedArea,
  emergencyServices,
  publicTransport,
  parking,
  other,
}

/// Enum for safety alert levels
enum SafetyAlertLevel {
  low,
  medium,
  high,
  critical,
}

/// Enum for emergency contact types
enum EmergencyContactType {
  police,
  medical,
  fire,
  security,
  friend,
  family,
  other,
}

/// Safety information model for activities
class SafetyInfo {
  final String id;
  final SafetyAlertLevel alertLevel;
  final List<SafetyTip> tips;
  final List<EmergencyContact> emergencyContacts;
  final SafetyProtocol? protocol;
  final List<SafetyReport> reports;
  final DateTime lastUpdated;
  final bool isVerified;
  final Map<String, dynamic>? additionalInfo;

  SafetyInfo({
    required this.id,
    this.alertLevel = SafetyAlertLevel.low,
    this.tips = const [],
    this.emergencyContacts = const [],
    this.protocol,
    this.reports = const [],
    required this.lastUpdated,
    this.isVerified = false,
    this.additionalInfo,
  });

  factory SafetyInfo.fromJson(Map<String, dynamic> json) {
    return SafetyInfo(
      id: json['id'] ?? json['_id'] ?? '',
      alertLevel: _parseSafetyAlertLevel(json['alertLevel'] ?? json['alert_level']),
      tips: (json['tips'] as List<dynamic>?)
          ?.map((t) => SafetyTip.fromJson(t))
          .toList() ?? [],
      emergencyContacts: (json['emergencyContacts'] ?? json['emergency_contacts'] as List<dynamic>?)
          ?.map((c) => EmergencyContact.fromJson(c))
          .toList() ?? [],
      protocol: json['protocol'] != null ? SafetyProtocol.fromJson(json['protocol']) : null,
      reports: (json['reports'] as List<dynamic>?)
          ?.map((r) => SafetyReport.fromJson(r))
          .toList() ?? [],
      lastUpdated: DateTime.parse(json['lastUpdated'] ?? json['last_updated'] ?? DateTime.now().toIso8601String()),
      isVerified: json['isVerified'] ?? json['is_verified'] ?? false,
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'alertLevel': alertLevel.name,
      'tips': tips.map((t) => t.toJson()).toList(),
      'emergencyContacts': emergencyContacts.map((c) => c.toJson()).toList(),
      'protocol': protocol?.toJson(),
      'reports': reports.map((r) => r.toJson()).toList(),
      'lastUpdated': lastUpdated.toIso8601String(),
      'isVerified': isVerified,
      'additionalInfo': additionalInfo,
    };
  }

  static SafetyAlertLevel _parseSafetyAlertLevel(String? level) {
    switch (level?.toLowerCase()) {
      case 'medium':
        return SafetyAlertLevel.medium;
      case 'high':
        return SafetyAlertLevel.high;
      case 'critical':
        return SafetyAlertLevel.critical;
      default:
        return SafetyAlertLevel.low;
    }
  }
}

/// Safety feature model for locations
class SafetyFeature {
  final String id;
  final SafetyFeatureType type;
  final String name;
  final String description;
  final bool isAvailable;
  final bool isVerified;
  final DateTime? lastVerified;
  final Map<String, dynamic>? details;

  SafetyFeature({
    required this.id,
    required this.type,
    required this.name,
    required this.description,
    this.isAvailable = true,
    this.isVerified = false,
    this.lastVerified,
    this.details,
  });

  factory SafetyFeature.fromJson(Map<String, dynamic> json) {
    return SafetyFeature(
      id: json['id'] ?? json['_id'] ?? '',
      type: _parseSafetyFeatureType(json['type']),
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      isAvailable: json['isAvailable'] ?? json['is_available'] ?? true,
      isVerified: json['isVerified'] ?? json['is_verified'] ?? false,
      lastVerified: json['lastVerified'] != null || json['last_verified'] != null
          ? DateTime.parse(json['lastVerified'] ?? json['last_verified'])
          : null,
      details: json['details'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type.name,
      'name': name,
      'description': description,
      'isAvailable': isAvailable,
      'isVerified': isVerified,
      'lastVerified': lastVerified?.toIso8601String(),
      'details': details,
    };
  }

  static SafetyFeatureType _parseSafetyFeatureType(String? type) {
    switch (type?.toLowerCase()) {
      case 'publiclocation':
      case 'public_location':
        return SafetyFeatureType.publicLocation;
      case 'welllit':
      case 'well_lit':
        return SafetyFeatureType.wellLit;
      case 'securitycameras':
      case 'security_cameras':
        return SafetyFeatureType.securityCameras;
      case 'crowdedarea':
      case 'crowded_area':
        return SafetyFeatureType.crowdedArea;
      case 'emergencyservices':
      case 'emergency_services':
        return SafetyFeatureType.emergencyServices;
      case 'publictransport':
      case 'public_transport':
        return SafetyFeatureType.publicTransport;
      case 'parking':
        return SafetyFeatureType.parking;
      default:
        return SafetyFeatureType.other;
    }
  }
}

/// Safety tip model
class SafetyTip {
  final String id;
  final String title;
  final String description;
  final String category; // 'general', 'location', 'activity', 'emergency'
  final int priority; // 1-5, 5 being highest priority
  final bool isRequired;
  final String? icon;
  final Map<String, dynamic>? additionalInfo;

  SafetyTip({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    this.priority = 1,
    this.isRequired = false,
    this.icon,
    this.additionalInfo,
  });

  factory SafetyTip.fromJson(Map<String, dynamic> json) {
    return SafetyTip(
      id: json['id'] ?? json['_id'] ?? '',
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      category: json['category'] ?? 'general',
      priority: json['priority'] ?? 1,
      isRequired: json['isRequired'] ?? json['is_required'] ?? false,
      icon: json['icon'],
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'category': category,
      'priority': priority,
      'isRequired': isRequired,
      'icon': icon,
      'additionalInfo': additionalInfo,
    };
  }
}

/// Emergency contact model
class EmergencyContact {
  final String id;
  final EmergencyContactType type;
  final String name;
  final String phoneNumber;
  final String? description;
  final bool isActive;
  final Map<String, dynamic>? additionalInfo;

  EmergencyContact({
    required this.id,
    required this.type,
    required this.name,
    required this.phoneNumber,
    this.description,
    this.isActive = true,
    this.additionalInfo,
  });

  factory EmergencyContact.fromJson(Map<String, dynamic> json) {
    return EmergencyContact(
      id: json['id'] ?? json['_id'] ?? '',
      type: _parseEmergencyContactType(json['type']),
      name: json['name'] ?? '',
      phoneNumber: json['phoneNumber'] ?? json['phone_number'] ?? '',
      description: json['description'],
      isActive: json['isActive'] ?? json['is_active'] ?? true,
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type.name,
      'name': name,
      'phoneNumber': phoneNumber,
      'description': description,
      'isActive': isActive,
      'additionalInfo': additionalInfo,
    };
  }

  static EmergencyContactType _parseEmergencyContactType(String? type) {
    switch (type?.toLowerCase()) {
      case 'police':
        return EmergencyContactType.police;
      case 'medical':
        return EmergencyContactType.medical;
      case 'fire':
        return EmergencyContactType.fire;
      case 'security':
        return EmergencyContactType.security;
      case 'friend':
        return EmergencyContactType.friend;
      case 'family':
        return EmergencyContactType.family;
      default:
        return EmergencyContactType.other;
    }
  }
}

/// Safety protocol model
class SafetyProtocol {
  final String id;
  final String name;
  final String description;
  final List<SafetyStep> steps;
  final List<EmergencyContact> emergencyContacts;
  final Map<String, String> emergencyProcedures;
  final DateTime lastUpdated;
  final bool isActive;

  SafetyProtocol({
    required this.id,
    required this.name,
    required this.description,
    this.steps = const [],
    this.emergencyContacts = const [],
    this.emergencyProcedures = const {},
    required this.lastUpdated,
    this.isActive = true,
  });

  factory SafetyProtocol.fromJson(Map<String, dynamic> json) {
    return SafetyProtocol(
      id: json['id'] ?? json['_id'] ?? '',
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      steps: (json['steps'] as List<dynamic>?)
          ?.map((s) => SafetyStep.fromJson(s))
          .toList() ?? [],
      emergencyContacts: (json['emergencyContacts'] ?? json['emergency_contacts'] as List<dynamic>?)
          ?.map((c) => EmergencyContact.fromJson(c))
          .toList() ?? [],
      emergencyProcedures: Map<String, String>.from(json['emergencyProcedures'] ?? json['emergency_procedures'] ?? {}),
      lastUpdated: DateTime.parse(json['lastUpdated'] ?? json['last_updated'] ?? DateTime.now().toIso8601String()),
      isActive: json['isActive'] ?? json['is_active'] ?? true,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'steps': steps.map((s) => s.toJson()).toList(),
      'emergencyContacts': emergencyContacts.map((c) => c.toJson()).toList(),
      'emergencyProcedures': emergencyProcedures,
      'lastUpdated': lastUpdated.toIso8601String(),
      'isActive': isActive,
    };
  }
}

/// Safety step model for protocols
class SafetyStep {
  final String id;
  final int order;
  final String title;
  final String description;
  final bool isRequired;
  final String? icon;
  final Map<String, dynamic>? additionalInfo;

  SafetyStep({
    required this.id,
    required this.order,
    required this.title,
    required this.description,
    this.isRequired = true,
    this.icon,
    this.additionalInfo,
  });

  factory SafetyStep.fromJson(Map<String, dynamic> json) {
    return SafetyStep(
      id: json['id'] ?? json['_id'] ?? '',
      order: json['order'] ?? 0,
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      isRequired: json['isRequired'] ?? json['is_required'] ?? true,
      icon: json['icon'],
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
      'icon': icon,
      'additionalInfo': additionalInfo,
    };
  }
}

/// Safety report model for reporting concerns
class SafetyReport {
  final String id;
  final String reporterId;
  final String activityId;
  final String type; // 'location', 'participant', 'activity', 'other'
  final String description;
  final SafetyAlertLevel severity;
  final String status; // 'pending', 'investigating', 'resolved', 'dismissed'
  final DateTime reportedAt;
  final DateTime? resolvedAt;
  final String? resolution;
  final Map<String, dynamic>? evidence;

  SafetyReport({
    required this.id,
    required this.reporterId,
    required this.activityId,
    required this.type,
    required this.description,
    this.severity = SafetyAlertLevel.medium,
    this.status = 'pending',
    required this.reportedAt,
    this.resolvedAt,
    this.resolution,
    this.evidence,
  });

  factory SafetyReport.fromJson(Map<String, dynamic> json) {
    return SafetyReport(
      id: json['id'] ?? json['_id'] ?? '',
      reporterId: json['reporterId'] ?? json['reporter_id'] ?? '',
      activityId: json['activityId'] ?? json['activity_id'] ?? '',
      type: json['type'] ?? '',
      description: json['description'] ?? '',
      severity: SafetyInfo._parseSafetyAlertLevel(json['severity']),
      status: json['status'] ?? 'pending',
      reportedAt: DateTime.parse(json['reportedAt'] ?? json['reported_at'] ?? DateTime.now().toIso8601String()),
      resolvedAt: json['resolvedAt'] != null || json['resolved_at'] != null
          ? DateTime.parse(json['resolvedAt'] ?? json['resolved_at'])
          : null,
      resolution: json['resolution'],
      evidence: json['evidence'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'reporterId': reporterId,
      'activityId': activityId,
      'type': type,
      'description': description,
      'severity': severity.name,
      'status': status,
      'reportedAt': reportedAt.toIso8601String(),
      'resolvedAt': resolvedAt?.toIso8601String(),
      'resolution': resolution,
      'evidence': evidence,
    };
  }
}

/// Emergency alert model for critical situations
class EmergencyAlert {
  final String id;
  final String activityId;
  final String triggeredBy;
  final String emergencyType; // 'medical', 'security', 'weather', 'fire', 'other'
  final String description;
  final SafetyAlertLevel severity;
  final String status; // 'active', 'resolved', 'false_alarm'
  final DateTime triggeredAt;
  final DateTime? resolvedAt;
  final Map<String, double>? location;
  final List<String> affectedParticipants;
  final List<EmergencyContact> notifiedContacts;
  final String? resolution;

  EmergencyAlert({
    required this.id,
    required this.activityId,
    required this.triggeredBy,
    required this.emergencyType,
    required this.description,
    this.severity = SafetyAlertLevel.high,
    this.status = 'active',
    required this.triggeredAt,
    this.resolvedAt,
    this.location,
    this.affectedParticipants = const [],
    this.notifiedContacts = const [],
    this.resolution,
  });

  factory EmergencyAlert.fromJson(Map<String, dynamic> json) {
    return EmergencyAlert(
      id: json['id'] ?? json['_id'] ?? '',
      activityId: json['activityId'] ?? json['activity_id'] ?? '',
      triggeredBy: json['triggeredBy'] ?? json['triggered_by'] ?? '',
      emergencyType: json['emergencyType'] ?? json['emergency_type'] ?? '',
      description: json['description'] ?? '',
      severity: SafetyInfo._parseSafetyAlertLevel(json['severity']),
      status: json['status'] ?? 'active',
      triggeredAt: DateTime.parse(json['triggeredAt'] ?? json['triggered_at'] ?? DateTime.now().toIso8601String()),
      resolvedAt: json['resolvedAt'] != null || json['resolved_at'] != null
          ? DateTime.parse(json['resolvedAt'] ?? json['resolved_at'])
          : null,
      location: json['location'] != null ? Map<String, double>.from(json['location']) : null,
      affectedParticipants: json['affectedParticipants'] != null || json['affected_participants'] != null
          ? List<String>.from(json['affectedParticipants'] ?? json['affected_participants'])
          : [],
      notifiedContacts: (json['notifiedContacts'] ?? json['notified_contacts'] as List<dynamic>?)
          ?.map((c) => EmergencyContact.fromJson(c))
          .toList() ?? [],
      resolution: json['resolution'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'activityId': activityId,
      'triggeredBy': triggeredBy,
      'emergencyType': emergencyType,
      'description': description,
      'severity': severity.name,
      'status': status,
      'triggeredAt': triggeredAt.toIso8601String(),
      'resolvedAt': resolvedAt?.toIso8601String(),
      'location': location,
      'affectedParticipants': affectedParticipants,
      'notifiedContacts': notifiedContacts.map((c) => c.toJson()).toList(),
      'resolution': resolution,
    };
  }
}

/// Safety verification result model
class SafetyVerification {
  final String id;
  final String activityId;
  final SafetyAlertLevel overallRisk;
  final double safetyScore; // 0.0 to 1.0
  final List<SafetyCheck> checks;
  final List<SafetyRecommendation> recommendations;
  final DateTime verifiedAt;
  final bool isVerified;
  final String? verificationNotes;

  SafetyVerification({
    required this.id,
    required this.activityId,
    required this.overallRisk,
    required this.safetyScore,
    this.checks = const [],
    this.recommendations = const [],
    required this.verifiedAt,
    this.isVerified = false,
    this.verificationNotes,
  });

  factory SafetyVerification.fromJson(Map<String, dynamic> json) {
    return SafetyVerification(
      id: json['id'] ?? json['_id'] ?? '',
      activityId: json['activityId'] ?? json['activity_id'] ?? '',
      overallRisk: SafetyInfo._parseSafetyAlertLevel(json['overallRisk'] ?? json['overall_risk']),
      safetyScore: (json['safetyScore'] ?? json['safety_score'] ?? 0.0).toDouble(),
      checks: (json['checks'] as List<dynamic>?)
          ?.map((c) => SafetyCheck.fromJson(c))
          .toList() ?? [],
      recommendations: (json['recommendations'] as List<dynamic>?)
          ?.map((r) => SafetyRecommendation.fromJson(r))
          .toList() ?? [],
      verifiedAt: DateTime.parse(json['verifiedAt'] ?? json['verified_at'] ?? DateTime.now().toIso8601String()),
      isVerified: json['isVerified'] ?? json['is_verified'] ?? false,
      verificationNotes: json['verificationNotes'] ?? json['verification_notes'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'activityId': activityId,
      'overallRisk': overallRisk.name,
      'safetyScore': safetyScore,
      'checks': checks.map((c) => c.toJson()).toList(),
      'recommendations': recommendations.map((r) => r.toJson()).toList(),
      'verifiedAt': verifiedAt.toIso8601String(),
      'isVerified': isVerified,
      'verificationNotes': verificationNotes,
    };
  }
}

/// Safety check model for verification process
class SafetyCheck {
  final String id;
  final String name;
  final String description;
  final String category; // 'location', 'activity', 'participants', 'equipment'
  final bool passed;
  final SafetyAlertLevel riskLevel;
  final String? details;
  final DateTime checkedAt;

  SafetyCheck({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.passed,
    this.riskLevel = SafetyAlertLevel.low,
    this.details,
    required this.checkedAt,
  });

  factory SafetyCheck.fromJson(Map<String, dynamic> json) {
    return SafetyCheck(
      id: json['id'] ?? json['_id'] ?? '',
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      category: json['category'] ?? '',
      passed: json['passed'] ?? false,
      riskLevel: SafetyInfo._parseSafetyAlertLevel(json['riskLevel'] ?? json['risk_level']),
      details: json['details'],
      checkedAt: DateTime.parse(json['checkedAt'] ?? json['checked_at'] ?? DateTime.now().toIso8601String()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'description': description,
      'category': category,
      'passed': passed,
      'riskLevel': riskLevel.name,
      'details': details,
      'checkedAt': checkedAt.toIso8601String(),
    };
  }
}

/// Safety recommendation model
class SafetyRecommendation {
  final String id;
  final String title;
  final String description;
  final String category; // 'critical', 'important', 'suggested'
  final int priority; // 1-5, 5 being highest
  final bool isRequired;
  final String? actionUrl;
  final Map<String, dynamic>? actionData;

  SafetyRecommendation({
    required this.id,
    required this.title,
    required this.description,
    required this.category,
    this.priority = 1,
    this.isRequired = false,
    this.actionUrl,
    this.actionData,
  });

  factory SafetyRecommendation.fromJson(Map<String, dynamic> json) {
    return SafetyRecommendation(
      id: json['id'] ?? json['_id'] ?? '',
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      category: json['category'] ?? '',
      priority: json['priority'] ?? 1,
      isRequired: json['isRequired'] ?? json['is_required'] ?? false,
      actionUrl: json['actionUrl'] ?? json['action_url'],
      actionData: json['actionData'] ?? json['action_data'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'category': category,
      'priority': priority,
      'isRequired': isRequired,
      'actionUrl': actionUrl,
      'actionData': actionData,
    };
  }
}