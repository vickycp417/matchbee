import 'user_model.dart';

class SwipeHistoryModel {
  final String id;
  final UserModel targetUser;
  final String swipeType; // 'like' or 'pass'
  final DateTime swipedAt;
  final bool isMatch;
  final bool canUndo;

  SwipeHistoryModel({
    required this.id,
    required this.targetUser,
    required this.swipeType,
    required this.swipedAt,
    required this.isMatch,
    required this.canUndo,
  });

  factory SwipeHistoryModel.fromJson(Map<String, dynamic> json) {
    return SwipeHistoryModel(
      id: json['id'] ?? json['_id'] ?? '',
      targetUser: UserModel.fromJson(json['targetUser'] ?? json['user']),
      swipeType: json['swipeType'] ?? 'pass',
      swipedAt: DateTime.parse(json['swipedAt'] ?? json['createdAt']),
      isMatch: json['isMatch'] ?? false,
      canUndo: json['canUndo'] ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'targetUser': targetUser.toJson(),
      'swipeType': swipeType,
      'swipedAt': swipedAt.toIso8601String(),
      'isMatch': isMatch,
      'canUndo': canUndo,
    };
  }
}

class SwipeHistoryResponse {
  final List<SwipeHistoryModel> swipes;
  final int totalCount;
  final bool hasMore;
  final int currentPage;

  SwipeHistoryResponse({
    required this.swipes,
    required this.totalCount,
    required this.hasMore,
    required this.currentPage,
  });

  factory SwipeHistoryResponse.fromJson(Map<String, dynamic> json) {
    return SwipeHistoryResponse(
      swipes: (json['swipes'] as List?)
          ?.map((swipe) => SwipeHistoryModel.fromJson(swipe))
          .toList() ?? [],
      totalCount: json['totalCount'] ?? 0,
      hasMore: json['hasMore'] ?? false,
      currentPage: json['currentPage'] ?? 1,
    );
  }
}
