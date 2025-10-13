import 'package:shared_preferences/shared_preferences.dart';

class PerformancePreferences {
  static const String _keyDisableBlurEffects = 'disable_blur_effects';
  static const String _keyReducedAnimations = 'reduced_animations';
  static const String _keySimpleUI = 'simple_ui_mode';
  static const String _keyBlurIntensity = 'blur_intensity'; // New preference

  static SharedPreferences? _prefs;

  static Future<void> _ensureInitialized() async {
    _prefs ??= await SharedPreferences.getInstance();
  }

  /// Check if blur effects should be disabled for performance
  static Future<bool> isBlurDisabled() async {
    await _ensureInitialized();
    return _prefs!.getBool(_keyDisableBlurEffects) ?? false;
  }

  /// Enable/disable blur effects
  static Future<void> setBlurDisabled(bool disabled) async {
    await _ensureInitialized();
    await _prefs!.setBool(_keyDisableBlurEffects, disabled);
  }

  /// Check if reduced animations are enabled
  static Future<bool> isReducedAnimations() async {
    await _ensureInitialized();
    return _prefs!.getBool(_keyReducedAnimations) ?? false;
  }

  /// Enable/disable reduced animations
  static Future<void> setReducedAnimations(bool enabled) async {
    await _ensureInitialized();
    await _prefs!.setBool(_keyReducedAnimations, enabled);
  }

  /// Check if simple UI mode is enabled
  static Future<bool> isSimpleUIMode() async {
    await _ensureInitialized();
    return _prefs!.getBool(_keySimpleUI) ?? false;
  }

  /// Enable/disable simple UI mode
  static Future<void> setSimpleUIMode(bool enabled) async {
    await _ensureInitialized();
    await _prefs!.setBool(_keySimpleUI, enabled);
  }

  /// Auto-detect and configure performance settings based on device capabilities
  static Future<void> autoConfigurePerformance() async {
    try {
      // This could be enhanced with device capability detection
      // For now, we'll be conservative and disable blur on older devices
      
      await _ensureInitialized();
      
      // Check if we've already configured
      if (_prefs!.containsKey(_keyDisableBlurEffects)) {
        return; // Already configured
      }

      // Default to safe settings for better compatibility
      await setBlurDisabled(false); // Start with blur enabled
      await setReducedAnimations(false);
      await setSimpleUIMode(false);
      
    } catch (e) {
      // If there's an error, use safe defaults
      await setBlurDisabled(true); // Disable blur for safety
      await setReducedAnimations(true);
      await setSimpleUIMode(true);
    }
  }

  /// Enable safe mode for devices with GPU issues
  static Future<void> enableSafeMode() async {
    await setBlurDisabled(true);
    await setReducedAnimations(true);
    await setSimpleUIMode(true);
  }

  /// Get blur intensity preference (0=off, 1=normal, 2=intense)
  static Future<int> getBlurIntensity() async {
    await _ensureInitialized();
    return _prefs!.getInt(_keyBlurIntensity) ?? 1; // Default to normal
  }

  /// Set blur intensity preference (0=off, 1=normal, 2=intense)
  static Future<void> setBlurIntensity(int intensity) async {
    await _ensureInitialized();
    await _prefs!.setInt(_keyBlurIntensity, intensity.clamp(0, 2));
  }
}