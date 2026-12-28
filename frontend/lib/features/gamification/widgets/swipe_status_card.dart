import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class SwipeStatusCard extends StatelessWidget {
  final SwipeStatus swipeStatus;

  const SwipeStatusCard({
    super.key,
    required this.swipeStatus,
  });

  @override
  Widget build(BuildContext context) {
    final swipesRemaining = swipeStatus.maxDailySwipes - swipeStatus.dailySwipes;
    final progressPercentage = swipeStatus.dailySwipes / swipeStatus.maxDailySwipes;
    
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF173D35).withOpacity(0.9),
            Color(0xFFF6F7F3).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: Color(0xFF245E4E).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Color(0xFF245E4E).withOpacity(0.1),
            blurRadius: 12,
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
                  gradient: LinearGradient(
                    colors: [
                      Color(0xFFD8B46D),
                      Color(0xFFD8B46D).withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.swipe,
                  color: Colors.white,
                  size: 20,
                ),
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Swipes',
                  style: TextStyle(
                    color: Color(0xFF245E4E),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 12),
          
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                swipesRemaining.toString(),
                style: const TextStyle(
                  color: Color(0xFFD8B46D),
                  fontSize: 28,
                  fontWeight: FontWeight.w700,
                  shadows: [
                    Shadow(
                      color: Color(0xFFD8B46D),
                      blurRadius: 8,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              const Padding(
                padding: EdgeInsets.only(bottom: 4),
                child: Text(
                  'left',
                  style: TextStyle(
                    color: Color(0xFF5E6C66),
                    fontSize: 14,
                    fontWeight: FontWeight.w400,
                  ),
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 8),
          
          // Progress bar
          Container(
            height: 6,
            decoration: BoxDecoration(
              color: Color(0xFF5E6C66).withOpacity(0.2),
              borderRadius: BorderRadius.circular(3),
            ),
            child: FractionallySizedBox(
              alignment: Alignment.centerLeft,
              widthFactor: progressPercentage,
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0xFFD8B46D),
                      Color(0xFFD8B46D).withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
            ),
          ),
          
          const SizedBox(height: 8),
          
          Text(
            '${swipeStatus.dailySwipes}/${swipeStatus.maxDailySwipes} used',
            style: const TextStyle(
              color: Color(0xFF5E6C66),
              fontSize: 12,
              fontWeight: FontWeight.w400,
            ),
          ),
          
          const SizedBox(height: 12),
          
          // Emergency swipes
          if (swipeStatus.emergencySwipes > 0) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Color(0xFF1D5145).withOpacity(0.2),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: Color(0xFF1D5145).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.flash_on,
                    color: Color(0xFF1D5145),
                    size: 14,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '${swipeStatus.emergencySwipes} emergency',
                    style: const TextStyle(
                      color: Color(0xFF1D5145),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ] else if (swipeStatus.canEarnEmergency) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Color(0xFF245E4E).withOpacity(0.2),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: Color(0xFF245E4E).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.add_circle_outline,
                    color: Color(0xFF245E4E),
                    size: 14,
                  ),
                  SizedBox(width: 4),
                  Text(
                    'Earn more',
                    style: TextStyle(
                      color: Color(0xFF245E4E),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ],
          
          // Next refresh time
          if (swipeStatus.nextRefresh != null) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(
                  Icons.schedule,
                  color: Color(0xFF5E6C66),
                  size: 12,
                ),
                const SizedBox(width: 4),
                Text(
                  'Refills ${_formatTimeUntilRefresh(swipeStatus.nextRefresh!)}',
                  style: const TextStyle(
                    color: Color(0xFF5E6C66),
                    fontSize: 11,
                    fontWeight: FontWeight.w400,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  String _formatTimeUntilRefresh(DateTime nextRefresh) {
    final now = DateTime.now();
    final difference = nextRefresh.difference(now);
    
    if (difference.inHours > 0) {
      return 'in ${difference.inHours}h ${difference.inMinutes % 60}m';
    } else if (difference.inMinutes > 0) {
      return 'in ${difference.inMinutes}m';
    } else {
      return 'soon';
    }
  }
}