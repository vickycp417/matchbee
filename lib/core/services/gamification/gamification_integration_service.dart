// Gamification Integration Service
// Service for integrating gamification with existing systems and user actions

import 'dart:developer' as developer;
import 'gamification_service.dart';
import 'challenge_service.dart';
import 'streak_service.dart';

class GamificationIntegrationService {
  static final GamificationIntegrationService _instance = GamificationIntegrationService._internal();
  factory GamificationIntegrationService() => _instance;
  GamificationIntegrationService._internal();

  final GamificationService _gamificationService = GamificationService();
  final ChallengeService _challengeService = ChallengeService();
  final StreakService _streakService = StreakService();

  // ==================== MATCHING SERVICE INTEGRATION ====================

  /// Award points for swipe actions
  Future<void> onSwipeAction(String swipeType, {bool isMatch = false, String? targetUserId}) async {
    try {
      developer.log('Processing swipe action: $swipeType, isMatch: $isMatch', name: 'GamificationIntegration');
      
      // Award points based on swipe type
      int points = 0;
      String source = '';
      
      switch (swipeType.toLowerCase()) {
        case 'right':
        case 'like':
          points = 5;
          source = 'swipe_right';
          break;
        case 'left':
        case 'pass':
          points = 2;
          source = 'swipe_left';
          break;
        case 'super':
        case 'superlike':
          points = 10;
          source = 'super_like';
          break;
        default:
          points = 2;
          source = 'swipe_action';
      }

      // Award swipe points
      await _gamificationService.awardPoints(source, points, metadata: {
        'targetUserId': targetUserId,
        'swipeType': swipeType,
      });

      // Award bonus points for matches
      if (isMatch) {
        await _gamificationService.awardPoints('match_created', 25, metadata: {
          'targetUserId': targetUserId,
          'swipeType': swipeType,
        });
        developer.log('Match bonus awarded: 25 points', name: 'GamificationIntegration');
      }

      // Update challenges that might be related to swiping
      await _challengeService.updateChallengeProgress('swipe_action', 1, metadata: {
        'swipeType': swipeType,
        'isMatch': isMatch,
      });

      developer.log('Swipe action processed: $points points awarded', name: 'GamificationIntegration');
    } catch (e) {
      developer.log('Error processing swipe action: $e', name: 'GamificationIntegration');
      // Don't rethrow - gamification failures shouldn't break core functionality
    }
  }

  /// Award points for profile views
  Future<void> onProfileView(String targetUserId) async {
    try {
      await _gamificationService.awardPoints('profile_view', 1, metadata: {
        'targetUserId': targetUserId,
      });
      
      await _challengeService.updateChallengeProgress('profile_view', 1, metadata: {
        'targetUserId': targetUserId,
      });
    } catch (e) {
      developer.log('Error processing profile view: $e', name: 'GamificationIntegration');
    }
  }

  // ==================== CHAT SERVICE INTEGRATION ====================

  /// Award points for sending messages
  Future<void> onMessageSent(String chatId, String messageType, {String? recipientId}) async {
    try {
      developer.log('Processing message sent: $messageType', name: 'GamificationIntegration');
      
      // Award points based on message type
      int points = 0;
      String source = '';
      
      switch (messageType.toLowerCase()) {
        case 'text':
          points = 10;
          source = 'message_sent';
          break;
        case 'image':
          points = 15;
          source = 'image_message_sent';
          break;
        case 'voice':
          points = 20;
          source = 'voice_message_sent';
          break;
        default:
          points = 10;
          source = 'message_sent';
      }

      await _gamificationService.awardPoints(source, points, metadata: {
        'chatId': chatId,
        'messageType': messageType,
        'recipientId': recipientId,
      });

      // Update messaging challenges
      await _challengeService.updateChallengeProgress('message_sent', 1, metadata: {
        'messageType': messageType,
        'chatId': chatId,
      });

      developer.log('Message sent processed: $points points awarded', name: 'GamificationIntegration');
    } catch (e) {
      developer.log('Error processing message sent: $e', name: 'GamificationIntegration');
    }
  }

  /// Award points for receiving messages
  Future<void> onMessageReceived(String chatId, String messageType, {String? senderId}) async {
    try {
      await _gamificationService.awardPoints('message_received', 5, metadata: {
        'chatId': chatId,
        'messageType': messageType,
        'senderId': senderId,
      });

      await _challengeService.updateChallengeProgress('message_received', 1, metadata: {
        'messageType': messageType,
        'chatId': chatId,
      });
    } catch (e) {
      developer.log('Error processing message received: $e', name: 'GamificationIntegration');
    }
  }

  /// Award points for chat interactions
  Future<void> onChatInteraction(String interactionType, String chatId, {Map<String, dynamic>? metadata}) async {
    try {
      int points = 0;
      String source = '';
      
      switch (interactionType.toLowerCase()) {
        case 'first_message':
          points = 30;
          source = 'first_message_sent';
          break;
        case 'chat_request_sent':
          points = 15;
          source = 'chat_request_sent';
          break;
        case 'chat_request_accepted':
          points = 20;
          source = 'chat_request_accepted';
          break;
        case 'profile_reveal_requested':
          points = 25;
          source = 'profile_reveal_requested';
          break;
        case 'profile_reveal_accepted':
          points = 35;
          source = 'profile_reveal_accepted';
          break;
        default:
          points = 5;
          source = 'chat_interaction';
      }

      await _gamificationService.awardPoints(source, points, metadata: {
        'chatId': chatId,
        'interactionType': interactionType,
        ...?metadata,
      });

      await _challengeService.updateChallengeProgress('chat_interaction', 1, metadata: {
        'interactionType': interactionType,
        'chatId': chatId,
      });
    } catch (e) {
      developer.log('Error processing chat interaction: $e', name: 'GamificationIntegration');
    }
  }

  // ==================== USER PROFILE SERVICE INTEGRATION ====================

  /// Award points for profile completion activities
  Future<void> onProfileUpdate(String updateType, {Map<String, dynamic>? metadata}) async {
    try {
      developer.log('Processing profile update: $updateType', name: 'GamificationIntegration');
      
      int points = 0;
      String source = '';
      
      switch (updateType.toLowerCase()) {
        case 'profile_complete':
          points = 100;
          source = 'profile_complete';
          break;
        case 'photo_upload':
          points = 25;
          source = 'photo_upload';
          break;
        case 'bio_update':
          points = 15;
          source = 'bio_update';
          break;
        case 'interests_update':
          points = 10;
          source = 'interests_update';
          break;
        case 'location_update':
          points = 5;
          source = 'location_update';
          break;
        case 'profile_picture_update':
          points = 20;
          source = 'profile_picture_update';
          break;
        default:
          points = 5;
          source = 'profile_update';
      }

      await _gamificationService.awardPoints(source, points, metadata: metadata);

      // Update profile completion challenges
      await _challengeService.updateChallengeProgress('profile_update', 1, metadata: {
        'updateType': updateType,
        ...?metadata,
      });

      developer.log('Profile update processed: $points points awarded', name: 'GamificationIntegration');
    } catch (e) {
      developer.log('Error processing profile update: $e', name: 'GamificationIntegration');
    }
  }

  /// Award points for profile verification activities
  Future<void> onProfileVerification(String verificationType, {bool success = true}) async {
    try {
      if (!success) return;

      int points = 0;
      String source = '';
      
      switch (verificationType.toLowerCase()) {
        case 'selfie_verification':
          points = 50;
          source = 'selfie_verified';
          break;
        case 'phone_verification':
          points = 30;
          source = 'phone_verified';
          break;
        case 'email_verification':
          points = 20;
          source = 'email_verified';
          break;
        default:
          points = 25;
          source = 'verification_complete';
      }

      await _gamificationService.awardPoints(source, points, metadata: {
        'verificationType': verificationType,
      });

      await _challengeService.updateChallengeProgress('verification', 1, metadata: {
        'verificationType': verificationType,
      });
    } catch (e) {
      developer.log('Error processing profile verification: $e', name: 'GamificationIntegration');
    }
  }

  // ==================== AUTH SERVICE INTEGRATION ====================

  /// Award points for login activities
  Future<void> onUserLogin({String? loginMethod}) async {
    try {
      developer.log('Processing user login', name: 'GamificationIntegration');
      
      // Award login points
      await _gamificationService.awardPoints('login', 10, metadata: {
        'loginMethod': loginMethod,
        'timestamp': DateTime.now().toIso8601String(),
      });

      // Update login streak
      await _streakService.updateLoginStreak();

      // Claim login reward if available
      await _gamificationService.claimLoginReward();

      // Update login challenges
      await _challengeService.updateChallengeProgress('daily_login', 1, metadata: {
        'loginMethod': loginMethod,
      });

      developer.log('User login processed: 10 points awarded', name: 'GamificationIntegration');
    } catch (e) {
      developer.log('Error processing user login: $e', name: 'GamificationIntegration');
    }
  }

  /// Award points for registration completion
  Future<void> onUserRegistration({String? registrationMethod}) async {
    try {
      await _gamificationService.awardPoints('registration_complete', 50, metadata: {
        'registrationMethod': registrationMethod,
        'timestamp': DateTime.now().toIso8601String(),
      });

      // Generate initial challenges
      await _challengeService.generateDailyChallenges();
    } catch (e) {
      developer.log('Error processing user registration: $e', name: 'GamificationIntegration');
    }
  }

  // ==================== GENERAL INTEGRATION METHODS ====================

  /// Process any user action with automatic point calculation
  Future<void> processUserAction(String action, {Map<String, dynamic>? context}) async {
    try {
      await _gamificationService.onUserAction(action, context: context);
    } catch (e) {
      developer.log('Error processing user action: $e', name: 'GamificationIntegration');
    }
  }

  /// Batch process multiple actions (useful for bulk operations)
  Future<void> processBatchActions(List<Map<String, dynamic>> actions) async {
    try {
      for (final actionData in actions) {
        final action = actionData['action'] as String?;
        final context = actionData['context'] as Map<String, dynamic>?;
        
        if (action != null) {
          await processUserAction(action, context: context);
        }
      }
    } catch (e) {
      developer.log('Error processing batch actions: $e', name: 'GamificationIntegration');
    }
  }

  /// Get integration status and statistics
  Future<Map<String, dynamic>> getIntegrationStats() async {
    try {
      // This could return statistics about gamification integration
      return {
        'totalActionsProcessed': 0, // This would be tracked in a real implementation
        'lastProcessedAction': null,
        'integrationStatus': 'active',
        'timestamp': DateTime.now().toIso8601String(),
      };
    } catch (e) {
      developer.log('Error getting integration stats: $e', name: 'GamificationIntegration');
      return {
        'error': e.toString(),
        'integrationStatus': 'error',
      };
    }
  }
}