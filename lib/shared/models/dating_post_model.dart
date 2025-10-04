class DatingPost {
  final String id;
  final String userId;
  final String? partnerId;
  final String caption;
  final List<String> mediaUrls;
  final List<String> mediaTypes;
  final List<String> hashtags;
  final DatingLocation? location;
  final String dateType;
  final int experienceRating;
  final String status;
  final bool isPartnerApproved;
  final int likesCount;
  final int commentsCount;
  final List<DatingPostComment> comments;
  final int rewardPoints;
  final DateTime createdAt;
  final DateTime updatedAt;
  final bool isLikedByUser;
  final UserProfile? userProfile;
  final UserProfile? partnerProfile;

  DatingPost({
    required this.id,
    required this.userId,
    this.partnerId,
    required this.caption,
    required this.mediaUrls,
    required this.mediaTypes,
    required this.hashtags,
    this.location,
    required this.dateType,
    required this.experienceRating,
    required this.status,
    required this.isPartnerApproved,
    required this.likesCount,
    required this.commentsCount,
    required this.comments,
    required this.rewardPoints,
    required this.createdAt,
    required this.updatedAt,
    this.isLikedByUser = false,
    this.userProfile,
    this.partnerProfile,
  });

  factory DatingPost.fromJson(Map<String, dynamic> json) {
    return DatingPost(
      id: json['_id'] ?? json['id'] ?? '',
      userId: json['authorId']?['_id'] ?? json['userId'] ?? '',
      partnerId: json['partnerId']?['_id'] ?? json['partnerId'],
      caption: json['caption'] ?? '',
      mediaUrls: List<String>.from(json['mediaUrls'] ?? []),
      mediaTypes: List<String>.from(json['mediaTypes'] ?? []),
      hashtags: List<String>.from(json['hashtags'] ?? []),
      location: json['location'] != null 
          ? DatingLocation.fromJson(json['location']) 
          : null,
      dateType: json['dateType'] ?? '',
      experienceRating: json['experienceRating'] ?? 0,
      status: json['status'] ?? 'pending',
      isPartnerApproved: json['partnerApproved'] ?? false,
      likesCount: json['likesCount'] ?? json['likes']?.length ?? 0,
      commentsCount: json['commentsCount'] ?? json['comments']?.length ?? 0,
      comments: (json['comments'] as List?)
          ?.map((comment) => DatingPostComment.fromJson(comment))
          .toList() ?? [],
      rewardPoints: json['rewardPoints'] ?? 0,
      createdAt: DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String()),
      updatedAt: DateTime.parse(json['updatedAt'] ?? DateTime.now().toIso8601String()),
      isLikedByUser: json['isLiked'] ?? false,
      userProfile: json['authorId'] != null 
          ? UserProfile.fromJson(json['authorId']) 
          : null,
      partnerProfile: json['partnerId'] != null 
          ? UserProfile.fromJson(json['partnerId']) 
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'userId': userId,
      'partnerId': partnerId,
      'caption': caption,
      'mediaUrls': mediaUrls,
      'mediaTypes': mediaTypes,
      'hashtags': hashtags,
      'location': location?.toJson(),
      'dateType': dateType,
      'experienceRating': experienceRating,
      'status': status,
      'isPartnerApproved': isPartnerApproved,
      'likesCount': likesCount,
      'commentsCount': commentsCount,
      'comments': comments.map((c) => c.toJson()).toList(),
      'rewardPoints': rewardPoints,
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'isLikedByUser': isLikedByUser,
    };
  }

  DatingPost copyWith({
    String? id,
    String? userId,
    String? partnerId,
    String? caption,
    List<String>? mediaUrls,
    List<String>? mediaTypes,
    List<String>? hashtags,
    DatingLocation? location,
    String? dateType,
    int? experienceRating,
    String? status,
    bool? isPartnerApproved,
    int? likesCount,
    int? commentsCount,
    List<DatingPostComment>? comments,
    int? rewardPoints,
    DateTime? createdAt,
    DateTime? updatedAt,
    bool? isLikedByUser,
    UserProfile? userProfile,
    UserProfile? partnerProfile,
  }) {
    return DatingPost(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      partnerId: partnerId ?? this.partnerId,
      caption: caption ?? this.caption,
      mediaUrls: mediaUrls ?? this.mediaUrls,
      mediaTypes: mediaTypes ?? this.mediaTypes,
      hashtags: hashtags ?? this.hashtags,
      location: location ?? this.location,
      dateType: dateType ?? this.dateType,
      experienceRating: experienceRating ?? this.experienceRating,
      status: status ?? this.status,
      isPartnerApproved: isPartnerApproved ?? this.isPartnerApproved,
      likesCount: likesCount ?? this.likesCount,
      commentsCount: commentsCount ?? this.commentsCount,
      comments: comments ?? this.comments,
      rewardPoints: rewardPoints ?? this.rewardPoints,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      isLikedByUser: isLikedByUser ?? this.isLikedByUser,
      userProfile: userProfile ?? this.userProfile,
      partnerProfile: partnerProfile ?? this.partnerProfile,
    );
  }
}

class DatingLocation {
  final String name;
  final List<double> coordinates;

  DatingLocation({
    required this.name,
    required this.coordinates,
  });

  factory DatingLocation.fromJson(Map<String, dynamic> json) {
    return DatingLocation(
      name: json['name'] ?? '',
      coordinates: List<double>.from(json['coordinates'] ?? []),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'coordinates': coordinates,
    };
  }
}

class UserProfile {
  final String id;
  final String name;
  final String? profilePictureUrl;
  final int age;

  UserProfile({
    required this.id,
    required this.name,
    this.profilePictureUrl,
    required this.age,
  });

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    // Handle profilePictures array - take first image or null
    String? profileUrl;
    if (json['profilePictures'] != null && json['profilePictures'] is List) {
      final pictures = json['profilePictures'] as List;
      profileUrl = pictures.isNotEmpty ? pictures.first as String? : null;
    } else {
      profileUrl = json['profilePictureUrl'] as String?;
    }
    
    return UserProfile(
      id: json['_id'] ?? json['id'] ?? '',
      name: json['name'] ?? '',
      profilePictureUrl: profileUrl,
      age: json['age'] ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'profilePictureUrl': profilePictureUrl,
      'age': age,
    };
  }
}

class UserRewards {
  final String userId;
  final int totalPoints;
  final int currentLevel;
  final List<String> badges;
  final List<Achievement> achievements;
  final List<PointsHistory> pointsHistory;
  final DatingStreak datingStreak;

  UserRewards({
    required this.userId,
    required this.totalPoints,
    required this.currentLevel,
    required this.badges,
    required this.achievements,
    required this.pointsHistory,
    required this.datingStreak,
  });

  factory UserRewards.fromJson(Map<String, dynamic> json) {
    return UserRewards(
      userId: json['userId'] ?? '',
      totalPoints: json['totalPoints'] ?? 0,
      currentLevel: json['currentLevel'] ?? 1,
      badges: List<String>.from(json['badges'] ?? []),
      achievements: (json['achievements'] as List?)
          ?.map((a) => Achievement.fromJson(a))
          .toList() ?? [],
      pointsHistory: (json['pointsHistory'] as List?)
          ?.map((p) => PointsHistory.fromJson(p))
          .toList() ?? [],
      datingStreak: DatingStreak.fromJson(json['datingStreak'] ?? {}),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'userId': userId,
      'totalPoints': totalPoints,
      'currentLevel': currentLevel,
      'badges': badges,
      'achievements': achievements.map((a) => a.toJson()).toList(),
      'pointsHistory': pointsHistory.map((p) => p.toJson()).toList(),
      'datingStreak': datingStreak.toJson(),
    };
  }
}

class Achievement {
  final String type;
  final DateTime dateEarned;
  final String description;

  Achievement({
    required this.type,
    required this.dateEarned,
    required this.description,
  });

  factory Achievement.fromJson(Map<String, dynamic> json) {
    return Achievement(
      type: json['type'] ?? '',
      dateEarned: DateTime.parse(json['dateEarned'] ?? DateTime.now().toIso8601String()),
      description: json['description'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'type': type,
      'dateEarned': dateEarned.toIso8601String(),
      'description': description,
    };
  }
}

class PointsHistory {
  final int points;
  final String action;
  final DateTime date;
  final String description;

  PointsHistory({
    required this.points,
    required this.action,
    required this.date,
    required this.description,
  });

  factory PointsHistory.fromJson(Map<String, dynamic> json) {
    return PointsHistory(
      points: json['points'] ?? 0,
      action: json['action'] ?? '',
      date: DateTime.parse(json['date'] ?? DateTime.now().toIso8601String()),
      description: json['description'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'points': points,
      'action': action,
      'date': date.toIso8601String(),
      'description': description,
    };
  }
}

class DatingStreak {
  final int current;
  final int longest;
  final DateTime? lastDate;

  DatingStreak({
    required this.current,
    required this.longest,
    this.lastDate,
  });

  factory DatingStreak.fromJson(Map<String, dynamic> json) {
    return DatingStreak(
      current: json['current'] ?? 0,
      longest: json['longest'] ?? 0,
      lastDate: json['lastDate'] != null 
          ? DateTime.parse(json['lastDate']) 
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'current': current,
      'longest': longest,
      'lastDate': lastDate?.toIso8601String(),
    };
  }
}

class PostComment {
  final String id;
  final String postId;
  final String userId;
  final String comment;
  final DateTime createdAt;
  final UserProfile? userProfile;

  PostComment({
    required this.id,
    required this.postId,
    required this.userId,
    required this.comment,
    required this.createdAt,
    this.userProfile,
  });

  factory PostComment.fromJson(Map<String, dynamic> json) {
    return PostComment(
      id: json['_id'] ?? json['id'] ?? '',
      postId: json['postId'] ?? '',
      userId: json['userId'] ?? '',
      comment: json['comment'] ?? '',
      createdAt: DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String()),
      userProfile: json['userProfile'] != null 
          ? UserProfile.fromJson(json['userProfile']) 
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'postId': postId,
      'userId': userId,
      'comment': comment,
      'createdAt': createdAt.toIso8601String(),
    };
  }
}

/// Model for pending approval posts (simplified structure from API)
class PendingApprovalPost {
  final String id;
  final UserProfile authorId;
  final String caption;
  final String dateType;
  final int experienceRating;
  final List<String> mediaUrls;
  final List<String> hashtags;
  final DateTime createdAt;
  final int hoursAgo;
  final bool needsApproval;
  final String authorName;
  final int mediaCount;

  PendingApprovalPost({
    required this.id,
    required this.authorId,
    required this.caption,
    required this.dateType,
    required this.experienceRating,
    required this.mediaUrls,
    required this.hashtags,
    required this.createdAt,
    required this.hoursAgo,
    required this.needsApproval,
    required this.authorName,
    required this.mediaCount,
  });

  factory PendingApprovalPost.fromJson(Map<String, dynamic> json) {
    return PendingApprovalPost(
      id: json['_id'] ?? '',
      authorId: UserProfile.fromJson(json['authorId'] ?? {}),
      caption: json['caption'] ?? '',
      dateType: json['dateType'] ?? '',
      experienceRating: json['experienceRating'] ?? 0,
      mediaUrls: List<String>.from(json['mediaUrls'] ?? []),
      hashtags: List<String>.from(json['hashtags'] ?? []),
      createdAt: DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String()),
      hoursAgo: json['hoursAgo'] ?? 0,
      needsApproval: json['needsApproval'] ?? true,
      authorName: json['authorName'] ?? '',
      mediaCount: json['mediaCount'] ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'authorId': authorId.toJson(),
      'caption': caption,
      'dateType': dateType,
      'experienceRating': experienceRating,
      'mediaUrls': mediaUrls,
      'hashtags': hashtags,
      'createdAt': createdAt.toIso8601String(),
      'hoursAgo': hoursAgo,
      'needsApproval': needsApproval,
      'authorName': authorName,
      'mediaCount': mediaCount,
    };
  }
}

/// Model for pending approvals summary
class PendingApprovalSummary {
  final int totalPending;
  final int oldestRequestHours;

  PendingApprovalSummary({
    required this.totalPending,
    required this.oldestRequestHours,
  });

  factory PendingApprovalSummary.fromJson(Map<String, dynamic> json) {
    return PendingApprovalSummary(
      totalPending: json['totalPending'] ?? 0,
      oldestRequestHours: json['oldestRequestHours'] ?? 0,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalPending': totalPending,
      'oldestRequestHours': oldestRequestHours,
    };
  }

  String get oldestRequestText {
    if (oldestRequestHours < 24) {
      return '$oldestRequestHours hours ago';
    } else {
      final days = (oldestRequestHours / 24).floor();
      return '$days ${days == 1 ? 'day' : 'days'} days ago';
    }
  }
}

class DatingPostComment {
  final String id;
  final String userId;
  final String content;
  final DateTime timestamp;
  final List<String> likes;
  final UserProfile? userProfile;

  DatingPostComment({
    required this.id,
    required this.userId,
    required this.content,
    required this.timestamp,
    required this.likes,
    this.userProfile,
  });

  factory DatingPostComment.fromJson(Map<String, dynamic> json) {
    // Handle different userId formats from API
    String userId;
    UserProfile? userProfile;
    
    final userIdField = json['userId'];
    if (userIdField is Map<String, dynamic>) {
      // Feed API format - userId is populated object
      userId = userIdField['_id'] ?? '';
      userProfile = UserProfile.fromJson(userIdField);
    } else {
      // User posts API format - userId is just string
      userId = userIdField?.toString() ?? '';
      userProfile = null;
    }

    return DatingPostComment(
      id: json['_id'] ?? '',
      userId: userId,
      content: json['content'] ?? '',
      timestamp: DateTime.parse(json['timestamp'] ?? DateTime.now().toIso8601String()),
      likes: List<String>.from(json['likes'] ?? []),
      userProfile: userProfile,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      '_id': id,
      'userId': userId,
      'content': content,
      'timestamp': timestamp.toIso8601String(),
      'likes': likes,
    };
  }

  int get likesCount => likes.length;
  
  String get timeAgo {
    final now = DateTime.now();
    final difference = now.difference(timestamp);
    
    if (difference.inMinutes < 1) {
      return 'Just now';
    } else if (difference.inMinutes < 60) {
      return '${difference.inMinutes}m';
    } else if (difference.inHours < 24) {
      return '${difference.inHours}h';
    } else if (difference.inDays < 7) {
      return '${difference.inDays}d';
    } else {
      return '${(difference.inDays / 7).floor()}w';
    }
  }
}