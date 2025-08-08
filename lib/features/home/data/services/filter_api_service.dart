import 'dart:convert';

import 'package:matchgpt/core/core.dart';


/// Filters API service for dating app
class FilterApiService {
  static final FilterApiService _instance = FilterApiService._internal();
  factory FilterApiService() => _instance;
  FilterApiService._internal();

  final ApiService _apiService = ApiService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // ==================== FILTERS ====================

  /// Get user filters
  Future<Map<String, dynamic>> getUserFilters() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get('/api/filters', headers: headers);
    return jsonDecode(response.body);
  }

  /// Create or update user filters
  Future<Map<String, dynamic>> createOrUpdateFilters(
    Map<String, dynamic> filters,
  ) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.post(
      '/api/filters',
      filters,
      headers: headers,
    );
    return jsonDecode(response.body);
  }

  /// Delete user filters (reset to defaults)
  Future<Map<String, dynamic>> deleteUserFilters() async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.delete('/api/filters', headers: headers);
    return jsonDecode(response.body);
  }

  /// Get filtered users based on current user's preferences
  Future<Map<String, dynamic>> getFilteredUsers({
    int page = 1,
    int limit = 20,
  }) async {
    final headers = await _getAuthHeaders();
    final response = await _apiService.get(
      '/api/filters/users?page=$page&limit=$limit',
      headers: headers,
    );
    return jsonDecode(response.body);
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
