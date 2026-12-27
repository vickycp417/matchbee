class ApiConfig {
  // Development URLs
  static const String backendBaseUrl = 'http://10.241.117.53:5000';
  // static const String backendBaseUrl = 'http://52.87.218.117:5000';

  static const String localBaseUrl = 'http://10.0.2.2:5000';

  // Production URL (update when deploying)
  static const String productionBaseUrl = 'https://api.dating-app.com';

  // API Endpoints - Dating App
  static const String authEndpoint = '/api/auth';
  static const String usersEndpoint = '/api/users';
  static const String matchesEndpoint = '/api/matches';
  static const String chatsEndpoint = '/api/chats';
  static const String notificationsEndpoint = '/api/notifications';
  static const String filtersEndpoint = '/api/filters';

  // Legacy endpoints (if needed)
  static const String placesEndpoint = '/api/places/autocomplete';

  // Request timeouts
  static const Duration requestTimeout = Duration(seconds: 30);
  static const Duration connectionTimeout = Duration(seconds: 10);

  // File upload limits
  static const int maxProfilePictures = 5;
  static const int maxFileSize = 10 * 1024 * 1024; // 10MB
  static const List<String> supportedImageFormats = [
    'jpg',
    'jpeg',
    'png',
    'webp',
  ];

  // Swipe limits
  static const int swipeFatigueLimit = 100;
  static const Duration swipeCooldownDuration = Duration(minutes: 30);

  // Chat limits
  static const int maxMessageLength = 1000;
  static const int chatHistoryPageSize = 50;

  // Logging
  // Set to true to enable verbose API logging (hide tokens in logs)
  static const bool enableVerboseLogging = true;
}
