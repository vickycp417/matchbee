// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import '../../../core/theme/theme_manager.dart';
import '../modern/modern_card.dart';
import '../modern/modern_button.dart';

class ProfileLoadingWidget extends StatelessWidget {
  final ThemeManager themeManager;

  const ProfileLoadingWidget({
    super.key,
    required this.themeManager,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            themeManager.primaryColor.withValues(alpha: 0.1),
            themeManager.currentThemeData.scaffoldBackgroundColor,
          ],
        ),
      ),
      child: Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(50),
                ),
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(
                    themeManager.primaryColor,
                  ),
                  strokeWidth: 4,
                ),
              ),
              const SizedBox(height: 24),
              Text(
                'Loading your profile...',
                style: TextStyle(
                  color: themeManager.currentThemeData.colorScheme.onSurface,
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Getting everything ready for you',
                style: TextStyle(
                  color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                  fontSize: 14,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class ProfileErrorWidget extends StatelessWidget {
  final ThemeManager themeManager;
  final String error;
  final VoidCallback onRetry;

  const ProfileErrorWidget({
    super.key,
    required this.themeManager,
    required this.error,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ModernCard(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: themeManager.currentThemeData.colorScheme.error
                    .withOpacity(0.1),
                borderRadius: BorderRadius.circular(50),
              ),
              child: Icon(
                Icons.error_outline,
                size: 64,
                color: themeManager.currentThemeData.colorScheme.error,
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Oops! Something went wrong',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w700,
                color: themeManager.currentThemeData.colorScheme.onSurface,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              error,
              style: TextStyle(
                fontSize: 16,
                color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ModernButton(
              text: 'Try Again',
              onPressed: onRetry,
              style: ModernButtonStyle.gradient,
              size: ModernButtonSize.medium,
              icon: Icons.refresh,
            ),
          ],
        ),
      ),
    );
  }
}