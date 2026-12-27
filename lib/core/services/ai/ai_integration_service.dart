import 'dart:developer' as developer;

import 'package:matchgpt/shared/models/ai/ai_suggestion_models.dart';
import 'ai_suggestion_service.dart';
import '../filter/filter_api_service.dart';
import '../profile/user_api_service.dart';

/// Service for integrating AI suggestions across the application
class AIIntegrationService {
  static final AIIntegrationService _instance = AIIntegrationService._internal();
  factory AIIntegrationService() => _instance;
  AIIntegrationService._internal();

  final AISuggestionService _aiSuggestionService = AISuggestionService();
  final FilterApiService _filterApiService = FilterApiService();
  final UserApiService _userApiService = UserApiService();

  // ==================== COMPREHENSIVE AI DASHBOARD ====================

  /// Get comprehensive AI suggestions dashboard
  Future<Map<String, dynamic>> getAISuggestionsDashboard() async {
    try {
      final dashboard = await _aiSuggestionService.getSuggestionDashboard();
      
      if (dashboard != null) {
        return {
          'success': true,
          'dashboard': dashboard.toJson(),
          'hasActiveSuggestions': dashboard.activeSuggestions.isNotEmpty,
          'totalActiveSuggestions': dashboard.activeSuggestions.length,
          'filterSuggestions': dashboard.activeSuggestions
              .where((s) => s.type == 'filter_optimization')
              .length,
          'bioSuggestions': dashboard.activeSuggestions
              .where((s) => s.type == 'bio_improvement')
              .length,
          'interestSuggestions': dashboard.activeSuggestions
              .where((s) => s.type == 'interest_expansion')
              .length,
        };
      } else {
        return {
          'success': false,
          'message': 'Failed to load AI suggestions dashboard',
        };
      }
    } catch (e) {
      developer.log('Error getting AI suggestions dashboard: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to load AI suggestions dashboard: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get personalized suggestions for a user
  Future<Map<String, dynamic>> getPersonalizedSuggestions(
    String userId, {
    String? mode,
    int maxSuggestions = 5,
  }) async {
    try {
      // Get user profile for context
      final profile = await _userApiService.getUserProfile(userId);
      
      if (profile['success'] == false) {
        return profile;
      }
      
      final userData = profile['user'] ?? profile['data'];
      final currentBio = userData['bio'] ?? '';
      final currentInterests = List<String>.from(userData['interests'] ?? []);
      
      // Get suggestions from all categories
      final filterSuggestions = await _aiSuggestionService.getFilterSuggestions(mode: mode);
      final bioSuggestions = await _aiSuggestionService.generateBioSuggestions(currentBio, currentInterests);
      final interestSuggestions = await _aiSuggestionService.getInterestSuggestions(currentInterests);
      
      // Combine and prioritize suggestions
      final allSuggestions = <AISuggestion>[
        ...filterSuggestions,
        ...bioSuggestions,
        ...interestSuggestions,
      ];
      
      // Sort by confidence and take top suggestions
      allSuggestions.sort((a, b) => b.confidence.compareTo(a.confidence));
      final topSuggestions = allSuggestions.take(maxSuggestions).toList();
      
      return {
        'success': true,
        'suggestions': topSuggestions.map((s) => s.toJson()).toList(),
        'totalSuggestions': allSuggestions.length,
        'filterSuggestions': filterSuggestions.length,
        'bioSuggestions': bioSuggestions.length,
        'interestSuggestions': interestSuggestions.length,
        'userId': userId,
        'mode': mode,
      };
    } catch (e) {
      developer.log('Error getting personalized suggestions: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to get personalized suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Apply multiple suggestions at once
  Future<Map<String, dynamic>> applyMultipleSuggestions(
    String userId,
    List<Map<String, dynamic>> suggestions, {
    String? mode,
  }) async {
    try {
      final results = <String, dynamic>{};
      final appliedSuggestions = <String>[];
      final failedSuggestions = <String>[];
      
      for (final suggestion in suggestions) {
        final suggestionId = suggestion['id'];
        final suggestionType = suggestion['type'];
        
        try {
          switch (suggestionType) {
            case 'filter_optimization':
              final result = await _filterApiService.applyAIFilterSuggestion(suggestionId, mode: mode);
              if (result['success'] == true) {
                appliedSuggestions.add(suggestionId);
              } else {
                failedSuggestions.add(suggestionId);
              }
              results['filter_$suggestionId'] = result;
              break;
              
            case 'bio_improvement':
              final newBio = suggestion['suggestedBio'];
              final result = await _userApiService.applyBioSuggestion(userId, suggestionId, newBio);
              if (result['success'] == true) {
                appliedSuggestions.add(suggestionId);
              } else {
                failedSuggestions.add(suggestionId);
              }
              results['bio_$suggestionId'] = result;
              break;
              
            case 'interest_expansion':
              final newInterests = List<String>.from(suggestion['suggestedInterests']);
              final result = await _userApiService.applyInterestSuggestions(userId, newInterests, [suggestionId]);
              if (result['success'] == true) {
                appliedSuggestions.add(suggestionId);
              } else {
                failedSuggestions.add(suggestionId);
              }
              results['interest_$suggestionId'] = result;
              break;
              
            default:
              failedSuggestions.add(suggestionId);
              results['unknown_$suggestionId'] = {
                'success': false,
                'message': 'Unknown suggestion type: $suggestionType',
              };
          }
        } catch (e) {
          failedSuggestions.add(suggestionId);
          results['error_$suggestionId'] = {
            'success': false,
            'message': 'Failed to apply suggestion: ${e.toString()}',
            'error': e.toString(),
          };
        }
      }
      
      return {
        'success': appliedSuggestions.isNotEmpty,
        'appliedSuggestions': appliedSuggestions,
        'failedSuggestions': failedSuggestions,
        'totalApplied': appliedSuggestions.length,
        'totalFailed': failedSuggestions.length,
        'results': results,
        'message': appliedSuggestions.isNotEmpty
            ? 'Applied ${appliedSuggestions.length} of ${suggestions.length} suggestions'
            : 'Failed to apply any suggestions',
      };
    } catch (e) {
      developer.log('Error applying multiple suggestions: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to apply suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get suggestion impact analysis
  Future<Map<String, dynamic>> getSuggestionImpactAnalysis(String userId) async {
    try {
      // Get suggestion effectiveness history
      final filterHistory = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'filter_optimization',
      );
      
      final bioHistory = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'bio_improvement',
      );
      
      final interestHistory = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'interest_expansion',
      );
      
      // Calculate impact metrics
      final totalSuggestions = filterHistory.length + bioHistory.length + interestHistory.length;
      final appliedSuggestions = [
        ...filterHistory.where((h) => h.applied),
        ...bioHistory.where((h) => h.applied),
        ...interestHistory.where((h) => h.applied),
      ];
      
      final averageEffectiveness = appliedSuggestions.isNotEmpty
          ? appliedSuggestions.map((s) => s.effectivenessScore).reduce((a, b) => a + b) / appliedSuggestions.length
          : 0.0;
      
      // Get current optimization score
      final optimizationScore = await _aiSuggestionService.getProfileOptimizationScore();
      
      return {
        'success': true,
        'totalSuggestions': totalSuggestions,
        'appliedSuggestions': appliedSuggestions.length,
        'applicationRate': totalSuggestions > 0 ? appliedSuggestions.length / totalSuggestions : 0.0,
        'averageEffectiveness': averageEffectiveness,
        'optimizationScore': optimizationScore,
        'impactByType': {
          'filter_optimization': {
            'total': filterHistory.length,
            'applied': filterHistory.where((h) => h.applied).length,
            'effectiveness': filterHistory.where((h) => h.applied).isNotEmpty
                ? filterHistory.where((h) => h.applied).map((h) => h.effectivenessScore).reduce((a, b) => a + b) / filterHistory.where((h) => h.applied).length
                : 0.0,
          },
          'bio_improvement': {
            'total': bioHistory.length,
            'applied': bioHistory.where((h) => h.applied).length,
            'effectiveness': bioHistory.where((h) => h.applied).isNotEmpty
                ? bioHistory.where((h) => h.applied).map((h) => h.effectivenessScore).reduce((a, b) => a + b) / bioHistory.where((h) => h.applied).length
                : 0.0,
          },
          'interest_expansion': {
            'total': interestHistory.length,
            'applied': interestHistory.where((h) => h.applied).length,
            'effectiveness': interestHistory.where((h) => h.applied).isNotEmpty
                ? interestHistory.where((h) => h.applied).map((h) => h.effectivenessScore).reduce((a, b) => a + b) / interestHistory.where((h) => h.applied).length
                : 0.0,
          },
        },
        'userId': userId,
      };
    } catch (e) {
      developer.log('Error getting suggestion impact analysis: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to get suggestion impact analysis: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Refresh all AI suggestions
  Future<Map<String, dynamic>> refreshAllSuggestions() async {
    try {
      final result = await _aiSuggestionService.refreshSuggestions();
      
      return {
        'success': result['success'] ?? true,
        'message': 'All AI suggestions refreshed successfully',
        'refreshedAt': DateTime.now().toIso8601String(),
      };
    } catch (e) {
      developer.log('Error refreshing all suggestions: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to refresh AI suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get AI suggestion settings and preferences
  Future<Map<String, dynamic>> getAISuggestionSettings() async {
    try {
      // This would typically come from user preferences or settings API
      // For now, return default settings
      return {
        'success': true,
        'settings': {
          'enableFilterSuggestions': true,
          'enableBioSuggestions': true,
          'enableInterestSuggestions': true,
          'suggestionFrequency': 'daily', // daily, weekly, manual
          'maxSuggestionsPerType': 3,
          'autoApplyHighConfidence': false,
          'confidenceThreshold': 0.8,
          'notifyOnNewSuggestions': true,
        },
      };
    } catch (e) {
      developer.log('Error getting AI suggestion settings: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to get AI suggestion settings: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Update AI suggestion settings
  Future<Map<String, dynamic>> updateAISuggestionSettings(
    Map<String, dynamic> settings,
  ) async {
    try {
      // This would typically update user preferences via API
      // For now, just return success
      return {
        'success': true,
        'message': 'AI suggestion settings updated successfully',
        'settings': settings,
        'updatedAt': DateTime.now().toIso8601String(),
      };
    } catch (e) {
      developer.log('Error updating AI suggestion settings: $e', name: 'AIIntegrationService');
      return {
        'success': false,
        'message': 'Failed to update AI suggestion settings: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }
}