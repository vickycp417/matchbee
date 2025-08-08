class NotificationSettings {
  final bool matchesEnabled;
  final bool messagesEnabled;
  final bool likesEnabled;
  final bool remindersEnabled;
  final bool profileViewsEnabled;
  final bool swipeFatigueEnabled;
  final bool popularityBoostEnabled;
  final bool superLikesEnabled;
  final bool locationMatchesEnabled;
  final bool safetyAlertsEnabled;
  final bool weeklyRecapEnabled;
  final String? quietHoursStart;
  final String? quietHoursEnd;
  final String? timezone;

  NotificationSettings({
    required this.matchesEnabled,
    required this.messagesEnabled,
    required this.likesEnabled,
    required this.remindersEnabled,
    required this.profileViewsEnabled,
    required this.swipeFatigueEnabled,
    required this.popularityBoostEnabled,
    required this.superLikesEnabled,
    required this.locationMatchesEnabled,
    required this.safetyAlertsEnabled,
    required this.weeklyRecapEnabled,
    this.quietHoursStart,
    this.quietHoursEnd,
    this.timezone,
  });

  factory NotificationSettings.fromJson(Map<String, dynamic> json) {
    return NotificationSettings(
      matchesEnabled: json['matchesEnabled'] ?? true,
      messagesEnabled: json['messagesEnabled'] ?? true,
      likesEnabled: json['likesEnabled'] ?? true,
      remindersEnabled: json['remindersEnabled'] ?? true,
      profileViewsEnabled: json['profileViewsEnabled'] ?? true,
      swipeFatigueEnabled: json['swipeFatigueEnabled'] ?? true,
      popularityBoostEnabled: json['popularityBoostEnabled'] ?? true,
      superLikesEnabled: json['superLikesEnabled'] ?? true,
      locationMatchesEnabled: json['locationMatchesEnabled'] ?? true,
      safetyAlertsEnabled: json['safetyAlertsEnabled'] ?? true,
      weeklyRecapEnabled: json['weeklyRecapEnabled'] ?? true,
      quietHoursStart: json['quietHoursStart'],
      quietHoursEnd: json['quietHoursEnd'],
      timezone: json['timezone'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'matchesEnabled': matchesEnabled,
      'messagesEnabled': messagesEnabled,
      'likesEnabled': likesEnabled,
      'remindersEnabled': remindersEnabled,
      'profileViewsEnabled': profileViewsEnabled,
      'swipeFatigueEnabled': swipeFatigueEnabled,
      'popularityBoostEnabled': popularityBoostEnabled,
      'superLikesEnabled': superLikesEnabled,
      'locationMatchesEnabled': locationMatchesEnabled,
      'safetyAlertsEnabled': safetyAlertsEnabled,
      'weeklyRecapEnabled': weeklyRecapEnabled,
      'quietHoursStart': quietHoursStart,
      'quietHoursEnd': quietHoursEnd,
      'timezone': timezone,
    };
  }

  NotificationSettings copyWith({
    bool? matchesEnabled,
    bool? messagesEnabled,
    bool? likesEnabled,
    bool? remindersEnabled,
    bool? profileViewsEnabled,
    bool? swipeFatigueEnabled,
    bool? popularityBoostEnabled,
    bool? superLikesEnabled,
    bool? locationMatchesEnabled,
    bool? safetyAlertsEnabled,
    bool? weeklyRecapEnabled,
    String? quietHoursStart,
    String? quietHoursEnd,
    String? timezone,
  }) {
    return NotificationSettings(
      matchesEnabled: matchesEnabled ?? this.matchesEnabled,
      messagesEnabled: messagesEnabled ?? this.messagesEnabled,
      likesEnabled: likesEnabled ?? this.likesEnabled,
      remindersEnabled: remindersEnabled ?? this.remindersEnabled,
      profileViewsEnabled: profileViewsEnabled ?? this.profileViewsEnabled,
      swipeFatigueEnabled: swipeFatigueEnabled ?? this.swipeFatigueEnabled,
      popularityBoostEnabled: popularityBoostEnabled ?? this.popularityBoostEnabled,
      superLikesEnabled: superLikesEnabled ?? this.superLikesEnabled,
      locationMatchesEnabled: locationMatchesEnabled ?? this.locationMatchesEnabled,
      safetyAlertsEnabled: safetyAlertsEnabled ?? this.safetyAlertsEnabled,
      weeklyRecapEnabled: weeklyRecapEnabled ?? this.weeklyRecapEnabled,
      quietHoursStart: quietHoursStart ?? this.quietHoursStart,
      quietHoursEnd: quietHoursEnd ?? this.quietHoursEnd,
      timezone: timezone ?? this.timezone,
    );
  }
}
