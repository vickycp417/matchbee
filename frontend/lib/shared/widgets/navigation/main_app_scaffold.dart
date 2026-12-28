import 'package:flutter/material.dart';
import '../../../features/home/home_screen.dart';
import '../../../features/discovery/discovery_screen.dart';
import '../../../features/matching/matches_screen.dart';
import '../../../features/chat/chat_list_screen.dart';
import '../../../features/dating_posts/dating_posts_screen.dart';
import '../../../features/profile/profile_screen.dart';

class MainAppScaffold extends StatefulWidget {
  final int initialIndex;

  const MainAppScaffold({super.key, this.initialIndex = 0});

  @override
  State<MainAppScaffold> createState() => _MainAppScaffoldState();
}

class _MainAppScaffoldState extends State<MainAppScaffold> {
  late int _currentIndex;
  late PageController _pageController;

  final List<Widget> _pages = [
    const HomeScreen(showBottomNav: false),
    const DiscoveryScreen(showBottomNav: false),
    const MatchesScreen(showBottomNav: false),
    const ChatListScreen(showBottomNav: false),
    const DatingPostsScreen(showBottomNav: false),
    const ProfileScreen(showBottomNav: false),
  ];

  final List<NavItem> _navItems = [
    NavItem(
      icon: Icons.home_outlined,
      selectedIcon: Icons.home_rounded,
      label: 'Home',
    ),
    NavItem(
      icon: Icons.explore_outlined,
      selectedIcon: Icons.explore_rounded,
      label: 'Discover',
    ),
    NavItem(
      icon: Icons.people_outline_rounded,
      selectedIcon: Icons.people_rounded,
      label: 'Matches',
    ),
    NavItem(
      icon: Icons.chat_bubble_outline_rounded,
      selectedIcon: Icons.chat_bubble_rounded,
      label: 'Messages',
    ),
    NavItem(
      icon: Icons.favorite_outline_rounded,
      selectedIcon: Icons.favorite_rounded,
      label: 'Posts',
    ),
    NavItem(
      icon: Icons.person_outline_rounded,
      selectedIcon: Icons.person_rounded,
      label: 'Profile',
    ),
  ];

  @override
  void initState() {
    super.initState();
    _currentIndex = widget.initialIndex;
    _pageController = PageController(initialPage: _currentIndex);
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _onTabTapped(int index) {
    if (_currentIndex != index) {
      setState(() {
        _currentIndex = index;
      });
      _pageController.animateToPage(
        index,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: PageView(
        controller: _pageController,
        onPageChanged: (index) {
          setState(() {
            _currentIndex = index;
          });
        },
        children: _pages,
      ),
      bottomNavigationBar: _buildBottomNavigation(),
    );
  }

  Widget _buildBottomNavigation() {
    return NavigationBar(
      selectedIndex: _currentIndex,
      onDestinationSelected: _onTabTapped,
      height: 68,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      destinations: _navItems
          .map(
            (item) => NavigationDestination(
              icon: Icon(item.icon),
              selectedIcon: Icon(item.selectedIcon),
              label: item.label,
            ),
          )
          .toList(growable: false),
    );
  }
}

class NavItem {
  final IconData icon;
  final IconData selectedIcon;
  final String label;

  NavItem({
    required this.icon,
    required this.selectedIcon,
    required this.label,
  });
}

// Navigation Helper Class
class GlobalNavigation {
  static final GlobalKey<_MainAppScaffoldState> _scaffoldKey =
      GlobalKey<_MainAppScaffoldState>();

  static GlobalKey<_MainAppScaffoldState> get scaffoldKey => _scaffoldKey;

  // Navigate to a specific tab
  static void navigateToTab(int index) {
    _scaffoldKey.currentState?._onTabTapped(index);
  }

  // Tab indices for easy reference
  static const int homeTab = 0;
  static const int discoveryTab = 1;
  static const int matchesTab = 2;
  static const int messagesTab = 3;
  static const int datingPostsTab = 4;
  static const int profileTab = 5;
}
