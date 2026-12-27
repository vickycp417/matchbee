import 'package:flutter/material.dart';
import '../../../shared/models/user_model.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../shared/widgets/modern/modern_button.dart';
import '../../filter/filter_screen.dart';
import 'profile_card_stack.dart';

class HomeBody extends StatelessWidget {
  final List<UserModel> matches;
  final int currentMatch;
  final bool isLoading;
  final String? errorMessage;
  final VoidCallback onLoadMatches;
  final Function(UserModel) onShowProfilePreview;
  final Function(bool) onHandleSwipe;
  final VoidCallback onHandleSuperLike;

  const HomeBody({
    super.key,
    required this.matches,
    required this.currentMatch,
    required this.isLoading,
    required this.errorMessage,
    required this.onLoadMatches,
    required this.onShowProfilePreview,
    required this.onHandleSwipe,
    required this.onHandleSuperLike,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.only(
          top: 16, // Additional padding below AppBar
          left: 16,
          right: 16,
          bottom: 16,
        ),
        child: _buildContent(context, theme),
      ),
    );
  }

  Widget _buildContent(BuildContext context, ThemeData theme) {
    if (isLoading) {
      return Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                color: theme.colorScheme.primary,
                strokeWidth: 3,
              ),
              const SizedBox(height: 24),
              Text(
                'Finding your perfect matches...',
                style: theme.textTheme.titleMedium?.copyWith(
                  color: theme.colorScheme.onSurface,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }

    if (errorMessage != null) {
      return Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.error_outline,
                size: 64,
                color: theme.colorScheme.error,
              ),
              const SizedBox(height: 16),
              Text(
                'Oops! Something went wrong',
                style: theme.textTheme.headlineSmall?.copyWith(
                  color: theme.colorScheme.onSurface,
                  fontWeight: FontWeight.w600,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                errorMessage!,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              ModernButton(
                text: 'Try Again',
                onPressed: onLoadMatches,
                style: ModernButtonStyle.primary,
                size: ModernButtonSize.medium,
                icon: Icons.refresh,
              ),
            ],
          ),
        ),
      );
    }

    if (matches.isEmpty) {
      return Center(
        child: ModernCard(
          showGradient: true,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.favorite_border,
                size: 80,
                color: theme.colorScheme.primary,
              ),
              const SizedBox(height: 24),
              Text(
                'No more matches!',
                style: theme.textTheme.headlineMedium?.copyWith(
                  color: theme.colorScheme.onSurface,
                  fontWeight: FontWeight.w700,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Text(
                'Try adjusting your filters or check back later for new profiles.',
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 32),
              Row(
                children: [
                  Expanded(
                    child: ModernButton(
                      text: 'Adjust Filters',
                      onPressed: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const FilterScreen()),
                        ).then((result) {
                          if (result == true) {
                            onLoadMatches();
                          }
                        });
                      },
                      style: ModernButtonStyle.outline,
                      size: ModernButtonSize.medium,
                      icon: Icons.tune,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: ModernButton(
                      text: 'Refresh',
                      onPressed: onLoadMatches,
                      style: ModernButtonStyle.gradient,
                      size: ModernButtonSize.medium,
                      icon: Icons.refresh,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: ProfileCardStack(
            matches: matches,
            currentMatch: currentMatch,
            onShowProfilePreview: onShowProfilePreview,
            onHandleSwipe: onHandleSwipe,
            onHandleSuperLike: onHandleSuperLike,
          ),
        ),
      ],
    );
  }
}