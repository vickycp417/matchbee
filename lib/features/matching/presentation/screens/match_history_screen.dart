import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/matching/data/services/matching_api_service.dart';
import 'package:matchgpt/shared/models/swipe_history_model.dart';
import 'package:matchgpt/shared/widgets/widgets.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

class MatchHistoryScreen extends StatefulWidget {
  const MatchHistoryScreen({super.key});

  @override
  State<MatchHistoryScreen> createState() => _MatchHistoryScreenState();
}

class _MatchHistoryScreenState extends State<MatchHistoryScreen> {
  final MatchingApiService _matchingService = MatchingApiService();
  final ScrollController _scrollController = ScrollController();
  
  List<SwipeHistoryModel> _swipes = [];
  bool _isLoading = true;
  bool _isLoadingMore = false;
  bool _hasMore = true;
  int _currentPage = 1;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadSwipeHistory();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >= 
        _scrollController.position.maxScrollExtent - 200) {
      _loadMoreHistory();
    }
  }

  Future<void> _loadSwipeHistory() async {
    if (!mounted) return;
    
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _matchingService.getSwipeHistory(
        page: 1,
        limit: 20,
      );

      if (mounted) {
        final historyResponse = SwipeHistoryResponse.fromJson(response);
        setState(() {
          _swipes = historyResponse.swipes;
          _hasMore = historyResponse.hasMore;
          _currentPage = 1;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Failed to load swipe history: ${e.toString()}';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _loadMoreHistory() async {
    if (_isLoadingMore || !_hasMore) return;

    setState(() => _isLoadingMore = true);

    try {
      final response = await _matchingService.getSwipeHistory(
        page: _currentPage + 1,
        limit: 20,
      );

      if (mounted) {
        final historyResponse = SwipeHistoryResponse.fromJson(response);
        setState(() {
          _swipes.addAll(historyResponse.swipes);
          _hasMore = historyResponse.hasMore;
          _currentPage++;
          _isLoadingMore = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoadingMore = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load more: ${e.toString()}')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: themeManager.backgroundColor,
      appBar: AppBar(
        title: const Text('Swipe History'),
        backgroundColor: themeManager.primaryColor,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      body: _buildBody(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading swipe history...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_swipes.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: _loadSwipeHistory,
      child: ListView.builder(
        controller: _scrollController,
        padding: const EdgeInsets.all(16),
        itemCount: _swipes.length + (_isLoadingMore ? 1 : 0),
        itemBuilder: (context, index) {
          if (index == _swipes.length) {
            return const Padding(
              padding: EdgeInsets.all(16),
              child: Center(child: CircularProgressIndicator()),
            );
          }

          return _buildSwipeHistoryCard(_swipes[index], themeManager);
        },
      ),
    );
  }

  Widget _buildSwipeHistoryCard(SwipeHistoryModel swipe, ThemeManager themeManager) {
    final isLike = swipe.swipeType == 'like';
    
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      color: themeManager.cardColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: themeManager.primaryColor.withValues(alpha: 0.1),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            // Profile picture
            CircleAvatar(
              radius: 30,
              backgroundImage: swipe.targetUser.profilePictures.isNotEmpty
                  ? NetworkImage(swipe.targetUser.profilePictures.first)
                  : null,
              child: swipe.targetUser.profilePictures.isEmpty
                  ? Icon(Icons.person, color: themeManager.primaryColor)
                  : null,
            ),
            const SizedBox(width: 16),
            
            // User info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    swipe.targetUser.name,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: themeManager.textColor,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    _formatDate(swipe.swipedAt),
                    style: TextStyle(
                      fontSize: 12,
                      color: themeManager.textColor.withValues(alpha: 0.6),
                    ),
                  ),
                  if (swipe.isMatch) ...[
                    const SizedBox(height: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.green.withOpacity(0.2),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Text(
                        'MATCH!',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: Colors.green,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            
            // Swipe action indicator
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: isLike ? Colors.green.withValues(alpha: 0.2) : Colors.red.withValues(alpha: 0.2),
                shape: BoxShape.circle,
              ),
              child: Icon(
                isLike ? Icons.favorite : Icons.close,
                color: isLike ? Colors.green : Colors.red,
                size: 20,
              ),
            ),
          ],
        ),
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
            size: 64,
            color: themeManager.textColor.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          CustomButton(
            text: 'Retry',
            onPressed: _loadSwipeHistory,
            width: 120,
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
            Icons.history,
            size: 64,
            color: themeManager.textColor.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            'No swipe history yet',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Start swiping to see your history here',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.textColor.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays == 0) {
      if (difference.inHours == 0) {
        return '${difference.inMinutes}m ago';
      }
      return '${difference.inHours}h ago';
    } else if (difference.inDays == 1) {
      return 'Yesterday';
    } else if (difference.inDays < 7) {
      return '${difference.inDays}d ago';
    } else {
      return '${date.day}/${date.month}/${date.year}';
    }
  }
}
