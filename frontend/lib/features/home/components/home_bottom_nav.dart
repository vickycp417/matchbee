import 'package:flutter/material.dart';
import '../../../shared/widgets/navigation/main_app_scaffold.dart';

class HomeBottomNavigation extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int>? onTabChanged;

  const HomeBottomNavigation({
    super.key,
    this.currentIndex = 0,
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
    return NavigationBar(
      selectedIndex: currentIndex.clamp(0, _destinations.length - 1),
      height: 68,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      onDestinationSelected: (index) {
        if (onTabChanged != null) {
          onTabChanged!(index);
        } else {
          GlobalNavigation.navigateToTab(index);
        }
      },
      destinations: [
        for (final destination in _destinations)
          NavigationDestination(
            icon: Icon(destination.$1),
            selectedIcon: Icon(destination.$2),
            label: destination.$3,
          ),
      ],
    );
  }
}
