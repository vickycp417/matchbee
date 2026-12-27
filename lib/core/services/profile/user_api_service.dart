import 'dart:convert';

import 'package:matchgpt/core/core.dart';
import '../gamification/gamification_integration_service.dart';
import '../ai/ai_suggestion_service.dart';


/// User management API service for dating app
class UserApiService {
  static final UserApiService _instance = UserApiService._internal();
  factory UserApiService() => _instance;
  UserApiService._internal();

  final ApiService _apiService = ApiService();
  final GamificationIntegrationService _gamificationIntegration = GamificationIntegrationService();
  final AISuggestionService _aiSuggestionService = AISuggestionService();

  // Helper to get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  // ==================== USER MANAGEMENT ====================

  /// Complete user profile with pictures and details
  Future<Map<String, dynamic>> completeProfile({
    required String name,
    required String dateOfBirth,
    required String bio,
    required List<String> interests,
    required String gender,
    required String height,
    required String weight,
    required String hometown,
    required String job,
    required String education,
    required String exercise,
    required String drinking,
    required String smoking,
    required List<String> lookingFor,
    required String kids,
    required String zodiac,
    required String religion,
    required List<String> profilePicturePaths,
    String? selfiePath,
  }) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type'); // Remove for multipart

    final response = await _apiService.multipartPost(
      '/api/users/register',
      {
        'name': name,
        'dateOfBirth': dateOfBirth,
        'bio': bio,
        'interests': jsonEncode(interests),
        'gender': gender,
        'height': height,
        'weight': weight,
        'hometown': hometown,
        'job': job,
        'education': education,
        'exercise': exercise,
        'drinking': drinking,
        'smoking': smoking,
        'lookingFor': jsonEncode(lookingFor),
        'kids': kids,
        'zodiac': zodiac,
        'religion': religion,
      },
      profilePicturePaths,
      selfiePath,
      headers: headers,
    );

    final responseBody = await response.stream.bytesToString();
    final result = jsonDecode(responseBody);
    
    // Award gamification points for profile completion
    if (response.statusCode >= 200 && response.statusCode < 300) {
      try {
        await _gamificationIntegration.onProfileUpdate('profile_complete', metadata: {
          'profilePicturesCount': profilePicturePaths.length,
          'hasSelfie': selfiePath != null,
          'interestsCount': interests.length,
        });
      } catch (e) {
        print('Gamification error in completeProfile: $e');
      }
    }
    
    return result;
  }

  /// Update user profile
  Future<Map<String, dynamic>> updateProfile(
    String userId,
    Map<String, dynamic> updates,
  ) async {
    final headers = await _getAuthHeaders();
    
    // Use putDecrypted to handle encrypted responses
    final result = await _apiService.putDecrypted('/api/users/$userId', updates, headers: headers);
    
    // Award gamification points for profile updates
    if (result['success'] != false) {
      try {
        // Determine update type based on what was updated
        String updateType = 'profile_update';
        if (updates.containsKey('bio')) {
          updateType = 'bio_update';
        } else if (updates.containsKey('interests')) {
          updateType = 'interests_update';
        }
        
        await _gamificationIntegration.onProfileUpdate(updateType, metadata: {
          'updatedFields': updates.keys.toList(),
          'userId': userId,
        });
      } catch (e) {
        print('Gamification error in updateProfile: $e');
      }
    }
    
    return result;
  }

  /// Get user profile by ID
  Future<Map<String, dynamic>> getUserProfile(String userId) async {
    final headers = await _getAuthHeaders();
    
    // Use getDecrypted to handle encrypted responses
    try {
      final decryptedData = await _apiService.getDecrypted('/api/users/$userId', headers: headers);
      return decryptedData;
    } catch (e) {
      print('Error getting user profile: $e');
      // Fallback to regular get if decryption fails
      final response = await _apiService.get('/api/users/$userId', headers: headers);
      return jsonDecode(response.body);
    }
  }

  /// Update user location
  Future<Map<String, dynamic>> updateLocation(
    double latitude,
    double longitude,
  ) async {
    final headers = await _getAuthHeaders();
    
    // Use putDecrypted to handle encrypted responses
    // Note: This endpoint requires encrypted requests
    final result = await _apiService.putDecrypted(
      '/api/users/location',
      {
        'latitude': latitude,
        'longitude': longitude,
      },
      headers: headers,
    );
    
    // Award gamification points for location updates
    if (result['success'] != false) {
      try {
        await _gamificationIntegration.onProfileUpdate('location_update', metadata: {
          'latitude': latitude,
          'longitude': longitude,
        });
      } catch (e) {
        print('Gamification error in updateLocation: $e');
      }
    }
    
    return result;
  }

  /// Upload multiple pictures
  Future<Map<String, dynamic>> uploadPictures(List<String> picturePaths) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type');

    final response = await _apiService.multipartPost(
      '/api/users/upload-pictures',
      {},
      picturePaths,
      null,
      headers: headers,
      fileFieldName: 'pictures',
    );

    final responseBody = await response.stream.bytesToString();
    final result = jsonDecode(responseBody);
    
    // Award gamification points for photo uploads
    if (response.statusCode >= 200 && response.statusCode < 300) {
      try {
        await _gamificationIntegration.onProfileUpdate('photo_upload', metadata: {
          'photosCount': picturePaths.length,
        });
      } catch (e) {
        print('Gamification error in uploadPictures: $e');
      }
    }
    
    return result;
  }

  /// Update profile pictures (add new and remove existing)
  Future<Map<String, dynamic>> updateProfilePictures({
    List<String>? newPicturePaths,
    List<String>? removePictureUrls,
  }) async {
    final headers = await _getAuthHeaders();
    headers.remove('Content-Type');

    final fields = <String, String>{};
    if (removePictureUrls != null && removePictureUrls.isNotEmpty) {
      fields['removePictures'] = jsonEncode(removePictureUrls);
    }

    final response = await _apiService.multipartPost(
      '/api/users/pictures',
      fields,
      newPicturePaths ?? [],
      null,
      headers: headers,
    );

    final responseBody = await response.stream.bytesToString();
    final result = jsonDecode(responseBody);
    
    // Award gamification points for profile picture updates
    if (response.statusCode >= 200 && response.statusCode < 300) {
      try {
        await _gamificationIntegration.onProfileUpdate('profile_picture_update', metadata: {
          'newPicturesCount': newPicturePaths?.length ?? 0,
          'removedPicturesCount': removePictureUrls?.length ?? 0,
        });
      } catch (e) {
        print('Gamification error in updateProfilePictures: $e');
      }
    }
    
    return result;
  }

  /// Get nearby users
  Future<Map<String, dynamic>> getNearbyUsers({
    required double latitude,
    required double longitude,
    int maxDistance = 10000,
  }) async {
    final headers = await _getAuthHeaders();
    
    // Use getDecrypted to handle encrypted responses
    return await _apiService.getDecrypted(
      '/api/users/nearby?latitude=$latitude&longitude=$longitude&maxDistance=$maxDistance',
      headers: headers,
    );
  }

  /// Update user activity
  Future<Map<String, dynamic>> updateActivity() async {
    final headers = await _getAuthHeaders();
    
    // Use postDecrypted to handle encrypted responses
    return await _apiService.postDecrypted('/api/users/activity', {}, headers: headers);
  }

  /// Get activity stats
  Future<Map<String, dynamic>> getActivityStats() async {
    final headers = await _getAuthHeaders();
    
    // Use getDecrypted to handle encrypted responses
    return await _apiService.getDecrypted('/api/users/activity-stats', headers: headers);
  }

  /// Block user
  Future<Map<String, dynamic>> blockUser(String userId) async {
    final headers = await _getAuthHeaders();
    
    // Use postDecrypted to handle encrypted responses
    return await _apiService.postDecrypted(
      '/api/users/block/$userId',
      {},
      headers: headers,
    );
  }

  /// Report user
  Future<Map<String, dynamic>> reportUser(String userId, String reason) async {
    final headers = await _getAuthHeaders();
    
    // Use postDecrypted to handle encrypted responses
    return await _apiService.postDecrypted('/api/users/report/$userId', {
      'reason': reason,
    }, headers: headers);
  }

  // ==================== AI-ENHANCED PROFILE FEATURES ====================

  /// Get bio improvement suggestions
  Future<Map<String, dynamic>> getBioSuggestions(
    String currentBio,
    List<String> interests, {
    String? targetTone,
    int? targetLength,
  }) async {
    try {
      final suggestions = await _aiSuggestionService.generateBioSuggestions(
        currentBio,
        interests,
        targetTone: targetTone,
        targetLength: targetLength,
      );
      
      final analysis = await _aiSuggestionService.analyzeBioEffectiveness(currentBio);
      
      return {
        'success': true,
        'currentBio': currentBio,
        'suggestions': suggestions.map((s) => s.toJson()).toList(),
        'analysis': analysis?.toJson(),
        'hasSuggestions': suggestions.isNotEmpty,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get bio suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Apply bio suggestion and update profile
  Future<Map<String, dynamic>> applyBioSuggestion(
    String userId,
    String suggestionId,
    String newBio,
  ) async {
    try {
      // Update the bio in the profile
      final updateResult = await updateProfile(userId, {'bio': newBio});
      
      if (updateResult['success'] != false) {
        // Apply the AI suggestion
        await _aiSuggestionService.applyBioSuggestion(suggestionId);
        
        // Track the suggestion effectiveness
        await _aiSuggestionService.trackSuggestionEffectiveness(
          suggestionId,
          'bio_improvement',
          true,
          beforeMetrics: {'bioLength': updateResult['previousBio']?.length ?? 0},
          afterMetrics: {'bioLength': newBio.length},
        );
        
        return {
          'success': true,
          'message': 'Bio updated successfully with AI suggestion',
          'updatedProfile': updateResult,
        };
      } else {
        return updateResult;
      }
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to apply bio suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get interest expansion suggestions
  Future<Map<String, dynamic>> getInterestSuggestions(
    List<String> currentInterests, {
    String? bio,
    String? location,
    int? age,
    int maxSuggestions = 10,
    List<String>? preferredCategories,
  }) async {
    try {
      final suggestions = await _aiSuggestionService.getInterestSuggestions(
        currentInterests,
        maxSuggestions: maxSuggestions,
        preferredCategories: preferredCategories,
      );
      
      final recommendations = await _aiSuggestionService.getInterestRecommendations(
        currentInterests,
        bio,
        location: location,
        age: age,
      );
      
      return {
        'success': true,
        'currentInterests': currentInterests,
        'suggestions': suggestions.map((s) => s.toJson()).toList(),
        'recommendations': recommendations.map((r) => r.toJson()).toList(),
        'hasSuggestions': suggestions.isNotEmpty || recommendations.isNotEmpty,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get interest suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Apply interest suggestions and update profile
  Future<Map<String, dynamic>> applyInterestSuggestions(
    String userId,
    List<String> newInterests,
    List<String> suggestionIds,
  ) async {
    try {
      // Update the interests in the profile
      final updateResult = await updateProfile(userId, {'interests': newInterests});
      
      if (updateResult['success'] != false) {
        // Apply the AI suggestions
        await _aiSuggestionService.applyInterestSuggestions(newInterests);
        
        // Track the suggestion effectiveness for each suggestion
        for (final suggestionId in suggestionIds) {
          await _aiSuggestionService.trackSuggestionEffectiveness(
            suggestionId,
            'interest_expansion',
            true,
            afterMetrics: {'interestsCount': newInterests.length},
          );
        }
        
        return {
          'success': true,
          'message': 'Interests updated successfully with AI suggestions',
          'updatedProfile': updateResult,
          'appliedSuggestions': suggestionIds.length,
        };
      } else {
        return updateResult;
      }
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to apply interest suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get comprehensive profile optimization suggestions
  Future<Map<String, dynamic>> getProfileOptimizationSuggestions(String userId) async {
    try {
      // Get current profile
      final profile = await getUserProfile(userId);
      
      if (profile['success'] == false) {
        return profile;
      }
      
      final userData = profile['user'] ?? profile['data'];
      final currentBio = userData['bio'] ?? '';
      final currentInterests = List<String>.from(userData['interests'] ?? []);
      
      // Get bio suggestions
      final bioSuggestions = await getBioSuggestions(currentBio, currentInterests);
      
      // Get interest suggestions
      final interestSuggestions = await getInterestSuggestions(
        currentInterests,
        bio: currentBio,
        location: userData['location']?['city'],
        age: userData['age'],
      );
      
      // Get overall optimization score
      final optimizationScore = await _aiSuggestionService.getProfileOptimizationScore();
      
      return {
        'success': true,
        'profile': userData,
        'bioSuggestions': bioSuggestions,
        'interestSuggestions': interestSuggestions,
        'optimizationScore': optimizationScore,
        'hasOptimizations': (bioSuggestions['hasSuggestions'] == true) || 
                           (interestSuggestions['hasSuggestions'] == true),
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get profile optimization suggestions: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Analyze bio effectiveness
  Future<Map<String, dynamic>> analyzeBio(String bio) async {
    try {
      final analysis = await _aiSuggestionService.analyzeBioEffectiveness(bio);
      
      return {
        'success': true,
        'bio': bio,
        'analysis': analysis?.toJson(),
        'hasAnalysis': analysis != null,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to analyze bio: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Dismiss profile suggestion
  Future<Map<String, dynamic>> dismissProfileSuggestion(String suggestionId) async {
    try {
      final result = await _aiSuggestionService.dismissSuggestion(suggestionId);
      
      // Track that the suggestion was dismissed
      await _aiSuggestionService.trackSuggestionEffectiveness(
        suggestionId,
        'profile_optimization',
        false,
        feedback: 'dismissed',
      );
      
      return result;
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to dismiss profile suggestion: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Get profile suggestion history
  Future<Map<String, dynamic>> getProfileSuggestionHistory() async {
    try {
      final bioHistory = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'bio_improvement',
      );
      
      final interestHistory = await _aiSuggestionService.getSuggestionEffectivenessHistory(
        suggestionType: 'interest_expansion',
      );
      
      final allHistory = [...bioHistory, ...interestHistory];
      allHistory.sort((a, b) => b.appliedAt.compareTo(a.appliedAt));
      
      return {
        'success': true,
        'history': allHistory.map((h) => h.toJson()).toList(),
        'bioSuggestions': bioHistory.length,
        'interestSuggestions': interestHistory.length,
        'totalSuggestions': allHistory.length,
        'appliedSuggestions': allHistory.where((h) => h.applied).length,
        'averageEffectiveness': allHistory.isNotEmpty
            ? allHistory.map((h) => h.effectivenessScore).reduce((a, b) => a + b) / allHistory.length
            : 0.0,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to get profile suggestion history: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }

  /// Provide feedback on profile suggestion effectiveness
  Future<Map<String, dynamic>> provideProfileSuggestionFeedback(
    String suggestionId,
    String suggestionType,
    String feedback, {
    double? effectivenessRating,
    Map<String, dynamic>? metrics,
  }) async {
    try {
      return await _aiSuggestionService.trackSuggestionEffectiveness(
        suggestionId,
        suggestionType,
        true,
        feedback: feedback,
        afterMetrics: {
          if (effectivenessRating != null) 'userRating': effectivenessRating,
          ...?metrics,
        },
      );
    } catch (e) {
      return {
        'success': false,
        'message': 'Failed to provide profile suggestion feedback: ${e.toString()}',
        'error': e.toString(),
      };
    }
  }
}
