import 'dart:convert';

import 'package:matchgpt/core/core.dart';

/// Chat system API service for dating app
class ChatApiService {
  static final ChatApiService _instance = ChatApiService._internal();
  factory ChatApiService() => _instance;
  ChatApiService._internal();

  final ApiService _apiService = ApiService();

  /// Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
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

  /// Get all user chats
  Future<Map<String, dynamic>> getAllChats() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get('/api/chats', headers: headers);
    return jsonDecode(response.body);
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
      '/api/chats/ai-emojis',
      headers: headers,
    );
    return jsonDecode(response.body);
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
