import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/roam/roam_models_barrel.dart';

class RoamActivityService {
  static final RoamActivityService _instance = RoamActivityService._internal();
  factory RoamActivityService() => _instance;
  RoamActivityService._internal();

  final ApiService _apiService = ApiService();

  // Activity Management

  /// Create a new activity
  Future<Map<String, dynamic>?> createActivity({
    required String activityType,
    required String title,
    required String description,
    required Map<String, dynamic> location,
    required DateTime scheduledTime,
    required String duration,
    required int maxParticipants,
    String? skillLevel,
    List<String>? requirements,
    Map<String, dynamic>? safetyInfo,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'activityType': activityType,
        'title': title,
        'description': description,
        'location': location,
        'scheduledTime': scheduledTime.toIso8601String(),
        'duration': duration,
        'maxParticipants': maxParticipants,
        if (skillLevel != null) 'skillLevel': skillLevel,
        if (requirements != null) 'requirements': requirements,
        if (safetyInfo != null) 'safetyInfo': safetyInfo,
      };

      if (kDebugMode) {
        print('Create activity request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/activities',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Create activity response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error creating activity: $e');
      }
      return null;
    }
  }

  /// Get nearby activities
  Future<List<Map<String, dynamic>>> getNearbyActivities({
    double? latitude,
    double? longitude,
    double? radius,
    String? activityType,
    DateTime? dateFrom,
    DateTime? dateTo,
    int? limit,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      // Build query parameters
      String endpoint = '/api/roam/activities/nearby';
      List<String> queryParams = [];

      if (latitude != null && longitude != null) {
        queryParams.add('latitude=$latitude');
        queryParams.add('longitude=$longitude');
      }

      if (radius != null) {
        queryParams.add('radius=$radius');
      }

      if (activityType != null) {
        queryParams.add('activityType=$activityType');
      }

      if (dateFrom != null) {
        queryParams.add('dateFrom=${dateFrom.toIso8601String()}');
      }

      if (dateTo != null) {
        queryParams.add('dateTo=${dateTo.toIso8601String()}');
      }

      if (limit != null) {
        queryParams.add('limit=$limit');
      }

      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get nearby activities response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final activities = data['data'] ?? data['activities'] ?? [];
        return List<Map<String, dynamic>>.from(activities);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching nearby activities: $e');
      }
      return [];
    }
  }

  /// Get user's activities (created or joined)
  Future<List<Map<String, dynamic>>> getUserActivities({
    String? status, // 'created', 'joined', 'pending', 'completed'
    int? limit,
    int? offset,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      // Build query parameters
      String endpoint = '/api/roam/activities/user';
      List<String> queryParams = [];

      if (status != null) {
        queryParams.add('status=$status');
      }

      if (limit != null) {
        queryParams.add('limit=$limit');
      }

      if (offset != null) {
        queryParams.add('offset=$offset');
      }

      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get user activities response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final activities = data['data'] ?? data['activities'] ?? [];
        return List<Map<String, dynamic>>.from(activities);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching user activities: $e');
      }
      return [];
    }
  }

  /// Get activity details by ID
  Future<Map<String, dynamic>?> getActivityDetails(String activityId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/activities/$activityId',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get activity details response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching activity details: $e');
      }
      return null;
    }
  }

  /// Update activity
  Future<Map<String, dynamic>?> updateActivity(
    String activityId,
    Map<String, dynamic> updates,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      if (kDebugMode) {
        print('Update activity request: $updates');
      }

      final response = await _apiService.patch(
        '/api/roam/activities/$activityId',
        updates,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update activity response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating activity: $e');
      }
      return null;
    }
  }

  /// Cancel activity
  Future<bool> cancelActivity(String activityId, {String? reason}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': 'cancelled',
        if (reason != null) 'cancellationReason': reason,
      };

      final response = await _apiService.patch(
        '/api/roam/activities/$activityId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Cancel activity response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error cancelling activity: $e');
      }
      return false;
    }
  }

  // Participant Management

  /// Join an activity
  Future<bool> joinActivity(String activityId, {String? message}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {if (message != null) 'message': message};

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/join',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Join activity response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error joining activity: $e');
      }
      return false;
    }
  }

  /// Leave an activity
  Future<bool> leaveActivity(String activityId, {String? reason}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {if (reason != null) 'reason': reason};

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/leave',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Leave activity response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error leaving activity: $e');
      }
      return false;
    }
  }

  /// Respond to activity invitation
  Future<bool> respondToActivityInvite(
    String activityId,
    String response, { // 'accept', 'decline'
    String? message,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'response': response,
        if (message != null) 'message': message,
      };

      final apiResponse = await _apiService.post(
        '/api/roam/activities/$activityId/invite/respond',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Respond to invite response [${apiResponse.statusCode}]: ${apiResponse.body}',
        );
      }

      return apiResponse.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error responding to activity invite: $e');
      }
      return false;
    }
  }

  /// Invite user to activity
  Future<bool> inviteUserToActivity(
    String activityId,
    String userId, {
    String? message,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'userId': userId,
        if (message != null) 'message': message,
      };

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/invite',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Invite user response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error inviting user to activity: $e');
      }
      return false;
    }
  }

  /// Get activity participants
  Future<List<Map<String, dynamic>>> getActivityParticipants(
    String activityId,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      final response = await _apiService.get(
        '/api/roam/activities/$activityId/participants',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get participants response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final participants = data['data'] ?? data['participants'] ?? [];
        return List<Map<String, dynamic>>.from(participants);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching activity participants: $e');
      }
      return [];
    }
  }

  /// Manage participant (approve/reject join requests)
  Future<bool> manageParticipant(
    String activityId,
    String participantId,
    String action, { // 'approve', 'reject', 'remove'
    String? reason,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'action': action,
        if (reason != null) 'reason': reason,
      };

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/participants/$participantId/manage',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Manage participant response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error managing participant: $e');
      }
      return false;
    }
  }

  // Activity Types and Categories

  /// Get available activity types
  Future<List<Map<String, dynamic>>> getActivityTypes() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultActivityTypes();

      final response = await _apiService.get(
        '/api/roam/activity-types',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get activity types response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final types = data['data'] ?? data['activityTypes'] ?? [];
        return List<Map<String, dynamic>>.from(types);
      }
      return _getDefaultActivityTypes();
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching activity types: $e');
      }
      return _getDefaultActivityTypes();
    }
  }

  /// Get activity suggestions based on user preferences
  Future<List<Map<String, dynamic>>> getActivitySuggestions({
    List<String>? interests,
    String? location,
    DateTime? preferredTime,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      // Build query parameters
      String endpoint = '/api/roam/activities/suggestions';
      List<String> queryParams = [];

      if (interests != null && interests.isNotEmpty) {
        queryParams.add('interests=${interests.join(',')}');
      }

      if (location != null) {
        queryParams.add('location=$location');
      }

      if (preferredTime != null) {
        queryParams.add('preferredTime=${preferredTime.toIso8601String()}');
      }

      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get activity suggestions response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final suggestions = data['data'] ?? data['suggestions'] ?? [];
        return List<Map<String, dynamic>>.from(suggestions);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching activity suggestions: $e');
      }
      return [];
    }
  }

  // Helper Methods

  /// Get default activity types as fallback
  List<Map<String, dynamic>> _getDefaultActivityTypes() {
    return [
      {
        'id': 'outdoor',
        'name': 'Outdoor Activities',
        'icon': '🏞️',
        'subcategories': [
          'hiking',
          'cycling',
          'running',
          'photography',
          'picnic',
        ],
      },
      {
        'id': 'food',
        'name': 'Food & Dining',
        'icon': '🍽️',
        'subcategories': [
          'restaurant',
          'cafe',
          'cooking',
          'food_tour',
          'wine_tasting',
        ],
      },
      {
        'id': 'entertainment',
        'name': 'Entertainment',
        'icon': '🎭',
        'subcategories': [
          'movies',
          'theater',
          'concerts',
          'comedy',
          'festivals',
        ],
      },
      {
        'id': 'sports',
        'name': 'Sports & Fitness',
        'icon': '⚽',
        'subcategories': ['gym', 'yoga', 'swimming', 'tennis', 'badminton'],
      },
      {
        'id': 'culture',
        'name': 'Arts & Culture',
        'icon': '🎨',
        'subcategories': [
          'museums',
          'galleries',
          'workshops',
          'exhibitions',
          'classes',
        ],
      },
      {
        'id': 'social',
        'name': 'Social Events',
        'icon': '🎉',
        'subcategories': [
          'parties',
          'meetups',
          'networking',
          'games',
          'trivia',
        ],
      },
    ];
  }

  /// Validate activity data
  bool isValidActivityData({
    required String title,
    required String description,
    required DateTime scheduledTime,
    required int maxParticipants,
  }) {
    if (title.trim().isEmpty || title.length < 3 || title.length > 100) {
      return false;
    }

    if (description.trim().isEmpty ||
        description.length < 10 ||
        description.length > 500) {
      return false;
    }

    if (scheduledTime.isBefore(DateTime.now())) {
      return false;
    }

    if (maxParticipants < 2 || maxParticipants > 50) {
      return false;
    }

    return true;
  }

  /// Get duration options
  List<String> getDurationOptions() {
    return [
      '30 minutes',
      '1 hour',
      '1.5 hours',
      '2 hours',
      '3 hours',
      '4 hours',
      'Half day',
      'Full day',
      'Weekend',
    ];
  }

  /// Get skill level options
  List<String> getSkillLevelOptions() {
    return ['Beginner', 'Intermediate', 'Advanced', 'All levels'];
  }

  // Secure Location Sharing

  /// Share location safely with time-limited controls
  Future<Map<String, dynamic>?> shareLocationSafely({
    required String recipientId,
    String? activityId,
    required String permission, // 'approximate', 'precise', 'realtime'
    required Duration duration,
    String safetyLevel = 'medium',
    Map<String, dynamic>? settings,
    Map<String, dynamic>? safetyConfig,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'recipientId': recipientId,
        if (activityId != null) 'activityId': activityId,
        'permission': permission,
        'duration': duration.inSeconds,
        'safetyLevel': safetyLevel,
        'settings': settings ?? _getDefaultLocationShareSettings(),
        'safety': safetyConfig ?? _getDefaultLocationSafetyConfig(),
      };

      if (kDebugMode) {
        print('Share location safely request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/share',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Share location safely response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error sharing location safely: $e');
      }
      return null;
    }
  }

  /// Get location share status
  Future<Map<String, dynamic>?> getLocationShareStatus(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/location/share/$shareId/status',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get location share status response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location share status: $e');
      }
      return null;
    }
  }

  /// Get all active location shares for the user
  Future<List<Map<String, dynamic>>> getActiveLocationShares({
    String? type, // 'shared', 'received', 'all'
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      String endpoint = '/api/roam/location/shares';
      if (type != null) {
        endpoint += '?type=$type';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get active location shares response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final shares = data['data'] ?? data['shares'] ?? [];
        return List<Map<String, dynamic>>.from(shares);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error getting active location shares: $e');
      }
      return [];
    }
  }

  /// Update location share settings
  Future<bool> updateLocationShareSettings(
    String shareId,
    Map<String, dynamic> settings,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'settings': settings};

      if (kDebugMode) {
        print('Update location share settings request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/settings',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update location share settings response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating location share settings: $e');
      }
      return false;
    }
  }

  /// Extend location sharing duration
  Future<bool> extendLocationShare(
    String shareId,
    Duration additionalDuration,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'additionalDuration': additionalDuration.inSeconds};

      if (kDebugMode) {
        print('Extend location share request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/extend',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Extend location share response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error extending location share: $e');
      }
      return false;
    }
  }

  /// Revoke location sharing
  Future<bool> revokeLocationShare(String shareId, {String? reason}) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': 'revoked',
        if (reason != null) 'revokeReason': reason,
      };

      if (kDebugMode) {
        print('Revoke location share request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Revoke location share response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error revoking location share: $e');
      }
      return false;
    }
  }

  /// Pause location sharing temporarily
  Future<bool> pauseLocationShare(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'status': 'paused'};

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Pause location share response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error pausing location share: $e');
      }
      return false;
    }
  }

  /// Resume paused location sharing
  Future<bool> resumeLocationShare(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {'status': 'active'};

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Resume location share response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error resuming location share: $e');
      }
      return false;
    }
  }

  /// Get shared location data for a specific share
  Future<Map<String, dynamic>?> getSharedLocationData(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/location/share/$shareId/location',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get shared location data response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting shared location data: $e');
      }
      return null;
    }
  }

  /// Update current location for active shares
  Future<bool> updateSharedLocation({
    required double latitude,
    required double longitude,
    double? accuracy,
    double? altitude,
    double? speed,
    double? heading,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'latitude': latitude,
        'longitude': longitude,
        if (accuracy != null) 'accuracy': accuracy,
        if (altitude != null) 'altitude': altitude,
        if (speed != null) 'speed': speed,
        if (heading != null) 'heading': heading,
        'timestamp': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Update shared location request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/update',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update shared location response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating shared location: $e');
      }
      return false;
    }
  }

  // Activity Safety Features

  /// Verify activity safety and get safety verification result
  Future<Map<String, dynamic>?> verifyActivitySafety(String activityId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/safety/verify',
        {},
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Verify activity safety response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error verifying activity safety: $e');
      }
      return null;
    }
  }

  /// Get safety tips for a specific activity type
  Future<List<Map<String, dynamic>>> getActivitySafetyTips(
    String activityType,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultSafetyTips(activityType);

      final response = await _apiService.get(
        '/api/roam/safety/tips?activityType=$activityType',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get safety tips response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final tips = data['data'] ?? data['tips'] ?? [];
        return List<Map<String, dynamic>>.from(tips);
      }
      return _getDefaultSafetyTips(activityType);
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching safety tips: $e');
      }
      return _getDefaultSafetyTips(activityType);
    }
  }

  /// Report safety concern for an activity
  Future<Map<String, dynamic>?> reportActivityConcern({
    required String activityId,
    required String
    concernType, // 'location', 'participant', 'activity', 'other'
    required String description,
    String severity = 'medium', // 'low', 'medium', 'high', 'critical'
    Map<String, dynamic>? evidence,
    bool isAnonymous = false,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'activityId': activityId,
        'type': concernType,
        'description': description,
        'severity': severity,
        'isAnonymous': isAnonymous,
        if (evidence != null) 'evidence': evidence,
        'reportedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Report activity concern request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/safety/report',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Report activity concern response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error reporting activity concern: $e');
      }
      return null;
    }
  }

  /// Get safety reports for an activity (for activity creators/moderators)
  Future<List<Map<String, dynamic>>> getActivitySafetyReports(
    String activityId,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      final response = await _apiService.get(
        '/api/roam/activities/$activityId/safety/reports',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get safety reports response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final reports = data['data'] ?? data['reports'] ?? [];
        return List<Map<String, dynamic>>.from(reports);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching safety reports: $e');
      }
      return [];
    }
  }

  /// Trigger emergency alert for an activity
  Future<Map<String, dynamic>?> triggerEmergencyAlert({
    required String activityId,
    required String
    emergencyType, // 'medical', 'security', 'weather', 'fire', 'other'
    required String description,
    String severity = 'high', // 'medium', 'high', 'critical'
    Map<String, double>? location,
    List<String>? affectedParticipants,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final requestBody = {
        'activityId': activityId,
        'emergencyType': emergencyType,
        'description': description,
        'severity': severity,
        if (location != null) 'location': location,
        if (affectedParticipants != null)
          'affectedParticipants': affectedParticipants,
        'triggeredAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Trigger emergency alert request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/activities/$activityId/emergency/alert',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Trigger emergency alert response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error triggering emergency alert: $e');
      }
      return null;
    }
  }

  /// Resolve emergency alert
  Future<bool> resolveEmergencyAlert({
    required String alertId,
    required String resolution,
    String status = 'resolved', // 'resolved', 'false_alarm'
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': status,
        'resolution': resolution,
        'resolvedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Resolve emergency alert request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/emergency/alerts/$alertId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Resolve emergency alert response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error resolving emergency alert: $e');
      }
      return false;
    }
  }

  /// Get active emergency alerts for user's activities
  Future<List<Map<String, dynamic>>> getActiveEmergencyAlerts() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return [];

      final response = await _apiService.get(
        '/api/roam/emergency/alerts/active',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get active emergency alerts response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final alerts = data['data'] ?? data['alerts'] ?? [];
        return List<Map<String, dynamic>>.from(alerts);
      }
      return [];
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching active emergency alerts: $e');
      }
      return [];
    }
  }

  /// Get safety protocol for an activity type
  Future<Map<String, dynamic>?> getSafetyProtocol(String activityType) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultSafetyProtocol(activityType);

      final response = await _apiService.get(
        '/api/roam/safety/protocols?activityType=$activityType',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get safety protocol response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return _getDefaultSafetyProtocol(activityType);
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching safety protocol: $e');
      }
      return _getDefaultSafetyProtocol(activityType);
    }
  }

  /// Update activity safety settings
  Future<bool> updateActivitySafetySettings({
    required String activityId,
    required Map<String, dynamic> safetySettings,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'safetySettings': safetySettings,
        'updatedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Update activity safety settings request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/activities/$activityId/safety/settings',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update activity safety settings response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating activity safety settings: $e');
      }
      return false;
    }
  }

  /// Get emergency contacts for location/activity
  Future<List<Map<String, dynamic>>> getEmergencyContacts({
    double? latitude,
    double? longitude,
    String? activityType,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultEmergencyContacts();

      // Build query parameters
      String endpoint = '/api/roam/safety/emergency-contacts';
      List<String> queryParams = [];

      if (latitude != null && longitude != null) {
        queryParams.add('latitude=$latitude');
        queryParams.add('longitude=$longitude');
      }

      if (activityType != null) {
        queryParams.add('activityType=$activityType');
      }

      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get emergency contacts response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final contacts = data['data'] ?? data['contacts'] ?? [];
        return List<Map<String, dynamic>>.from(contacts);
      }
      return _getDefaultEmergencyContacts();
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching emergency contacts: $e');
      }
      return _getDefaultEmergencyContacts();
    }
  }

  /// Check activity safety status
  Future<Map<String, dynamic>?> checkActivitySafetyStatus(
    String activityId,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/activities/$activityId/safety/status',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Check activity safety status response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error checking activity safety status: $e');
      }
      return null;
    }
  }

  // Safety Helper Methods

  /// Get default safety tips for activity type
  List<Map<String, dynamic>> _getDefaultSafetyTips(String activityType) {
    final generalTips = [
      {
        'id': 'general_1',
        'title': 'Meet in Public Places',
        'description':
            'Always meet in well-lit, public locations with good visibility and foot traffic.',
        'category': 'general',
        'priority': 5,
        'isRequired': true,
        'icon': '🏢',
      },
      {
        'id': 'general_2',
        'title': 'Share Your Plans',
        'description':
            'Let a trusted friend or family member know where you\'re going and when you expect to return.',
        'category': 'general',
        'priority': 5,
        'isRequired': true,
        'icon': '📱',
      },
      {
        'id': 'general_3',
        'title': 'Trust Your Instincts',
        'description':
            'If something feels wrong or unsafe, trust your gut and leave the situation.',
        'category': 'general',
        'priority': 4,
        'isRequired': true,
        'icon': '🧠',
      },
      {
        'id': 'general_4',
        'title': 'Keep Emergency Contacts Handy',
        'description':
            'Have emergency contact numbers easily accessible on your phone.',
        'category': 'emergency',
        'priority': 4,
        'isRequired': true,
        'icon': '🚨',
      },
    ];

    final activitySpecificTips = <String, List<Map<String, dynamic>>>{
      'outdoor': [
        {
          'id': 'outdoor_1',
          'title': 'Check Weather Conditions',
          'description':
              'Always check weather forecasts and be prepared for changing conditions.',
          'category': 'activity',
          'priority': 4,
          'isRequired': true,
          'icon': '🌤️',
        },
        {
          'id': 'outdoor_2',
          'title': 'Bring Safety Equipment',
          'description':
              'Carry appropriate safety gear like first aid kit, flashlight, and whistle.',
          'category': 'activity',
          'priority': 3,
          'isRequired': false,
          'icon': '🎒',
        },
      ],
      'food': [
        {
          'id': 'food_1',
          'title': 'Choose Reputable Establishments',
          'description':
              'Select restaurants or cafes with good reviews and proper hygiene standards.',
          'category': 'location',
          'priority': 3,
          'isRequired': false,
          'icon': '🍽️',
        },
      ],
      'sports': [
        {
          'id': 'sports_1',
          'title': 'Warm Up Properly',
          'description':
              'Always warm up before physical activities to prevent injuries.',
          'category': 'activity',
          'priority': 4,
          'isRequired': true,
          'icon': '🏃',
        },
        {
          'id': 'sports_2',
          'title': 'Use Proper Equipment',
          'description':
              'Ensure all sports equipment is in good condition and appropriate for the activity.',
          'category': 'activity',
          'priority': 4,
          'isRequired': true,
          'icon': '⚽',
        },
      ],
    };

    final tips = List<Map<String, dynamic>>.from(generalTips);
    if (activitySpecificTips.containsKey(activityType)) {
      tips.addAll(activitySpecificTips[activityType]!);
    }

    return tips;
  }

  /// Get default safety protocol for activity type
  Map<String, dynamic>? _getDefaultSafetyProtocol(String activityType) {
    final protocols = <String, Map<String, dynamic>>{
      'outdoor': {
        'id': 'outdoor_protocol',
        'name': 'Outdoor Activity Safety Protocol',
        'description': 'Standard safety protocol for outdoor activities',
        'steps': [
          {
            'id': 'step_1',
            'order': 1,
            'title': 'Pre-Activity Check',
            'description':
                'Check weather, inform contacts, and prepare safety equipment',
            'isRequired': true,
            'icon': '✅',
          },
          {
            'id': 'step_2',
            'order': 2,
            'title': 'Meet at Designated Location',
            'description':
                'Meet at the agreed public location before proceeding to activity site',
            'isRequired': true,
            'icon': '📍',
          },
          {
            'id': 'step_3',
            'order': 3,
            'title': 'Safety Briefing',
            'description':
                'Discuss safety rules and emergency procedures with all participants',
            'isRequired': true,
            'icon': '🗣️',
          },
        ],
        'emergencyContacts': _getDefaultEmergencyContacts(),
        'emergencyProcedures': {
          'injury':
              'Call emergency services immediately and provide first aid if trained',
          'weather':
              'Seek immediate shelter and wait for conditions to improve',
          'lost': 'Stay in place, use whistle or phone to signal for help',
        },
        'lastUpdated': DateTime.now().toIso8601String(),
        'isActive': true,
      },
      'general': {
        'id': 'general_protocol',
        'name': 'General Activity Safety Protocol',
        'description': 'Basic safety protocol for all activities',
        'steps': [
          {
            'id': 'step_1',
            'order': 1,
            'title': 'Verify Participant Identity',
            'description':
                'Confirm identity of all participants before starting activity',
            'isRequired': true,
            'icon': '🆔',
          },
          {
            'id': 'step_2',
            'order': 2,
            'title': 'Share Location',
            'description': 'Share your location with a trusted contact',
            'isRequired': true,
            'icon': '📍',
          },
          {
            'id': 'step_3',
            'order': 3,
            'title': 'Establish Check-in Times',
            'description':
                'Set regular check-in times with your emergency contact',
            'isRequired': true,
            'icon': '⏰',
          },
        ],
        'emergencyContacts': _getDefaultEmergencyContacts(),
        'emergencyProcedures': {
          'emergency': 'Call local emergency services immediately',
          'concern':
              'Remove yourself from the situation and contact authorities',
          'lost': 'Use phone GPS and contact emergency services if needed',
        },
        'lastUpdated': DateTime.now().toIso8601String(),
        'isActive': true,
      },
    };

    return protocols[activityType] ?? protocols['general'];
  }

  /// Get default emergency contacts
  List<Map<String, dynamic>> _getDefaultEmergencyContacts() {
    return [
      {
        'id': 'police',
        'type': 'police',
        'name': 'Police',
        'phoneNumber': '911',
        'description': 'Emergency police services',
        'isActive': true,
      },
      {
        'id': 'medical',
        'type': 'medical',
        'name': 'Emergency Medical Services',
        'phoneNumber': '911',
        'description': 'Emergency medical services',
        'isActive': true,
      },
      {
        'id': 'fire',
        'type': 'fire',
        'name': 'Fire Department',
        'phoneNumber': '911',
        'description': 'Fire and rescue services',
        'isActive': true,
      },
    ];
  }

  /// Trigger emergency alert for location sharing
  Future<bool> triggerLocationEmergencyAlert(
    String shareId, {
    String? message,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'type': 'emergency',
        'shareId': shareId,
        if (message != null) 'message': message,
        'timestamp': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Trigger location emergency alert request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/emergency',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Trigger location emergency alert response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error triggering location emergency alert: $e');
      }
      return false;
    }
  }

  /// Send check-in for location sharing safety
  Future<bool> sendLocationCheckIn(
    String shareId, {
    String? status,
    String? message,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'shareId': shareId,
        'status': status ?? 'safe',
        if (message != null) 'message': message,
        'timestamp': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Send location check-in request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/checkin',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Send location check-in response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error sending location check-in: $e');
      }
      return false;
    }
  }

  /// Get location sharing safety tips
  Future<List<Map<String, dynamic>>> getLocationSafetyTips({
    String? activityType,
    String? location,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultLocationSafetyTips();

      String endpoint = '/api/roam/location/safety-tips';
      List<String> queryParams = [];

      if (activityType != null) {
        queryParams.add('activityType=$activityType');
      }

      if (location != null) {
        queryParams.add('location=$location');
      }

      if (queryParams.isNotEmpty) {
        endpoint += '?${queryParams.join('&')}';
      }

      final response = await _apiService.get(
        endpoint,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get location safety tips response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final tips = data['data'] ?? data['tips'] ?? [];
        return List<Map<String, dynamic>>.from(tips);
      }
      return _getDefaultLocationSafetyTips();
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location safety tips: $e');
      }
      return _getDefaultLocationSafetyTips();
    }
  }

  /// Report location sharing concern
  Future<bool> reportLocationConcern({
    required String shareId,
    required String type, // 'safety', 'privacy', 'abuse', 'other'
    required String description,
    String? evidence,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'shareId': shareId,
        'type': type,
        'description': description,
        if (evidence != null) 'evidence': evidence,
        'reportedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Report location concern request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/report',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Report location concern response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      if (kDebugMode) {
        print('Error reporting location concern: $e');
      }
      return false;
    }
  }

  // Enhanced Secure Location Sharing Methods

  /// Create a secure location sharing request with comprehensive safety features
  Future<LocationShareResponse?> createSecureLocationShare(
    LocationShareRequest request,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) {
        return LocationShareResponse(
          success: false,
          message: 'Authentication required',
          error: {'code': 'AUTH_REQUIRED', 'message': 'User not authenticated'},
        );
      }

      // Validate request
      if (!_validateLocationShareRequest(request)) {
        return LocationShareResponse(
          success: false,
          message: 'Invalid location share request',
          error: {
            'code': 'INVALID_REQUEST',
            'message': 'Request validation failed',
          },
        );
      }

      final requestBody = request.toJson();

      if (kDebugMode) {
        print('Create secure location share request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/share/secure',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Create secure location share response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = json.decode(response.body);
        return LocationShareResponse.fromJson(data);
      }

      final errorData = json.decode(response.body);
      return LocationShareResponse(
        success: false,
        message: errorData['message'] ?? 'Failed to create location share',
        error: errorData,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error creating secure location share: $e');
      }
      return LocationShareResponse(
        success: false,
        message: 'Network error occurred',
        error: {'code': 'NETWORK_ERROR', 'message': e.toString()},
      );
    }
  }

  /// Get location share with enhanced security details
  Future<LocationShare?> getSecureLocationShare(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/location/share/$shareId/secure',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get secure location share response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return LocationShare.fromJson(data['data'] ?? data);
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting secure location share: $e');
      }
      return null;
    }
  }

  /// Update location share with time-limited controls
  Future<bool> updateLocationShareWithTimeControls(
    String shareId, {
    Duration? extendDuration,
    LocationShareSettings? newSettings,
    LocationShareSafety? newSafety,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = <String, dynamic>{};

      if (extendDuration != null) {
        requestBody['extendDuration'] = extendDuration.inSeconds;
      }

      if (newSettings != null) {
        requestBody['settings'] = newSettings.toJson();
      }

      if (newSafety != null) {
        requestBody['safety'] = newSafety.toJson();
      }

      if (requestBody.isEmpty) return false;

      if (kDebugMode) {
        print('Update location share with time controls request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/location/share/$shareId/controls',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update location share controls response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating location share controls: $e');
      }
      return false;
    }
  }

  /// Activate safety features for location sharing
  Future<bool> activateLocationSafetyFeatures(
    String shareId,
    List<String> safetyFeatures,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'safetyFeatures': safetyFeatures,
        'activatedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Activate safety features request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/safety/activate',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Activate safety features response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error activating safety features: $e');
      }
      return false;
    }
  }

  /// Trigger emergency protocol for location sharing
  Future<bool> triggerEmergencyProtocol(
    String shareId, {
    String? emergencyType,
    String? message,
    LocationData? lastKnownLocation,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'emergencyType': emergencyType ?? 'general',
        'message': message,
        'lastKnownLocation': lastKnownLocation?.toJson(),
        'triggeredAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Trigger emergency protocol request: $requestBody');
      }

      final response = await _apiService.post(
        '/api/roam/location/share/$shareId/emergency',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Trigger emergency protocol response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error triggering emergency protocol: $e');
      }
      return false;
    }
  }

  /// Get location sharing safety status
  Future<Map<String, dynamic>?> getLocationSafetyStatus(String shareId) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await _apiService.get(
        '/api/roam/location/share/$shareId/safety/status',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get location safety status response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location safety status: $e');
      }
      return null;
    }
  }

  /// Validate location share request
  bool _validateLocationShareRequest(LocationShareRequest request) {
    // Check recipient ID
    if (request.recipientId.isEmpty) return false;

    // Check duration limits (minimum 15 minutes, maximum 24 hours)
    if (request.duration.inMinutes < 15 || request.duration.inHours > 24) {
      return false;
    }

    // Validate permission level
    if (request.permission == LocationSharePermission.realtime &&
        request.safetyLevel == LocationShareSafetyLevel.low) {
      return false; // Real-time tracking requires at least medium safety level
    }

    return true;
  }

  /// Get recommended safety settings based on permission level
  LocationShareSafety getRecommendedSafetySettings(
    LocationSharePermission permission,
  ) {
    switch (permission) {
      case LocationSharePermission.realtime:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: true,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: 30, // 30 minutes for real-time
          safetyRules: [
            SafetyRule(
              id: 'realtime_timeout',
              name: 'Real-time Timeout',
              description: 'Auto-revoke if no location update for 30 minutes',
              type: 'time',
              conditions: {'timeout_minutes': 30},
              action: 'revoke',
              priority: 5,
            ),
          ],
        );
      case LocationSharePermission.precise:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: true,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: 60, // 1 hour for precise
        );
      case LocationSharePermission.approximate:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: false,
          enableEmergencyContacts: false,
          enablePanicButton: false,
          enableAutoAlert: false,
        );
    }
  }

  /// Get recommended settings based on duration
  LocationShareSettings getRecommendedSettings(Duration duration) {
    if (duration.inHours >= 4) {
      // Long duration sharing
      return LocationShareSettings(
        allowExtension: true,
        allowPause: true,
        showAccuracy: true,
        enableNotifications: true,
        updateInterval: 300, // 5 minutes
        autoRevoke: true,
        allowedActions: ['view', 'track', 'extend'],
      );
    } else if (duration.inHours >= 1) {
      // Medium duration sharing
      return LocationShareSettings(
        allowExtension: true,
        allowPause: true,
        showAccuracy: true,
        enableNotifications: true,
        updateInterval: 180, // 3 minutes
        autoRevoke: true,
        allowedActions: ['view', 'track'],
      );
    } else {
      // Short duration sharing
      return LocationShareSettings(
        allowExtension: false,
        allowPause: false,
        showAccuracy: false,
        enableNotifications: true,
        updateInterval: 60, // 1 minute
        autoRevoke: true,
        allowedActions: ['view'],
      );
    }
  }

  // Helper Methods for Location Sharing

  /// Get default location share settings
  Map<String, dynamic> _getDefaultLocationShareSettings() {
    return {
      'autoExpire': true,
      'notifyOnAccess': true,
      'allowScreenshots': false,
      'showExactLocation': false,
      'updateIntervalSeconds': 300, // 5 minutes
      'accuracyRadiusMeters': 100.0,
      'allowedTimeRanges': [],
      'requireConfirmation': true,
    };
  }

  /// Get default location safety configuration
  Map<String, dynamic> _getDefaultLocationSafetyConfig() {
    return {
      'emergencyContactNotification': false,
      'emergencyContactIds': [],
      'automaticRevocation': true,
      'safeTriggers': [
        {
          'id': 'time_limit',
          'type': 'time_limit',
          'condition': 'exceeds_duration',
          'action': 'revoke',
          'isActive': true,
        },
        {
          'id': 'inactivity',
          'type': 'inactivity',
          'condition': 'no_update_30_minutes',
          'action': 'notify',
          'isActive': true,
        },
      ],
      'panicButtonEnabled': true,
      'checkInFrequency': 'hourly',
    };
  }

  /// Get default location safety tips
  List<Map<String, dynamic>> _getDefaultLocationSafetyTips() {
    return [
      {
        'id': 'public_location',
        'title': 'Meet in Public Places',
        'description':
            'Always meet in well-lit, crowded public locations for your safety.',
        'category': 'location',
        'priority': 5,
        'isRequired': true,
        'icon': '🏢',
      },
      {
        'id': 'inform_someone',
        'title': 'Inform a Friend',
        'description':
            'Let a trusted friend or family member know about your plans and location.',
        'category': 'general',
        'priority': 5,
        'isRequired': true,
        'icon': '👥',
      },
      {
        'id': 'time_limit',
        'title': 'Set Time Limits',
        'description':
            'Share your location for a specific time period and revoke access when done.',
        'category': 'privacy',
        'priority': 4,
        'isRequired': false,
        'icon': '⏰',
      },
      {
        'id': 'emergency_contacts',
        'title': 'Emergency Contacts',
        'description':
            'Ensure your emergency contacts are updated and accessible.',
        'category': 'emergency',
        'priority': 4,
        'isRequired': false,
        'icon': '🚨',
      },
      {
        'id': 'check_in',
        'title': 'Regular Check-ins',
        'description':
            'Send regular check-ins to confirm your safety during the activity.',
        'category': 'safety',
        'priority': 3,
        'isRequired': false,
        'icon': '✅',
      },
      {
        'id': 'trust_instincts',
        'title': 'Trust Your Instincts',
        'description':
            'If something feels wrong, leave immediately and revoke location access.',
        'category': 'general',
        'priority': 5,
        'isRequired': true,
        'icon': '🧠',
      },
    ];
  }

  /// Validate location sharing parameters
  bool isValidLocationShareRequest({
    required String recipientId,
    required String permission,
    required Duration duration,
  }) {
    // Validate recipient ID
    if (recipientId.trim().isEmpty) {
      return false;
    }

    // Validate permission level
    final validPermissions = ['approximate', 'precise', 'realtime'];
    if (!validPermissions.contains(permission.toLowerCase())) {
      return false;
    }

    // Validate duration (minimum 15 minutes, maximum 24 hours)
    if (duration.inMinutes < 15 || duration.inHours > 24) {
      return false;
    }

    return true;
  }

  /// Get location sharing permission options
  List<Map<String, dynamic>> getLocationPermissionOptions() {
    return [
      {
        'value': 'approximate',
        'name': 'Approximate Location',
        'description': 'Share general area (within 1km radius)',
        'icon': '📍',
        'safetyLevel': 'high',
      },
      {
        'value': 'precise',
        'name': 'Precise Location',
        'description': 'Share exact coordinates',
        'icon': '🎯',
        'safetyLevel': 'medium',
      },
      {
        'value': 'realtime',
        'name': 'Real-time Tracking',
        'description': 'Share live location updates',
        'icon': '📡',
        'safetyLevel': 'low',
      },
    ];
  }

  /// Get location sharing duration options
  List<Map<String, dynamic>> getLocationDurationOptions() {
    return [
      {
        'value': Duration(minutes: 15),
        'name': '15 minutes',
        'description': 'Quick meetup',
      },
      {
        'value': Duration(minutes: 30),
        'name': '30 minutes',
        'description': 'Coffee date',
      },
      {
        'value': Duration(hours: 1),
        'name': '1 hour',
        'description': 'Short activity',
      },
      {
        'value': Duration(hours: 2),
        'name': '2 hours',
        'description': 'Lunch or movie',
      },
      {
        'value': Duration(hours: 4),
        'name': '4 hours',
        'description': 'Half day activity',
      },
      {
        'value': Duration(hours: 8),
        'name': '8 hours',
        'description': 'Full day activity',
      },
      {
        'value': Duration(hours: 24),
        'name': '24 hours',
        'description': 'Extended activity',
      },
    ];
  }

  // Additional Helper Methods for Location Sharing

  /// Update safety report status (for moderators)
  Future<bool> updateSafetyReportStatus({
    required String reportId,
    required String status, // 'investigating', 'resolved', 'dismissed'
    String? resolution,
    Map<String, dynamic>? additionalInfo,
  }) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return false;

      final requestBody = {
        'status': status,
        if (resolution != null) 'resolution': resolution,
        if (additionalInfo != null) 'additionalInfo': additionalInfo,
        'updatedAt': DateTime.now().toIso8601String(),
      };

      if (kDebugMode) {
        print('Update safety report status request: $requestBody');
      }

      final response = await _apiService.patch(
        '/api/roam/safety/reports/$reportId',
        requestBody,
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Update safety report status response [${response.statusCode}]: ${response.body}',
        );
      }

      return response.statusCode == 200;
    } catch (e) {
      if (kDebugMode) {
        print('Error updating safety report status: $e');
      }
      return false;
    }
  }

  /// Get emergency protocols for activity type
  Future<Map<String, dynamic>?> getEmergencyProtocol(
    String activityType,
  ) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return _getDefaultEmergencyProtocol(activityType);

      final response = await _apiService.get(
        '/api/roam/safety/emergency-protocol?activityType=$activityType',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      if (kDebugMode) {
        print(
          'Get emergency protocol response [${response.statusCode}]: ${response.body}',
        );
      }

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['data'] ?? data;
      }
      return _getDefaultEmergencyProtocol(activityType);
    } catch (e) {
      if (kDebugMode) {
        print('Error fetching emergency protocol: $e');
      }
      return _getDefaultEmergencyProtocol(activityType);
    }
  }

  /// Get default emergency protocol for activity type
  Map<String, dynamic> _getDefaultEmergencyProtocol(String activityType) {
    return {
      'id': 'default_protocol_$activityType',
      'name': 'Emergency Protocol for ${activityType.toUpperCase()}',
      'description':
          'Standard emergency procedures for $activityType activities',
      'steps': [
        {
          'id': 'step_1',
          'order': 1,
          'title': 'Assess the Situation',
          'description':
              'Quickly evaluate the emergency and ensure your immediate safety.',
          'isRequired': true,
          'icon': '👁️',
        },
        {
          'id': 'step_2',
          'order': 2,
          'title': 'Call Emergency Services',
          'description':
              'If there\'s immediate danger, call local emergency services (911, 112, etc.).',
          'isRequired': true,
          'icon': '📞',
        },
        {
          'id': 'step_3',
          'order': 3,
          'title': 'Notify Activity Participants',
          'description':
              'Alert other participants about the emergency if it\'s safe to do so.',
          'isRequired': true,
          'icon': '📢',
        },
        {
          'id': 'step_4',
          'order': 4,
          'title': 'Provide First Aid',
          'description':
              'If trained and safe to do so, provide basic first aid to anyone injured.',
          'isRequired': false,
          'icon': '🏥',
        },
        {
          'id': 'step_5',
          'order': 5,
          'title': 'Document the Incident',
          'description':
              'Take notes and photos (if appropriate) for insurance and safety reports.',
          'isRequired': false,
          'icon': '📝',
        },
      ],
      'emergencyContacts': _getDefaultEmergencyContacts(),
      'emergencyProcedures': {
        'medical':
            'Call emergency medical services immediately. Do not move injured persons unless they are in immediate danger.',
        'security':
            'Move to a safe location and contact local authorities. Do not confront threatening individuals.',
        'weather':
            'Seek immediate shelter. Monitor weather alerts and follow evacuation orders if issued.',
        'fire':
            'Evacuate immediately. Call fire department. Do not use elevators. Meet at designated assembly point.',
      },
      'lastUpdated': DateTime.now().toIso8601String(),
      'isActive': true,
    };
  }
}
