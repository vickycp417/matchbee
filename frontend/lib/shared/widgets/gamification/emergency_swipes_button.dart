import 'package:flutter/material.dart';
import '../../models/gamification/gamification_models_barrel.dart';
import '../../../features/gamification/widgets/emergency_swipes_section.dart';

class EmergencySwipesButton extends StatelessWidget {
  final SwipeStatus swipeStatus;
  final VoidCallback? onRefresh;

  const EmergencySwipesButton({
    super.key,
    required this.swipeStatus,
    this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (!swipeStatus.canEarnEmergency || 
        (swipeStatus.maxDailySwipes - swipeStatus.dailySwipes) > 5) {
      return const SizedBox.shrink();
    }

    return GestureDetector(
      onTap: () => _showEmergencySwipesBottomSheet(context),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF1D5145).withOpacity(0.3),
              Color(0xFF1D5145).withOpacity(0.1),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: Color(0xFF1D5145).withOpacity(0.5),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: Color(0xFF1D5145).withOpacity(0.2),
              blurRadius: 8,
              spreadRadius: 0,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Color(0xFF1D5145),
                    Color(0xFF1D5145).withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(
                Icons.flash_on,
                color: Colors.white,
                size: 16,
              ),
            ),
            const SizedBox(width: 8),
            const Text(
              'Get More Swipes',
              style: TextStyle(
                color: Color(0xFF1D5145),
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showEmergencySwipesBottomSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF173D35),
              Color(0xFFF6F7F3),
            ],
          ),
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: DraggableScrollableSheet(
          initialChildSize: 0.6,
          minChildSize: 0.4,
          maxChildSize: 0.9,
          builder: (context, scrollController) => SingleChildScrollView(
            controller: scrollController,
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Handle bar
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Color(0xFF5E6C66).withOpacity(0.5),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Title
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            Color(0xFF1D5145),
                            Color(0xFF1D5145).withOpacity(0.8),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.flash_on,
                        color: Colors.white,
                        size: 24,
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Text(
                        'Emergency Swipes',
                        style: TextStyle(
                          color: Color(0xFF245E4E),
                          fontSize: 24,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(
                        Icons.close,
                        color: Color(0xFF5E6C66),
                      ),
                    ),
                  ],
                ),
                
                const SizedBox(height: 8),
                
                const Text(
                  'Running low on swipes? Earn more through these quick activities!',
                  style: TextStyle(
                    color: Color(0xFF5E6C66),
                    fontSize: 16,
                  ),
                ),
                
                const SizedBox(height: 20),
                
                // Emergency swipes section
                EmergencySwipesSection(
                  swipeStatus: swipeStatus,
                  onRefresh: () {
                    onRefresh?.call();
                    Navigator.pop(context);
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}