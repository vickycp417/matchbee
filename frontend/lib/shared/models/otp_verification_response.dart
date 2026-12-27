class OtpVerificationResponse {
  final bool success;
  final String message;
  final String token;
  final String profileStatus;
  final UserData user;

  OtpVerificationResponse({
    required this.success,
    required this.message,
    required this.token,
    required this.profileStatus,
    required this.user,
  });

  factory OtpVerificationResponse.fromJson(Map<String, dynamic> json) {
    // Handle type casting for the response data
    final responseMap = json is Map<String, dynamic> ? json : Map<String, dynamic>.from(json);
    final userData = responseMap['user'] ?? {};
    final userDataMap = userData is Map<String, dynamic> ? userData : Map<String, dynamic>.from(userData);
    
    return OtpVerificationResponse(
      success: responseMap['success'] ?? false,
      message: responseMap['message'] ?? '',
      token: responseMap['token'] ?? '',
      // Extract profileStatus from user object (backend sends it there)
      profileStatus: userDataMap['profileStatus'] ?? responseMap['profileStatus'] ?? 'pending',
      user: UserData.fromJson(userDataMap),
    );
  }
}

class UserData {
  final String id;
  final String email;
  final String name;
  final String profileStatus;
  final List<String> profilePictures;
  final String bio;

  UserData({
    required this.id,
    required this.email,
    required this.name,
    required this.profileStatus,
    required this.profilePictures,
    required this.bio,
  });

  factory UserData.fromJson(Map<String, dynamic> json) {
    // Handle type casting for nested data
    final userMap = json is Map<String, dynamic> ? json : Map<String, dynamic>.from(json);
    
    return UserData(
      id: userMap['id'] ?? userMap['_id'] ?? '',
      email: userMap['email'] ?? '',
      name: userMap['name'] ?? '',
      profileStatus: userMap['profileStatus'] ?? 'pending',
      profilePictures: List<String>.from(userMap['profilePictures'] ?? []),
      bio: userMap['bio'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'name': name,
      'profileStatus': profileStatus,
      'profilePictures': profilePictures,
      'bio': bio,
    };
  }

  bool get hasCompleteProfile {
    return profilePictures.isNotEmpty && bio.isNotEmpty && name.isNotEmpty;
  }
}
