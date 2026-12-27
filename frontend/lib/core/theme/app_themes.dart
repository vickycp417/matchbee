import 'package:flutter/material.dart';

enum AppThemeType {
  modernTinder, // Tinder-inspired orange/red gradients
  elegantBumble, // Bumble-inspired yellow/black sophisticated
  classicHinge, // Hinge-inspired deep blues and whites
  luxuryRose, // Premium rose gold and deep purples
  minimalistMint, // Clean mint and grays
  vibrantCoral, // Coral and teal modern palette
}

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
    AppThemeType.modernTinder: AppTheme(
      name: 'Modern Tinder',
      lightTheme: _modernTinderLightTheme,
      darkTheme: _modernTinderDarkTheme,
    ),
    AppThemeType.elegantBumble: AppTheme(
      name: 'Elegant Bumble',
      lightTheme: _elegantBumbleLightTheme,
      darkTheme: _elegantBumbleDarkTheme,
    ),
    AppThemeType.classicHinge: AppTheme(
      name: 'Classic Hinge',
      lightTheme: _classicHingeLightTheme,
      darkTheme: _classicHingeDarkTheme,
    ),
    AppThemeType.luxuryRose: AppTheme(
      name: 'Luxury Rose',
      lightTheme: _luxuryRoseLightTheme,
      darkTheme: _luxuryRoseDarkTheme,
    ),
    AppThemeType.minimalistMint: AppTheme(
      name: 'Minimalist Mint',
      lightTheme: _minimalistMintLightTheme,
      darkTheme: _minimalistMintDarkTheme,
    ),
    AppThemeType.vibrantCoral: AppTheme(
      name: 'Vibrant Coral',
      lightTheme: _vibrantCoralLightTheme,
      darkTheme: _vibrantCoralDarkTheme,
    ),
  };

  // Modern Tinder - Sophisticated orange/red gradients with modern typography
  static final _modernTinderLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFFFF4458),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFFFF4458), // Tinder red
      secondary: Color(0xFFFF7849), // Warm orange
      tertiary: Color(0xFFFFB347), // Light orange
      surface: Color(0xFFFFFBF8), // Warm white
      surfaceContainerHighest: Color(0xFFFFF5F2), // Light peach
      error: Color(0xFFE53E3E),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF1A1A1A),
      onSurfaceVariant: Color(0xFF666666),
      onError: Colors.white,
      outline: Color(0xFFE2E8F0),
      shadow: Color(0x1AFF4458),
    ),
    scaffoldBackgroundColor: const Color(0xFFFFFBF8),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFF1F5F9),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF666666),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFF4458),
        foregroundColor: Colors.white,
        elevation: 0,
        shadowColor: const Color(0x40FF4458),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(25)),
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 8,
      shadowColor: const Color(0x10FF4458),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFFFF4458),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.5,
      ),
    ),
  );

  static final _modernTinderDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFFFF4458),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFFFF4458),
      secondary: Color(0xFFFF7849),
      tertiary: Color(0xFFFFB347),
      surface: Color(0xFF1A1A1A),
      surfaceContainerHighest: Color(0xFF2D2D2D),
      error: Color(0xFFFF6B6B),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFFF8F8F8),
      onSurfaceVariant: Color(0xFFB8B8B8),
      onError: Colors.white,
      outline: Color(0xFF404040),
      shadow: Color(0x40FF4458),
    ),
    scaffoldBackgroundColor: const Color(0xFF0F0F0F),
    cardColor: const Color(0xFF1A1A1A),
    dividerColor: const Color(0xFF2D2D2D),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF8F8F8),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF8F8F8),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF8F8F8),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF8F8F8),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFB8B8B8),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF8F8F8),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFF4458),
        foregroundColor: Colors.white,
        elevation: 0,
        shadowColor: const Color(0x60FF4458),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(25)),
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1A1A1A),
      elevation: 12,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1A1A1A),
      foregroundColor: Color(0xFFF8F8F8),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFFF8F8F8),
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.5,
      ),
    ),
  );

  // Elegant Bumble - Sophisticated yellow/black with premium feel
  static final _elegantBumbleLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFFFFBD00),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFFFFBD00), // Bumble yellow
      secondary: Color(0xFF1A1A1A), // Deep black
      tertiary: Color(0xFFF7931E), // Orange accent
      surface: Color(0xFFFFFDF7), // Warm white
      surfaceContainerHighest: Color(0xFFFFF9E6), // Light yellow tint
      error: Color(0xFFDC2626),
      onPrimary: Color(0xFF1A1A1A),
      onSecondary: Colors.white,
      onSurface: Color(0xFF1A1A1A),
      onSurfaceVariant: Color(0xFF525252),
      onError: Colors.white,
      outline: Color(0xFFE5E7EB),
      shadow: Color(0x1AFFBD00),
    ),
    scaffoldBackgroundColor: const Color(0xFFFFFDF7),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFF3F4F6),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w900,
        letterSpacing: -0.75,
        height: 1.0,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w500,
        height: 1.7,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF525252),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF1A1A1A),
        fontWeight: FontWeight.w700,
        letterSpacing: 1.0,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFFBD00),
        foregroundColor: const Color(0xFF1A1A1A),
        elevation: 0,
        shadowColor: const Color(0x40FFBD00),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
        padding: const EdgeInsets.symmetric(horizontal: 36, vertical: 18),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          fontSize: 16,
          letterSpacing: 0.75,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 6,
      shadowColor: const Color(0x08000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFFFFBD00),
      foregroundColor: Color(0xFF1A1A1A),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFF1A1A1A),
        fontSize: 24,
        fontWeight: FontWeight.w800,
        letterSpacing: 0.25,
      ),
    ),
  );

  static final _elegantBumbleDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFFFFBD00),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFFFFBD00),
      secondary: Color(0xFFF3F4F6),
      tertiary: Color(0xFFF7931E),
      surface: Color(0xFF1A1A1A),
      surfaceContainerHighest: Color(0xFF2D2D2D),
      error: Color(0xFFEF4444),
      onPrimary: Color(0xFF1A1A1A),
      onSecondary: Color(0xFF1A1A1A),
      onSurface: Color(0xFFF9FAFB),
      onSurfaceVariant: Color(0xFFD1D5DB),
      onError: Colors.white,
      outline: Color(0xFF374151),
      shadow: Color(0x40FFBD00),
    ),
    scaffoldBackgroundColor: const Color(0xFF0F0F0F),
    cardColor: const Color(0xFF1A1A1A),
    dividerColor: const Color(0xFF2D2D2D),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w900,
        letterSpacing: -0.75,
        height: 1.0,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w500,
        height: 1.7,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFD1D5DB),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w700,
        letterSpacing: 1.0,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFFBD00),
        foregroundColor: const Color(0xFF1A1A1A),
        elevation: 0,
        shadowColor: const Color(0x60FFBD00),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
        padding: const EdgeInsets.symmetric(horizontal: 36, vertical: 18),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          fontSize: 16,
          letterSpacing: 0.75,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1A1A1A),
      elevation: 12,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1A1A1A),
      foregroundColor: Color(0xFFFFBD00),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFFFFBD00),
        fontSize: 24,
        fontWeight: FontWeight.w800,
        letterSpacing: 0.25,
      ),
    ),
  );

  // Classic Hinge - Deep blues and whites with sophisticated typography
  static final _classicHingeLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFF1E3A8A),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFF1E3A8A), // Deep blue
      secondary: Color(0xFF3B82F6), // Bright blue
      tertiary: Color(0xFF06B6D4), // Cyan accent
      surface: Color(0xFFFAFAFA), // Off white
      surfaceContainerHighest: Color(0xFFF1F5F9), // Light blue tint
      error: Color(0xFFDC2626),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF0F172A),
      onSurfaceVariant: Color(0xFF475569),
      onError: Colors.white,
      outline: Color(0xFFCBD5E1),
      shadow: Color(0x1A1E3A8A),
    ),
    scaffoldBackgroundColor: const Color(0xFFFAFAFA),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFE2E8F0),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF0F172A),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
        height: 1.2,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF0F172A),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF0F172A),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF0F172A),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF475569),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF0F172A),
        fontWeight: FontWeight.w500,
        letterSpacing: 0.25,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF1E3A8A),
        foregroundColor: Colors.white,
        elevation: 2,
        shadowColor: const Color(0x401E3A8A),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.25,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 4,
      shadowColor: const Color(0x0A000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1E3A8A),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 20,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.25,
      ),
    ),
  );

  static final _classicHingeDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFF3B82F6),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFF3B82F6),
      secondary: Color(0xFF06B6D4),
      tertiary: Color(0xFF8B5CF6),
      surface: Color(0xFF1E293B),
      surfaceContainerHighest: Color(0xFF334155),
      error: Color(0xFFEF4444),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFFF1F5F9),
      onSurfaceVariant: Color(0xFFCBD5E1),
      onError: Colors.white,
      outline: Color(0xFF475569),
      shadow: Color(0x403B82F6),
    ),
    scaffoldBackgroundColor: const Color(0xFF0F172A),
    cardColor: const Color(0xFF1E293B),
    dividerColor: const Color(0xFF334155),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF1F5F9),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
        height: 1.2,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF1F5F9),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF1F5F9),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF1F5F9),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFCBD5E1),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF1F5F9),
        fontWeight: FontWeight.w500,
        letterSpacing: 0.25,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF3B82F6),
        foregroundColor: Colors.white,
        elevation: 4,
        shadowColor: const Color(0x603B82F6),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.25,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1E293B),
      elevation: 8,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1E293B),
      foregroundColor: Color(0xFF3B82F6),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFF3B82F6),
        fontSize: 20,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.25,
      ),
    ),
  );

  // Luxury Rose - Premium rose gold and deep purples
  static final _luxuryRoseLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFFE91E63),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFFE91E63), // Rose pink
      secondary: Color(0xFFAD1457), // Deep rose
      tertiary: Color(0xFF9C27B0), // Purple accent
      surface: Color(0xFFFDF2F8), // Light rose tint
      surfaceContainerHighest: Color(0xFFFCE7F3), // Lighter rose
      error: Color(0xFFDC2626),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF1F2937),
      onSurfaceVariant: Color(0xFF6B7280),
      onError: Colors.white,
      outline: Color(0xFFE5E7EB),
      shadow: Color(0x1AE91E63),
    ),
    scaffoldBackgroundColor: const Color(0xFFFDF2F8),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFF3F4F6),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF1F2937),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.75,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF1F2937),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF1F2937),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF1F2937),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF6B7280),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF1F2937),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFE91E63),
        foregroundColor: Colors.white,
        elevation: 3,
        shadowColor: const Color(0x40E91E63),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 6,
      shadowColor: const Color(0x10E91E63),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFFE91E63),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.25,
      ),
    ),
  );

  static final _luxuryRoseDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFFE91E63),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFFE91E63),
      secondary: Color(0xFFAD1457),
      tertiary: Color(0xFF9C27B0),
      surface: Color(0xFF1F1B1F),
      surfaceContainerHighest: Color(0xFF2D2A2D),
      error: Color(0xFFEF4444),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFFF9FAFB),
      onSurfaceVariant: Color(0xFFD1D5DB),
      onError: Colors.white,
      outline: Color(0xFF374151),
      shadow: Color(0x40E91E63),
    ),
    scaffoldBackgroundColor: const Color(0xFF111827),
    cardColor: const Color(0xFF1F1B1F),
    dividerColor: const Color(0xFF2D2A2D),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.75,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w600,
        letterSpacing: -0.25,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFD1D5DB),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFE91E63),
        foregroundColor: Colors.white,
        elevation: 6,
        shadowColor: const Color(0x60E91E63),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1F1B1F),
      elevation: 12,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1F1B1F),
      foregroundColor: Color(0xFFE91E63),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFFE91E63),
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.25,
      ),
    ),
  );

  // Minimalist Mint - Clean mint and grays with modern minimalism
  static final _minimalistMintLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFF10B981),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFF10B981), // Emerald green
      secondary: Color(0xFF6B7280), // Cool gray
      tertiary: Color(0xFF06B6D4), // Cyan accent
      surface: Color(0xFFFAFAFA), // Almost white
      surfaceContainerHighest: Color(0xFFF0FDF4), // Light mint tint
      error: Color(0xFFDC2626),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF111827),
      onSurfaceVariant: Color(0xFF6B7280),
      onError: Colors.white,
      outline: Color(0xFFD1D5DB),
      shadow: Color(0x1A10B981),
    ),
    scaffoldBackgroundColor: const Color(0xFFFAFAFA),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFE5E7EB),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF111827),
        fontWeight: FontWeight.w300,
        letterSpacing: -1.0,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF111827),
        fontWeight: FontWeight.w400,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF111827),
        fontWeight: FontWeight.w500,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF111827),
        fontWeight: FontWeight.w400,
        height: 1.7,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF6B7280),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF111827),
        fontWeight: FontWeight.w400,
        letterSpacing: 0.25,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF10B981),
        foregroundColor: Colors.white,
        elevation: 0,
        shadowColor: const Color(0x4010B981),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w500,
          fontSize: 16,
          letterSpacing: 0.25,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 2,
      shadowColor: const Color(0x0510B981),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF10B981),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 18,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.25,
      ),
    ),
  );

  static final _minimalistMintDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFF10B981),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFF10B981),
      secondary: Color(0xFF9CA3AF),
      tertiary: Color(0xFF06B6D4),
      surface: Color(0xFF1F2937),
      surfaceContainerHighest: Color(0xFF374151),
      error: Color(0xFFEF4444),
      onPrimary: Colors.white,
      onSecondary: Color(0xFF1F2937),
      onSurface: Color(0xFFF9FAFB),
      onSurfaceVariant: Color(0xFFD1D5DB),
      onError: Colors.white,
      outline: Color(0xFF4B5563),
      shadow: Color(0x4010B981),
    ),
    scaffoldBackgroundColor: const Color(0xFF111827),
    cardColor: const Color(0xFF1F2937),
    dividerColor: const Color(0xFF374151),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w300,
        letterSpacing: -1.0,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w400,
        letterSpacing: -0.5,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w500,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w400,
        height: 1.7,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFD1D5DB),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF9FAFB),
        fontWeight: FontWeight.w400,
        letterSpacing: 0.25,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF10B981),
        foregroundColor: Colors.white,
        elevation: 0,
        shadowColor: const Color(0x6010B981),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w500,
          fontSize: 16,
          letterSpacing: 0.25,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1F2937),
      elevation: 4,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1F2937),
      foregroundColor: Color(0xFF10B981),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFF10B981),
        fontSize: 18,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.25,
      ),
    ),
  );

  // Vibrant Coral - Coral and teal modern palette
  static final _vibrantCoralLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: const Color(0xFFFF6B6B),
    colorScheme: const ColorScheme.light(
      primary: Color(0xFFFF6B6B), // Coral
      secondary: Color(0xFF4ECDC4), // Teal
      tertiary: Color(0xFFFFE66D), // Warm yellow
      surface: Color(0xFFFFFAF0), // Warm cream
      surfaceContainerHighest: Color(0xFFFFF5F5), // Light coral tint
      error: Color(0xFFDC2626),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFF2D3748),
      onSurfaceVariant: Color(0xFF718096),
      onError: Colors.white,
      outline: Color(0xFFE2E8F0),
      shadow: Color(0x1AFF6B6B),
    ),
    scaffoldBackgroundColor: const Color(0xFFFFFAF0),
    cardColor: Colors.white,
    dividerColor: const Color(0xFFF7FAFC),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF2D3748),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFF2D3748),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFF2D3748),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF2D3748),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFF718096),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFF2D3748),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFF6B6B),
        foregroundColor: Colors.white,
        elevation: 2,
        shadowColor: const Color(0x40FF6B6B),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 6,
      shadowColor: const Color(0x08FF6B6B),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFFFF6B6B),
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Colors.white,
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.25,
      ),
    ),
  );

  static final _vibrantCoralDarkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: const Color(0xFFFF6B6B),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFFFF6B6B),
      secondary: Color(0xFF4ECDC4),
      tertiary: Color(0xFFFFE66D),
      surface: Color(0xFF1A202C),
      surfaceContainerHighest: Color(0xFF2D3748),
      error: Color(0xFFEF4444),
      onPrimary: Colors.white,
      onSecondary: Colors.white,
      onSurface: Color(0xFFF7FAFC),
      onSurfaceVariant: Color(0xFFE2E8F0),
      onError: Colors.white,
      outline: Color(0xFF4A5568),
      shadow: Color(0x40FF6B6B),
    ),
    scaffoldBackgroundColor: const Color(0xFF0F1419),
    cardColor: const Color(0xFF1A202C),
    dividerColor: const Color(0xFF2D3748),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFFF7FAFC),
        fontWeight: FontWeight.w800,
        letterSpacing: -0.5,
        height: 1.1,
      ),
      headlineLarge: TextStyle(
        color: Color(0xFFF7FAFC),
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
      ),
      titleLarge: TextStyle(
        color: Color(0xFFF7FAFC),
        fontWeight: FontWeight.w600,
        letterSpacing: 0,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFFF7FAFC),
        fontWeight: FontWeight.w400,
        height: 1.6,
      ),
      bodyMedium: TextStyle(
        color: Color(0xFFE2E8F0),
        fontWeight: FontWeight.w400,
        height: 1.5,
      ),
      labelLarge: TextStyle(
        color: Color(0xFFF7FAFC),
        fontWeight: FontWeight.w600,
        letterSpacing: 0.5,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFFFF6B6B),
        foregroundColor: Colors.white,
        elevation: 4,
        shadowColor: const Color(0x60FF6B6B),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w600,
          fontSize: 16,
          letterSpacing: 0.5,
        ),
      ),
    ),
    cardTheme: CardThemeData(
      color: const Color(0xFF1A202C),
      elevation: 10,
      shadowColor: const Color(0x20000000),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      margin: const EdgeInsets.all(8),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Color(0xFF1A202C),
      foregroundColor: Color(0xFFFF6B6B),
      elevation: 0,
      centerTitle: true,
      titleTextStyle: TextStyle(
        color: Color(0xFFFF6B6B),
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.25,
      ),
    ),
  );
}
