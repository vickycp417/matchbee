import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';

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
}