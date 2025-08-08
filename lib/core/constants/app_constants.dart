class AppConstants {
  // App Info
  static const String appName = 'Fishing Dating App';
  static const String appVersion = '1.0.0';
  
  // API Constants
  static const String baseUrl = 'https://api.fishing-app.com';
  static const String placesApiEndpoint = '/api/places/autocomplete';
  
  // Storage Keys
  static const String themeKey = 'selected_theme';
  static const String brightnessKey = 'is_dark_mode';
  static const String userTokenKey = 'user_token';
  
  // Default Values
  static const String defaultProfileImage = 
      'https://res.cloudinary.com/ddyhpyil3/image/upload/v1752759874/profile_pictures/awnxz7um98nignc6auzx.jpg';
  
  // Animation Durations
  static const Duration defaultAnimationDuration = Duration(milliseconds: 300);
  static const Duration cardSwitchDuration = Duration(milliseconds: 400);
  
  // UI Constants
  static const double defaultPadding = 16.0;
  static const double cardBorderRadius = 12.0;
  static const double buttonBorderRadius = 12.0;
  
  // Filter Ranges
  static const double minAge = 18.0;
  static const double maxAge = 100.0;
  static const double minDistance = 1.0;
  static const double maxDistance = 100.0;
  static const double minHeight = 140.0;
  static const double maxHeight = 210.0;
  static const double minWeight = 40.0;
  static const double maxWeight = 150.0;
}
