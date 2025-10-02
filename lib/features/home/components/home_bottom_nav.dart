import 'package:flutter/material.dart';
import '../../../shared/widgets/navigation/main_app_scaffold.dart';

class HomeBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final Function(int)? onTabChanged;
  
  const HomeBottomNavigation({
    super.key,
    this.currentIndex = 0,
    this.onTabChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFF1a1a2e),
        border: Border(
          top: BorderSide(
            color: Color(0xFF00ffff),
            width: 0.5,
          ),
        ),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildNavItem(Icons.home_rounded, 'Fishing', 0, context),
              _buildNavItem(Icons.explore_rounded, 'Discover', 1, context),
              _buildNavItem(Icons.people_rounded, 'Matches', 2, context),
              _buildNavItem(Icons.chat_bubble_rounded, 'Messages', 3, context),
              _buildNavItem(Icons.person_rounded, 'Profile', 4, context),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem(
    IconData icon,
    String label,
    int index,
    BuildContext context,
  ) {
    final isActive = currentIndex == index;
    
    return GestureDetector(
      onTap: () {
        try {
          if (onTabChanged != null && !isActive) {
            onTabChanged!(index);
          } else {
            // Use GlobalNavigation as fallback
            GlobalNavigation.navigateToTab(index);
          }
        } catch (e) {
          // Fallback navigation in case of errors
          debugPrint('Navigation error: $e');
        }
      },
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: isActive ? const Color(0xFF00ffff).withOpacity(0.1) : null,
          border: isActive
              ? Border.all(
                  color: const Color(0xFF00ffff),
                  width: 1,
                )
              : null,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color: isActive
                  ? const Color(0xFF00ffff)
                  : const Color(0xFF9CABBA),
              size: 24,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: isActive
                    ? const Color(0xFF00ffff)
                    : const Color(0xFF9CABBA),
                fontSize: 11,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
            if (isActive) ...[
              const SizedBox(height: 2),
              Container(
                width: 16,
                height: 2,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(1),
                  color: const Color(0xFF00ffff),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}