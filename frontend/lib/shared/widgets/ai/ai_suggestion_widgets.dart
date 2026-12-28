import 'package:flutter/material.dart';
import '../../models/ai/ai_suggestion_models.dart';

enum AISuggestionType {
  filterOptimization,
  bioImprovement,
  interestExpansion,
  profileOptimization,
}

class AISuggestionCard extends StatelessWidget {
  final AISuggestion suggestion;
  final VoidCallback? onApply;
  final VoidCallback? onDismiss;

  const AISuggestionCard({
    super.key,
    required this.suggestion,
    this.onApply,
    this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.9),
            const Color(0xFF111418).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: _getSuggestionColor().withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: _getSuggestionColor().withOpacity(0.1),
            blurRadius: 8,
            spreadRadius: 0,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: _getSuggestionColor().withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(
                  _getSuggestionIcon(),
                  color: _getSuggestionColor(),
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      suggestion.title,
                      style: TextStyle(
                        color: _getSuggestionColor(),
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Icon(
                          Icons.auto_awesome,
                          color: _getSuggestionColor().withOpacity(0.7),
                          size: 12,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          '${(suggestion.confidence * 100).toInt()}% match',
                          style: TextStyle(
                            color: _getSuggestionColor().withOpacity(0.7),
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              if (onDismiss != null) ...[
                IconButton(
                  onPressed: onDismiss,
                  icon: Icon(
                    Icons.close,
                    color: const Color(0xFF9CABBA).withOpacity(0.7),
                    size: 18,
                  ),
                ),
              ],
            ],
          ),

          const SizedBox(height: 12),

          Text(
            suggestion.description,
            style: const TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 14,
              height: 1.4,
            ),
          ),

          if (_getReasoningText() != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF111418).withOpacity(0.5),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.lightbulb_outline,
                    color: _getSuggestionColor().withOpacity(0.7),
                    size: 16,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _getReasoningText()!,
                      style: TextStyle(
                        color: _getSuggestionColor().withOpacity(0.8),
                        fontSize: 12,
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (onApply != null) ...[
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: onApply,
                style: ElevatedButton.styleFrom(
                  backgroundColor: _getSuggestionColor(),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.check, size: 18),
                    const SizedBox(width: 8),
                    Text(
                      _getApplyButtonText(),
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Color _getSuggestionColor() {
    switch (suggestion.type) {
      case 'filter_optimization':
        return Colors.blue;
      case 'bio_improvement':
        return Colors.green;
      case 'interest_expansion':
        return Colors.purple;
      default:
        return const Color(0xFFC84F6A);
    }
  }

  IconData _getSuggestionIcon() {
    switch (suggestion.type) {
      case 'filter_optimization':
        return Icons.tune;
      case 'bio_improvement':
        return Icons.edit;
      case 'interest_expansion':
        return Icons.explore;
      default:
        return Icons.auto_awesome;
    }
  }

  String _getApplyButtonText() {
    switch (suggestion.type) {
      case 'filter_optimization':
        return 'Apply Filter';
      case 'bio_improvement':
        return 'Use Suggestion';
      case 'interest_expansion':
        return 'Add Interests';
      default:
        return 'Apply Changes';
    }
  }

  String? _getReasoningText() {
    if (suggestion is FilterSuggestion) {
      return (suggestion as FilterSuggestion).reason;
    } else if (suggestion is InterestSuggestion) {
      final interestSuggestion = suggestion as InterestSuggestion;
      if (interestSuggestion.recommendations.isNotEmpty) {
        return interestSuggestion.recommendations.first.reason;
      }
    } else if (suggestion is BioSuggestion) {
      final bioSuggestion = suggestion as BioSuggestion;
      if (bioSuggestion.analysis.suggestions.isNotEmpty) {
        return bioSuggestion.analysis.suggestions.first;
      }
    }
    return null;
  }
}

class AISuggestionsSection extends StatelessWidget {
  final List<AISuggestion> suggestions;
  final Function(AISuggestion)? onApplySuggestion;
  final Function(AISuggestion)? onDismissSuggestion;
  final VoidCallback? onRefreshSuggestions;
  final bool isLoading;

  const AISuggestionsSection({
    super.key,
    required this.suggestions,
    this.onApplySuggestion,
    this.onDismissSuggestion,
    this.onRefreshSuggestions,
    this.isLoading = false,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF1a1a2e).withOpacity(0.9),
              const Color(0xFF111418).withOpacity(0.9),
            ],
          ),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: const Color(0xFFC84F6A).withOpacity(0.3),
            width: 1,
          ),
        ),
        child: const Column(
          children: [
            CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
            ),
            SizedBox(height: 16),
            Text(
              'AI is analyzing your profile...',
              style: TextStyle(
                color: Color(0xFFC84F6A),
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            SizedBox(height: 8),
            Text(
              'Getting personalized suggestions',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
            ),
          ],
        ),
      );
    }

    if (suggestions.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF1a1a2e).withOpacity(0.9),
              const Color(0xFF111418).withOpacity(0.9),
            ],
          ),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: const Color(0xFF9CABBA).withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Column(
          children: [
            const Icon(Icons.auto_awesome, color: Color(0xFF9CABBA), size: 48),
            const SizedBox(height: 16),
            const Text(
              'No suggestions available',
              style: TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Your profile looks great! Check back later for new suggestions.',
              style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
              textAlign: TextAlign.center,
            ),
            if (onRefreshSuggestions != null) ...[
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: onRefreshSuggestions,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFC84F6A),
                  foregroundColor: const Color(0xFF111418),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: const Text('Refresh Suggestions'),
              ),
            ],
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(Icons.auto_awesome, color: Color(0xFFC84F6A), size: 24),
            const SizedBox(width: 8),
            const Text(
              'AI Suggestions',
              style: TextStyle(
                color: Color(0xFFC84F6A),
                fontSize: 20,
                fontWeight: FontWeight.w700,
              ),
            ),
            const Spacer(),
            if (onRefreshSuggestions != null) ...[
              IconButton(
                onPressed: onRefreshSuggestions,
                icon: const Icon(
                  Icons.refresh,
                  color: Color(0xFFC84F6A),
                  size: 20,
                ),
                tooltip: 'Refresh suggestions',
              ),
            ],
          ],
        ),

        const SizedBox(height: 8),

        const Text(
          'Personalized recommendations to improve your dating experience',
          style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
        ),

        const SizedBox(height: 16),

        ...suggestions.map(
          (suggestion) => AISuggestionCard(
            suggestion: suggestion,
            onApply:
                onApplySuggestion != null
                    ? () => onApplySuggestion!(suggestion)
                    : null,
            onDismiss:
                onDismissSuggestion != null
                    ? () => onDismissSuggestion!(suggestion)
                    : null,
          ),
        ),
      ],
    );
  }
}

class AISuggestionChip extends StatelessWidget {
  final String text;
  final VoidCallback? onTap;
  final bool isSelected;
  final Color? color;

  const AISuggestionChip({
    super.key,
    required this.text,
    this.onTap,
    this.isSelected = false,
    this.color,
  });

  @override
  Widget build(BuildContext context) {
    final chipColor = color ?? const Color(0xFFC84F6A);

    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          gradient:
              isSelected
                  ? LinearGradient(
                    colors: [chipColor, chipColor.withOpacity(0.8)],
                  )
                  : null,
          color: isSelected ? null : chipColor.withOpacity(0.2),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: chipColor.withOpacity(0.5), width: 1),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (!isSelected) ...[
              Icon(Icons.add, color: chipColor, size: 16),
              const SizedBox(width: 4),
            ],
            Text(
              text,
              style: TextStyle(
                color: isSelected ? Colors.white : chipColor,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
