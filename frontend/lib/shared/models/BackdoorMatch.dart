class BackdoorMatch {
  final String id;
  final String matchId;
  final bool encryptedMatch;
  final bool ghostMode;
  final CompatibilityScores? compatibilityScores;
  final DateTime? autoExpire;
  final DateTime? lastInteraction;
  final DateTime createdAt;
  final BackdoorMatchUser? otherUser;

  BackdoorMatch({
    required this.id,
    required this.matchId,
    required this.encryptedMatch,
    required this.ghostMode,
    this.compatibilityScores,
    this.autoExpire,
    this.lastInteraction,
    required this.createdAt,
    this.otherUser,
  });

  factory BackdoorMatch.fromJson(Map<String, dynamic> json) {
    return BackdoorMatch(
      id: json['_id'] ?? '',
      matchId: json['matchId'] ?? '',
      encryptedMatch: json['encryptedMatch'] ?? false,
      ghostMode: json['ghostMode'] ?? false,
      compatibilityScores: json['compatibilityScores'] != null
          ? CompatibilityScores.fromJson(json['compatibilityScores'])
          : null,
      autoExpire: json['autoExpire'] != null
          ? DateTime.parse(json['autoExpire'])
          : null,
      lastInteraction: json['lastInteraction'] != null
          ? DateTime.parse(json['lastInteraction'])
          : null,
      createdAt: DateTime.parse(json['createdAt']),
      otherUser: json['otherUser'] != null
          ? BackdoorMatchUser.fromJson(json['otherUser'])
          : null,
    );
  }
}

class CompatibilityScores {
  final int sexual;
  final int discretion;
  final int intent;

  CompatibilityScores({
    required this.sexual,
    required this.discretion,
    required this.intent,
  });

  factory CompatibilityScores.fromJson(Map<String, dynamic> json) {
    return CompatibilityScores(
      sexual: json['sexual'] ?? 0,
      discretion: json['discretion'] ?? 0,
      intent: json['intent'] ?? 0,
    );
  }
}

class BackdoorMatchUser {
  final String id;
  final int? age;

  BackdoorMatchUser({
    required this.id,
    this.age,
  });

  factory BackdoorMatchUser.fromJson(Map<String, dynamic> json) {
    return BackdoorMatchUser(
      id: json['id'] ?? '',
      age: json['age'],
    );
  }
}