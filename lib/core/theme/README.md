# Flutter Theme System

A comprehensive, scalable theme system for Flutter applications with support for multiple named themes, light/dark mode variants, and runtime theme switching.

## Features

- 🎨 **4 Pre-built Themes**: neonNights, warmHearts, chillVibes, boldFlame
- 🌓 **Light/Dark Mode Support**: Each theme has both light and dark variants
- 💾 **Persistence**: Theme choices are saved using SharedPreferences
- ⚡ **Runtime Switching**: Change themes without app restart
- 🎭 **Smooth Animations**: Animated theme transitions
- 🔧 **Easy Integration**: Simple setup with Provider pattern
- 📱 **Responsive Design**: Works across all screen sizes

## Theme Overview

### 1. Neon Nights (CRED-inspired)
- **Style**: Dark mode with neon accents
- **Colors**: Purple (#6E41E2) and Pink (#FF5FA7)
- **Best for**: Modern, tech-savvy users

### 2. Warm Hearts (Romantic)
- **Style**: Soft pinks and purples
- **Colors**: Pink (#E91E63) and Purple (#9C27B0)
- **Best for**: Dating apps, romantic themes

### 3. Chill Vibes (Minimal)
- **Style**: Cool and minimal
- **Colors**: Blue (#4FC3F7) and Green (#81C784)
- **Best for**: Calm, peaceful applications

### 4. Bold Flame (Adventurous)
- **Style**: High contrast, energetic
- **Colors**: Orange (#FF5722) and Amber (#FF9800)
- **Best for**: Action-oriented, dynamic apps

## File Structure

```
lib/
├── theme/
│   ├── app_themes.dart      # Theme definitions
│   ├── theme_manager.dart   # Theme management logic
│   └── README.md           # This file
├── screens/
│   ├── theme_settings_screen.dart  # Theme selection UI
│   ├── home_screen.dart           # Example usage
│   └── splash_screen.dart         # Themed splash screen
└── main.dart                      # App entry point
```

## Quick Start

### 1. Add Dependencies

```yaml
dependencies:
  shared_preferences: ^2.2.2
  provider: ^6.1.1
```

### 2. Setup Provider in main.dart

```dart
import 'package:provider/provider.dart';
import 'theme/theme_manager.dart';

void main() {
  runApp(MyApp());
}

class MyApp extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (context) => ThemeManager(),
      child: Consumer<ThemeManager>(
        builder: (context, themeManager, child) {
          return MaterialApp(
            theme: themeManager.currentThemeData,
            home: YourHomeScreen(),
          );
        },
      ),
    );
  }
}
```

### 3. Use Theme in Widgets

```dart
import 'package:provider/provider.dart';
import '../theme/theme_manager.dart';

class MyWidget extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Consumer<ThemeManager>(
      builder: (context, themeManager, child) {
        return Container(
          color: themeManager.backgroundColor,
          child: Text(
            'Hello World',
            style: TextStyle(color: themeManager.textColor),
          ),
        );
      },
    );
  }
}
```

## API Reference

### ThemeManager

#### Properties
- `currentTheme` - Current selected theme type
- `isDarkMode` - Whether dark mode is enabled
- `currentThemeData` - Current ThemeData object
- `currentThemeName` - Human-readable theme name

#### Color Getters
- `primaryColor` - Primary theme color
- `accentColor` - Secondary theme color
- `backgroundColor` - Background color
- `textColor` - Text color
- `cardColor` - Card/surface color
- `buttonColor` - Button color
- `errorColor` - Error color

#### Methods
- `setTheme(AppThemeType theme)` - Change theme
- `toggleBrightness()` - Toggle light/dark mode
- `setBrightness(bool isDark)` - Set specific brightness mode

### AppThemeType Enum

```dart
enum AppThemeType {
  neonNights,
  warmHearts,
  chillVibes,
  boldFlame,
}
```

## Adding New Themes

### 1. Add to AppThemeType Enum

```dart
enum AppThemeType {
  neonNights,
  warmHearts,
  chillVibes,
  boldFlame,
  yourNewTheme, // Add here
}
```

### 2. Create Theme Data

```dart
class AppThemes {
  static final Map<AppThemeType, AppTheme> themes = {
    // ... existing themes
    AppThemeType.yourNewTheme: AppTheme(
      name: 'Your Theme Name',
      lightTheme: _YourThemeLightTheme,
      darkTheme: _YourThemeDarkTheme,
    ),
  };

  static final _YourThemeLightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: Color(0xFFYOUR_COLOR),
    colorScheme: ColorScheme.light(
      primary: Color(0xFFYOUR_COLOR),
      secondary: Color(0xFFYOUR_SECONDARY),
      // ... other colors
    ),
    // ... other theme properties
  );

  static final _YourThemeDarkTheme = ThemeData(
    // Dark variant
  );
}
```

## Best Practices

### 1. Use ThemeManager Colors
Always use `themeManager.colorName` instead of hardcoded colors:

```dart
// ✅ Good
color: themeManager.primaryColor

// ❌ Bad
color: Color(0xFF6E41E2)
```

### 2. Responsive Design
Use theme colors with opacity for different states:

```dart
color: themeManager.textColor.withOpacity(0.7) // Secondary text
color: themeManager.primaryColor.withOpacity(0.2) // Subtle accent
```

### 3. Consistent Spacing
Use consistent padding and margins:

```dart
padding: const EdgeInsets.all(16.0)
const SizedBox(height: 24)
```

### 4. Animation Duration
Use consistent animation durations:

```dart
duration: const Duration(milliseconds: 300)
```

## Firebase/Supabase Integration

The theme system is designed to be easily integrated with backend services:

### 1. Save Theme to User Profile

```dart
// In your user service
Future<void> saveUserTheme(String userId, AppThemeType theme, bool isDark) async {
  await firebaseFirestore.collection('users').doc(userId).update({
    'theme': theme.index,
    'isDarkMode': isDark,
  });
}
```

### 2. Load Theme from User Profile

```dart
// In ThemeManager
Future<void> loadThemeFromUser(String userId) async {
  final userDoc = await firebaseFirestore.collection('users').doc(userId).get();
  final themeIndex = userDoc.data()?['theme'] ?? 0;
  final isDark = userDoc.data()?['isDarkMode'] ?? true;
  
  _currentTheme = AppThemeType.values[themeIndex];
  _isDarkMode = isDark;
  notifyListeners();
}
```

## Troubleshooting

### Theme Not Updating
- Ensure you're using `Consumer<ThemeManager>` in your widget
- Check that `notifyListeners()` is called after theme changes

### Colors Not Applying
- Verify the color is defined in both light and dark themes
- Check that you're using the correct color getter

### Performance Issues
- Use `Consumer<ThemeManager>` only where needed
- Consider using `Selector<ThemeManager, Color>` for specific colors

## Contributing

When adding new themes or features:

1. Follow the existing naming conventions
2. Include both light and dark variants
3. Test on different screen sizes
4. Update this README with new information
5. Ensure all colors meet accessibility standards

## License

This theme system is part of the Fishing Dating App project. 