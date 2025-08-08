import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/like_model.dart';

/// Likes system API service for dating app
class LikesApiService {
  static final LikesApiService _instance = LikesApiService._internal();
  factory LikesApiService() => _instance;
  LikesApiService._internal();

  final ApiService _apiService = ApiService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  /// Get users who liked the current user
  Future<LikesResponse> getUserLikes({int page = 1, int limit = 20}) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/likes?page=$page&limit=$limit',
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

  /// Send a super like with optional message
  Future<Map<String, dynamic>> sendSuperLike(
    String targetUserId, {
    String? message,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.post(
        '/api/matches/super-like/$targetUserId',
        {if (message != null) 'message': message},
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
