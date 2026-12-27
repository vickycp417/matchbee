import 'package:matchgpt/shared/models/user_model.dart';
import 'safety_models.dart';

/// Enum for activity status
enum ActivityStatus {
  draft,
  active,
  full,
  cancelled,
  completed,
  expired,
}

/// Enum for participant status
enum ParticipantStatus {
  pending,
  approved,
  rejected,
  joined,
  left,
  removed,
}

/// Enum for activity verification status
enum ActivityVerificationStatus {
  unverified,
  verified,
  flagged,
  suspended,
}

/// Main Activity model
class Activity {
  final String id;
  final String creatorId;
  final UserModel? creator;
  final String activityType;
  final String title;
  final String description;
  final ActivityLocation location;
  final DateTime scheduledTime;
  final String duration;
  final String? skillLevel;
  final int maxParticipants;
  final List<ActivityParticipant> participants;
  final ActivityStatus status;
  final SafetyInfo safetyInfo;
  final List<ActivityRequirement> requirements;
  final DateTime createdAt;
  final DateTime updatedAt;
  final ActivityVerificationStatus verificationStatus;
  final Map<String, dynamic>? metadata;
  final List<String>? tags;
  final double? cost;
  final String? currency;
  final bool isPrivate;
  final String? cancellationReason;

  Activity({
    required this.id,
    required this.creatorId,
    this.creator,
    required this.activityType,
    required this.title,
    required this.description,
    required this.location,
    required this.scheduledTime,
    required this.duration,
    this.skillLevel,
    required this.maxParticipants,
    this.participants = const [],
    this.status = ActivityStatus.draft,
    required this.safetyInfo,
    this.requirements = const [],
    required this.createdAt,
    required this.updatedAt,
    this.verificationStatus = ActivityVerificationStatus.unverified,
    this.metadata,
    this.tags,
    this.cost,
    this.currency,
    this.isPrivate = false,
    this.cancellationReason,
  });

  factory Activity.fromJson(Map<String, dynamic> json) {
    return Activity(
      id: json['id'] ?? json['_id'] ?? '',
      creatorId: json['creatorId'] ?? json['creator_id'] ?? '',
      creator: json['creator'] != null ? UserModel.fromJson(json['creator']) : null,
      activityType: json['activityType'] ?? json['activity_type'] ?? '',
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      location: ActivityLocation.fromJson(json['location'] ?? {}),
      scheduledTime: DateTime.parse(json['scheduledTime'] ?? json['scheduled_time'] ?? DateTime.now().toIso8601String()),
      duration: json['duration'] ?? '',
      skillLevel: json['skillLevel'] ?? json['skill_level'],
      maxParticipants: json['maxParticipants'] ?? json['max_participants'] ?? 0,
      participants: (json['participants'] as List<dynamic>?)
          ?.map((p) => ActivityParticipant.fromJson(p))
          .toList() ?? [],
      status: _parseActivityStatus(json['status']),
      safetyInfo: SafetyInfo.fromJson(json['safetyInfo'] ?? json['safety_info'] ?? {}),
      requirements: (json['requirements'] as List<dynamic>?)
          ?.map((r) => ActivityRequirement.fromJson(r))
          .toList() ?? [],
      createdAt: DateTime.parse(json['createdAt'] ?? json['created_at'] ?? DateTime.now().toIso8601String()),
      updatedAt: DateTime.parse(json['updatedAt'] ?? json['updated_at'] ?? DateTime.now().toIso8601String()),
      verificationStatus: _parseVerificationStatus(json['verificationStatus'] ?? json['verification_status']),
      metadata: json['metadata'],
      tags: json['tags'] != null ? List<String>.from(json['tags']) : null,
      cost: json['cost']?.toDouble(),
      currency: json['currency'],
      isPrivate: json['isPrivate'] ?? json['is_private'] ?? false,
      cancellationReason: json['cancellationReason'] ?? json['cancellation_reason'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'creatorId': creatorId,
      'creator': creator?.toJson(),
      'activityType': activityType,
      'title': title,
      'description': description,
      'location': location.toJson(),
      'scheduledTime': scheduledTime.toIso8601String(),
      'duration': duration,
      'skillLevel': skillLevel,
      'maxParticipants': maxParticipants,
      'participants': participants.map((p) => p.toJson()).toList(),
      'status': status.name,
      'safetyInfo': safetyInfo.toJson(),
      'requirements': requirements.map((r) => r.toJson()).toList(),
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'verificationStatus': verificationStatus.name,
      'metadata': metadata,
      'tags': tags,
      'cost': cost,
      'currency': currency,
      'isPrivate': isPrivate,
      'cancellationReason': cancellationReason,
    };
  }

  static ActivityStatus _parseActivityStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'draft':
        return ActivityStatus.draft;
      case 'active':
        return ActivityStatus.active;
      case 'full':
        return ActivityStatus.full;
      case 'cancelled':
        return ActivityStatus.cancelled;
      case 'completed':
        return ActivityStatus.completed;
      case 'expired':
        return ActivityStatus.expired;
      default:
        return ActivityStatus.draft;
    }
  }

  static ActivityVerificationStatus _parseVerificationStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'verified':
        return ActivityVerificationStatus.verified;
      case 'flagged':
        return ActivityVerificationStatus.flagged;
      case 'suspended':
        return ActivityVerificationStatus.suspended;
      default:
        return ActivityVerificationStatus.unverified;
    }
  }

  Activity copyWith({
    String? id,
    String? creatorId,
    UserModel? creator,
    String? activityType,
    String? title,
    String? description,
    ActivityLocation? location,
    DateTime? scheduledTime,
    String? duration,
    String? skillLevel,
    int? maxParticipants,
    List<ActivityParticipant>? participants,
    ActivityStatus? status,
    SafetyInfo? safetyInfo,
    List<ActivityRequirement>? requirements,
    DateTime? createdAt,
    DateTime? updatedAt,
    ActivityVerificationStatus? verificationStatus,
    Map<String, dynamic>? metadata,
    List<String>? tags,
    double? cost,
    String? currency,
    bool? isPrivate,
    String? cancellationReason,
  }) {
    return Activity(
      id: id ?? this.id,
      creatorId: creatorId ?? this.creatorId,
      creator: creator ?? this.creator,
      activityType: activityType ?? this.activityType,
      title: title ?? this.title,
      description: description ?? this.description,
      location: location ?? this.location,
      scheduledTime: scheduledTime ?? this.scheduledTime,
      duration: duration ?? this.duration,
      skillLevel: skillLevel ?? this.skillLevel,
      maxParticipants: maxParticipants ?? this.maxParticipants,
      participants: participants ?? this.participants,
      status: status ?? this.status,
      safetyInfo: safetyInfo ?? this.safetyInfo,
      requirements: requirements ?? this.requirements,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      verificationStatus: verificationStatus ?? this.verificationStatus,
      metadata: metadata ?? this.metadata,
      tags: tags ?? this.tags,
      cost: cost ?? this.cost,
      currency: currency ?? this.currency,
      isPrivate: isPrivate ?? this.isPrivate,
      cancellationReason: cancellationReason ?? this.cancellationReason,
    );
  }

  // Helper getters
  bool get isFull => participants.where((p) => p.status == ParticipantStatus.joined).length >= maxParticipants;
  bool get isActive => status == ActivityStatus.active;
  bool get isCompleted => status == ActivityStatus.completed;
  bool get isCancelled => status == ActivityStatus.cancelled;
  bool get isExpired => status == ActivityStatus.expired || scheduledTime.isBefore(DateTime.now());
  int get currentParticipantCount => participants.where((p) => p.status == ParticipantStatus.joined).length;
  int get availableSpots => maxParticipants - currentParticipantCount;
}

/// Activity location model
class ActivityLocation {
  final String name;
  final double latitude;
  final double longitude;
  final String? address;
  final String? city;
  final String? state;
  final String? country;
  final String? postalCode;
  final bool isPublicPlace;
  final List<SafetyFeature> safetyFeatures;
  final LocationVerificationStatus verificationStatus;
  final Map<String, dynamic>? additionalInfo;

  ActivityLocation({
    required this.name,
    required this.latitude,
    required this.longitude,
    this.address,
    this.city,
    this.state,
    this.country,
    this.postalCode,
    this.isPublicPlace = true,
    this.safetyFeatures = const [],
    this.verificationStatus = LocationVerificationStatus.unverified,
    this.additionalInfo,
  });

  factory ActivityLocation.fromJson(Map<String, dynamic> json) {
    return ActivityLocation(
      name: json['name'] ?? '',
      latitude: (json['latitude'] ?? json['lat'] ?? 0.0).toDouble(),
      longitude: (json['longitude'] ?? json['lng'] ?? json['lon'] ?? 0.0).toDouble(),
      address: json['address'],
      city: json['city'],
      state: json['state'],
      country: json['country'],
      postalCode: json['postalCode'] ?? json['postal_code'],
      isPublicPlace: json['isPublicPlace'] ?? json['is_public_place'] ?? true,
      safetyFeatures: (json['safetyFeatures'] ?? json['safety_features'] as List<dynamic>?)
          ?.map((f) => SafetyFeature.fromJson(f))
          .toList() ?? [],
      verificationStatus: _parseLocationVerificationStatus(json['verificationStatus'] ?? json['verification_status']),
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'latitude': latitude,
      'longitude': longitude,
      'address': address,
      'city': city,
      'state': state,
      'country': country,
      'postalCode': postalCode,
      'isPublicPlace': isPublicPlace,
      'safetyFeatures': safetyFeatures.map((f) => f.toJson()).toList(),
      'verificationStatus': verificationStatus.name,
      'additionalInfo': additionalInfo,
    };
  }

  static LocationVerificationStatus _parseLocationVerificationStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'verified':
        return LocationVerificationStatus.verified;
      case 'flagged':
        return LocationVerificationStatus.flagged;
      default:
        return LocationVerificationStatus.unverified;
    }
  }
}

/// Activity participant model
class ActivityParticipant {
  final String id;
  final String userId;
  final UserModel? user;
  final ParticipantStatus status;
  final DateTime joinedAt;
  final String? message;
  final String? role; // 'participant', 'co-organizer'
  final Map<String, dynamic>? additionalInfo;

  ActivityParticipant({
    required this.id,
    required this.userId,
    this.user,
    required this.status,
    required this.joinedAt,
    this.message,
    this.role = 'participant',
    this.additionalInfo,
  });

  factory ActivityParticipant.fromJson(Map<String, dynamic> json) {
    return ActivityParticipant(
      id: json['id'] ?? json['_id'] ?? '',
      userId: json['userId'] ?? json['user_id'] ?? '',
      user: json['user'] != null ? UserModel.fromJson(json['user']) : null,
      status: _parseParticipantStatus(json['status']),
      joinedAt: DateTime.parse(json['joinedAt'] ?? json['joined_at'] ?? DateTime.now().toIso8601String()),
      message: json['message'],
      role: json['role'] ?? 'participant',
      additionalInfo: json['additionalInfo'] ?? json['additional_info'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'userId': userId,
      'user': user?.toJson(),
      'status': status.name,
      'joinedAt': joinedAt.toIso8601String(),
      'message': message,
      'role': role,
      'additionalInfo': additionalInfo,
    };
  }

  static ParticipantStatus _parseParticipantStatus(String? status) {
    switch (status?.toLowerCase()) {
      case 'pending':
        return ParticipantStatus.pending;
      case 'approved':
        return ParticipantStatus.approved;
      case 'rejected':
        return ParticipantStatus.rejected;
      case 'joined':
        return ParticipantStatus.joined;
      case 'left':
        return ParticipantStatus.left;
      case 'removed':
        return ParticipantStatus.removed;
      default:
        return ParticipantStatus.pending;
    }
  }
}

/// Activity requirement model
class ActivityRequirement {
  final String id;
  final String type; // 'age', 'skill', 'equipment', 'other'
  final String description;
  final bool isRequired;
  final Map<String, dynamic>? criteria;

  ActivityRequirement({
    required this.id,
    required this.type,
    required this.description,
    this.isRequired = true,
    this.criteria,
  });

  factory ActivityRequirement.fromJson(Map<String, dynamic> json) {
    return ActivityRequirement(
      id: json['id'] ?? json['_id'] ?? '',
      type: json['type'] ?? '',
      description: json['description'] ?? '',
      isRequired: json['isRequired'] ?? json['is_required'] ?? true,
      criteria: json['criteria'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'description': description,
      'isRequired': isRequired,
      'criteria': criteria,
    };
  }
}

/// Enum for location verification status
enum LocationVerificationStatus {
  unverified,
  verified,
  flagged,
}