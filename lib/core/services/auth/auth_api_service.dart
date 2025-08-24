import 'dart:convert';

import 'package:matchgpt/core/core.dart';


/// Authentication API service for dating app
class AuthApiService {
  static final AuthApiService _instance = AuthApiService._internal();
  factory AuthApiService() => _instance;
  AuthApiService._internal();

  final ApiService _apiService = ApiService();

  // ==================== AUTHENTICATION ====================

  /// Send OTP to email for login
  Future<Map<String, dynamic>> sendOTP(String email) async {
    final response = await _apiService.post('/api/auth/getin', {
      'email': email,
    });
    return jsonDecode(response.body);
  }

  /// Verify OTP and get authentication token
  Future<Map<String, dynamic>> verifyOTP(String email, String otp) async {
    final response = await _apiService.post('/api/auth/otp/verify', {
      'email': email,
      'otp': otp,
    });
    return jsonDecode(response.body);
  }

  /// Refresh JWT token
  Future<Map<String, dynamic>> refreshToken(String email) async {
    final response = await _apiService.post('/api/auth/refresh', {
      'email': email,
    });
    return jsonDecode(response.body);
  }

  /// Authenticate with Google ID token
  Future<Map<String, dynamic>> authenticateWithGoogle({
    required String idToken,
    required String email,
    String? name,
    String? photoUrl,
  }) async {
    final response = await _apiService.post('/api/auth/google', {
      'idToken': idToken,
      'email': email,
      'name': name,
      'photoUrl': photoUrl,
    });
    
    final responseData = jsonDecode(response.body);
    
    // Handle error responses according to API specification
    if (response.statusCode == 400) {
      throw Exception('Missing required fields: ${responseData['message']}');
    } else if (response.statusCode == 401) {
      throw Exception('Invalid Firebase token: ${responseData['message']}');
    } else if (response.statusCode != 200 && response.statusCode != 201) {
      throw Exception('Authentication failed: ${responseData['message'] ?? 'Unknown error'}');
    }
    
    return responseData;
  }
}
