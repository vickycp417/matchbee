import 'package:flutter/material.dart';
import 'warm_rose_tokens.dart';

// Keep legacy enum values so saved theme preferences remain readable.
enum AppThemeType {
  modernTinder,
  elegantBumble,
  classicHinge,
  luxuryRose,
  minimalistMint,
  vibrantCoral,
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
  static final _warmRoseLight = _buildTheme(Brightness.light);
  static final _warmRoseDark = _buildTheme(Brightness.dark);

  // Existing theme choices resolve to the same MatchBee brand system so a
  // saved preference cannot make screens switch to unrelated palettes.
  static final Map<AppThemeType, AppTheme> themes = {
    for (final type in AppThemeType.values)
      type: AppTheme(
        name: 'Warm Rose',
        lightTheme: _warmRoseLight,
        darkTheme: _warmRoseDark,
      ),
  };

  static ThemeData _buildTheme(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final surface = isDark ? const Color(0xFF211C20) : WarmRoseTokens.surface;
    final background =
        isDark ? const Color(0xFF171316) : WarmRoseTokens.background;
    final heading = isDark ? const Color(0xFFFFF8F6) : WarmRoseTokens.heading;
    final body = isDark ? const Color(0xFFD0C3C6) : WarmRoseTokens.body;
    final border = isDark ? const Color(0xFF40363A) : WarmRoseTokens.border;
    final scheme = ColorScheme.fromSeed(
      seedColor: WarmRoseTokens.primary,
      brightness: brightness,
      primary: isDark ? const Color(0xFFE47C91) : WarmRoseTokens.primary,
      // The supplied rose is slightly below white text's AA threshold; plum
      // text keeps primary actions readable while preserving the exact brand hue.
      onPrimary: WarmRoseTokens.heading,
      secondary: isDark ? const Color(0xFFF1B19E) : WarmRoseTokens.secondary,
      onSecondary: WarmRoseTokens.heading,
      surface: surface,
      onSurface: heading,
      error: isDark ? const Color(0xFFFF8A80) : WarmRoseTokens.error,
      outline: border,
    ).copyWith(
      onSurfaceVariant: body,
      outlineVariant: border,
      surfaceContainerHighest:
          isDark ? const Color(0xFF30282C) : const Color(0xFFFFF0EC),
    );

    final textTheme = const TextTheme(
      displayLarge: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 57,
        height: 1.08,
        fontWeight: FontWeight.w600,
      ),
      displayMedium: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 45,
        height: 1.12,
        fontWeight: FontWeight.w600,
      ),
      displaySmall: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 36,
        height: 1.16,
        fontWeight: FontWeight.w600,
      ),
      headlineLarge: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 32,
        height: 1.2,
        fontWeight: FontWeight.w600,
      ),
      headlineMedium: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 28,
        height: 1.22,
        fontWeight: FontWeight.w600,
      ),
      headlineSmall: TextStyle(
        fontFamily: 'Playfair Display',
        fontSize: 24,
        height: 1.25,
        fontWeight: FontWeight.w600,
      ),
      titleLarge: TextStyle(
        fontFamily: 'Inter',
        fontSize: 20,
        height: 1.3,
        fontWeight: FontWeight.w600,
      ),
      titleMedium: TextStyle(
        fontFamily: 'Inter',
        fontSize: 16,
        height: 1.4,
        fontWeight: FontWeight.w600,
      ),
      titleSmall: TextStyle(
        fontFamily: 'Inter',
        fontSize: 14,
        height: 1.4,
        fontWeight: FontWeight.w600,
      ),
      bodyLarge: TextStyle(fontFamily: 'Inter', fontSize: 16, height: 1.55),
      bodyMedium: TextStyle(fontFamily: 'Inter', fontSize: 14, height: 1.5),
      bodySmall: TextStyle(fontFamily: 'Inter', fontSize: 12, height: 1.45),
      labelLarge: TextStyle(
        fontFamily: 'Inter',
        fontSize: 14,
        fontWeight: FontWeight.w600,
      ),
      labelMedium: TextStyle(
        fontFamily: 'Inter',
        fontSize: 12,
        fontWeight: FontWeight.w500,
      ),
      labelSmall: TextStyle(
        fontFamily: 'Inter',
        fontSize: 11,
        fontWeight: FontWeight.w500,
      ),
    ).apply(bodyColor: body, displayColor: heading);

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: background,
      canvasColor: background,
      dividerColor: border,
      textTheme: textTheme,
      appBarTheme: AppBarTheme(
        backgroundColor: background,
        foregroundColor: heading,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: textTheme.titleLarge?.copyWith(color: heading),
      ),
      cardTheme: CardThemeData(
        color: surface,
        surfaceTintColor: Colors.transparent,
        elevation: 1,
        shadowColor: const Color(0x14000000),
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(WarmRoseTokens.profileRadius),
          side: BorderSide(color: border),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: scheme.primary,
          foregroundColor: scheme.onPrimary,
          disabledBackgroundColor: scheme.primary.withValues(alpha: .35),
          elevation: 0,
          minimumSize: const Size(48, 52),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(WarmRoseTokens.buttonRadius),
          ),
          textStyle: textTheme.labelLarge,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: scheme.primary,
          minimumSize: const Size(48, 50),
          side: BorderSide(color: border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(WarmRoseTokens.buttonRadius),
          ),
          textStyle: textTheme.labelLarge,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: scheme.primary,
          textStyle: textTheme.labelLarge,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 16,
        ),
        hintStyle: textTheme.bodyMedium?.copyWith(
          color: body.withValues(alpha: .8),
        ),
        labelStyle: textTheme.bodyMedium?.copyWith(color: body),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.primary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.error),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: scheme.error, width: 1.5),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor:
            isDark ? const Color(0xFF30282C) : const Color(0xFFFFF0EC),
        selectedColor: scheme.primary.withValues(alpha: .12),
        disabledColor: border,
        labelStyle: textTheme.labelMedium?.copyWith(color: heading),
        secondaryLabelStyle: textTheme.labelMedium?.copyWith(
          color: scheme.primary,
        ),
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(WarmRoseTokens.chipRadius),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        titleTextStyle: textTheme.headlineSmall?.copyWith(color: heading),
        contentTextStyle: textTheme.bodyMedium?.copyWith(color: body),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: scheme.primary.withValues(alpha: .12),
        elevation: 1,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => textTheme.labelSmall?.copyWith(
            color:
                states.contains(WidgetState.selected) ? scheme.primary : body,
            fontWeight:
                states.contains(WidgetState.selected)
                    ? FontWeight.w600
                    : FontWeight.w500,
          ),
        ),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(color: scheme.primary),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor:
            isDark ? const Color(0xFF30282C) : WarmRoseTokens.heading,
        contentTextStyle: textTheme.bodyMedium?.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }
}
