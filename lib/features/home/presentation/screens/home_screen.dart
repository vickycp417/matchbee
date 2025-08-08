import 'package:matchgpt/features/matching/presentation/screens/likes/who_likes_you_screen.dart';
import 'package:matchgpt/features/matching/presentation/widgets/likes_counter_badge.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../../core/constants/app_constants.dart';
import '../../../../shared/models/user_model.dart';
import '../../../../core/services/location_service.dart';
import '../../../../core/services/token_manager.dart';
import '../../../matching/data/services/matching_api_service.dart';

import '../../../../shared/widgets/cards/swipeable_profile_card.dart';
import '../widgets/profile_preview_sheet.dart';
import '../../../../core/theme/theme_manager.dart';
import '../../../../core/theme/screens/theme_screen.dart';
import '../../../profile/presentation/screens/profile_screen.dart';
import '../../../debug/presentation/screens/location_debug_screen.dart';
import '../../../auth/presentation/screens/email_input_screen.dart';
import '../../../matching/presentation/screens/matches_screen.dart';
import '../../../chat/presentation/screens/chat_list_screen.dart';
import '../../../notifications/presentation/screens/notifications_screen.dart';
import '../../../discovery/presentation/screens/discovery_screen.dart';
import 'filter_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  int _currentIndex = 0;
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final MatchingApiService _matchingService = MatchingApiService();

  List<UserModel> _matches = [];
  int _currentMatch = 0;
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    // Update location when home screen is opened
    LocationService().updateLocationSilently();
    _loadMatches();
  }

  Future<void> _loadMatches() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      // Get current location for better recommendations
      double? latitude, longitude;
      try {
        // Try to get stored location first (fastest)
        final storedLocation = await LocationService().getStoredLocation();
        if (storedLocation != null) {
          latitude = storedLocation['latitude'];
          longitude = storedLocation['longitude'];
        } else {
          // If no stored location, trigger a location update
          await LocationService().updateUserLocation();
          final updatedLocation = await LocationService().getStoredLocation();
          if (updatedLocation != null) {
            latitude = updatedLocation['latitude'];
            longitude = updatedLocation['longitude'];
          }
        }
      } catch (e) {
        // Continue without location if it fails
        print('Location not available: $e');
      }

      final response = await _matchingService.getRecommendations(
        latitude: latitude,
        longitude: longitude,
        limit: 20,
      );

      final users =
          (response['users'] as List?)
              ?.map((user) => UserModel.fromJson(user))
              .toList() ??
          [];

      setState(() {
        _matches = users;
        _currentMatch = 0;
        _isLoading = false;
      });

      if (_matches.isEmpty) {
        setState(() {
          _errorMessage = 'No matches found. Try adjusting your filters!';
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load matches: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _handleSwipe(bool isLike) async {
    if (_matches.isEmpty || _currentMatch >= _matches.length) return;

    // Record the swipe
    await _recordSwipe(isLike);

    // Move to next match
    setState(() {
      _currentMatch++;

      // Load more matches if running low
      if (_currentMatch >= _matches.length - 3) {
        _loadMoreMatches();
      }
    });
  }

  Future<void> _loadMoreMatches() async {
    try {
      double? latitude, longitude;
      final storedLocation = await LocationService().getStoredLocation();
      if (storedLocation != null) {
        latitude = storedLocation['latitude'];
        longitude = storedLocation['longitude'];
      }

      final response = await _matchingService.getRecommendations(
        latitude: latitude,
        longitude: longitude,
        limit: 10,
        page: (_matches.length ~/ 10) + 1,
      );

      final newUsers =
          (response['users'] as List?)
              ?.map((user) => UserModel.fromJson(user))
              .toList() ??
          [];

      setState(() {
        _matches.addAll(newUsers);
      });
    } catch (e) {
      // Silently fail - don't interrupt user experience
      debugPrint('Failed to load more matches: $e');
    }
  }

  void _swipeLeft() {
    _handleSwipe(false);
  }

  void _swipeRight() {
    _handleSwipe(true);
  }

  Future<void> _recordSwipe(bool isLike) async {
    if (_matches.isEmpty) return;

    final currentUser = _matches[_currentMatch];
    try {
      final response = await _matchingService.swipeProfile(
        currentUser.id,
        isLike ? 'like' : 'pass',
      );

      // Check if it's a match
      if (isLike && response['isMatch'] == true) {
        _showMatchDialog(currentUser);
      }
    } catch (e) {
      print('Failed to record swipe: $e');
      // Continue anyway - don't block the UI
    }
  }

  void _showMatchDialog(UserModel matchedUser) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder:
          (context) => Dialog(
            backgroundColor: Colors.transparent,
            child: Container(
              padding: const EdgeInsets.all(32),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.pink.withValues(alpha: 0.9),
                    Colors.purple.withValues(alpha: 0.9),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('🎉', style: TextStyle(fontSize: 60)),
                  const SizedBox(height: 16),
                  const Text(
                    "It's a Match!",
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      CircleAvatar(
                        radius: 30,
                        backgroundImage:
                            matchedUser.profilePictures.isNotEmpty
                                ? NetworkImage(
                                  matchedUser.profilePictures.first,
                                )
                                : null,
                        child:
                            matchedUser.profilePictures.isEmpty
                                ? const Icon(Icons.person, size: 30)
                                : null,
                      ),
                      const SizedBox(width: 16),
                      const Icon(Icons.favorite, color: Colors.white, size: 24),
                      const SizedBox(width: 16),
                      const CircleAvatar(
                        radius: 30,
                        child: Icon(Icons.person, size: 30),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'You and ${matchedUser.name} liked each other!',
                    style: const TextStyle(color: Colors.white, fontSize: 16),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 24),
                  Row(
                    children: [
                      Expanded(
                        child: TextButton(
                          onPressed: () => Navigator.pop(context),
                          child: const Text(
                            'Keep Swiping',
                            style: TextStyle(color: Colors.white),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            Navigator.pop(context);
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => const ChatListScreen(),
                              ),
                            );
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: Colors.pink,
                          ),
                          child: const Text('Send Message'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
    );
  }

  void _showProfilePreview(UserModel user) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => ProfilePreviewSheet(
            user: user,
            onLike: () {
              Navigator.pop(context);
              _handleSwipe(true);
            },
            onPass: () {
              Navigator.pop(context);
              _handleSwipe(false);
            },
            onViewFull: () {
              // This callback is no longer used since View Full button was removed
              Navigator.pop(context);
            },
          ),
    );
  }

  void _showSnackBar(String message) {
    if (mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(message)));
    }
  }

  Future<void> _handleLogout() async {
    // Show confirmation dialog
    final shouldLogout = await showDialog<bool>(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          title: const Text('Logout'),
          content: const Text('Are you sure you want to logout?'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () => Navigator.of(context).pop(true),
              style: TextButton.styleFrom(foregroundColor: Colors.red),
              child: const Text('Logout'),
            ),
          ],
        );
      },
    );

    if (shouldLogout == true) {
      try {
        // Show loading indicator
        if (!mounted) return;
        showDialog(
          context: context,
          barrierDismissible: false,
          builder:
              (context) => const Center(child: CircularProgressIndicator()),
        );

        // Clear all authentication data
        await TokenManager().clearAuthData();

        // Navigate to login screen and clear navigation stack
        if (!mounted) return;
        Navigator.of(context).pop(); // Close loading dialog
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const EmailInputScreen()),
          (route) => false,
        );

        // Show success message
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Logged out successfully'),
            backgroundColor: Colors.green,
          ),
        );
      } catch (e) {
        // Handle logout error
        if (!mounted) return;
        Navigator.of(context).pop(); // Close loading dialog
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Logout failed: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      key: _scaffoldKey,
      appBar: _buildAppBar(themeManager),
      drawer: _buildDrawer(themeManager),
      body: _buildBody(),
      bottomNavigationBar: _buildBottomNavigation(themeManager),
    );
  }

  PreferredSizeWidget _buildAppBar(ThemeManager themeManager) {
    return AppBar(
      leading: IconButton(
        icon: const Icon(Icons.menu),
        onPressed: () => _scaffoldKey.currentState?.openDrawer(),
      ),
      title: const Text('Fishing'),
      backgroundColor: themeManager.primaryColor,
      actions: [
        LikesCounterBadge(
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
            );
          },
          child: IconButton(
            icon: const Icon(Icons.visibility),
            tooltip: 'Who Likes You',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
              );
            },
          ),
        ),
        IconButton(
          icon: const Icon(Icons.favorite_border),
          tooltip: 'Matches',
          onPressed: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const MatchesScreen()),
            );
          },
        ),
        IconButton(
          icon: const Icon(Icons.filter_alt_outlined),
          tooltip: 'Filter',
          onPressed: () {
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const FilterScreen()),
            ).then(
              (_) => _loadMatches(),
            ); // Reload matches when returning from filters
          },
        ),
        IconButton(
          icon: const Icon(Icons.refresh),
          tooltip: 'Refresh',
          onPressed: _loadMatches,
        ),
        PopupMenuButton<String>(
          icon: const Icon(Icons.more_vert),
          onSelected: (value) {
            switch (value) {
              case 'logout':
                _handleLogout();
                break;
            }
          },
          itemBuilder:
              (BuildContext context) => [
                const PopupMenuItem<String>(
                  value: 'logout',
                  child: Row(
                    children: [
                      Icon(Icons.logout, color: Colors.red),
                      SizedBox(width: 8),
                      Text('Logout', style: TextStyle(color: Colors.red)),
                    ],
                  ),
                ),
              ],
        ),
      ],
      elevation: 0,
    );
  }

  Widget _buildDrawer(ThemeManager themeManager) {
    return Drawer(
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          _buildDrawerHeader(themeManager),
          _buildDrawerItem(Icons.person, 'Profile', () {
            Navigator.pop(context);
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ProfileScreen()),
            );
          }),
          _buildDrawerItem(Icons.visibility, 'Who Likes You', () {
            Navigator.pop(context);
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
            );
          }),
          _buildDrawerItem(Icons.my_location, 'Update Location', () async {
            Navigator.pop(context); // Close drawer
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Updating location...')),
            );
            final success = await LocationService().forceUpdateLocation();
            if (!mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  success
                      ? 'Location updated successfully!'
                      : 'Failed to update location. Please check permissions.',
                ),
              ),
            );
          }),
          _buildDrawerItem(Icons.settings, 'Settings', () {
            Navigator.pop(context);
            // TODO: Navigate to settings screen
          }),
          _buildDrawerItem(Icons.palette, 'Theme', () {
            Navigator.pop(context);
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ThemeScreen()),
            );
          }),
          _buildDrawerItem(Icons.star, 'Premium', () {
            Navigator.pop(context);
            // TODO: Navigate to premium screen
          }),
          _buildDrawerItem(Icons.help_outline, 'Help & Support', () {
            Navigator.pop(context);
            // TODO: Navigate to help screen
          }),
          _buildDrawerItem(Icons.bug_report, 'Location Debug', () {
            Navigator.pop(context);
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const LocationDebugScreen()),
            );
          }),
          const Divider(),
          _buildDrawerItem(Icons.logout, 'Logout', () {
            Navigator.pop(context);
            _handleLogout();
          }),
        ],
      ),
    );
  }

  Widget _buildDrawerHeader(ThemeManager themeManager) {
    return FutureBuilder<Map<String, dynamic>?>(
      future: TokenManager().getUserData(),
      builder: (context, snapshot) {
        final userData = snapshot.data;
        final userName = userData?['name'] ?? 'User';
        final userEmail = userData?['email'] ?? '';
        final profilePictures = userData?['profilePictures'] as List?;
        final profileImage =
            profilePictures?.isNotEmpty == true
                ? profilePictures!.first
                : AppConstants.defaultProfileImage;

        return DrawerHeader(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                themeManager.primaryColor,
                themeManager.primaryColor.withValues(alpha: 0.8),
              ],
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              GestureDetector(
                onTap: () {
                  Navigator.pop(context);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ProfileScreen()),
                  );
                },
                child: CircleAvatar(
                  radius: 32,
                  backgroundImage: NetworkImage(profileImage),
                  onBackgroundImageError: (_, __) {},
                  child:
                      profileImage == AppConstants.defaultProfileImage
                          ? Icon(
                            Icons.person,
                            size: 32,
                            color: themeManager.primaryColor,
                          )
                          : null,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                userName,
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                  fontSize: 18,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              Text(
                userEmail.isNotEmpty ? userEmail : 'Tap to view profile',
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.8),
                  fontSize: 14,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildDrawerItem(IconData icon, String title, VoidCallback onTap) {
    return ListTile(leading: Icon(icon), title: Text(title), onTap: onTap);
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 16),
            Text('Finding your perfect matches...'),
          ],
        ),
      );
    }

    if (_errorMessage != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, size: 64, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              _errorMessage!,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 16, color: Colors.grey[600]),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _loadMatches,
              child: const Text('Try Again'),
            ),
          ],
        ),
      );
    }

    if (_matches.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.favorite_border, size: 64, color: Colors.grey[400]),
            const SizedBox(height: 16),
            const Text(
              'No more matches!',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'Try adjusting your filters or check back later.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey[600]),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _loadMatches,
              child: const Text('Refresh'),
            ),
          ],
        ),
      );
    }

    return Column(
      children: [
        // Enhanced progress indicator
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              if (_matches.isNotEmpty) ...[
                LinearProgressIndicator(
                  value: (_currentMatch + 1) / _matches.length,
                  backgroundColor: Colors.grey[300],
                  valueColor: AlwaysStoppedAnimation<Color>(
                    Provider.of<ThemeManager>(context).primaryColor,
                  ),
                ),
                const SizedBox(height: 8),
              ],
              Text(
                _matches.isNotEmpty
                    ? '${_currentMatch + 1} of ${_matches.length}'
                    : 'Loading matches...',
                style: TextStyle(color: Colors.grey[600], fontSize: 14),
              ),
            ],
          ),
        ),
        // Enhanced swipeable cards stack with scroll-up gesture
        Expanded(
          child: GestureDetector(
            onVerticalDragEnd: (details) {
              // Detect upward swipe to show profile preview
              if (details.primaryVelocity != null &&
                  details.primaryVelocity! < -500) {
                if (_matches.isNotEmpty && _currentMatch < _matches.length) {
                  _showProfilePreview(_matches[_currentMatch]);
                }
              }
            },
            child: Stack(
              children: [
                // Background cards (next 2 cards)
                for (int i = 2; i >= 0; i--)
                  if (_currentMatch + i < _matches.length)
                    Positioned.fill(
                      child: Padding(
                        padding: EdgeInsets.only(
                          top: i * 8.0,
                          left: i * 4.0,
                          right: i * 4.0,
                          bottom: i * 4.0,
                        ),
                        child: SwipeableProfileCard(
                          key: ValueKey(_matches[_currentMatch + i].id),
                          user: _matches[_currentMatch + i],
                          isTopCard: i == 0,
                          onTap:
                              i == 0
                                  ? () => _showProfilePreview(
                                    _matches[_currentMatch],
                                  )
                                  : null,
                          onSwipe: i == 0 ? _handleSwipe : null,
                        ),
                      ),
                    ),

                // Scroll-up hint indicator
                if (_matches.isNotEmpty && _currentMatch < _matches.length)
                  Positioned(
                    bottom: 120,
                    left: 0,
                    right: 0,
                    child: Center(
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.keyboard_arrow_up,
                              color: Colors.white,
                              size: 20,
                            ),
                            const SizedBox(width: 4),
                            const Text(
                              'Swipe up for profile',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        // Enhanced action buttons
        Padding(
          padding: const EdgeInsets.all(24),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              FloatingActionButton(
                heroTag: 'pass',
                onPressed:
                    _matches.isNotEmpty && _currentMatch < _matches.length
                        ? _swipeLeft
                        : null,
                backgroundColor: Colors.white,
                elevation: 4,
                child: const Icon(Icons.close, color: Colors.red, size: 28),
              ),
              FloatingActionButton(
                heroTag: 'profile',
                onPressed:
                    _matches.isNotEmpty && _currentMatch < _matches.length
                        ? () => _showProfilePreview(_matches[_currentMatch])
                        : null,
                backgroundColor: Colors.blue,
                elevation: 4,
                child: const Icon(Icons.person, color: Colors.white, size: 24),
              ),
              FloatingActionButton(
                heroTag: 'like',
                onPressed:
                    _matches.isNotEmpty && _currentMatch < _matches.length
                        ? _swipeRight
                        : null,
                backgroundColor: Colors.white,
                elevation: 4,
                child: const Icon(
                  Icons.favorite,
                  color: Colors.green,
                  size: 28,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildBottomNavigation(ThemeManager themeManager) {
    return BottomNavigationBar(
      currentIndex: _currentIndex,
      selectedItemColor: themeManager.primaryColor,
      unselectedItemColor: themeManager.textColor.withValues(alpha: 0.6),
      backgroundColor: themeManager.cardColor,
      onTap: (index) {
        setState(() {
          _currentIndex = index;
        });

        switch (index) {
          case 0:
            // Home - already here
            break;
          case 1:
            // Explore - Navigate to discovery screen
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const DiscoveryScreen()),
            );
            break;
          case 2:
            // Chat
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ChatListScreen()),
            );
            break;
          case 3:
            // Notifications
            Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const NotificationsScreen()),
            );
            break;
        }
      },
      items: const [
        BottomNavigationBarItem(icon: Icon(Icons.home), label: 'Home'),
        BottomNavigationBarItem(icon: Icon(Icons.explore), label: 'Explore'),
        BottomNavigationBarItem(
          icon: Icon(Icons.chat_bubble_outline),
          label: 'Chat',
        ),
        BottomNavigationBarItem(
          icon: Icon(Icons.notifications_none),
          label: 'Alerts',
        ),
      ],
      type: BottomNavigationBarType.fixed,
    );
  }
}
