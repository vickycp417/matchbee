import 'dart:convert';
import 'package:matchgpt/core/core.dart';

class BackdoorService {
  static final BackdoorService _instance = BackdoorService._internal();
  factory BackdoorService() => _instance;
  BackdoorService._internal();  

  // Setup backdoor profile
  Future<Map<String, dynamic>?> setupBackdoorProfile({
    required String relationshipStatus,
    required List<String> intentTags,
    required String experienceLevel,
    required List<String> interests,
    required String encounterType,
    required String privacyLevel,
    required String preferredDistance,
    required String pillowTalkLetter,
    required Map<String, dynamic> sexualPreferences,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'relationshipStatus': relationshipStatus,
        'intentTags': intentTags,
        'experienceLevel': experienceLevel,
        'interests': interests,
        'encounterType': encounterType,
        'privacyLevel': privacyLevel,
        'preferredDistance': preferredDistance,
        'pillowTalkLetter': pillowTalkLetter,
        'sexualPreferences': sexualPreferences,
      };

      print('Backdoor setup request: $requestBody');

      final response = await ApiService().post(
        '/api/modes/setup/backdoor',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('Backdoor setup response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        print('Backdoor setup data: $data');
        return data;
      }
      return null;
    } catch (e) {
      print('Error setting up backdoor profile: $e');
      return null;
    }
  }

  // Get backdoor profile
  Future<Map<String, dynamic>?> getBackdoorProfile() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().get(
        '/api/modes/setup/backdoor',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('Get backdoor profile response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'];
      }
      return null;
    } catch (e) {
      print('Error getting backdoor profile: $e');
      return null;
    }
  }

  // Update backdoor profile
  Future<Map<String, dynamic>?> updateBackdoorProfile({
    required String relationshipStatus,
    required List<String> intentTags,
    required String experienceLevel,
    required List<String> interests,
    required String encounterType,
    required String privacyLevel,
    required String preferredDistance,
    required String pillowTalkLetter,
    required Map<String, dynamic> sexualPreferences,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'relationshipStatus': relationshipStatus,
        'intentTags': intentTags,
        'experienceLevel': experienceLevel,
        'interests': interests,
        'encounterType': encounterType,
        'privacyLevel': privacyLevel,
        'preferredDistance': preferredDistance,
        'pillowTalkLetter': pillowTalkLetter,
        'sexualPreferences': sexualPreferences,
      };

      final response = await ApiService().put(
        '/api/modes/setup/backdoor',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('Update backdoor profile response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      print('Error updating backdoor profile: $e');
      return null;
    }
  }

  // Generate pillow talk letter suggestions
  Future<List<String>?> generatePillowTalkSuggestions(String userText) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'pillowTalkLetter': userText,
      };

      print('Pillow talk generation request: $requestBody');

      final response = await ApiService().post(
        '/api/modes/pillowTalkLetter/textgeneration',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('Pillow talk generation response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        print('Pillow talk generation data: $data');
        
        // Check if the response indicates success
        if (data['success'] == true) {
          // Handle the new response format: {success: true, bios: [{bio:"..."}, ...]}
          if (data['bios'] is List) {
            final biosList = data['bios'] as List;
            return biosList.map<String>((item) {
              if (item is Map<String, dynamic> && item['bio'] is String) {
                return item['bio'] as String;
              }
              return item.toString();
            }).toList();
          }
        } else {
          // Handle error response: {success: false, error: "error message"}
          final errorMessage = data['error'] ?? 'Unknown error occurred';
          print('Pillow talk generation error: $errorMessage');
          throw Exception(errorMessage);
        }
        
        // Fallback for other formats
        if (data is List) {
          return data.map<String>((item) {
            if (item is Map<String, dynamic> && item['bio'] is String) {
              return item['bio'] as String;
            }
            return item.toString();
          }).toList();
        } else if (data['suggestions'] is List) {
          final suggestions = data['suggestions'] as List;
          return suggestions.map<String>((item) {
            if (item is Map<String, dynamic> && item['bio'] is String) {
              return item['bio'] as String;
            }
            return item.toString();
          }).toList();
        } else if (data['data'] is List) {
          final dataList = data['data'] as List;
          return dataList.map<String>((item) {
            if (item is Map<String, dynamic> && item['bio'] is String) {
              return item['bio'] as String;
            }
            return item.toString();
          }).toList();
        }
      } else {
        // Handle HTTP error responses
        try {
          final data = json.decode(response.body);
          if (data['success'] == false && data['error'] != null) {
            throw Exception(data['error']);
          }
        } catch (e) {
          // If JSON parsing fails, throw a generic error
          throw Exception('HTTP ${response.statusCode}: Failed to generate suggestions');
        }
      }
      return null;
    } catch (e) {
      print('Error generating pillow talk suggestions: $e');
      return null;
    }
  }
}