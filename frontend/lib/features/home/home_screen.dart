import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import '../../shared/models/user_model.dart';
import '../../core/services/location_service.dart';
import '../../core/services/token_manager.dart';
import '../../core/services/match/matching_api_service.dart';
import '../../core/services/gamification/gamification_service.dart';
import '../../shared/models/gamification/gamification_models_barrel.dart';

import '../auth/email_input_screen.dart';
import '../chat/chat_list_screen.dart';
import '../profile/view/profile_view_screen.dart';
import '../gamification/gamification_dashboard_screen.dart';

import '../filter/filter_screen.dart';

// Import the new components
import 'components/home_drawer.dart';
import 'components/home_body.dart';
import 'components/match_dialog.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';
import '../../shared/widgets/gamification/points_display.dart';
import '../../shared/widgets/gamification/emergency_swipes_button.dart';

class HomeScreen extends StatefulWidget {
  final bool showBottomNav;
  
  const HomeScreen({super.key, this.showBottomNav = true});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final MatchingApiService _matchingService = MatchingApiService();
  final GamificationService _gamificationService = GamificationService();

  List<UserModel> _matches = [];
  int _currentMatch = 0;
  bool _isLoading = true;
  String? _errorMessage;
  bool _isSwipeInProgress = false;
  bool _disposed = false; // Track if widget has been disposed
  final Set<String> _swipedProfileIds = {}; // Track profiles already swiped
  
  // Gamification data
  PointsInfo? _pointsInfo;
  SwipeStatus? _swipeStatus;

  @override
  void initState() {
    super.initState();
    
    // Disable debug painting to prevent render tree output
    debugPaintSizeEnabled = false;
    debugRepaintRainbowEnabled = false;
    
    LocationService().updateLocationSilently();
    _loadMatches();
    _loadGamificationData();
  }

  Future<void> _loadGamificationData() async {
    try {
      final pointsInfo = await _gamificationService.getPointsBalance();
      final swipeStatus = await _gamificationService.getSwipeStatus();
      
      if (mounted && !_disposed) {
        setState(() {
          _pointsInfo = pointsInfo;
          _swipeStatus = swipeStatus;
        });
      }
    } catch (e) {
      // Silently fail - gamification is not critical for core functionality
      debugPrint('Failed to load gamification data: $e');
    }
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

      // Only call setState if the widget is still mounted and not disposed
      if (mounted && !_disposed) {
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
      }
    } catch (e) {
      // Only call setState if the widget is still mounted and not disposed
      if (mounted && !_disposed) {
        setState(() {
          _errorMessage = 'Failed to load matches: ${e.toString()}';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _handleSwipe(bool isLike) async {
    if (_matches.isEmpty ||
        _currentMatch >= _matches.length ||
        _isSwipeInProgress) {
      return;
    }

    if (mounted && !_disposed) {
      setState(() {
        _isSwipeInProgress = true;
      });
    }

    try {
      final currentUser = _matches[_currentMatch];
      print('📤 Swiping on: ${currentUser.name} (ID: ${currentUser.id})');
      
      await _recordSwipe(isLike);
      
      // Mark this profile as swiped
      _swipedProfileIds.add(currentUser.id);
      print('✅ Added ${currentUser.name} to swiped profiles');
    } catch (e) {
      print('❌ Swipe failed: $e');
      // Even if swipe fails, we should move to next profile
      // to avoid showing the same profile repeatedly
    }

    if (mounted && !_disposed) {
      setState(() {
        _currentMatch++;
        _isSwipeInProgress = false;

        // Skip any profiles that have already been swiped
        while (_currentMatch < _matches.length && 
               _swipedProfileIds.contains(_matches[_currentMatch].id)) {
          print('⏭️ Skipping already swiped profile: ${_matches[_currentMatch].name}');
          _currentMatch++;
        }

        if (_currentMatch >= _matches.length - 3) {
          _loadMoreMatches();
        }
      });
    }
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

      if (mounted && !_disposed) {
        setState(() {
          _matches.addAll(newUsers);
        });
      }
    } catch (e) {
      debugPrint('Failed to load more matches: $e');
    }
  }

  Future<void> _recordSwipe(bool isLike) async {
    if (_matches.isEmpty) return;

    final currentUser = _matches[_currentMatch];
    try {
      print('📤 Recording swipe: ${isLike ? "LIKE" : "PASS"} on ${currentUser.name} (ID: ${currentUser.id})');
      
      final response = await _matchingService.swipeProfile(
        currentUser.id,
        isLike ? 'like' : 'pass',
      );

      print('✅ Swipe recorded successfully: $response');

      // Award points for swipe action
      await _gamificationService.onUserAction(
        isLike ? 'swipe_right' : 'swipe_left',
        context: {'targetUserId': currentUser.id},
      );

      if (isLike && response['isMatch'] == true) {
        print('🎉 MATCH! Awarding bonus points');
        // Award bonus points for match
        await _gamificationService.onUserAction(
          'match_created',
          context: {'matchedUserId': currentUser.id},
        );
        _showMatchDialog(currentUser);
      }

      // Refresh gamification data
      _loadGamificationData();
    } catch (e) {
      print('❌ Failed to record swipe: $e');
      // Re-throw so _handleSwipe knows there was an error
      rethrow;
    }
  }
  void _showMatchDialog(UserModel matchedUser) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder:
          (context) => MatchDialog(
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
    print('=== BYPASSING PREVIEW - GOING DIRECTLY TO PROFILE VIEW ===');
    print('User: ${user.name}');
    
    // Temporarily bypass ProfilePreviewSheet and go directly to ProfileViewScreen
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ProfileViewScreen(user: user),
      ),
    );
    
    print('=== END DIRECT PROFILE VIEW NAVIGATION ===');
  }

  void _handleSuperLike() async {
    if (_matches.isEmpty || _currentMatch >= _matches.length) return;

    final currentUser = _matches[_currentMatch];

    try {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                Container(
                  width: 20,
                  height: 20,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF00ffff),
                        const Color(0xFF00ffff).withOpacity(0.6),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const CircularProgressIndicator(
                    valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                    strokeWidth: 2,
                  ),
                ),
                const SizedBox(width: 12),
                const Text(
                  'Sending Super Like...',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          backgroundColor: const Color(0xFF1a1a2e),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          margin: const EdgeInsets.all(16),
          duration: const Duration(seconds: 2),
        ),
      );

      final response = await _matchingService.swipeProfile(
        currentUser.id,
        'super_like',
      );

      if (mounted && !_disposed) {
        setState(() {
          _currentMatch++;
          if (_currentMatch >= _matches.length - 3) {
            _loadMoreMatches();
          }
        });
      }

      if (response['isMatch'] == true) {
        _showMatchDialog(currentUser);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Container(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          Colors.blue.withOpacity(0.3),
                          Colors.blue.withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(Icons.star, color: Colors.blue, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    'Super Like sent to ${currentUser.name}!',
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
            backgroundColor: const Color(0xFF1a1a2e),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: Colors.blue.withOpacity(0.3),
                width: 1,
              ),
            ),
            margin: const EdgeInsets.all(16),
          ),
        );
      }
    } catch (e) {
      debugPrint('Failed to send super like: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(
                    Icons.error,
                    color: Colors.red,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Text(
                    'Failed to send Super Like. Please try again.',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          backgroundColor: const Color(0xFF1a1a2e),
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
              width: 1,
            ),
          ),
          margin: const EdgeInsets.all(16),
        ),
      );
    }
  }

  Future<void> _handleLogout() async {
    final shouldLogout = await showDialog<bool>(
      context: context,
      builder: (BuildContext context) {
        return AlertDialog(
          backgroundColor: const Color(0xFF1a1a2e),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: BorderSide(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Icon(Icons.logout, color: Colors.red, size: 24),
              ),
              const SizedBox(width: 12),
              const Text(
                'Logout',
                style: TextStyle(
                  color: Color(0xFF00ffff),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          content: const Text(
            'Are you sure you want to logout? You will need to sign in again to continue using the app.',
            style: TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 16,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text(
                'Cancel',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                ),
              ),
            ),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.red,
                    // ignore: deprecated_member_use
Colors.red.withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
                boxShadow: [
                  BoxShadow(
                    color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                    blurRadius: 8,
                    spreadRadius: 0,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: ElevatedButton(
                onPressed: () => Navigator.of(context).pop(true),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: const Text(
                  'Logout',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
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
          builder: (context) => Center(
            child: Container(
              padding: const EdgeInsets.all(32),
              margin: const EdgeInsets.symmetric(horizontal: 40),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    const Color(0xFF1a1a2e).withOpacity(0.9),
                    const Color(0xFF111418).withOpacity(0.9),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF00ffff).withOpacity(0.1),
                    blurRadius: 20,
                    spreadRadius: 0,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 60,
                    height: 60,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF00ffff),
                          const Color(0xFF00ffff).withOpacity(0.6),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(30),
                    ),
                    child: const CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                      strokeWidth: 3,
                    ),
                  ),
                  const SizedBox(height: 20),
                  const Text(
                    'Logging out...',
                    style: TextStyle(
                      color: Color(0xFF00ffff),
                      fontSize: 18,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Please wait while we sign you out',
                    style: TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 14,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );

        await TokenManager().clearAuthData();

        if (!mounted) return;
        Navigator.of(context).pop();
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(builder: (_) => const EmailInputScreen()),
          (route) => false,
        );

        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Container(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: // ignore: deprecated_member_use
Colors.green.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(
                      Icons.check_circle,
                      color: Colors.green,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Text(
                    'Logged out successfully',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
            backgroundColor: const Color(0xFF1a1a2e),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: // ignore: deprecated_member_use
Colors.green.withOpacity(0.3),
                width: 1,
              ),
            ),
            margin: const EdgeInsets.all(16),
          ),
        );
      } catch (e) {
        if (!mounted) return;
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Container(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(
                      Icons.error,
                      color: Colors.red,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Logout failed: ${e.toString()}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            backgroundColor: const Color(0xFF1a1a2e),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                width: 1,
              ),
            ),
            margin: const EdgeInsets.all(16),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: const Color(0xFF111418),
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        title: const Text(
          'Fishing',
          style: TextStyle(
            color: Color(0xFF00ffff),
            fontSize: 24,
            fontWeight: FontWeight.w600,
            shadows: [
              Shadow(
                color: Color(0xFF00ffff),
                blurRadius: 10,
              ),
            ],
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: Builder(
          builder: (context) => Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF00ffff).withOpacity(0.2),
                  const Color(0xFF00ffff).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF00ffff).withOpacity(0.2),
                  blurRadius: 8,
                  spreadRadius: 0,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: IconButton(
              icon: const Icon(Icons.menu, color: Color(0xFF00ffff), size: 24),
              onPressed: () => Scaffold.of(context).openDrawer(),
              tooltip: 'Open menu',
            ),
          ),
        ),
        actions: [
          // Points Display
          if (_pointsInfo != null) ...[
            Container(
              margin: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
              child: GestureDetector(
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const GamificationDashboardScreen(),
                    ),
                  ).then((_) => _loadGamificationData());
                },
                child: PointsDisplay(
                  points: _pointsInfo!.balance,
                  compact: true,
                ),
              ),
            ),
          ],
          
          // Swipe Status (if available)
          if (_swipeStatus != null) ...[
            Container(
              margin: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Colors.orange.withOpacity(0.2),
                    Colors.orange.withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: Colors.orange.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.swipe,
                    color: Colors.orange,
                    size: 14,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '${_swipeStatus!.maxDailySwipes - _swipeStatus!.dailySwipes}',
                    style: const TextStyle(
                      color: Colors.orange,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ],
          
          Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF00ffff).withOpacity(0.2),
                  const Color(0xFF00ffff).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF00ffff).withOpacity(0.2),
                  blurRadius: 8,
                  spreadRadius: 0,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: IconButton(
              icon: const Icon(Icons.tune, color: Color(0xFF00ffff), size: 24),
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
        flexibleSpace: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF1a1a2e).withOpacity(0.95),
                const Color(0xFF111418).withOpacity(0.95),
              ],
            ),
          ),
        ),
      ),
      drawer: HomeDrawer(onLogout: _handleLogout, onLoadMatches: _loadMatches),
      body: SafeArea(
        child: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Color(0xFF111418),
                Color(0xFF1a1a2e),
                Color(0xFF111418),
              ],
              stops: [0.0, 0.5, 1.0],
            ),
          ),
          child: LayoutBuilder(
            builder: (context, constraints) {
              return Stack(
                children: [
                  SizedBox(
                    width: constraints.maxWidth,
                    height: constraints.maxHeight,
                    child: HomeBody(
                      matches: _matches,
                      currentMatch: _currentMatch,
                      isLoading: _isLoading,
                      errorMessage: _errorMessage,
                      onLoadMatches: _loadMatches,
                      onShowProfilePreview: _showProfilePreview,
                      onHandleSwipe: _handleSwipe,
                      onHandleSuperLike: _handleSuperLike,
                    ),
                  ),
                  
                  // Emergency swipes button (when running low)
                  if (_swipeStatus != null && 
                      (_swipeStatus!.maxDailySwipes - _swipeStatus!.dailySwipes) <= 5 &&
                      _swipeStatus!.canEarnEmergency) ...[
                    Positioned(
                      bottom: widget.showBottomNav ? 100 : 20,
                      left: 20,
                      right: 20,
                      child: Center(
                        child: EmergencySwipesButton(
                          swipeStatus: _swipeStatus!,
                          onRefresh: _loadGamificationData,
                        ),
                      ),
                    ),
                  ],
                ],
              );
            },
          ),
        ),
      ),
      bottomNavigationBar: widget.showBottomNav ? const UnifiedBottomNavigation(currentIndex: 0) : null,
    );
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
