class BackdoorProfile {
  final String id;
  final String relationshipStatus;
  final List<String> intentTags;
  final String experienceLevel;
  final List<String> interests;
  final String encounterType;
  final String privacyLevel;
  final String pillowTalkLetter;
  final DateTime? lastActiveBackdoor;
  final BackdoorUser? user;
  final int compatibilityScore;
  final DateTime createdAt;

  BackdoorProfile({
    required this.id,
    required this.relationshipStatus,
    required this.intentTags,
    required this.experienceLevel,
    required this.interests,
    required this.encounterType,
    required this.privacyLevel,
    required this.pillowTalkLetter,
    this.lastActiveBackdoor,
    this.user,
    required this.compatibilityScore,
    required this.createdAt,
  });

  factory BackdoorProfile.fromJson(Map<String, dynamic> json) {
    return BackdoorProfile(
      id: json['_id'] ?? '',
      relationshipStatus: json['relationshipStatus'] ?? '',
      intentTags: List<String>.from(json['intentTags'] ?? []),
      experienceLevel: json['experienceLevel'] ?? '',
      interests: List<String>.from(json['interests'] ?? []),
      encounterType: json['encounterType'] ?? '',
      privacyLevel: json['privacyLevel'] ?? '',
      pillowTalkLetter: json['pillowTalkLetter'] ?? '',
      lastActiveBackdoor: json['lastActiveBackdoor'] != null 
          ? DateTime.parse(json['lastActiveBackdoor']) 
          : null,
      user: json['user'] != null ? BackdoorUser.fromJson(json['user']) : null,
      compatibilityScore: json['compatibilityScore'] ?? 0,
      createdAt: DateTime.parse(json['createdAt']),
    );
  }
}

class BackdoorUser {
  final int? age;

  BackdoorUser({
    this.age,
  });

  factory BackdoorUser.fromJson(Map<String, dynamic> json) {
    return BackdoorUser(
      age: json['age'],
    );
  }
}