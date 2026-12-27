// Gamification Models
// Core data structures for the gamification system

import 'package:json_annotation/json_annotation.dart';

part 'gamification_models.g.dart';

// Main Dashboard Model
@JsonSerializable()
class GamificationDashboard {
  final PointsInfo points;
  final SwipeStatus swipes;
  final StreakData streaks;
  final int level;
  final List<Achievement> achievements;
  final WeeklyProgress weeklyProgress;
  final TodaysSummary todaysSummary;

  const GamificationDashboard({
    required this.points,
    required this.swipes,
    required this.streaks,
    required this.level,
    required this.achievements,
    required this.weeklyProgress,
    required this.todaysSummary,
  });

  factory GamificationDashboard.fromJson(Map<String, dynamic> json) =>
      _$GamificationDashboardFromJson(json);

  Map<String, dynamic> toJson() => _$GamificationDashboardToJson(this);
}

// Points System Models
@JsonSerializable()
class PointsInfo {
  final int balance;
  final int totalEarned;
  final int totalSpent;
  final int todayEarned;
  final int weeklyEarned;
  final List<PointsSource> topSources;

  const PointsInfo({
    required this.balance,
    required this.totalEarned,
    required this.totalSpent,
    required this.todayEarned,
    required this.weeklyEarned,
    required this.topSources,
  });

  factory PointsInfo.fromJson(Map<String, dynamic> json) =>
      _$PointsInfoFromJson(json);

  Map<String, dynamic> toJson() => _$PointsInfoToJson(this);
}

@JsonSerializable()
class PointsSource {
  final String source;
  final int points;
  final String description;

  const PointsSource({
    required this.source,
    required this.points,
    required this.description,
  });

  factory PointsSource.fromJson(Map<String, dynamic> json) =>
      _$PointsSourceFromJson(json);

  Map<String, dynamic> toJson() => _$PointsSourceToJson(this);
}

@JsonSerializable()
class PointsTransaction {
  final String id;
  final String type; // earned, spent
  final int amount;
  final String source;
  final String description;
  final DateTime timestamp;
  final Map<String, dynamic>? metadata;

  const PointsTransaction({
    required this.id,
    required this.type,
    required this.amount,
    required this.source,
    required this.description,
    required this.timestamp,
    this.metadata,
  });

  factory PointsTransaction.fromJson(Map<String, dynamic> json) =>
      _$PointsTransactionFromJson(json);

  Map<String, dynamic> toJson() => _$PointsTransactionToJson(this);
}

// Swipe System Models
@JsonSerializable()
class SwipeStatus {
  final int dailySwipes;
  final int maxDailySwipes;
  final int emergencySwipes;
  final DateTime? nextRefresh;
  final bool canEarnEmergency;

  const SwipeStatus({
    required this.dailySwipes,
    required this.maxDailySwipes,
    required this.emergencySwipes,
    this.nextRefresh,
    required this.canEarnEmergency,
  });

  factory SwipeStatus.fromJson(Map<String, dynamic> json) =>
      _$SwipeStatusFromJson(json);

  Map<String, dynamic> toJson() => _$SwipeStatusToJson(this);
}

// Streak System Models
@JsonSerializable()
class StreakData {
  final LoginStreak loginStreak;
  final ChallengeStreak challengeStreak;
  final QuizStreak quizStreak;
  final List<StreakMilestone> milestones;

  const StreakData({
    required this.loginStreak,
    required this.challengeStreak,
    required this.quizStreak,
    required this.milestones,
  });

  factory StreakData.fromJson(Map<String, dynamic> json) =>
      _$StreakDataFromJson(json);

  Map<String, dynamic> toJson() => _$StreakDataToJson(this);
}

@JsonSerializable()
class LoginStreak {
  final int current;
  final int longest;
  final DateTime? lastLogin;
  final int rewardPoints;
  final bool canClaim;

  const LoginStreak({
    required this.current,
    required this.longest,
    this.lastLogin,
    required this.rewardPoints,
    required this.canClaim,
  });

  factory LoginStreak.fromJson(Map<String, dynamic> json) =>
      _$LoginStreakFromJson(json);

  Map<String, dynamic> toJson() => _$LoginStreakToJson(this);
}

@JsonSerializable()
class ChallengeStreak {
  final int current;
  final int longest;
  final DateTime? lastCompleted;
  final int bonusMultiplier;

  const ChallengeStreak({
    required this.current,
    required this.longest,
    this.lastCompleted,
    required this.bonusMultiplier,
  });

  factory ChallengeStreak.fromJson(Map<String, dynamic> json) =>
      _$ChallengeStreakFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeStreakToJson(this);
}

@JsonSerializable()
class QuizStreak {
  final int current;
  final int longest;
  final DateTime? lastCompleted;
  final int bonusPoints;
  final List<StreakMilestone> milestones;

  const QuizStreak({
    required this.current,
    required this.longest,
    this.lastCompleted,
    required this.bonusPoints,
    required this.milestones,
  });

  factory QuizStreak.fromJson(Map<String, dynamic> json) =>
      _$QuizStreakFromJson(json);

  Map<String, dynamic> toJson() => _$QuizStreakToJson(this);
}

@JsonSerializable()
class StreakMilestone {
  final int days;
  final int rewardPoints;
  final String title;
  final String description;
  final bool achieved;
  final DateTime? achievedAt;

  const StreakMilestone({
    required this.days,
    required this.rewardPoints,
    required this.title,
    required this.description,
    required this.achieved,
    this.achievedAt,
  });

  factory StreakMilestone.fromJson(Map<String, dynamic> json) =>
      _$StreakMilestoneFromJson(json);

  Map<String, dynamic> toJson() => _$StreakMilestoneToJson(this);
}

// Achievement System Models
@JsonSerializable()
class Achievement {
  final String id;
  final String name;
  final String description;
  final String category;
  final int points;
  final String iconUrl;
  final bool unlocked;
  final DateTime? unlockedAt;
  final AchievementProgress? progress;

  const Achievement({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.points,
    required this.iconUrl,
    required this.unlocked,
    this.unlockedAt,
    this.progress,
  });

  factory Achievement.fromJson(Map<String, dynamic> json) =>
      _$AchievementFromJson(json);

  Map<String, dynamic> toJson() => _$AchievementToJson(this);
}

@JsonSerializable()
class AchievementProgress {
  final int current;
  final int target;
  final double percentage;

  const AchievementProgress({
    required this.current,
    required this.target,
    required this.percentage,
  });

  factory AchievementProgress.fromJson(Map<String, dynamic> json) =>
      _$AchievementProgressFromJson(json);

  Map<String, dynamic> toJson() => _$AchievementProgressToJson(this);
}

// Progress Tracking Models
@JsonSerializable()
class WeeklyProgress {
  final int pointsEarned;
  final int challengesCompleted;
  final int streakDays;
  final List<DailyActivity> dailyActivities;

  const WeeklyProgress({
    required this.pointsEarned,
    required this.challengesCompleted,
    required this.streakDays,
    required this.dailyActivities,
  });

  factory WeeklyProgress.fromJson(Map<String, dynamic> json) =>
      _$WeeklyProgressFromJson(json);

  Map<String, dynamic> toJson() => _$WeeklyProgressToJson(this);
}

@JsonSerializable()
class DailyActivity {
  final DateTime date;
  final int points;
  final int challenges;
  final bool loginReward;

  const DailyActivity({
    required this.date,
    required this.points,
    required this.challenges,
    required this.loginReward,
  });

  factory DailyActivity.fromJson(Map<String, dynamic> json) =>
      _$DailyActivityFromJson(json);

  Map<String, dynamic> toJson() => _$DailyActivityToJson(this);
}

@JsonSerializable()
class TodaysSummary {
  final int pointsEarned;
  final int challengesCompleted;
  final int swipesUsed;
  final bool loginRewardClaimed;
  final bool quizCompleted;

  const TodaysSummary({
    required this.pointsEarned,
    required this.challengesCompleted,
    required this.swipesUsed,
    required this.loginRewardClaimed,
    required this.quizCompleted,
  });

  factory TodaysSummary.fromJson(Map<String, dynamic> json) =>
      _$TodaysSummaryFromJson(json);

  Map<String, dynamic> toJson() => _$TodaysSummaryToJson(this);
}