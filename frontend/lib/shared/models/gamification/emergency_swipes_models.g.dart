// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'emergency_swipes_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EmergencySwipeOptions _$EmergencySwipeOptionsFromJson(
  Map<String, dynamic> json,
) => EmergencySwipeOptions(
  watchAd: WatchAdOption.fromJson(json['watchAd'] as Map<String, dynamic>),
  miniChallenge: MiniChallengeOption.fromJson(
    json['miniChallenge'] as Map<String, dynamic>,
  ),
  contentUpload: ContentUploadOption.fromJson(
    json['contentUpload'] as Map<String, dynamic>,
  ),
  referral: ReferralOption.fromJson(json['referral'] as Map<String, dynamic>),
  pointsPurchase: PointsPurchaseOption.fromJson(
    json['pointsPurchase'] as Map<String, dynamic>,
  ),
);

Map<String, dynamic> _$EmergencySwipeOptionsToJson(
  EmergencySwipeOptions instance,
) => <String, dynamic>{
  'watchAd': instance.watchAd,
  'miniChallenge': instance.miniChallenge,
  'contentUpload': instance.contentUpload,
  'referral': instance.referral,
  'pointsPurchase': instance.pointsPurchase,
};

WatchAdOption _$WatchAdOptionFromJson(Map<String, dynamic> json) =>
    WatchAdOption(
      available: json['available'] as bool,
      swipesReward: (json['swipesReward'] as num).toInt(),
      maxDailyAds: (json['maxDailyAds'] as num).toInt(),
      adsWatchedToday: (json['adsWatchedToday'] as num).toInt(),
      cooldownRemaining:
          json['cooldownRemaining'] == null
              ? null
              : Duration(
                microseconds: (json['cooldownRemaining'] as num).toInt(),
              ),
      adProvider: json['adProvider'] as String,
    );

Map<String, dynamic> _$WatchAdOptionToJson(WatchAdOption instance) =>
    <String, dynamic>{
      'available': instance.available,
      'swipesReward': instance.swipesReward,
      'maxDailyAds': instance.maxDailyAds,
      'adsWatchedToday': instance.adsWatchedToday,
      'cooldownRemaining': instance.cooldownRemaining?.inMicroseconds,
      'adProvider': instance.adProvider,
    };

MiniChallengeOption _$MiniChallengeOptionFromJson(Map<String, dynamic> json) =>
    MiniChallengeOption(
      available: json['available'] as bool,
      challenges:
          (json['challenges'] as List<dynamic>)
              .map((e) => MiniChallenge.fromJson(e as Map<String, dynamic>))
              .toList(),
      maxDailyChallenges: (json['maxDailyChallenges'] as num).toInt(),
      challengesCompletedToday:
          (json['challengesCompletedToday'] as num).toInt(),
    );

Map<String, dynamic> _$MiniChallengeOptionToJson(
  MiniChallengeOption instance,
) => <String, dynamic>{
  'available': instance.available,
  'challenges': instance.challenges,
  'maxDailyChallenges': instance.maxDailyChallenges,
  'challengesCompletedToday': instance.challengesCompletedToday,
};

MiniChallenge _$MiniChallengeFromJson(Map<String, dynamic> json) =>
    MiniChallenge(
      id: json['id'] as String,
      type: json['type'] as String,
      question: json['question'] as String,
      options:
          (json['options'] as List<dynamic>).map((e) => e as String).toList(),
      swipesReward: (json['swipesReward'] as num).toInt(),
      timeLimit: (json['timeLimit'] as num).toInt(),
      hint: json['hint'] as String?,
    );

Map<String, dynamic> _$MiniChallengeToJson(MiniChallenge instance) =>
    <String, dynamic>{
      'id': instance.id,
      'type': instance.type,
      'question': instance.question,
      'options': instance.options,
      'swipesReward': instance.swipesReward,
      'timeLimit': instance.timeLimit,
      'hint': instance.hint,
    };

ContentUploadOption _$ContentUploadOptionFromJson(Map<String, dynamic> json) =>
    ContentUploadOption(
      available: json['available'] as bool,
      allowedTypes:
          (json['allowedTypes'] as List<dynamic>)
              .map((e) => ContentUploadType.fromJson(e as Map<String, dynamic>))
              .toList(),
      maxDailyUploads: (json['maxDailyUploads'] as num).toInt(),
      uploadsToday: (json['uploadsToday'] as num).toInt(),
      rewards: ContentUploadRewards.fromJson(
        json['rewards'] as Map<String, dynamic>,
      ),
    );

Map<String, dynamic> _$ContentUploadOptionToJson(
  ContentUploadOption instance,
) => <String, dynamic>{
  'available': instance.available,
  'allowedTypes': instance.allowedTypes,
  'maxDailyUploads': instance.maxDailyUploads,
  'uploadsToday': instance.uploadsToday,
  'rewards': instance.rewards,
};

ContentUploadType _$ContentUploadTypeFromJson(Map<String, dynamic> json) =>
    ContentUploadType(
      type: json['type'] as String,
      swipesReward: (json['swipesReward'] as num).toInt(),
      requirements:
          (json['requirements'] as List<dynamic>)
              .map((e) => e as String)
              .toList(),
      maxSize: (json['maxSize'] as num).toInt(),
    );

Map<String, dynamic> _$ContentUploadTypeToJson(ContentUploadType instance) =>
    <String, dynamic>{
      'type': instance.type,
      'swipesReward': instance.swipesReward,
      'requirements': instance.requirements,
      'maxSize': instance.maxSize,
    };

ContentUploadRewards _$ContentUploadRewardsFromJson(
  Map<String, dynamic> json,
) => ContentUploadRewards(
  photoUpload: (json['photoUpload'] as num).toInt(),
  videoUpload: (json['videoUpload'] as num).toInt(),
  storyUpload: (json['storyUpload'] as num).toInt(),
  qualityBonus: (json['qualityBonus'] as num).toInt(),
);

Map<String, dynamic> _$ContentUploadRewardsToJson(
  ContentUploadRewards instance,
) => <String, dynamic>{
  'photoUpload': instance.photoUpload,
  'videoUpload': instance.videoUpload,
  'storyUpload': instance.storyUpload,
  'qualityBonus': instance.qualityBonus,
};

ReferralOption _$ReferralOptionFromJson(Map<String, dynamic> json) =>
    ReferralOption(
      available: json['available'] as bool,
      referralCode: json['referralCode'] as String,
      swipesPerReferral: (json['swipesPerReferral'] as num).toInt(),
      maxReferralRewards: (json['maxReferralRewards'] as num).toInt(),
      currentReferrals: (json['currentReferrals'] as num).toInt(),
      recentReferrals:
          (json['recentReferrals'] as List<dynamic>)
              .map((e) => ReferralStatus.fromJson(e as Map<String, dynamic>))
              .toList(),
    );

Map<String, dynamic> _$ReferralOptionToJson(ReferralOption instance) =>
    <String, dynamic>{
      'available': instance.available,
      'referralCode': instance.referralCode,
      'swipesPerReferral': instance.swipesPerReferral,
      'maxReferralRewards': instance.maxReferralRewards,
      'currentReferrals': instance.currentReferrals,
      'recentReferrals': instance.recentReferrals,
    };

ReferralStatus _$ReferralStatusFromJson(Map<String, dynamic> json) =>
    ReferralStatus(
      referredUserId: json['referredUserId'] as String,
      status: json['status'] as String,
      referredAt: DateTime.parse(json['referredAt'] as String),
      completedAt:
          json['completedAt'] == null
              ? null
              : DateTime.parse(json['completedAt'] as String),
      swipesEarned: (json['swipesEarned'] as num).toInt(),
    );

Map<String, dynamic> _$ReferralStatusToJson(ReferralStatus instance) =>
    <String, dynamic>{
      'referredUserId': instance.referredUserId,
      'status': instance.status,
      'referredAt': instance.referredAt.toIso8601String(),
      'completedAt': instance.completedAt?.toIso8601String(),
      'swipesEarned': instance.swipesEarned,
    };

PointsPurchaseOption _$PointsPurchaseOptionFromJson(
  Map<String, dynamic> json,
) => PointsPurchaseOption(
  available: json['available'] as bool,
  packages:
      (json['packages'] as List<dynamic>)
          .map((e) => SwipePurchasePackage.fromJson(e as Map<String, dynamic>))
          .toList(),
  currentPoints: (json['currentPoints'] as num).toInt(),
);

Map<String, dynamic> _$PointsPurchaseOptionToJson(
  PointsPurchaseOption instance,
) => <String, dynamic>{
  'available': instance.available,
  'packages': instance.packages,
  'currentPoints': instance.currentPoints,
};

SwipePurchasePackage _$SwipePurchasePackageFromJson(
  Map<String, dynamic> json,
) => SwipePurchasePackage(
  id: json['id'] as String,
  name: json['name'] as String,
  swipes: (json['swipes'] as num).toInt(),
  pointsCost: (json['pointsCost'] as num).toInt(),
  popular: json['popular'] as bool,
  bonusSwipes: (json['bonusSwipes'] as num?)?.toInt(),
);

Map<String, dynamic> _$SwipePurchasePackageToJson(
  SwipePurchasePackage instance,
) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'swipes': instance.swipes,
  'pointsCost': instance.pointsCost,
  'popular': instance.popular,
  'bonusSwipes': instance.bonusSwipes,
};

EmergencySwipeTransaction _$EmergencySwipeTransactionFromJson(
  Map<String, dynamic> json,
) => EmergencySwipeTransaction(
  id: json['id'] as String,
  method: json['method'] as String,
  swipesEarned: (json['swipesEarned'] as num).toInt(),
  timestamp: DateTime.parse(json['timestamp'] as String),
  details: json['details'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$EmergencySwipeTransactionToJson(
  EmergencySwipeTransaction instance,
) => <String, dynamic>{
  'id': instance.id,
  'method': instance.method,
  'swipesEarned': instance.swipesEarned,
  'timestamp': instance.timestamp.toIso8601String(),
  'details': instance.details,
};

MiniChallengeResponse _$MiniChallengeResponseFromJson(
  Map<String, dynamic> json,
) => MiniChallengeResponse(
  challengeId: json['challengeId'] as String,
  answers: (json['answers'] as List<dynamic>).map((e) => e as String).toList(),
  timeSpent: (json['timeSpent'] as num).toInt(),
);

Map<String, dynamic> _$MiniChallengeResponseToJson(
  MiniChallengeResponse instance,
) => <String, dynamic>{
  'challengeId': instance.challengeId,
  'answers': instance.answers,
  'timeSpent': instance.timeSpent,
};

MiniChallengeResult _$MiniChallengeResultFromJson(Map<String, dynamic> json) =>
    MiniChallengeResult(
      challengeId: json['challengeId'] as String,
      correct: json['correct'] as bool,
      swipesEarned: (json['swipesEarned'] as num).toInt(),
      explanation: json['explanation'] as String,
      bonusPoints: (json['bonusPoints'] as num).toInt(),
    );

Map<String, dynamic> _$MiniChallengeResultToJson(
  MiniChallengeResult instance,
) => <String, dynamic>{
  'challengeId': instance.challengeId,
  'correct': instance.correct,
  'swipesEarned': instance.swipesEarned,
  'explanation': instance.explanation,
  'bonusPoints': instance.bonusPoints,
};
