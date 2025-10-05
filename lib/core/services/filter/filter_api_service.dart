import 'dart:convert';

import 'package:matchgpt/core/core.dart';


/// Filters API service for dating app
class FilterApiService {
  static final FilterApiService _instance = FilterApiService._internal();
  factory FilterApiService() => _instance;
  FilterApiService._internal();

  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();

  // Helper to get auth headers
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
      // ModeService.getUserModes() returns data['data'], so directly access currentActiveMode
      return userModes?['currentActiveMode'] ?? 'swipeSizzle';
    } catch (e) {
      return 'swipeSizzle'; // Default fallback
    }
  }

  // ==================== FILTERS ====================

  /// Get user filters
  Future<Map<String, dynamic>> getUserFilters({String? mode}) async {
    final headers = await _getAuthHeaders();
    final currentMode = mode ?? await _getCurrentMode();
    final response = await _apiService.get('/api/filters?mode=$currentMode', headers: headers);
    return jsonDecode(response.body);
  }

  /// Create or update user filters
  Future<Map<String, dynamic>> createOrUpdateFilters(
    Map<String, dynamic> filters, {
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final response = await _apiService.post(
        '/api/filters?mode=$currentMode',
        filters,
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to save filters: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Delete user filters (reset to defaults)
  Future<Map<String, dynamic>> deleteUserFilters({String? mode}) async {
    final headers = await _getAuthHeaders();
    final currentMode = mode ?? await _getCurrentMode();
    final response = await _apiService.delete('/api/filters?mode=$currentMode', headers: headers);
    return jsonDecode(response.body);
  }

  /// Get filtered users based on current user's preferences with mode support
  Future<Map<String, dynamic>> getFilteredUsers({
    int page = 1,
    int limit = 20,
    String? mode,
  }) async {
    try {
      final headers = await _getAuthHeaders();
      final currentMode = mode ?? await _getCurrentMode();
      final response = await _apiService.get(
        '/api/filters/users?mode=$currentMode&page=$page&limit=$limit',
        headers: headers,
      );
      
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return jsonDecode(response.body);
      } else {
        throw Exception('HTTP ${response.statusCode}: ${response.body}');
      }
    } catch (e) {
      return {
        'users': [],
        'pagination': {
          'page': page,
          'limit': limit,
          'total': 0,
          'hasMore': false,
        },
        'error': e.toString(),
      };
    }
  }

  /// Get all filter options for frontend dropdowns
  Future<Map<String, dynamic>> getFilterOptions() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/filters/options',
      headers: headers,
    );
    return jsonDecode(response.body);
  }
}
