// Emergency Swipes Service
// Service for managing emergency swipe earning methods

import 'dart:convert';
import 'dart:developer' as developer;
import '../api_service.dart';
import '../../../shared/models/gamification/emergency_swipes_models.dart';

class EmergencySwipesService {
  static final EmergencySwipesService _instance = EmergencySwipesService._internal();
  factory EmergencySwipesService() => _instance;
  EmergencySwipesService._internal();

  final ApiService _apiService = ApiService();

  // Get Emergency Swipe Options
  Future<EmergencySwipeOptions> getEmergencySwipeOptions() async {
    try {
      developer.log('Fetching emergency swipe options', name: 'EmergencySwipesService');
      
      final response = await _apiService.get('/api/gamification/emergency-swipes/options');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Emergency swipe options fetched successfully', name: 'EmergencySwipesService');
        return EmergencySwipeOptions.fromJson(data['options']);
      } else {
        developer.log('Failed to fetch emergency swipe options: ${response.statusCode}', name: 'EmergencySwipesService');
        throw Exception('Failed to fetch emergency swipe options');
      }
    } catch (e) {
      developer.log('Error fetching emergency swipe options: $e', name: 'EmergencySwipesService');
      rethrow;
    }
  }

  // Watch Ad for Swipes
  Future<bool> watchAdForSwipes() async {
    try {
      developer.log('Watching ad for swipes', name: 'EmergencySwipesService');
      
      final response = await _apiService.post('/api/gamification/emergency-swipes/watch-ad', {});
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final swipesEarned = data['swipesEarned'] ?? 0;
        developer.log('Ad watched successfully, earned $swipesEarned swipes', name: 'EmergencySwipesService');
        return true;
      } else {
        developer.log('Failed to watch ad: ${response.statusCode}', name: 'EmergencySwipesService');
        return false;
      }
    } catch (e) {
      developer.log('Error watching ad: $e', name: 'EmergencySwipesService');
      return false;
    }
  }

  // Get Mini Challenge
  Future<MiniChallenge> getMiniChallenge() async {
    try {
      developer.log('Fetching mini challenge', name: 'EmergencySwipesService');
      
      final response = await _apiService.get('/api/gamification/emergency-swipes/mini-challenge');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Mini challenge fetched successfully', name: 'EmergencySwipesService');
        return MiniChallenge.fromJson(data['challenge']);
      } else {
        developer.log('Failed to fetch mini challenge: ${response.statusCode}', name: 'EmergencySwipesService');
        throw Exception('Failed to fetch mini challenge');
      }
    } catch (e) {
      developer.log('Error fetching mini challenge: $e', name: 'EmergencySwipesService');
      rethrow;
    }
  }

  // Submit Mini Challenge Answer
  Future<MiniChallengeResult> submitMiniChallengeAnswer(MiniChallengeResponse response) async {
    try {
      developer.log('Submitting mini challenge answer', name: 'EmergencySwipesService');
      
      final apiResponse = await _apiService.post(
        '/api/gamification/emergency-swipes/mini-challenge/submit',
        response.toJson(),
      );
      
      if (apiResponse.statusCode == 200) {
        final data = jsonDecode(apiResponse.body);
        developer.log('Mini challenge answer submitted successfully', name: 'EmergencySwipesService');
        return MiniChallengeResult.fromJson(data['result']);
      } else {
        developer.log('Failed to submit mini challenge answer: ${apiResponse.statusCode}', name: 'EmergencySwipesService');
        throw Exception('Failed to submit mini challenge answer');
      }
    } catch (e) {
      developer.log('Error submitting mini challenge answer: $e', name: 'EmergencySwipesService');
      rethrow;
    }
  }

  // Upload Content for Swipes
  Future<bool> uploadContentForSwipes(String contentType, String filePath) async {
    try {
      developer.log('Uploading content for swipes: $contentType', name: 'EmergencySwipesService');
      
      // This would typically involve multipart file upload
      // For now, we'll simulate with a regular POST
      final response = await _apiService.post('/api/gamification/emergency-swipes/upload-content', {
        'contentType': contentType,
        'filePath': filePath,
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final swipesEarned = data['swipesEarned'] ?? 0;
        developer.log('Content uploaded successfully, earned $swipesEarned swipes', name: 'EmergencySwipesService');
        return true;
      } else {
        developer.log('Failed to upload content: ${response.statusCode}', name: 'EmergencySwipesService');
        return false;
      }
    } catch (e) {
      developer.log('Error uploading content: $e', name: 'EmergencySwipesService');
      return false;
    }
  }

  // Purchase Swipes with Points
  Future<bool> purchaseSwipesWithPoints(String packageId) async {
    try {
      developer.log('Purchasing swipes with points: $packageId', name: 'EmergencySwipesService');
      
      final response = await _apiService.post('/api/gamification/emergency-swipes/purchase', {
        'packageId': packageId,
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final swipesPurchased = data['swipesPurchased'] ?? 0;
        final pointsSpent = data['pointsSpent'] ?? 0;
        developer.log('Swipes purchased successfully: $swipesPurchased swipes for $pointsSpent points', name: 'EmergencySwipesService');
        return true;
      } else {
        developer.log('Failed to purchase swipes: ${response.statusCode}', name: 'EmergencySwipesService');
        return false;
      }
    } catch (e) {
      developer.log('Error purchasing swipes: $e', name: 'EmergencySwipesService');
      return false;
    }
  }

  // Get Referral Status
  Future<ReferralOption> getReferralStatus() async {
    try {
      developer.log('Fetching referral status', name: 'EmergencySwipesService');
      
      final response = await _apiService.get('/api/gamification/emergency-swipes/referral');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Referral status fetched successfully', name: 'EmergencySwipesService');
        return ReferralOption.fromJson(data['referral']);
      } else {
        developer.log('Failed to fetch referral status: ${response.statusCode}', name: 'EmergencySwipesService');
        throw Exception('Failed to fetch referral status');
      }
    } catch (e) {
      developer.log('Error fetching referral status: $e', name: 'EmergencySwipesService');
      rethrow;
    }
  }

  // Get Emergency Swipe Transaction History
  Future<List<EmergencySwipeTransaction>> getTransactionHistory({
    int limit = 50,
    int offset = 0,
  }) async {
    try {
      developer.log('Fetching emergency swipe transaction history', name: 'EmergencySwipesService');
      
      final response = await _apiService.get(
        '/api/gamification/emergency-swipes/transactions?limit=$limit&offset=$offset'
      );
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final transactions = (data['transactions'] as List)
            .map((transaction) => EmergencySwipeTransaction.fromJson(transaction))
            .toList();
        
        developer.log('Emergency swipe transaction history fetched: ${transactions.length} items', name: 'EmergencySwipesService');
        return transactions;
      } else {
        developer.log('Failed to fetch transaction history: ${response.statusCode}', name: 'EmergencySwipesService');
        throw Exception('Failed to fetch transaction history');
      }
    } catch (e) {
      developer.log('Error fetching transaction history: $e', name: 'EmergencySwipesService');
      rethrow;
    }
  }
}