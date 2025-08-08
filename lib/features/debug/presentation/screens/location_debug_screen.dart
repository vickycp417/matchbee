import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class LocationDebugScreen extends StatefulWidget {
  const LocationDebugScreen({super.key});

  @override
  State<LocationDebugScreen> createState() => _LocationDebugScreenState();
}

class _LocationDebugScreenState extends State<LocationDebugScreen> {
  final LocationService _locationService = LocationService();
  String _statusText = 'Ready to test location';
  bool _isLoading = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Location Debug'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Location Status',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(_statusText),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _isLoading ? null : _checkLocationStatus,
              child: _isLoading
                  ? const CircularProgressIndicator()
                  : const Text('Check Location Status'),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: _isLoading ? null : _testLocationUpdate,
              child: const Text('Test Location Update'),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: _isLoading ? null : _forceLocationUpdate,
              child: const Text('Force Location Update'),
            ),
            const SizedBox(height: 8),
            ElevatedButton(
              onPressed: _isLoading ? null : _getStoredLocation,
              child: const Text('Get Stored Location'),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: _openLocationSettings,
                    child: const Text('Location Settings'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _openAppSettings,
                    child: const Text('App Settings'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _checkLocationStatus() async {
    setState(() {
      _isLoading = true;
      _statusText = 'Checking location status...';
    });

    try {
      final status = await _locationService.checkLocationStatus();
      String statusMessage;

      switch (status) {
        case LocationStatus.available:
          statusMessage = '✅ Location is available';
          break;
        case LocationStatus.serviceDisabled:
          statusMessage = '❌ Location services are disabled';
          break;
        case LocationStatus.permissionDenied:
          statusMessage = '⚠️ Location permission denied';
          break;
        case LocationStatus.permissionDeniedForever:
          statusMessage = '🚫 Location permission permanently denied';
          break;
        case LocationStatus.error:
          statusMessage = '❌ Error checking location status';
          break;
      }

      setState(() {
        _statusText = statusMessage;
      });
    } catch (e) {
      setState(() {
        _statusText = 'Error: $e';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _testLocationUpdate() async {
    setState(() {
      _isLoading = true;
      _statusText = 'Testing location update...';
    });

    try {
      final success = await _locationService.updateUserLocation();
      setState(() {
        _statusText = success
            ? '✅ Location update successful'
            : '❌ Location update failed';
      });
    } catch (e) {
      setState(() {
        _statusText = 'Error: $e';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _forceLocationUpdate() async {
    setState(() {
      _isLoading = true;
      _statusText = 'Forcing location update...';
    });

    try {
      final success = await _locationService.forceUpdateLocation();
      setState(() {
        _statusText = success
            ? '✅ Force location update successful'
            : '❌ Force location update failed';
      });
    } catch (e) {
      setState(() {
        _statusText = 'Error: $e';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _getStoredLocation() async {
    setState(() {
      _isLoading = true;
      _statusText = 'Getting stored location...';
    });

    try {
      final location = await _locationService.getStoredLocation();
      setState(() {
        _statusText = location != null
            ? '📍 Stored location: ${location['latitude']?.toStringAsFixed(6)}, ${location['longitude']?.toStringAsFixed(6)}'
            : '❌ No stored location found';
      });
    } catch (e) {
      setState(() {
        _statusText = 'Error: $e';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _openLocationSettings() async {
    final opened = await _locationService.openLocationSettings();
    if (!opened) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open location settings')),
      );
    }
  }

  Future<void> _openAppSettings() async {
    final opened = await _locationService.openAppSettings();
    if (!opened) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open app settings')),
      );
    }
  }
}
