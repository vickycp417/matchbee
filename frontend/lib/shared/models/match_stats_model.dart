class MatchStatsModel {
  final int totalSwipes;
  final int totalLikes;
  final int totalPasses;
  final int totalMatches;
  final double likeRate;
  final double matchRate;
  final int swipesToday;
  final int likesToday;
  final int matchesToday;
  final bool fatigueTriggered;
  final int swipesRemaining;
  final DateTime? resetTime;
  final List<Map<String, dynamic>>? recentActivity;
  final Map<String, dynamic>? fatigue;

  MatchStatsModel({
    required this.totalSwipes,
    required this.totalLikes,
    required this.totalPasses,
    required this.totalMatches,
    required this.likeRate,
    required this.matchRate,
    required this.swipesToday,
    required this.likesToday,
    required this.matchesToday,
    required this.fatigueTriggered,
    required this.swipesRemaining,
    this.resetTime,
    this.recentActivity,
    this.fatigue,
  });

  factory MatchStatsModel.fromJson(Map<String, dynamic> json) {
    // Handle different API response structures and provide safe defaults
    final totalSwipes = _parseIntValue(json['totalSwipes'] ?? json['total_swipes'] ?? 0);
    final totalLikes = _parseIntValue(json['totalLikes'] ?? json['total_likes'] ?? 0);
    final totalMatches = _parseIntValue(json['totalMatches'] ?? json['total_matches'] ?? 0);
    final totalPasses = totalSwipes - totalLikes;
    
    // Handle rate calculations - some APIs return as percentage (0-100), others as decimal (0-1)
    double likeRate = _parseDoubleValue(json['likeRate'] ?? json['like_rate'] ?? 0);
    double matchRate = _parseDoubleValue(json['matchRate'] ?? json['match_rate'] ?? 0);
    
    // Normalize rates to percentage format (0-100)
    if (likeRate <= 1.0) likeRate *= 100;
    if (matchRate <= 1.0) matchRate *= 100;
    
    return MatchStatsModel(
      totalSwipes: totalSwipes,
      totalLikes: totalLikes,
      totalPasses: totalPasses,
      totalMatches: totalMatches,
      likeRate: likeRate,
      matchRate: matchRate,
      swipesToday: _parseIntValue(json['swipesToday'] ?? json['swipes_today'] ?? 0),
      likesToday: _parseIntValue(json['likesToday'] ?? json['likes_today'] ?? 0),
      matchesToday: _parseIntValue(json['matchesToday'] ?? json['matches_today'] ?? 0),
      fatigueTriggered: json['fatigueTriggered'] ?? json['fatigue_triggered'] ?? false,
      swipesRemaining: _parseIntValue(json['swipesRemaining'] ?? json['swipes_remaining'] ?? 100),
      resetTime: _parseDateTime(json['resetTime'] ?? json['reset_time']),
      recentActivity: _parseRecentActivity(json['recentActivity'] ?? json['recent_activity']),
      fatigue: json['fatigue'] as Map<String, dynamic>?,
    );
  }
  
  // Helper methods for safe parsing
  static int _parseIntValue(dynamic value) {
    if (value is int) return value;
    if (value is double) return value.round();
    if (value is String) return int.tryParse(value) ?? 0;
    return 0;
  }
  
  static double _parseDoubleValue(dynamic value) {
    if (value is double) return value;
    if (value is int) return value.toDouble();
    if (value is String) return double.tryParse(value) ?? 0.0;
    return 0.0;
  }
  
  static DateTime? _parseDateTime(dynamic value) {
    if (value == null) return null;
    if (value is String) {
      try {
        return DateTime.parse(value);
      } catch (e) {
        return null;
      }
    }
    return null;
  }
  
  static List<Map<String, dynamic>>? _parseRecentActivity(dynamic value) {
    if (value == null) return null;
    if (value is List) {
      try {
        return List<Map<String, dynamic>>.from(value);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  Map<String, dynamic> toJson() {
    return {
      'totalSwipes': totalSwipes,
      'totalLikes': totalLikes,
      'totalPasses': totalPasses,
      'totalMatches': totalMatches,
      'likeRate': likeRate,
      'matchRate': matchRate,
      'swipesToday': swipesToday,
      'likesToday': likesToday,
      'matchesToday': matchesToday,
      'fatigueTriggered': fatigueTriggered,
      'swipesRemaining': swipesRemaining,
      'resetTime': resetTime?.toIso8601String(),
      'recentActivity': recentActivity,
      'fatigue': fatigue,
    };
  }
}
