import 'dart:async';
import 'dart:developer' as developer;
import 'package:shared_preferences/shared_preferences.dart';

class PreferencesService {
  static final PreferencesService _instance = PreferencesService._internal();
  factory PreferencesService() => _instance;
  PreferencesService._internal();

  SharedPreferences? _prefs;
  final Completer<SharedPreferences> _prefsCompleter = Completer<SharedPreferences>();

  /// Initialize preferences asynchronously
  Future<void> initialize() async {
    if (_prefs != null) return;
    
    try {
      _prefs = await SharedPreferences.getInstance();
      if (!_prefsCompleter.isCompleted) {
        _prefsCompleter.complete(_prefs!);
      }
    } catch (e) {
      developer.log('Error initializing preferences: $e', name: 'PreferencesService');
      if (!_prefsCompleter.isCompleted) {
        _prefsCompleter.completeError(e);
      }
    }
  }

  /// Get preferences instance (cached)
  Future<SharedPreferences> get prefs async {
    if (_prefs != null) return _prefs!;
    return await _prefsCompleter.future;
  }

  /// Get string value with fallback
  Future<String?> getString(String key, {String? defaultValue}) async {
    try {
      final preferences = await prefs;
      return preferences.getString(key) ?? defaultValue;
    } catch (e) {
      developer.log('Error getting string $key: $e', name: 'PreferencesService');
      return defaultValue;
    }
  }

  /// Set string value
  Future<bool> setString(String key, String value) async {
    try {
      final preferences = await prefs;
      return await preferences.setString(key, value);
    } catch (e) {
      developer.log('Error setting string $key: $e', name: 'PreferencesService');
      return false;
    }
  }

  /// Get bool value with fallback
  Future<bool> getBool(String key, {bool defaultValue = false}) async {
    try {
      final preferences = await prefs;
      return preferences.getBool(key) ?? defaultValue;
    } catch (e) {
      developer.log('Error getting bool $key: $e', name: 'PreferencesService');
      return defaultValue;
    }
  }

  /// Set bool value
  Future<bool> setBool(String key, bool value) async {
    try {
      final preferences = await prefs;
      return await preferences.setBool(key, value);
    } catch (e) {
      developer.log('Error setting bool $key: $e', name: 'PreferencesService');
      return false;
    }
  }

  /// Get int value with fallback
  Future<int?> getInt(String key, {int? defaultValue}) async {
    try {
      final preferences = await prefs;
      return preferences.getInt(key) ?? defaultValue;
    } catch (e) {
      developer.log('Error getting int $key: $e', name: 'PreferencesService');
      return defaultValue;
    }
  }

  /// Set int value
  Future<bool> setInt(String key, int value) async {
    try {
      final preferences = await prefs;
      return await preferences.setInt(key, value);
    } catch (e) {
      developer.log('Error setting int $key: $e', name: 'PreferencesService');
      return false;
    }
  }

  /// Get double value with fallback
  Future<double?> getDouble(String key, {double? defaultValue}) async {
    try {
      final preferences = await prefs;
      return preferences.getDouble(key) ?? defaultValue;
    } catch (e) {
      developer.log('Error getting double $key: $e', name: 'PreferencesService');
      return defaultValue;
    }
  }

  /// Set double value
  Future<bool> setDouble(String key, double value) async {
    try {
      final preferences = await prefs;
      return await preferences.setDouble(key, value);
    } catch (e) {
      developer.log('Error setting double $key: $e', name: 'PreferencesService');
      return false;
    }
  }

  /// Remove key
  Future<bool> remove(String key) async {
    try {
      final preferences = await prefs;
      return await preferences.remove(key);
    } catch (e) {
      developer.log('Error removing $key: $e', name: 'PreferencesService');
      return false;
    }
  }

  /// Clear all preferences
  Future<bool> clear() async {
    try {
      final preferences = await prefs;
      return await preferences.clear();
    } catch (e) {
      developer.log('Error clearing preferences: $e', name: 'PreferencesService');
      return false;
    }
  }
}
