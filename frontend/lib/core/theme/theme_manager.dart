import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_themes.dart';
import 'warm_rose_tokens.dart';

class ThemeManager extends ChangeNotifier {
  static const String _themeKey = 'selected_theme';
  static const String _brightnessKey = 'is_dark_mode';

  AppThemeType _currentTheme = AppThemeType.modernTinder;
  bool _isDarkMode = false; // Start with light mode for better first impression

  AppThemeType get currentTheme => _currentTheme;
  bool get isDarkMode => _isDarkMode;

  ThemeData get currentThemeData {
    final theme = AppThemes.themes[_currentTheme]!;
    return _isDarkMode ? theme.darkTheme : theme.lightTheme;
  }

  String get currentThemeName => AppThemes.themes[_currentTheme]!.name;

  // Get all available themes for UI
  List<AppThemeType> get availableThemes => const [AppThemeType.modernTinder];

  ThemeManager() {
    _loadThemeFromPreferences();
  }

  Future<void> _loadThemeFromPreferences() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedThemeIndex = prefs.getInt(_themeKey) ?? 0;
      final isDark = prefs.getBool(_brightnessKey) ?? false;

      // Migrate old palette selections to the MatchBee brand while preserving
      // the user's light/dark preference.
      _currentTheme = AppThemeType.modernTinder;
      _isDarkMode = isDark;
      if (savedThemeIndex != AppThemeType.modernTinder.index) {
        await prefs.setInt(_themeKey, AppThemeType.modernTinder.index);
      }
      notifyListeners();
    } catch (e) {
      // Use default theme if loading fails
      _currentTheme = AppThemeType.modernTinder;
      _isDarkMode = false; // Start with light mode for the new theme
      notifyListeners();
    }
  }

  Future<void> _saveThemeToPreferences() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_themeKey, _currentTheme.index);
      await prefs.setBool(_brightnessKey, _isDarkMode);
    } catch (e) {
      // Handle error silently
      debugPrint('Failed to save theme preferences: $e');
    }
  }

  Future<void> setTheme(AppThemeType theme) async {
    if (_currentTheme != theme) {
      _currentTheme = theme;
      await _saveThemeToPreferences();
      notifyListeners();
    }
  }

  Future<void> toggleBrightness() async {
    _isDarkMode = !_isDarkMode;
    await _saveThemeToPreferences();
    notifyListeners();
  }

  Future<void> setBrightness(bool isDark) async {
    if (_isDarkMode != isDark) {
      _isDarkMode = isDark;
      await _saveThemeToPreferences();
      notifyListeners();
    }
  }

  // Get theme colors for easy access
  Color get primaryColor => currentThemeData.colorScheme.primary;
  Color get accentColor => currentThemeData.colorScheme.secondary;
  Color get backgroundColor => currentThemeData.scaffoldBackgroundColor;
  Color get textColor => currentThemeData.colorScheme.onSurface;
  Color get cardColor => currentThemeData.colorScheme.surface;
  Color get buttonColor => currentThemeData.colorScheme.primary;
  Color get errorColor => currentThemeData.colorScheme.error;

  // Get theme info for UI display
  Map<String, dynamic> getThemeInfo(AppThemeType themeType) {
    final theme = AppThemes.themes[themeType]!;
    final lightTheme = theme.lightTheme;

    return {
      'name': theme.name,
      'lightPrimary': lightTheme.colorScheme.primary,
      'lightSecondary': lightTheme.colorScheme.secondary,
      'darkPrimary': WarmRoseTokens.like,
      'darkSecondary': WarmRoseTokens.superLike,
      'isCurrent': _currentTheme == themeType,
    };
  }
}
