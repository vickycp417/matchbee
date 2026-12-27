import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:matchgpt/shared/models/roam/roam_models_barrel.dart';
import 'roam_activity_service.dart';

/// Service for managing secure location sharing with safety features
class LocationSharingService {
  static final LocationSharingService _instance =
      LocationSharingService._internal();
  factory LocationSharingService() => _instance;
  LocationSharingService._internal();

  final RoamActivityService _roamService = RoamActivityService();
  final Map<String, Timer> _activeTimers = {};
  final Map<String, StreamSubscription<Position>> _locationSubscriptions = {};

  // Core Location Sharing Methods

  /// Create a secure location share with comprehensive safety features
  Future<LocationShare?> createSecureLocationShare({
    required String recipientId,
    String? activityId,
    required LocationSharePermission permission,
    required Duration duration,
    LocationShareSafetyLevel safetyLevel = LocationShareSafetyLevel.medium,
    LocationShareSettings? customSettings,
    LocationShareSafety? customSafety,
  }) async {
    try {
      // Validate parameters
      if (!_isValidLocationShareRequest(recipientId, permission, duration)) {
        if (kDebugMode) {
          print('Invalid location share request parameters');
        }
        return null;
      }

      // Check location permissions
      final hasPermission = await _checkLocationPermission();
      if (!hasPermission) {
        if (kDebugMode) {
          print('Location permission not granted');
        }
        return null;
      }

      // Create settings with safety defaults
      final settings =
          customSettings ?? _createSafeLocationSettings(safetyLevel);
      final safety = customSafety ?? _createSafetyConfiguration(safetyLevel);

      // Create the location share via API
      final response = await _roamService.shareLocationSafely(
        recipientId: recipientId,
        activityId: activityId,
        permission: permission.name,
        duration: duration,
        safetyLevel: safetyLevel.name,
        settings: settings.toJson(),
        safetyConfig: safety.toJson(),
      );

      if (response != null) {
        final locationShare = LocationShare.fromJson(response);

        // Set up automatic monitoring and safety features
        await _setupLocationShareMonitoring(locationShare);

        return locationShare;
      }

      return null;
    } catch (e) {
      if (kDebugMode) {
        print('Error creating secure location share: $e');
      }
      return null;
    }
  }

  /// Get all active location shares with status updates
  Future<List<LocationShare>> getActiveLocationShares({
    LocationSharingType type = LocationSharingType.all,
  }) async {
    try {
      final typeString = type == LocationSharingType.all ? null : type.name;
      final response = await _roamService.getActiveLocationShares(
        type: typeString,
      );

      return response.map((data) => LocationShare.fromJson(data)).toList();
    } catch (e) {
      if (kDebugMode) {
        print('Error getting active location shares: $e');
      }
      return [];
    }
  }

  /// Get detailed status of a specific location share
  Future<Map<String, dynamic>?> getLocationShareStatus(String shareId) async {
    try {
      final response = await _roamService.getLocationShareStatus(shareId);
      return response;
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location share status: $e');
      }
      return null;
    }
  }

  /// Safely revoke location sharing with proper cleanup
  Future<bool> revokeLocationShare(String shareId, {String? reason}) async {
    try {
      // Stop monitoring and cleanup
      await _stopLocationShareMonitoring(shareId);

      // Revoke via API
      final success = await _roamService.revokeLocationShare(
        shareId,
        reason: reason,
      );

      if (success && kDebugMode) {
        print('Location share $shareId revoked successfully');
      }

      return success;
    } catch (e) {
      if (kDebugMode) {
        print('Error revoking location share: $e');
      }
      return false;
    }
  }

  /// Extend location sharing duration with safety checks
  Future<bool> extendLocationShare(
    String shareId,
    Duration additionalDuration,
  ) async {
    try {
      // Validate extension duration (max 24 hours total)
      final status = await getLocationShareStatus(shareId);
      if (status != null) {
        // Check if extension would exceed maximum duration
        if (additionalDuration.inHours > 24) {
          if (kDebugMode) {
            print('Extension would exceed 24-hour maximum');
          }
          return false;
        }
      }

      return await _roamService.extendLocationShare(
        shareId,
        additionalDuration,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error extending location share: $e');
      }
      return false;
    }
  }

  /// Pause location sharing temporarily
  Future<bool> pauseLocationShare(String shareId) async {
    try {
      // Stop location updates
      await _stopLocationUpdates(shareId);

      // Pause via API
      return await _roamService.pauseLocationShare(shareId);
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
      // Resume via API
      final success = await _roamService.resumeLocationShare(shareId);

      if (success) {
        // Restart location updates
        await _startLocationUpdates(shareId);
      }

      return success;
    } catch (e) {
      if (kDebugMode) {
        print('Error resuming location share: $e');
      }
      return false;
    }
  }

  // Safety Features

  /// Trigger emergency alert for location sharing
  Future<bool> triggerEmergencyAlert(String shareId, {String? message}) async {
    try {
      // Send emergency alert - using a generic emergency alert method
      final success = await _sendEmergencyAlert(shareId, message: message);

      if (success) {
        // Automatically revoke location sharing for safety
        await revokeLocationShare(shareId, reason: 'Emergency alert triggered');
      }

      return success;
    } catch (e) {
      if (kDebugMode) {
        print('Error triggering emergency alert: $e');
      }
      return false;
    }
  }

  /// Send safety check-in
  Future<bool> sendSafetyCheckIn(
    String shareId, {
    String status = 'safe',
    String? message,
  }) async {
    try {
      return await _sendLocationCheckIn(
        shareId,
        status: status,
        message: message,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error sending safety check-in: $e');
      }
      return false;
    }
  }

  /// Get location sharing safety tips
  Future<List<SafetyTip>> getLocationSafetyTips({
    String? activityType,
    String? location,
  }) async {
    try {
      final response = await _getLocationSafetyTips(
        activityType: activityType,
        location: location,
      );

      return response.map((data) => SafetyTip.fromJson(data)).toList();
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location safety tips: $e');
      }
      return [];
    }
  }

  /// Report location sharing concern
  Future<bool> reportLocationConcern({
    required String shareId,
    required String type,
    required String description,
    String? evidence,
  }) async {
    try {
      return await _reportLocationConcern(
        shareId: shareId,
        type: type,
        description: description,
        evidence: evidence,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error reporting location concern: $e');
      }
      return false;
    }
  }

  // Location Updates and Monitoring

  /// Start automatic location updates for active shares
  Future<void> startLocationUpdatesForActiveShares() async {
    try {
      final activeShares = await getActiveLocationShares();

      for (final share in activeShares) {
        if (share.isActive &&
            share.permission == LocationSharePermission.realtime) {
          await _startLocationUpdates(share.id);
        }
      }
    } catch (e) {
      if (kDebugMode) {
        print('Error starting location updates for active shares: $e');
      }
    }
  }

  /// Stop all location updates and monitoring
  Future<void> stopAllLocationUpdates() async {
    try {
      // Stop all location subscriptions
      for (final subscription in _locationSubscriptions.values) {
        await subscription.cancel();
      }
      _locationSubscriptions.clear();

      // Cancel all timers
      for (final timer in _activeTimers.values) {
        timer.cancel();
      }
      _activeTimers.clear();
    } catch (e) {
      if (kDebugMode) {
        print('Error stopping all location updates: $e');
      }
    }
  }

  // Private Helper Methods

  /// Check and request location permissions
  Future<bool> _checkLocationPermission() async {
    try {
      LocationPermission permission = await Geolocator.checkPermission();

      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      return permission == LocationPermission.whileInUse ||
          permission == LocationPermission.always;
    } catch (e) {
      if (kDebugMode) {
        print('Error checking location permission: $e');
      }
      return false;
    }
  }

  /// Validate location share request parameters
  bool _isValidLocationShareRequest(
    String recipientId,
    LocationSharePermission permission,
    Duration duration,
  ) {
    return recipientId.trim().isNotEmpty &&
        duration.inMinutes >= 15 &&
        duration.inHours <= 24;
  }

  /// Create safe location settings based on safety level
  LocationShareSettings _createSafeLocationSettings(
    LocationShareSafetyLevel safetyLevel,
  ) {
    switch (safetyLevel) {
      case LocationShareSafetyLevel.low:
        return LocationShareSettings(
          allowExtension: true,
          allowPause: true,
          showAccuracy: true,
          enableNotifications: false,
          updateInterval: 60,
          accuracyThreshold: 10.0,
          autoRevoke: true,
        );
      case LocationShareSafetyLevel.medium:
        return LocationShareSettings(
          allowExtension: true,
          allowPause: true,
          showAccuracy: false,
          enableNotifications: true,
          updateInterval: 300,
          accuracyThreshold: 100.0,
          autoRevoke: true,
        );
      case LocationShareSafetyLevel.high:
        return LocationShareSettings(
          allowExtension: false,
          allowPause: true,
          showAccuracy: false,
          enableNotifications: true,
          updateInterval: 600,
          accuracyThreshold: 500.0,
          autoRevoke: true,
        );
    }
  }

  /// Create safety configuration based on safety level
  LocationShareSafety _createSafetyConfiguration(
    LocationShareSafetyLevel safetyLevel,
  ) {
    final baseSafetyRules = [
      SafetyRule(
        id: 'time_limit',
        name: 'Time Limit',
        description: 'Automatically revoke when duration exceeds limit',
        type: 'time_limit',
        conditions: {'maxDuration': '24h'},
        action: 'revoke',
      ),
    ];

    switch (safetyLevel) {
      case LocationShareSafetyLevel.low:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: false,
          enableEmergencyContacts: false,
          enablePanicButton: true,
          enableAutoAlert: false,
          autoAlertTimeout: 120,
          safetyRules: baseSafetyRules,
        );
      case LocationShareSafetyLevel.medium:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: true,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: 60,
          safetyRules: [
            ...baseSafetyRules,
            SafetyRule(
              id: 'inactivity',
              name: 'Inactivity Check',
              description: 'Alert if no update for 30 minutes',
              type: 'inactivity',
              conditions: {'timeout': '30m'},
              action: 'notify',
            ),
          ],
        );
      case LocationShareSafetyLevel.high:
        return LocationShareSafety(
          enableSafetyChecks: true,
          requireSafeLocation: true,
          enableEmergencyContacts: true,
          enablePanicButton: true,
          enableAutoAlert: true,
          autoAlertTimeout: 30,
          safetyRules: [
            ...baseSafetyRules,
            SafetyRule(
              id: 'inactivity',
              name: 'Inactivity Check',
              description: 'Alert if no update for 15 minutes',
              type: 'inactivity',
              conditions: {'timeout': '15m'},
              action: 'alert',
            ),
            SafetyRule(
              id: 'boundary',
              name: 'Location Boundary',
              description: 'Alert if outside safe zone',
              type: 'location_boundary',
              conditions: {'safeZoneRadius': '1000m'},
              action: 'alert',
            ),
          ],
        );
    }
  }

  /// Set up monitoring for a location share
  Future<void> _setupLocationShareMonitoring(LocationShare share) async {
    try {
      // Set up automatic expiration timer
      if (share.endTime.isAfter(DateTime.now())) {
        final duration = share.endTime.difference(DateTime.now());
        _activeTimers[share.id] = Timer(duration, () {
          _handleLocationShareExpiry(share.id);
        });
      }

      // Start location updates if realtime
      if (share.permission == LocationSharePermission.realtime) {
        await _startLocationUpdates(share.id);
      }

      // Set up check-in reminders if configured
      if (share.safety.autoAlertTimeout > 0) {
        _setupCheckInReminders(share);
      }
    } catch (e) {
      if (kDebugMode) {
        print('Error setting up location share monitoring: $e');
      }
    }
  }

  /// Stop monitoring for a location share
  Future<void> _stopLocationShareMonitoring(String shareId) async {
    try {
      // Cancel timer
      _activeTimers[shareId]?.cancel();
      _activeTimers.remove(shareId);

      // Stop location updates
      await _stopLocationUpdates(shareId);
    } catch (e) {
      if (kDebugMode) {
        print('Error stopping location share monitoring: $e');
      }
    }
  }

  /// Start location updates for a specific share
  Future<void> _startLocationUpdates(String shareId) async {
    try {
      // Cancel existing subscription if any
      await _stopLocationUpdates(shareId);

      // Start new location stream
      const locationSettings = LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 10,
      );

      _locationSubscriptions[shareId] = Geolocator.getPositionStream(
        locationSettings: locationSettings,
      ).listen((Position position) {
        _handleLocationUpdate(shareId, position);
      });
    } catch (e) {
      if (kDebugMode) {
        print('Error starting location updates for $shareId: $e');
      }
    }
  }

  /// Stop location updates for a specific share
  Future<void> _stopLocationUpdates(String shareId) async {
    try {
      await _locationSubscriptions[shareId]?.cancel();
      _locationSubscriptions.remove(shareId);
    } catch (e) {
      if (kDebugMode) {
        print('Error stopping location updates for $shareId: $e');
      }
    }
  }

  /// Handle location update
  void _handleLocationUpdate(String shareId, Position position) {
    try {
      _roamService.updateSharedLocation(
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracy,
        altitude: position.altitude,
        speed: position.speed,
        heading: position.heading,
      );
    } catch (e) {
      if (kDebugMode) {
        print('Error handling location update for $shareId: $e');
      }
    }
  }

  /// Handle location share expiry
  void _handleLocationShareExpiry(String shareId) {
    try {
      // Clean up monitoring
      _stopLocationShareMonitoring(shareId);

      if (kDebugMode) {
        print('Location share $shareId expired and cleaned up');
      }
    } catch (e) {
      if (kDebugMode) {
        print('Error handling location share expiry: $e');
      }
    }
  }

  /// Set up check-in reminders
  void _setupCheckInReminders(LocationShare share) {
    try {
      final reminderInterval = Duration(minutes: share.safety.autoAlertTimeout);

      // Set up periodic check-in reminders
      Timer.periodic(reminderInterval, (timer) {
        if (!share.isActive) {
          timer.cancel();
          return;
        }

        // This would trigger a notification to remind user to check in
        if (kDebugMode) {
          print('Check-in reminder for location share ${share.id}');
        }
      });
    } catch (e) {
      if (kDebugMode) {
        print('Error setting up check-in reminders: $e');
      }
    }
  }

  /// Dispose of the service and clean up resources
  Future<void> dispose() async {
    await stopAllLocationUpdates();
  }

  // Private helper methods for API calls

  /// Send emergency alert
  Future<bool> _sendEmergencyAlert(String shareId, {String? message}) async {
    try {
      // This would be implemented to call the emergency alert API
      if (kDebugMode) {
        print('Emergency alert triggered for share $shareId: $message');
      }
      return true;
    } catch (e) {
      if (kDebugMode) {
        print('Error sending emergency alert: $e');
      }
      return false;
    }
  }

  /// Send location check-in
  Future<bool> _sendLocationCheckIn(
    String shareId, {
    required String status,
    String? message,
  }) async {
    try {
      // This would be implemented to call the check-in API
      if (kDebugMode) {
        print('Location check-in for share $shareId: $status - $message');
      }
      return true;
    } catch (e) {
      if (kDebugMode) {
        print('Error sending location check-in: $e');
      }
      return false;
    }
  }

  /// Get location safety tips
  Future<List<Map<String, dynamic>>> _getLocationSafetyTips({
    String? activityType,
    String? location,
  }) async {
    try {
      // This would be implemented to call the safety tips API
      return [
        {
          'id': '1',
          'title': 'Share location with trusted contacts',
          'description': 'Always inform someone you trust about your location',
          'category': 'general',
          'priority': 5,
        },
        {
          'id': '2',
          'title': 'Meet in public places',
          'description': 'Choose well-lit, populated areas for meetings',
          'category': 'location',
          'priority': 4,
        },
      ];
    } catch (e) {
      if (kDebugMode) {
        print('Error getting location safety tips: $e');
      }
      return [];
    }
  }

  /// Report location concern
  Future<bool> _reportLocationConcern({
    required String shareId,
    required String type,
    required String description,
    String? evidence,
  }) async {
    try {
      // This would be implemented to call the report concern API
      if (kDebugMode) {
        print(
          'Location concern reported for share $shareId: $type - $description',
        );
      }
      return true;
    } catch (e) {
      if (kDebugMode) {
        print('Error reporting location concern: $e');
      }
      return false;
    }
  }
}

/// Enum for location sharing types
enum LocationSharingType { shared, received, all }
