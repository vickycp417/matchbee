// Gamification Service
// Core service for managing gamification features including points, challenges, and streaks

import 'dart:convert';
import 'dart:developer' as developer;
import '../api_service.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class GamificationService {
  static final GamificationService _instance = GamificationService._internal();
  factory GamificationService() => _instance;
  GamificationService._internal();

  final ApiService _apiService = ApiService();

  // Dashboard and Overview
  Future<GamificationDashboard> getDashboard() async {
    try {
      developer.log('Fetching gamification dashboard', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/dashboard');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Dashboard fetched successfully', name: 'GamificationService');
        return GamificationDashboard.fromJson(data['dashboard']);
      } else {
        developer.log('Failed to fetch dashboard: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch gamification dashboard');
      }
    } catch (e) {
      developer.log('Error fetching dashboard: $e', name: 'GamificationService');
      rethrow;
    }
  }

  // Points Management
  Future<PointsInfo> getPointsBalance() async {
    try {
      developer.log('Fetching points balance', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/points/balance');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Points balance fetched successfully', name: 'GamificationService');
        return PointsInfo.fromJson(data['points']);
      } else {
        developer.log('Failed to fetch points balance: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch points balance');
      }
    } catch (e) {
      developer.log('Error fetching points balance: $e', name: 'GamificationService');
      rethrow;
    }
  }

  Future<List<PointsTransaction>> getTransactionHistory({
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      developer.log('Fetching transaction history', name: 'GamificationService');
      
      final response = await _apiService.get(
        '/api/gamification/points/transactions?limit=$limit&offset=$offset'
      );
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final transactions = (data['transactions'] as List)
            .map((transaction) => PointsTransaction.fromJson(transaction))
            .toList();
        
        developer.log('Transaction history fetched: ${transactions.length} items', name: 'GamificationService');
        return transactions;
      } else {
        developer.log('Failed to fetch transaction history: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch transaction history');
      }
    } catch (e) {
      developer.log('Error fetching transaction history: $e', name: 'GamificationService');
      rethrow;
    }
  }

  Future<bool> awardPoints(String source, int points, {Map<String, dynamic>? metadata}) async {
    try {
      developer.log('Awarding points: $points from $source', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/points/award', {
        'source': source,
        'points': points,
        'metadata': metadata,
      });
      
      if (response.statusCode == 200) {
        developer.log('Points awarded successfully', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to award points: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error awarding points: $e', name: 'GamificationService');
      return false;
    }
  }

  Future<bool> spendPoints(String purpose, int points, {Map<String, dynamic>? metadata}) async {
    try {
      developer.log('Spending points: $points for $purpose', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/points/spend', {
        'purpose': purpose,
        'points': points,
        'metadata': metadata,
      });
      
      if (response.statusCode == 200) {
        developer.log('Points spent successfully', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to spend points: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error spending points: $e', name: 'GamificationService');
      return false;
    }
  }

  // Streak Management
  Future<StreakData> getAllStreaks() async {
    try {
      developer.log('Fetching all streaks', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/streaks');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Streaks fetched successfully', name: 'GamificationService');
        return StreakData.fromJson(data['streaks']);
      } else {
        developer.log('Failed to fetch streaks: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch streaks');
      }
    } catch (e) {
      developer.log('Error fetching streaks: $e', name: 'GamificationService');
      rethrow;
    }
  }

  Future<bool> claimLoginReward() async {
    try {
      developer.log('Claiming login reward', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/streaks/login/claim', {});
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final pointsEarned = data['pointsEarned'] ?? 0;
        developer.log('Login reward claimed: $pointsEarned points', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to claim login reward: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error claiming login reward: $e', name: 'GamificationService');
      return false;
    }
  }

  Future<bool> updateLoginStreak() async {
    try {
      developer.log('Updating login streak', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/streaks/login/update', {});
      
      if (response.statusCode == 200) {
        developer.log('Login streak updated successfully', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to update login streak: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating login streak: $e', name: 'GamificationService');
      return false;
    }
  }

  // Achievement Management
  Future<List<Achievement>> getAchievements() async {
    try {
      developer.log('Fetching achievements', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/achievements');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final achievements = (data['achievements'] as List)
            .map((achievement) => Achievement.fromJson(achievement))
            .toList();
        
        developer.log('Achievements fetched: ${achievements.length} items', name: 'GamificationService');
        return achievements;
      } else {
        developer.log('Failed to fetch achievements: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch achievements');
      }
    } catch (e) {
      developer.log('Error fetching achievements: $e', name: 'GamificationService');
      rethrow;
    }
  }

  // Swipe Management
  Future<SwipeStatus> getSwipeStatus() async {
    try {
      developer.log('Fetching swipe status', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/swipes/status');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Swipe status fetched successfully', name: 'GamificationService');
        return SwipeStatus.fromJson(data['swipeStatus']);
      } else {
        developer.log('Failed to fetch swipe status: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch swipe status');
      }
    } catch (e) {
      developer.log('Error fetching swipe status: $e', name: 'GamificationService');
      rethrow;
    }
  }

  Future<bool> useSwipe() async {
    try {
      developer.log('Using swipe', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/swipes/use', {});
      
      if (response.statusCode == 200) {
        developer.log('Swipe used successfully', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to use swipe: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error using swipe: $e', name: 'GamificationService');
      return false;
    }
  }

  Future<bool> addEmergencySwipes(int count, String source, {Map<String, dynamic>? metadata}) async {
    try {
      developer.log('Adding emergency swipes: $count from $source', name: 'GamificationService');
      
      final response = await _apiService.post('/api/gamification/swipes/emergency/add', {
        'count': count,
        'source': source,
        'metadata': metadata,
      });
      
      if (response.statusCode == 200) {
        developer.log('Emergency swipes added successfully', name: 'GamificationService');
        return true;
      } else {
        developer.log('Failed to add emergency swipes: ${response.statusCode}', name: 'GamificationService');
        return false;
      }
    } catch (e) {
      developer.log('Error adding emergency swipes: $e', name: 'GamificationService');
      return false;
    }
  }

  // Integration hooks for existing user actions
  Future<void> onUserAction(String action, {Map<String, dynamic>? context}) async {
    try {
      developer.log('Processing user action: $action', name: 'GamificationService');
      
      // Define point values for different actions
      final actionPoints = {
        'profile_complete': 50,
        'photo_upload': 25,
        'bio_update': 15,
        'swipe_right': 5,
        'swipe_left': 2,
        'match_created': 25,
        'message_sent': 10,
        'message_received': 5,
        'profile_view': 1,
        'filter_update': 5,
        'login': 10,
      };

      final points = actionPoints[action];
      if (points != null) {
        await awardPoints(action, points, metadata: context);
        
        // Update streaks for specific actions
        if (action == 'login') {
          await updateLoginStreak();
        }
      }
    } catch (e) {
      developer.log('Error processing user action: $e', name: 'GamificationService');
      // Don't rethrow - gamification failures shouldn't break core functionality
    }
  }

  // Weekly Progress
  Future<WeeklyProgress> getWeeklyProgress() async {
    try {
      developer.log('Fetching weekly progress', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/progress/weekly');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Weekly progress fetched successfully', name: 'GamificationService');
        return WeeklyProgress.fromJson(data['weeklyProgress']);
      } else {
        developer.log('Failed to fetch weekly progress: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch weekly progress');
      }
    } catch (e) {
      developer.log('Error fetching weekly progress: $e', name: 'GamificationService');
      rethrow;
    }
  }

  // Today's Summary
  Future<TodaysSummary> getTodaysSummary() async {
    try {
      developer.log('Fetching today\'s summary', name: 'GamificationService');
      
      final response = await _apiService.get('/api/gamification/summary/today');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Today\'s summary fetched successfully', name: 'GamificationService');
        return TodaysSummary.fromJson(data['todaysSummary']);
      } else {
        developer.log('Failed to fetch today\'s summary: ${response.statusCode}', name: 'GamificationService');
        throw Exception('Failed to fetch today\'s summary');
      }
    } catch (e) {
      developer.log('Error fetching today\'s summary: $e', name: 'GamificationService');
      rethrow;
    }
  }
}