import 'package:flutter/material.dart';
import '../navigation/main_app_scaffold.dart';

class ProfileBottomNavigation extends StatelessWidget {
  const ProfileBottomNavigation({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFF173D35),
        border: Border(
          top: BorderSide(
            color: Color(0xFF245E4E),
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
    final isActive = index == 4; // Profile tab is always active in profile screen
    
    return GestureDetector(
      onTap: () {
        try {
          // Use GlobalNavigation to navigate to different tabs
          GlobalNavigation.navigateToTab(index);
        } catch (e) {
          // Fallback navigation in case of errors
          debugPrint('Navigation error: $e');
        }
      },
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: isActive ? Color(0xFF245E4E).withOpacity(0.1) : null,
          border: isActive
              ? Border.all(
                  color: Color(0xFF245E4E),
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
                  ? Color(0xFF245E4E)
                  : Color(0xFF5E6C66),
              size: 24,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: isActive
                    ? Color(0xFF245E4E)
                    : Color(0xFF5E6C66),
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
                  color: Color(0xFF245E4E),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}