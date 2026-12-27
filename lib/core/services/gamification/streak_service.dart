// Streak Service
// Service for managing login streaks, challenge streaks, and quiz streaks

import 'dart:convert';
import 'dart:developer' as developer;
import '../api_service.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class StreakService {
  static final StreakService _instance = StreakService._internal();
  factory StreakService() => _instance;
  StreakService._internal();

  final ApiService _apiService = ApiService();

  // Login Streak Management
  Future<LoginStreak> getLoginStreak() async {
    try {
      developer.log('Fetching login streak', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/login');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Login streak fetched successfully', name: 'StreakService');
        return LoginStreak.fromJson(data['loginStreak']);
      } else {
        developer.log('Failed to fetch login streak: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch login streak');
      }
    } catch (e) {
      developer.log('Error fetching login streak: $e', name: 'StreakService');
      rethrow;
    }
  }

  Future<bool> updateLoginStreak() async {
    try {
      developer.log('Updating login streak', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/login/update', {
        'loginTime': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final streakData = data['streak'];
        developer.log('Login streak updated: ${streakData['current']} days', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to update login streak: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating login streak: $e', name: 'StreakService');
      return false;
    }
  }

  Future<bool> claimLoginReward() async {
    try {
      developer.log('Claiming login reward', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/login/claim', {});
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final pointsEarned = data['pointsEarned'] ?? 0;
        final streakBonus = data['streakBonus'] ?? 0;
        developer.log('Login reward claimed: $pointsEarned points (bonus: $streakBonus)', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to claim login reward: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error claiming login reward: $e', name: 'StreakService');
      return false;
    }
  }

  // Challenge Streak Management
  Future<ChallengeStreak> getChallengeStreak() async {
    try {
      developer.log('Fetching challenge streak', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/challenges');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Challenge streak fetched successfully', name: 'StreakService');
        return ChallengeStreak.fromJson(data['challengeStreak']);
      } else {
        developer.log('Failed to fetch challenge streak: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch challenge streak');
      }
    } catch (e) {
      developer.log('Error fetching challenge streak: $e', name: 'StreakService');
      rethrow;
    }
  }

  Future<bool> updateChallengeStreak(String challengeId) async {
    try {
      developer.log('Updating challenge streak for: $challengeId', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/challenges/update', {
        'challengeId': challengeId,
        'completedAt': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final streakData = data['streak'];
        developer.log('Challenge streak updated: ${streakData['current']} days', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to update challenge streak: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating challenge streak: $e', name: 'StreakService');
      return false;
    }
  }

  // Quiz Streak Management
  Future<QuizStreak> getQuizStreak() async {
    try {
      developer.log('Fetching quiz streak', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/quiz');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Quiz streak fetched successfully', name: 'StreakService');
        return QuizStreak.fromJson(data['quizStreak']);
      } else {
        developer.log('Failed to fetch quiz streak: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch quiz streak');
      }
    } catch (e) {
      developer.log('Error fetching quiz streak: $e', name: 'StreakService');
      rethrow;
    }
  }

  Future<bool> updateQuizStreak(String quizId, int score, int maxScore) async {
    try {
      developer.log('Updating quiz streak for: $quizId', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/quiz/update', {
        'quizId': quizId,
        'score': score,
        'maxScore': maxScore,
        'completedAt': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final streakData = data['streak'];
        developer.log('Quiz streak updated: ${streakData['current']} days', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to update quiz streak: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating quiz streak: $e', name: 'StreakService');
      return false;
    }
  }

  // All Streaks Management
  Future<StreakData> getAllStreaks() async {
    try {
      developer.log('Fetching all streaks', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/all');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('All streaks fetched successfully', name: 'StreakService');
        return StreakData.fromJson(data['streaks']);
      } else {
        developer.log('Failed to fetch all streaks: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch all streaks');
      }
    } catch (e) {
      developer.log('Error fetching all streaks: $e', name: 'StreakService');
      rethrow;
    }
  }

  // Streak Milestones
  Future<List<StreakMilestone>> getStreakMilestones(String streakType) async {
    try {
      developer.log('Fetching streak milestones for: $streakType', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/$streakType/milestones');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final milestones = (data['milestones'] as List)
            .map((milestone) => StreakMilestone.fromJson(milestone))
            .toList();
        
        developer.log('Streak milestones fetched: ${milestones.length} items', name: 'StreakService');
        return milestones;
      } else {
        developer.log('Failed to fetch streak milestones: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch streak milestones');
      }
    } catch (e) {
      developer.log('Error fetching streak milestones: $e', name: 'StreakService');
      rethrow;
    }
  }

  Future<bool> claimMilestoneReward(String streakType, int milestoneDay) async {
    try {
      developer.log('Claiming milestone reward: $streakType - $milestoneDay days', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/$streakType/milestones/claim', {
        'milestoneDay': milestoneDay,
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final pointsEarned = data['pointsEarned'] ?? 0;
        developer.log('Milestone reward claimed: $pointsEarned points', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to claim milestone reward: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error claiming milestone reward: $e', name: 'StreakService');
      return false;
    }
  }

  // Streak Bonus Calculations
  int calculateStreakBonus(int streakDays, int basePoints) {
    // Calculate bonus based on streak length
    if (streakDays >= 30) {
      return (basePoints * 0.5).round(); // 50% bonus for 30+ days
    } else if (streakDays >= 14) {
      return (basePoints * 0.3).round(); // 30% bonus for 14+ days
    } else if (streakDays >= 7) {
      return (basePoints * 0.2).round(); // 20% bonus for 7+ days
    } else if (streakDays >= 3) {
      return (basePoints * 0.1).round(); // 10% bonus for 3+ days
    }
    return 0; // No bonus for streaks less than 3 days
  }

  double calculateStreakMultiplier(int streakDays) {
    // Calculate multiplier based on streak length
    if (streakDays >= 30) {
      return 2.0; // 2x multiplier for 30+ days
    } else if (streakDays >= 14) {
      return 1.5; // 1.5x multiplier for 14+ days
    } else if (streakDays >= 7) {
      return 1.3; // 1.3x multiplier for 7+ days
    } else if (streakDays >= 3) {
      return 1.1; // 1.1x multiplier for 3+ days
    }
    return 1.0; // No multiplier for streaks less than 3 days
  }

  // Streak Recovery
  Future<bool> canRecoverStreak(String streakType) async {
    try {
      developer.log('Checking streak recovery for: $streakType', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/$streakType/recovery/check');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final canRecover = data['canRecover'] ?? false;
        developer.log('Streak recovery check: $canRecover', name: 'StreakService');
        return canRecover;
      } else {
        developer.log('Failed to check streak recovery: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error checking streak recovery: $e', name: 'StreakService');
      return false;
    }
  }

  Future<bool> recoverStreak(String streakType, int pointsCost) async {
    try {
      developer.log('Recovering streak: $streakType for $pointsCost points', name: 'StreakService');
      
      final response = await _apiService.post('/api/gamification/streaks/$streakType/recovery/recover', {
        'pointsCost': pointsCost,
      });
      
      if (response.statusCode == 200) {
        developer.log('Streak recovered successfully', name: 'StreakService');
        return true;
      } else {
        developer.log('Failed to recover streak: ${response.statusCode}', name: 'StreakService');
        return false;
      }
    } catch (e) {
      developer.log('Error recovering streak: $e', name: 'StreakService');
      return false;
    }
  }

  // Streak Statistics
  Future<Map<String, dynamic>> getStreakStatistics() async {
    try {
      developer.log('Fetching streak statistics', name: 'StreakService');
      
      final response = await _apiService.get('/api/gamification/streaks/statistics');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Streak statistics fetched successfully', name: 'StreakService');
        return data['statistics'];
      } else {
        developer.log('Failed to fetch streak statistics: ${response.statusCode}', name: 'StreakService');
        throw Exception('Failed to fetch streak statistics');
      }
    } catch (e) {
      developer.log('Error fetching streak statistics: $e', name: 'StreakService');
      rethrow;
    }
  }

  // Streak Notifications
  Future<bool> shouldShowStreakReminder(String streakType) async {
    try {
      final response = await _apiService.get('/api/gamification/streaks/$streakType/reminder/check');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['shouldRemind'] ?? false;
      }
      return false;
    } catch (e) {
      developer.log('Error checking streak reminder: $e', name: 'StreakService');
      return false;
    }
  }

  Future<String?> getStreakMotivationalMessage(String streakType, int currentStreak) async {
    try {
      final response = await _apiService.get('/api/gamification/streaks/$streakType/motivation?streak=$currentStreak');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['message'];
      }
      return null;
    } catch (e) {
      developer.log('Error getting motivational message: $e', name: 'StreakService');
      return null;
    }
  }
}