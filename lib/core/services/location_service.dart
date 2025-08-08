import 'package:matchgpt/core/core.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';

class LocationService {
  static final LocationService _instance = LocationService._internal();
  factory LocationService() => _instance;
  LocationService._internal();

  static const String _lastLocationUpdateKey = 'last_location_update';
  static const Duration _locationUpdateInterval = Duration(minutes: 30); // Update every 30 minutes

  /// Updates user location on the backend
  Future<bool> updateUserLocation() async {
    try {
      // Check if we should update location (avoid too frequent updates)
      if (!await _shouldUpdateLocation()) {
        print('Location update skipped - too recent');
        return true;
      }

      // Get current position
      final position = await _getCurrentPosition();
      if (position == null) {
        print('Failed to get current position');
        return false;
      }

      // Get auth token
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('token') ?? prefs.getString('auth_token');
      
      if (token == null) {
        print('No auth token found for location update');
        return false;
      }

      // Update location on backend
      final response = await ApiService().put(
        '/api/users/location',
        {
          'latitude': position.latitude,
          'longitude': position.longitude,
        },
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        // Store last update time
        await prefs.setInt(_lastLocationUpdateKey, DateTime.now().millisecondsSinceEpoch);
        
        // Store location locally for quick access
        await prefs.setDouble('user_latitude', position.latitude);
        await prefs.setDouble('user_longitude', position.longitude);
        
        print('Location updated successfully: ${position.latitude}, ${position.longitude}');
        return true;
      } else if (response.statusCode == 401 || response.statusCode == 400) {
        print('Token invalid for location update: ${response.statusCode} - ${response.body}');
        // Token refresh will be handled automatically by ApiService
        return false;
      } else {
        print('Failed to update location on backend: ${response.statusCode}');
        return false;
      }
    } catch (e) {
      print('Error updating location: $e');
      return false;
    }
  }

  /// Gets current position with proper error handling and fallback options
  Future<Position?> _getCurrentPosition() async {
    try {
      // Check if location services are enabled
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        print('Location services are disabled');
        return null;
      }

      // Check permissions
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) {
          print('Location permissions are denied');
          return null;
        }
      }

      if (permission == LocationPermission.deniedForever) {
        print('Location permissions are permanently denied');
        return null;
      }

      // Try to get last known position first (fastest)
      try {
        final lastPosition = await Geolocator.getLastKnownPosition();
        if (lastPosition != null) {
          print('Using last known position');
          return lastPosition;
        }
      } catch (e) {
        print('Failed to get last known position: $e');
      }

      // Try to get medium accuracy position with short timeout
      try {
        return await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.medium,
          timeLimit: const Duration(seconds: 5),
        );
      } catch (e) {
        print('Medium accuracy location failed: $e');
        
        // Final fallback to low accuracy with very short timeout
        try {
          return await Geolocator.getCurrentPosition(
            desiredAccuracy: LocationAccuracy.low,
            timeLimit: const Duration(seconds: 3),
          );
        } catch (e) {
          print('Low accuracy location failed: $e');
        }
      }
      
      return null;
    } catch (e) {
      print('Error getting current position: $e');
      return null;
    }
  }

  /// Checks if we should update location based on time interval
  Future<bool> _shouldUpdateLocation() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final lastUpdate = prefs.getInt(_lastLocationUpdateKey);
      
      if (lastUpdate == null) {
        return true; // First time, should update
      }

      final lastUpdateTime = DateTime.fromMillisecondsSinceEpoch(lastUpdate);
      final now = DateTime.now();
      
      return now.difference(lastUpdateTime) >= _locationUpdateInterval;
    } catch (e) {
      print('Error checking location update interval: $e');
      return true; // Default to updating on error
    }
  }

  /// Updates location silently in background (for app startup)
  Future<void> updateLocationSilently() async {
    // Use background service with timeout to prevent ANR
    BackgroundService().executeWithTimeout(() async {
      final success = await updateUserLocation();
      if (success) {
        print('Background location update completed');
      } else {
        print('Background location update failed');
      }
    }, timeout: const Duration(seconds: 10));
  }

  /// Gets stored location from SharedPreferences
  Future<Map<String, double>?> getStoredLocation() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final latitude = prefs.getDouble('user_latitude');
      final longitude = prefs.getDouble('user_longitude');
      
      if (latitude != null && longitude != null) {
        return {
          'latitude': latitude,
          'longitude': longitude,
        };
      }
      return null;
    } catch (e) {
      print('Error getting stored location: $e');
      return null;
    }
  }

  /// Forces location update (ignores time interval)
  Future<bool> forceUpdateLocation() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_lastLocationUpdateKey); // Remove last update time
      return await updateUserLocation();
    } catch (e) {
      print('Error forcing location update: $e');
      return false;
    }
  }

  /// Checks if location services are properly configured
  Future<LocationStatus> checkLocationStatus() async {
    try {
      // Check if location services are enabled
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return LocationStatus.serviceDisabled;
      }

      // Check permissions
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        return LocationStatus.permissionDenied;
      }

      if (permission == LocationPermission.deniedForever) {
        return LocationStatus.permissionDeniedForever;
      }

      return LocationStatus.available;
    } catch (e) {
      print('Error checking location status: $e');
      return LocationStatus.error;
    }
  }

  /// Opens location settings for the user
  Future<bool> openLocationSettings() async {
    try {
      return await Geolocator.openLocationSettings();
    } catch (e) {
      print('Error opening location settings: $e');
      return false;
    }
  }

  /// Opens app settings for location permissions
  Future<bool> openAppSettings() async {
    try {
      return await Geolocator.openAppSettings();
    } catch (e) {
      print('Error opening app settings: $e');
      return false;
    }
  }
}

enum LocationStatus {
  available,
  serviceDisabled,
  permissionDenied,
  permissionDeniedForever,
  error,
}
