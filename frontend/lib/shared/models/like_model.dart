import 'user_model.dart';

class LikeModel {
  final String id;
  final UserModel user;
  final DateTime likedAt;
  final bool isViewed;
  final bool isMutual; // If both users liked each other
  final String? message; // Optional message with the like

  LikeModel({
    required this.id,
    required this.user,
    required this.likedAt,
    this.isViewed = false,
    this.isMutual = false,
    this.message,
  });

  factory LikeModel.fromJson(Map<String, dynamic> json) {
    return LikeModel(
      id: json['id'] ?? json['_id'] ?? '',
      user: UserModel.fromJson(json['user'] ?? json['fromUser']),
      likedAt: DateTime.parse(json['likedAt'] ?? json['createdAt']),
      isViewed: json['isViewed'] ?? false,
      isMutual: json['isMutual'] ?? false,
      message: json['message'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'user': user.toJson(),
      'likedAt': likedAt.toIso8601String(),
      'isViewed': isViewed,
      'isMutual': isMutual,
      'message': message,
    };
  }

  LikeModel copyWith({
    String? id,
    UserModel? user,
    DateTime? likedAt,
    bool? isViewed,
    bool? isMutual,
    String? message,
  }) {
    return LikeModel(
      id: id ?? this.id,
      user: user ?? this.user,
      likedAt: likedAt ?? this.likedAt,
      isViewed: isViewed ?? this.isViewed,
      isMutual: isMutual ?? this.isMutual,
      message: message ?? this.message,
    );
  }
}

class LikesResponse {
  final List<LikeModel> likes;
  final int totalCount;
  final int unviewedCount;
  final bool hasMore;
  final int currentPage;

  LikesResponse({
    required this.likes,
    required this.totalCount,
    required this.unviewedCount,
    required this.hasMore,
    required this.currentPage,
  });

  factory LikesResponse.fromJson(Map<String, dynamic> json) {
    return LikesResponse(
      likes: (json['likes'] as List?)
          ?.map((like) => LikeModel.fromJson(like))
          .toList() ?? [],
      totalCount: json['totalCount'] ?? 0,
      unviewedCount: json['unviewedCount'] ?? 0,
      hasMore: json['hasMore'] ?? false,
      currentPage: json['currentPage'] ?? 1,
    );
  }
}
