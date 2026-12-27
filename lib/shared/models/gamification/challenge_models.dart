// Challenge System Models
// Data structures for challenges, progress tracking, and rewards

import 'package:json_annotation/json_annotation.dart';
import 'gamification_models.dart';

part 'challenge_models.g.dart';

// Challenge Types Enum
enum ChallengeType {
  @JsonValue('daily')
  daily,
  @JsonValue('weekly')
  weekly,
  @JsonValue('special')
  special,
  @JsonValue('milestone')
  milestone,
}

enum ChallengeDifficulty {
  @JsonValue('easy')
  easy,
  @JsonValue('medium')
  medium,
  @JsonValue('hard')
  hard,
  @JsonValue('expert')
  expert,
}

enum ChallengeStatus {
  @JsonValue('available')
  available,
  @JsonValue('in_progress')
  inProgress,
  @JsonValue('completed')
  completed,
  @JsonValue('expired')
  expired,
  @JsonValue('locked')
  locked,
}

// Main Challenge Model
@JsonSerializable()
class Challenge {
  final String id;
  final ChallengeType type;
  final String name;
  final String description;
  final String category;
  final ChallengeDifficulty difficulty;
  final int points;
  final ChallengeProgress progress;
  final ChallengeStatus status;
  final DateTime expiresAt;
  final ChallengeRequirements requirements;
  final List<String> hints;
  final ChallengeReward reward;
  final Map<String, dynamic>? metadata;

  const Challenge({
    required this.id,
    required this.type,
    required this.name,
    required this.description,
    required this.category,
    required this.difficulty,
    required this.points,
    required this.progress,
    required this.status,
    required this.expiresAt,
    required this.requirements,
    required this.hints,
    required this.reward,
    this.metadata,
  });

  factory Challenge.fromJson(Map<String, dynamic> json) =>
      _$ChallengeFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeToJson(this);

  bool get isCompleted => status == ChallengeStatus.completed;
  bool get isExpired => DateTime.now().isAfter(expiresAt);
  bool get isAvailable => status == ChallengeStatus.available && !isExpired;
}

// Challenge Progress Model
@JsonSerializable()
class ChallengeProgress {
  final int current;
  final int target;
  final double percentage;
  final DateTime? startedAt;
  final DateTime? lastUpdated;
  final List<ChallengeStep> steps;

  const ChallengeProgress({
    required this.current,
    required this.target,
    required this.percentage,
    this.startedAt,
    this.lastUpdated,
    required this.steps,
  });

  factory ChallengeProgress.fromJson(Map<String, dynamic> json) =>
      _$ChallengeProgressFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeProgressToJson(this);

  bool get isCompleted => current >= target;
}

@JsonSerializable()
class ChallengeStep {
  final String id;
  final String description;
  final bool completed;
  final DateTime? completedAt;
  final int order;

  const ChallengeStep({
    required this.id,
    required this.description,
    required this.completed,
    this.completedAt,
    required this.order,
  });

  factory ChallengeStep.fromJson(Map<String, dynamic> json) =>
      _$ChallengeStepFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeStepToJson(this);
}

// Challenge Requirements Model
@JsonSerializable()
class ChallengeRequirements {
  final int? minLevel;
  final List<String>? requiredAchievements;
  final List<String>? requiredModes;
  final int? minStreak;
  final Map<String, dynamic>? customRequirements;

  const ChallengeRequirements({
    this.minLevel,
    this.requiredAchievements,
    this.requiredModes,
    this.minStreak,
    this.customRequirements,
  });

  factory ChallengeRequirements.fromJson(Map<String, dynamic> json) =>
      _$ChallengeRequirementsFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeRequirementsToJson(this);
}

// Challenge Reward Model
@JsonSerializable()
class ChallengeReward {
  final int points;
  final int? emergencySwipes;
  final List<String>? achievements;
  final Map<String, dynamic>? bonusRewards;

  const ChallengeReward({
    required this.points,
    this.emergencySwipes,
    this.achievements,
    this.bonusRewards,
  });

  factory ChallengeReward.fromJson(Map<String, dynamic> json) =>
      _$ChallengeRewardFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeRewardToJson(this);
}

// Challenge Categories
@JsonSerializable()
class ChallengeCategory {
  final String id;
  final String name;
  final String description;
  final String iconUrl;
  final int totalChallenges;
  final int completedChallenges;

  const ChallengeCategory({
    required this.id,
    required this.name,
    required this.description,
    required this.iconUrl,
    required this.totalChallenges,
    required this.completedChallenges,
  });

  factory ChallengeCategory.fromJson(Map<String, dynamic> json) =>
      _$ChallengeCategoryFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeCategoryToJson(this);

  double get completionPercentage => 
      totalChallenges > 0 ? (completedChallenges / totalChallenges) * 100 : 0;
}

// Challenge Generation Request
@JsonSerializable()
class ChallengeGenerationRequest {
  final ChallengeType type;
  final String? category;
  final ChallengeDifficulty? difficulty;
  final int count;
  final Map<String, dynamic>? userPreferences;

  const ChallengeGenerationRequest({
    required this.type,
    this.category,
    this.difficulty,
    required this.count,
    this.userPreferences,
  });

  factory ChallengeGenerationRequest.fromJson(Map<String, dynamic> json) =>
      _$ChallengeGenerationRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeGenerationRequestToJson(this);
}

// Challenge Completion Response
@JsonSerializable()
class ChallengeCompletionResponse {
  final String challengeId;
  final bool success;
  final ChallengeReward reward;
  final int newPoints;
  final List<Achievement>? unlockedAchievements;
  final StreakBonus? streakBonus;

  const ChallengeCompletionResponse({
    required this.challengeId,
    required this.success,
    required this.reward,
    required this.newPoints,
    this.unlockedAchievements,
    this.streakBonus,
  });

  factory ChallengeCompletionResponse.fromJson(Map<String, dynamic> json) =>
      _$ChallengeCompletionResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeCompletionResponseToJson(this);
}

@JsonSerializable()
class StreakBonus {
  final int streakDays;
  final int bonusPoints;
  final double multiplier;

  const StreakBonus({
    required this.streakDays,
    required this.bonusPoints,
    required this.multiplier,
  });

  factory StreakBonus.fromJson(Map<String, dynamic> json) =>
      _$StreakBonusFromJson(json);

  Map<String, dynamic> toJson() => _$StreakBonusToJson(this);
}

// Challenge Statistics
@JsonSerializable()
class ChallengeStatistics {
  final int totalChallenges;
  final int completedChallenges;
  final int activeChallenges;
  final int expiredChallenges;
  final double completionRate;
  final int totalPointsEarned;
  final Map<String, int> categoryStats;
  final Map<String, int> difficultyStats;

  const ChallengeStatistics({
    required this.totalChallenges,
    required this.completedChallenges,
    required this.activeChallenges,
    required this.expiredChallenges,
    required this.completionRate,
    required this.totalPointsEarned,
    required this.categoryStats,
    required this.difficultyStats,
  });

  factory ChallengeStatistics.fromJson(Map<String, dynamic> json) =>
      _$ChallengeStatisticsFromJson(json);

  Map<String, dynamic> toJson() => _$ChallengeStatisticsToJson(this);
}