import 'dart:convert';
import 'package:flutter/foundation.dart';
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

      if (kDebugMode) {
        print('Backdoor setup request: $requestBody');
      }

      final response = await ApiService().post(
        '/api/modes/setup/backdoor',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Backdoor setup response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        if (kDebugMode) {
          print('Backdoor setup data: $data');
        }
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error setting up backdoor profile: $e');
      }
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

      if (kDebugMode) {
        print('Get backdoor profile response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'];
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting backdoor profile: $e');
      }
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

      if (kDebugMode) {
        print('Update backdoor profile response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating backdoor profile: $e');
      }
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

      if (kDebugMode) {
        print('Pillow talk generation request: $requestBody');
      }

      final response = await ApiService().post(
        '/api/modes/pillowTalkLetter/textgeneration',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Pillow talk generation response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (kDebugMode) {
          print('Pillow talk generation data: $data');
        }
        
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
          if (kDebugMode) {
            print('Pillow talk generation error: $errorMessage');
          }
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
      if (kDebugMode) {
        print('Error generating pillow talk suggestions: $e');
      }
      return null;
    }
  }

  // Add these methods to your existing BackdoorService class:

  Future<Map<String, dynamic>?> getDiscreetProfiles({
    int page = 1,
    int limit = 10,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final response = await ApiService().get(
        '/api/backdoor/profiles?page=$page&limit=$limit',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get discreet profiles response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting discreet profiles: $e');
      }
      throw Exception('Failed to load profiles');
    }
  }

  Future<Map<String, dynamic>?> swipeProfile({
    required String targetProfileId,
    required String swipeType,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final requestBody = {
        'targetProfileId': targetProfileId,
        'swipeType': swipeType,
      };

      final response = await ApiService().post(
        '/api/backdoor/swipe',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Swipe profile response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error swiping profile: $e');
      }
      throw Exception('Failed to swipe');
    }
  }

  Future<Map<String, dynamic>?> getBackdoorMatches() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final response = await ApiService().get(
        '/api/backdoor/matches',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get backdoor matches response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting backdoor matches: $e');
      }
      throw Exception('Failed to load matches');
    }
  }

  Future<Map<String, dynamic>?> updatePrivacySettings({
    required bool ghostMode,
    required bool autoDeleteMessages,
    required bool screenshotProtection,
    required String privacyLevel,
    required int messageRetentionDays,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final requestBody = {
        'ghostMode': ghostMode,
        'autoDeleteMessages': autoDeleteMessages,
        'screenshotProtection': screenshotProtection,
        'privacyLevel': privacyLevel,
      };

      final response = await ApiService().patch(
        '/api/backdoor/privacy',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Update privacy settings response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating privacy settings: $e');
      }
      throw Exception('Failed to update privacy settings');
    }
  }

  Future<Map<String, dynamic>?> emergencyDeleteAllData() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final requestBody = {
        'confirmDelete': 'DELETE_ALL_BACKDOOR_DATA',
      };

      // Use POST with body for emergency delete (since delete typically doesn't have body)
      final response = await ApiService().post(
        '/api/backdoor/emergency-delete',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
          'X-HTTP-Method-Override': 'DELETE', // Override to DELETE method
        },
      );

      if (kDebugMode) {
        print('Emergency delete response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error performing emergency delete: $e');
      }
      throw Exception('Failed to delete data');
    }
  }

  Future<Map<String, dynamic>?> getBackdoorChats() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        throw Exception('Authentication required');
      }

      final response = await ApiService().get(
        '/api/backdoor/chats',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print('Get backdoor chats response [${response.statusCode}]: ${response.body}');
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting backdoor chats: $e');
      }
      throw Exception('Failed to load chats');
    }
  }
}