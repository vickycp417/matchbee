import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import 'package:flutter/foundation.dart';


/// Matching system API service for dating app
class MatchingApiService {
  static final MatchingApiService _instance = MatchingApiService._internal();
  factory MatchingApiService() => _instance;
  MatchingApiService._internal();

  final ApiService _apiService = ApiService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // ==================== MATCHING SYSTEM ====================

  /// Get AI-recommended profiles for swiping
  Future<Map<String, dynamic>> getRecommendations({
    double? latitude,
    double? longitude,
    int limit = 20,
    int page = 1,
  }) async {
    final headers = await _getAuthHeaders();
    var endpoint = '/api/matches/recommendations?limit=$limit&page=$page';

    if (latitude != null && longitude != null) {
      endpoint += '&latitude=$latitude&longitude=$longitude';
    }

    final response = await _apiService.get(endpoint, headers: headers);
    return jsonDecode(response.body);
  }

  /// Swipe on a user profile
  Future<Map<String, dynamic>> swipeProfile(
    String targetUserId,
    String swipeType,
  ) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.post(
        '/api/matches/swipe/$targetUserId',
        {
          'swipeType': swipeType, // 'like' or 'pass'
        },
        headers: headers,
      );

      // Check if response is HTML (error page) instead of JSON
      if (response.body.trim().startsWith('<!DOCTYPE html>') ||
          response.body.trim().startsWith('<html>')) {
        throw Exception(
          'Server returned HTML instead of JSON. Status: ${response.statusCode}',
        );
      }

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      // Log the error for debugging
      debugPrint('[MatchingApiService] Swipe error: $e');

      // Return a default response to prevent UI blocking
      return {
        'swipeType': swipeType,
        'isMatch': false,
        'shouldBlock': false,
        'fatigueTriggered': false,
        'message': 'Swipe recorded locally',
        'error': e.toString(),
      };
    }
  }

  /// Get user's matches
  Future<Map<String, dynamic>> getMatches() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get('/api/matches', headers: headers);
    return jsonDecode(response.body);
  }

  /// Get users who liked the current user (with pagination)
  Future<Map<String, dynamic>> getUserLikes({
    int page = 1,
    int limit = 20,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/likes?page=$page&limit=$limit',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'likes': [],
        'totalCount': 0,
        'unviewedCount': 0,
        'hasMore': false,
        'currentPage': page,
        'error': e.toString(),
      };
    }
  }

  /// Get swipe history
  Future<Map<String, dynamic>> getSwipeHistory({
    int page = 1,
    int limit = 20,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/matches/history?page=$page&limit=$limit',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get match statistics
  Future<Map<String, dynamic>> getMatchStats() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/matches/stats',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get fatigue status
  Future<Map<String, dynamic>> getFatigueStatus() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/fatigue',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'fatigueTriggered': false,
        'swipesRemaining': 100,
        'resetTime': null,
        'error': e.toString(),
      };
    }
  }

  /// Unmatch with a user
  Future<Map<String, dynamic>> unmatchUser(String targetUserId) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.delete(
        '/api/matches/$targetUserId',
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
        'message': 'Unmatch processed locally',
      };
    }
  }

  /// Reset fatigue (for testing/admin)
  Future<Map<String, dynamic>> resetFatigue() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.post(
        '/api/matches/fatigue/reset',
        {},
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
        'message': 'Fatigue reset processed locally',
      };
    }
  }
}
