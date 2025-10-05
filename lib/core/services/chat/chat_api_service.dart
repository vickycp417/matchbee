import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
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

  // ==================== MEDIA MESSAGING ====================

  /// Send image message in chat
  Future<Map<String, dynamic>> sendImageMessage(
    String chatId,
    String imagePath, {
    String? caption,
  }) async {
    try {
      if (kDebugMode) {
        print('[API] 📸 Sending image message to chat: $chatId');
      }
      if (kDebugMode) {
        print('[API] 📁 Image path: $imagePath');
      }
      if (kDebugMode) {
        print('[API] 💬 Caption: "$caption"');
      }
      
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      final uri = Uri.parse('${_apiService.baseUrl}/api/chats/$chatId/image');
      if (kDebugMode) {
        print('[API] 🌐 Request URL: $uri');
      }
      
      final request = http.MultipartRequest('POST', uri);
      
      // Add headers
      request.headers['Authorization'] = 'Bearer $token';
      if (kDebugMode) {
        print('[API] 🔑 Added authorization header');
      }
      
      // Add image file with explicit MIME type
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
          contentType = MediaType('image', 'jpeg'); // Default to JPEG
      }
      
      final file = await http.MultipartFile.fromPath(
        'image', 
        imagePath,
        contentType: contentType,
      );
      request.files.add(file);
      if (kDebugMode) {
        print('[API] 📎 Added image file: ${file.filename}, size: ${file.length} bytes, MIME: ${file.contentType}');
      }
      
      // Add caption if provided
      if (caption != null && caption.isNotEmpty) {
        request.fields['caption'] = caption;
        if (kDebugMode) {
          print('[API] 📝 Added caption field');
        }
      }
      
      if (kDebugMode) {
        print('[API] 🚀 Sending request...');
      }
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (kDebugMode) {
        print('[API] 📥 Response status: ${response.statusCode}');
      }
      if (kDebugMode) {
        print('[API] 📄 Response body: ${response.body}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[API] ✅ Image upload successful: $result');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[API] ❌ Image upload failed: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[API] 💥 Exception in sendImageMessage: $e');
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
        print('[API] 🎤 Sending voice message to chat: $chatId');
      }
      if (kDebugMode) {
        print('[API] 📁 Voice path: $voicePath');
      }
      
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      final uri = Uri.parse('${_apiService.baseUrl}/api/chats/$chatId/voice');
      if (kDebugMode) {
        print('[API] 🌐 Request URL: $uri');
      }
      
      final request = http.MultipartRequest('POST', uri);
      
      // Add headers
      request.headers['Authorization'] = 'Bearer $token';
      if (kDebugMode) {
        print('[API] 🔑 Added authorization header');
      }
      
      // Add voice file with explicit MIME type
      final file = await http.MultipartFile.fromPath(
        'voice', 
        voicePath,
        contentType: MediaType('audio', 'aac'), // Explicitly set MIME type
      );
      request.files.add(file);
      
      // Log detailed file information
      final fileSize = await File(voicePath).length();
      final fileExtension = voicePath.split('.').last;
      if (kDebugMode) {
        print('[API] 📎 Added voice file: ${file.filename}');
      }
      if (kDebugMode) {
        print('[API] 📏 File size: $fileSize bytes');
      }
      if (kDebugMode) {
        print('[API] 📋 File extension: .$fileExtension');
      }
      if (kDebugMode) {
        print('[API] 🎵 MIME type: ${file.contentType}');
      }
      if (kDebugMode) {
        print('[API] 📁 Full path: $voicePath');
      }
      
      if (kDebugMode) {
        print('[API] 🚀 Sending request...');
      }
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (kDebugMode) {
        print('[API] 📥 Response status: ${response.statusCode}');
      }
      if (kDebugMode) {
        print('[API] 📄 Response body: ${response.body}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[API] ✅ Voice upload successful: $result');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[API] ❌ Voice upload failed: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[API] 💥 Exception in sendVoiceMessage: $e');
      }
      throw Exception('Failed to send voice message: $e');
    }
  }
}
