// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'challenge_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Challenge _$ChallengeFromJson(Map<String, dynamic> json) => Challenge(
  id: json['id'] as String,
  type: $enumDecode(_$ChallengeTypeEnumMap, json['type']),
  name: json['name'] as String,
  description: json['description'] as String,
  category: json['category'] as String,
  difficulty: $enumDecode(_$ChallengeDifficultyEnumMap, json['difficulty']),
  points: (json['points'] as num).toInt(),
  progress: ChallengeProgress.fromJson(
    json['progress'] as Map<String, dynamic>,
  ),
  status: $enumDecode(_$ChallengeStatusEnumMap, json['status']),
  expiresAt: DateTime.parse(json['expiresAt'] as String),
  requirements: ChallengeRequirements.fromJson(
    json['requirements'] as Map<String, dynamic>,
  ),
  hints: (json['hints'] as List<dynamic>).map((e) => e as String).toList(),
  reward: ChallengeReward.fromJson(json['reward'] as Map<String, dynamic>),
  metadata: json['metadata'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$ChallengeToJson(Challenge instance) => <String, dynamic>{
  'id': instance.id,
  'type': _$ChallengeTypeEnumMap[instance.type]!,
  'name': instance.name,
  'description': instance.description,
  'category': instance.category,
  'difficulty': _$ChallengeDifficultyEnumMap[instance.difficulty]!,
  'points': instance.points,
  'progress': instance.progress,
  'status': _$ChallengeStatusEnumMap[instance.status]!,
  'expiresAt': instance.expiresAt.toIso8601String(),
  'requirements': instance.requirements,
  'hints': instance.hints,
  'reward': instance.reward,
  'metadata': instance.metadata,
};

const _$ChallengeTypeEnumMap = {
  ChallengeType.daily: 'daily',
  ChallengeType.weekly: 'weekly',
  ChallengeType.special: 'special',
  ChallengeType.milestone: 'milestone',
};

const _$ChallengeDifficultyEnumMap = {
  ChallengeDifficulty.easy: 'easy',
  ChallengeDifficulty.medium: 'medium',
  ChallengeDifficulty.hard: 'hard',
  ChallengeDifficulty.expert: 'expert',
};

const _$ChallengeStatusEnumMap = {
  ChallengeStatus.available: 'available',
  ChallengeStatus.inProgress: 'in_progress',
  ChallengeStatus.completed: 'completed',
  ChallengeStatus.expired: 'expired',
  ChallengeStatus.locked: 'locked',
};

ChallengeProgress _$ChallengeProgressFromJson(Map<String, dynamic> json) =>
    ChallengeProgress(
      current: (json['current'] as num).toInt(),
      target: (json['target'] as num).toInt(),
      percentage: (json['percentage'] as num).toDouble(),
      startedAt:
          json['startedAt'] == null
              ? null
              : DateTime.parse(json['startedAt'] as String),
      lastUpdated:
          json['lastUpdated'] == null
              ? null
              : DateTime.parse(json['lastUpdated'] as String),
      steps:
          (json['steps'] as List<dynamic>)
              .map((e) => ChallengeStep.fromJson(e as Map<String, dynamic>))
              .toList(),
    );

Map<String, dynamic> _$ChallengeProgressToJson(ChallengeProgress instance) =>
    <String, dynamic>{
      'current': instance.current,
      'target': instance.target,
      'percentage': instance.percentage,
      'startedAt': instance.startedAt?.toIso8601String(),
      'lastUpdated': instance.lastUpdated?.toIso8601String(),
      'steps': instance.steps,
    };

ChallengeStep _$ChallengeStepFromJson(Map<String, dynamic> json) =>
    ChallengeStep(
      id: json['id'] as String,
      description: json['description'] as String,
      completed: json['completed'] as bool,
      completedAt:
          json['completedAt'] == null
              ? null
              : DateTime.parse(json['completedAt'] as String),
      order: (json['order'] as num).toInt(),
    );

Map<String, dynamic> _$ChallengeStepToJson(ChallengeStep instance) =>
    <String, dynamic>{
      'id': instance.id,
      'description': instance.description,
      'completed': instance.completed,
      'completedAt': instance.completedAt?.toIso8601String(),
      'order': instance.order,
    };

ChallengeRequirements _$ChallengeRequirementsFromJson(
  Map<String, dynamic> json,
) => ChallengeRequirements(
  minLevel: (json['minLevel'] as num?)?.toInt(),
  requiredAchievements:
      (json['requiredAchievements'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
  requiredModes:
      (json['requiredModes'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
  minStreak: (json['minStreak'] as num?)?.toInt(),
  customRequirements: json['customRequirements'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$ChallengeRequirementsToJson(
  ChallengeRequirements instance,
) => <String, dynamic>{
  'minLevel': instance.minLevel,
  'requiredAchievements': instance.requiredAchievements,
  'requiredModes': instance.requiredModes,
  'minStreak': instance.minStreak,
  'customRequirements': instance.customRequirements,
};

ChallengeReward _$ChallengeRewardFromJson(Map<String, dynamic> json) =>
    ChallengeReward(
      points: (json['points'] as num).toInt(),
      emergencySwipes: (json['emergencySwipes'] as num?)?.toInt(),
      achievements:
          (json['achievements'] as List<dynamic>?)
              ?.map((e) => e as String)
              .toList(),
      bonusRewards: json['bonusRewards'] as Map<String, dynamic>?,
    );

Map<String, dynamic> _$ChallengeRewardToJson(ChallengeReward instance) =>
    <String, dynamic>{
      'points': instance.points,
      'emergencySwipes': instance.emergencySwipes,
      'achievements': instance.achievements,
      'bonusRewards': instance.bonusRewards,
    };

ChallengeCategory _$ChallengeCategoryFromJson(Map<String, dynamic> json) =>
    ChallengeCategory(
      id: json['id'] as String,
      name: json['name'] as String,
      description: json['description'] as String,
      iconUrl: json['iconUrl'] as String,
      totalChallenges: (json['totalChallenges'] as num).toInt(),
      completedChallenges: (json['completedChallenges'] as num).toInt(),
    );

Map<String, dynamic> _$ChallengeCategoryToJson(ChallengeCategory instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'description': instance.description,
      'iconUrl': instance.iconUrl,
      'totalChallenges': instance.totalChallenges,
      'completedChallenges': instance.completedChallenges,
    };

ChallengeGenerationRequest _$ChallengeGenerationRequestFromJson(
  Map<String, dynamic> json,
) => ChallengeGenerationRequest(
  type: $enumDecode(_$ChallengeTypeEnumMap, json['type']),
  category: json['category'] as String?,
  difficulty: $enumDecodeNullable(
    _$ChallengeDifficultyEnumMap,
    json['difficulty'],
  ),
  count: (json['count'] as num).toInt(),
  userPreferences: json['userPreferences'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$ChallengeGenerationRequestToJson(
  ChallengeGenerationRequest instance,
) => <String, dynamic>{
  'type': _$ChallengeTypeEnumMap[instance.type]!,
  'category': instance.category,
  'difficulty': _$ChallengeDifficultyEnumMap[instance.difficulty],
  'count': instance.count,
  'userPreferences': instance.userPreferences,
};

ChallengeCompletionResponse _$ChallengeCompletionResponseFromJson(
  Map<String, dynamic> json,
) => ChallengeCompletionResponse(
  challengeId: json['challengeId'] as String,
  success: json['success'] as bool,
  reward: ChallengeReward.fromJson(json['reward'] as Map<String, dynamic>),
  newPoints: (json['newPoints'] as num).toInt(),
  unlockedAchievements:
      (json['unlockedAchievements'] as List<dynamic>?)
          ?.map((e) => Achievement.fromJson(e as Map<String, dynamic>))
          .toList(),
  streakBonus:
      json['streakBonus'] == null
          ? null
          : StreakBonus.fromJson(json['streakBonus'] as Map<String, dynamic>),
);

Map<String, dynamic> _$ChallengeCompletionResponseToJson(
  ChallengeCompletionResponse instance,
) => <String, dynamic>{
  'challengeId': instance.challengeId,
  'success': instance.success,
  'reward': instance.reward,
  'newPoints': instance.newPoints,
  'unlockedAchievements': instance.unlockedAchievements,
  'streakBonus': instance.streakBonus,
};

StreakBonus _$StreakBonusFromJson(Map<String, dynamic> json) => StreakBonus(
  streakDays: (json['streakDays'] as num).toInt(),
  bonusPoints: (json['bonusPoints'] as num).toInt(),
  multiplier: (json['multiplier'] as num).toDouble(),
);

Map<String, dynamic> _$StreakBonusToJson(StreakBonus instance) =>
    <String, dynamic>{
      'streakDays': instance.streakDays,
      'bonusPoints': instance.bonusPoints,
      'multiplier': instance.multiplier,
    };

ChallengeStatistics _$ChallengeStatisticsFromJson(Map<String, dynamic> json) =>
    ChallengeStatistics(
      totalChallenges: (json['totalChallenges'] as num).toInt(),
      completedChallenges: (json['completedChallenges'] as num).toInt(),
      activeChallenges: (json['activeChallenges'] as num).toInt(),
      expiredChallenges: (json['expiredChallenges'] as num).toInt(),
      completionRate: (json['completionRate'] as num).toDouble(),
      totalPointsEarned: (json['totalPointsEarned'] as num).toInt(),
      categoryStats: Map<String, int>.from(json['categoryStats'] as Map),
      difficultyStats: Map<String, int>.from(json['difficultyStats'] as Map),
    );

Map<String, dynamic> _$ChallengeStatisticsToJson(
  ChallengeStatistics instance,
) => <String, dynamic>{
  'totalChallenges': instance.totalChallenges,
  'completedChallenges': instance.completedChallenges,
  'activeChallenges': instance.activeChallenges,
  'expiredChallenges': instance.expiredChallenges,
  'completionRate': instance.completionRate,
  'totalPointsEarned': instance.totalPointsEarned,
  'categoryStats': instance.categoryStats,
  'difficultyStats': instance.difficultyStats,
};
