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
    NavItem(icon: Icons.home_rounded, label: 'Fishing'),
    NavItem(icon: Icons.explore_rounded, label: 'Discover'),
    NavItem(icon: Icons.people_rounded, label: 'Matches'),
    NavItem(icon: Icons.chat_bubble_rounded, label: 'Messages'),
    NavItem(icon: Icons.favorite_rounded, label: 'Posts'),
    NavItem(icon: Icons.person_rounded, label: 'Profile'),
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
            children: _navItems.asMap().entries.map((entry) {
              final index = entry.key;
              final item = entry.value;
              final isActive = _currentIndex == index;

              return GestureDetector(
                onTap: () => _onTabTapped(index),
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
                        item.icon,
                        color: isActive
                            ? const Color(0xFF00ffff)
                            : const Color(0xFF9CABBA),
                        size: 24,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        item.label,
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
            }).toList(),
          ),
        ),
      ),
    );
  }
}

class NavItem {
  final IconData icon;
  final String label;

  NavItem({required this.icon, required this.label});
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