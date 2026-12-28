import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'token_manager.dart';
import '../config/api_config.dart';
import '../../shared/models/dating_post_model.dart';
import 'api_service.dart';

class DatingPostApiService {
  static final String baseUrl = ApiConfig.backendBaseUrl;
  final ApiService _apiService = ApiService();

  /// Get authorization headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };
  }

  /// Create a new dating post
  Future<Map<String, dynamic>> createDatingPost({
    required String partnerId,
    required String caption,
    required String dateType,
    required int experienceRating,
    required List<File> mediaFiles,
    List<String>? hashtags,
    DatingLocation? location,
  }) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 📝 Creating dating post');
      }
      if (kDebugMode) {
        print('[DatingPostAPI] 👥 Partner ID: $partnerId');
      }
      if (kDebugMode) {
        print('[DatingPostAPI] 💬 Caption: "$caption"');
      }
      if (kDebugMode) {
        print('[DatingPostAPI] 📸 Media files: ${mediaFiles.length}');
      }
      
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      final uri = Uri.parse('$baseUrl/api/dating-posts/create');
      if (kDebugMode) {
        print('[DatingPostAPI] 🌐 Request URL: $uri');
      }
      
      final request = http.MultipartRequest('POST', uri);
      
      // Add headers
      request.headers['Authorization'] = 'Bearer $token';
      
      // Add text fields
      request.fields['partnerId'] = partnerId;
      request.fields['caption'] = caption;
      request.fields['dateType'] = dateType;
      request.fields['experienceRating'] = experienceRating.toString();
      
      if (hashtags != null && hashtags.isNotEmpty) {
        request.fields['hashtags'] = hashtags.join(',');
      }
      
      if (location != null) {
        request.fields['location'] = jsonEncode(location.toJson());
      }
      
      // Add media files
      for (int i = 0; i < mediaFiles.length; i++) {
        final file = mediaFiles[i];
        String extension = file.path.split('.').last.toLowerCase();
        
        MediaType contentType;
        if (['jpg', 'jpeg', 'png'].contains(extension)) {
          contentType = extension == 'png' 
              ? MediaType('image', 'png') 
              : MediaType('image', 'jpeg');
        } else if (['mp4', 'mov'].contains(extension)) {
          contentType = MediaType('video', 'mp4');
        } else {
          contentType = MediaType('application', 'octet-stream');
        }
        
        final multipartFile = await http.MultipartFile.fromPath(
          'media',
          file.path,
          contentType: contentType,
        );
        
        request.files.add(multipartFile);
        if (kDebugMode) {
          print('[DatingPostAPI] 📎 Added media file ${i + 1}: ${file.path.split('/').last}, MIME: ${multipartFile.contentType}');
        }
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🚀 Sending request...');
      }
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (kDebugMode) {
        print('[DatingPostAPI] 📥 Response status: ${response.statusCode}');
      }
      if (kDebugMode) {
        print('[DatingPostAPI] 📄 Response body: ${response.body}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[DatingPostAPI] ✅ Post creation successful');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[DatingPostAPI] ❌ Post creation failed: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in createDatingPost: $e');
      }
      throw Exception('Failed to create dating post: $e');
    }
  }

  /// Get dating posts feed
  Future<Map<String, dynamic>> getDatingPostsFeed({
    String? dateType,
    int? minRating,
    int page = 1,
    int limit = 20,
  }) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 📰 Getting dating posts feed');
      }
      
      final headers = await _getAuthHeaders();
      
      // Build query parameters
      final queryParams = <String, String>{
        'page': page.toString(),
        'limit': limit.toString(),
      };
      
      if (dateType != null) {
        queryParams['dateType'] = dateType;
      }
      
      if (minRating != null) {
        queryParams['minRating'] = minRating.toString();
      }
      
      String endpoint = '/api/dating-posts/feed';
      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.entries.map((e) => '${e.key}=${e.value}').join('&')}';
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🌐 Request URL: $baseUrl$endpoint');
      }
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🔍 Raw result from getDecrypted: $result');
        print('[DatingPostAPI] 🔍 result["data"] type: ${result['data'].runtimeType}');
        print('[DatingPostAPI] 🔍 result["data"] value: ${result['data']}');
      }
      
      // API returns data nested under 'data.posts'
      List<dynamic> posts = [];
      if (result['data'] is Map<String, dynamic>) {
        final dataMap = result['data'] as Map<String, dynamic>;
        if (kDebugMode) {
          print('[DatingPostAPI] 🔍 dataMap keys: ${dataMap.keys.toList()}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] type: ${dataMap['posts'].runtimeType}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] value: ${dataMap['posts']}');
        }
        if (dataMap['posts'] is List) {
          posts = dataMap['posts'] as List<dynamic>;
        }
      } else if (result['posts'] is List) {
        posts = result['posts'] as List<dynamic>;
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Feed retrieved: ${posts.length} posts');
      }
      
      return {
        'posts': posts,
        'pagination': result['pagination'],
        'success': true,
      };
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getDatingPostsFeed: $e');
      }
      throw Exception('Failed to get dating posts feed: $e');
    }
  }

  /// Get user's dating posts
  Future<Map<String, dynamic>> getUserDatingPosts({
    int page = 1,
    int limit = 20,
  }) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 👤 Getting user dating posts');
      }
      
      final headers = await _getAuthHeaders();
      
      final queryParams = {
        'page': page.toString(),
        'limit': limit.toString(),
      };
      
      String endpoint = '/api/dating-posts/user';
      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.entries.map((e) => '${e.key}=${e.value}').join('&')}';
      }
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🔍 Raw result from getDecrypted: $result');
        print('[DatingPostAPI] 🔍 result["data"] type: ${result['data'].runtimeType}');
        print('[DatingPostAPI] 🔍 result["data"] value: ${result['data']}');
      }
      
      // API returns data nested under 'data.posts'
      List<dynamic> posts = [];
      if (result['data'] is Map<String, dynamic>) {
        final dataMap = result['data'] as Map<String, dynamic>;
        if (kDebugMode) {
          print('[DatingPostAPI] 🔍 dataMap keys: ${dataMap.keys.toList()}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] type: ${dataMap['posts'].runtimeType}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] value: ${dataMap['posts']}');
        }
        if (dataMap['posts'] is List) {
          posts = dataMap['posts'] as List<dynamic>;
        }
      } else if (result['posts'] is List) {
        posts = result['posts'] as List<dynamic>;
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ User posts retrieved: ${posts.length} posts');
      }
      
      return {
        'posts': posts,
        'pagination': result['pagination'],
        'success': true,
      };
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getUserDatingPosts: $e');
      }
      throw Exception('Failed to get user dating posts: $e');
    }
  }

  /// Approve partner's post
  Future<Map<String, dynamic>> approvePost(String postId) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Approving post: $postId');
      }
      
      final headers = await _getAuthHeaders();
      
      final uri = Uri.parse('$baseUrl/api/dating-posts/$postId/approve');
      
      final response = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({}),
      );
      
      if (kDebugMode) {
        print('[DatingPostAPI] 📥 Response status: ${response.statusCode}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[DatingPostAPI] ✅ Post approved successfully');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[DatingPostAPI] ❌ Failed to approve post: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in approvePost: $e');
      }
      throw Exception('Failed to approve post: $e');
    }
  }

  /// Like/unlike a post
  Future<Map<String, dynamic>> toggleLikePost(String postId) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] ❤️ Toggling like for post: $postId');
      }
      
      final headers = await _getAuthHeaders();
      
      final uri = Uri.parse('$baseUrl/api/dating-posts/$postId/like');
      
      final response = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({}),
      );
      
      if (kDebugMode) {
        print('[DatingPostAPI] 📥 Response status: ${response.statusCode}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[DatingPostAPI] ✅ Like toggled successfully');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[DatingPostAPI] ❌ Failed to toggle like: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in toggleLikePost: $e');
      }
      throw Exception('Failed to toggle like: $e');
    }
  }

  /// Add comment to post
  Future<Map<String, dynamic>> addComment(String postId, String comment) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 💬 Adding comment to post: $postId');
      }
      
      final headers = await _getAuthHeaders();
      
      final uri = Uri.parse('$baseUrl/api/dating-posts/$postId/comment');
      
      final response = await http.post(
        uri,
        headers: headers,
        body: jsonEncode({'content': comment}),
      );
      
      if (kDebugMode) {
        print('[DatingPostAPI] 📥 Response status: ${response.statusCode}');
      }
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final result = jsonDecode(response.body);
        if (kDebugMode) {
          print('[DatingPostAPI] ✅ Comment added successfully');
        }
        return result;
      } else {
        if (kDebugMode) {
          print('[DatingPostAPI] ❌ Failed to add comment: ${response.statusCode}');
        }
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in addComment: $e');
      }
      throw Exception('Failed to add comment: $e');
    }
  }

  /// Get user rewards profile
  Future<Map<String, dynamic>> getUserRewards() async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 🏆 Getting user rewards');
      }
      
      final headers = await _getAuthHeaders();
      
      const endpoint = '/api/rewards/profile';
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Rewards retrieved successfully');
      }
      
      return result;
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getUserRewards: $e');
      }
      throw Exception('Failed to get user rewards: $e');
    }
  }

  /// Get matched partners for post creation
  Future<Map<String, dynamic>> getMatchedPartners() async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 👥 Getting matched partners');
      }
      
      final headers = await _getAuthHeaders();
      
      const endpoint = '/api/dating-posts/matched-partners';
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🌐 Request URL: $baseUrl$endpoint');
      }
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🔍 Raw result from getDecrypted: $result');
        print('[DatingPostAPI] 🔍 result["data"] type: ${result['data'].runtimeType}');
        print('[DatingPostAPI] 🔍 result["data"] value: ${result['data']}');
      }
      
      // Handle both nested and flat response formats
      List<dynamic> partners = [];
      if (result['partners'] is List) {
        partners = result['partners'] as List;
      } else if (result['data'] is List) {
        partners = result['data'] as List;
      } else if (result['data'] is Map<String, dynamic>) {
        final dataMap = result['data'] as Map<String, dynamic>;
        if (dataMap['partners'] is List) {
          partners = dataMap['partners'] as List;
        }
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Partners retrieved: ${partners.length} matches');
      }
      
      return {
        'partners': partners,
        'success': true,
      };
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getMatchedPartners: $e');
      }
      throw Exception('Failed to get matched partners: $e');
    }
  }

  /// Get pending approval requests
  Future<Map<String, dynamic>> getPendingApprovals({
    int page = 1,
    int limit = 10,
  }) async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] ⏳ Getting pending approvals');
      }
      
      final headers = await _getAuthHeaders();
      
      final queryParams = {
        'page': page.toString(),
        'limit': limit.toString(),
      };
      
      String endpoint = '/api/dating-posts/pending-approvals';
      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.entries.map((e) => '${e.key}=${e.value}').join('&')}';
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🌐 Request URL: $baseUrl$endpoint');
      }
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] 🔍 Raw result from getDecrypted: $result');
        print('[DatingPostAPI] 🔍 result["data"] type: ${result['data'].runtimeType}');
        print('[DatingPostAPI] 🔍 result["data"] value: ${result['data']}');
      }
      
      // API returns data nested under 'data.posts'
      List<dynamic> posts = [];
      if (result['data'] is Map<String, dynamic>) {
        final dataMap = result['data'] as Map<String, dynamic>;
        if (kDebugMode) {
          print('[DatingPostAPI] 🔍 dataMap keys: ${dataMap.keys.toList()}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] type: ${dataMap['posts'].runtimeType}');
          print('[DatingPostAPI] 🔍 dataMap["posts"] value: ${dataMap['posts']}');
        }
        if (dataMap['posts'] is List) {
          posts = dataMap['posts'] as List<dynamic>;
        }
      } else if (result['pendingPosts'] is List) {
        posts = result['pendingPosts'] as List<dynamic>;
      }
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Pending approvals retrieved: ${posts.length} posts');
      }
      if (kDebugMode) {
        print('[DatingPostAPI] 📊 Total pending: ${result['summary']?['totalPending'] ?? 0}');
      }
      
      return {
        'pendingPosts': posts,
        'summary': result['summary'],
        'pagination': result['pagination'],
        'success': true,
      };
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getPendingApprovals: $e');
      }
      throw Exception('Failed to get pending approvals: $e');
    }
  }

  /// Get rewards leaderboard
  Future<Map<String, dynamic>> getLeaderboard() async {
    try {
      if (kDebugMode) {
        print('[DatingPostAPI] 🏅 Getting rewards leaderboard');
      }
      
      final headers = await _getAuthHeaders();
      
      const endpoint = '/api/rewards/leaderboard';
      
      // Use getDecrypted to handle encrypted responses
      final result = await _apiService.getDecrypted(endpoint, headers: headers);
      
      if (kDebugMode) {
        print('[DatingPostAPI] ✅ Leaderboard retrieved successfully');
      }
      
      // Handle encrypted response format
      if (result['leaderboard'] == null && result['data'] != null) {
        final data = result['data'];
        if (data is List) {
          return {
            'leaderboard': data,
            'success': true,
          };
        } else if (data is String) {
          try {
            final parsed = jsonDecode(data);
            if (parsed is List) {
              return {
                'leaderboard': parsed,
                'success': true,
              };
            }
          } catch (e) {
            if (kDebugMode) {
              print('[DatingPostAPI] ⚠️ Could not parse data field: $e');
            }
          }
        }
      }
      
      return result;
    } catch (e) {
      if (kDebugMode) {
        print('[DatingPostAPI] 💥 Exception in getLeaderboard: $e');
      }
      throw Exception('Failed to get leaderboard: $e');
    }
  }
}
