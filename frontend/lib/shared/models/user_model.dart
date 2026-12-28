class UserModel {
  final String id;
  final String email;
  final String name;
  final String? dateOfBirth;
  final String? bio;
  final List<String> interests;
  final String? gender;
  final List<String> profilePictures;
  final LocationModel? location;
  final int profileScore;
  final DateTime? lastActive;
  final bool isOnline;
  final String? height;
  final String? weight;
  final String? hometown;
  final String? job;
  final String? education;
  final String? exercise;
  final String? drinking;
  final String? smoking;
  final List<String> lookingFor;
  final String? kids;
  final String? zodiac;
  final String? religion;
  final bool faceMatching;
  final String profileStatus;
  final Map<String, dynamic>? modeProfile;
  final double? distance;
  final int? aiMatchScore;
  final List<String> matchReasons;

  UserModel({
    required this.id,
    required this.email,
    required this.name,
    this.dateOfBirth,
    this.bio,
    this.interests = const [],
    this.gender,
    this.profilePictures = const [],
    this.location,
    this.profileScore = 0,
    this.lastActive,
    this.isOnline = false,
    this.height,
    this.weight,
    this.hometown,
    this.job,
    this.education,
    this.exercise,
    this.drinking,
    this.smoking,
    this.lookingFor = const [],
    this.kids,
    this.zodiac,
    this.religion,
    this.faceMatching = false,
    this.profileStatus = 'pending',
    this.modeProfile,
    this.distance,
    this.aiMatchScore,
    this.matchReasons = const [],
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final rawAiScore = json['aiScore'] ?? json['score'];
    final aiScore =
        rawAiScore is num
            ? (rawAiScore <= 1 ? rawAiScore * 100 : rawAiScore)
                .clamp(0, 100)
                .round()
            : null;
    final rawMatchReasons = json['matchReasons'] ?? json['reasons'];

    return UserModel(
      id: json['id'] ?? json['_id'] ?? '',
      email: json['email'] ?? '',
      name: json['name'] ?? '',
      dateOfBirth: json['dateOfBirth'],
      bio: json['bio'],
      interests: List<String>.from(json['interests'] ?? []),
      gender: json['gender'],
      profilePictures: List<String>.from(json['profilePictures'] ?? []),
      location:
          json['location'] != null
              ? LocationModel.fromJson(json['location'])
              : null,
      profileScore: json['profileScore'] ?? 0,
      lastActive:
          json['lastActive'] != null
              ? DateTime.parse(json['lastActive'])
              : null,
      isOnline: json['isOnline'] ?? false,
      height: json['height'],
      weight: json['weight'],
      hometown: json['hometown'],
      job: json['job'],
      education: json['education'],
      exercise: json['exercise'],
      drinking: json['drinking'],
      smoking: json['smoking'],
      lookingFor: List<String>.from(json['lookingFor'] ?? []),
      kids: json['kids'],
      zodiac: json['zodiac'],
      religion: json['religion'],
      faceMatching: json['faceMatching'] ?? false,
      profileStatus: json['profileStatus'] ?? 'pending',
      modeProfile: json['modeProfile'],
      distance: json['distance']?.toDouble(),
      aiMatchScore: aiScore,
      matchReasons:
          rawMatchReasons is List
              ? rawMatchReasons.whereType<String>().toList(growable: false)
              : const [],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'name': name,
      'dateOfBirth': dateOfBirth,
      'bio': bio,
      'interests': interests,
      'gender': gender,
      'profilePictures': profilePictures,
      'location': location?.toJson(),
      'profileScore': profileScore,
      'lastActive': lastActive?.toIso8601String(),
      'isOnline': isOnline,
      'height': height,
      'weight': weight,
      'hometown': hometown,
      'job': job,
      'education': education,
      'exercise': exercise,
      'drinking': drinking,
      'smoking': smoking,
      'lookingFor': lookingFor,
      'kids': kids,
      'zodiac': zodiac,
      'religion': religion,
      'faceMatching': faceMatching,
      'profileStatus': profileStatus,
      'modeProfile': modeProfile,
      'distance': distance,
      'aiScore': aiMatchScore,
      'matchReasons': matchReasons,
    };
  }

  UserModel copyWith({
    String? id,
    String? email,
    String? name,
    String? dateOfBirth,
    String? bio,
    List<String>? interests,
    String? gender,
    List<String>? profilePictures,
    LocationModel? location,
    int? profileScore,
    DateTime? lastActive,
    bool? isOnline,
    String? height,
    String? weight,
    String? hometown,
    String? job,
    String? education,
    String? exercise,
    String? drinking,
    String? smoking,
    List<String>? lookingFor,
    String? kids,
    String? zodiac,
    String? religion,
    bool? faceMatching,
    String? profileStatus,
    Map<String, dynamic>? modeProfile,
    double? distance,
    int? aiMatchScore,
    List<String>? matchReasons,
  }) {
    return UserModel(
      id: id ?? this.id,
      email: email ?? this.email,
      name: name ?? this.name,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      bio: bio ?? this.bio,
      interests: interests ?? this.interests,
      gender: gender ?? this.gender,
      profilePictures: profilePictures ?? this.profilePictures,
      location: location ?? this.location,
      profileScore: profileScore ?? this.profileScore,
      lastActive: lastActive ?? this.lastActive,
      isOnline: isOnline ?? this.isOnline,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      hometown: hometown ?? this.hometown,
      job: job ?? this.job,
      education: education ?? this.education,
      exercise: exercise ?? this.exercise,
      drinking: drinking ?? this.drinking,
      smoking: smoking ?? this.smoking,
      lookingFor: lookingFor ?? this.lookingFor,
      kids: kids ?? this.kids,
      zodiac: zodiac ?? this.zodiac,
      religion: religion ?? this.religion,
      faceMatching: faceMatching ?? this.faceMatching,
      profileStatus: profileStatus ?? this.profileStatus,
      modeProfile: modeProfile ?? this.modeProfile,
      distance: distance ?? this.distance,
      aiMatchScore: aiMatchScore ?? this.aiMatchScore,
      matchReasons: matchReasons ?? this.matchReasons,
    );
  }

  int get age {
    if (dateOfBirth == null) return 0;
    final birthDate = DateTime.parse(dateOfBirth!);
    final today = DateTime.now();
    int age = today.year - birthDate.year;
    if (today.month < birthDate.month ||
        (today.month == birthDate.month && today.day < birthDate.day)) {
      age--;
    }
    return age;
  }
}

class LocationModel {
  final String type;
  final List<double> coordinates; // [longitude, latitude]

  LocationModel({required this.type, required this.coordinates});

  factory LocationModel.fromJson(Map<String, dynamic> json) {
    return LocationModel(
      type: json['type'] ?? 'Point',
      coordinates: List<double>.from(json['coordinates'] ?? []),
    );
  }

  Map<String, dynamic> toJson() {
    return {'type': type, 'coordinates': coordinates};
  }

  double get longitude => coordinates.isNotEmpty ? coordinates[0] : 0.0;
  double get latitude => coordinates.length > 1 ? coordinates[1] : 0.0;
}
