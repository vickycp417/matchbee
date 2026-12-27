import 'dart:convert';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/unified_match_models.dart';
import 'package:flutter/foundation.dart';
import 'gamification/gamification_integration_service.dart';

/// Unified matching service that works across all dating modes
class UnifiedMatchingService {
  static final UnifiedMatchingService _instance = UnifiedMatchingService._internal();
  factory UnifiedMatchingService() => _instance;
  UnifiedMatchingService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();
  final TokenManager _tokenManager = TokenManager();
  final GamificationIntegrationService _gamificationIntegration = GamificationIntegrationService();

  // Cache for current active mode
  String? _currentMode;
  
  /// Get current active mode from user modes
  Future<String> _getCurrentMode() async {
    if (_currentMode != null) return _currentMode!;
    
    try {
      final userModes = await _modeService.getUserModes();
      _currentMode = userModes?['activeMode'] ?? 'swipeSizzle';
      return _currentMode!;
    } catch (e) {
      debugPrint('Error getting current mode: $e');
      return 'swipeSizzle'; // Default fallback
    }
  }

  /// Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await _tokenManager.getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  /// Get recommended profiles with mode support
  Future<UnifiedMatchResponse> getRecommendations({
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

      final response = await _apiService.get(endpoint, headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = json.decode(response.body);
        return UnifiedMatchResponse.fromJson(data);
      } else if (response.statusCode == 429) {
        // Handle fatigue response
        final data = json.decode(response.body);
        return UnifiedMatchResponse.fromJson(data);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getRecommendations error: $e');
      // Return empty response with error handling
      return UnifiedMatchResponse(
        message: 'Failed to load recommendations: ${e.toString()}',
        users: [],
        fatigueStatus: FatigueStatusModel(
          isFatigued: false,
          swipesLeft: 0,
          warningMessage: 'Error loading profiles',
        ),
      );
    }
  }

  /// Swipe on a profile with mode support
  Future<UnifiedSwipeResponse> swipeProfile({
    required String targetUserId,
    required String swipeType,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();

      final requestBody = {
        'swipeType': swipeType,
        'mode': currentMode,
      };

      final response = await _apiService.post(
        '/api/matches/swipe/$targetUserId',
        requestBody,
        headers: headers,
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = json.decode(response.body);
        final swipeResponse = UnifiedSwipeResponse.fromJson(data);
        
        // Award gamification points for successful swipe
        await _gamificationIntegration.onSwipeAction(
          swipeType, 
          isMatch: swipeResponse.isMatch,
          targetUserId: targetUserId,
        );
        
        return swipeResponse;
      } else if (response.statusCode == 429) {
        // Handle fatigue response
        final data = json.decode(response.body);
        return UnifiedSwipeResponse.fromJson(data);
      } else if (response.statusCode == 400) {
        // Handle already swiped error
        final data = json.decode(response.body);
        return UnifiedSwipeResponse(
          success: false,
          swipeType: swipeType,
          isMatch: false,
          message: data['message'] ?? 'Already swiped on this profile',
        );
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] swipeProfile error: $e');
      
      // Still award points for the swipe attempt (offline support)
      try {
        await _gamificationIntegration.onSwipeAction(
          swipeType, 
          isMatch: false,
          targetUserId: targetUserId,
        );
      } catch (gamificationError) {
        debugPrint('[UnifiedMatchingService] Gamification error: $gamificationError');
      }
      
      // Return default response to prevent UI blocking
      return UnifiedSwipeResponse(
        success: false,
        swipeType: swipeType,
        isMatch: false,
        message: 'Swipe recorded locally - ${e.toString()}',
      );
    }
  }

  /// Get user matches with mode filter
  Future<List<UnifiedMatch>> getMatches({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final endpoint = '/api/matches?mode=$currentMode';
      final response = await _apiService.get(endpoint, headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = json.decode(response.body);
        final matches = (data['matches'] as List?)
            ?.map((match) => UnifiedMatch.fromJson(match))
            .toList() ?? [];
        return matches;
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getMatches error: $e');
      return [];
    }
  }

  /// Get chats with mode filter
  Future<List<dynamic>> getChats({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final endpoint = '/api/matches/chats?mode=$currentMode';
      // Use getDecrypted to handle encrypted responses
      final data = await _apiService.getDecrypted(endpoint, headers: headers);
      
      // Handle different response formats
      if (data['chats'] is List) {
        return data['chats'] as List<dynamic>;
      } else if (data['data'] is List) {
        return data['data'] as List<dynamic>;
      } else if (data['data'] is String) {
        // If data is a string, try to parse it
        try {
          final parsed = json.decode(data['data']);
          if (parsed is List) {
            return parsed;
          }
        } catch (e) {
          debugPrint('[UnifiedMatchingService] Failed to parse data string: $e');
        }
      }
      
      return [];
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getChats error: $e');
      return [];
    }
  }

  /// Get user likes with mode filter and pagination
  Future<Map<String, dynamic>> getUserLikes({
    String? mode,
    int page = 1,
    int limit = 20,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final endpoint = '/api/matches/likes?mode=$currentMode&page=$page&limit=$limit';
      final data = await _apiService.getDecrypted(endpoint, headers: headers);
      
      // Convert likes to unified model
      final likes = (data['likes'] as List?)
          ?.map((like) => UnifiedUserLike.fromJson(like))
          .toList() ?? [];

      return {
        'likes': likes,
        'pagination': data['pagination'],
        'summary': data['summary'],
        'message': data['message'],
      };
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getUserLikes error: $e');
      return {
        'likes': <UnifiedUserLike>[],
        'pagination': {
          'page': page,
          'limit': limit,
          'total': 0,
          'hasMore': false,
        },
        'summary': {
          'totalLikes': 0,
          'newLikes': 0,
          'onlineUsers': 0,
        },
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
      final endpoint = '/api/matches/history?page=$page&limit=$limit';
      final data = await _apiService.getDecrypted(endpoint, headers: headers);
      
      // Convert swipes to unified model
      final swipes = (data['swipes'] as List?)
          ?.map((swipe) => UnifiedSwipeHistory.fromJson(swipe))
          .toList() ?? [];

      return {
        'swipes': swipes,
        'pagination': data['pagination'],
        'message': data['message'],
      };
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getSwipeHistory error: $e');
      return {
        'swipes': <UnifiedSwipeHistory>[],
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

  /// Unmatch with a user
  Future<Map<String, dynamic>> unmatchUser(String targetUserId) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.delete(
        '/api/matches/$targetUserId',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return json.decode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] unmatchUser error: $e');
      return {
        'success': false,
        'message': 'Unmatch processed locally - ${e.toString()}',
      };
    }
  }

  /// Get match statistics
  Future<UnifiedMatchStats?> getMatchStats() async {
    try {
      final headers = await _getAuthHeaders();
      final data = await _apiService.getDecrypted('/api/matches/stats', headers: headers);
      
      return UnifiedMatchStats.fromJson(data);
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getMatchStats error: $e');
      return null;
    }
  }

  /// Get fatigue status
  Future<FatigueStatusModel> getFatigueStatus() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/matches/fatigue', headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = json.decode(response.body);
        return FatigueStatusModel.fromJson(data['fatigueStatus'] ?? data);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getFatigueStatus error: $e');
      return FatigueStatusModel(
        isFatigued: false,
        swipesLeft: 0,
        warningMessage: 'Error loading fatigue status',
      );
    }
  }

  /// Reset fatigue (admin/testing)
  Future<Map<String, dynamic>> resetFatigue() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.post(
        '/api/matches/fatigue/reset',
        {},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return json.decode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] resetFatigue error: $e');
      return {
        'success': false,
        'message': 'Reset processed locally - ${e.toString()}',
      };
    }
  }

  /// Get discovery profiles (categorized recommendations)
  Future<Map<String, dynamic>> getDiscoveryProfiles() async {
    try {
      final headers = await _getAuthHeaders();
      
      // Use getDecrypted to handle encrypted responses
      final data = await _apiService.getDecrypted('/api/matches/discovery', headers: headers);
      
      debugPrint('[UnifiedMatchingService] Discovery Response: $data');
      
      if (data['success'] != false) {
        // Convert each category to unified profiles
        final categories = data['categories'] as Map<String, dynamic>? ?? {};
        final convertedCategories = <String, List<UnifiedUserProfile>>{};
        
        categories.forEach((key, value) {
          if (value is List) {
            convertedCategories[key] = value
                .map((profile) => UnifiedUserProfile.fromJson(profile))
                .toList();
          }
        });

        return {
          'categories': convertedCategories,
          'totalProfiles': data['totalProfiles'] ?? 0,
          'message': data['message'] ?? 'Discovery profiles loaded',
        };
      } else {
        return data;
      }
    } catch (e) {
      debugPrint('[UnifiedMatchingService] getDiscoveryProfiles error: $e');
      return {
        'categories': <String, List<UnifiedUserProfile>>{},
        'totalProfiles': 0,
        'error': e.toString(),
      };
    }
  }

  /// Switch active mode and update cache
  Future<void> switchMode(String mode) async {
    try {
      await _modeService.switchActiveMode(mode);
      _currentMode = mode; // Update cache
    } catch (e) {
      debugPrint('[UnifiedMatchingService] switchMode error: $e');
      rethrow;
    }
  }

  /// Clear mode cache (call when user modes are updated)
  void clearModeCache() {
    _currentMode = null;
  }

  // ==================== BACKWARD COMPATIBILITY ====================
  
  /// Legacy method for existing code - converts to UserModel list
  Future<Map<String, dynamic>> getRecommendationsLegacy({
    double? latitude,
    double? longitude,
    int limit = 20,
    int page = 1,
  }) async {
    final response = await getRecommendations(
      latitude: latitude,
      longitude: longitude,
      limit: limit,
      page: page,
    );

    // Convert to legacy format
    final users = response.users.map((profile) => profile.toUserModel()).toList();
    
    return {
      'users': users.map((user) => user.toJson()).toList(),
      'message': response.message,
      'pagination': response.pagination != null ? {
        'currentPage': response.pagination!.currentPage,
        'totalPages': response.pagination!.totalPages,
        'hasMore': response.pagination!.hasMore,
      } : null,
      'fatigueStatus': response.fatigueStatus != null ? {
        'isFatigued': response.fatigueStatus!.isFatigued,
        'swipesLeft': response.fatigueStatus!.swipesLeft,
      } : null,
    };
  }

  /// Legacy swipe method
  Future<Map<String, dynamic>> swipeProfileLegacy(
    String targetUserId,
    String swipeType,
  ) async {
    final response = await swipeProfile(
      targetUserId: targetUserId,
      swipeType: swipeType,
    );

    return {
      'success': response.success,
      'swipeType': response.swipeType,
      'isMatch': response.isMatch,
      'message': response.message,
      'matchId': response.matchId,
      'fatigueTriggered': response.fatigueTriggered,
    };
  }
}