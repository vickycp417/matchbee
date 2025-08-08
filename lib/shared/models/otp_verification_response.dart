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
    return OtpVerificationResponse(
      success: json['success'] ?? false,
      message: json['message'] ?? '',
      token: json['token'] ?? '',
      profileStatus: json['profileStatus'] ?? 'pending',
      user: UserData.fromJson(json['user'] ?? {}),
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
    return UserData(
      id: json['id'] ?? json['_id'] ?? '',
      email: json['email'] ?? '',
      name: json['name'] ?? '',
      profileStatus: json['profileStatus'] ?? 'pending',
      profilePictures: List<String>.from(json['profilePictures'] ?? []),
      bio: json['bio'] ?? '',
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
