// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ninja_discovery_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NinjaDiscoveryResponse _$NinjaDiscoveryResponseFromJson(
  Map<String, dynamic> json,
) => NinjaDiscoveryResponse(
  success: json['success'] as bool,
  message: json['message'] as String,
  data: NinjaDiscoveryData.fromJson(json['data'] as Map<String, dynamic>),
);

Map<String, dynamic> _$NinjaDiscoveryResponseToJson(
  NinjaDiscoveryResponse instance,
) => <String, dynamic>{
  'success': instance.success,
  'message': instance.message,
  'data': instance.data,
};

NinjaDiscoveryData _$NinjaDiscoveryDataFromJson(
  Map<String, dynamic> json,
) => NinjaDiscoveryData(
  profiles:
      (json['profiles'] as List<dynamic>)
          .map((e) => NinjaDiscoveryProfile.fromJson(e as Map<String, dynamic>))
          .toList(),
  categories: (json['categories'] as Map<String, dynamic>).map(
    (k, e) => MapEntry(
      k,
      (e as List<dynamic>)
          .map((e) => NinjaDiscoveryProfile.fromJson(e as Map<String, dynamic>))
          .toList(),
    ),
  ),
  stats: NinjaDiscoveryStats.fromJson(json['stats'] as Map<String, dynamic>),
  availableMysteryLevels:
      (json['availableMysteryLevels'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
);

Map<String, dynamic> _$NinjaDiscoveryDataToJson(NinjaDiscoveryData instance) =>
    <String, dynamic>{
      'profiles': instance.profiles,
      'categories': instance.categories,
      'stats': instance.stats,
      'availableMysteryLevels': instance.availableMysteryLevels,
    };

NinjaDiscoveryProfile _$NinjaDiscoveryProfileFromJson(
  Map<String, dynamic> json,
) => NinjaDiscoveryProfile(
  id: json['id'] as String,
  anonymousName: json['anonymousName'] as String,
  ageRange: json['ageRange'] as String,
  cityOnly: json['cityOnly'] as String,
  shortIntro: json['shortIntro'] as String,
  mysteryLevel: json['mysteryLevel'] as String,
  compatibilityHints:
      (json['compatibilityHints'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  isGhostMode: json['isGhostMode'] as bool,
  profileHint:
      json['profileHint'] == null
          ? null
          : AnonymousProfilePicture.fromJson(
            json['profileHint'] as Map<String, dynamic>,
          ),
  aiScore: AICompatibilityScore.fromJson(
    json['aiScore'] as Map<String, dynamic>,
  ),
  category: json['category'] as String,
  lastActive: DateTime.parse(json['lastActive'] as String),
  allowSecretMessage: json['allowSecretMessage'] as bool,
  hasVoiceMessage: json['hasVoiceMessage'] as bool,
);

Map<String, dynamic> _$NinjaDiscoveryProfileToJson(
  NinjaDiscoveryProfile instance,
) => <String, dynamic>{
  'id': instance.id,
  'anonymousName': instance.anonymousName,
  'ageRange': instance.ageRange,
  'cityOnly': instance.cityOnly,
  'shortIntro': instance.shortIntro,
  'mysteryLevel': instance.mysteryLevel,
  'compatibilityHints': instance.compatibilityHints,
  'isGhostMode': instance.isGhostMode,
  'profileHint': instance.profileHint,
  'aiScore': instance.aiScore,
  'category': instance.category,
  'lastActive': instance.lastActive.toIso8601String(),
  'allowSecretMessage': instance.allowSecretMessage,
  'hasVoiceMessage': instance.hasVoiceMessage,
};

AnonymousProfilePicture _$AnonymousProfilePictureFromJson(
  Map<String, dynamic> json,
) => AnonymousProfilePicture(
  blurredImageUrl: json['blurredImageUrl'] as String,
  silhouetteUrl: json['silhouetteUrl'] as String,
  visualHints:
      (json['visualHints'] as List<dynamic>).map((e) => e as String).toList(),
  revealLevel: json['revealLevel'] as String,
);

Map<String, dynamic> _$AnonymousProfilePictureToJson(
  AnonymousProfilePicture instance,
) => <String, dynamic>{
  'blurredImageUrl': instance.blurredImageUrl,
  'silhouetteUrl': instance.silhouetteUrl,
  'visualHints': instance.visualHints,
  'revealLevel': instance.revealLevel,
};

AICompatibilityScore _$AICompatibilityScoreFromJson(
  Map<String, dynamic> json,
) => AICompatibilityScore(
  overallScore: (json['overallScore'] as num).toDouble(),
  categoryScores: (json['categoryScores'] as Map<String, dynamic>).map(
    (k, e) => MapEntry(k, (e as num).toDouble()),
  ),
  matchingInterests:
      (json['matchingInterests'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  personalityTraits:
      (json['personalityTraits'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
  compatibilityReason: json['compatibilityReason'] as String,
);

Map<String, dynamic> _$AICompatibilityScoreToJson(
  AICompatibilityScore instance,
) => <String, dynamic>{
  'overallScore': instance.overallScore,
  'categoryScores': instance.categoryScores,
  'matchingInterests': instance.matchingInterests,
  'personalityTraits': instance.personalityTraits,
  'compatibilityReason': instance.compatibilityReason,
};

NinjaDiscoveryStats _$NinjaDiscoveryStatsFromJson(Map<String, dynamic> json) =>
    NinjaDiscoveryStats(
      totalProfiles: (json['totalProfiles'] as num).toInt(),
      profilesInRange: (json['profilesInRange'] as num).toInt(),
      categoryDistribution: Map<String, int>.from(
        json['categoryDistribution'] as Map,
      ),
      mysteryLevelDistribution: Map<String, int>.from(
        json['mysteryLevelDistribution'] as Map,
      ),
      averageCompatibilityScore:
          (json['averageCompatibilityScore'] as num).toDouble(),
    );

Map<String, dynamic> _$NinjaDiscoveryStatsToJson(
  NinjaDiscoveryStats instance,
) => <String, dynamic>{
  'totalProfiles': instance.totalProfiles,
  'profilesInRange': instance.profilesInRange,
  'categoryDistribution': instance.categoryDistribution,
  'mysteryLevelDistribution': instance.mysteryLevelDistribution,
  'averageCompatibilityScore': instance.averageCompatibilityScore,
};

GhostModeSettings _$GhostModeSettingsFromJson(Map<String, dynamic> json) =>
    GhostModeSettings(
      enabled: json['enabled'] as bool,
      level: $enumDecode(_$GhostModeLevelEnumMap, json['level']),
      features:
          (json['features'] as List<dynamic>)
              .map((e) => $enumDecode(_$GhostModeFeatureEnumMap, e))
              .toList(),
      enabledUntil:
          json['enabledUntil'] == null
              ? null
              : DateTime.parse(json['enabledUntil'] as String),
      hideActivity: json['hideActivity'] as bool,
      hideLastSeen: json['hideLastSeen'] as bool,
      hideLocation: json['hideLocation'] as bool,
    );

Map<String, dynamic> _$GhostModeSettingsToJson(GhostModeSettings instance) =>
    <String, dynamic>{
      'enabled': instance.enabled,
      'level': _$GhostModeLevelEnumMap[instance.level]!,
      'features':
          instance.features.map((e) => _$GhostModeFeatureEnumMap[e]!).toList(),
      'enabledUntil': instance.enabledUntil?.toIso8601String(),
      'hideActivity': instance.hideActivity,
      'hideLastSeen': instance.hideLastSeen,
      'hideLocation': instance.hideLocation,
    };

const _$GhostModeLevelEnumMap = {
  GhostModeLevel.basic: 'basic',
  GhostModeLevel.advanced: 'advanced',
  GhostModeLevel.complete: 'complete',
};

const _$GhostModeFeatureEnumMap = {
  GhostModeFeature.hideActivity: 'hide_activity',
  GhostModeFeature.hideLastSeen: 'hide_last_seen',
  GhostModeFeature.hideLocation: 'hide_location',
  GhostModeFeature.anonymousViewing: 'anonymous_viewing',
  GhostModeFeature.stealthMode: 'stealth_mode',
};

NinjaDiscoveryFilters _$NinjaDiscoveryFiltersFromJson(
  Map<String, dynamic> json,
) => NinjaDiscoveryFilters(
  mysteryLevel: $enumDecodeNullable(
    _$MysteryLevelEnumMap,
    json['mysteryLevel'],
  ),
  categories:
      (json['categories'] as List<dynamic>?)?.map((e) => e as String).toList(),
  minCompatibilityScore: (json['minCompatibilityScore'] as num?)?.toDouble(),
  excludeGhostMode: json['excludeGhostMode'] as bool?,
  ageRange: json['ageRange'] as String?,
  hasVoiceMessage: json['hasVoiceMessage'] as bool?,
  allowSecretMessage: json['allowSecretMessage'] as bool?,
);

Map<String, dynamic> _$NinjaDiscoveryFiltersToJson(
  NinjaDiscoveryFilters instance,
) => <String, dynamic>{
  'mysteryLevel': _$MysteryLevelEnumMap[instance.mysteryLevel],
  'categories': instance.categories,
  'minCompatibilityScore': instance.minCompatibilityScore,
  'excludeGhostMode': instance.excludeGhostMode,
  'ageRange': instance.ageRange,
  'hasVoiceMessage': instance.hasVoiceMessage,
  'allowSecretMessage': instance.allowSecretMessage,
};

const _$MysteryLevelEnumMap = {
  MysteryLevel.low: 'low',
  MysteryLevel.medium: 'medium',
  MysteryLevel.high: 'high',
  MysteryLevel.maximum: 'maximum',
};
