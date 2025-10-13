class NinjaChatMessage {
  final String id;
  final String? senderId;
  final String content;
  final String messageType;
  final DateTime timestamp;
  final String status;
  final bool isAnonymous;
  final NinjaChatUser? sender;

  const NinjaChatMessage({
    required this.id,
    this.senderId,
    required this.content,
    required this.messageType,
    required this.timestamp,
    required this.status,
    required this.isAnonymous,
    this.sender,
  });

  factory NinjaChatMessage.fromJson(Map<String, dynamic> json) {
    return NinjaChatMessage(
      id: json['_id'] ?? '',
      senderId: json['senderId'] is String ? json['senderId'] : null,
      content: json['content'] ?? '',
      messageType: json['messageType'] ?? 'text',
      timestamp: DateTime.parse(json['timestamp'] ?? DateTime.now().toIso8601String()),
      status: json['status'] ?? 'sent',
      isAnonymous: json['isAnonymous'] ?? true,
      sender: json['senderId'] is Map<String, dynamic> 
        ? NinjaChatUser.fromJson(json['senderId']) 
        : null,
    );
  }

  bool get isOwn => senderId != null;
}

class NinjaChatUser {
  final String id;
  final String name;
  final String? profilePicture;
  final String? anonymousName;

  const NinjaChatUser({
    required this.id,
    required this.name,
    this.profilePicture,
    this.anonymousName,
  });

  factory NinjaChatUser.fromJson(Map<String, dynamic> json) {
    return NinjaChatUser(
      id: json['_id'] ?? '',
      name: json['name'] ?? '',
      profilePicture: json['profilePicture'],
      anonymousName: json['ninjaProfile']?['anonymousName'],
    );
  }
}

class NinjaChat {
  final String id;
  final String? matchId;
  final bool profileSecretChat;
  final List<String> participants;
  final bool isRevealed;
  final bool timerActive;
  final DateTime? revealCountdown;
  final int anonymousMessages;
  final NinjaChatMessage? lastMessage;
  final bool isActive;
  final DateTime createdAt;
  final List<NinjaChatUser> participantUsers;

  const NinjaChat({
    required this.id,
    this.matchId,
    required this.profileSecretChat,
    required this.participants,
    required this.isRevealed,
    required this.timerActive,
    this.revealCountdown,
    required this.anonymousMessages,
    this.lastMessage,
    required this.isActive,
    required this.createdAt,
    this.participantUsers = const [],
  });

  factory NinjaChat.fromJson(Map<String, dynamic> json) {
    return NinjaChat(
      id: json['_id'] ?? '',
      matchId: json['matchId'],
      profileSecretChat: json['profileSecretChat'] ?? false,
      participants: List<String>.from(json['participants'] ?? []),
      isRevealed: json['isRevealed'] ?? false,
      timerActive: json['timerActive'] ?? false,
      revealCountdown: json['revealCountdown'] != null 
        ? DateTime.parse(json['revealCountdown']) 
        : null,
      anonymousMessages: json['anonymousMessages'] ?? 0,
      lastMessage: json['lastMessage'] != null 
        ? NinjaChatMessage.fromJson(json['lastMessage']) 
        : null,
      isActive: json['isActive'] ?? true,
      createdAt: DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String()),
      participantUsers: json['participants'] is List && json['participants'].isNotEmpty && json['participants'][0] is Map
        ? (json['participants'] as List).map((p) => NinjaChatUser.fromJson(p)).toList()
        : [],
    );
  }

  String get chatTitle {
    if (isRevealed && participantUsers.isNotEmpty) {
      return participantUsers.first.name;
    }
    
    if (profileSecretChat) {
      return 'Secret Chat 💌';
    }
    
    return 'Mystery Match';
  }

  String get chatSubtitle {
    if (timerActive && revealCountdown != null) {
      final timeLeft = revealCountdown!.difference(DateTime.now());
      final secondsLeft = timeLeft.inSeconds.clamp(0, double.infinity).toInt();
      return 'Reveal in ${secondsLeft}s';
    }
    
    if (profileSecretChat) {
      return 'Anonymous conversation';
    }
    
    return isRevealed ? 'Revealed' : 'Anonymous';
  }
}

class NinjaChatPagination {
  final int page;
  final int limit;
  final bool hasMore;

  const NinjaChatPagination({
    required this.page,
    required this.limit,
    required this.hasMore,
  });

  factory NinjaChatPagination.fromJson(Map<String, dynamic> json) {
    return NinjaChatPagination(
      page: json['page'] ?? 1,
      limit: json['limit'] ?? 50,
      hasMore: json['hasMore'] ?? false,
    );
  }
}

class NinjaChatResponse {
  final NinjaChat chat;
  final List<NinjaChatMessage> messages;
  final NinjaChatPagination pagination;

  const NinjaChatResponse({
    required this.chat,
    required this.messages,
    required this.pagination,
  });

  factory NinjaChatResponse.fromJson(Map<String, dynamic> json) {
    final data = json['data'] ?? json;
    
    return NinjaChatResponse(
      chat: NinjaChat.fromJson(data['chat'] ?? {}),
      messages: (data['messages'] as List?)
        ?.map((m) => NinjaChatMessage.fromJson(m))
        .toList() ?? [],
      pagination: NinjaChatPagination.fromJson(data['pagination'] ?? {}),
    );
  }
}