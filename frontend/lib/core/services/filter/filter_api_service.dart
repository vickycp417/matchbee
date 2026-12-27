import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import '../ai/ai_suggestion_service.dart';


/// Filters API service for dating app
class FilterApiService {
  static final FilterApiService _instance = FilterApiService._internal();
  factory FilterApiService() => _instance;
  FilterApiService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();
  final AISuggestionService _aiSuggestionService = AISuggestionService();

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
      // ModeService.getUserModes() returns data['data'], so directly access currentActiveMode
      return userModes?['currentActiveMode'] ?? 'swipeSizzle';
    } catch (e) {
      return 'swipeSizzle'; // Default fallback
    }
  }

  // ==================== FILTERS ====================

  /// Get user filters
  Future<Map<String, dynamic>> getUserFilters({String? mode}) async {
    final headers = await _getAuthHeaders();
    final currentMode = mode ?? await _getCurrentMode();
    // Use getDecrypted to handle encrypted responses
    return await _apiService.getDecrypted('/api/filters?mode=$currentMode', headers: headers);
  }

  /// Get user filters by specific mode
  Future<Map<String, dynamic>> getFilterByMode(String mode) async {
    final headers = await _getAuthHeaders();
    // Use getDecrypted to handle encrypted responses
    return await _apiService.getDecrypted('/api/filters/mode/$mode', headers: headers);
  }

  /// Create or update user filters
  Future<Map<String, dynamic>> createOrUpdateFilters(
    Map<String, dynamic> filters, {
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final response = await _apiService.post(
        '/api/filters?mode=$currentMode',
        filters,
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
        'message': 'Failed to save filters: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Delete user filters (reset to defaults)
  Future<Map<String, dynamic>> deleteUserFilters({String? mode}) async {
    final headers = await _getAuthHeaders();
    final currentMode = mode ?? await _getCurrentMode();
    final response = await _apiService.delete('/api/filters?mode=$currentMode', headers: headers);
    return jsonDecode(response.body);
  }

  /// Get filtered users based on current user's preferences with mode support
  Future<Map<String, dynamic>> getFilteredUsers({
    int page = 1,
    int limit = 20,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final response = await _apiService.get(
        '/api/filters/users?mode=$currentMode&page=$page&limit=$limit',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'users': [],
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

  /// Get all filter options for frontend dropdowns
  Future<Map<String, dynamic>> getFilterOptions() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/filters/options',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  // ==================== AI-ENHANCED FILTER FEATURES ====================

  /// Get user filters with AI suggestions
  Future<Map<String, dynamic>> getFiltersWithSuggestions({String? mode}) async {
    try {
      // Get current filters
      final filters = await getUserFilters(mode: mode);
      
      // Get AI suggestions for filter optimization
      final suggestions = await _aiSuggestionService.getFilterSuggestions(mode: mode);
      
      // Get filter effectiveness analysis
      final effectiveness = await _aiSuggestionService.analyzeFilterEffectiveness(mode: mode);
      
      return {
        ...filters,
        'aiSuggestions': suggestions.map((s) => s.toJson()).toList(),
        'effectiveness': effectiveness,
        'hasAISuggestions': suggestions.isNotEmpty,
      };
    } catch (e) {
      // Fallback to regular filters if AI suggestions fail
      final filters = await getUserFilters(mode: mode);
      return {
        ...filters,
        'aiSuggestions': [],
        'effectiveness': null,
        'hasAISuggestions': false,
        'aiError': e.toString(),
      };
    }
  }

  /// Apply AI filter suggestion and update filters
  Future<Map<String, dynamic>> applyAIFilterSuggestion(
    String suggestionId, {
    String? mode,
  }) async {
    try {
      // Apply the AI suggestion
      final suggestionResult = await _aiSuggestionService.applyFilterSuggestion(
        suggestionId,
        mode: mode,
      );
      
      if (suggestionResult['success'] == true) {
        // Track the suggestion effectiveness
        await _aiSuggestionService.trackSuggestionEffectiveness(
          suggestionId,
          'filter_optimization',
          true,
          beforeMetrics: suggestionResult['beforeMetrics'],
          afterMetrics: suggestionResult['afterMetrics'],
        );
        
        // Return updated filters with suggestions
        return await getFiltersWithSuggestions(mode: mode);
      } else {
        return {
          'success': false,
          'message': suggestionResult['message'] ?? 'Failed to apply AI suggestion',
          'error': suggestionResult['error'],
        };
      }
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to apply AI filter suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get filter optimization recommendations
  Future<Map<String, dynamic>> getFilterOptimizationRecommendations({String? mode}) async {
    try {
      final currentMode = mode ?? await _getCurrentMode();
      
      // Get current filters and their effectiveness
      final filters = await getUserFilters(mode: currentMode);
      final effectiveness = await _aiSuggestionService.analyzeFilterEffectiveness(mode: currentMode);
      final suggestions = await _aiSuggestionService.getFilterSuggestions(mode: currentMode);
      
      // Calculate optimization score
      final optimizationScore = await _aiSuggestionService.getProfileOptimizationScore();
      
      return {
        'success': true,
        'currentFilters': filters,
        'effectiveness': effectiveness,
        'suggestions': suggestions.map((s) => s.toJson()).toList(),
        'optimizationScore': optimizationScore,
        'recommendationsCount': suggestions.length,
        'mode': currentMode,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get filter optimization recommendations: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Dismiss an AI filter suggestion
  Future<Map<String, dynamic>> dismissFilterSuggestion(String suggestionId) async {
    try {
      final result = await _aiSuggestionService.dismissSuggestion(suggestionId);
      
      // Track that the suggestion was dismissed
      await _aiSuggestionService.trackSuggestionEffectiveness(
        suggestionId,
        'filter_optimization',
        false,
        feedback: 'dismissed',
      );
      
      return result;
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to dismiss filter suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get filter suggestion effectiveness history
  Future<Map<String, dynamic>> getFilterSuggestionHistory() async {
    try {
      final history = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'filter_optimization',
      );
      
      return {
        'success': true,
        'history': history.map((h) => h.toJson()).toList(),
        'totalSuggestions': history.length,
        'appliedSuggestions': history.where((h) => h.applied).length,
        'averageEffectiveness': history.isNotEmpty
            ? history.map((h) => h.effectivenessScore).reduce((a, b) => a + b) / history.length
            : 0.0,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get filter suggestion history: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Refresh AI filter suggestions
  Future<Map<String, dynamic>> refreshFilterSuggestions({String? mode}) async {
    try {
      // Refresh suggestions from AI service
      await _aiSuggestionService.refreshSuggestions();
      
      // Return updated filters with new suggestions
      return await getFiltersWithSuggestions(mode: mode);
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to refresh filter suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Provide feedback on filter suggestion effectiveness
  Future<Map<String, dynamic>> provideSuggestionFeedback(
    String suggestionId,
    String feedback, {
    double? effectivenessRating,
    Map<String, dynamic>? metrics,
  }) async {
    try {
      return await _aiSuggestionService.trackSuggestionEffectiveness(
        suggestionId,
        'filter_optimization',
        true,
        feedback: feedback,
        afterMetrics: {
          if (effectivenessRating != null) 'userRating': effectivenessRating,
          ...?metrics,
        },
      );
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to provide suggestion feedback: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }
}
