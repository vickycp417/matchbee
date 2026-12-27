import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/constants/filter_options.dart';

class FilterInterestsSection extends StatelessWidget {
  final List<String> selectedInterests;
  final Function(String) onInterestToggle;

  const FilterInterestsSection({
    super.key,
    required this.selectedInterests,
    required this.onInterestToggle,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Interests', Icons.favorite_outline, themeManager),
          const SizedBox(height: 16),
          _buildInfoContainer(themeManager),
          const SizedBox(height: 16),
          _buildInterestsGrid(themeManager),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title, IconData icon, ThemeManager themeManager) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: themeManager.primaryColor.withOpacity(0.2),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: themeManager.primaryColor, size: 20),
        ),
        const SizedBox(width: 12),
        Text(
          title,
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w700,
            color: themeManager.primaryColor,
          ),
        ),
      ],
    );
  }

  Widget _buildInfoContainer(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: themeManager.primaryColor.withOpacity(0.1),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: themeManager.primaryColor.withOpacity(0.2),
        ),
      ),
      child: Row(
        children: [
          Icon(
            Icons.info_outline,
            color: themeManager.primaryColor,
            size: 20,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Tap to select interests that matter to you (${selectedInterests.length} selected)',
              style: TextStyle(
                fontSize: 14,
                color: themeManager.currentThemeData.colorScheme.onSurface,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInterestsGrid(ThemeManager themeManager) {
    return Wrap(
      spacing: 10,
      runSpacing: 10,
      children: FilterOptions.interestOptions.map((interest) {
        final selected = selectedInterests.contains(interest);
        return GestureDetector(
          onTap: () => onInterestToggle(interest),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
            decoration: BoxDecoration(
              gradient: selected
                  ? LinearGradient(
                      colors: [
                        themeManager.primaryColor,
                        themeManager.primaryColor.withOpacity(0.8),
                      ],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    )
                  : null,
              color: selected
                  ? null
                  : themeManager.currentThemeData.colorScheme.surface,
              borderRadius: BorderRadius.circular(25),
              border: Border.all(
                color: selected
                    ? themeManager.primaryColor
                    : themeManager.currentThemeData.colorScheme.outline
                        .withOpacity(0.3),
                width: selected ? 2 : 1,
              ),
              boxShadow: selected
                  ? [
                      BoxShadow(
                        color: themeManager.primaryColor.withOpacity(0.4),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ]
                  : [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.05),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (selected) ...[
                  Icon(
                    Icons.check_circle,
                    color: Colors.white,
                    size: 16,
                  ),
                  const SizedBox(width: 6),
                ],
                Text(
                  interest,
                  style: TextStyle(
                    color: selected
                        ? Colors.white
                        : themeManager.currentThemeData.colorScheme.onSurface,
                    fontSize: 14,
                    fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }
}