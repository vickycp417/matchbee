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
      targetUser: UserModel.fromJson(json['targetUserId'] ?? json['targetUser'] ?? json['user']),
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
    // Handle different API response structures
    List<dynamic> swipesList = [];
    
    if (json.containsKey('swipes')) {
      swipesList = json['swipes'] as List? ?? [];
    } else if (json.containsKey('data') && json['data'] is List) {
      swipesList = json['data'] as List? ?? [];
    } else if (json.containsKey('history')) {
      swipesList = json['history'] as List? ?? [];
    }
    
    // Handle pagination data
    Map<String, dynamic> pagination = {};
    if (json.containsKey('pagination')) {
      pagination = json['pagination'] as Map<String, dynamic>? ?? {};
    }
    
    return SwipeHistoryResponse(
      swipes: swipesList
          .map((swipe) {
            try {
              if (swipe is Map<String, dynamic>) {
                return SwipeHistoryModel.fromJson(swipe);
              }
              return null;
            } catch (e) {
              print('Error parsing swipe history item: $e');
              return null;
            }
          })
          .where((swipe) => swipe != null)
          .cast<SwipeHistoryModel>()
          .toList(),
      totalCount: pagination['total'] ?? json['totalCount'] ?? 0,
      hasMore: pagination['hasMore'] ?? json['hasMore'] ?? false,
      currentPage: pagination['page'] ?? json['currentPage'] ?? 1,
    );
  }
}
