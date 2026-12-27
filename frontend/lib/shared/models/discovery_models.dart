class DiscoveryResponse {
  final String message;
  final List<DiscoveryCategory> categories;
  final DiscoverySummary summary;
  final int totalMatches;
  final List<String> personalizedOrder;

  DiscoveryResponse({
    required this.message,
    required this.categories,
    required this.summary,
    this.totalMatches = 0,
    this.personalizedOrder = const [],
  });

  factory DiscoveryResponse.fromJson(Map<String, dynamic> json) {
    // Handle both Map and List formats for categories
    List<DiscoveryCategory> categoriesList = [];
    final categoriesData = json['categories'];
    final recommendationsData = json['recommendations'] as List?;

    if (categoriesData is List) {
      // New backend format: categories is a list with separate recommendations
      categoriesList = categoriesData.map((cat) {
        final categoryId = cat['id'] as String?;
        // Filter recommendations by category
        final categoryMatches = recommendationsData
                ?.where((rec) => rec['categoryId'] == categoryId)
                .map((rec) => DiscoveryMatch.fromJsonNew(rec))
                .toList() ??
            [];

        return DiscoveryCategory.fromJsonNew(cat, categoryMatches);
      }).toList();
    } else if (categoriesData is Map<String, dynamic>) {
      // Old format: categories is a map
      final oldCategories = DiscoveryCategories.fromJson(categoriesData);
      categoriesList = oldCategories.allCategories;
    }

    return DiscoveryResponse(
      message: json['message'] ?? '',
      categories: categoriesList,
      summary: DiscoverySummary.fromJson(json['summary'] ?? {}),
      totalMatches: json['totalMatches'] ?? recommendationsData?.length ?? 0,
      personalizedOrder: List<String>.from(json['personalizedOrder'] ?? []),
    );
  }
}

class DiscoveryCategories {
  final DiscoveryCategory? interestBased;
  final DiscoveryCategory? lookingForBased;
  final DiscoveryCategory? lifestyleBased;
  final DiscoveryCategory? zodiacBased;
  final DiscoveryCategory? perfectMatch;

  DiscoveryCategories({
    this.interestBased,
    this.lookingForBased,
    this.lifestyleBased,
    this.zodiacBased,
    this.perfectMatch,
  });

  factory DiscoveryCategories.fromJson(Map<String, dynamic> json) {
    return DiscoveryCategories(
      interestBased:
          json['interestBased'] != null
              ? DiscoveryCategory.fromJson(json['interestBased'])
              : null,
      lookingForBased:
          json['lookingForBased'] != null
              ? DiscoveryCategory.fromJson(json['lookingForBased'])
              : null,
      lifestyleBased:
          json['lifestyleBased'] != null
              ? DiscoveryCategory.fromJson(json['lifestyleBased'])
              : null,
      zodiacBased:
          json['zodiacBased'] != null
              ? DiscoveryCategory.fromJson(json['zodiacBased'])
              : null,
      perfectMatch:
          json['perfectMatch'] != null
              ? DiscoveryCategory.fromJson(json['perfectMatch'])
              : null,
    );
  }

  List<DiscoveryCategory> get allCategories {
    return [
      if (perfectMatch != null) perfectMatch!,
      if (interestBased != null) interestBased!,
      if (lookingForBased != null) lookingForBased!,
      if (lifestyleBased != null) lifestyleBased!,
      if (zodiacBased != null) zodiacBased!,
    ];
  }
}

class DiscoveryCategory {
  final String title;
  final String description;
  final List<DiscoveryMatch> matches;
  final int count;
  final String? id; // New field for backend id

  DiscoveryCategory({
    required this.title,
    required this.description,
    required this.matches,
    required this.count,
    this.id,
  });

  factory DiscoveryCategory.fromJson(Map<String, dynamic> json) {
    return DiscoveryCategory(
      title: json['title'] ?? '',
      description: json['description'] ?? '',
      matches:
          (json['matches'] as List?)
              ?.map((match) => DiscoveryMatch.fromJson(match))
              .toList() ??
          [],
      count: json['count'] ?? 0,
    );
  }

  // New factory for backend format with id, name, description, matches
  factory DiscoveryCategory.fromJsonNew(Map<String, dynamic> json, [List<DiscoveryMatch> matches = const []]) {
    return DiscoveryCategory(
      id: json['id'],
      title: json['name'] ?? json['title'] ?? '',
      description: json['description'] ?? '',
      matches: matches,
      count: json['count'] ?? matches.length,
    );
  }
}

class DiscoveryMatch {
  final String id;
  final String name;
  final List<String> profilePictures;
  final String? bio;
  final int age;
  final List<String> interests;
  final String? job;
  final String? education;
  final String? hometown;
  final String? lookingFor;
  final String? exercise;
  final String? drinking;
  final String? smoking;
  final String? zodiac;
  final int matchPercentage;
  final List<String>? commonInterests;
  final String matchReason;
  final bool isOnline;
  final DateTime? lastActive;
  final bool? faceMatching;
  final int? profileScore;

  DiscoveryMatch({
    required this.id,
    required this.name,
    required this.profilePictures,
    this.bio,
    required this.age,
    this.interests = const [],
    this.job,
    this.education,
    this.hometown,
    this.lookingFor,
    this.exercise,
    this.drinking,
    this.smoking,
    this.zodiac,
    required this.matchPercentage,
    this.commonInterests,
    required this.matchReason,
    required this.isOnline,
    this.lastActive,
    this.faceMatching,
    this.profileScore,
  });

  factory DiscoveryMatch.fromJson(Map<String, dynamic> json) {
    try {
      return DiscoveryMatch(
        id: json['_id'] ?? json['id'] ?? '',
        name: json['name'] ?? '',
        profilePictures: List<String>.from(json['profilePictures'] ?? []),
        bio: json['bio']?.toString(),
        age: json['age'] ?? 0,
        interests: List<String>.from(json['interests'] ?? []),
        job: json['job']?.toString(),
        education: json['education']?.toString(),
        hometown: json['hometown']?.toString(),
        lookingFor:
            json['lookingFor'] is List
                ? (json['lookingFor'] as List).isNotEmpty
                    ? json['lookingFor'][0].toString()
                    : null
                : json['lookingFor']?.toString(),
        exercise: json['exercise']?.toString(),
        drinking: json['drinking']?.toString(),
        smoking: json['smoking']?.toString(),
        zodiac: json['zodiac']?.toString(),
        matchPercentage: json['matchPercentage'] ?? 0,
        commonInterests:
            json['commonInterests'] != null
                ? List<String>.from(json['commonInterests'])
                : null,
        matchReason: json['matchReason']?.toString() ?? '',
        isOnline: json['isOnline'] ?? false,
        lastActive:
            json['lastActive'] != null
                ? DateTime.parse(json['lastActive'])
                : null,
        faceMatching: json['faceMatching'],
        profileScore: json['profileScore'],
      );
    } catch (e) {
      print('Error parsing DiscoveryMatch: $e');
      print('JSON data: $json');
      rethrow;
    }
  }

  // New factory for backend format where user data is nested
  factory DiscoveryMatch.fromJsonNew(Map<String, dynamic> json) {
    try {
      // Extract user data from nested structure
      final userData = json['user'] as Map<String, dynamic>? ?? json;

      return DiscoveryMatch(
        id: userData['_id'] ?? userData['id'] ?? '',
        name: userData['name'] ?? '',
        profilePictures: List<String>.from(userData['profilePictures'] ?? []),
        bio: userData['bio']?.toString(),
        age: _calculateAge(userData['dateOfBirth']),
        interests: List<String>.from(userData['interests'] ?? []),
        job: userData['job']?.toString(),
        education: userData['education']?.toString(),
        hometown: userData['hometown']?.toString(),
        lookingFor:
            userData['lookingFor'] is List
                ? (userData['lookingFor'] as List).isNotEmpty
                    ? userData['lookingFor'][0].toString()
                    : null
                : userData['lookingFor']?.toString(),
        exercise: userData['exercise']?.toString(),
        drinking: userData['drinking']?.toString(),
        smoking: userData['smoking']?.toString(),
        zodiac: userData['zodiac']?.toString(),
        matchPercentage:
            json['matchPercentage'] ?? json['compatibilityScore'] ?? 0,
        commonInterests:
            json['commonInterests'] != null
                ? List<String>.from(json['commonInterests'])
                : null,
        matchReason:
            json['reason']?.toString() ?? json['matchReason']?.toString() ?? '',
        isOnline: userData['isOnline'] ?? false,
        lastActive:
            userData['lastActive'] != null
                ? DateTime.parse(userData['lastActive'])
                : null,
        faceMatching: userData['faceMatching'],
        profileScore: userData['profileScore'],
      );
    } catch (e) {
      print('Error parsing DiscoveryMatch (new format): $e');
      print('JSON data: $json');
      rethrow;
    }
  }

  // Helper to calculate age from dateOfBirth
  static int _calculateAge(dynamic dateOfBirth) {
    if (dateOfBirth == null) return 0;
    try {
      final birthDate = DateTime.parse(dateOfBirth.toString());
      final today = DateTime.now();
      int age = today.year - birthDate.year;
      if (today.month < birthDate.month ||
          (today.month == birthDate.month && today.day < birthDate.day)) {
        age--;
      }
      return age;
    } catch (e) {
      return 0;
    }
  }
}

class DiscoverySummary {
  final int totalCategories;
  final int totalMatches;
  final BestCategory? bestCategory;

  DiscoverySummary({
    required this.totalCategories,
    required this.totalMatches,
    this.bestCategory,
  });

  factory DiscoverySummary.fromJson(Map<String, dynamic> json) {
    return DiscoverySummary(
      totalCategories: json['totalCategories'] ?? 0,
      totalMatches: json['totalMatches'] ?? 0,
      bestCategory:
          json['bestCategory'] != null
              ? BestCategory.fromJson(json['bestCategory'])
              : null,
    );
  }
}

class BestCategory {
  final String category;
  final String name;
  final int count;

  BestCategory({
    required this.category,
    required this.name,
    required this.count,
  });

  factory BestCategory.fromJson(Map<String, dynamic> json) {
    return BestCategory(
      category: json['category'] ?? '',
      name: json['name'] ?? '',
      count: json['count'] ?? 0,
    );
  }
}
