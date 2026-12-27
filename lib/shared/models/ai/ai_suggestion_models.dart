/// AI suggestion models for filter optimization, bio improvement, and interest expansion
library ai_suggestion_models;

/// Base class for all AI suggestions
abstract class AISuggestion {
  final String id;
  final String type;
  final String title;
  final String description;
  final double confidence;
  final DateTime createdAt;
  final Map<String, dynamic>? metadata;

  const AISuggestion({
    required this.id,
    required this.type,
    required this.title,
    required this.description,
    required this.confidence,
    required this.createdAt,
    this.metadata,
  });

  Map<String, dynamic> toJson();
  
  factory AISuggestion.fromJson(Map<String, dynamic> json) {
    switch (json['type']) {
      case 'filter_optimization':
        return FilterSuggestion.fromJson(json);
      case 'bio_improvement':
        return BioSuggestion.fromJson(json);
      case 'interest_expansion':
        return InterestSuggestion.fromJson(json);
      default:
        throw ArgumentError('Unknown suggestion type: ${json['type']}');
    }
  }
}

/// Filter optimization suggestion
class FilterSuggestion extends AISuggestion {
  final String filterField;
  final dynamic currentValue;
  final dynamic suggestedValue;
  final String reason;
  final FilterSuggestionImpact impact;

  const FilterSuggestion({
    required super.id,
    required super.title,
    required super.description,
    required super.confidence,
    required super.createdAt,
    super.metadata,
    required this.filterField,
    required this.currentValue,
    required this.suggestedValue,
    required this.reason,
    required this.impact,
  }) : super(type: 'filter_optimization');

  factory FilterSuggestion.fromJson(Map<String, dynamic> json) {
    return FilterSuggestion(
      id: json['id'],
      title: json['title'],
      description: json['description'],
      confidence: json['confidence'].toDouble(),
      createdAt: DateTime.parse(json['createdAt']),
      metadata: json['metadata'],
      filterField: json['filterField'],
      currentValue: json['currentValue'],
      suggestedValue: json['suggestedValue'],
      reason: json['reason'],
      impact: FilterSuggestionImpact.fromJson(json['impact']),
    );
  }

  @override
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'title': title,
      'description': description,
      'confidence': confidence,
      'createdAt': createdAt.toIso8601String(),
      'metadata': metadata,
      'filterField': filterField,
      'currentValue': currentValue,
      'suggestedValue': suggestedValue,
      'reason': reason,
      'impact': impact.toJson(),
    };
  }
}

/// Bio improvement suggestion
class BioSuggestion extends AISuggestion {
  final String currentBio;
  final String suggestedBio;
  final List<BioImprovement> improvements;
  final BioAnalysis analysis;

  const BioSuggestion({
    required super.id,
    required super.title,
    required super.description,
    required super.confidence,
    required super.createdAt,
    super.metadata,
    required this.currentBio,
    required this.suggestedBio,
    required this.improvements,
    required this.analysis,
  }) : super(type: 'bio_improvement');

  factory BioSuggestion.fromJson(Map<String, dynamic> json) {
    return BioSuggestion(
      id: json['id'],
      title: json['title'],
      description: json['description'],
      confidence: json['confidence'].toDouble(),
      createdAt: DateTime.parse(json['createdAt']),
      metadata: json['metadata'],
      currentBio: json['currentBio'],
      suggestedBio: json['suggestedBio'],
      improvements: (json['improvements'] as List)
          .map((i) => BioImprovement.fromJson(i))
          .toList(),
      analysis: BioAnalysis.fromJson(json['analysis']),
    );
  }

  @override
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'title': title,
      'description': description,
      'confidence': confidence,
      'createdAt': createdAt.toIso8601String(),
      'metadata': metadata,
      'currentBio': currentBio,
      'suggestedBio': suggestedBio,
      'improvements': improvements.map((i) => i.toJson()).toList(),
      'analysis': analysis.toJson(),
    };
  }
}

/// Interest expansion suggestion
class InterestSuggestion extends AISuggestion {
  final List<String> currentInterests;
  final List<String> suggestedInterests;
  final List<InterestRecommendation> recommendations;

  const InterestSuggestion({
    required super.id,
    required super.title,
    required super.description,
    required super.confidence,
    required super.createdAt,
    super.metadata,
    required this.currentInterests,
    required this.suggestedInterests,
    required this.recommendations,
  }) : super(type: 'interest_expansion');

  factory InterestSuggestion.fromJson(Map<String, dynamic> json) {
    return InterestSuggestion(
      id: json['id'],
      title: json['title'],
      description: json['description'],
      confidence: json['confidence'].toDouble(),
      createdAt: DateTime.parse(json['createdAt']),
      metadata: json['metadata'],
      currentInterests: List<String>.from(json['currentInterests']),
      suggestedInterests: List<String>.from(json['suggestedInterests']),
      recommendations: (json['recommendations'] as List)
          .map((r) => InterestRecommendation.fromJson(r))
          .toList(),
    );
  }

  @override
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'title': title,
      'description': description,
      'confidence': confidence,
      'createdAt': createdAt.toIso8601String(),
      'metadata': metadata,
      'currentInterests': currentInterests,
      'suggestedInterests': suggestedInterests,
      'recommendations': recommendations.map((r) => r.toJson()).toList(),
    };
  }
}

/// Filter suggestion impact analysis
class FilterSuggestionImpact {
  final double expectedMatchIncrease;
  final double expectedQualityImprovement;
  final String impactLevel; // low, medium, high
  final List<String> benefits;
  final List<String> tradeoffs;

  const FilterSuggestionImpact({
    required this.expectedMatchIncrease,
    required this.expectedQualityImprovement,
    required this.impactLevel,
    required this.benefits,
    required this.tradeoffs,
  });

  factory FilterSuggestionImpact.fromJson(Map<String, dynamic> json) {
    return FilterSuggestionImpact(
      expectedMatchIncrease: json['expectedMatchIncrease'].toDouble(),
      expectedQualityImprovement: json['expectedQualityImprovement'].toDouble(),
      impactLevel: json['impactLevel'],
      benefits: List<String>.from(json['benefits']),
      tradeoffs: List<String>.from(json['tradeoffs']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'expectedMatchIncrease': expectedMatchIncrease,
      'expectedQualityImprovement': expectedQualityImprovement,
      'impactLevel': impactLevel,
      'benefits': benefits,
      'tradeoffs': tradeoffs,
    };
  }
}

/// Bio improvement details
class BioImprovement {
  final String type; // tone, length, interests, humor, etc.
  final String description;
  final String before;
  final String after;
  final double impact;

  const BioImprovement({
    required this.type,
    required this.description,
    required this.before,
    required this.after,
    required this.impact,
  });

  factory BioImprovement.fromJson(Map<String, dynamic> json) {
    return BioImprovement(
      type: json['type'],
      description: json['description'],
      before: json['before'],
      after: json['after'],
      impact: json['impact'].toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'type': type,
      'description': description,
      'before': before,
      'after': after,
      'impact': impact,
    };
  }
}

/// Bio analysis results
class BioAnalysis {
  final double readabilityScore;
  final double engagementScore;
  final double uniquenessScore;
  final int wordCount;
  final List<String> strengths;
  final List<String> weaknesses;
  final List<String> suggestions;

  const BioAnalysis({
    required this.readabilityScore,
    required this.engagementScore,
    required this.uniquenessScore,
    required this.wordCount,
    required this.strengths,
    required this.weaknesses,
    required this.suggestions,
  });

  factory BioAnalysis.fromJson(Map<String, dynamic> json) {
    return BioAnalysis(
      readabilityScore: json['readabilityScore'].toDouble(),
      engagementScore: json['engagementScore'].toDouble(),
      uniquenessScore: json['uniquenessScore'].toDouble(),
      wordCount: json['wordCount'],
      strengths: List<String>.from(json['strengths']),
      weaknesses: List<String>.from(json['weaknesses']),
      suggestions: List<String>.from(json['suggestions']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'readabilityScore': readabilityScore,
      'engagementScore': engagementScore,
      'uniquenessScore': uniquenessScore,
      'wordCount': wordCount,
      'strengths': strengths,
      'weaknesses': weaknesses,
      'suggestions': suggestions,
    };
  }
}

/// Interest recommendation details
class InterestRecommendation {
  final String interest;
  final double relevanceScore;
  final String reason;
  final List<String> relatedInterests;
  final String category;

  const InterestRecommendation({
    required this.interest,
    required this.relevanceScore,
    required this.reason,
    required this.relatedInterests,
    required this.category,
  });

  factory InterestRecommendation.fromJson(Map<String, dynamic> json) {
    return InterestRecommendation(
      interest: json['interest'],
      relevanceScore: json['relevanceScore'].toDouble(),
      reason: json['reason'],
      relatedInterests: List<String>.from(json['relatedInterests']),
      category: json['category'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'interest': interest,
      'relevanceScore': relevanceScore,
      'reason': reason,
      'relatedInterests': relatedInterests,
      'category': category,
    };
  }
}

/// Suggestion effectiveness tracking
class SuggestionEffectiveness {
  final String suggestionId;
  final String suggestionType;
  final bool applied;
  final DateTime appliedAt;
  final Map<String, dynamic> beforeMetrics;
  final Map<String, dynamic> afterMetrics;
  final double effectivenessScore;
  final String feedback;

  const SuggestionEffectiveness({
    required this.suggestionId,
    required this.suggestionType,
    required this.applied,
    required this.appliedAt,
    required this.beforeMetrics,
    required this.afterMetrics,
    required this.effectivenessScore,
    required this.feedback,
  });

  factory SuggestionEffectiveness.fromJson(Map<String, dynamic> json) {
    return SuggestionEffectiveness(
      suggestionId: json['suggestionId'],
      suggestionType: json['suggestionType'],
      applied: json['applied'],
      appliedAt: DateTime.parse(json['appliedAt']),
      beforeMetrics: json['beforeMetrics'],
      afterMetrics: json['afterMetrics'],
      effectivenessScore: json['effectivenessScore'].toDouble(),
      feedback: json['feedback'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'suggestionId': suggestionId,
      'suggestionType': suggestionType,
      'applied': applied,
      'appliedAt': appliedAt.toIso8601String(),
      'beforeMetrics': beforeMetrics,
      'afterMetrics': afterMetrics,
      'effectivenessScore': effectivenessScore,
      'feedback': feedback,
    };
  }
}

/// AI suggestion dashboard data
class AISuggestionDashboard {
  final List<AISuggestion> activeSuggestions;
  final List<SuggestionEffectiveness> appliedSuggestions;
  final AISuggestionStats stats;
  final DateTime lastUpdated;

  const AISuggestionDashboard({
    required this.activeSuggestions,
    required this.appliedSuggestions,
    required this.stats,
    required this.lastUpdated,
  });

  factory AISuggestionDashboard.fromJson(Map<String, dynamic> json) {
    return AISuggestionDashboard(
      activeSuggestions: (json['activeSuggestions'] as List)
          .map((s) => AISuggestion.fromJson(s))
          .toList(),
      appliedSuggestions: (json['appliedSuggestions'] as List)
          .map((s) => SuggestionEffectiveness.fromJson(s))
          .toList(),
      stats: AISuggestionStats.fromJson(json['stats']),
      lastUpdated: DateTime.parse(json['lastUpdated']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'activeSuggestions': activeSuggestions.map((s) => s.toJson()).toList(),
      'appliedSuggestions': appliedSuggestions.map((s) => s.toJson()).toList(),
      'stats': stats.toJson(),
      'lastUpdated': lastUpdated.toIso8601String(),
    };
  }
}

/// AI suggestion statistics
class AISuggestionStats {
  final int totalSuggestions;
  final int appliedSuggestions;
  final double averageEffectiveness;
  final Map<String, int> suggestionsByType;
  final double profileOptimizationScore;

  const AISuggestionStats({
    required this.totalSuggestions,
    required this.appliedSuggestions,
    required this.averageEffectiveness,
    required this.suggestionsByType,
    required this.profileOptimizationScore,
  });

  factory AISuggestionStats.fromJson(Map<String, dynamic> json) {
    return AISuggestionStats(
      totalSuggestions: json['totalSuggestions'],
      appliedSuggestions: json['appliedSuggestions'],
      averageEffectiveness: json['averageEffectiveness'].toDouble(),
      suggestionsByType: Map<String, int>.from(json['suggestionsByType']),
      profileOptimizationScore: json['profileOptimizationScore'].toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalSuggestions': totalSuggestions,
      'appliedSuggestions': appliedSuggestions,
      'averageEffectiveness': averageEffectiveness,
      'suggestionsByType': suggestionsByType,
      'profileOptimizationScore': profileOptimizationScore,
    };
  }
}