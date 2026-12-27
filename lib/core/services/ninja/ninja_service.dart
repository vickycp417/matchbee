import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import '../../../shared/models/ninja/ninja_discovery_models.dart';

class NinjaService {
  static final NinjaService _instance = NinjaService._internal();
  factory NinjaService() => _instance;
  NinjaService._internal();

  // Setup ninja profile
  Future<Map<String, dynamic>?> setupNinjaProfile({
    required String anonymousName,
    required String ageRange,
    required String cityOnly,
    required String shortIntro,
    String? voiceMessage,
    required bool allowSecretMessage,
    required bool revealAfterMatch,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'anonymousName': anonymousName,
        'ageRange': ageRange,
        'cityOnly': cityOnly,
        'shortIntro': shortIntro,
        'voiceMessage': voiceMessage,
        'allowSecretMessage': allowSecretMessage,
        'revealAfterMatch': revealAfterMatch,
      };

      if (kDebugMode) {
        print('Ninja setup request: $requestBody');
      }

      final response = await ApiService().post(
        '/api/ninja/profile',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Ninja setup response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error setting up ninja profile: $e');
      }
      return null;
    }
  }

  // Get ninja profile
  Future<Map<String, dynamic>?> getNinjaProfile() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().get(
        '/api/ninja/profile',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get ninja profile response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'];
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching ninja profile: $e');
      }
      return null;
    }
  }

  // Update ninja profile
  Future<Map<String, dynamic>?> updateNinjaProfile({
    required String anonymousName,
    required String ageRange,
    required String cityOnly,
    required String shortIntro,
    String? voiceMessage,
    required bool allowSecretMessage,
    required bool revealAfterMatch,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'anonymousName': anonymousName,
        'ageRange': ageRange,
        'cityOnly': cityOnly,
        'shortIntro': shortIntro,
        'voiceMessage': voiceMessage,
        'allowSecretMessage': allowSecretMessage,
        'revealAfterMatch': revealAfterMatch,
      };

      if (kDebugMode) {
        print('Ninja update request: $requestBody');
      }

      final response = await ApiService().patch(
        '/api/ninja/profile',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Ninja update response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating ninja profile: $e');
      }
      return null;
    }
  }

  // Delete ninja profile
  Future<bool> deleteNinjaProfile() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final response = await ApiService().delete(
        '/api/ninja/profile',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Delete ninja profile response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200 || response.statusCode == 204;
    } catch (e) {
      if (kDebugMode) {
        print('Error deleting ninja profile: $e');
      }
      return false;
    }
  }

  // Generate anonymous name suggestions
  Future<List<String>> generateAnonymousNameSuggestions({
    List<String>? interests,
    int? age,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      // Build query parameters
      String endpoint = '/api/ninja/suggestions/names';
      List<String> queryParams = [];
      
      if (interests != null && interests.isNotEmpty) {
        queryParams.add('interests=${interests.join(',')}');
      }
      
      if (age != null) {
        queryParams.add('age=$age');
      }
      
      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await ApiService().get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Name suggestions response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        if (data['data'] != null && data['data']['suggestions'] != null) {
          return List<String>.from(data['data']['suggestions']);
        }
        // Fallback for old response format
        return List<String>.from(data['suggestions'] ?? []);
      }
      return _getDefaultNameSuggestions();
    } catch (e) {
      if (kDebugMode) {
        print('Error generating name suggestions: $e');
      }
      return _getDefaultNameSuggestions();
    }
  }

  // Generate intro suggestions
  Future<List<String>> generateIntroSuggestions({
    List<String>? interests,
    String? ageRange,
    String? city,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      // Build query parameters
      String endpoint = '/api/ninja/suggestions/intro';
      List<String> queryParams = [];
      
      if (interests != null && interests.isNotEmpty) {
        queryParams.add('interests=${interests.join(',')}');
      }
      
      if (ageRange != null) {
        queryParams.add('ageRange=$ageRange');
      }
      
      if (city != null) {
        queryParams.add('city=$city');
      }
      
      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await ApiService().get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Intro suggestions response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        if (data['data'] != null && data['data']['suggestions'] != null) {
          return List<String>.from(data['data']['suggestions']);
        }
        // Fallback for old response format
        return List<String>.from(data['suggestions'] ?? []);
      }
      return _getDefaultIntroSuggestions();
    } catch (e) {
      if (kDebugMode) {
        print('Error generating intro suggestions: $e');
      }
      return _getDefaultIntroSuggestions();
    }
  }

  // Default suggestions fallback
  List<String> _getDefaultNameSuggestions() {
    return [
      'MysteriousWanderer',
      'ShadowDancer',
      'MidnightDreamer',
      'SecretAdmirer',
      'EnigmaticSoul',
      'VelvetWhisper',
      'StealthyHeart',
      'PhantomLover',
      'CovertCharm',
      'HiddenGem',
    ];
  }

  List<String> _getDefaultIntroSuggestions() {
    return [
      'Love mystery and deep conversations...',
      'Seeking genuine connections in the shadows...',
      'Adventure seeker with a mysterious side...',
      'Believer in serendipity and hidden magic...',
      'Passionate about life\'s beautiful mysteries...',
      'Drawn to authentic souls and secret adventures...',
      'Mystery lover seeking kindred spirits...',
      'Enigmatic heart looking for real connections...',
    ];
  }

  // Helper methods for validation
  bool isValidAnonymousName(String name) {
    return name.length >= 3 && name.length <= 20 && RegExp(r'^[a-zA-Z0-9_]+$').hasMatch(name);
  }

  bool isValidIntro(String intro) {
    return intro.length >= 10 && intro.length <= 200;
  }

  // Get age range options
  List<String> getAgeRangeOptions() {
    return [
      '18-25',
      '25-30',
      '30-35',
      '35-40',
      '40-45',
      '45-50',
      '50+',
    ];
  }

  // Get popular cities
  List<String> getPopularCities() {
    return [
      'Mumbai',
      'Delhi',
      'Bangalore',
      'Hyderabad',
      'Chennai',
      'Kolkata',
      'Pune',
      'Ahmedabad',
      'Jaipur',
      'Surat',
      'Lucknow',
      'Kanpur',
      'Nagpur',
      'Indore',
      'Thane',
      'Bhopal',
      'Visakhapatnam',
      'Pimpri-Chinchwad',
      'Patna',
      'Vadodara',
    ];
  }

  // ==================== GHOST MODE FUNCTIONALITY ====================

  /// Enable ghost mode with specified settings
  Future<bool> enableGhostMode({
    GhostModeLevel level = GhostModeLevel.basic,
    List<GhostModeFeature> features = const [],
    Duration? duration,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'enabled': true,
        'level': level.name,
        'features': features.map((f) => f.name).toList(),
        if (duration != null) 'enabledUntil': DateTime.now().add(duration).toIso8601String(),
      };

      if (kDebugMode) {
        print('Enable ghost mode request: $requestBody');
      }

      final response = await ApiService().post(
        '/api/ninja/ghost-mode',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Enable ghost mode response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error enabling ghost mode: $e');
      }
      return false;
    }
  }

  /// Disable ghost mode
  Future<bool> disableGhostMode() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'enabled': false};

      if (kDebugMode) {
        print('Disable ghost mode request: $requestBody');
      }

      final response = await ApiService().post(
        '/api/ninja/ghost-mode',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Disable ghost mode response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error disabling ghost mode: $e');
      }
      return false;
    }
  }

  /// Get current ghost mode settings
  Future<GhostModeSettings?> getGhostModeSettings() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().get(
        '/api/ninja/ghost-mode',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get ghost mode settings response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return GhostModeSettings.fromJson(data['data']);
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching ghost mode settings: $e');
      }
      return null;
    }
  }

  /// Update ghost mode settings
  Future<bool> updateGhostModeSettings({
    GhostModeLevel? level,
    List<GhostModeFeature>? features,
    bool? hideActivity,
    bool? hideLastSeen,
    bool? hideLocation,
    Duration? duration,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = <String, dynamic>{};
      
      if (level != null) requestBody['level'] = level.name;
      if (features != null) requestBody['features'] = features.map((f) => f.name).toList();
      if (hideActivity != null) requestBody['hideActivity'] = hideActivity;
      if (hideLastSeen != null) requestBody['hideLastSeen'] = hideLastSeen;
      if (hideLocation != null) requestBody['hideLocation'] = hideLocation;
      if (duration != null) {
        requestBody['enabledUntil'] = DateTime.now().add(duration).toIso8601String();
      }

      if (kDebugMode) {
        print('Update ghost mode settings request: $requestBody');
      }

      final response = await ApiService().patch(
        '/api/ninja/ghost-mode',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Update ghost mode settings response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating ghost mode settings: $e');
      }
      return false;
    }
  }

  /// Check if ghost mode is currently active
  Future<bool> isGhostModeActive() async {
    try {
      final settings = await getGhostModeSettings();
      if (settings == null) return false;
      
      // Check if ghost mode is enabled and not expired
      if (!settings.enabled) return false;
      
      if (settings.enabledUntil != null) {
        return DateTime.now().isBefore(settings.enabledUntil!);
      }
      
      return true;
    } catch (e) {
      if (kDebugMode) {
        print('Error checking ghost mode status: $e');
      }
      return false;
    }
  }

  /// Get ghost mode status for UI display
  Future<Map<String, dynamic>> getGhostModeStatus() async {
    try {
      final settings = await getGhostModeSettings();
      final isActive = await isGhostModeActive();
      
      return {
        'isActive': isActive,
        'settings': settings?.toJson(),
        'timeRemaining': settings?.enabledUntil != null 
            ? settings!.enabledUntil!.difference(DateTime.now()).inMinutes
            : null,
      };
    } catch (e) {
      if (kDebugMode) {
        print('Error getting ghost mode status: $e');
      }
      return {
        'isActive': false,
        'settings': null,
        'timeRemaining': null,
      };
    }
  }

  // ==================== MYSTERY LEVEL FUNCTIONALITY ====================

  /// Set mystery level for ninja profile
  Future<bool> setMysteryLevel(MysteryLevel level) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'mysteryLevel': level.name};

      if (kDebugMode) {
        print('Set mystery level request: $requestBody');
      }

      final response = await ApiService().patch(
        '/api/ninja/mystery-level',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Set mystery level response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error setting mystery level: $e');
      }
      return false;
    }
  }

  /// Get current mystery level
  Future<MysteryLevel?> getMysteryLevel() async {
    try {
      final profile = await getNinjaProfile();
      if (profile == null) return null;
      
      final mysteryLevelString = profile['mysteryLevel'] as String?;
      if (mysteryLevelString == null) return MysteryLevel.medium;
      
      return MysteryLevel.values.firstWhere(
        (level) => level.name == mysteryLevelString,
        orElse: () => MysteryLevel.medium,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error getting mystery level: $e');
      }
      return MysteryLevel.medium;
    }
  }

  /// Get available mystery levels with descriptions
  List<Map<String, dynamic>> getMysteryLevelOptions() {
    return [
      {
        'level': MysteryLevel.low,
        'name': 'Low Mystery',
        'description': 'Show more profile details, easier to identify',
        'features': ['Basic anonymity', 'Some profile hints visible'],
      },
      {
        'level': MysteryLevel.medium,
        'name': 'Medium Mystery',
        'description': 'Balanced anonymity with some hints',
        'features': ['Moderate anonymity', 'Limited profile hints', 'Blurred photos'],
      },
      {
        'level': MysteryLevel.high,
        'name': 'High Mystery',
        'description': 'Strong anonymity with minimal hints',
        'features': ['High anonymity', 'Minimal hints', 'Silhouette photos only'],
      },
      {
        'level': MysteryLevel.maximum,
        'name': 'Maximum Mystery',
        'description': 'Complete anonymity until reveal',
        'features': ['Complete anonymity', 'No visual hints', 'Text-only interaction'],
      },
    ];
  }

  // ==================== PRIVACY CONTROLS ====================

  /// Update ninja privacy settings
  Future<bool> updatePrivacySettings({
    bool? allowSecretMessage,
    bool? revealAfterMatch,
    bool? hideActivity,
    bool? hideLastSeen,
    bool? hideLocation,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = <String, dynamic>{};
      
      if (allowSecretMessage != null) requestBody['allowSecretMessage'] = allowSecretMessage;
      if (revealAfterMatch != null) requestBody['revealAfterMatch'] = revealAfterMatch;
      if (hideActivity != null) requestBody['hideActivity'] = hideActivity;
      if (hideLastSeen != null) requestBody['hideLastSeen'] = hideLastSeen;
      if (hideLocation != null) requestBody['hideLocation'] = hideLocation;

      if (kDebugMode) {
        print('Update privacy settings request: $requestBody');
      }

      final response = await ApiService().patch(
        '/api/ninja/privacy',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Update privacy settings response [${response.statusCode}]: ${response.body}');
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating privacy settings: $e');
      }
      return false;
    }
  }

  /// Get ninja privacy settings
  Future<Map<String, dynamic>?> getPrivacySettings() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().get(
        '/api/ninja/privacy',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get privacy settings response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'];
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching privacy settings: $e');
      }
      return null;
    }
  }
}