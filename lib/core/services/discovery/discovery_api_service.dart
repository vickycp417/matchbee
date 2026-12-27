import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import '../../../shared/models/discovery_models.dart';
import '../../../shared/models/ninja/ninja_discovery_models.dart';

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

      // Use getDecrypted to handle encrypted responses
      final data = await _apiService.getDecrypted(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      debugPrint('[DiscoveryApiService] Decrypted Response: $data');

      if (data['success'] != false) {
        // Print the entire decrypted API response
        if (kDebugMode) {
          print('=== DECRYPTED DISCOVERY API RESPONSE ===');
          print('Mode: $currentMode');
          print('Response Keys: ${data.keys.toList()}');
          print('Categories: ${data['categories']}');
          print('Recommendations: ${data['recommendations']}');
          print('Total Matches: ${data['totalMatches']}');
          print('Personalized Order: ${data['personalizedOrder']}');
          print('Full Response Data: $data');
          print('=== END DECRYPTED RESPONSE ===');
        }
        
        // Fix image URLs before parsing
        _fixImageUrls(data);
        return DiscoveryResponse.fromJson(data);
      } else {
        if (kDebugMode) {
          print('=== DISCOVERY API ERROR ===');
          print('Response Data: $data');
          print('=== END ERROR ===');
        }

        throw Exception(
          'Failed to load discovery matches: ${data['message'] ?? 'Unknown error'}',
        );
      }
    } catch (e) {
      throw Exception('Error fetching discovery matches: $e');
    }
  }

  void _fixImageUrls(Map<String, dynamic> data) {
    // Fix image URLs in categories
    final categoriesData = data['categories'];
    
    // Handle both Map and List formats
    if (categoriesData is Map<String, dynamic>) {
      categoriesData.forEach((categoryKey, categoryValue) {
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
    } else if (categoriesData is List) {
      // If categories is a list, skip URL fixing (backend returning empty list)
      return;
    }
  }

  // ==================== NINJA DISCOVERY METHODS ====================

  /// Get AI-categorized ninja discovery profiles
  Future<NinjaDiscoveryResponse> getNinjaDiscovery({
    MysteryLevel mysteryLevel = MysteryLevel.medium,
    bool ghostMode = false,
    NinjaDiscoveryFilters? filters,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token found');
      }

      // Build query parameters
      final queryParams = <String, String>{
        'mysteryLevel': mysteryLevel.name,
        'ghostMode': ghostMode.toString(),
      };

      if (filters != null) {
        if (filters.categories != null && filters.categories!.isNotEmpty) {
          queryParams['categories'] = filters.categories!.join(',');
        }
        if (filters.minCompatibilityScore != null) {
          queryParams['minCompatibilityScore'] = filters.minCompatibilityScore.toString();
        }
        if (filters.excludeGhostMode != null) {
          queryParams['excludeGhostMode'] = filters.excludeGhostMode.toString();
        }
        if (filters.ageRange != null) {
          queryParams['ageRange'] = filters.ageRange!;
        }
        if (filters.hasVoiceMessage != null) {
          queryParams['hasVoiceMessage'] = filters.hasVoiceMessage.toString();
        }
        if (filters.allowSecretMessage != null) {
          queryParams['allowSecretMessage'] = filters.allowSecretMessage.toString();
        }
      }

      final queryString = queryParams.entries
          .map((e) => '${e.key}=${Uri.encodeComponent(e.value)}')
          .join('&');
      
      final endpoint = '/api/ninja/discovery?$queryString';

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Ninja discovery response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        _fixNinjaImageUrls(data);
        return NinjaDiscoveryResponse.fromJson(data);
      } else {
        throw Exception('Failed to load ninja discovery: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Error fetching ninja discovery: $e');
    }
  }

  /// Get categorized ninja profiles with AI insights
  Future<List<NinjaDiscoveryProfile>> getCategorizedNinjaProfiles({
    String? category,
    MysteryLevel? mysteryLevel,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token found');
      }

      final queryParams = <String, String>{};
      if (category != null) {
        queryParams['category'] = category;
      }
      if (mysteryLevel != null) {
        queryParams['mysteryLevel'] = mysteryLevel.name;
      }

      final queryString = queryParams.isNotEmpty
          ? '?${queryParams.entries.map((e) => '${e.key}=${Uri.encodeComponent(e.value)}').join('&')}'
          : '';

      final endpoint = '/api/ninja/discovery/categorized$queryString';

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Categorized ninja profiles response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final profiles = (data['data']['profiles'] as List)
            .map((profile) => NinjaDiscoveryProfile.fromJson(profile))
            .toList();
        return profiles;
      } else {
        throw Exception('Failed to load categorized ninja profiles: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Error fetching categorized ninja profiles: $e');
    }
  }

  /// Get ninja compatibility insights for a specific profile
  Future<AICompatibilityScore> getNinjaCompatibilityInsights(String profileId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token found');
      }

      final endpoint = '/api/ninja/compatibility/$profileId';

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Ninja compatibility insights response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return AICompatibilityScore.fromJson(data['data']);
      } else {
        throw Exception('Failed to load compatibility insights: ${response.statusCode}');
      }
    } catch (e) {
      throw Exception('Error fetching compatibility insights: $e');
    }
  }

  /// Get available ninja discovery categories
  Future<List<String>> getNinjaDiscoveryCategories() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('No authentication token found');
      }

      final endpoint = '/api/ninja/discovery/categories';

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Ninja discovery categories response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return List<String>.from(data['data']['categories']);
      } else {
        return ['mysterious', 'adventurous', 'intellectual', 'creative', 'romantic'];
      }
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching ninja categories: $e');
      }
      return ['mysterious', 'adventurous', 'intellectual', 'creative', 'romantic'];
    }
  }

  /// Fix image URLs for ninja profiles
  void _fixNinjaImageUrls(Map<String, dynamic> data) {
    final profiles = data['data']?['profiles'] as List?;
    if (profiles != null) {
      for (var profile in profiles) {
        if (profile is Map<String, dynamic>) {
          final profileHint = profile['profileHint'] as Map<String, dynamic>?;
          if (profileHint != null) {
            final blurredImageUrl = profileHint['blurredImageUrl'] as String?;
            if (blurredImageUrl != null && !blurredImageUrl.startsWith('http')) {
              profileHint['blurredImageUrl'] = '${ApiConfig.backendBaseUrl}/uploads/$blurredImageUrl';
            }
            
            final silhouetteUrl = profileHint['silhouetteUrl'] as String?;
            if (silhouetteUrl != null && !silhouetteUrl.startsWith('http')) {
              profileHint['silhouetteUrl'] = '${ApiConfig.backendBaseUrl}/uploads/$silhouetteUrl';
            }
          }
        }
      }
    }

    // Fix categorized profiles
    final categories = data['data']?['categories'] as Map<String, dynamic>?;
    if (categories != null) {
      categories.forEach((categoryKey, categoryProfiles) {
        if (categoryProfiles is List) {
          for (var profile in categoryProfiles) {
            if (profile is Map<String, dynamic>) {
              final profileHint = profile['profileHint'] as Map<String, dynamic>?;
              if (profileHint != null) {
                final blurredImageUrl = profileHint['blurredImageUrl'] as String?;
                if (blurredImageUrl != null && !blurredImageUrl.startsWith('http')) {
                  profileHint['blurredImageUrl'] = '${ApiConfig.backendBaseUrl}/uploads/$blurredImageUrl';
                }
                
                final silhouetteUrl = profileHint['silhouetteUrl'] as String?;
                if (silhouetteUrl != null && !silhouetteUrl.startsWith('http')) {
                  profileHint['silhouetteUrl'] = '${ApiConfig.backendBaseUrl}/uploads/$silhouetteUrl';
                }
              }
            }
          }
        }
      });
    }
  }
}
