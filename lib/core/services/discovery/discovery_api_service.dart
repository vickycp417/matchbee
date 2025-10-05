import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import '../../../shared/models/discovery_models.dart';

class DiscoveryApiService {
  final ApiService _apiService = ApiService();
  final ModeService _modeService = ModeService();

  // Get current active mode
  Future<String> _getCurrentMode() async {
    try {
      final userModes = await _modeService.getUserModes();
      return userModes?['activeMode'] ?? 'swipeSizzle';
    } catch (e) {
      return 'swipeSizzle'; // Default fallback
    }
  }

  Future<DiscoveryResponse> getDiscoveryMatches({String? mode}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token found');
      }

      final currentMode = mode ?? await _getCurrentMode();
      final endpoint = '/api/matches/discovery?mode=$currentMode';

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (response.statusCode == 200) {
        // Print the entire raw API response
        if (kDebugMode) {
          print('=== RAW DISCOVERY API RESPONSE ===');
        }
        if (kDebugMode) {
          print('Status Code: ${response.statusCode}');
        }
        if (kDebugMode) {
          print('Mode: $currentMode');
        }
        if (kDebugMode) {
          print('Response Headers: ${response.headers}');
        }
        if (kDebugMode) {
          print('Response Body Length: ${response.body.length} characters');
        }
        if (kDebugMode) {
          print('Response Body:');
        }

        // Print the full response body, handling large responses
        final responseBody = response.body;
        if (responseBody.length > 10000) {
          // If response is very large, print in chunks
          for (int i = 0; i < responseBody.length; i += 1000) {
            final end =
                (i + 1000 < responseBody.length)
                    ? i + 1000
                    : responseBody.length;
            print(
              'CHUNK ${(i / 1000).floor() + 1}: ${responseBody.substring(i, end)}',
            );
          }
        } else {
          // Print normally for smaller responses
          if (kDebugMode) {
            print(responseBody);
          }
        }

        if (kDebugMode) {
          print('=== END RAW RESPONSE ===');
        }

        final data = json.decode(response.body);
        // Fix image URLs before parsing
        _fixImageUrls(data);
        return DiscoveryResponse.fromJson(data);
      } else {
        if (kDebugMode) {
          print('=== DISCOVERY API ERROR ===');
        }
        if (kDebugMode) {
          print('Status Code: ${response.statusCode}');
        }
        if (kDebugMode) {
          print('Response Body: ${response.body}');
        }
        if (kDebugMode) {
          print('=== END ERROR ===');
        }

        throw Exception(
          'Failed to load discovery matches: ${response.statusCode}',
        );
      }
    } catch (e) {
      throw Exception('Error fetching discovery matches: $e');
    }
  }

  void _fixImageUrls(Map<String, dynamic> data) {
    // Fix image URLs in categories
    final categories = data['categories'] as Map<String, dynamic>?;
    if (categories != null) {
      categories.forEach((categoryKey, categoryValue) {
        if (categoryValue is Map<String, dynamic>) {
          final matches = categoryValue['matches'] as List?;
          if (matches != null) {
            for (var match in matches) {
              if (match is Map<String, dynamic>) {
                final profilePictures = match['profilePictures'] as List?;
                if (profilePictures != null) {
                  for (int i = 0; i < profilePictures.length; i++) {
                    final imageUrl = profilePictures[i] as String?;
                    if (imageUrl != null && !imageUrl.startsWith('http')) {
                      // Convert relative path to full URL
                      profilePictures[i] =
                          '${ApiConfig.backendBaseUrl}/uploads/$imageUrl';
                    }
                  }
                }
              }
            }
          }
        }
      });
    }
  }
}
