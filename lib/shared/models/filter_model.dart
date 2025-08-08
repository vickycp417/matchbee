class FilterModel {
  final String id;
  final String userId;
  final String? gender;
  final AgeRange? ageRange;
  final DistanceRange? distanceRange;
  final HeightRange? heightRange;
  final List<String> interests;
  final String? exercise;
  final String? drinking;
  final String? smoking;
  final String? lookingFor;
  final String? kids;
  final bool nearbyOnly;
  final LandmarkFeatures? landmarkFeatures;

  FilterModel({
    required this.id,
    required this.userId,
    this.gender,
    this.ageRange,
    this.distanceRange,
    this.heightRange,
    this.interests = const [],
    this.exercise,
    this.drinking,
    this.smoking,
    this.lookingFor,
    this.kids,
    this.nearbyOnly = false,
    this.landmarkFeatures,
  });

  factory FilterModel.fromJson(Map<String, dynamic> json) {
    return FilterModel(
      id: json['id'] ?? '',
      userId: json['userId'] ?? '',
      gender: json['gender'],
      ageRange: json['ageRange'] != null ? AgeRange.fromJson(json['ageRange']) : null,
      distanceRange: json['distanceRange'] != null ? DistanceRange.fromJson(json['distanceRange']) : null,
      heightRange: json['heightRange'] != null ? HeightRange.fromJson(json['heightRange']) : null,
      interests: List<String>.from(json['interests'] ?? []),
      exercise: json['exercise'],
      drinking: json['drinking'],
      smoking: json['smoking'],
      lookingFor: json['lookingFor'],
      kids: json['kids'],
      nearbyOnly: json['nearbyOnly'] ?? false,
      landmarkFeatures: json['landmarkFeatures'] != null 
          ? LandmarkFeatures.fromJson(json['landmarkFeatures']) 
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'userId': userId,
      'gender': gender,
      'ageRange': ageRange?.toJson(),
      'distanceRange': distanceRange?.toJson(),
      'heightRange': heightRange?.toJson(),
      'interests': interests,
      'exercise': exercise,
      'drinking': drinking,
      'smoking': smoking,
      'lookingFor': lookingFor,
      'kids': kids,
      'nearbyOnly': nearbyOnly,
      'landmarkFeatures': landmarkFeatures?.toJson(),
    };
  }

  FilterModel copyWith({
    String? id,
    String? userId,
    String? gender,
    AgeRange? ageRange,
    DistanceRange? distanceRange,
    HeightRange? heightRange,
    List<String>? interests,
    String? exercise,
    String? drinking,
    String? smoking,
    String? lookingFor,
    String? kids,
    bool? nearbyOnly,
    LandmarkFeatures? landmarkFeatures,
  }) {
    return FilterModel(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      gender: gender ?? this.gender,
      ageRange: ageRange ?? this.ageRange,
      distanceRange: distanceRange ?? this.distanceRange,
      heightRange: heightRange ?? this.heightRange,
      interests: interests ?? this.interests,
      exercise: exercise ?? this.exercise,
      drinking: drinking ?? this.drinking,
      smoking: smoking ?? this.smoking,
      lookingFor: lookingFor ?? this.lookingFor,
      kids: kids ?? this.kids,
      nearbyOnly: nearbyOnly ?? this.nearbyOnly,
      landmarkFeatures: landmarkFeatures ?? this.landmarkFeatures,
    );
  }
}

class AgeRange {
  final int min;
  final int max;

  AgeRange({
    required this.min,
    required this.max,
  });

  factory AgeRange.fromJson(Map<String, dynamic> json) {
    return AgeRange(
      min: json['min'] ?? 18,
      max: json['max'] ?? 99,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'min': min,
      'max': max,
    };
  }
}

class DistanceRange {
  final int min;
  final int max;

  DistanceRange({
    required this.min,
    required this.max,
  });

  factory DistanceRange.fromJson(Map<String, dynamic> json) {
    return DistanceRange(
      min: json['min'] ?? 1,
      max: json['max'] ?? 100,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'min': min,
      'max': max,
    };
  }
}

class HeightRange {
  final int min;
  final int max;

  HeightRange({
    required this.min,
    required this.max,
  });

  factory HeightRange.fromJson(Map<String, dynamic> json) {
    return HeightRange(
      min: json['min'] ?? 140,
      max: json['max'] ?? 220,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'min': min,
      'max': max,
    };
  }
}

class LandmarkFeatures {
  final String? faceShape;
  final String? eyeColor;

  LandmarkFeatures({
    this.faceShape,
    this.eyeColor,
  });

  factory LandmarkFeatures.fromJson(Map<String, dynamic> json) {
    return LandmarkFeatures(
      faceShape: json['faceShape'],
      eyeColor: json['eyeColor'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'faceShape': faceShape,
      'eyeColor': eyeColor,
    };
  }
}
