// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'gamification_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GamificationDashboard _$GamificationDashboardFromJson(
  Map<String, dynamic> json,
) => GamificationDashboard(
  points: PointsInfo.fromJson(json['points'] as Map<String, dynamic>),
  swipes: SwipeStatus.fromJson(json['swipes'] as Map<String, dynamic>),
  streaks: StreakData.fromJson(json['streaks'] as Map<String, dynamic>),
  level: (json['level'] as num).toInt(),
  achievements:
      (json['achievements'] as List<dynamic>)
          .map((e) => Achievement.fromJson(e as Map<String, dynamic>))
          .toList(),
  weeklyProgress: WeeklyProgress.fromJson(
    json['weeklyProgress'] as Map<String, dynamic>,
  ),
  todaysSummary: TodaysSummary.fromJson(
    json['todaysSummary'] as Map<String, dynamic>,
  ),
);

Map<String, dynamic> _$GamificationDashboardToJson(
  GamificationDashboard instance,
) => <String, dynamic>{
  'points': instance.points,
  'swipes': instance.swipes,
  'streaks': instance.streaks,
  'level': instance.level,
  'achievements': instance.achievements,
  'weeklyProgress': instance.weeklyProgress,
  'todaysSummary': instance.todaysSummary,
};

PointsInfo _$PointsInfoFromJson(Map<String, dynamic> json) => PointsInfo(
  balance: (json['balance'] as num).toInt(),
  totalEarned: (json['totalEarned'] as num).toInt(),
  totalSpent: (json['totalSpent'] as num).toInt(),
  todayEarned: (json['todayEarned'] as num).toInt(),
  weeklyEarned: (json['weeklyEarned'] as num).toInt(),
  topSources:
      (json['topSources'] as List<dynamic>)
          .map((e) => PointsSource.fromJson(e as Map<String, dynamic>))
          .toList(),
);

Map<String, dynamic> _$PointsInfoToJson(PointsInfo instance) =>
    <String, dynamic>{
      'balance': instance.balance,
      'totalEarned': instance.totalEarned,
      'totalSpent': instance.totalSpent,
      'todayEarned': instance.todayEarned,
      'weeklyEarned': instance.weeklyEarned,
      'topSources': instance.topSources,
    };

PointsSource _$PointsSourceFromJson(Map<String, dynamic> json) => PointsSource(
  source: json['source'] as String,
  points: (json['points'] as num).toInt(),
  description: json['description'] as String,
);

Map<String, dynamic> _$PointsSourceToJson(PointsSource instance) =>
    <String, dynamic>{
      'source': instance.source,
      'points': instance.points,
      'description': instance.description,
    };

PointsTransaction _$PointsTransactionFromJson(Map<String, dynamic> json) =>
    PointsTransaction(
      id: json['id'] as String,
      type: json['type'] as String,
      amount: (json['amount'] as num).toInt(),
      source: json['source'] as String,
      description: json['description'] as String,
      timestamp: DateTime.parse(json['timestamp'] as String),
      metadata: json['metadata'] as Map<String, dynamic>?,
    );

Map<String, dynamic> _$PointsTransactionToJson(PointsTransaction instance) =>
    <String, dynamic>{
      'id': instance.id,
      'type': instance.type,
      'amount': instance.amount,
      'source': instance.source,
      'description': instance.description,
      'timestamp': instance.timestamp.toIso8601String(),
      'metadata': instance.metadata,
    };

SwipeStatus _$SwipeStatusFromJson(Map<String, dynamic> json) => SwipeStatus(
  dailySwipes: (json['dailySwipes'] as num).toInt(),
  maxDailySwipes: (json['maxDailySwipes'] as num).toInt(),
  emergencySwipes: (json['emergencySwipes'] as num).toInt(),
  nextRefresh:
      json['nextRefresh'] == null
          ? null
          : DateTime.parse(json['nextRefresh'] as String),
  canEarnEmergency: json['canEarnEmergency'] as bool,
);

Map<String, dynamic> _$SwipeStatusToJson(SwipeStatus instance) =>
    <String, dynamic>{
      'dailySwipes': instance.dailySwipes,
      'maxDailySwipes': instance.maxDailySwipes,
      'emergencySwipes': instance.emergencySwipes,
      'nextRefresh': instance.nextRefresh?.toIso8601String(),
      'canEarnEmergency': instance.canEarnEmergency,
    };

StreakData _$StreakDataFromJson(Map<String, dynamic> json) => StreakData(
  loginStreak: LoginStreak.fromJson(
    json['loginStreak'] as Map<String, dynamic>,
  ),
  challengeStreak: ChallengeStreak.fromJson(
    json['challengeStreak'] as Map<String, dynamic>,
  ),
  quizStreak: QuizStreak.fromJson(json['quizStreak'] as Map<String, dynamic>),
  milestones:
      (json['milestones'] as List<dynamic>)
          .map((e) => StreakMilestone.fromJson(e as Map<String, dynamic>))
          .toList(),
);

Map<String, dynamic> _$StreakDataToJson(StreakData instance) =>
    <String, dynamic>{
      'loginStreak': instance.loginStreak,
      'challengeStreak': instance.challengeStreak,
      'quizStreak': instance.quizStreak,
      'milestones': instance.milestones,
    };

LoginStreak _$LoginStreakFromJson(Map<String, dynamic> json) => LoginStreak(
  current: (json['current'] as num).toInt(),
  longest: (json['longest'] as num).toInt(),
  lastLogin:
      json['lastLogin'] == null
          ? null
          : DateTime.parse(json['lastLogin'] as String),
  rewardPoints: (json['rewardPoints'] as num).toInt(),
  canClaim: json['canClaim'] as bool,
);

Map<String, dynamic> _$LoginStreakToJson(LoginStreak instance) =>
    <String, dynamic>{
      'current': instance.current,
      'longest': instance.longest,
      'lastLogin': instance.lastLogin?.toIso8601String(),
      'rewardPoints': instance.rewardPoints,
      'canClaim': instance.canClaim,
    };

ChallengeStreak _$ChallengeStreakFromJson(Map<String, dynamic> json) =>
    ChallengeStreak(
      current: (json['current'] as num).toInt(),
      longest: (json['longest'] as num).toInt(),
      lastCompleted:
          json['lastCompleted'] == null
              ? null
              : DateTime.parse(json['lastCompleted'] as String),
      bonusMultiplier: (json['bonusMultiplier'] as num).toInt(),
    );

Map<String, dynamic> _$ChallengeStreakToJson(ChallengeStreak instance) =>
    <String, dynamic>{
      'current': instance.current,
      'longest': instance.longest,
      'lastCompleted': instance.lastCompleted?.toIso8601String(),
      'bonusMultiplier': instance.bonusMultiplier,
    };

QuizStreak _$QuizStreakFromJson(Map<String, dynamic> json) => QuizStreak(
  current: (json['current'] as num).toInt(),
  longest: (json['longest'] as num).toInt(),
  lastCompleted:
      json['lastCompleted'] == null
          ? null
          : DateTime.parse(json['lastCompleted'] as String),
  bonusPoints: (json['bonusPoints'] as num).toInt(),
  milestones:
      (json['milestones'] as List<dynamic>)
          .map((e) => StreakMilestone.fromJson(e as Map<String, dynamic>))
          .toList(),
);

Map<String, dynamic> _$QuizStreakToJson(QuizStreak instance) =>
    <String, dynamic>{
      'current': instance.current,
      'longest': instance.longest,
      'lastCompleted': instance.lastCompleted?.toIso8601String(),
      'bonusPoints': instance.bonusPoints,
      'milestones': instance.milestones,
    };

StreakMilestone _$StreakMilestoneFromJson(Map<String, dynamic> json) =>
    StreakMilestone(
      days: (json['days'] as num).toInt(),
      rewardPoints: (json['rewardPoints'] as num).toInt(),
      title: json['title'] as String,
      description: json['description'] as String,
      achieved: json['achieved'] as bool,
      achievedAt:
          json['achievedAt'] == null
              ? null
              : DateTime.parse(json['achievedAt'] as String),
    );

Map<String, dynamic> _$StreakMilestoneToJson(StreakMilestone instance) =>
    <String, dynamic>{
      'days': instance.days,
      'rewardPoints': instance.rewardPoints,
      'title': instance.title,
      'description': instance.description,
      'achieved': instance.achieved,
      'achievedAt': instance.achievedAt?.toIso8601String(),
    };

Achievement _$AchievementFromJson(Map<String, dynamic> json) => Achievement(
  id: json['id'] as String,
  name: json['name'] as String,
  description: json['description'] as String,
  category: json['category'] as String,
  points: (json['points'] as num).toInt(),
  iconUrl: json['iconUrl'] as String,
  unlocked: json['unlocked'] as bool,
  unlockedAt:
      json['unlockedAt'] == null
          ? null
          : DateTime.parse(json['unlockedAt'] as String),
  progress:
      json['progress'] == null
          ? null
          : AchievementProgress.fromJson(
            json['progress'] as Map<String, dynamic>,
          ),
);

Map<String, dynamic> _$AchievementToJson(Achievement instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'description': instance.description,
      'category': instance.category,
      'points': instance.points,
      'iconUrl': instance.iconUrl,
      'unlocked': instance.unlocked,
      'unlockedAt': instance.unlockedAt?.toIso8601String(),
      'progress': instance.progress,
    };

AchievementProgress _$AchievementProgressFromJson(Map<String, dynamic> json) =>
    AchievementProgress(
      current: (json['current'] as num).toInt(),
      target: (json['target'] as num).toInt(),
      percentage: (json['percentage'] as num).toDouble(),
    );

Map<String, dynamic> _$AchievementProgressToJson(
  AchievementProgress instance,
) => <String, dynamic>{
  'current': instance.current,
  'target': instance.target,
  'percentage': instance.percentage,
};

WeeklyProgress _$WeeklyProgressFromJson(Map<String, dynamic> json) =>
    WeeklyProgress(
      pointsEarned: (json['pointsEarned'] as num).toInt(),
      challengesCompleted: (json['challengesCompleted'] as num).toInt(),
      streakDays: (json['streakDays'] as num).toInt(),
      dailyActivities:
          (json['dailyActivities'] as List<dynamic>)
              .map((e) => DailyActivity.fromJson(e as Map<String, dynamic>))
              .toList(),
    );

Map<String, dynamic> _$WeeklyProgressToJson(WeeklyProgress instance) =>
    <String, dynamic>{
      'pointsEarned': instance.pointsEarned,
      'challengesCompleted': instance.challengesCompleted,
      'streakDays': instance.streakDays,
      'dailyActivities': instance.dailyActivities,
    };

DailyActivity _$DailyActivityFromJson(Map<String, dynamic> json) =>
    DailyActivity(
      date: DateTime.parse(json['date'] as String),
      points: (json['points'] as num).toInt(),
      challenges: (json['challenges'] as num).toInt(),
      loginReward: json['loginReward'] as bool,
    );

Map<String, dynamic> _$DailyActivityToJson(DailyActivity instance) =>
    <String, dynamic>{
      'date': instance.date.toIso8601String(),
      'points': instance.points,
      'challenges': instance.challenges,
      'loginReward': instance.loginReward,
    };

TodaysSummary _$TodaysSummaryFromJson(Map<String, dynamic> json) =>
    TodaysSummary(
      pointsEarned: (json['pointsEarned'] as num).toInt(),
      challengesCompleted: (json['challengesCompleted'] as num).toInt(),
      swipesUsed: (json['swipesUsed'] as num).toInt(),
      loginRewardClaimed: json['loginRewardClaimed'] as bool,
      quizCompleted: json['quizCompleted'] as bool,
    );

Map<String, dynamic> _$TodaysSummaryToJson(TodaysSummary instance) =>
    <String, dynamic>{
      'pointsEarned': instance.pointsEarned,
      'challengesCompleted': instance.challengesCompleted,
      'swipesUsed': instance.swipesUsed,
      'loginRewardClaimed': instance.loginRewardClaimed,
      'quizCompleted': instance.quizCompleted,
    };
