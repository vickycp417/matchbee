// Challenge Service
// Service for managing challenges, progress tracking, and rewards

import 'dart:convert';
import 'dart:developer' as developer;
import '../api_service.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class ChallengeService {
  static final ChallengeService _instance = ChallengeService._internal();
  factory ChallengeService() => _instance;
  ChallengeService._internal();

  final ApiService _apiService = ApiService();

  // Challenge Management
  Future<List<Challenge>> getActiveChallenges() async {
    try {
      developer.log('Fetching active challenges', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/active');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final challenges = (data['challenges'] as List)
            .map((challenge) => Challenge.fromJson(challenge))
            .toList();
        
        developer.log('Active challenges fetched: ${challenges.length} items', name: 'ChallengeService');
        return challenges;
      } else {
        developer.log('Failed to fetch active challenges: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch active challenges');
      }
    } catch (e) {
      developer.log('Error fetching active challenges: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  Future<List<Challenge>> getChallengesByType(ChallengeType type) async {
    try {
      developer.log('Fetching challenges by type: $type', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/type/${type.name}');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final challenges = (data['challenges'] as List)
            .map((challenge) => Challenge.fromJson(challenge))
            .toList();
        
        developer.log('Challenges by type fetched: ${challenges.length} items', name: 'ChallengeService');
        return challenges;
      } else {
        developer.log('Failed to fetch challenges by type: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch challenges by type');
      }
    } catch (e) {
      developer.log('Error fetching challenges by type: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  Future<Challenge?> getChallengeById(String challengeId) async {
    try {
      developer.log('Fetching challenge by ID: $challengeId', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/$challengeId');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Challenge fetched successfully', name: 'ChallengeService');
        return Challenge.fromJson(data['challenge']);
      } else if (response.statusCode == 404) {
        developer.log('Challenge not found: $challengeId', name: 'ChallengeService');
        return null;
      } else {
        developer.log('Failed to fetch challenge: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch challenge');
      }
    } catch (e) {
      developer.log('Error fetching challenge: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  // Challenge Generation
  Future<List<Challenge>> generateDailyChallenges({int count = 3}) async {
    try {
      developer.log('Generating daily challenges: $count', name: 'ChallengeService');
      
      final request = ChallengeGenerationRequest(
        type: ChallengeType.daily,
        count: count,
      );
      
      final response = await _apiService.post('/api/gamification/challenges/generate', request.toJson());
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final challenges = (data['challenges'] as List)
            .map((challenge) => Challenge.fromJson(challenge))
            .toList();
        
        developer.log('Daily challenges generated: ${challenges.length} items', name: 'ChallengeService');
        return challenges;
      } else {
        developer.log('Failed to generate daily challenges: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to generate daily challenges');
      }
    } catch (e) {
      developer.log('Error generating daily challenges: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  Future<List<Challenge>> generateWeeklyChallenges({int count = 5}) async {
    try {
      developer.log('Generating weekly challenges: $count', name: 'ChallengeService');
      
      final request = ChallengeGenerationRequest(
        type: ChallengeType.weekly,
        count: count,
      );
      
      final response = await _apiService.post('/api/gamification/challenges/generate', request.toJson());
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final challenges = (data['challenges'] as List)
            .map((challenge) => Challenge.fromJson(challenge))
            .toList();
        
        developer.log('Weekly challenges generated: ${challenges.length} items', name: 'ChallengeService');
        return challenges;
      } else {
        developer.log('Failed to generate weekly challenges: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to generate weekly challenges');
      }
    } catch (e) {
      developer.log('Error generating weekly challenges: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  Future<List<Challenge>> generatePersonalizedChallenges({
    ChallengeDifficulty? difficulty,
    String? category,
    int count = 3,
  }) async {
    try {
      developer.log('Generating personalized challenges', name: 'ChallengeService');
      
      final request = ChallengeGenerationRequest(
        type: ChallengeType.daily,
        difficulty: difficulty,
        category: category,
        count: count,
      );
      
      final response = await _apiService.post('/api/gamification/challenges/generate/personalized', request.toJson());
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final challenges = (data['challenges'] as List)
            .map((challenge) => Challenge.fromJson(challenge))
            .toList();
        
        developer.log('Personalized challenges generated: ${challenges.length} items', name: 'ChallengeService');
        return challenges;
      } else {
        developer.log('Failed to generate personalized challenges: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to generate personalized challenges');
      }
    } catch (e) {
      developer.log('Error generating personalized challenges: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  // Challenge Progress Tracking
  Future<ChallengeProgress> getChallengeProgress(String challengeId) async {
    try {
      developer.log('Fetching challenge progress: $challengeId', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/$challengeId/progress');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Challenge progress fetched successfully', name: 'ChallengeService');
        return ChallengeProgress.fromJson(data['progress']);
      } else {
        developer.log('Failed to fetch challenge progress: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch challenge progress');
      }
    } catch (e) {
      developer.log('Error fetching challenge progress: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  Future<bool> updateChallengeProgress(String challengeId, int progress, {Map<String, dynamic>? metadata}) async {
    try {
      developer.log('Updating challenge progress: $challengeId -> $progress', name: 'ChallengeService');
      
      final response = await _apiService.post('/api/gamification/challenges/$challengeId/progress', {
        'progress': progress,
        'metadata': metadata,
      });
      
      if (response.statusCode == 200) {
        developer.log('Challenge progress updated successfully', name: 'ChallengeService');
        return true;
      } else {
        developer.log('Failed to update challenge progress: ${response.statusCode}', name: 'ChallengeService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating challenge progress: $e', name: 'ChallengeService');
      return false;
    }
  }

  // Challenge Completion
  Future<ChallengeCompletionResponse?> completeChallenge(String challengeId) async {
    try {
      developer.log('Completing challenge: $challengeId', name: 'ChallengeService');
      
      final response = await _apiService.post('/api/gamification/challenges/$challengeId/complete', {});
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Challenge completed successfully', name: 'ChallengeService');
        return ChallengeCompletionResponse.fromJson(data);
      } else {
        developer.log('Failed to complete challenge: ${response.statusCode}', name: 'ChallengeService');
        return null;
      }
    } catch (e) {
      developer.log('Error completing challenge: $e', name: 'ChallengeService');
      return null;
    }
  }

  Future<bool> claimChallengeReward(String challengeId) async {
    try {
      developer.log('Claiming challenge reward: $challengeId', name: 'ChallengeService');
      
      final response = await _apiService.post('/api/gamification/challenges/$challengeId/claim', {});
      
      if (response.statusCode == 200) {
        developer.log('Challenge reward claimed successfully', name: 'ChallengeService');
        return true;
      } else {
        developer.log('Failed to claim challenge reward: ${response.statusCode}', name: 'ChallengeService');
        return false;
      }
    } catch (e) {
      developer.log('Error claiming challenge reward: $e', name: 'ChallengeService');
      return false;
    }
  }

  // Challenge Categories
  Future<List<ChallengeCategory>> getChallengeCategories() async {
    try {
      developer.log('Fetching challenge categories', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/categories');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final categories = (data['categories'] as List)
            .map((category) => ChallengeCategory.fromJson(category))
            .toList();
        
        developer.log('Challenge categories fetched: ${categories.length} items', name: 'ChallengeService');
        return categories;
      } else {
        developer.log('Failed to fetch challenge categories: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch challenge categories');
      }
    } catch (e) {
      developer.log('Error fetching challenge categories: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  // Challenge Statistics
  Future<ChallengeStatistics> getChallengeStatistics() async {
    try {
      developer.log('Fetching challenge statistics', name: 'ChallengeService');
      
      final response = await _apiService.get('/api/gamification/challenges/statistics');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Challenge statistics fetched successfully', name: 'ChallengeService');
        return ChallengeStatistics.fromJson(data['statistics']);
      } else {
        developer.log('Failed to fetch challenge statistics: ${response.statusCode}', name: 'ChallengeService');
        throw Exception('Failed to fetch challenge statistics');
      }
    } catch (e) {
      developer.log('Error fetching challenge statistics: $e', name: 'ChallengeService');
      rethrow;
    }
  }

  // Challenge Action Tracking
  Future<void> trackChallengeAction(String action, {Map<String, dynamic>? context}) async {
    try {
      developer.log('Tracking challenge action: $action', name: 'ChallengeService');
      
      // Get active challenges that might be affected by this action
      final activeChallenges = await getActiveChallenges();
      
      for (final challenge in activeChallenges) {
        if (_shouldUpdateChallengeForAction(challenge, action)) {
          await _updateChallengeForAction(challenge, action, context);
        }
      }
    } catch (e) {
      developer.log('Error tracking challenge action: $e', name: 'ChallengeService');
      // Don't rethrow - challenge tracking failures shouldn't break core functionality
    }
  }

  bool _shouldUpdateChallengeForAction(Challenge challenge, String action) {
    // Define which actions affect which challenge categories
    final actionChallengeMap = {
      'swipe_right': ['engagement', 'activity', 'matching'],
      'swipe_left': ['engagement', 'activity'],
      'match_created': ['matching', 'success'],
      'message_sent': ['communication', 'engagement'],
      'profile_update': ['profile', 'improvement'],
      'photo_upload': ['profile', 'content'],
      'login': ['consistency', 'activity'],
    };

    final relevantCategories = actionChallengeMap[action] ?? [];
    return relevantCategories.contains(challenge.category.toLowerCase());
  }

  Future<void> _updateChallengeForAction(Challenge challenge, String action, Map<String, dynamic>? context) async {
    try {
      // Calculate progress increment based on action
      int progressIncrement = 1;
      
      // Some actions might have different weights
      if (action == 'match_created') {
        progressIncrement = 5;
      } else if (action == 'message_sent') {
        progressIncrement = 2;
      }

      final newProgress = challenge.progress.current + progressIncrement;
      await updateChallengeProgress(challenge.id, newProgress, metadata: {
        'action': action,
        'context': context,
        'timestamp': DateTime.now().toIso8601String(),
      });

      // Check if challenge is completed
      if (newProgress >= challenge.progress.target) {
        await completeChallenge(challenge.id);
      }
    } catch (e) {
      developer.log('Error updating challenge for action: $e', name: 'ChallengeService');
    }
  }
}