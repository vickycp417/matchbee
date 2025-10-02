import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import 'package:flutter/foundation.dart';


/// Matching system API service for dating app
class MatchingApiService {
  static final MatchingApiService _instance = MatchingApiService._internal();
  factory MatchingApiService() => _instance;
  MatchingApiService._internal();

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
      // ModeService.getUserModes() already returns data['data'], so directly access currentActiveMode
      return userModes?['currentActiveMode'] ?? 'swipeSizzle';
    } catch (e) {
      debugPrint('Error getting current mode: $e');
      return 'swipeSizzle'; // Default fallback
    }
  }

  // ==================== MATCHING SYSTEM ====================

  /// Get AI-recommended profiles for swiping with mode support
  Future<Map<String, dynamic>> getRecommendations({
    double? latitude,
    double? longitude,
    int limit = 20,
    int page = 1,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      var endpoint = '/api/matches/recommendations?mode=$currentMode&limit=$limit&page=$page';

      if (latitude != null && longitude != null) {
        endpoint += '&latitude=$latitude&longitude=$longitude';
      }

      debugPrint('[MatchingApiService] Making API call to: $endpoint');
      debugPrint('[MatchingApiService] Headers: $headers');
      
      final response = await _apiService.get(endpoint, headers: headers);

      debugPrint('[MatchingApiService] Response Status: ${response.statusCode}');
      debugPrint('[MatchingApiService] Response Headers: ${response.headers}');
      debugPrint('[MatchingApiService] Response Body: ${response.body}');
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else if (response.statusCode == 429) {
        // Handle fatigue response
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] getRecommendations error: $e');
      return {
        'message': 'Failed to load recommendations: ${e.toString()}',
        'users': [],
        'fatigueStatus': {
          'isFatigued': false,
          'swipesLeft': 0,
          'warningMessage': 'Error loading profiles',
        },
      };
    }
  }

  /// Swipe on a user profile with mode support
  Future<Map<String, dynamic>> swipeProfile(
    String targetUserId,
    String swipeType, {
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final response = await _apiService.post(
        '/api/matches/swipe/$targetUserId',
        {
          'swipeType': swipeType,
          'mode': currentMode,
        },
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else if (response.statusCode == 429) {
        // Handle fatigue response
        return jsonDecode(response.body);
      } else if (response.statusCode == 400) {
        // Handle already swiped error
        final data = jsonDecode(response.body);
        return {
          'success': false,
          'swipeType': swipeType,
          'isMatch': false,
          'message': data['message'] ?? 'Already swiped on this profile',
        };
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] Swipe error: $e');
      return {
        'success': false,
        'swipeType': swipeType,
        'isMatch': false,
        'message': 'Swipe recorded locally - ${e.toString()}',
      };
    }
  }

  /// Get user's matches with mode filter
  Future<Map<String, dynamic>> getMatches({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final endpoint = '/api/matches?mode=$currentMode';
      final response = await _apiService.get(endpoint, headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] getMatches error: $e');
      return {
        'matches': [],
        'count': 0,
        'error': e.toString(),
      };
    }
  }

  /// Get users who liked the current user (with pagination and mode filter)
  Future<Map<String, dynamic>> getUserLikes({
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
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/history?page=$page&limit=$limit',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] getSwipeHistory error: $e');
      return {
        'swipes': [],
        'pagination': {
          'page': page,
          'limit': limit,
          'total': 0,
          'hasMore': false,
        },
        'error': e.toString(),
      };
    }
  }

  /// Get match statistics
  Future<Map<String, dynamic>> getMatchStats() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/matches/stats',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] getMatchStats error: $e');
      return {'error': e.toString()};
    }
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

  /// Get discovery profiles (categorized recommendations)
  Future<Map<String, dynamic>> getDiscoveryProfiles() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/matches/discovery', headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[MatchingApiService] getDiscoveryProfiles error: $e');
      return {
        'categories': {},
        'totalProfiles': 0,
        'error': e.toString(),
      };
    }
  }

  /// Switch active dating mode
  Future<void> switchMode(String mode) async {
    await _modeService.switchActiveMode(mode);
  }
}
