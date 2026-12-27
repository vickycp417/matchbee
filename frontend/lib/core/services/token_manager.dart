import 'dart:convert';
import 'dart:developer' as developer;
import 'package:matchgpt/core/core.dart';
import 'package:shared_preferences/shared_preferences.dart';


class TokenManager {
  static final TokenManager _instance = TokenManager._internal();
  factory TokenManager() => _instance;
  TokenManager._internal();

  // Token storage keys
  static const String _tokenKey = 'token';
  static const String _authTokenKey = 'auth_token';
  static const String _userKey = 'user';
  static const String _userIdKey = 'userId';
  static const String _userEmailKey = 'user_email';
  static const String _onboardingKey = 'onboarding_completed';

  /// Gets the current valid token, refreshing if necessary
  Future<String?> getValidToken() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_tokenKey) ?? prefs.getString(_authTokenKey);
      
      if (token == null) {
        print('❌ NO JWT TOKEN FOUND in storage');
        developer.log('No token found', name: 'TokenManager');
        return null;
      }
      
      // Check if token is expired
      if (TokenUtils.isTokenExpired(token)) {
        print('⏰ JWT TOKEN EXPIRED, needs refresh: ${token.length > 50 ? token.substring(0, 50) + '...' : token}');
        developer.log('Token is expired, needs refresh', name: 'TokenManager');
        return null; // Let ApiService handle the refresh
      }
      
      print('✅ VALID JWT TOKEN RETRIEVED: ${token.length > 50 ? token.substring(0, 50) + '...' : token}');
      return token;
    } catch (e) {
      print('❌ ERROR GETTING JWT TOKEN: $e');
      developer.log('Error getting valid token: $e', name: 'TokenManager');
      return null;
    }
  }

  /// Stores authentication data after login/refresh
  Future<void> storeAuthData({
    required String token,
    String? userId,
    Map<String, dynamic>? userData,
    String? email,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      
      // Print JWT token when storing
      print('💾 STORING JWT TOKEN: $token');
      print('📧 For email: $email');
      print('👤 User ID: $userId');
      print('🔍 Token length: ${token.length}');
      print('🔍 Token starts with: ${token.length > 20 ? token.substring(0, 20) : token}');
      
      // Store tokens
      await prefs.setString(_tokenKey, token);
      await prefs.setString(_authTokenKey, token);
      
      // Store user email for refresh
      if (email != null) {
        await prefs.setString(_userEmailKey, email);
      }
      
      // Store user ID
      if (userId != null) {
        await prefs.setString(_userIdKey, userId);
      } else {
        // Try to extract from token
        final tokenUserId = TokenUtils.getUserIdFromToken(token);
        if (tokenUserId != null) {
          await prefs.setString(_userIdKey, tokenUserId);
        }
      }
      
      // Store user data
      if (userData != null) {
        await prefs.setString(_userKey, jsonEncode(userData));
        await prefs.setBool(_onboardingKey, true);
      }
      
      print('✅ JWT TOKEN STORED SUCCESSFULLY');
      developer.log('Auth data stored successfully', name: 'TokenManager');
    } catch (e) {
      print('❌ ERROR STORING JWT TOKEN: $e');
      developer.log('Error storing auth data: $e', name: 'TokenManager');
    }
  }

  /// Clears all authentication data
  Future<void> clearAuthData() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      
      await Future.wait([
        prefs.remove(_tokenKey),
        prefs.remove(_authTokenKey),
        prefs.remove(_userKey),
        prefs.remove(_userIdKey),
        prefs.remove(_userEmailKey),
        prefs.setBool(_onboardingKey, false),
      ]);
      
      developer.log('All auth data cleared', name: 'TokenManager');
    } catch (e) {
      developer.log('Error clearing auth data: $e', name: 'TokenManager');
    }
  }

  /// Checks if user is authenticated and has completed onboarding
  Future<bool> isUserAuthenticated() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = await getValidToken();
      final onboardingCompleted = prefs.getBool(_onboardingKey) ?? false;
      final userData = prefs.getString(_userKey);
      
      return token != null && onboardingCompleted && userData != null;
    } catch (e) {
      developer.log('Error checking authentication: $e', name: 'TokenManager');
      return false;
    }
  }

  /// Gets stored user data
  Future<Map<String, dynamic>?> getUserData() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final userDataString = prefs.getString(_userKey);
      
      if (userDataString != null) {
        return jsonDecode(userDataString);
      }
      
      return null;
    } catch (e) {
      developer.log('Error getting user data: $e', name: 'TokenManager');
      return null;
    }
  }

  /// Gets stored user email
  Future<String?> getUserEmail() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_userEmailKey);
    } catch (e) {
      developer.log('Error getting user email: $e', name: 'TokenManager');
      return null;
    }
  }

  /// Gets stored user ID
  Future<String?> getUserId() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_userIdKey);
    } catch (e) {
      developer.log('Error getting user ID: $e', name: 'TokenManager');
      return null;
    }
  }

  /// Gets token expiry information
  Future<Map<String, dynamic>?> getTokenInfo() async {
    try {
      final token = await getValidToken();
      if (token == null) return null;
      
      final expiry = TokenUtils.getTokenExpiry(token);
      final isExpired = TokenUtils.isTokenExpired(token);
      
      return {
        'token': token,
        'expiry': expiry?.toIso8601String(),
        'isExpired': isExpired,
        'expiresIn': expiry?.difference(DateTime.now()).inMinutes,
      };
    } catch (e) {
      developer.log('Error getting token info: $e', name: 'TokenManager');
      return null;
    }
  }
}
