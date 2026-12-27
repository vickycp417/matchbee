class ApiConfig {
  // Override for physical devices, iOS simulators, web, and production builds:
  // flutter run --dart-define=API_BASE_URL=http://<host>:5000
  static const String backendBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:5000',
  );

  static const String localBaseUrl = 'http://10.0.2.2:5000';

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
  // Opt in only during local debugging. Keep request details off by default.
  static const bool enableVerboseLogging = bool.fromEnvironment(
    'ENABLE_VERBOSE_API_LOGGING',
    defaultValue: false,
  );
}
