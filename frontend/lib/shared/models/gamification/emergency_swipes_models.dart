// Emergency Swipes System Models
// Data structures for emergency swipe earning methods

import 'package:json_annotation/json_annotation.dart';

part 'emergency_swipes_models.g.dart';

// Emergency Swipe Options Container
@JsonSerializable()
class EmergencySwipeOptions {
  final WatchAdOption watchAd;
  final MiniChallengeOption miniChallenge;
  final ContentUploadOption contentUpload;
  final ReferralOption referral;
  final PointsPurchaseOption pointsPurchase;

  const EmergencySwipeOptions({
    required this.watchAd,
    required this.miniChallenge,
    required this.contentUpload,
    required this.referral,
    required this.pointsPurchase,
  });

  factory EmergencySwipeOptions.fromJson(Map<String, dynamic> json) =>
      _$EmergencySwipeOptionsFromJson(json);

  Map<String, dynamic> toJson() => _$EmergencySwipeOptionsToJson(this);
}

// Watch Ad Option
@JsonSerializable()
class WatchAdOption {
  final bool available;
  final int swipesReward;
  final int maxDailyAds;
  final int adsWatchedToday;
  final Duration? cooldownRemaining;
  final String adProvider;

  const WatchAdOption({
    required this.available,
    required this.swipesReward,
    required this.maxDailyAds,
    required this.adsWatchedToday,
    this.cooldownRemaining,
    required this.adProvider,
  });

  factory WatchAdOption.fromJson(Map<String, dynamic> json) =>
      _$WatchAdOptionFromJson(json);

  Map<String, dynamic> toJson() => _$WatchAdOptionToJson(this);

  bool get canWatchAd => available && adsWatchedToday < maxDailyAds && 
                        (cooldownRemaining == null || cooldownRemaining!.inSeconds <= 0);
}

// Mini Challenge Option
@JsonSerializable()
class MiniChallengeOption {
  final bool available;
  final List<MiniChallenge> challenges;
  final int maxDailyChallenges;
  final int challengesCompletedToday;

  const MiniChallengeOption({
    required this.available,
    required this.challenges,
    required this.maxDailyChallenges,
    required this.challengesCompletedToday,
  });

  factory MiniChallengeOption.fromJson(Map<String, dynamic> json) =>
      _$MiniChallengeOptionFromJson(json);

  Map<String, dynamic> toJson() => _$MiniChallengeOptionToJson(this);

  bool get canCompleteChallenge => available && challengesCompletedToday < maxDailyChallenges;
}

@JsonSerializable()
class MiniChallenge {
  final String id;
  final String type; // trivia, personality, preference
  final String question;
  final List<String> options;
  final int swipesReward;
  final int timeLimit; // seconds
  final String? hint;

  const MiniChallenge({
    required this.id,
    required this.type,
    required this.question,
    required this.options,
    required this.swipesReward,
    required this.timeLimit,
    this.hint,
  });

  factory MiniChallenge.fromJson(Map<String, dynamic> json) =>
      _$MiniChallengeFromJson(json);

  Map<String, dynamic> toJson() => _$MiniChallengeToJson(this);
}

// Content Upload Option
@JsonSerializable()
class ContentUploadOption {
  final bool available;
  final List<ContentUploadType> allowedTypes;
  final int maxDailyUploads;
  final int uploadsToday;
  final ContentUploadRewards rewards;

  const ContentUploadOption({
    required this.available,
    required this.allowedTypes,
    required this.maxDailyUploads,
    required this.uploadsToday,
    required this.rewards,
  });

  factory ContentUploadOption.fromJson(Map<String, dynamic> json) =>
      _$ContentUploadOptionFromJson(json);

  Map<String, dynamic> toJson() => _$ContentUploadOptionToJson(this);

  bool get canUpload => available && uploadsToday < maxDailyUploads;
}

@JsonSerializable()
class ContentUploadType {
  final String type; // photo, video, story
  final int swipesReward;
  final List<String> requirements;
  final int maxSize; // in MB

  const ContentUploadType({
    required this.type,
    required this.swipesReward,
    required this.requirements,
    required this.maxSize,
  });

  factory ContentUploadType.fromJson(Map<String, dynamic> json) =>
      _$ContentUploadTypeFromJson(json);

  Map<String, dynamic> toJson() => _$ContentUploadTypeToJson(this);
}

@JsonSerializable()
class ContentUploadRewards {
  final int photoUpload;
  final int videoUpload;
  final int storyUpload;
  final int qualityBonus; // additional reward for high-quality content

  const ContentUploadRewards({
    required this.photoUpload,
    required this.videoUpload,
    required this.storyUpload,
    required this.qualityBonus,
  });

  factory ContentUploadRewards.fromJson(Map<String, dynamic> json) =>
      _$ContentUploadRewardsFromJson(json);

  Map<String, dynamic> toJson() => _$ContentUploadRewardsToJson(this);
}

// Referral Option
@JsonSerializable()
class ReferralOption {
  final bool available;
  final String referralCode;
  final int swipesPerReferral;
  final int maxReferralRewards;
  final int currentReferrals;
  final List<ReferralStatus> recentReferrals;

  const ReferralOption({
    required this.available,
    required this.referralCode,
    required this.swipesPerReferral,
    required this.maxReferralRewards,
    required this.currentReferrals,
    required this.recentReferrals,
  });

  factory ReferralOption.fromJson(Map<String, dynamic> json) =>
      _$ReferralOptionFromJson(json);

  Map<String, dynamic> toJson() => _$ReferralOptionToJson(this);

  bool get canEarnFromReferrals => available && currentReferrals < maxReferralRewards;
}

@JsonSerializable()
class ReferralStatus {
  final String referredUserId;
  final String status; // pending, completed, rewarded
  final DateTime referredAt;
  final DateTime? completedAt;
  final int swipesEarned;

  const ReferralStatus({
    required this.referredUserId,
    required this.status,
    required this.referredAt,
    this.completedAt,
    required this.swipesEarned,
  });

  factory ReferralStatus.fromJson(Map<String, dynamic> json) =>
      _$ReferralStatusFromJson(json);

  Map<String, dynamic> toJson() => _$ReferralStatusToJson(this);
}

// Points Purchase Option
@JsonSerializable()
class PointsPurchaseOption {
  final bool available;
  final List<SwipePurchasePackage> packages;
  final int currentPoints;

  const PointsPurchaseOption({
    required this.available,
    required this.packages,
    required this.currentPoints,
  });

  factory PointsPurchaseOption.fromJson(Map<String, dynamic> json) =>
      _$PointsPurchaseOptionFromJson(json);

  Map<String, dynamic> toJson() => _$PointsPurchaseOptionToJson(this);
}

@JsonSerializable()
class SwipePurchasePackage {
  final String id;
  final String name;
  final int swipes;
  final int pointsCost;
  final bool popular;
  final int? bonusSwipes;

  const SwipePurchasePackage({
    required this.id,
    required this.name,
    required this.swipes,
    required this.pointsCost,
    required this.popular,
    this.bonusSwipes,
  });

  factory SwipePurchasePackage.fromJson(Map<String, dynamic> json) =>
      _$SwipePurchasePackageFromJson(json);

  Map<String, dynamic> toJson() => _$SwipePurchasePackageToJson(this);

  int get totalSwipes => swipes + (bonusSwipes ?? 0);
}

// Emergency Swipe Transaction
@JsonSerializable()
class EmergencySwipeTransaction {
  final String id;
  final String method; // ad, challenge, upload, referral, purchase
  final int swipesEarned;
  final DateTime timestamp;
  final Map<String, dynamic>? details;

  const EmergencySwipeTransaction({
    required this.id,
    required this.method,
    required this.swipesEarned,
    required this.timestamp,
    this.details,
  });

  factory EmergencySwipeTransaction.fromJson(Map<String, dynamic> json) =>
      _$EmergencySwipeTransactionFromJson(json);

  Map<String, dynamic> toJson() => _$EmergencySwipeTransactionToJson(this);
}

// Mini Challenge Response
@JsonSerializable()
class MiniChallengeResponse {
  final String challengeId;
  final List<String> answers;
  final int timeSpent; // seconds

  const MiniChallengeResponse({
    required this.challengeId,
    required this.answers,
    required this.timeSpent,
  });

  factory MiniChallengeResponse.fromJson(Map<String, dynamic> json) =>
      _$MiniChallengeResponseFromJson(json);

  Map<String, dynamic> toJson() => _$MiniChallengeResponseToJson(this);
}

// Mini Challenge Result
@JsonSerializable()
class MiniChallengeResult {
  final String challengeId;
  final bool correct;
  final int swipesEarned;
  final String explanation;
  final int bonusPoints;

  const MiniChallengeResult({
    required this.challengeId,
    required this.correct,
    required this.swipesEarned,
    required this.explanation,
    required this.bonusPoints,
  });

  factory MiniChallengeResult.fromJson(Map<String, dynamic> json) =>
      _$MiniChallengeResultFromJson(json);

  Map<String, dynamic> toJson() => _$MiniChallengeResultToJson(this);
}