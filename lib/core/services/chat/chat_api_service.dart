import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';

/// Chat system API service for dating app
class ChatApiService {
  static final ChatApiService _instance = ChatApiService._internal();
  factory ChatApiService() => _instance;
  ChatApiService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();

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
      // ModeService.getUserModes() already returns data['data'], so directly access currentActiveMode
      return userModes?['currentActiveMode'] ?? 'swipeSizzle';
    } catch (e) {
      debugPrint('Error getting current mode: $e');
      return 'swipeSizzle'; // Default fallback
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
    final headers = await _getAuthHeaders();
    final response = await _apiService.post('/api/chats/$chatId/messages', {
      'content': content,
      'messageType': messageType,
    }, headers: headers);
    return jsonDecode(response.body);
  }

  /// Get chat message history
  Future<Map<String, dynamic>> getChatHistory(
    String chatId, {
    int page = 1,
    int limit = 50,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/chats/$chatId/messages?page=$page&limit=$limit',
      headers: headers,
    );
    return jsonDecode(response.body);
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
      
      // Use provided mode or get current active mode - mode is now required
      final targetMode = mode ?? await _getCurrentMode();
      
      // Mode parameter is now required by the API
      final endpoint = '/api/chats?mode=$targetMode';
      
      final response = await _apiService.get(
        endpoint, 
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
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

  /// Get chats by specific mode
  Future<Map<String, dynamic>> getChatsByMode(String mode) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get(
        '/api/chats/mode/$mode',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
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
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/chats/user/$userId',
      {},
      headers: headers,
    );
    return jsonDecode(response.body);
  }
}
