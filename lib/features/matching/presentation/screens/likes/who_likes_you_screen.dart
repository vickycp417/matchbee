import 'package:matchgpt/features/home/presentation/widgets/profile_preview_sheet.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../../../shared/models/like_model.dart';
import '../../../../../shared/models/user_model.dart';
import '../../../../../shared/models/chat_model.dart';
import '../../../data/services/matching_api_service.dart';
import '../../../data/services/likes_api_service.dart';
import '../../../../../core/theme/theme_manager.dart';
import '../../../../../shared/widgets/loading_widget.dart';
import '../../widgets/like_card.dart';
import '../../../../home/presentation/widgets/profile_preview_sheet.dart';
import '../../../../../app/routes/app_routes.dart';
import '../../../../chat/data/services/chat_api_service.dart';

class WhoLikesYouScreen extends StatefulWidget {
  const WhoLikesYouScreen({super.key});

  @override
  State<WhoLikesYouScreen> createState() => _WhoLikesYouScreenState();
}

class _WhoLikesYouScreenState extends State<WhoLikesYouScreen> {
  List<LikeModel> _likes = [];
  bool _isLoading = true;
  bool _isLoadingMore = false;
  String? _errorMessage;
  bool _hasMore = true;
  int _currentPage = 1;
  final MatchingApiService _matchingService = MatchingApiService();
  final LikesApiService _likesService = LikesApiService();
  final ChatApiService _chatService = ChatApiService();
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _loadLikes();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels ==
        _scrollController.position.maxScrollExtent) {
      _loadMoreLikes();
    }
  }

  Future<void> _loadLikes({bool refresh = false}) async {
    if (refresh) {
      setState(() {
        _currentPage = 1;
        _hasMore = true;
        _likes.clear();
        _isLoading = true;
        _errorMessage = null;
      });
    }

    try {
      final likesResponse = await _likesService.getUserLikes(
        page: refresh ? 1 : _currentPage,
      );

      setState(() {
        if (refresh) {
          _likes = likesResponse.likes;
        } else {
          _likes.addAll(likesResponse.likes);
        }
        _hasMore = likesResponse.hasMore;
        _currentPage = likesResponse.currentPage;
        _isLoading = false;
        _isLoadingMore = false;
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load likes: ${e.toString()}';
        _isLoading = false;
        _isLoadingMore = false;
      });
    }
  }

  Future<void> _loadMoreLikes() async {
    if (_isLoadingMore || !_hasMore) return;

    setState(() => _isLoadingMore = true);

    try {
      final likesResponse = await _likesService.getUserLikes(
        page: _currentPage + 1,
      );

      setState(() {
        _likes.addAll(likesResponse.likes);
        _hasMore = likesResponse.hasMore;
        _currentPage++;
        _isLoadingMore = false;
      });
    } catch (e) {
      setState(() {
        _isLoadingMore = false;
      });
      _showSnackBar('Failed to load more likes');
    }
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

      // Mark as viewed and update UI
      await _markAsViewed(like);
      setState(() {
        final index = _likes.indexWhere((l) => l.id == like.id);
        if (index != -1) {
          _likes[index] = like.copyWith(isViewed: true);
        }
      });
    } catch (e) {
      _showSnackBar('Failed to send like');
    }
  }

  Future<void> _handlePass(LikeModel like) async {
    try {
      await _matchingService.swipeProfile(like.user.id, 'pass');

      // Remove from list
      setState(() {
        _likes.removeWhere((l) => l.id == like.id);
      });

      _showSnackBar('Passed');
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

  Future<void> _markAsViewed(LikeModel like) async {
    if (!like.isViewed) {
      try {
        await _likesService.markLikeAsViewed(like.id);
      } catch (e) {
        // Silently fail - don't interrupt user experience
      }
    }
  }

  void _viewProfile(UserModel user) {
    // Note: The likes API may not return complete user profile data
    // compared to the recommendations API used in home screen
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => ProfilePreviewSheet(
            user: user,
            onLike: () {
              Navigator.pop(context);
              // Find the like for this user and handle like back
              final like = _likes.firstWhere((l) => l.user.id == user.id);
              _handleLikeBack(like);
            },
            onPass: () {
              Navigator.pop(context);
              // Find the like for this user and handle pass
              final like = _likes.firstWhere((l) => l.user.id == user.id);
              _handlePass(like);
            },
            onViewFull: () {
              Navigator.pop(context);
            },
          ),
    );
  }

  void _showPremiumFeatures() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder:
          (context) => Container(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 20),
                  decoration: BoxDecoration(
                    color: Colors.grey[300],
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const Icon(Icons.star, size: 60, color: Colors.amber),
                const SizedBox(height: 16),
                const Text(
                  'Upgrade to Premium',
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 8),
                const Text(
                  'See everyone who likes you and get unlimited swipes!',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 16, color: Colors.grey),
                ),
                const SizedBox(height: 24),
                const Row(
                  children: [
                    Icon(Icons.check, color: Colors.green),
                    SizedBox(width: 8),
                    Text('See all your likes'),
                  ],
                ),
                const SizedBox(height: 8),
                const Row(
                  children: [
                    Icon(Icons.check, color: Colors.green),
                    SizedBox(width: 8),
                    Text('Unlimited swipes'),
                  ],
                ),
                const SizedBox(height: 8),
                const Row(
                  children: [
                    Icon(Icons.check, color: Colors.green),
                    SizedBox(width: 8),
                    Text('Super likes & boosts'),
                  ],
                ),
                const SizedBox(height: 24),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () {
                      Navigator.pop(context);
                      _showSnackBar('Premium features coming soon!');
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.amber,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                    child: const Text(
                      'Upgrade Now',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],
            ),
          ),
    );
  }

  Future<void> _navigateToChat(UserModel matchedUser) async {
    try {
      // Show loading indicator
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(
          child: CircularProgressIndicator(),
        ),
      );

      // Get or create chat for this match
      final response = await _chatService.getOrCreateChat(matchedUser.id);
      
      // Hide loading indicator
      if (mounted) Navigator.pop(context);

      if (response['chat'] != null) {
        final chat = ChatModel.fromJson(response['chat']);
        
        // Navigate to chat screen
        if (mounted) {
          Navigator.pushNamed(
            context,
            AppRoutes.chat,
            arguments: {
              'chat': chat,
              'otherUser': matchedUser,
            },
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

  void _showSnackBar(String message) {
    if (mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(message)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Text('Who Likes You'),
            const SizedBox(width: 8),
            if (_likes.where((l) => !l.isViewed).isNotEmpty)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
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
        backgroundColor: themeManager.primaryColor,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => _loadLikes(refresh: true),
          ),
        ],
      ),
      body: _buildBody(themeManager),
      floatingActionButton:
          _likes.isNotEmpty
              ? FloatingActionButton.extended(
                onPressed: _showPremiumFeatures,
                backgroundColor: Colors.amber,
                icon: const Icon(Icons.star, color: Colors.white),
                label: const Text(
                  'See All Likes',
                  style: TextStyle(color: Colors.white),
                ),
              )
              : null,
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading your admirers...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_likes.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: () => _loadLikes(refresh: true),
      child: ListView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.all(16),
        itemCount: _likes.length + (_hasMore ? 1 : 0),
        itemBuilder: (context, index) {
          if (index == _likes.length) {
            return _isLoadingMore
                ? const Padding(
                  padding: EdgeInsets.all(16),
                  child: Center(child: CircularProgressIndicator()),
                )
                : const SizedBox.shrink();
          }

          final like = _likes[index];
          return LikeCard(
            like: like,
            themeManager: themeManager,
            onLikeBack: () => _handleLikeBack(like),
            onPass: () => _handlePass(like),
            onViewProfile: () => _viewProfile(like.user),
          );
        },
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
            'No likes yet',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Keep your profile active and engaging!\nYour admirers will show up here.',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.5),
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
              'Back to Swiping',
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
            'Failed to load likes',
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
            onPressed: () => _loadLikes(refresh: true),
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
