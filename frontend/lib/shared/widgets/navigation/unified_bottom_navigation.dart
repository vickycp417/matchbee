import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../features/home/home_screen.dart';
import '../../../features/discovery/discovery_screen.dart';
import '../../../features/matching/matches_screen.dart';
import '../../../features/chat/chat_list_screen.dart';
import '../../../features/dating_posts/dating_posts_screen.dart';
import '../../../features/profile/profile_screen.dart';
import '../../../core/services/match/likes_notification_service.dart';

class UnifiedBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final Function(int)? onTabChanged;
  
  const UnifiedBottomNavigation({
    super.key,
    required this.currentIndex,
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
              _buildMatchesNavItem(context),
              _buildNavItem(Icons.chat_bubble_rounded, 'Messages', 3, context),
              _buildNavItem(Icons.favorite_rounded, 'Posts', 4, context),
              _buildNavItem(Icons.person_rounded, 'Profile', 5, context),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMatchesNavItem(BuildContext context) {
    return Consumer<LikesNotificationService>(
      builder: (context, likesService, child) {
        // Safety check for disposed service
        if (likesService.isDisposed) {
          return _buildMatchesNavItemFallback(context);
        }
        
        final isActive = currentIndex == 2;
        
        return GestureDetector(
          onTap: () {
            if (!isActive) {
              _navigateToTab(context, 2);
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
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.people_rounded,
                      color: isActive
                          ? const Color(0xFF00ffff)
                          : const Color(0xFF9CABBA),
                      size: 24,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Matches',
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
                // Notification dot for new likes
                if (likesService.hasNewLikes)
                  Positioned(
                    right: 0,
                    top: -2,
                    child: Container(
                      width: 12,
                      height: 12,
                      decoration: BoxDecoration(
                        color: Colors.red,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: const Color(0xFF1a1a2e),
                          width: 1.5,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.5),
                            blurRadius: 4,
                            offset: const Offset(0, 1),
                          ),
                        ],
                      ),
                      child: Center(
                        child: Text(
                          likesService.newLikesCount > 9 
                              ? '9+' 
                              : likesService.newLikesCount.toString(),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 7,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildMatchesNavItemFallback(BuildContext context) {
    return _buildNavItem(Icons.people_rounded, 'Matches', 2, context);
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
        if (!isActive) {
          _navigateToTab(context, index);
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

  void _navigateToTab(BuildContext context, int index) {
    try {
      if (onTabChanged != null) {
        onTabChanged!(index);
        return;
      }
      
      // Simple direct navigation using MaterialPageRoute
      Widget targetScreen;
      switch (index) {
        case 0:
          targetScreen = const HomeScreen(showBottomNav: true);
          break;
        case 1:
          targetScreen = const DiscoveryScreen(showBottomNav: true);
          break;
        case 2:
          targetScreen = const MatchesScreen(showBottomNav: true);
          break;
        case 3:
          targetScreen = const ChatListScreen(showBottomNav: true);
          break;
        case 4:
          targetScreen = const DatingPostsScreen(showBottomNav: true);
          break;
        case 5:
          targetScreen = const ProfileScreen(showBottomNav: true);
          break;
        default:
          return;
      }
      
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (context) => targetScreen),
      );
    } catch (e) {
      debugPrint('Navigation error: $e');
    }
  }
}