import 'user_model.dart';
import 'chat_model.dart';

/// Model for ninja chat requests (first message requests)
class NinjaChatRequest {
  final String id;
  final String fromUserId;
  final String toUserId;
  final String chatId;
  final String firstMessage;
  final String messageType;
  final String requestStatus; // 'pending', 'accepted', 'rejected'
  final DateTime requestedAt;
  final DateTime? respondedAt;
  final DateTime expiresAt;
  final bool isActive;
  
  // Media info for non-text messages
  final String? mediaUrl;
  final int? imageWidth;
  final int? imageHeight;
  final double? voiceDuration;
  final String? voiceFormat;
  
  // User info
  final UserModel? fromUser;
  final UserModel? toUser;

  const NinjaChatRequest({
    required this.id,
    required this.fromUserId,
    required this.toUserId,
    required this.chatId,
    required this.firstMessage,
    required this.messageType,
    required this.requestStatus,
    required this.requestedAt,
    this.respondedAt,
    required this.expiresAt,
    required this.isActive,
    this.mediaUrl,
    this.imageWidth,
    this.imageHeight,
    this.voiceDuration,
    this.voiceFormat,
    this.fromUser,
    this.toUser,
  });

  factory NinjaChatRequest.fromJson(Map<String, dynamic> json) {
    return NinjaChatRequest(
      id: json['_id']?.toString() ?? json['id']?.toString() ?? '',
      fromUserId: json['fromUserId']?.toString() ?? '',
      toUserId: json['toUserId']?.toString() ?? '',
      chatId: json['chatId']?.toString() ?? '',
      firstMessage: json['firstMessage']?.toString() ?? '',
      messageType: json['messageType']?.toString() ?? 'text',
      requestStatus: json['requestStatus']?.toString() ?? 'pending',
      requestedAt: _parseDateTime(json['requestedAt']),
      respondedAt: json['respondedAt'] != null 
          ? _parseDateTime(json['respondedAt']) 
          : null,
      expiresAt: _parseDateTime(json['expiresAt']),
      isActive: json['isActive'] ?? true,
      mediaUrl: json['mediaUrl']?.toString(),
      imageWidth: json['imageWidth']?.toInt(),
      imageHeight: json['imageHeight']?.toInt(),
      voiceDuration: json['voiceDuration']?.toDouble(),
      voiceFormat: json['voiceFormat']?.toString(),
      // Handle both old format and new API format
      fromUser: json['fromUser'] != null 
          ? UserModel.fromJson(json['fromUser']) 
          : json['otherUser'] != null 
              ? UserModel.fromJson(json['otherUser'])
              : null,
      toUser: json['toUser'] != null 
          ? UserModel.fromJson(json['toUser']) 
          : json['otherUser'] != null 
              ? UserModel.fromJson(json['otherUser'])
              : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'fromUserId': fromUserId,
      'toUserId': toUserId,
      'chatId': chatId,
      'firstMessage': firstMessage,
      'messageType': messageType,
      'requestStatus': requestStatus,
      'requestedAt': requestedAt.toIso8601String(),
      'respondedAt': respondedAt?.toIso8601String(),
      'expiresAt': expiresAt.toIso8601String(),
      'isActive': isActive,
      'mediaUrl': mediaUrl,
      'imageWidth': imageWidth,
      'imageHeight': imageHeight,
      'voiceDuration': voiceDuration,
      'voiceFormat': voiceFormat,
      'fromUser': fromUser?.toJson(),
      'toUser': toUser?.toJson(),
    };
  }

  bool get isExpired => DateTime.now().isAfter(expiresAt);
  bool get isPending => requestStatus == 'pending';
  bool get isAccepted => requestStatus == 'accepted';
  bool get isRejected => requestStatus == 'rejected';

  static DateTime _parseDateTime(dynamic dateValue) {
    if (dateValue == null) {
      return DateTime.now();
    }
    
    if (dateValue is String) {
      try {
        return DateTime.parse(dateValue);
      } catch (e) {
        return DateTime.now();
      }
    }
    
    if (dateValue is int) {
      return DateTime.fromMillisecondsSinceEpoch(dateValue);
    }
    
    if (dateValue is Map) {
      if (dateValue.containsKey('\$date')) {
        try {
          return DateTime.parse(dateValue['\$date']);
        } catch (e) {
          return DateTime.now();
        }
      }
    }
    
    return DateTime.now();
  }
}

/// Model for user profile reveal requests
class UserProfileReveal {
  final String id;
  final String userA;
  final String userB;
  final String revealStatus; // 'pending', 'revealed', 'rejected'
  final String requestedBy;
  final DateTime requestedAt;
  final DateTime? respondedAt;
  final String? respondedBy;
  final String mode; // 'ninja'
  final bool isActive;
  
  // User info
  final UserModel? userAInfo;
  final UserModel? userBInfo;
  final UserModel? requestedByUser;
  final UserModel? respondedByUser;

  const UserProfileReveal({
    required this.id,
    required this.userA,
    required this.userB,
    required this.revealStatus,
    required this.requestedBy,
    required this.requestedAt,
    this.respondedAt,
    this.respondedBy,
    required this.mode,
    required this.isActive,
    this.userAInfo,
    this.userBInfo,
    this.requestedByUser,
    this.respondedByUser,
  });

  factory UserProfileReveal.fromJson(Map<String, dynamic> json) {
    return UserProfileReveal(
      id: json['_id']?.toString() ?? json['id']?.toString() ?? '',
      userA: json['userA']?.toString() ?? '',
      userB: json['userB']?.toString() ?? '',
      revealStatus: json['revealStatus']?.toString() ?? 'pending',
      requestedBy: json['requestedBy']?.toString() ?? '',
      requestedAt: NinjaChatRequest._parseDateTime(json['requestedAt']),
      respondedAt: json['respondedAt'] != null 
          ? NinjaChatRequest._parseDateTime(json['respondedAt']) 
          : null,
      respondedBy: json['respondedBy']?.toString(),
      mode: json['mode']?.toString() ?? 'ninja',
      isActive: json['isActive'] ?? true,
      // Handle both old format and new API format
      userAInfo: json['userAInfo'] != null 
          ? UserModel.fromJson(json['userAInfo']) 
          : json['otherUser'] != null 
              ? UserModel.fromJson(json['otherUser'])
              : null,
      userBInfo: json['userBInfo'] != null 
          ? UserModel.fromJson(json['userBInfo']) 
          : json['otherUser'] != null 
              ? UserModel.fromJson(json['otherUser'])
              : null,
      requestedByUser: json['requestedByUser'] != null 
          ? UserModel.fromJson(json['requestedByUser']) 
          : json['otherUser'] != null 
              ? UserModel.fromJson(json['otherUser'])
              : null,
      respondedByUser: json['respondedByUser'] != null 
          ? UserModel.fromJson(json['respondedByUser']) 
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'userA': userA,
      'userB': userB,
      'revealStatus': revealStatus,
      'requestedBy': requestedBy,
      'requestedAt': requestedAt.toIso8601String(),
      'respondedAt': respondedAt?.toIso8601String(),
      'respondedBy': respondedBy,
      'mode': mode,
      'isActive': isActive,
      'userAInfo': userAInfo?.toJson(),
      'userBInfo': userBInfo?.toJson(),
      'requestedByUser': requestedByUser?.toJson(),
      'respondedByUser': respondedByUser?.toJson(),
    };
  }

  bool get isPending => revealStatus == 'pending';
  bool get isRevealed => revealStatus == 'revealed';
  bool get isRejected => revealStatus == 'rejected';
}

/// Response model for chat requests list
class NinjaChatRequestsResponse {
  final List<NinjaChatRequest> requests;
  final PaginationModel pagination;

  const NinjaChatRequestsResponse({
    required this.requests,
    required this.pagination,
  });

  factory NinjaChatRequestsResponse.fromJson(Map<String, dynamic> json) {
    return NinjaChatRequestsResponse(
      requests: (json['requests'] as List?)
          ?.map((req) => NinjaChatRequest.fromJson(req))
          .toList() ?? [],
      pagination: PaginationModel.fromJson(json['pagination'] ?? {}),
    );
  }
}

/// Response model for profile reveal requests list
class ProfileRevealRequestsResponse {
  final List<UserProfileReveal> requests;
  final PaginationModel pagination;

  const ProfileRevealRequestsResponse({
    required this.requests,
    required this.pagination,
  });

  factory ProfileRevealRequestsResponse.fromJson(Map<String, dynamic> json) {
    return ProfileRevealRequestsResponse(
      requests: (json['requests'] as List?)
          ?.map((req) => UserProfileReveal.fromJson(req))
          .toList() ?? [],
      pagination: PaginationModel.fromJson(json['pagination'] ?? {}),
    );
  }
}

