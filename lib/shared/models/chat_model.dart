
// Import the UserModel
import 'user_model.dart';


class ChatModel {
  final String id;
  final String matchId;
  final List<String> participants;
  final MessageModel? lastMessage;
  final bool isActive;
  final DateTime createdAt;
  final int unreadCount;
  final DateTime updatedAt;
  final UserModel? participant; // The other user in the chat
  final String mode; // Chat mode: 'swipeSizzle', 'ninja', 'backdoor', 'roam'
  
  // Ninja mode properties
  final bool chatAccepted; // For ninja mode - whether chat has been accepted
  final DateTime? chatAcceptedAt; // When the chat was accepted
  
  // Legacy secret chat properties (for backward compatibility)
  final bool isSecretChat;
  final String? secretChatType;
  final Map<String, dynamic>? anonymousParticipant;

  ChatModel({
    required this.id,
    required this.matchId,
    required this.participants,
    this.lastMessage,
    this.isActive = true,
    required this.createdAt,
    this.unreadCount = 0,
    required this.updatedAt,
    this.participant,
    this.mode = 'swipeSizzle',
    this.chatAccepted = true, // Default to true for non-ninja chats
    this.chatAcceptedAt,
    this.isSecretChat = false,
    this.secretChatType,
    this.anonymousParticipant,
  });

  factory ChatModel.fromJson(Map<String, dynamic> json) {
    // Handle both 'id' and '_id' fields
    final id = json['id']?.toString() ?? json['_id']?.toString() ?? '';
    
    // Extract participant user IDs from the participants array
    List<String> participantIds = [];
    UserModel? otherParticipant;
    
    if (json['participants'] is List) {
      final participants = json['participants'] as List;
      for (var participant in participants) {
        if (participant is Map<String, dynamic>) {
          final participantId = participant['_id']?.toString() ?? participant['id']?.toString() ?? '';
          if (participantId.isNotEmpty) {
            participantIds.add(participantId);
          }
          // Store the first participant as the other user (we'll improve this logic later)
          if (otherParticipant == null) {
            try {
              otherParticipant = UserModel.fromJson(participant);
            } catch (e) {
              // Silently handle parsing errors for participants
            }
          }
        } else if (participant is String) {
          participantIds.add(participant);
        }
      }
    }
    
    // Try to get participant from multiple possible fields
    UserModel? participant;
    if (json['participant'] != null) {
      try {
        participant = UserModel.fromJson(json['participant']);
      } catch (e) {
        // Silently handle parsing errors
      }
    } else if (json['otherUser'] != null) {
      // API returns 'otherUser' instead of 'participant'
      try {
        participant = UserModel.fromJson(json['otherUser']);
      } catch (e) {
        // Silently handle parsing errors
      }
    } else {
      participant = otherParticipant;
    }
    
    return ChatModel(
      id: id,
      matchId: json['matchId']?.toString() ?? '',
      participants: participantIds,
      lastMessage: json['lastMessage'] != null 
          ? MessageModel.fromJson(json['lastMessage']) 
          : null,
      isActive: json['isActive'] ?? true,
      createdAt: _parseDateTime(json['createdAt']),
      unreadCount: json['unreadCount'] ?? 0,
      updatedAt: _parseDateTime(json['updatedAt']),
      participant: participant,
      mode: json['mode']?.toString() ?? 'swipeSizzle',
      chatAccepted: json['chatAccepted'] ?? true,
      chatAcceptedAt: json['chatAcceptedAt'] != null 
          ? _parseDateTime(json['chatAcceptedAt']) 
          : null,
      isSecretChat: json['type'] == 'profile_secret' || json['isSecretChat'] == true,
      secretChatType: json['type']?.toString(),
      anonymousParticipant: json['participant'] as Map<String, dynamic>?,
    );
  }
  
  static DateTime _parseDateTime(dynamic dateValue) {
    if (dateValue == null) {
      return DateTime.now();
    }
    
    if (dateValue is String) {
      try {
        return DateTime.parse(dateValue);
      } catch (e) {
        // Return current time as fallback for invalid date strings
        return DateTime.now();
      }
    }
    
    if (dateValue is int) {
      // Assume it's a timestamp in milliseconds
      return DateTime.fromMillisecondsSinceEpoch(dateValue);
    }
    
    if (dateValue is Map) {
      // Handle MongoDB date format like { "$date": "2023-..." }
      if (dateValue.containsKey('\$date')) {
        try {
          return DateTime.parse(dateValue['\$date']);
        } catch (e) {
          // Return current time as fallback for invalid MongoDB dates
          return DateTime.now();
        }
      }
    }
    
    // Unknown date format, return current time as fallback
    return DateTime.now();
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'matchId': matchId,
      'participants': participants,
      'lastMessage': lastMessage?.toJson(),
      'isActive': isActive,
      'createdAt': createdAt.toIso8601String(),
      'unreadCount': unreadCount,
      'updatedAt': updatedAt.toIso8601String(),
      'participant': participant?.toJson(),
      'mode': mode,
      'chatAccepted': chatAccepted,
      'chatAcceptedAt': chatAcceptedAt?.toIso8601String(),
      'isSecretChat': isSecretChat,
      'secretChatType': secretChatType,
      'anonymousParticipant': anonymousParticipant,
    };
  }
}

class MessageModel {
  final String id;
  final String senderId;
  final UserModel? sender; // Add sender user object
  final String content;
  final String messageType;
  final DateTime timestamp;
  final String status; // 'sent', 'delivered', 'seen'
  final bool isAISuggestion;
  
  // Media metadata fields
  final String? mediaUrl;
  final String? mediaPublicId;
  final int? imageWidth;
  final int? imageHeight;
  final double? voiceDuration;
  final String? voiceFormat;

  MessageModel({
    required this.id,
    required this.senderId,
    this.sender,
    required this.content,
    this.messageType = 'text',
    required this.timestamp,
    this.status = 'sent',
    this.isAISuggestion = false,
    this.mediaUrl,
    this.mediaPublicId,
    this.imageWidth,
    this.imageHeight,
    this.voiceDuration,
    this.voiceFormat,
  });

  factory MessageModel.fromJson(Map<String, dynamic> json) {
    // Handle senderId - it can be a string or an object
    String senderId = '';
    UserModel? sender;
    
    if (json['senderId'] is Map<String, dynamic>) {
      // senderId is a user object
      final senderData = json['senderId'] as Map<String, dynamic>;
      senderId = senderData['_id']?.toString() ?? senderData['id']?.toString() ?? '';
      try {
        sender = UserModel.fromJson(senderData);
      } catch (e) {
        // Silently handle sender parsing errors
      }
    } else {
      // senderId is just a string
      senderId = json['senderId']?.toString() ?? '';
    }
    
    return MessageModel(
      id: json['id']?.toString() ?? json['_id']?.toString() ?? '',
      senderId: senderId,
      sender: sender,
      content: json['content']?.toString() ?? '',
      messageType: json['messageType']?.toString() ?? 'text',
      timestamp: ChatModel._parseDateTime(json['timestamp']),
      status: json['status']?.toString() ?? 'sent',
      isAISuggestion: json['isAISuggestion'] ?? false,
      mediaUrl: json['mediaUrl']?.toString(),
      mediaPublicId: json['mediaPublicId']?.toString(),
      imageWidth: json['imageWidth']?.toInt(),
      imageHeight: json['imageHeight']?.toInt(),
      voiceDuration: json['voiceDuration']?.toDouble(),
      voiceFormat: json['voiceFormat']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'senderId': senderId,
      'sender': sender?.toJson(),
      'content': content,
      'messageType': messageType,
      'timestamp': timestamp.toIso8601String(),
      'status': status,
      'isAISuggestion': isAISuggestion,
      'mediaUrl': mediaUrl,
      'mediaPublicId': mediaPublicId,
      'imageWidth': imageWidth,
      'imageHeight': imageHeight,
      'voiceDuration': voiceDuration,
      'voiceFormat': voiceFormat,
    };
  }

  MessageModel copyWith({
    String? id,
    String? senderId,
    UserModel? sender,
    String? content,
    String? messageType,
    DateTime? timestamp,
    String? status,
    bool? isAISuggestion,
    String? mediaUrl,
    String? mediaPublicId,
    int? imageWidth,
    int? imageHeight,
    double? voiceDuration,
    String? voiceFormat,
  }) {
    return MessageModel(
      id: id ?? this.id,
      senderId: senderId ?? this.senderId,
      sender: sender ?? this.sender,
      content: content ?? this.content,
      messageType: messageType ?? this.messageType,
      timestamp: timestamp ?? this.timestamp,
      status: status ?? this.status,
      isAISuggestion: isAISuggestion ?? this.isAISuggestion,
      mediaUrl: mediaUrl ?? this.mediaUrl,
      mediaPublicId: mediaPublicId ?? this.mediaPublicId,
      imageWidth: imageWidth ?? this.imageWidth,
      imageHeight: imageHeight ?? this.imageHeight,
      voiceDuration: voiceDuration ?? this.voiceDuration,
      voiceFormat: voiceFormat ?? this.voiceFormat,
    );
  }
}

class AISuggestionModel {
  final List<String> suggestions;
  final String mood;
  final String originalPrompt;

  AISuggestionModel({
    required this.suggestions,
    required this.mood,
    required this.originalPrompt,
  });

  factory AISuggestionModel.fromJson(Map<String, dynamic> json) {
    return AISuggestionModel(
      suggestions: List<String>.from(json['suggestions'] ?? []),
      mood: json['mood'] ?? '',
      originalPrompt: json['originalPrompt'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'suggestions': suggestions,
      'mood': mood,
      'originalPrompt': originalPrompt,
    };
  }
}

class AIEmojiModel {
  final String emoji;
  final String mood;
  final String tone;
  final String example;

  AIEmojiModel({
    required this.emoji,
    required this.mood,
    required this.tone,
    required this.example,
  });

  factory AIEmojiModel.fromJson(Map<String, dynamic> json) {
    return AIEmojiModel(
      emoji: json['emoji'] ?? '',
      mood: json['mood'] ?? '',
      tone: json['tone'] ?? '',
      example: json['example'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'emoji': emoji,
      'mood': mood,
      'tone': tone,
      'example': example,
    };
  }
}

class ChatHistoryResponse {
  final List<MessageModel> messages;
  final PaginationModel pagination;
  final List<UserModel> participants;

  ChatHistoryResponse({
    required this.messages,
    required this.pagination,
    required this.participants,
  });

  factory ChatHistoryResponse.fromJson(Map<String, dynamic> json) {
    return ChatHistoryResponse(
      messages: (json['messages'] as List?)
          ?.map((msg) => MessageModel.fromJson(msg))
          .toList() ?? [],
      pagination: PaginationModel.fromJson(json['pagination'] ?? {}),
      participants: (json['participants'] as List?)
          ?.map((user) => UserModel.fromJson(user))
          .toList() ?? [],
    );
  }
}

class PaginationModel {
  final int page;
  final int limit;
  final int total;
  final bool hasMore;

  PaginationModel({
    required this.page,
    required this.limit,
    required this.total,
    required this.hasMore,
  });

  factory PaginationModel.fromJson(Map<String, dynamic> json) {
    return PaginationModel(
      page: json['page'] ?? 1,
      limit: json['limit'] ?? 20,
      total: json['total'] ?? 0,
      hasMore: json['hasMore'] ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'page': page,
      'limit': limit,
      'total': total,
      'hasMore': hasMore,
    };
  }
}

