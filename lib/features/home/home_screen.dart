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

// Import the new components
import 'components/home_drawer.dart';
import 'components/home_body.dart';
import 'components/home_bottom_nav.dart';
import 'components/match_dialog.dart';
import 'components/profile_card_stack.dart';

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
    LocationService().updateLocationSilently();
    _loadMatches();
  }

  // ...existing code... (all the methods from the original file)
  Future<void> _loadMatches() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      double? latitude, longitude;
      try {
        final storedLocation = await LocationService().getStoredLocation();
        if (storedLocation != null) {
          latitude = storedLocation['latitude'];
          longitude = storedLocation['longitude'];
        } else {
          await LocationService().updateUserLocation();
          final updatedLocation = await LocationService().getStoredLocation();
          if (updatedLocation != null) {
            latitude = updatedLocation['latitude'];
            longitude = updatedLocation['longitude'];
          }
        }
      } catch (e) {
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

    await _recordSwipe(isLike);

    setState(() {
      _currentMatch++;
      _isSwipeInProgress = false;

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
      debugPrint('Failed to load more matches: $e');
    }
  }

  Future<void> _recordSwipe(bool isLike) async {
    if (_matches.isEmpty) return;

    final currentUser = _matches[_currentMatch];
    try {
      final response = await _matchingService.swipeProfile(
        currentUser.id,
        isLike ? 'like' : 'pass',
      );

      if (isLike && response['isMatch'] == true) {
        _showMatchDialog(currentUser);
      }
    } catch (e) {
      debugPrint('Failed to record swipe: $e');
    }
  }

  void _showMatchDialog(UserModel matchedUser) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => MatchDialog(
        matchedUser: matchedUser,
        onKeepSwiping: () => Navigator.pop(context),
        onSendMessage: () {
          Navigator.pop(context);
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const ChatListScreen()),
          );
        },
      ),
    );
  }

  void _showProfilePreview(UserModel user) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => ProfilePreviewSheet(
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
        },
      ),
    );
  }

  void _handleSuperLike() async {
    if (_matches.isEmpty || _currentMatch >= _matches.length) return;

    final currentUser = _matches[_currentMatch];

    try {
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

      final response = await _matchingService.swipeProfile(
        currentUser.id,
        'super_like',
      );

      setState(() {
        _currentMatch++;
        if (_currentMatch >= _matches.length - 3) {
          _loadMoreMatches();
        }
      });

      if (response['isMatch'] == true) {
        _showMatchDialog(currentUser);
      } else {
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
        if (!mounted) return;
        showDialog(
          context: context,
          barrierDismissible: false,
          builder: (context) => const Center(child: CircularProgressIndicator()),
        );

        await TokenManager().clearAuthData();

        if (!mounted) return;
        Navigator.of(context).pop();
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const EmailInputScreen()),
          (route) => false,
        );

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Logged out successfully'),
            backgroundColor: Colors.green,
          ),
        );
      } catch (e) {
        if (!mounted) return;
        Navigator.of(context).pop();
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
        title: 'Fishing',
        showGradient: true,
        leading: Builder(
          builder: (context) => Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: IconButton(
              icon: const Icon(Icons.menu, color: Colors.white, size: 24),
              onPressed: () => Scaffold.of(context).openDrawer(),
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
              icon: const Icon(Icons.tune, color: Colors.white, size: 24),
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const FilterScreen()),
                ).then((result) {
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
      drawer: HomeDrawer(
        onLogout: _handleLogout,
        onLoadMatches: _loadMatches,
      ),
      body: HomeBody(
        matches: _matches,
        currentMatch: _currentMatch,
        isLoading: _isLoading,
        errorMessage: _errorMessage,
        onLoadMatches: _loadMatches,
        onShowProfilePreview: _showProfilePreview,
        onHandleSwipe: _handleSwipe,
        onHandleSuperLike: _handleSuperLike,
      ),
      bottomNavigationBar: const HomeBottomNavigation(),
    );
  }
}