import 'user_model.dart';

/// Unified model for API responses with mode support
class UnifiedMatchResponse {
  final String message;
  final List<UnifiedUserProfile> users;
  final MatchPaginationModel? pagination;
  final FatigueStatusModel? fatigueStatus;
  final String mode;

  UnifiedMatchResponse({
    required this.message,
    required this.users,
    this.pagination,
    this.fatigueStatus,
    this.mode = 'swipeSizzle',
  });

  factory UnifiedMatchResponse.fromJson(Map<String, dynamic> json) {
    return UnifiedMatchResponse(
      message: json['message'] ?? '',
      users: (json['users'] as List?)
          ?.map((user) => UnifiedUserProfile.fromJson(user))
          .toList() ?? [],
      pagination: json['pagination'] != null
          ? MatchPaginationModel.fromJson(json['pagination'])
          : null,
      fatigueStatus: json['fatigueStatus'] != null
          ? FatigueStatusModel.fromJson(json['fatigueStatus'])
          : null,
      mode: json['mode'] ?? 'swipeSizzle',
    );
  }
}

/// Enhanced user profile with mode-specific fields
class UnifiedUserProfile {
  final String id;
  final String name;
  final int age;
  final String? bio;
  final List<String> profilePictures;
  final LocationModel? location;
  final List<String> interests;
  final String? job;
  final String? education;
  final double? distance;
  final int? compatibilityScore;
  final bool isVerified;
  final bool isOnline;
  final DateTime? lastActive;
  
  // Mode-specific fields
  final bool? isAnonymous; // for ninja mode
  final bool? isRevealed; // for ninja mode
  final bool? faceMatching; // for backdoor mode
  final List<String>? compatibilityReasons; // for backdoor mode

  UnifiedUserProfile({
    required this.id,
    required this.name,
    required this.age,
    this.bio,
    this.profilePictures = const [],
    this.location,
    this.interests = const [],
    this.job,
    this.education,
    this.distance,
    this.compatibilityScore,
    this.isVerified = false,
    this.isOnline = false,
    this.lastActive,
    this.isAnonymous,
    this.isRevealed,
    this.faceMatching,
    this.compatibilityReasons,
  });

  factory UnifiedUserProfile.fromJson(Map<String, dynamic> json) {
    return UnifiedUserProfile(
      id: json['_id'] ?? json['id'] ?? '',
      name: json['name'] ?? '',
      age: json['age'] ?? 0,
      bio: json['bio'],
      profilePictures: List<String>.from(json['profilePictures'] ?? []),
      location: json['location'] != null 
          ? LocationModel.fromJson(json['location']) 
          : null,
      interests: List<String>.from(json['interests'] ?? []),
      job: json['job'],
      education: json['education'],
      distance: json['distance']?.toDouble(),
      compatibilityScore: json['compatibilityScore'],
      isVerified: json['isVerified'] ?? false,
      isOnline: json['isOnline'] ?? false,
      lastActive: json['lastActive'] != null 
          ? DateTime.parse(json['lastActive']) 
          : null,
      isAnonymous: json['isAnonymous'],
      isRevealed: json['isRevealed'],
      faceMatching: json['faceMatching'],
      compatibilityReasons: json['compatibilityReasons'] != null
          ? List<String>.from(json['compatibilityReasons'])
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'age': age,
      'bio': bio,
      'profilePictures': profilePictures,
      'location': location?.toJson(),
      'interests': interests,
      'job': job,
      'education': education,
      'distance': distance,
      'compatibilityScore': compatibilityScore,
      'isVerified': isVerified,
      'isOnline': isOnline,
      'lastActive': lastActive?.toIso8601String(),
      'isAnonymous': isAnonymous,
      'isRevealed': isRevealed,
      'faceMatching': faceMatching,
      'compatibilityReasons': compatibilityReasons,
    };
  }

  /// Convert to UserModel for backward compatibility
  UserModel toUserModel() {
    return UserModel(
      id: id,
      email: '', // Not available in profile view
      name: name,
      dateOfBirth: null, // Calculate from age if needed
      bio: bio,
      interests: interests,
      profilePictures: profilePictures,
      location: location,
      lastActive: lastActive,
      isOnline: isOnline,
      job: job,
      education: education,
      faceMatching: faceMatching ?? false,
    );
  }
}

/// Pagination model for match API responses
class MatchPaginationModel {
  final int currentPage;
  final int totalPages;
  final int totalUsers;
  final bool hasMore;
  final int limit;

  MatchPaginationModel({
    required this.currentPage,
    required this.totalPages,
    required this.totalUsers,
    required this.hasMore,
    required this.limit,
  });

  factory MatchPaginationModel.fromJson(Map<String, dynamic> json) {
    return MatchPaginationModel(
      currentPage: json['currentPage'] ?? json['page'] ?? 1,
      totalPages: json['totalPages'] ?? 1,
      totalUsers: json['totalUsers'] ?? json['total'] ?? 0,
      hasMore: json['hasMore'] ?? false,
      limit: json['limit'] ?? 20,
    );
  }
}

/// Enhanced fatigue status model
class FatigueStatusModel {
  final bool isFatigued;
  final int swipesLeft;
  final String? warningMessage;
  final DateTime? cooldownEndsAt;

  FatigueStatusModel({
    required this.isFatigued,
    required this.swipesLeft,
    this.warningMessage,
    this.cooldownEndsAt,
  });

  factory FatigueStatusModel.fromJson(Map<String, dynamic> json) {
    return FatigueStatusModel(
      isFatigued: json['isFatigued'] ?? false,
      swipesLeft: json['swipesLeft'] ?? 0,
      warningMessage: json['warningMessage'] ?? json['message'],
      cooldownEndsAt: json['cooldownEndsAt'] != null
          ? DateTime.parse(json['cooldownEndsAt'])
          : null,
    );
  }
}

/// Unified swipe response model
class UnifiedSwipeResponse {
  final bool success;
  final String swipeType;
  final bool isMatch;
  final String message;
  final String? swipeId;
  final String? matchId;
  final UnifiedUserProfile? targetUser;
  final DateTime? matchedAt;
  final bool? fatigueTriggered;
  final DateTime? cooldownEndsAt;

  UnifiedSwipeResponse({
    required this.success,
    required this.swipeType,
    required this.isMatch,
    required this.message,
    this.swipeId,
    this.matchId,
    this.targetUser,
    this.matchedAt,
    this.fatigueTriggered,
    this.cooldownEndsAt,
  });

  factory UnifiedSwipeResponse.fromJson(Map<String, dynamic> json) {
    return UnifiedSwipeResponse(
      success: json['success'] ?? false,
      swipeType: json['swipeType'] ?? '',
      isMatch: json['isMatch'] ?? false,
      message: json['message'] ?? '',
      swipeId: json['swipeId'],
      matchId: json['matchId'],
      targetUser: json['targetUser'] != null
          ? UnifiedUserProfile.fromJson(json['targetUser'])
          : null,
      matchedAt: json['matchedAt'] != null
          ? DateTime.parse(json['matchedAt'])
          : null,
      fatigueTriggered: json['fatigueTriggered'],
      cooldownEndsAt: json['cooldownEndsAt'] != null
          ? DateTime.parse(json['cooldownEndsAt'])
          : null,
    );
  }
}

/// Unified match model with mode support
class UnifiedMatch {
  final String id;
  final UnifiedUserProfile user;
  final DateTime matchedAt;
  final String mode;
  final bool hasUnreadMessages;
  final DateTime? lastMessageAt;
  final LastMessage? lastMessage;

  UnifiedMatch({
    required this.id,
    required this.user,
    required this.matchedAt,
    required this.mode,
    this.hasUnreadMessages = false,
    this.lastMessageAt,
    this.lastMessage,
  });

  factory UnifiedMatch.fromJson(Map<String, dynamic> json) {
    return UnifiedMatch(
      id: json['_id'] ?? json['id'] ?? '',
      user: UnifiedUserProfile.fromJson(json['user']),
      matchedAt: DateTime.parse(json['matchedAt']),
      mode: json['mode'] ?? 'swipeSizzle',
      hasUnreadMessages: json['hasUnreadMessages'] ?? false,
      lastMessageAt: json['lastMessageAt'] != null
          ? DateTime.parse(json['lastMessageAt'])
          : null,
      lastMessage: json['lastMessage'] != null
          ? LastMessage.fromJson(json['lastMessage'])
          : null,
    );
  }
}

/// Last message model for matches
class LastMessage {
  final String content;
  final String senderId;
  final DateTime timestamp;
  final bool? isEncrypted;

  LastMessage({
    required this.content,
    required this.senderId,
    required this.timestamp,
    this.isEncrypted,
  });

  factory LastMessage.fromJson(Map<String, dynamic> json) {
    return LastMessage(
      content: json['content'] ?? '',
      senderId: json['senderId'] ?? '',
      timestamp: DateTime.parse(json['timestamp']),
      isEncrypted: json['isEncrypted'],
    );
  }
}

/// User likes model
class UnifiedUserLike {
  final String id;
  final UnifiedUserProfile user;
  final DateTime likedAt;
  final String mode;
  final int? compatibilityScore;
  final List<String>? compatibilityReasons;
  final bool isNewLike;

  UnifiedUserLike({
    required this.id,
    required this.user,
    required this.likedAt,
    required this.mode,
    this.compatibilityScore,
    this.compatibilityReasons,
    this.isNewLike = false,
  });

  factory UnifiedUserLike.fromJson(Map<String, dynamic> json) {
    return UnifiedUserLike(
      id: json['_id'] ?? json['id'] ?? '',
      user: UnifiedUserProfile.fromJson(json['user']),
      likedAt: DateTime.parse(json['likedAt']),
      mode: json['mode'] ?? 'swipeSizzle',
      compatibilityScore: json['compatibilityScore'],
      compatibilityReasons: json['compatibilityReasons'] != null
          ? List<String>.from(json['compatibilityReasons'])
          : null,
      isNewLike: json['isNewLike'] ?? false,
    );
  }
}

/// Swipe history model with mode support
class UnifiedSwipeHistory {
  final String id;
  final UnifiedUserProfile targetUser;
  final String swipeType;
  final bool isMatch;
  final String mode;
  final DateTime swipedAt;

  UnifiedSwipeHistory({
    required this.id,
    required this.targetUser,
    required this.swipeType,
    required this.isMatch,
    required this.mode,
    required this.swipedAt,
  });

  factory UnifiedSwipeHistory.fromJson(Map<String, dynamic> json) {
    return UnifiedSwipeHistory(
      id: json['_id'] ?? json['id'] ?? '',
      targetUser: UnifiedUserProfile.fromJson(json['targetUser']),
      swipeType: json['swipeType'] ?? '',
      isMatch: json['isMatch'] ?? false,
      mode: json['mode'] ?? 'swipeSizzle',
      swipedAt: DateTime.parse(json['swipedAt']),
    );
  }
}

/// Match statistics with fatigue info
class UnifiedMatchStats {
  final int totalSwipes;
  final int totalLikes;
  final int totalMatches;
  final int likeRate;
  final int matchRate;
  final List<UnifiedSwipeHistory> recentActivity;
  final FatigueInfo fatigue;

  UnifiedMatchStats({
    required this.totalSwipes,
    required this.totalLikes,
    required this.totalMatches,
    required this.likeRate,
    required this.matchRate,
    required this.recentActivity,
    required this.fatigue,
  });

  factory UnifiedMatchStats.fromJson(Map<String, dynamic> json) {
    final stats = json['stats'] ?? json;
    return UnifiedMatchStats(
      totalSwipes: stats['totalSwipes'] ?? 0,
      totalLikes: stats['totalLikes'] ?? 0,
      totalMatches: stats['totalMatches'] ?? 0,
      likeRate: stats['likeRate'] ?? 0,
      matchRate: stats['matchRate'] ?? 0,
      recentActivity: (stats['recentActivity'] as List?)
          ?.map((item) => UnifiedSwipeHistory.fromJson(item))
          .toList() ?? [],
      fatigue: FatigueInfo.fromJson(stats['fatigue'] ?? {}),
    );
  }
}

/// Detailed fatigue information
class FatigueInfo {
  final int dailySwipes;
  final int maxDailySwipes;
  final int swipesLeft;
  final bool isFatigued;
  final DateTime? nextReset;

  FatigueInfo({
    required this.dailySwipes,
    required this.maxDailySwipes,
    required this.swipesLeft,
    required this.isFatigued,
    this.nextReset,
  });

  factory FatigueInfo.fromJson(Map<String, dynamic> json) {
    return FatigueInfo(
      dailySwipes: json['dailySwipes'] ?? 0,
      maxDailySwipes: json['maxDailySwipes'] ?? 50,
      swipesLeft: json['swipesLeft'] ?? 0,
      isFatigued: json['isFatigued'] ?? false,
      nextReset: json['nextReset'] != null
          ? DateTime.parse(json['nextReset'])
          : null,
    );
  }
}