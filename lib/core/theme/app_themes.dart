import 'package:flutter/material.dart';

enum AppThemeType { neonNights, warmHearts, chillVibes, boldFlame, credUpi, romanceGradient }

class AppTheme {
  final String name;
  final ThemeData lightTheme;
  final ThemeData darkTheme;

  const AppTheme({
    required this.name,
    required this.lightTheme,
    required this.darkTheme,
  });
}

class AppThemes {
  static final Map<AppThemeType, AppTheme> themes = {
    AppThemeType.neonNights: AppTheme(
      name: 'Neon Nights',
      lightTheme: _NeonNightsLightTheme,
      darkTheme: _NeonNightsDarkTheme,
    ),
    AppThemeType.warmHearts: AppTheme(
      name: 'Warm Hearts',
      lightTheme: _WarmHeartsLightTheme,
      darkTheme: _WarmHeartsDarkTheme,
    ),
    AppThemeType.chillVibes: AppTheme(
      name: 'Chill Vibes',
      lightTheme: _ChillVibesLightTheme,
      darkTheme: _ChillVibesDarkTheme,
    ),
    AppThemeType.boldFlame: AppTheme(
      name: 'Bold Flame',
      lightTheme: _BoldFlameLightTheme,
      darkTheme: _BoldFlameDarkTheme,
    ),
    AppThemeType.credUpi: AppTheme(
      name: 'CRED UPI',
      lightTheme: _CredUpiLightTheme,
      darkTheme: _CredUpiDarkTheme,
    ),
    AppThemeType.romanceGradient: AppTheme(
      name: 'Romance Gradient',
      lightTheme: _RomanceGradientLightTheme,
      darkTheme: _RomanceGradientDarkTheme,
    ),
  };

  // Neon Nights - CRED-inspired dark mode with neon accents
  static final _NeonNightsLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFF6E41E2),
    colorScheme: ColorScheme.light(
      primary: Color(0xFF6E41E2),
      secondary: Color(0xFFFF5FA7),
      surface: Color(0xFF1A1A1A),
      error: Color(0xFFFF4757),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF0F0F0F),
    cardColor: Color(0xFF1A1A1A),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white),
      bodyMedium: TextStyle(color: Colors.white),
      titleLarge: TextStyle(color: Colors.white),
      titleMedium: TextStyle(color: Colors.white),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF6E41E2),
        foregroundColor: Colors.white,
      ),
    ),
  );

  static final _NeonNightsDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFF6E41E2),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFF6E41E2),
      secondary: Color(0xFFFF5FA7),
      surface: Color(0xFF121212),
      error: Color(0xFFFF4757),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF000000),
    cardColor: Color(0xFF121212),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white),
      bodyMedium: TextStyle(color: Colors.white),
      titleLarge: TextStyle(color: Colors.white),
      titleMedium: TextStyle(color: Colors.white),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF6E41E2),
        foregroundColor: Colors.white,
      ),
    ),
  );

  // Warm Hearts - romantic soft pinks and purples
  static final _WarmHeartsLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFFE91E63),
    colorScheme: ColorScheme.light(
      primary: Color(0xFFE91E63),
      secondary: Color(0xFF9C27B0),
      surface: Color(0xFFFFF5F7),
      error: Color(0xFFF44336),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF2C2C2C),
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFFFFF0F5),
    cardColor: Color(0xFFFFF5F7),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Color(0xFF2C2C2C)),
      bodyMedium: TextStyle(color: Color(0xFF2C2C2C)),
      titleLarge: TextStyle(color: Color(0xFF2C2C2C)),
      titleMedium: TextStyle(color: Color(0xFF2C2C2C)),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFE91E63),
        foregroundColor: Colors.white,
      ),
    ),
  );

  static final _WarmHeartsDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFFE91E63),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFFE91E63),
      secondary: Color(0xFF9C27B0),
      surface: Color(0xFF2D1B2E),
      error: Color(0xFFF44336),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF1A0F1A),
    cardColor: Color(0xFF2D1B2E),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white),
      bodyMedium: TextStyle(color: Colors.white),
      titleLarge: TextStyle(color: Colors.white),
      titleMedium: TextStyle(color: Colors.white),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFE91E63),
        foregroundColor: Colors.white,
      ),
    ),
  );

  // Chill Vibes - cool and minimal mint, soft blue, white
  static final _ChillVibesLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFF4FC3F7),
    colorScheme: ColorScheme.light(
      primary: Color(0xFF4FC3F7),
      secondary: Color(0xFF81C784),
      surface: Color(0xFFF8FFFE),
      error: Color(0xFFEF5350),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF2C3E50),
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFFF0F8FF),
    cardColor: Color(0xFFF8FFFE),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Color(0xFF2C3E50)),
      bodyMedium: TextStyle(color: Color(0xFF2C3E50)),
      titleLarge: TextStyle(color: Color(0xFF2C3E50)),
      titleMedium: TextStyle(color: Color(0xFF2C3E50)),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF4FC3F7),
        foregroundColor: Colors.white,
      ),
    ),
  );

  static final _ChillVibesDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFF4FC3F7),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFF4FC3F7),
      secondary: Color(0xFF81C784),
      surface: Color(0xFF1E2A3A),
      error: Color(0xFFEF5350),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF0F1419),
    cardColor: Color(0xFF1E2A3A),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white),
      bodyMedium: TextStyle(color: Colors.white),
      titleLarge: TextStyle(color: Colors.white),
      titleMedium: TextStyle(color: Colors.white),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF4FC3F7),
        foregroundColor: Colors.white,
      ),
    ),
  );

  // Bold Flame - adventurous red, orange, high contrast
  static final _BoldFlameLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFFFF5722),
    colorScheme: ColorScheme.light(
      primary: Color(0xFFFF5722),
      secondary: Color(0xFFFF9800),
      surface: Color(0xFFFFF8F0),
      error: Color(0xFFD32F2F),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF1A1A1A),
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFFFFF5F0),
    cardColor: Color(0xFFFFF8F0),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Color(0xFF1A1A1A)),
      bodyMedium: TextStyle(color: Color(0xFF1A1A1A)),
      titleLarge: TextStyle(color: Color(0xFF1A1A1A)),
      titleMedium: TextStyle(color: Color(0xFF1A1A1A)),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFFF5722),
        foregroundColor: Colors.white,
      ),
    ),
  );

  static final _BoldFlameDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFFFF5722),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFFFF5722),
      secondary: Color(0xFFFF9800),
      surface: Color(0xFF2D1A0F),
      error: Color(0xFFD32F2F),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF1A0F00),
    cardColor: Color(0xFF2D1A0F),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white),
      bodyMedium: TextStyle(color: Colors.white),
      titleLarge: TextStyle(color: Colors.white),
      titleMedium: TextStyle(color: Colors.white),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFFF5722),
        foregroundColor: Colors.white,
      ),
    ),
  );

  // CRED UPI - sleek black with vibrant green accents
  static final _CredUpiLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFF00D4AA),
    colorScheme: ColorScheme.light(
      primary: Color(0xFF00D4AA),
      secondary: Color(0xFF1A1A1A),
      surface: Color(0xFFF8F9FA),
      error: Color(0xFFFF4757),
      onPrimary: Color(0xFF1A1A1A),
      onSecondary: Colors.white,
      onSurface: Color(0xFF1A1A1A),
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFFFFFFFF),
    cardColor: Color(0xFFF8F9FA),
    textTheme: TextTheme(
      bodyLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w400,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w400,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w600,
      ),
      titleMedium: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w500,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF00D4AA),
        foregroundColor: Color(0xFF1A1A1A),
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
  );

  static final _CredUpiDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFF00D4AA),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFF00D4AA),
      secondary: Color(0xFF2A2A2A),
      surface: Color(0xFF1A1A1A),
      error: Color(0xFFFF4757),
      onPrimary: Color(0xFF000000),
      onSecondary: Colors.white,
      onSurface: Colors.white,
      onError: Colors.white,
    ),
    scaffoldBackgroundColor: Color(0xFF000000),
    cardColor: Color(0xFF1A1A1A),
    textTheme: TextTheme(
      bodyLarge: TextStyle(color: Colors.white, fontWeight: FontWeight.w400),
      bodyMedium: TextStyle(
        color: Color(0xFFB0B0B0),
        fontWeight: FontWeight.w400,
      ),
      titleLarge: TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
      titleMedium: TextStyle(color: Colors.white, fontWeight: FontWeight.w500),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFF00D4AA),
        foregroundColor: Color(0xFF000000),
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
  );

  // Romance Gradient - Beautiful gradient theme perfect for dating apps
  static final _RomanceGradientLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFFFF6B9D),
    colorScheme: ColorScheme.light(
      primary: Color(0xFFFF6B9D), // Soft pink
      secondary: Color(0xFF4ECDC4), // Turquoise
      tertiary: Color(0xFFFFE66D), // Warm yellow
      surface: Color(0xFFFFFBF7), // Warm white
      surfaceVariant: Color(0xFFF8F4FF), // Light lavender
      error: Color(0xFFFF5252),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF2D2D2D),
      onSurfaceVariant: Color(0xFF4A4A4A),
      onError: Colors.white,
      outline: Color(0xFFE0E0E0),
      shadow: Color(0x1A000000),
    ),
    scaffoldBackgroundColor: Color(0xFFFFFBF7),
    cardColor: Color(0xFFFFFFFF),
    dividerColor: Color(0xFFE8E8E8),
    textTheme: TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      displayMedium: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w600,
      ),
      headlineMedium: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w500,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w600,
      ),
      titleMedium: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w500,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF4A4A4A),
        fontWeight: FontWeight.w400,
        height: 1.4,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF2D2D2D),
        fontWeight: FontWeight.w500,
        letterSpacing: 0.1,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFFF6B9D),
        foregroundColor: Colors.white,
        elevation: 2,
        shadowColor: Color(0x40FF6B9D),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        padding: EdgeInsets.symmetric(horizontal: 24, vertical: 12),
      ),
    ),
    cardTheme: CardTheme(
      color: Colors.white,
      elevation: 2,
      shadowColor: Color(0x10000000),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
      ),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Color(0xFFFF6B9D),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 20,
        fontWeight: FontWeight.w600,
      ),
    ),
  );

  static final _RomanceGradientDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: Color(0xFFFF6B9D),
    colorScheme: ColorScheme.dark(
      primary: Color(0xFFFF6B9D), // Soft pink
      secondary: Color(0xFF4ECDC4), // Turquoise
      tertiary: Color(0xFFFFE66D), // Warm yellow
      surface: Color(0xFF1A1A1A), // Dark surface
      surfaceVariant: Color(0xFF2A2A2A), // Darker variant
      error: Color(0xFFFF5252),
      onPrimary: Colors.white,
      onSecondary: Color(0xFF1A1A1A),
      onSurface: Color(0xFFE8E8E8),
      onSurfaceVariant: Color(0xFFB8B8B8),
      onError: Colors.white,
      outline: Color(0xFF404040),
      shadow: Color(0x40000000),
    ),
    scaffoldBackgroundColor: Color(0xFF121212),
    cardColor: Color(0xFF1E1E1E),
    dividerColor: Color(0xFF2A2A2A),
    textTheme: TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      displayMedium: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w600,
      ),
      headlineMedium: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w500,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w600,
      ),
      titleMedium: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w500,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFB8B8B8),
        fontWeight: FontWeight.w400,
        height: 1.4,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFE8E8E8),
        fontWeight: FontWeight.w500,
        letterSpacing: 0.1,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: Color(0xFFFF6B9D),
        foregroundColor: Colors.white,
        elevation: 4,
        shadowColor: Color(0x60FF6B9D),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        padding: EdgeInsets.symmetric(horizontal: 24, vertical: 12),
      ),
    ),
    cardTheme: CardTheme(
      color: Color(0xFF1E1E1E),
      elevation: 4,
      shadowColor: Color(0x20000000),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
      ),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Color(0xFFFF6B9D),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 20,
        fontWeight: FontWeight.w600,
      ),
    ),
  );
}
