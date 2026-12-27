import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../shared/models/match_model.dart';
import '../../shared/models/like_model.dart';
import '../../shared/models/user_model.dart';
import '../../shared/models/chat_model.dart';
import '../../shared/models/match_stats_model.dart';
import '../../core/services/match/matching_api_service.dart';
import '../../core/services/match/likes_api_service.dart';
import '../../core/services/match/likes_notification_service.dart';
import '../../core/services/chat/chat_api_service.dart';
import '../../core/theme/theme_manager.dart';
import '../../shared/widgets/loading_widget.dart';
import '../../shared/widgets/home/profile_preview_sheet.dart';
import '../chat/chat_screen.dart';
import 'match_stats_screen.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';

class MatchesScreen extends StatefulWidget {
  final bool showBottomNav;

  const MatchesScreen({super.key, this.showBottomNav = true});

  @override
  State<MatchesScreen> createState() => _MatchesScreenState();
}

class _MatchesScreenState extends State<MatchesScreen> {
  List<MatchModel> _matches = [];
  List<LikeModel> _likes = [];
  MatchStatsModel? _stats;
  bool _isLoading = true;
  bool _isLoadingStats = true;
  bool _isLoadingLikes = true;
  String? _errorMessage;
  final MatchingApiService _matchingService = MatchingApiService();
  final LikesApiService _likesService = LikesApiService();
  final ChatApiService _chatService = ChatApiService();
  bool _disposed = false;

  @override
  void initState() {
    super.initState();
    _loadMatches();
    _loadStats();
    _loadLikes();

    // Start likes notification service
    WidgetsBinding.instance.addPostFrameCallback((_) {
      LikesNotificationService().startListening();
    });
  }

  @override
  void dispose() {
    _disposed = true;
    LikesNotificationService().stopListening();
    super.dispose();
  }

  Future<void> _loadMatches() async {
    if (!mounted || _disposed) return;

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _matchingService.getMatches();
      final matches =
          (response['matches'] as List?)
              ?.map((match) => MatchModel.fromJson(match))
              .toList() ??
          [];

      if (!mounted || _disposed) return;

      setState(() {
        _matches = matches;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted || _disposed) return;

      setState(() {
        _errorMessage = 'Failed to load matches: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  Future<void> _loadStats() async {
    if (!mounted || _disposed) return;

    try {
      final response = await _matchingService.getMatchStats();

      if (!mounted || _disposed) return;

      // Debug logging
      debugPrint('Match stats API response: $response');

      // Check if response has error
      if (response.containsKey('error')) {
        throw Exception(response['error']);
      }

      // Handle different API response structures
      Map<String, dynamic> statsData;
      if (response.containsKey('data')) {
        final data = response['data'];
        if (data is Map<String, dynamic>) {
          statsData = data['stats'] ?? data;
        } else {
          throw Exception('Invalid data format in response');
        }
      } else if (response.containsKey('stats')) {
        statsData = response['stats'];
      } else {
        statsData = response;
      }

      debugPrint('Parsed stats data: $statsData');

      setState(() {
        _stats = MatchStatsModel.fromJson(statsData);
        _isLoadingStats = false;
      });

      debugPrint(
        'Created stats model: totalMatches=${_stats!.totalMatches}, matchRate=${_stats!.matchRate}',
      );
    } catch (e) {
      if (!mounted || _disposed) return;

      setState(() {
        _isLoadingStats = false;
      });
      debugPrint('Error loading stats: $e');
    }
  }

  Future<void> _loadLikes() async {
    if (!mounted || _disposed) return;

    try {
      final likesResponse = await _likesService.getUserLikes(
        page: 1,
        limit: 10,
      );

      if (!mounted || _disposed) return;

      setState(() {
        _likes = likesResponse.likes;
        _isLoadingLikes = false;
      });

      // Update notification service
      LikesNotificationService().refreshLikesCount();
    } catch (e) {
      if (!mounted || _disposed) return;

      setState(() {
        _isLoadingLikes = false;
      });
      debugPrint('Error loading likes: $e');
    }
  }

  void _navigateToStats() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const MatchStatsScreen()),
    );
  }

  Future<void> _handleLikeBack(LikeModel like) async {
    try {
      final response = await _matchingService.swipeProfile(
        like.user.id,
        'like',
      );

      if (response['isMatch'] == true) {
        _showMatchDialog(like.user);
      } else {
        _showSnackBar('Like sent! 💕');
      }

      // Update UI
      setState(() {
        final index = _likes.indexWhere((l) => l.id == like.id);
        if (index != -1) {
          _likes[index] = like.copyWith(isViewed: true);
        }
      });

      // Refresh notification count
      LikesNotificationService().refreshLikesCount();
    } catch (e) {
      _showSnackBar('Failed to send like');
    }
  }

  Future<void> _handlePassLike(LikeModel like) async {
    try {
      await _matchingService.swipeProfile(like.user.id, 'pass');

      // Remove from list
      setState(() {
        _likes.removeWhere((l) => l.id == like.id);
      });

      _showSnackBar('Passed');

      // Refresh notification count
      LikesNotificationService().refreshLikesCount();
    } catch (e) {
      _showSnackBar('Failed to pass');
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
                            'Keep Looking',
                            style: TextStyle(color: Colors.white),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: () {
                            Navigator.pop(context);
                            _navigateToChat(matchedUser);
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

  void _viewLikeProfile(LikeModel like) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => ProfilePreviewSheet(
            user: like.user,
            onLike: () {
              Navigator.pop(context);
              _handleLikeBack(like);
            },
            onPass: () {
              Navigator.pop(context);
              _handlePassLike(like);
            },
            onViewFull: () {
              Navigator.pop(context);
            },
          ),
    );
  }

  Future<void> _navigateToChat(UserModel matchedUser) async {
    try {
      // Show loading indicator
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()),
      );

      // Get or create chat for this match
      final response = await _chatService.getOrCreateChat(matchedUser.id);

      // Hide loading indicator
      if (mounted) Navigator.pop(context);

      if (response['chat'] != null) {
        final chat = ChatModel.fromJson(response['chat']);

        // Navigate to chat screen
        if (mounted) {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => ChatScreen(chat: chat, otherUser: matchedUser),
            ),
          );
        }
      } else {
        _showSnackBar('Failed to create chat');
      }
    } catch (e) {
      // Hide loading indicator
      if (mounted) Navigator.pop(context);
      _showSnackBar('Failed to open chat: ${e.toString()}');
    }
  }

  Future<void> _openChat(MatchModel match) async {
    try {
      final response = await _chatService.getChatRoom(match.matchId);

      // Debug the response structure
      print('Chat room response: $response');

      if (!mounted || _disposed) return;

      if (response.containsKey('chat') && response['chat'] != null) {
        // Make sure we're getting a Map for the chat data
        if (response['chat'] is Map<String, dynamic>) {
          final chat = ChatModel.fromJson(
            response['chat'] as Map<String, dynamic>,
          );
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => ChatScreen(chat: chat, otherUser: match.user),
            ),
          );
        } else {
          _showSnackBar('Invalid chat data format');
          print('Invalid chat data format: ${response['chat'].runtimeType}');
        }
      } else {
        _showSnackBar('Failed to open chat: No chat data found');
      }
    } catch (e) {
      if (mounted && !_disposed) {
        _showSnackBar('Error opening chat: ${e.toString()}');
        print('Chat error details: $e');
      }
    }
  }

  void _showSnackBar(String message) {
    if (mounted && !_disposed && context.mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        backgroundColor: const Color(0xFF111418),
        elevation: 0,
        leading: const SizedBox.shrink(),
        title: const Text(
          'Matches',
          style: TextStyle(
            color: Colors.white,
            fontSize: 24,
            fontWeight: FontWeight.w700,
          ),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(
              Icons.analytics_outlined,
              color: Color(0xFF00ffff),
            ),
            onPressed: _navigateToStats,
            tooltip: 'View Statistics',
          ),
          IconButton(
            icon: const Icon(Icons.refresh, color: Colors.white),
            onPressed: () {
              _loadMatches();
              _loadStats();
              _loadLikes();
            },
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: _buildBody(themeManager),
      bottomNavigationBar:
          widget.showBottomNav
              ? const UnifiedBottomNavigation(currentIndex: 2)
              : null,
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading your matches...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_matches.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: () async {
        if (mounted && !_disposed) {
          await Future.wait([_loadMatches(), _loadStats(), _loadLikes()]);
        }
      },
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Quick Stats Overview
            _buildQuickStatsSection(),

            // New Matches Section
            _buildNewMatchesSection(),

            // Who Likes You Section
            _buildWhoLikesYouSection(),

            // Your Matches Section
            _buildYourMatchesSection(),
          ],
        ),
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
            color: themeManager.textColor.withAlpha(77), // 0.3 * 255 = 77
          ),
          const SizedBox(height: 16),
          Text(
            'No matches yet',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Keep swiping to find your perfect match!',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withAlpha(128), // 0.5 * 255 = 128
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: () => Navigator.pop(context),
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
              padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
            ),
            child: const Text(
              'Start Swiping',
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
            color: Colors.red.withAlpha(179), // 0.7 * 255 = 179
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
              color: themeManager.textColor.withAlpha(179), // 0.7 * 255 = 179
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: _loadMatches,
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

  Widget _buildQuickStatsSection() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: const Color(0xFF1a1a2e),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Quick Stats',
                  style: TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                GestureDetector(
                  onTap: _navigateToStats,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF00ffff).withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff),
                        width: 1,
                      ),
                    ),
                    child: const Text(
                      'View All',
                      style: TextStyle(
                        color: Color(0xFF00ffff),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            if (_isLoadingStats)
              const Center(
                child: SizedBox(
                  height: 24,
                  width: 24,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Color(0xFF00ffff),
                  ),
                ),
              )
            else if (_stats != null) ...[
              Row(
                children: [
                  Expanded(
                    child: _buildQuickStatItem(
                      'Total Matches',
                      _stats!.totalMatches.toString(),
                      Icons.favorite,
                      Colors.red,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: _buildQuickStatItem(
                      'Today',
                      _stats!.matchesToday.toString(),
                      Icons.today,
                      const Color(0xFF00ffff),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: _buildQuickStatItem(
                      'Success Rate',
                      '${_stats!.matchRate.toStringAsFixed(0)}%',
                      Icons.trending_up,
                      Colors.green,
                    ),
                  ),
                ],
              ),
            ] else
              const Text(
                'Stats unavailable',
                style: TextStyle(color: Colors.white54, fontSize: 14),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildQuickStatItem(
    String label,
    String value,
    IconData icon,
    Color iconColor,
  ) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF0f0f23),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: iconColor.withOpacity(0.3), width: 1),
      ),
      child: Column(
        children: [
          Icon(icon, color: iconColor, size: 20),
          const SizedBox(height: 8),
          Text(
            value,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(
              color: Colors.white54,
              fontSize: 11,
              fontWeight: FontWeight.w500,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildNewMatchesSection() {
    // Show only recent matches (last 3 days)
    final recentMatches =
        _matches
            .where((match) {
              final daysDiff =
                  DateTime.now().difference(match.matchedAt).inDays;
              return daysDiff <= 3;
            })
            .take(3)
            .toList();

    if (recentMatches.isEmpty) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'New Matches',
            style: TextStyle(
              color: Colors.white,
              fontSize: 24,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: 180,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              itemCount: recentMatches.length,
              itemBuilder: (context, index) {
                final match = recentMatches[index];
                return _buildNewMatchCard(match);
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNewMatchCard(MatchModel match) {
    return Container(
      width: 130,
      margin: const EdgeInsets.only(right: 16),
      child: Column(
        children: [
          Stack(
            children: [
              Container(
                width: 130,
                height: 130,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(65),
                  image:
                      match.user.profilePictures.isNotEmpty
                          ? DecorationImage(
                            image: NetworkImage(
                              match.user.profilePictures.first,
                            ),
                            fit: BoxFit.cover,
                          )
                          : null,
                  color: Colors.grey[800],
                ),
                child:
                    match.user.profilePictures.isEmpty
                        ? const Icon(
                          Icons.person,
                          size: 50,
                          color: Colors.white54,
                        )
                        : null,
              ),
              Positioned(
                bottom: 4,
                right: 4,
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: Colors.red,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: const Color(0xFF111418),
                      width: 2,
                    ),
                  ),
                  child: const Icon(
                    Icons.favorite,
                    color: Colors.white,
                    size: 16,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            '${match.user.name}, ${match.user.age}',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  Widget _buildWhoLikesYouSection() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  const Text(
                    'Who Likes You',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 24,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (_likes.where((l) => !l.isViewed).isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.red,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '${_likes.where((l) => !l.isViewed).length}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                ],
              ),
              if (_likes.isNotEmpty)
                GestureDetector(
                  onTap: () {
                    // Mark as viewed when expanding
                    LikesNotificationService().markLikesAsViewed();
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF00ffff).withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff),
                        width: 1,
                      ),
                    ),
                    child: Text(
                      'View All ${_likes.length}',
                      style: const TextStyle(
                        color: Color(0xFF00ffff),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 16),
          if (_isLoadingLikes)
            Container(
              height: 140,
              decoration: BoxDecoration(
                color: const Color(0xFF1a1a2e),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Center(
                child: CircularProgressIndicator(color: Color(0xFF00ffff)),
              ),
            )
          else if (_likes.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFF1a1a2e),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'No likes yet',
                          style: TextStyle(
                            color: Color(0xFF00ffff),
                            fontSize: 18,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'Keep your profile active and engaging! Your admirers will show up here.',
                          style: TextStyle(color: Colors.white70, fontSize: 14),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 16),
                  const Icon(
                    Icons.favorite_border,
                    color: Color(0xFF00ffff),
                    size: 40,
                  ),
                ],
              ),
            )
          else
            SizedBox(
              height: 140,
              child: ListView.builder(
                scrollDirection: Axis.horizontal,
                itemCount: _likes.take(10).length, // Show first 10 likes
                itemBuilder: (context, index) {
                  final like = _likes[index];
                  return _buildLikeCard(like);
                },
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildLikeCard(LikeModel like) {
    return Container(
      width: 120,
      margin: const EdgeInsets.only(right: 12),
      child: GestureDetector(
        onTap: () => _viewLikeProfile(like),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color:
                  like.isViewed
                      ? const Color(0xFF00ffff).withOpacity(0.3)
                      : const Color(0xFF00ffff),
              width: like.isViewed ? 1 : 2,
            ),
            boxShadow: [
              if (!like.isViewed)
                BoxShadow(
                  color: const Color(0xFF00ffff).withOpacity(0.3),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: Stack(
              children: [
                // Background Image
                if (like.user.profilePictures.isNotEmpty)
                  Positioned.fill(
                    child: Image.network(
                      like.user.profilePictures.first,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) {
                        return Container(
                          color: const Color(0xFF1a1a2e),
                          child: const Icon(
                            Icons.person,
                            color: Colors.white54,
                            size: 30,
                          ),
                        );
                      },
                    ),
                  )
                else
                  Positioned.fill(
                    child: Container(
                      color: const Color(0xFF1a1a2e),
                      child: const Icon(
                        Icons.person,
                        color: Colors.white54,
                        size: 30,
                      ),
                    ),
                  ),

                // Gradient Overlay
                Positioned.fill(
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          // ignore: deprecated_member_use
                          Colors.black.withOpacity(0.7),
                        ],
                        stops: const [0.5, 1.0],
                      ),
                    ),
                  ),
                ),

                // Content
                Positioned(
                  bottom: 8,
                  left: 8,
                  right: 8,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '${like.user.name}, ${like.user.age}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: GestureDetector(
                              onTap: () => _handlePassLike(like),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: // ignore: deprecated_member_use
                                      Colors.red.withOpacity(0.2),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                    color: Colors.red,
                                    width: 1,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.close,
                                  color: Colors.red,
                                  size: 16,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: GestureDetector(
                              onTap: () => _handleLikeBack(like),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(
                                    0xFF00ffff,
                                  ).withOpacity(0.2),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(
                                    color: const Color(0xFF00ffff),
                                    width: 1,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.favorite,
                                  color: Color(0xFF00ffff),
                                  size: 16,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),

                // New indicator
                if (!like.isViewed)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: Container(
                      width: 12,
                      height: 12,
                      decoration: BoxDecoration(
                        color: Colors.red,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1),
                        boxShadow: [
                          BoxShadow(
                            color: // ignore: deprecated_member_use
                                Colors.red.withOpacity(0.5),
                            blurRadius: 4,
                            offset: const Offset(0, 1),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildYourMatchesSection() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Your Matches',
            style: TextStyle(
              color: Colors.white,
              fontSize: 24,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              childAspectRatio: 0.8,
              crossAxisSpacing: 16,
              mainAxisSpacing: 16,
            ),
            itemCount: _matches.length,
            itemBuilder: (context, index) {
              final match = _matches[index];
              return _buildMatchGridCard(match);
            },
          ),
        ],
      ),
    );
  }

  Widget _buildMatchGridCard(MatchModel match) {
    return GestureDetector(
      onTap: () => _openChat(match),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Stack(
            children: [
              // Background Image
              if (match.user.profilePictures.isNotEmpty)
                Positioned.fill(
                  child: Image.network(
                    match.user.profilePictures.first,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) {
                      return Container(
                        color: const Color(0xFF1a1a2e),
                        child: const Icon(
                          Icons.person,
                          color: Colors.white54,
                          size: 40,
                        ),
                      );
                    },
                  ),
                )
              else
                Positioned.fill(
                  child: Container(
                    color: const Color(0xFF1a1a2e),
                    child: const Icon(
                      Icons.person,
                      color: Colors.white54,
                      size: 40,
                    ),
                  ),
                ),

              // Gradient Overlay
              Positioned.fill(
                child: Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(16),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [
                        Colors.transparent,
                        // ignore: deprecated_member_use
                        Colors.black.withOpacity(0.8),
                      ],
                      stops: const [0.5, 1.0],
                    ),
                  ),
                ),
              ),

              // Content
              Positioned(
                bottom: 0,
                left: 0,
                right: 0,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '${match.user.name}, ${match.user.age}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF00ffff).withOpacity(0.2),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: const Color(0xFF00ffff),
                            width: 1,
                          ),
                        ),
                        child: const Text(
                          'Chat Now',
                          style: TextStyle(
                            color: Color(0xFF00ffff),
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Online Status Indicator (if available)
              if (match.user.isOnline)
                Positioned(
                  top: 12,
                  right: 12,
                  child: Container(
                    width: 16,
                    height: 16,
                    decoration: BoxDecoration(
                      color: Colors.green,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: // ignore: deprecated_member_use
                              Colors.green.withOpacity(0.5),
                          blurRadius: 4,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
