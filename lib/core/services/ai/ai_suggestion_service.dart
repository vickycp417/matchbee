import 'dart:convert';
import 'dart:developer' as developer;

import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/ai/ai_suggestion_models.dart';

/// AI-powered suggestion service for filter optimization, bio improvement, and interest expansion
class AISuggestionService {
  static final AISuggestionService _instance = AISuggestionService._internal();
  factory AISuggestionService() => _instance;
  AISuggestionService._internal();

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
      return userModes?['currentActiveMode'] ?? 'swipeSizzle';
    } catch (e) {
      return 'swipeSizzle'; // Default fallback
    }
  }

  // ==================== FILTER SUGGESTIONS ====================

  /// Get AI-powered filter optimization suggestions
  Future<List<FilterSuggestion>> getFilterSuggestions({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final response = await _apiService.get(
        '/api/ai/suggestions/filters?mode=$currentMode',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final suggestions = data['suggestions'] as List;
        
        return suggestions
            .map((s) => FilterSuggestion.fromJson(s))
            .toList();
      } else {
        developer.log('Filter suggestions API error: ${response.statusCode}', name: 'AISuggestionService');
        return [];
      }
    } catch (e) {
      developer.log('Error getting filter suggestions: $e', name: 'AISuggestionService');
      return [];
    }
  }

  /// Analyze current filter effectiveness
  Future<Map<String, dynamic>> analyzeFilterEffectiveness({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final response = await _apiService.get(
        '/api/ai/analysis/filters?mode=$currentMode',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error analyzing filter effectiveness: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to analyze filter effectiveness: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Apply a filter suggestion
  Future<Map<String, dynamic>> applyFilterSuggestion(
    String suggestionId, {
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      
      final response = await _apiService.post(
        '/api/ai/suggestions/filters/$suggestionId/apply?mode=$currentMode',
        {},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error applying filter suggestion: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to apply filter suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  // ==================== BIO SUGGESTIONS ====================

  /// Generate bio improvement suggestions
  Future<List<BioSuggestion>> generateBioSuggestions(
    String currentBio,
    List<String> interests, {
    String? targetTone,
    int? targetLength,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      
      final requestBody = {
        'currentBio': currentBio,
        'interests': interests,
        if (targetTone != null) 'targetTone': targetTone,
        if (targetLength != null) 'targetLength': targetLength,
      };
      
      final response = await _apiService.post(
        '/api/ai/suggestions/bio',
        requestBody,
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final suggestions = data['suggestions'] as List;
        
        return suggestions
            .map((s) => BioSuggestion.fromJson(s))
            .toList();
      } else {
        developer.log('Bio suggestions API error: ${response.statusCode}', name: 'AISuggestionService');
        return [];
      }
    } catch (e) {
      developer.log('Error generating bio suggestions: $e', name: 'AISuggestionService');
      return [];
    }
  }

  /// Analyze bio effectiveness
  Future<BioAnalysis?> analyzeBioEffectiveness(String bio) async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.post(
        '/api/ai/analysis/bio',
        {'bio': bio},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        return BioAnalysis.fromJson(data['analysis']);
      } else {
        developer.log('Bio analysis API error: ${response.statusCode}', name: 'AISuggestionService');
        return null;
      }
    } catch (e) {
      developer.log('Error analyzing bio effectiveness: $e', name: 'AISuggestionService');
      return null;
    }
  }

  /// Apply a bio suggestion
  Future<Map<String, dynamic>> applyBioSuggestion(String suggestionId) async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.post(
        '/api/ai/suggestions/bio/$suggestionId/apply',
        {},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error applying bio suggestion: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to apply bio suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  // ==================== INTEREST SUGGESTIONS ====================

  /// Get interest expansion suggestions
  Future<List<InterestSuggestion>> getInterestSuggestions(
    List<String> currentInterests, {
    int maxSuggestions = 10,
    List<String>? preferredCategories,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      
      final requestBody = {
        'currentInterests': currentInterests,
        'maxSuggestions': maxSuggestions,
        if (preferredCategories != null) 'preferredCategories': preferredCategories,
      };
      
      final response = await _apiService.post(
        '/api/ai/suggestions/interests',
        requestBody,
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final suggestions = data['suggestions'] as List;
        
        return suggestions
            .map((s) => InterestSuggestion.fromJson(s))
            .toList();
      } else {
        developer.log('Interest suggestions API error: ${response.statusCode}', name: 'AISuggestionService');
        return [];
      }
    } catch (e) {
      developer.log('Error getting interest suggestions: $e', name: 'AISuggestionService');
      return [];
    }
  }

  /// Get interest recommendations based on profile analysis
  Future<List<InterestRecommendation>> getInterestRecommendations(
    List<String> currentInterests,
    String? bio, {
    String? location,
    int? age,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      
      final requestBody = {
        'currentInterests': currentInterests,
        if (bio != null) 'bio': bio,
        if (location != null) 'location': location,
        if (age != null) 'age': age,
      };
      
      final response = await _apiService.post(
        '/api/ai/recommendations/interests',
        requestBody,
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final recommendations = data['recommendations'] as List;
        
        return recommendations
            .map((r) => InterestRecommendation.fromJson(r))
            .toList();
      } else {
        developer.log('Interest recommendations API error: ${response.statusCode}', name: 'AISuggestionService');
        return [];
      }
    } catch (e) {
      developer.log('Error getting interest recommendations: $e', name: 'AISuggestionService');
      return [];
    }
  }

  /// Apply interest suggestions
  Future<Map<String, dynamic>> applyInterestSuggestions(
    List<String> newInterests,
  ) async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.post(
        '/api/ai/suggestions/interests/apply',
        {'newInterests': newInterests},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error applying interest suggestions: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to apply interest suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  // ==================== SUGGESTION EFFECTIVENESS TRACKING ====================

  /// Track suggestion effectiveness
  Future<Map<String, dynamic>> trackSuggestionEffectiveness(
    String suggestionId,
    String suggestionType,
    bool applied, {
    String? feedback,
    Map<String, dynamic>? beforeMetrics,
    Map<String, dynamic>? afterMetrics,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      
      final requestBody = {
        'suggestionId': suggestionId,
        'suggestionType': suggestionType,
        'applied': applied,
        'appliedAt': DateTime.now().toIso8601String(),
        if (feedback != null) 'feedback': feedback,
        if (beforeMetrics != null) 'beforeMetrics': beforeMetrics,
        if (afterMetrics != null) 'afterMetrics': afterMetrics,
      };
      
      final response = await _apiService.post(
        '/api/ai/suggestions/effectiveness',
        requestBody,
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error tracking suggestion effectiveness: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to track suggestion effectiveness: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get suggestion effectiveness history
  Future<List<SuggestionEffectiveness>> getSuggestionEffectivenessHistory({
    String? suggestionType,
    int limit = 50,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      
      String endpoint = '/api/ai/suggestions/effectiveness/history?limit=$limit';
      if (suggestionType != null) {
        endpoint += '&type=$suggestionType';
      }
      
      final response = await _apiService.get(endpoint, headers: headers);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final history = data['history'] as List;
        
        return history
            .map((h) => SuggestionEffectiveness.fromJson(h))
            .toList();
      } else {
        developer.log('Suggestion effectiveness history API error: ${response.statusCode}', name: 'AISuggestionService');
        return [];
      }
    } catch (e) {
      developer.log('Error getting suggestion effectiveness history: $e', name: 'AISuggestionService');
      return [];
    }
  }

  // ==================== DASHBOARD AND ANALYTICS ====================

  /// Get AI suggestion dashboard data
  Future<AISuggestionDashboard?> getSuggestionDashboard() async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.get(
        '/api/ai/suggestions/dashboard',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        return AISuggestionDashboard.fromJson(data);
      } else {
        developer.log('Suggestion dashboard API error: ${response.statusCode}', name: 'AISuggestionService');
        return null;
      }
    } catch (e) {
      developer.log('Error getting suggestion dashboard: $e', name: 'AISuggestionService');
      return null;
    }
  }

  /// Get profile optimization score
  Future<double> getProfileOptimizationScore() async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.get(
        '/api/ai/analysis/profile-optimization',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        return data['optimizationScore'].toDouble();
      } else {
        developer.log('Profile optimization score API error: ${response.statusCode}', name: 'AISuggestionService');
        return 0.0;
      }
    } catch (e) {
      developer.log('Error getting profile optimization score: $e', name: 'AISuggestionService');
      return 0.0;
    }
  }

  /// Dismiss a suggestion
  Future<Map<String, dynamic>> dismissSuggestion(String suggestionId) async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.post(
        '/api/ai/suggestions/$suggestionId/dismiss',
        {},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error dismissing suggestion: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to dismiss suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Refresh suggestions (generate new ones)
  Future<Map<String, dynamic>> refreshSuggestions() async {
    try {
      final headers = await _getAuthHeaders();
      
      final response = await _apiService.post(
        '/api/ai/suggestions/refresh',
        {},
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      developer.log('Error refreshing suggestions: $e', name: 'AISuggestionService');
      return {
        'success': false,
        'message': 'Failed to refresh suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }
}