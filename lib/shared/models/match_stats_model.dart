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
  });

  factory MatchStatsModel.fromJson(Map<String, dynamic> json) {
    return MatchStatsModel(
      totalSwipes: json['totalSwipes'] ?? 0,
      totalLikes: json['totalLikes'] ?? 0,
      totalPasses: json['totalPasses'] ?? 0,
      totalMatches: json['totalMatches'] ?? 0,
      likeRate: (json['likeRate'] ?? 0.0).toDouble(),
      matchRate: (json['matchRate'] ?? 0.0).toDouble(),
      swipesToday: json['swipesToday'] ?? 0,
      likesToday: json['likesToday'] ?? 0,
      matchesToday: json['matchesToday'] ?? 0,
      fatigueTriggered: json['fatigueTriggered'] ?? false,
      swipesRemaining: json['swipesRemaining'] ?? 0,
      resetTime: json['resetTime'] != null 
          ? DateTime.parse(json['resetTime']) 
          : null,
    );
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
    };
  }
}
