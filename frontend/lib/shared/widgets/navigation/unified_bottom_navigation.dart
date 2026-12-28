import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/services/match/likes_notification_service.dart';
import '../../../features/chat/chat_list_screen.dart';
import '../../../features/dating_posts/dating_posts_screen.dart';
import '../../../features/discovery/discovery_screen.dart';
import '../../../features/home/home_screen.dart';
import '../../../features/matching/matches_screen.dart';
import '../../../features/profile/profile_screen.dart';

class UnifiedBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int>? onTabChanged;

  const UnifiedBottomNavigation({
    super.key,
    required this.currentIndex,
    this.onTabChanged,
  });

  static const _destinations = [
    (Icons.home_outlined, Icons.home_rounded, 'Home'),
    (Icons.explore_outlined, Icons.explore_rounded, 'Discover'),
    (Icons.people_outline_rounded, Icons.people_rounded, 'Matches'),
    (Icons.chat_bubble_outline_rounded, Icons.chat_bubble_rounded, 'Messages'),
    (Icons.favorite_outline_rounded, Icons.favorite_rounded, 'Posts'),
    (Icons.person_outline_rounded, Icons.person_rounded, 'Profile'),
  ];

  @override
  Widget build(BuildContext context) {
    return Consumer<LikesNotificationService>(
      builder: (context, likesService, _) {
        return NavigationBar(
          selectedIndex: currentIndex.clamp(0, _destinations.length - 1),
          height: 68,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          onDestinationSelected: (index) => _navigateToTab(context, index),
          destinations: [
            for (var index = 0; index < _destinations.length; index++)
              NavigationDestination(
                icon:
                    index == 2 &&
                            !likesService.isDisposed &&
                            likesService.hasNewLikes
                        ? Badge(
                          smallSize: 8,
                          backgroundColor:
                              Theme.of(context).colorScheme.primary,
                          child: Icon(_destinations[index].$1),
                        )
                        : Icon(_destinations[index].$1),
                selectedIcon: Icon(_destinations[index].$2),
                label: _destinations[index].$3,
              ),
          ],
        );
      },
    );
  }

  void _navigateToTab(BuildContext context, int index) {
    if (index == currentIndex) return;
    if (onTabChanged case final callback?) {
      callback(index);
      return;
    }

    final Widget screen = switch (index) {
      0 => const HomeScreen(showBottomNav: true),
      1 => const DiscoveryScreen(showBottomNav: true),
      2 => const MatchesScreen(showBottomNav: true),
      3 => const ChatListScreen(showBottomNav: true),
      4 => const DatingPostsScreen(showBottomNav: true),
      5 => const ProfileScreen(showBottomNav: true),
      _ => const HomeScreen(showBottomNav: true),
    };
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (_) => screen),
    );
  }
}
