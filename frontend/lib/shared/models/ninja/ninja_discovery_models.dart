import 'package:json_annotation/json_annotation.dart';

part 'ninja_discovery_models.g.dart';

/// Ninja discovery response with AI-categorized profiles
@JsonSerializable()
class NinjaDiscoveryResponse {
  final bool success;
  final String message;
  final NinjaDiscoveryData data;

  const NinjaDiscoveryResponse({
    required this.success,
    required this.message,
    required this.data,
  });

  factory NinjaDiscoveryResponse.fromJson(Map<String, dynamic> json) =>
      _$NinjaDiscoveryResponseFromJson(json);

  Map<String, dynamic> toJson() => _$NinjaDiscoveryResponseToJson(this);
}

/// Ninja discovery data containing categorized profiles
@JsonSerializable()
class NinjaDiscoveryData {
  final List<NinjaDiscoveryProfile> profiles;
  final Map<String, List<NinjaDiscoveryProfile>> categories;
  final NinjaDiscoveryStats stats;
  final List<String> availableMysteryLevels;

  const NinjaDiscoveryData({
    required this.profiles,
    required this.categories,
    required this.stats,
    required this.availableMysteryLevels,
  });

  factory NinjaDiscoveryData.fromJson(Map<String, dynamic> json) =>
      _$NinjaDiscoveryDataFromJson(json);

  Map<String, dynamic> toJson() => _$NinjaDiscoveryDataToJson(this);
}

/// Anonymous ninja profile with AI categorization
@JsonSerializable()
class NinjaDiscoveryProfile {
  final String id;
  final String anonymousName;
  final String ageRange;
  final String cityOnly;
  final String shortIntro;
  final String mysteryLevel;
  final List<String> compatibilityHints;
  final bool isGhostMode;
  final AnonymousProfilePicture? profileHint;
  final AICompatibilityScore aiScore;
  final String category;
  final DateTime lastActive;
  final bool allowSecretMessage;
  final bool hasVoiceMessage;

  const NinjaDiscoveryProfile({
    required this.id,
    required this.anonymousName,
    required this.ageRange,
    required this.cityOnly,
    required this.shortIntro,
    required this.mysteryLevel,
    required this.compatibilityHints,
    required this.isGhostMode,
    this.profileHint,
    required this.aiScore,
    required this.category,
    required this.lastActive,
    required this.allowSecretMessage,
    required this.hasVoiceMessage,
  });

  factory NinjaDiscoveryProfile.fromJson(Map<String, dynamic> json) =>
      _$NinjaDiscoveryProfileFromJson(json);

  Map<String, dynamic> toJson() => _$NinjaDiscoveryProfileToJson(this);
}

/// Anonymous profile picture hint
@JsonSerializable()
class AnonymousProfilePicture {
  final String blurredImageUrl;
  final String silhouetteUrl;
  final List<String> visualHints;
  final String revealLevel; // 'none', 'partial', 'full'

  const AnonymousProfilePicture({
    required this.blurredImageUrl,
    required this.silhouetteUrl,
    required this.visualHints,
    required this.revealLevel,
  });

  factory AnonymousProfilePicture.fromJson(Map<String, dynamic> json) =>
      _$AnonymousProfilePictureFromJson(json);

  Map<String, dynamic> toJson() => _$AnonymousProfilePictureToJson(this);
}

/// AI compatibility score for ninja profiles
@JsonSerializable()
class AICompatibilityScore {
  final double overallScore;
  final Map<String, double> categoryScores;
  final List<String> matchingInterests;
  final List<String> personalityTraits;
  final String compatibilityReason;

  const AICompatibilityScore({
    required this.overallScore,
    required this.categoryScores,
    required this.matchingInterests,
    required this.personalityTraits,
    required this.compatibilityReason,
  });

  factory AICompatibilityScore.fromJson(Map<String, dynamic> json) =>
      _$AICompatibilityScoreFromJson(json);

  Map<String, dynamic> toJson() => _$AICompatibilityScoreToJson(this);
}

/// Ninja discovery statistics
@JsonSerializable()
class NinjaDiscoveryStats {
  final int totalProfiles;
  final int profilesInRange;
  final Map<String, int> categoryDistribution;
  final Map<String, int> mysteryLevelDistribution;
  final double averageCompatibilityScore;

  const NinjaDiscoveryStats({
    required this.totalProfiles,
    required this.profilesInRange,
    required this.categoryDistribution,
    required this.mysteryLevelDistribution,
    required this.averageCompatibilityScore,
  });

  factory NinjaDiscoveryStats.fromJson(Map<String, dynamic> json) =>
      _$NinjaDiscoveryStatsFromJson(json);

  Map<String, dynamic> toJson() => _$NinjaDiscoveryStatsToJson(this);
}

/// Ghost mode settings
@JsonSerializable()
class GhostModeSettings {
  final bool enabled;
  final GhostModeLevel level;
  final List<GhostModeFeature> features;
  final DateTime? enabledUntil;
  final bool hideActivity;
  final bool hideLastSeen;
  final bool hideLocation;

  const GhostModeSettings({
    required this.enabled,
    required this.level,
    required this.features,
    this.enabledUntil,
    required this.hideActivity,
    required this.hideLastSeen,
    required this.hideLocation,
  });

  factory GhostModeSettings.fromJson(Map<String, dynamic> json) =>
      _$GhostModeSettingsFromJson(json);

  Map<String, dynamic> toJson() => _$GhostModeSettingsToJson(this);
}

/// Ghost mode levels
enum GhostModeLevel {
  @JsonValue('basic')
  basic,
  @JsonValue('advanced')
  advanced,
  @JsonValue('complete')
  complete,
}

/// Ghost mode features
enum GhostModeFeature {
  @JsonValue('hide_activity')
  hideActivity,
  @JsonValue('hide_last_seen')
  hideLastSeen,
  @JsonValue('hide_location')
  hideLocation,
  @JsonValue('anonymous_viewing')
  anonymousViewing,
  @JsonValue('stealth_mode')
  stealthMode,
}

/// Mystery level filtering options
enum MysteryLevel {
  @JsonValue('low')
  low,
  @JsonValue('medium')
  medium,
  @JsonValue('high')
  high,
  @JsonValue('maximum')
  maximum,
}

/// Ninja discovery filter options
@JsonSerializable()
class NinjaDiscoveryFilters {
  final MysteryLevel? mysteryLevel;
  final List<String>? categories;
  final double? minCompatibilityScore;
  final bool? excludeGhostMode;
  final String? ageRange;
  final bool? hasVoiceMessage;
  final bool? allowSecretMessage;

  const NinjaDiscoveryFilters({
    this.mysteryLevel,
    this.categories,
    this.minCompatibilityScore,
    this.excludeGhostMode,
    this.ageRange,
    this.hasVoiceMessage,
    this.allowSecretMessage,
  });

  factory NinjaDiscoveryFilters.fromJson(Map<String, dynamic> json) =>
      _$NinjaDiscoveryFiltersFromJson(json);

  Map<String, dynamic> toJson() => _$NinjaDiscoveryFiltersToJson(this);
}