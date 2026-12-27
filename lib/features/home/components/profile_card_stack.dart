import 'package:flutter/material.dart';
import '../../../shared/models/user_model.dart';
import '../../../shared/widgets/modern/modern_profile_card.dart';

class ProfileCardStack extends StatelessWidget {
  final List<UserModel> matches;
  final int currentMatch;
  final Function(UserModel) onShowProfilePreview;
  final Function(bool) onHandleSwipe;
  final VoidCallback onHandleSuperLike;

  const ProfileCardStack({
    super.key,
    required this.matches,
    required this.currentMatch,
    required this.onShowProfilePreview,
    required this.onHandleSwipe,
    required this.onHandleSuperLike,
  });

  @override
  Widget build(BuildContext context) {
    if (currentMatch >= matches.length) {
      return _buildNoMoreMatchesCard();
    }

    print('🎴 ProfileCardStack - Current: $currentMatch, Total: ${matches.length}');
    if (currentMatch < matches.length) {
      print('  Current user: ${matches[currentMatch].name}');
    }
    if (currentMatch + 1 < matches.length) {
      print('  Next user: ${matches[currentMatch + 1].name}');
    }
    if (currentMatch + 2 < matches.length) {
      print('  Third user: ${matches[currentMatch + 2].name}');
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      child: Stack(
        children: [
          // Background card (next card)
          if (currentMatch + 1 < matches.length)
            Positioned.fill(
              child: Transform.scale(
                scale: 0.95,
                child: Transform.translate(
                  offset: const Offset(0, 10),
                  child: Opacity(
                    opacity: 0.6,
                    child: ModernProfileCard(
                      key: ValueKey('card_${matches[currentMatch + 1].id}'),
                      user: matches[currentMatch + 1],
                      showActions: false,
                    ),
                  ),
                ),
              ),
            ),
          
          // Third card (even more background)
          if (currentMatch + 2 < matches.length)
            Positioned.fill(
              child: Transform.scale(
                scale: 0.9,
                child: Transform.translate(
                  offset: const Offset(0, 20),
                  child: Opacity(
                    opacity: 0.3,
                    child: ModernProfileCard(
                      key: ValueKey('card_${matches[currentMatch + 2].id}'),
                      user: matches[currentMatch + 2],
                      showActions: false,
                    ),
                  ),
                ),
              ),
            ),
          
          // Current card (swipeable)
          Positioned.fill(
            child: ModernProfileCard(
              key: ValueKey('card_${matches[currentMatch].id}'),
              user: matches[currentMatch],
              onLike: () => onHandleSwipe(true),
              onPass: () => onHandleSwipe(false),
              onSuperLike: onHandleSuperLike,
              onTap: () => onShowProfilePreview(matches[currentMatch]),
              showActions: true,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNoMoreMatchesCard() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFF1B2127),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.3),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.favorite_border, size: 80, color: Color(0xFF94A3B8)),
            SizedBox(height: 16),
            Text(
              'No more matches!',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            SizedBox(height: 8),
            Text(
              'Check back later for new profiles',
              style: TextStyle(fontSize: 16, color: Color(0xFF94A3B8)),
            ),
          ],
        ),
      ),
    );
  }
}