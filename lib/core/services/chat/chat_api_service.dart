import 'dart:convert';
import 'dart:developer' as developer;

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:matchgpt/core/core.dart';
import '../gamification/gamification_integration_service.dart';
import '../encryption/e2e_encryption_service.dart';

/// Chat system API service for dating app
class ChatApiService {
  static final ChatApiService _instance = ChatApiService._internal();
  factory ChatApiService() => _instance;
  ChatApiService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();
  final GamificationIntegrationService _gamificationIntegration = GamificationIntegrationService();
  final E2EEncryptionService _e2eEncryption = E2EEncryptionService();

  /// Helper to get auth headers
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
      debugPrint('🔄 User modes from service: $userModes');
      final mode = userModes?['currentActiveMode'] ?? 'swipeSizzle';
      debugPrint('📋 Current active mode: $mode');
      return mode;
    } catch (e) {
      debugPrint('Error getting current mode: $e');
      return 'swipeSizzle';
    }
  }

  /// Check if E2E encryption should be used for current mode
  Future<bool> _shouldUseE2E() async {
    try {
      final currentMode = await _getCurrentMode();
      return _e2eEncryption.shouldUseE2E(currentMode);
    } catch (e) {
      developer.log('Error checking E2E encryption requirement: $e', name: 'ChatApiService');
      return false;
    }
  }

  /// Get chat mode for a specific chat
  Future<String> _getChatMode(String chatId) async {
    try {
      // Try to get chat details to determine mode
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/chats/$chatId/details', headers: headers);
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['mode'] ?? await _getCurrentMode();
      }
    } catch (e) {
      developer.log('Error getting chat mode: $e', name: 'ChatApiService');
    }
    
    // Fallback to current mode
    return await _getCurrentMode();
  }

  /// Initialize E2E encryption for a chat if needed
  Future<void> _initializeE2EForChat(String chatId, String otherUserId) async {
    try {
      final chatMode = await _getChatMode(chatId);
      
      if (_e2eEncryption.shouldUseE2E(chatMode)) {
        final isAlreadyEncrypted = await _e2eEncryption.isChatEncrypted(chatId);
        
        if (!isAlreadyEncrypted) {
          // Get other user's public key (this would typically come from the server)
          final otherUserPublicKey = await _getOrExchangePublicKey(otherUserId);
          
          if (otherUserPublicKey != null) {
            await _e2eEncryption.initializeChatEncryption(chatId, otherUserPublicKey);
            developer.log('E2E encryption initialized for chat: $chatId', name: 'ChatApiService');
          }
        }
      }
    } catch (e) {
      developer.log('Failed to initialize E2E encryption for chat: $e', name: 'ChatApiService');
    }
  }

  /// Get or exchange public key with another user
  Future<String?> _getOrExchangePublicKey(String userId) async {
    try {
      // First check if we have the public key stored locally
      final storedKey = await _e2eEncryption.getStoredPublicKey(userId);
      if (storedKey != null) {
        return storedKey;
      }

      // If not stored, request it from the server
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/users/$userId/public-key', headers: headers);
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final publicKey = data['publicKey'] as String?;
        
        if (publicKey != null) {
          // Store the public key for future use
          await _e2eEncryption.storePublicKey(userId, publicKey);
          return publicKey;
        }
      }
      
      return null;
    } catch (e) {
      developer.log('Failed to get public key for user $userId: $e', name: 'ChatApiService');
      return null;
    }
  }
  
  /// Public method to get auth headers
  Future<Map<String, String>> getAuthHeaders() async {
    return _getAuthHeaders();
  }

  // ==================== CHAT SYSTEM ====================

  /// Get or create chat room for a match
  Future<Map<String, dynamic>> getChatRoom(String matchId) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/chats/match/$matchId',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Send message in chat
  Future<Map<String, dynamic>> sendMessage(
    String chatId,
    String content, {
    String messageType = 'text',
  }) async {
    try {
      final headers = await _getAuthHeaders();
      Map<String, dynamic> payload = {
        'content': content,
        'messageType': messageType,
      };

      // Check if E2E encryption should be used
      final chatMode = await _getChatMode(chatId);
      final useE2E = _e2eEncryption.shouldUseE2E(chatMode);
      
      if (useE2E) {
        try {
          // Check if chat is encrypted
          final isEncrypted = await _e2eEncryption.isChatEncrypted(chatId);
          
          if (isEncrypted) {
            // Encrypt the message
            final encryptedMessage = await _e2eEncryption.encryptMessage(chatId, content);
            
            payload = {
              'content': jsonEncode(encryptedMessage.toJson()),
              'messageType': messageType,
              'encrypted': true,
              'encryptionType': 'e2e',
            };
            
            developer.log('Message encrypted with E2E for chat: $chatId', name: 'ChatApiService');
          } else {
            developer.log('E2E encryption not initialized for chat: $chatId', name: 'ChatApiService');
          }
        } catch (e) {
          developer.log('E2E encryption failed, sending unencrypted: $e', name: 'ChatApiService');
          // Graceful fallback to unencrypted message
        }
      }

      final response = await _apiService.post('/api/chats/$chatId/messages', payload, headers: headers);
      final result = jsonDecode(response.body);
      
      // Award gamification points for sending message
      if (response.statusCode >= 200 && response.statusCode < 300) {
        try {
          await _gamificationIntegration.onMessageSent(chatId, messageType);
        } catch (e) {
          developer.log('Gamification error in sendMessage: $e', name: 'ChatApiService');
        }
      }
      
      return result;
    } catch (e) {
      developer.log('Error in sendMessage: $e', name: 'ChatApiService');
      rethrow;
    }
  }

  /// Get chat message history
  Future<Map<String, dynamic>> getChatHistory(
    String chatId, {
    int page = 1,
    int limit = 50,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/chats/$chatId/messages?page=$page&limit=$limit',
        headers: headers,
      );
      
      final result = jsonDecode(response.body);
      
      // Decrypt E2E encrypted messages if needed
      if (result['messages'] is List) {
        final messages = result['messages'] as List;
        final decryptedMessages = <Map<String, dynamic>>[];
        
        for (final message in messages) {
          if (message is Map<String, dynamic>) {
            final decryptedMessage = await _decryptMessageIfNeeded(chatId, message);
            decryptedMessages.add(decryptedMessage);
          }
        }
        
        result['messages'] = decryptedMessages;
      }
      
      return result;
    } catch (e) {
      developer.log('Error in getChatHistory: $e', name: 'ChatApiService');
      rethrow;
    }
  }

  /// Decrypt message if it's E2E encrypted
  Future<Map<String, dynamic>> _decryptMessageIfNeeded(String chatId, Map<String, dynamic> message) async {
    try {
      final isEncrypted = message['encrypted'] == true;
      final encryptionType = message['encryptionType'] as String?;
      
      if (isEncrypted && encryptionType == 'e2e') {
        final encryptedContent = message['content'] as String?;
        
        if (encryptedContent != null) {
          try {
            final encryptedData = jsonDecode(encryptedContent);
            final encryptedMessage = EncryptedMessage.fromJson(encryptedData);
            final decryptedContent = await _e2eEncryption.decryptMessage(chatId, encryptedMessage);
            
            // Return message with decrypted content
            return {
              ...message,
              'content': decryptedContent,
              'decrypted': true,
            };
          } catch (e) {
            developer.log('Failed to decrypt message: $e', name: 'ChatApiService');
            // Return original message with error indicator
            return {
              ...message,
              'content': '[Encrypted message - decryption failed]',
              'decryptionError': true,
            };
          }
        }
      }
      
      return message;
    } catch (e) {
      developer.log('Error in _decryptMessageIfNeeded: $e', name: 'ChatApiService');
      return message;
    }
  }

  // ==================== NINJA CHAT REQUESTS ====================

  /// Send first message (creates chat request)
  Future<Map<String, dynamic>> sendFirstMessage(
    String toUserId,
    String message, {
    String messageType = 'text',
    String? mediaUrl,
    int? imageWidth,
    int? imageHeight,
    double? voiceDuration,
    String? voiceFormat,
  }) async {
    final endpoint = '/api/ninja/chat/first-message';
    final headers = await _getAuthHeaders();
    Map<String, dynamic> payload = {
      'toUserId': toUserId,
      'firstMessage': message,
      'messageType': messageType,
      if (mediaUrl != null) 'mediaUrl': mediaUrl,
      if (imageWidth != null) 'imageWidth': imageWidth,
      if (imageHeight != null) 'imageHeight': imageHeight,
      if (voiceDuration != null) 'voiceDuration': voiceDuration,
      if (voiceFormat != null) 'voiceFormat': voiceFormat,
    };

    developer.log('[ChatApiService] Sending first message to user: $toUserId', name: 'ChatApiService');

    try {
      // Check if E2E encryption should be used (ninja mode typically uses E2E)
      final useE2E = await _shouldUseE2E();
      
      if (useE2E && messageType == 'text') {
        try {
          // For first messages, we need to include our public key for key exchange
          final ourPublicKey = await _e2eEncryption.getPublicKey();
          
          if (ourPublicKey != null) {
            payload['publicKey'] = ourPublicKey;
            payload['e2eEnabled'] = true;
            developer.log('E2E encryption enabled for first message', name: 'ChatApiService');
          }
        } catch (e) {
          developer.log('Failed to enable E2E for first message: $e', name: 'ChatApiService');
        }
      }

      final response = await _apiService.post(endpoint, payload, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: First message sent', name: 'ChatApiService');
        
        // If E2E was enabled and we got a chat ID, initialize encryption
        if (useE2E && responseData['chatId'] != null) {
          try {
            await _initializeE2EForChat(responseData['chatId'], toUserId);
          } catch (e) {
            developer.log('Failed to initialize E2E after first message: $e', name: 'ChatApiService');
          }
        }
        
        // Award gamification points for first message
        try {
          await _gamificationIntegration.onChatInteraction('first_message', '', metadata: {
            'toUserId': toUserId,
            'messageType': messageType,
          });
        } catch (e) {
          developer.log('Gamification error in sendFirstMessage: $e', name: 'ChatApiService');
        }
        
        return responseData;
      } else {
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to send first message',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to send first message: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Respond to chat request (accept/reject)
  Future<Map<String, dynamic>> respondToChatRequest(
    String requestId,
    String response,
  ) async {
    final endpoint = '/api/ninja/chat/respond';
    final headers = await _getAuthHeaders();
    final payload = {
      'requestId': requestId,
      'decision': response,
    };

    developer.log('[ChatApiService] Responding to chat request: $requestId with $response', name: 'ChatApiService');

    try {
      final apiResponse = await _apiService.post(endpoint, payload, headers: headers);
      developer.log('[ChatApiService] Response status: ${apiResponse.statusCode}', name: 'ChatApiService');
      
      if (apiResponse.statusCode == 200) {
        final responseData = jsonDecode(apiResponse.body);
        developer.log('[ChatApiService] Success: Chat request responded', name: 'ChatApiService');
        
        // Award gamification points for chat request response
        try {
          if (response == 'accept') {
            await _gamificationIntegration.onChatInteraction('chat_request_accepted', requestId);
          }
        } catch (e) {
          developer.log('Gamification error in respondToChatRequest: $e', name: 'ChatApiService');
        }
        
        return responseData;
      } else {
        final errorData = jsonDecode(apiResponse.body);
        return {
          'error': true,
          'statusCode': apiResponse.statusCode,
          'message': errorData['message'] ?? 'Failed to respond to chat request',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to respond to chat request: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Get chat requests (sent or received)
  Future<Map<String, dynamic>> getChatRequests({
    String type = 'received',
    int page = 1,
    int limit = 20,
  }) async {
    final endpoint = '/api/ninja/chat/requests?type=$type&page=$page&limit=$limit';
    final headers = await _getAuthHeaders();

    developer.log('[ChatApiService] Getting $type chat requests (page: $page)', name: 'ChatApiService');

    try {
      final response = await _apiService.get(endpoint, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: Got ${responseData['requests']?.length ?? 0} chat requests', name: 'ChatApiService');
        return responseData;
      } else {
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to get chat requests',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to get chat requests: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Fetch ninja chat metadata and messages
  Future<Map<String, dynamic>> getNinjaChat(String matchId, {int page = 1, int limit = 50}) async {
    final endpoint = '/api/ninja/chat/$matchId?page=$page&limit=$limit';
    final headers = await _getAuthHeaders();

    developer.log('[ChatApiService] Fetching ninja chat for matchId: $matchId (page: $page, limit: $limit)', name: 'ChatApiService');

    try {
      final response = await _apiService.get(endpoint, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: Ninja chat fetched', name: 'ChatApiService');
        return responseData;
      } else {
        developer.log('[ChatApiService] Error response: ${response.body}', name: 'ChatApiService');
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to fetch ninja chat',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to parse getNinjaChat response: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Failed to parse response',
        'exception': e.toString(),
      };
    }
  }

  // ==================== PROFILE REVEALS ====================

  /// Request profile reveal
  Future<Map<String, dynamic>> requestProfileReveal(String targetUserId) async {
    final endpoint = '/api/ninja/reveal/request';
    final headers = await _getAuthHeaders();
    final payload = {
      'targetUserId': targetUserId,
    };

    developer.log('[ChatApiService] Requesting profile reveal for user: $targetUserId', name: 'ChatApiService');

    try {
      final response = await _apiService.post(endpoint, payload, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: Profile reveal requested', name: 'ChatApiService');
        
        // Award gamification points for profile reveal request
        try {
          await _gamificationIntegration.onChatInteraction('profile_reveal_requested', '', metadata: {
            'targetUserId': targetUserId,
          });
        } catch (e) {
          developer.log('Gamification error in requestProfileReveal: $e', name: 'ChatApiService');
        }
        
        return responseData;
      } else {
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to request profile reveal',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to request profile reveal: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Respond to profile reveal request
  Future<Map<String, dynamic>> respondToProfileReveal(
    String revealId,
    String response,
  ) async {
    final endpoint = '/api/ninja/reveal/respond';
    final headers = await _getAuthHeaders();
    final payload = {
      'revealId': revealId,
      'decision': response,
    };

    developer.log('[ChatApiService] Responding to profile reveal: $revealId with $response', name: 'ChatApiService');

    try {
      final apiResponse = await _apiService.post(endpoint, payload, headers: headers);
      developer.log('[ChatApiService] Response status: ${apiResponse.statusCode}', name: 'ChatApiService');
      
      if (apiResponse.statusCode == 200) {
        final responseData = jsonDecode(apiResponse.body);
        developer.log('[ChatApiService] Success: Profile reveal responded', name: 'ChatApiService');
        
        // Award gamification points for profile reveal acceptance
        try {
          if (response == 'accept') {
            await _gamificationIntegration.onChatInteraction('profile_reveal_accepted', revealId);
          }
        } catch (e) {
          developer.log('Gamification error in respondToProfileReveal: $e', name: 'ChatApiService');
        }
        
        return responseData;
      } else {
        final errorData = jsonDecode(apiResponse.body);
        return {
          'error': true,
          'statusCode': apiResponse.statusCode,
          'message': errorData['message'] ?? 'Failed to respond to profile reveal',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to respond to profile reveal: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Get profile reveal requests
  Future<Map<String, dynamic>> getProfileRevealRequests({
    String type = 'received',
    int page = 1,
    int limit = 20,
  }) async {
    final endpoint = '/api/ninja/reveal/requests?type=$type&page=$page&limit=$limit';
    final headers = await _getAuthHeaders();

    developer.log('[ChatApiService] Getting $type profile reveal requests (page: $page)', name: 'ChatApiService');

    try {
      final response = await _apiService.get(endpoint, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: Got ${responseData['requests']?.length ?? 0} reveal requests', name: 'ChatApiService');
        return responseData;
      } else {
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to get reveal requests',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to get reveal requests: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Check if can see full profile
  Future<Map<String, dynamic>> canSeeFullProfile(String targetUserId) async {
    final endpoint = '/api/ninja/profile/visibility/$targetUserId';
    final headers = await _getAuthHeaders();

    developer.log('[ChatApiService] Checking profile visibility for user: $targetUserId', name: 'ChatApiService');

    try {
      final response = await _apiService.get(endpoint, headers: headers);
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      
      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        developer.log('[ChatApiService] Success: Profile visibility checked', name: 'ChatApiService');
        return responseData;
      } else {
        final errorData = jsonDecode(response.body);
        return {
          'error': true,
          'statusCode': response.statusCode,
          'message': errorData['message'] ?? 'Failed to check profile visibility',
          'data': errorData,
        };
      }
    } catch (e) {
      developer.log('[ChatApiService] Failed to check profile visibility: $e', name: 'ChatApiService');
      return {
        'error': true,
        'message': 'Network error occurred',
        'exception': e.toString(),
      };
    }
  }

  /// Generate AI wingman suggestions
  Future<Map<String, dynamic>> getAISuggestions(
    String chatId,
    String slashMessage,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/chats/$chatId/ai-suggestions',
      {'slashMessage': slashMessage},
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Mark messages as seen
  Future<Map<String, dynamic>> markMessagesAsSeen(String chatId) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.put(
      '/api/chats/$chatId/seen',
      {},
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get all user chats with mode filter
  Future<Map<String, dynamic>> getAllChats({String? mode}) async {
    try {
      final headers = await _getAuthHeaders();
      final targetMode = mode ?? await _getCurrentMode();
      debugPrint('📡 Getting chats for mode: $targetMode');
      
      String endpoint = '/api/chats?mode=$targetMode';
      debugPrint('🌐 Chat API endpoint: $endpoint');
      
      // Use getDecrypted to handle encrypted responses
      final decodedResponse = await _apiService.getDecrypted(endpoint, headers: headers);
      debugPrint('✅ Chat API success response: $decodedResponse');
      
      // Ensure response has proper structure
      if (decodedResponse['chats'] == null && decodedResponse['data'] != null) {
        // Handle case where decrypted data is the chats list directly
        final data = decodedResponse['data'];
        if (data is List) {
          return {
            'chats': data,
            'count': (data).length,
            'success': true,
          };
        } else if (data is String) {
          // If data is still a string, try to parse it
          try {
            final parsedData = jsonDecode(data);
            if (parsedData is List) {
              return {
                'chats': parsedData,
                'count': parsedData.length,
                'success': true,
              };
            }
          } catch (e) {
            debugPrint('⚠️ Could not parse data field: $e');
          }
        }
      }
      
      return decodedResponse;
    } catch (e) {
      debugPrint('❌ Chat API exception: $e');
      return {
        'chats': [],
        'count': 0,
        'error': e.toString(),
      };
    }
  }

  /// Delete chat
  Future<Map<String, dynamic>> deleteChat(String chatId) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.delete(
      '/api/chats/$chatId',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Get supported AI emojis
  Future<Map<String, dynamic>> getSupportedAIEmojis() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/chats/emojis/supported',
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  // ==================== E2E ENCRYPTION MANAGEMENT ====================

  /// Get E2E encryption status for a chat
  Future<Map<String, dynamic>> getE2EEncryptionStatus(String chatId) async {
    try {
      final status = await _e2eEncryption.getEncryptionStatus(chatId);
      return {
        'chatId': chatId,
        'isEncrypted': status.isEncrypted,
        'algorithm': status.algorithm,
        'keyCreationTime': status.keyCreationTime?.toIso8601String(),
        'lastKeyRotation': status.lastKeyRotation?.toIso8601String(),
      };
    } catch (e) {
      developer.log('Error getting E2E encryption status: $e', name: 'ChatApiService');
      return {
        'chatId': chatId,
        'isEncrypted': false,
        'error': e.toString(),
      };
    }
  }

  /// Initialize E2E encryption for a chat manually
  Future<Map<String, dynamic>> initializeE2EEncryption(String chatId, String otherUserId) async {
    try {
      await _initializeE2EForChat(chatId, otherUserId);
      return {
        'success': true,
        'chatId': chatId,
        'message': 'E2E encryption initialized successfully',
      };
    } catch (e) {
      developer.log('Failed to initialize E2E encryption: $e', name: 'ChatApiService');
      return {
        'success': false,
        'chatId': chatId,
        'error': e.toString(),
      };
    }
  }

  /// Share public key with the server (for key exchange)
  Future<Map<String, dynamic>> sharePublicKey() async {
    try {
      final publicKey = await _e2eEncryption.getPublicKey();
      
      if (publicKey == null) {
        return {
          'success': false,
          'error': 'No public key available',
        };
      }

      final headers = await _getAuthHeaders();
      final response = await _apiService.post('/api/users/public-key', {
        'publicKey': publicKey,
      }, headers: headers);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return {
          'success': true,
          'publicKey': publicKey,
        };
      } else {
        return {
          'success': false,
          'error': 'Failed to share public key with server',
          'statusCode': response.statusCode,
        };
      }
    } catch (e) {
      developer.log('Error sharing public key: $e', name: 'ChatApiService');
      return {
        'success': false,
        'error': e.toString(),
      };
    }
  }

  /// Rotate E2E encryption key for a chat
  Future<Map<String, dynamic>> rotateE2EKey(String chatId, String otherUserId) async {
    try {
      final otherUserPublicKey = await _getOrExchangePublicKey(otherUserId);
      
      if (otherUserPublicKey == null) {
        return {
          'success': false,
          'error': 'Could not get other user\'s public key',
        };
      }

      await _e2eEncryption.rotateChatKey(chatId, otherUserPublicKey);
      
      return {
        'success': true,
        'chatId': chatId,
        'message': 'E2E encryption key rotated successfully',
      };
    } catch (e) {
      developer.log('Failed to rotate E2E key: $e', name: 'ChatApiService');
      return {
        'success': false,
        'chatId': chatId,
        'error': e.toString(),
      };
    }
  }

  /// Test E2E encryption functionality
  Future<Map<String, dynamic>> testE2EEncryption() async {
    try {
      final testResult = await _e2eEncryption.testEncryption();
      
      return {
        'success': testResult,
        'message': testResult 
            ? 'E2E encryption test passed' 
            : 'E2E encryption test failed',
      };
    } catch (e) {
      developer.log('E2E encryption test error: $e', name: 'ChatApiService');
      return {
        'success': false,
        'error': e.toString(),
      };
    }
  }

  /// Get chats by specific mode
  Future<Map<String, dynamic>> getChatsByMode(String mode) async {
    try {
      final headers = await _getAuthHeaders();
      final endpoint = '/api/chats?mode=$mode';
      
      // Use getDecrypted to handle encrypted responses
      final decodedResponse = await _apiService.getDecrypted(endpoint, headers: headers);
      
      // Ensure response has proper structure
      if (decodedResponse['chats'] == null && decodedResponse['data'] != null) {
        final data = decodedResponse['data'];
        if (data is List) {
          return {
            'chats': data,
            'count': data.length,
            'mode': mode,
            'success': true,
          };
        } else if (data is String) {
          // If data is still a string, try to parse it
          try {
            final parsedData = jsonDecode(data);
            if (parsedData is List) {
              return {
                'chats': parsedData,
                'count': parsedData.length,
                'mode': mode,
                'success': true,
              };
            }
          } catch (e) {
            debugPrint('⚠️ Could not parse data field: $e');
          }
        }
      }
      
      return decodedResponse;
    } catch (e) {
      return {
        'chats': [],
        'count': 0,
        'mode': mode,
        'error': e.toString(),
      };
    }
  }

  /// Get comprehensive mode breakdown
  Future<Map<String, dynamic>> getAllModesBreakdown() async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/chats/all-modes',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'chatsByMode': {
          'swipeSizzle': [],
          'ninja': [],
          'backdoor': [],
          'roam': [],
        },
        'totalCounts': {
          'swipeSizzle': 0,
          'ninja': 0,
          'backdoor': 0,
          'roam': 0,
        },
        'error': e.toString(),
      };
    }
  }

  /// Get or create chat with a specific user
  Future<Map<String, dynamic>> getOrCreateChat(String userId) async {
    final endpoint = '/api/chats/user/$userId';
    final headers = await _getAuthHeaders();

    developer.log('[ChatApiService] Creating or fetching chat for user: $userId', name: 'ChatApiService');

    final response = await _apiService.post(endpoint, {}, headers: headers);

    try {
      developer.log('[ChatApiService] Response status: ${response.statusCode}', name: 'ChatApiService');
      return jsonDecode(response.body);
    } catch (e) {
      developer.log('[ChatApiService] Failed to parse response: $e', name: 'ChatApiService');
      return {'error': 'Failed to parse response', 'raw': response.body};
    }
  }

  // ==================== MEDIA MESSAGING ====================

  /// Send image message in chat
  Future<Map<String, dynamic>> sendImageMessage(
    String chatId,
    String imagePath, {
    String? caption,
  }) async {
    try {
      if (kDebugMode) {
        debugPrint('[API] 📸 Sending image message to chat: $chatId');
      }
      
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      final uri = Uri.parse('${_apiService.baseUrl}/api/chats/$chatId/image');
      final request = http.MultipartRequest('POST', uri);
      
      request.headers['Authorization'] = 'Bearer $token';
      
      String extension = imagePath.split('.').last.toLowerCase();
      MediaType contentType;
      switch (extension) {
        case 'jpg':
        case 'jpeg':
          contentType = MediaType('image', 'jpeg');
          break;
        case 'png':
          contentType = MediaType('image', 'png');
          break;
        default:
          contentType = MediaType('image', 'jpeg');
      }
      
      final file = await http.MultipartFile.fromPath(
        'image', 
        imagePath,
        contentType: contentType,
      );
      request.files.add(file);
      
      if (caption != null && caption.isNotEmpty) {
        request.fields['caption'] = caption;
      }
      
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          debugPrint('[API] ✅ Image upload successful: $result');
        }
        return result;
      } else {
        if (kDebugMode) {
          debugPrint('[API] ❌ Image upload failed: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('[API] 💥 Exception in sendImageMessage: $e');
      }
      throw Exception('Failed to send image: $e');
    }
  }

  /// Send voice message in chat
  Future<Map<String, dynamic>> sendVoiceMessage(
    String chatId,
    String voicePath,
  ) async {
    try {
      if (kDebugMode) {
        debugPrint('[API] 🎤 Sending voice message to chat: $chatId');
      }
      
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      final uri = Uri.parse('${_apiService.baseUrl}/api/chats/$chatId/voice');
      final request = http.MultipartRequest('POST', uri);
      
      request.headers['Authorization'] = 'Bearer $token';
      
      final file = await http.MultipartFile.fromPath(
        'voice', 
        voicePath,
        contentType: MediaType('audio', 'aac'),
      );
      request.files.add(file);
      
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          debugPrint('[API] ✅ Voice upload successful: $result');
        }
        return result;
      } else {
        if (kDebugMode) {
          debugPrint('[API] ❌ Voice upload failed: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        debugPrint('[API] 💥 Exception in sendVoiceMessage: $e');
      }
      throw Exception('Failed to send voice message: $e');
    }
  }
}