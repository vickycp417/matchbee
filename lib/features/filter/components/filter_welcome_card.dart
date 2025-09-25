import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../core/theme/theme_manager.dart';

class FilterWelcomeCard extends StatelessWidget {
  const FilterWelcomeCard({super.key});

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return ModernCard(
      showGradient: true,
      gradientColors: [
        themeManager.primaryColor.withOpacity(0.15),
        themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.1),
      ],
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(50),
            ),
            child: Icon(Icons.tune, color: themeManager.primaryColor, size: 32),
          ),
          const SizedBox(height: 16),
          Text(
            'Customize Your Experience',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: themeManager.primaryColor,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(
            'Set your preferences below to find exactly who you\'re looking for. The more specific you are, the better your matches will be!',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              height: 1.4,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: themeManager.primaryColor.withOpacity(0.3),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.lightbulb_outline,
                  color: themeManager.primaryColor,
                  size: 16,
                ),
                const SizedBox(width: 6),
                Text(
                  'Tip: You can always change these later',
                  style: TextStyle(
                    fontSize: 12,
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}