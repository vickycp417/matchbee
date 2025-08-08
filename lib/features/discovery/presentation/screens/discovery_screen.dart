import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/discovery/presentation/widgets/swipe_tutorial_overlay.dart';
import 'package:matchgpt/features/home/presentation/screens/filter_screen.dart';
import 'package:matchgpt/features/matching/data/services/matching_api_service.dart';
import 'package:matchgpt/features/profile/presentation/screens/profile_screen.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/shared/widgets/cards/cards.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'package:shared_preferences/shared_preferences.dart';

class DiscoveryScreen extends StatefulWidget {
  const DiscoveryScreen({super.key});

  @override
  State<DiscoveryScreen> createState() => _DiscoveryScreenState();
}

class _DiscoveryScreenState extends State<DiscoveryScreen>
    with TickerProviderStateMixin {
  final MatchingApiService _matchingService = MatchingApiService();
  
  List<UserModel> _users = [];
  int _currentIndex = 0;
  bool _isLoading = true;
  String? _errorMessage;
  bool _isSwipeInProgress = false;
  bool _showTutorial = false;
  
  late AnimationController _matchAnimationController;
  late Animation<double> _matchScaleAnimation;
  late Animation<double> _matchOpacityAnimation;
  
  @override
  void initState() {
    super.initState();
    _setupAnimations();
    _loadUsers();
    _checkShowTutorial();
  }

  Future<void> _checkShowTutorial() async {
    final prefs = await SharedPreferences.getInstance();
    final hasSeenTutorial = prefs.getBool('discovery_swipe_tutorial_seen') ?? false;
    
    if (!hasSeenTutorial) {
      await Future.delayed(const Duration(milliseconds: 1500));
      if (mounted) {
        setState(() {
          _showTutorial = true;
        });
      }
    }
  }

  Future<void> _dismissTutorial() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('discovery_swipe_tutorial_seen', true);
    
    setState(() {
      _showTutorial = false;
    });
  }

  void _setupAnimations() {
    _matchAnimationController = AnimationController(
      duration: const Duration(milliseconds: 1500),
      vsync: this,
    );
    
    _matchScaleAnimation = Tween<double>(
      begin: 0.0,
      end: 1.2,
    ).animate(CurvedAnimation(
      parent: _matchAnimationController,
      curve: const Interval(0.0, 0.6, curve: Curves.elasticOut),
    ));
    
    _matchOpacityAnimation = Tween<double>(
      begin: 1.0,
      end: 0.0,
    ).animate(CurvedAnimation(
      parent: _matchAnimationController,
      curve: const Interval(0.6, 1.0, curve: Curves.easeOut),
    ));
  }

  @override
  void dispose() {
    _matchAnimationController.dispose();
    super.dispose();
  }

  Future<void> _loadUsers() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      // Get current location for better recommendations
      double? latitude, longitude;
      try {
        final storedLocation = await LocationService().getStoredLocation();
        if (storedLocation != null) {
          latitude = storedLocation['latitude'];
          longitude = storedLocation['longitude'];
        }
      } catch (e) {
        // Continue without location if it fails
        debugPrint('Location not available: $e');
      }

      final response = await _matchingService.getRecommendations(
        latitude: latitude,
        longitude: longitude,
        limit: 50,
      );

      final users = (response['users'] as List?)
          ?.map((user) => UserModel.fromJson(user))
          .toList() ?? [];

      setState(() {
        _users = users;
        _currentIndex = 0;
        _isLoading = false;
      });

      if (_users.isEmpty) {
        setState(() {
          _errorMessage = 'No more profiles to show. Try adjusting your filters!';
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load profiles: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _handleSwipe(bool isLike) async {
    if (_isSwipeInProgress || _users.isEmpty || _currentIndex >= _users.length) {
      return;
    }

    _isSwipeInProgress = true;
    final currentUser = _users[_currentIndex];

    try {
      final response = await _matchingService.swipeProfile(
        currentUser.id,
        isLike ? 'like' : 'pass',
      );

      // Check if it's a match
      if (isLike && response['isMatch'] == true) {
        await _showMatchAnimation(currentUser);
      }

      // Move to next user
      setState(() {
        _currentIndex++;
      });

      // Load more users if running low
      if (_currentIndex >= _users.length - 5) {
        _loadMoreUsers();
      }
    } catch (e) {
      _showSnackBar('Failed to record swipe: ${e.toString()}');
    } finally {
      _isSwipeInProgress = false;
    }
  }

  Future<void> _loadMoreUsers() async {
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
        limit: 20,
        page: (_users.length ~/ 20) + 1,
      );

      final newUsers = (response['users'] as List?)
          ?.map((user) => UserModel.fromJson(user))
          .toList() ?? [];

      setState(() {
        _users.addAll(newUsers);
      });
    } catch (e) {
      debugPrint('Failed to load more users: $e');
    }
  }

  Future<void> _showMatchAnimation(UserModel matchedUser) async {
    // Show match overlay
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => _buildMatchDialog(matchedUser),
    );

    // Start animation
    await _matchAnimationController.forward();
    
    // Auto-dismiss after animation
    if (mounted) {
      Navigator.of(context).pop();
    }
    
    _matchAnimationController.reset();
  }

  Widget _buildMatchDialog(UserModel matchedUser) {
    return AnimatedBuilder(
      animation: _matchAnimationController,
      builder: (context, child) {
        return Opacity(
          opacity: _matchOpacityAnimation.value,
          child: Dialog(
            backgroundColor: Colors.transparent,
            child: Transform.scale(
              scale: _matchScaleAnimation.value,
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
                    const Text(
                      '🎉',
                      style: TextStyle(fontSize: 60),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      "It's a Match!",
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 32,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        CircleAvatar(
                          radius: 40,
                          backgroundImage: matchedUser.profilePictures.isNotEmpty
                              ? NetworkImage(matchedUser.profilePictures.first)
                              : null,
                          child: matchedUser.profilePictures.isEmpty
                              ? const Icon(Icons.person, size: 40)
                              : null,
                        ),
                        const SizedBox(width: 20),
                        const Icon(
                          Icons.favorite,
                          color: Colors.white,
                          size: 30,
                        ),
                        const SizedBox(width: 20),
                        const CircleAvatar(
                          radius: 40,
                          child: Icon(Icons.person, size: 40),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'You and ${matchedUser.name} liked each other!',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  void _showSnackBar(String message) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(message)),
      );
    }
  }

  void _viewProfile(UserModel user) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ProfileScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Discover'),
        backgroundColor: themeManager.primaryColor,
        actions: [
          IconButton(
            icon: const Icon(Icons.help_outline),
            onPressed: () {
              setState(() {
                _showTutorial = true;
              });
            },
            tooltip: 'Show tutorial',
          ),
          IconButton(
            icon: const Icon(Icons.filter_alt_outlined),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const FilterScreen()),
              ).then((_) => _loadUsers());
            },
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadUsers,
          ),
        ],
      ),
      body: Stack(
        children: [
          _buildBody(themeManager),
          if (_showTutorial)
            SwipeTutorialOverlay(
              onDismiss: _dismissTutorial,
            ),
        ],
      ),
      bottomNavigationBar: _buildActionButtons(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Finding amazing people for you...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_users.isEmpty || _currentIndex >= _users.length) {
      return _buildEmptyState(themeManager);
    }

    return Stack(
      children: [
        // Background cards (next 2 cards)
        for (int i = 2; i >= 0; i--)
          if (_currentIndex + i < _users.length)
            Positioned.fill(
              child: Padding(
                padding: EdgeInsets.only(
                  top: i * 8.0,
                  left: i * 4.0,
                  right: i * 4.0,
                ),
                child: SwipeableProfileCard(
                  key: ValueKey(_users[_currentIndex + i].id),
                  user: _users[_currentIndex + i],
                  isTopCard: i == 0,
                  onTap: i == 0 ? () => _viewProfile(_users[_currentIndex]) : null,
                  onSwipe: i == 0 ? _handleSwipe : null,
                ),
              ),
            ),
        
        // Progress indicator
        Positioned(
          top: 16,
          left: 16,
          right: 16,
          child: _buildProgressIndicator(),
        ),
      ],
    );
  }

  Widget _buildProgressIndicator() {
    if (_users.isEmpty) return const SizedBox.shrink();
    
    final progress = (_currentIndex + 1) / _users.length;
    
    return Column(
      children: [
        LinearProgressIndicator(
          value: progress,
          backgroundColor: Colors.white.withValues(alpha: 0.3),
          valueColor: const AlwaysStoppedAnimation<Color>(Colors.white),
        ),
        const SizedBox(height: 8),
        Text(
          '${_currentIndex + 1} of ${_users.length}',
          style: const TextStyle(
            color: Colors.white,
            fontSize: 12,
            fontWeight: FontWeight.bold,
          ),
        ),
      ],
    );
  }

  Widget _buildActionButtons(ThemeManager themeManager) {
    if (_users.isEmpty || _currentIndex >= _users.length) {
      return const SizedBox.shrink();
    }

    return Container(
      padding: const EdgeInsets.all(24),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          FloatingActionButton(
            heroTag: 'pass',
            onPressed: _isSwipeInProgress ? null : () => _handleSwipe(false),
            backgroundColor: Colors.white,
            child: const Icon(Icons.close, color: Colors.red, size: 32),
          ),
          FloatingActionButton(
            heroTag: 'super_like',
            onPressed: () => _showSnackBar('Super Like coming soon!'),
            backgroundColor: Colors.blue,
            child: const Icon(Icons.star, color: Colors.white, size: 28),
          ),
          FloatingActionButton(
            heroTag: 'like',
            onPressed: _isSwipeInProgress ? null : () => _handleSwipe(true),
            backgroundColor: Colors.white,
            child: const Icon(Icons.favorite, color: Colors.green, size: 32),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.favorite_border,
            size: 80,
            color: themeManager.textColor.withValues(alpha: 0.3),
          ),
          const SizedBox(height: 16),
          Text(
            'No more profiles!',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'You\'ve seen all available profiles.\nTry adjusting your filters or check back later.',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.5),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: _loadUsers,
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
              padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
            ),
            child: const Text(
              'Refresh',
              style: TextStyle(color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.error_outline,
            size: 80,
            color: Colors.red.withValues(alpha: 0.7),
          ),
          const SizedBox(height: 16),
          Text(
            'Oops! Something went wrong',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 14,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: _loadUsers,
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
            ),
            child: const Text(
              'Try Again',
              style: TextStyle(color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }
}
