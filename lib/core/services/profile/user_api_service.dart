import 'dart:convert';

import 'package:matchgpt/core/core.dart';


/// User management API service for dating app
class UserApiService {
  static final UserApiService _instance = UserApiService._internal();
  factory UserApiService() => _instance;
  UserApiService._internal();

  final ApiService _apiService = ApiService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // ==================== USER MANAGEMENT ====================

  /// Complete user profile with pictures and details
  Future<Map<String, dynamic>> completeProfile({
    required String name,
    required String dateOfBirth,
    required String bio,
    required List<String> interests,
    required String gender,
    required String height,
    required String weight,
    required String hometown,
    required String job,
    required String education,
    required String exercise,
    required String drinking,
    required String smoking,
    required List<String> lookingFor,
    required String kids,
    required String zodiac,
    required String religion,
    required List<String> profilePicturePaths,
    String? selfiePath,
  }) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type'); // Remove for multipart

    final response = await _apiService.multipartPost(
      '/api/users/register',
      {
        'name': name,
        'dateOfBirth': dateOfBirth,
        'bio': bio,
        'interests': jsonEncode(interests),
        'gender': gender,
        'height': height,
        'weight': weight,
        'hometown': hometown,
        'job': job,
        'education': education,
        'exercise': exercise,
        'drinking': drinking,
        'smoking': smoking,
        'lookingFor': jsonEncode(lookingFor),
        'kids': kids,
        'zodiac': zodiac,
        'religion': religion,
      },
      profilePicturePaths,
      selfiePath,
      headers: headers,
    );

    final responseBody = await response.stream.bytesToString();
    return jsonDecode(responseBody);
  }

  /// Update user profile
  Future<Map<String, dynamic>> updateProfile(
    String userId,
    Map<String, dynamic> updates,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.put('/api/users/$userId', updates, headers: headers);
    return jsonDecode(response.body);
  }

  /// Get user profile by ID
  Future<Map<String, dynamic>> getUserProfile(String userId) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get('/api/users/$userId', headers: headers);
    return jsonDecode(response.body);
  }

  /// Update user location
  Future<Map<String, dynamic>> updateLocation(
    double latitude,
    double longitude,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.put('/api/users/location', {
      'latitude': latitude,
      'longitude': longitude,
    }, headers: headers);
    return jsonDecode(response.body);
  }

  /// Upload multiple pictures
  Future<Map<String, dynamic>> uploadPictures(List<String> picturePaths) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type');

    final response = await _apiService.multipartPost(
      '/api/users/upload-pictures',
      {},
      picturePaths,
      null,
      headers: headers,
      fileFieldName: 'pictures',
    );

    final responseBody = await response.stream.bytesToString();
    return jsonDecode(responseBody);
  }

  /// Update profile pictures (add new and remove existing)
  Future<Map<String, dynamic>> updateProfilePictures({
    List<String>? newPicturePaths,
    List<String>? removePictureUrls,
  }) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type');

    final fields = <String, String>{};
    if (removePictureUrls != null && removePictureUrls.isNotEmpty) {
      fields['removePictures'] = jsonEncode(removePictureUrls);
    }

    final response = await _apiService.multipartPost(
      '/api/users/pictures',
      fields,
      newPicturePaths ?? [],
      null,
      headers: headers,
    );

    final responseBody = await response.stream.bytesToString();
    return jsonDecode(responseBody);
  }

  /// Get nearby users
  Future<Map<String, dynamic>> getNearbyUsers({
    required double latitude,
    required double longitude,
    int maxDistance = 10000,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/users/nearby?latitude=$latitude&longitude=$longitude&maxDistance=$maxDistance',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Update user activity
  Future<Map<String, dynamic>> updateActivity() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post('/api/users/activity', {}, headers: headers);
    return jsonDecode(response.body);
  }

  /// Get activity stats
  Future<Map<String, dynamic>> getActivityStats() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get('/api/users/activity-stats', headers: headers);
    return jsonDecode(response.body);
  }

  /// Block user
  Future<Map<String, dynamic>> blockUser(String userId) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/users/block/$userId',
      {},
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Report user
  Future<Map<String, dynamic>> reportUser(String userId, String reason) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post('/api/users/report/$userId', {
      'reason': reason,
    }, headers: headers);
    return jsonDecode(response.body);
  }
}
