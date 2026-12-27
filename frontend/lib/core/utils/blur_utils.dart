import 'package:flutter/material.dart';
import 'dart:ui';
import 'performance_preferences.dart';

class BlurUtils {
  /// Creates a GPU-friendly blur effect with fallback options
  static Future<Widget> createSafeBlur({
    required Widget child,
    double sigmaX = 8.0,
    double sigmaY = 8.0,
    Color? overlayColor,
    bool forceSimpleBlur = false,
  }) async {
    // Check if blur is disabled in preferences
    final isBlurDisabled = await PerformancePreferences.isBlurDisabled();

    // Use simple overlay if blur is disabled or forced
    if (forceSimpleBlur || isBlurDisabled) {
      return _createSimpleBlur(
        child: child,
        overlayColor: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
      );
    }

    // Try BackdropFilter with error handling
    try {
      return ClipRect(
        child: BackdropFilter(
          filter: ImageFilter.blur(
            sigmaX: sigmaX.clamp(0.0, 12.0), // Increased from 8.0 for more blur
            sigmaY: sigmaY.clamp(0.0, 12.0),
          ),
          child: Container(
            color: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.2),
            child: child,
          ),
        ),
      );
    } catch (e) {
      // Fallback to simple blur if BackdropFilter fails
      // Also save preference to avoid future GPU issues
      await PerformancePreferences.setBlurDisabled(true);
      return _createSimpleBlur(
        child: child,
        overlayColor: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
      );
    }
  }

  /// Synchronous version that assumes blur preferences are already known
  static Widget createSafeBlurSync({
    required Widget child,
    double sigmaX = 6.0,
    double sigmaY = 6.0,
    Color? overlayColor,
    bool forceSimpleBlur = false,
  }) {
    // Use simple overlay if forced
    if (forceSimpleBlur) {
      return _createSimpleBlur(
        child: child,
        overlayColor: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
      );
    }

    // Try BackdropFilter with very conservative settings
    try {
      return ClipRect(
        child: BackdropFilter(
          filter: ImageFilter.blur(
            sigmaX: sigmaX.clamp(0.0, 12.0), // Increased from 6.0 for more blur
            sigmaY: sigmaY.clamp(0.0, 12.0),
          ),
          child: Container(
            color: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
            child: child,
          ),
        ),
      );
    } catch (e) {
      // Fallback to simple blur if BackdropFilter fails
      return _createSimpleBlur(
        child: child,
        overlayColor: overlayColor ?? // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
      );
    }
  }

  /// Creates a simple blur effect using opacity and overlays
  static Widget _createSimpleBlur({
    required Widget child,
    required Color overlayColor,
  }) {
    return Container(
      decoration: BoxDecoration(color: overlayColor),
      child: Stack(
        children: [
          // Darkened background with enhanced privacy
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.4), // Increased opacity
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.4),
                  ],
                ),
              ),
            ),
          ),
          // Additional privacy layer
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment.center,
                  radius: 1.0,
                  colors: [
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.2),
                    
                    // ignore: deprecated_member_use
Colors.black.withOpacity(0.4),
                  ],
                ),
              ),
            ),
          ),
          child,
        ],
      ),
    );
  }

  /// Creates ninja mode blur with performance optimizations
  static Widget createNinjaBlur({
    required Widget child,
    bool isSimpleMode = false,
    bool isIntenseMode = false, // New option for more blur
  }) {
    double blurIntensity = 8.0; // Default increased blur

    if (isIntenseMode) {
      blurIntensity = 12.0; // Maximum safe blur for users who want more
    }

    return createSafeBlurSync(
      child: child,
      sigmaX: isSimpleMode ? 0.0 : blurIntensity,
      sigmaY: isSimpleMode ? 0.0 : blurIntensity,
      overlayColor: // ignore: deprecated_member_use
Colors.black.withOpacity(
        isIntenseMode ? 0.3 : 0.4,
      ), // Less overlay for intense mode
      forceSimpleBlur: isSimpleMode,
    );
  }

  /// Creates ninja mode blur based on user preferences
  static Future<Widget> createNinjaBlurWithPreference({
    required Widget child,
  }) async {
    final intensity = await PerformancePreferences.getBlurIntensity();
    final isBlurDisabled = await PerformancePreferences.isBlurDisabled();

    switch (intensity) {
      case 0: // Disabled
        return createNinjaBlur(child: child, isSimpleMode: true);
      case 1: // Normal
        return createNinjaBlur(child: child, isSimpleMode: isBlurDisabled);
      case 2: // Intense
        return createNinjaBlur(
          child: child,
          isIntenseMode: true,
          isSimpleMode: isBlurDisabled,
        );
      default:
        return createNinjaBlur(child: child, isSimpleMode: isBlurDisabled);
    }
  }
}
