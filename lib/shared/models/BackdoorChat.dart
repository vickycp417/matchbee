class BackdoorChat {
  final String id;
  final String matchId;
  final bool encryptionEnabled;
  final bool screenshotProtection;
  final bool autoDeleteMessages;
  final int messageRetentionDays;
  final bool ghostMode;
  final BackdoorChatParticipant? participant;
  final BackdoorLastMessage? lastMessage;
  final DateTime updatedAt;

  BackdoorChat({
    required this.id,
    required this.matchId,
    required this.encryptionEnabled,
    required this.screenshotProtection,
    required this.autoDeleteMessages,
    required this.messageRetentionDays,
    required this.ghostMode,
    this.participant,
    this.lastMessage,
    required this.updatedAt,
  });

  factory BackdoorChat.fromJson(Map<String, dynamic> json) {
    return BackdoorChat(
      id: json['_id'] ?? '',
      matchId: json['matchId'] ?? '',
      encryptionEnabled: json['encryptionEnabled'] ?? false,
      screenshotProtection: json['screenshotProtection'] ?? false,
      autoDeleteMessages: json['autoDeleteMessages'] ?? false,
      messageRetentionDays: json['messageRetentionDays'] ?? 7,
      ghostMode: json['ghostMode'] ?? false,
      participant: json['participant'] != null
          ? BackdoorChatParticipant.fromJson(json['participant'])
          : null,
      lastMessage: json['lastMessage'] != null
          ? BackdoorLastMessage.fromJson(json['lastMessage'])
          : null,
      updatedAt: DateTime.parse(json['updatedAt']),
    );
  }
}

class BackdoorChatParticipant {
  final String id;
  final int? age;

  BackdoorChatParticipant({
    required this.id,
    this.age,
  });

  factory BackdoorChatParticipant.fromJson(Map<String, dynamic> json) {
    return BackdoorChatParticipant(
      id: json['id'] ?? '',
      age: json['age'],
    );
  }
}

class BackdoorLastMessage {
  final DateTime timestamp;
  final bool hasContent;

  BackdoorLastMessage({
    required this.timestamp,
    required this.hasContent,
  });

  factory BackdoorLastMessage.fromJson(Map<String, dynamic> json) {
    return BackdoorLastMessage(
      timestamp: DateTime.parse(json['timestamp']),
      hasContent: json['hasContent'] ?? false,
    );
  }
}