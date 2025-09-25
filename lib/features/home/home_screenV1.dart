import 'package:matchgpt/features/matching/likes/who_likes_you_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/constants/app_constants.dart';
import '../../shared/models/user_model.dart';
import '../../core/services/location_service.dart';
import '../../core/services/token_manager.dart';
import '../../core/services/match/matching_api_service.dart';

import '../../shared/widgets/home/profile_preview_sheet.dart';
import '../../shared/widgets/modern/modern_profile_card.dart';
import '../../shared/widgets/modern/modern_app_bar.dart';
import '../../shared/widgets/modern/modern_button.dart';
import '../../shared/widgets/modern/modern_card.dart';
import '../../core/theme/theme_manager.dart';
import '../../core/theme/screens/theme_screen.dart';
import '../profile/profile_screen.dart';
import '../debug/location_debug_screen.dart';
import '../auth/email_input_screen.dart';
import '../matching/matches_screen.dart';
import '../chat/chat_list_screen.dart';
import '../discovery/discovery_screen.dart';
import '../filter/filter_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final MatchingApiService _matchingService = MatchingApiService();

  List<UserModel> _matches = [];
  int _currentMatch = 0;
  bool _isLoading = true;
  String? _errorMessage;
  bool _isSwipeInProgress = false;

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
        debugPrint('Location not available: $e');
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
    if (_matches.isEmpty ||
        _currentMatch >= _matches.length ||
        _isSwipeInProgress) {
      return;
    }

    setState(() {
      _isSwipeInProgress = true;
    });

    // Record the swipe
    await _recordSwipe(isLike);

    // Move to next match
    setState(() {
      _currentMatch++;
      _isSwipeInProgress = false;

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
      debugPrint('Failed to record swipe: $e');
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
              Navigator.pop(context);
              // Navigate to full profile view if needed
            },
          ),
    );
  }

  void _showBoostDialog() {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Boost Your Profile'),
            content: const Text(
              'Get more visibility and matches by boosting your profile for 30 minutes!',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Boost feature coming soon!')),
                  );
                },
                child: const Text('Boost Now'),
              ),
            ],
          ),
    );
  }

  void _showPremiumDialog() {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Go Premium'),
            content: const Text(
              'Unlock unlimited likes, see who liked you, and get priority matching!',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Maybe Later'),
              ),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Premium features coming soon!'),
                    ),
                  );
                },
                child: const Text('Upgrade'),
              ),
            ],
          ),
    );
  }

  void _showSuperLikeDialog() {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: Row(
              children: [
                Icon(Icons.star, color: Colors.blue, size: 28),
                const SizedBox(width: 8),
                const Text('Super Like'),
              ],
            ),
            content: const Text(
              'Stand out from the crowd! Super Likes get you 3x more matches and show you\'re really interested.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  _handleSuperLike();
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.blue,
                  foregroundColor: Colors.white,
                ),
                child: const Text('Super Like'),
              ),
            ],
          ),
    );
  }

  void _handleSuperLike() async {
    if (_matches.isEmpty || _currentMatch >= _matches.length) return;

    final currentUser = _matches[_currentMatch];

    try {
      // Show loading
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Row(
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
              SizedBox(width: 12),
              Text('Sending Super Like...'),
            ],
          ),
          duration: Duration(seconds: 2),
        ),
      );

      // Record the super like (you can extend the API to handle super likes)
      final response = await _matchingService.swipeProfile(
        currentUser.id,
        'super_like', // or extend API to handle super likes
      );

      // Move to next match
      setState(() {
        _currentMatch++;
        if (_currentMatch >= _matches.length - 3) {
          _loadMoreMatches();
        }
      });

      // Check if it's a match
      if (response['isMatch'] == true) {
        _showMatchDialog(currentUser);
      } else {
        // Show success message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                Icon(Icons.star, color: Colors.blue),
                const SizedBox(width: 8),
                Text('Super Like sent to ${currentUser.name}!'),
              ],
            ),
            backgroundColor: Colors.blue,
          ),
        );
      }
    } catch (e) {
      debugPrint('Failed to send super like: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Failed to send Super Like. Please try again.'),
          backgroundColor: Colors.red,
        ),
      );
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
      backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
      appBar: ModernAppBar(
        title: 'Discover',
        showGradient: true,
        leading: Builder(
          builder: (context) => Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: IconButton(
              icon: const Icon(
                Icons.menu,
                color: Colors.white,
                size: 24,
              ),
              onPressed: () {
                Scaffold.of(context).openDrawer();
              },
              tooltip: 'Open menu',
            ),
          ),
        ),
        actions: [
          Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: IconButton(
              icon: const Icon(
                Icons.tune,
                color: Colors.white,
                size: 24,
              ),
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const FilterScreen()),
                ).then((result) {
                  // Reload matches if filters were applied
                  if (result == true) {
                    _loadMatches();
                  }
                });
              },
              tooltip: 'Filters',
            ),
          ),
        ],
        showBackButton: false,
      ),
      drawer: _buildDrawer(themeManager),
      body: _buildBody(),
      bottomNavigationBar: _buildBottomNavigation(themeManager),
    );
  }



  Widget _buildDrawer(ThemeManager themeManager) {
    return Drawer(
      backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
      child: Column(
        children: [
          _buildDrawerHeader(themeManager),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              children: [
                _buildDrawerSection('Navigation', [
                  _buildModernDrawerItem(Icons.person_outline, 'Profile', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const ProfileScreen()),
                    );
                  }, themeManager),
                  _buildModernDrawerItem(Icons.visibility_outlined, 'Who Likes You', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
                    );
                  }, themeManager, badge: '3'),
                  _buildModernDrawerItem(Icons.favorite_outline, 'My Matches', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const MatchesScreen()),
                    );
                  }, themeManager),
                  _buildModernDrawerItem(Icons.chat_outlined, 'Messages', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const ChatListScreen()),
                    );
                  }, themeManager),
                ], themeManager),
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Tools', [
                  _buildModernDrawerItem(Icons.my_location_outlined, 'Update Location', () async {
                    Navigator.pop(context);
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
                  }, themeManager),
                  _buildModernDrawerItem(Icons.tune, 'Filters', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const FilterScreen()),
                    ).then((result) {
                      if (result == true) {
                        _loadMatches();
                      }
                    });
                  }, themeManager),
                  _buildModernDrawerItem(Icons.settings_outlined, 'Settings', () {
                    Navigator.pop(context);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Settings coming soon!')),
                    );
                  }, themeManager),
                  _buildModernDrawerItem(Icons.palette_outlined, 'Theme', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const ThemeScreen()),
                    );
                  }, themeManager),
                ], themeManager),
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Premium', [
                  _buildModernDrawerItem(Icons.flash_on, 'Boost Profile', () {
                    Navigator.pop(context);
                    _showBoostDialog();
                  }, themeManager, isSpecial: true, specialColor: Colors.orange),
                  _buildModernDrawerItem(Icons.star, 'Go Premium', () {
                    Navigator.pop(context);
                    _showPremiumDialog();
                  }, themeManager, isSpecial: true, specialColor: Colors.amber),
                ], themeManager),
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Support', [
                  _buildModernDrawerItem(Icons.help_outline, 'Help & Support', () {
                    Navigator.pop(context);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Help & Support coming soon!')),
                    );
                  }, themeManager),
                  _buildModernDrawerItem(Icons.bug_report_outlined, 'Location Debug', () {
                    Navigator.pop(context);
                    Navigator.push(
                      context,
                      MaterialPageRoute(builder: (_) => const LocationDebugScreen()),
                    );
                  }, themeManager),
                ], themeManager),
                
                const SizedBox(height: 24),
                
                _buildModernDrawerItem(Icons.logout, 'Logout', () {
                  Navigator.pop(context);
                  _handleLogout();
                }, themeManager, isDangerous: true),
              ],
            ),
          ),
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

        return Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                themeManager.primaryColor,
                themeManager.primaryColor.withOpacity(0.8),
                themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.6),
              ],
            ),
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      GestureDetector(
                        onTap: () {
                          Navigator.pop(context);
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const ProfileScreen()),
                          );
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: Colors.white.withOpacity(0.3),
                              width: 2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.2),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: CircleAvatar(
                            radius: 30,
                            backgroundImage: NetworkImage(profileImage),
                            onBackgroundImageError: (_, __) {},
                            child: profileImage == AppConstants.defaultProfileImage
                                ? Icon(
                                    Icons.person,
                                    size: 30,
                                    color: themeManager.primaryColor,
                                  )
                                : null,
                          ),
                        ),
                      ),
                      const Spacer(),
                      GestureDetector(
                        onTap: () {
                          Navigator.pop(context);
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const ProfileScreen()),
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.2),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Colors.white.withOpacity(0.3),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.edit,
                                color: Colors.white,
                                size: 14,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Edit',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Flexible(
                    child: Text(
                      userName,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 20,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Flexible(
                    child: Text(
                      userEmail.isNotEmpty ? userEmail : 'Complete your profile',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.9),
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.star,
                          color: Colors.amber,
                          size: 12,
                        ),
                        const SizedBox(width: 3),
                        Text(
                          'Free Plan',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildDrawerSection(String title, List<Widget> items, ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Text(
            title,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              letterSpacing: 0.5,
            ),
          ),
        ),
        ...items,
      ],
    );
  }

  Widget _buildModernDrawerItem(
    IconData icon, 
    String title, 
    VoidCallback onTap, 
    ThemeManager themeManager, {
    String? badge,
    bool isSpecial = false,
    bool isDangerous = false,
    Color? specialColor,
  }) {
    Color itemColor = isDangerous 
        ? Colors.red 
        : isSpecial && specialColor != null 
            ? specialColor 
            : themeManager.currentThemeData.colorScheme.onSurface;
    
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: isSpecial 
            ? (specialColor?.withOpacity(0.1) ?? themeManager.primaryColor.withOpacity(0.1))
            : null,
      ),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: itemColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(
            icon, 
            color: itemColor,
            size: 20,
          ),
        ),
        title: Text(
          title,
          style: TextStyle(
            color: itemColor,
            fontWeight: isSpecial ? FontWeight.w600 : FontWeight.w500,
            fontSize: 15,
          ),
        ),
        trailing: badge != null 
            ? Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  badge,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              )
            : isSpecial 
                ? Icon(
                    Icons.arrow_forward_ios,
                    color: itemColor,
                    size: 16,
                  )
                : null,
        onTap: onTap,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      ),
    );
  }

  Widget _buildBody() {
    final theme = Theme.of(context);
    
    if (_isLoading) {
      return Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                color: theme.colorScheme.primary,
                strokeWidth: 3,
              ),
              const SizedBox(height: 24),
              Text(
                'Finding your perfect matches...',
                style: theme.textTheme.titleMedium?.copyWith(
                  color: theme.colorScheme.onSurface,
                ),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }

    if (_errorMessage != null) {
      return Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.error_outline,
                size: 64,
                color: theme.colorScheme.error,
              ),
              const SizedBox(height: 16),
              Text(
                'Oops! Something went wrong',
                style: theme.textTheme.headlineSmall?.copyWith(
                  color: theme.colorScheme.onSurface,
                  fontWeight: FontWeight.w600,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                _errorMessage!,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              ModernButton(
                text: 'Try Again',
                onPressed: _loadMatches,
                style: ModernButtonStyle.primary,
                size: ModernButtonSize.medium,
                icon: Icons.refresh,
              ),
            ],
          ),
        ),
      );
    }

    if (_matches.isEmpty) {
      return Center(
        child: ModernCard(
          showGradient: true,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.favorite_border,
                size: 80,
                color: theme.colorScheme.primary,
              ),
              const SizedBox(height: 24),
              Text(
                'No more matches!',
                style: theme.textTheme.headlineMedium?.copyWith(
                  color: theme.colorScheme.onSurface,
                  fontWeight: FontWeight.w700,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Text(
                'Try adjusting your filters or check back later for new profiles.',
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 32),
              Row(
                children: [
                  Expanded(
                    child: ModernButton(
                      text: 'Adjust Filters',
                      onPressed: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => const FilterScreen()),
                        ).then((result) {
                          // Reload matches if filters were applied
                          if (result == true) {
                            _loadMatches();
                          }
                        });
                      },
                      style: ModernButtonStyle.outline,
                      size: ModernButtonSize.medium,
                      icon: Icons.tune,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: ModernButton(
                      text: 'Refresh',
                      onPressed: _loadMatches,
                      style: ModernButtonStyle.gradient,
                      size: ModernButtonSize.medium,
                      icon: Icons.refresh,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        Expanded(
          child: _buildCardStack(),
        ),
      ],
    );
  }

  Widget _buildCardStack() {
    if (_currentMatch >= _matches.length) {
      return _buildNoMoreMatchesCard();
    }

    return Stack(
      children: [
        // Background card (next card)
        if (_currentMatch + 1 < _matches.length)
          Positioned.fill(
            child: Transform.scale(
              scale: 0.95,
              child: Transform.translate(
                offset: const Offset(0, 10),
                child: Opacity(
                  opacity: 0.6,
                  child: ModernProfileCard(
                    user: _matches[_currentMatch + 1],
                    showActions: false,
                  ),
                ),
              ),
            ),
          ),
        
        // Third card (even more background)
        if (_currentMatch + 2 < _matches.length)
          Positioned.fill(
            child: Transform.scale(
              scale: 0.9,
              child: Transform.translate(
                offset: const Offset(0, 20),
                child: Opacity(
                  opacity: 0.3,
                  child: ModernProfileCard(
                    user: _matches[_currentMatch + 2],
                    showActions: false,
                  ),
                ),
              ),
            ),
          ),
        
        // Current card (swipeable)
        Positioned.fill(
          child: ModernProfileCard(
            user: _matches[_currentMatch],
            onLike: () => _handleSwipe(true),
            onPass: () => _handleSwipe(false),
            onSuperLike: _handleSuperLike,
            onTap: () => _showProfilePreview(_matches[_currentMatch]),
            showActions: true,
          ),
        ),
      ],
    );
  }

  Widget _buildStaticCard(UserModel user) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF1B2127),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.2),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          // Profile image section
          Expanded(
            flex: 3,
            child: Container(
              decoration: BoxDecoration(
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(16),
                  topRight: Radius.circular(16),
                ),
                image:
                    user.profilePictures.isNotEmpty
                        ? DecorationImage(
                          image: NetworkImage(user.profilePictures.first),
                          fit: BoxFit.cover,
                        )
                        : null,
                color: const Color(0xFF283039),
              ),
              child:
                  user.profilePictures.isEmpty
                      ? const Center(
                        child: Icon(
                          Icons.person,
                          size: 100,
                          color: Colors.white54,
                        ),
                      )
                      : null,
            ),
          ),
          // Content section
          Expanded(
            flex: 2,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${user.name}, ${user.age}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (user.bio?.isNotEmpty == true)
                    Text(
                      user.bio!,
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMatchCard(UserModel user) {
    return GestureDetector(
      onPanUpdate: (details) {
        // Handle swipe gestures
      },
      onPanEnd: (details) {
        final velocity = details.velocity.pixelsPerSecond;

        // Check for vertical swipe up to show profile (more sensitive)
        if (velocity.dy < -300) {
          HapticFeedback.lightImpact();
          _showProfilePreview(user);
          return;
        }

        // Check for horizontal swipes (more sensitive)
        if (velocity.dx > 300) {
          HapticFeedback.lightImpact();
          _swipeRight(); // Like (swipe right)
        } else if (velocity.dx < -300) {
          HapticFeedback.lightImpact();
          _swipeLeft(); // Pass (swipe left)
        }
      },
      onTap: () {
        // Tap to show profile preview
        _showProfilePreview(user);
      },
      child: Container(
        decoration: BoxDecoration(
          color: const Color(0xFF1B2127),
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.3),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          children: [
            // Profile image section
            Expanded(
              flex: 3,
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(16),
                    topRight: Radius.circular(16),
                  ),
                  image:
                      user.profilePictures.isNotEmpty
                          ? DecorationImage(
                            image: NetworkImage(user.profilePictures.first),
                            fit: BoxFit.cover,
                          )
                          : null,
                  color: const Color(0xFF283039),
                ),
                child: Stack(
                  children: [
                    // Gradient overlay
                    Positioned(
                      bottom: 0,
                      left: 0,
                      right: 0,
                      child: Container(
                        height: 120,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Colors.transparent,
                              Colors.black.withValues(alpha: 0.8),
                            ],
                          ),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.end,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${user.name}, ${user.age}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 24,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '34 miles away', // Mock distance
                                style: const TextStyle(
                                  color: Color(0xFF9CABBA),
                                  fontSize: 14,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    // Profile picture placeholder if no image
                    if (user.profilePictures.isEmpty)
                      const Center(
                        child: Icon(
                          Icons.person,
                          size: 100,
                          color: Colors.white54,
                        ),
                      ),
                    // Swipe up indicator
                    Positioned(
                      top: 16,
                      right: 16,
                      child: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.keyboard_arrow_up,
                              color: Colors.white,
                              size: 20,
                            ),
                            Text(
                              'Profile',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Content section
            Expanded(
              flex: 2,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Bio
                    if (user.bio?.isNotEmpty == true) ...[
                      Text(
                        user.bio!,
                        style: const TextStyle(
                          color: Color(0xFF9CABBA),
                          fontSize: 16,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 16),
                    ],

                    // Fishing Faves (interests)
                    if (user.interests.isNotEmpty) ...[
                      const Text(
                        'Fishing Faves',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children:
                            user.interests.take(3).map((interest) {
                              return Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF283039),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Text(
                                  interest,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              );
                            }).toList(),
                      ),
                    ],
                  ],
                ),
              ),
            ),

            // Action buttons section
            Container(
              padding: const EdgeInsets.all(16),
              decoration: const BoxDecoration(
                color: Color(0xFF1B2127),
                borderRadius: BorderRadius.only(
                  bottomLeft: Radius.circular(16),
                  bottomRight: Radius.circular(16),
                ),
              ),
              child: Column(
                children: [
                  // Swipe indicators
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Icon(
                            Icons.arrow_back_ios,
                            color: Colors.red.withValues(alpha: 0.7),
                            size: 16,
                          ),
                          Text(
                            'Pass',
                            style: TextStyle(
                              color: Colors.red.withValues(alpha: 0.7),
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      Text(
                        'Tap or swipe up for profile',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.6),
                          fontSize: 11,
                        ),
                      ),
                      Row(
                        children: [
                          Text(
                            'Like',
                            style: TextStyle(
                              color: Colors.green.withValues(alpha: 0.7),
                              fontSize: 12,
                            ),
                          ),
                          Icon(
                            Icons.arrow_forward_ios,
                            color: Colors.green.withValues(alpha: 0.7),
                            size: 16,
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  // Action buttons
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                    children: [
                      // Pass button
                      Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: Colors.red.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(28),
                        ),
                        child: IconButton(
                          onPressed: () {
                            HapticFeedback.lightImpact();
                            _swipeLeft();
                          },
                          icon: const Icon(
                            Icons.close,
                            color: Colors.red,
                            size: 28,
                          ),
                        ),
                      ),

                      // Super Like button
                      Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: Colors.blue.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(28),
                        ),
                        child: IconButton(
                          onPressed: () {
                            HapticFeedback.mediumImpact();
                            _showSuperLikeDialog();
                          },
                          icon: const Icon(
                            Icons.star,
                            color: Colors.blue,
                            size: 28,
                          ),
                        ),
                      ),

                      // Like button
                      Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: Colors.green.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(28),
                        ),
                        child: IconButton(
                          onPressed: () {
                            HapticFeedback.lightImpact();
                            _swipeRight();
                          },
                          icon: const Icon(
                            Icons.favorite,
                            color: Colors.green,
                            size: 28,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNoMoreMatchesCard() {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF1B2127),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.3),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.favorite_border, size: 80, color: Color(0xFF94A3B8)),
            SizedBox(height: 16),
            Text(
              'No more matches!',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
            SizedBox(height: 8),
            Text(
              'Check back later for new profiles',
              style: TextStyle(fontSize: 16, color: Color(0xFF94A3B8)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomNavigation(ThemeManager themeManager) {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFF1B2127),
        border: Border(top: BorderSide(color: Color(0xFF283039))),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildNavItem(Icons.home, 'Home', true, () {
                // Current screen - Home
              }),
              _buildNavItem(Icons.explore, 'Discover', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const DiscoveryScreen()),
                );
              }),
              _buildNavItem(Icons.people, 'Matches', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const MatchesScreen()),
                );
              }),
              _buildNavItem(Icons.chat, 'Messages', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ChatListScreen()),
                );
              }),
              _buildNavItem(Icons.person, 'Profile', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ProfileScreen()),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem(
    IconData icon,
    String label,
    bool isActive,
    VoidCallback onTap,
  ) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color:
                  isActive ? const Color(0xFF0D7FF2) : const Color(0xFF9CABBA),
              size: 24,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color:
                    isActive
                        ? const Color(0xFF0D7FF2)
                        : const Color(0xFF9CABBA),
                fontSize: 12,
                fontWeight: isActive ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
