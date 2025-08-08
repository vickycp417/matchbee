// Import the UserModel and LocationModel
import 'user_model.dart';

class MatchModel {
  final String matchId;
  final UserModel user;
  final DateTime matchedAt;
  final DateTime createdAt;

  MatchModel({
    required this.matchId,
    required this.user,
    required this.matchedAt,
    required this.createdAt,
  });

  factory MatchModel.fromJson(Map<String, dynamic> json) {
    return MatchModel(
      matchId: json['matchId'] ?? json['id'] ?? '',
      user: UserModel.fromJson(json['user']),
      matchedAt: DateTime.parse(json['matchedAt']),
      createdAt: DateTime.parse(json['createdAt']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'matchId': matchId,
      'user': user.toJson(),
      'matchedAt': matchedAt.toIso8601String(),
      'createdAt': createdAt.toIso8601String(),
    };
  }
}

class RecommendationModel {
  final String id;
  final String name;
  final int age;
  final String? bio;
  final List<String> profilePictures;
  final List<String> interests;
  final LocationModel? location;
  final int aiScore;
  final List<String> matchReasons;

  RecommendationModel({
    required this.id,
    required this.name,
    required this.age,
    this.bio,
    this.profilePictures = const [],
    this.interests = const [],
    this.location,
    this.aiScore = 0,
    this.matchReasons = const [],
  });

  factory RecommendationModel.fromJson(Map<String, dynamic> json) {
    return RecommendationModel(
      id: json['id'] ?? '',
      name: json['name'] ?? '',
      age: json['age'] ?? 0,
      bio: json['bio'],
      profilePictures: List<String>.from(json['profilePictures'] ?? []),
      interests: List<String>.from(json['interests'] ?? []),
      location: json['location'] != null ? LocationModel.fromJson(json['location']) : null,
      aiScore: json['aiScore'] ?? 0,
      matchReasons: List<String>.from(json['matchReasons'] ?? []),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'age': age,
      'bio': bio,
      'profilePictures': profilePictures,
      'interests': interests,
      'location': location?.toJson(),
      'aiScore': aiScore,
      'matchReasons': matchReasons,
    };
  }
}

class SwipeResponse {
  final String swipeType;
  final bool isMatch;
  final bool shouldBlock;
  final bool fatigueTriggered;
  final String message;
  final DateTime? cooldownEndsAt;

  SwipeResponse({
    required this.swipeType,
    required this.isMatch,
    required this.shouldBlock,
    required this.fatigueTriggered,
    required this.message,
    this.cooldownEndsAt,
  });

  factory SwipeResponse.fromJson(Map<String, dynamic> json) {
    return SwipeResponse(
      swipeType: json['swipeType'] ?? '',
      isMatch: json['isMatch'] ?? false,
      shouldBlock: json['shouldBlock'] ?? false,
      fatigueTriggered: json['fatigueTriggered'] ?? false,
      message: json['message'] ?? '',
      cooldownEndsAt: json['cooldownEndsAt'] != null 
          ? DateTime.parse(json['cooldownEndsAt']) 
          : null,
    );
  }
}

class FatigueStatus {
  final bool isFatigued;
  final int consecutivePasses;
  final String? message;
  final DateTime? cooldownEndsAt;

  FatigueStatus({
    required this.isFatigued,
    required this.consecutivePasses,
    this.message,
    this.cooldownEndsAt,
  });

  factory FatigueStatus.fromJson(Map<String, dynamic> json) {
    return FatigueStatus(
      isFatigued: json['isFatigued'] ?? false,
      consecutivePasses: json['consecutivePasses'] ?? 0,
      message: json['message'],
      cooldownEndsAt: json['cooldownEndsAt'] != null 
          ? DateTime.parse(json['cooldownEndsAt']) 
          : null,
    );
  }
}

class MatchStats {
  final int totalSwipes;
  final int totalLikes;
  final int totalMatches;
  final double likeRate;
  final double matchRate;
  final List<SwipeHistoryItem> recentActivity;
  final FatigueStats fatigue;

  MatchStats({
    required this.totalSwipes,
    required this.totalLikes,
    required this.totalMatches,
    required this.likeRate,
    required this.matchRate,
    required this.recentActivity,
    required this.fatigue,
  });

  factory MatchStats.fromJson(Map<String, dynamic> json) {
    return MatchStats(
      totalSwipes: json['totalSwipes'] ?? 0,
      totalLikes: json['totalLikes'] ?? 0,
      totalMatches: json['totalMatches'] ?? 0,
      likeRate: (json['likeRate'] ?? 0).toDouble(),
      matchRate: (json['matchRate'] ?? 0).toDouble(),
      recentActivity: (json['recentActivity'] as List?)
          ?.map((item) => SwipeHistoryItem.fromJson(item))
          .toList() ?? [],
      fatigue: FatigueStats.fromJson(json['fatigue'] ?? {}),
    );
  }
}

class SwipeHistoryItem {
  final String id;
  final UserModel targetUser;
  final String swipeType;
  final bool isMatch;
  final DateTime createdAt;

  SwipeHistoryItem({
    required this.id,
    required this.targetUser,
    required this.swipeType,
    required this.isMatch,
    required this.createdAt,
  });

  factory SwipeHistoryItem.fromJson(Map<String, dynamic> json) {
    return SwipeHistoryItem(
      id: json['id'] ?? '',
      targetUser: UserModel.fromJson(json['targetUserId']),
      swipeType: json['swipeType'] ?? '',
      isMatch: json['isMatch'] ?? false,
      createdAt: DateTime.parse(json['createdAt']),
    );
  }
}

class FatigueStats {
  final int consecutivePasses;
  final bool isFatigued;
  final int fatigueCount;

  FatigueStats({
    required this.consecutivePasses,
    required this.isFatigued,
    required this.fatigueCount,
  });

  factory FatigueStats.fromJson(Map<String, dynamic> json) {
    return FatigueStats(
      consecutivePasses: json['consecutivePasses'] ?? 0,
      isFatigued: json['isFatigued'] ?? false,
      fatigueCount: json['fatigueCount'] ?? 0,
    );
  }
}

