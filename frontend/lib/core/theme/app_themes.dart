import 'package:flutter/material.dart';
import 'app_color_tokens.dart';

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
  static final _forestLight = _buildTheme(Brightness.light);
  static final _forestDark = _buildTheme(Brightness.dark);

  static final Map<AppThemeType, AppTheme> themes = {
    for (final type in AppThemeType.values)
      type: AppTheme(
        name: 'Forest Green',
        lightTheme: _forestLight,
        darkTheme: _forestDark,
      ),
  };

  static ThemeData _buildTheme(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final surface = isDark ? const Color(0xFF203129) : AppColorTokens.surface;
    final background =
        isDark ? const Color(0xFF14231C) : AppColorTokens.background;
    final heading = isDark ? const Color(0xFFF3F5F1) : AppColorTokens.heading;
    final body = isDark ? const Color(0xFFB8C7BF) : AppColorTokens.body;
    final border = isDark ? const Color(0xFF3A4A41) : AppColorTokens.border;
    final primary = isDark ? const Color(0xFF91C7A9) : AppColorTokens.primary;
    final secondary =
        isDark ? AppColorTokens.accentHighlight : AppColorTokens.accent;

    final colorScheme = ColorScheme.fromSeed(
      seedColor: AppColorTokens.primary,
      brightness: brightness,
      primary: primary,
      onPrimary: isDark ? const Color(0xFF14231C) : Colors.white,
      secondary: secondary,
      onSecondary: AppColorTokens.heading,
      tertiary: isDark ? const Color(0xFF8BB6A0) : AppColorTokens.primaryDeep,
      onTertiary: Colors.white,
      surface: surface,
      onSurface: heading,
      error: isDark ? const Color(0xFFFF8A80) : AppColorTokens.error,
      outline: border,
    ).copyWith(
      onSurfaceVariant: body,
      outlineVariant: border,
      surfaceContainerHighest:
          isDark ? const Color(0xFF2A3B32) : const Color(0xFFF3F5F1),
    );

    final textTheme = const TextTheme(
      displayLarge: TextStyle(
        fontSize: 57,
        height: 1.08,
        fontWeight: FontWeight.w600,
      ),
      displayMedium: TextStyle(
        fontSize: 45,
        height: 1.12,
        fontWeight: FontWeight.w600,
      ),
      displaySmall: TextStyle(
        fontSize: 36,
        height: 1.16,
        fontWeight: FontWeight.w600,
      ),
      headlineLarge: TextStyle(
        fontSize: 32,
        height: 1.2,
        fontWeight: FontWeight.w600,
      ),
      headlineMedium: TextStyle(
        fontSize: 28,
        height: 1.22,
        fontWeight: FontWeight.w600,
      ),
      headlineSmall: TextStyle(
        fontSize: 24,
        height: 1.25,
        fontWeight: FontWeight.w600,
      ),
      titleLarge: TextStyle(
        fontSize: 20,
        height: 1.3,
        fontWeight: FontWeight.w600,
      ),
      titleMedium: TextStyle(
        fontSize: 16,
        height: 1.4,
        fontWeight: FontWeight.w600,
      ),
      titleSmall: TextStyle(
        fontSize: 14,
        height: 1.4,
        fontWeight: FontWeight.w600,
      ),
      bodyLarge: TextStyle(fontSize: 16, height: 1.55),
      bodyMedium: TextStyle(fontSize: 14, height: 1.5),
      bodySmall: TextStyle(fontSize: 12, height: 1.45),
      labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
      labelMedium: TextStyle(fontSize: 12, fontWeight: FontWeight.w500),
      labelSmall: TextStyle(fontSize: 11, fontWeight: FontWeight.w500),
    ).apply(bodyColor: body, displayColor: heading);

    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(AppColorTokens.buttonRadius),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: colorScheme,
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
        shadowColor: const Color(0x120E241A),
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppColorTokens.profileRadius),
          side: BorderSide(color: border),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: colorScheme.onPrimary,
          disabledBackgroundColor: primary.withValues(alpha: .35),
          elevation: 0,
          minimumSize: const Size(48, 52),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          shape: shape,
          textStyle: textTheme.labelLarge,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primary,
          minimumSize: const Size(48, 50),
          side: BorderSide(color: border),
          shape: shape,
          textStyle: textTheme.labelLarge,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primary,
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
          color: body.withValues(alpha: .82),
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
          borderSide: BorderSide(color: primary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colorScheme.error),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: colorScheme.error, width: 1.5),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: primary.withValues(alpha: .12),
        disabledColor: border,
        labelStyle: textTheme.labelMedium?.copyWith(color: heading),
        secondaryLabelStyle: textTheme.labelMedium?.copyWith(color: primary),
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppColorTokens.chipRadius),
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
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColorTokens.surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ).copyWith(backgroundColor: surface),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: primary.withValues(alpha: .12),
        elevation: 1,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => textTheme.labelSmall?.copyWith(
            color: states.contains(WidgetState.selected) ? primary : body,
            fontWeight:
                states.contains(WidgetState.selected)
                    ? FontWeight.w600
                    : FontWeight.w500,
          ),
        ),
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(color: primary),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor:
            isDark ? const Color(0xFF2A3B32) : AppColorTokens.primaryDark,
        contentTextStyle: textTheme.bodyMedium?.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    );
  }
}
