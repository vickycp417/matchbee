import 'dart:async';
import 'dart:developer' as developer;
import 'package:flutter/foundation.dart';

class ANRDetector {
  static final ANRDetector _instance = ANRDetector._internal();
  factory ANRDetector() => _instance;
  ANRDetector._internal();

  Timer? _watchdogTimer;
  DateTime _lastHeartbeat = DateTime.now();
  bool _isEnabled = false;

  /// Start ANR detection
  void start() {
    if (_isEnabled || kReleaseMode) return;
    
    _isEnabled = true;
    _lastHeartbeat = DateTime.now();
    
    // Check for ANR every 2 seconds
    _watchdogTimer = Timer.periodic(const Duration(seconds: 2), (timer) {
      final now = DateTime.now();
      final timeSinceLastHeartbeat = now.difference(_lastHeartbeat);
      
      if (timeSinceLastHeartbeat.inSeconds > 5) {
        developer.log(
          'Potential ANR detected! UI thread blocked for ${timeSinceLastHeartbeat.inSeconds}s',
          name: 'ANRDetector',
        );
        
        // Reset heartbeat to avoid spam
        _lastHeartbeat = now;
      }
    });
    
    // Send heartbeat from UI thread
    _startHeartbeat();
  }

  /// Stop ANR detection
  void stop() {
    _isEnabled = false;
    _watchdogTimer?.cancel();
    _watchdogTimer = null;
  }

  /// Start heartbeat from UI thread
  void _startHeartbeat() {
    Timer.periodic(const Duration(milliseconds: 500), (timer) {
      if (!_isEnabled) {
        timer.cancel();
        return;
      }
      
      // This runs on UI thread, so if it stops updating, UI is blocked
      _lastHeartbeat = DateTime.now();
    });
  }

  /// Manually update heartbeat (call from UI operations)
  void heartbeat() {
    _lastHeartbeat = DateTime.now();
  }
}
