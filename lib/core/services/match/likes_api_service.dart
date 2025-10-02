import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/like_model.dart';

/// Likes system API service for dating app
class LikesApiService {
  static final LikesApiService _instance = LikesApiService._internal();
  factory LikesApiService() => _instance;
  LikesApiService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // Get current active mode
  Future<String> _getCurrentMode() async {
    try {
      final userModes = await _modeService.getUserModes();
      return userModes?['activeMode'] ?? 'swipeSizzle';
    } catch (e) {
      return 'swipeSizzle'; // Default fallback
    }
  }

  /// Get users who liked the current user with mode support
  Future<LikesResponse> getUserLikes({
    int page = 1, 
    int limit = 20,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final response = await _apiService.get(
        '/api/matches/likes?mode=$currentMode&page=$page&limit=$limit',
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        return LikesResponse.fromJson(data);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      throw Exception('Failed to get user likes: ${e.toString()}');
    }
  }

  /// Mark a like as viewed
  Future<Map<String, dynamic>> markLikeAsViewed(String likeId) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.patch(
        '/api/matches/likes/$likeId/viewed',
        {},
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  /// Get likes count (unviewed)
  Future<Map<String, dynamic>> getLikesCount() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/likes/count',
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {'totalCount': 0, 'unviewedCount': 0};
    }
  }

  /// Send a super like with optional message and mode support
  Future<Map<String, dynamic>> sendSuperLike(
    String targetUserId, {
    String? message,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final requestBody = {
        if (message != null) 'message': message,
        'mode': currentMode,
      };
      
      final response = await _apiService.post(
        '/api/matches/super-like/$targetUserId',
        requestBody,
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'success': false,
        'error': e.toString(),
        'message': 'Super like sent locally',
      };
    }
  }
}
