import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/match/matching_api_service.dart';
import 'package:matchgpt/shared/models/swipe_history_model.dart';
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
        // Debug logging
        print('Swipe history API response: $response');
        
        // Check if response has error or is invalid
        if (response.containsKey('error')) {
          throw Exception(response['error']);
        }
        
        // Handle different response structures
        Map<String, dynamic> historyData;
        if (response.containsKey('data')) {
          final data = response['data'];
          if (data is Map<String, dynamic>) {
            historyData = data;
          } else {
            throw Exception('Invalid data format: expected Map but got ${data.runtimeType}');
          }
        } else {
          historyData = response;
        }
        
        print('Parsed history data: $historyData');
        
        final historyResponse = SwipeHistoryResponse.fromJson(historyData);
        print('Created history response with ${historyResponse.swipes.length} swipes');
        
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
        print('Error loading swipe history: $e');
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
        // Check if response has error or is invalid
        if (response.containsKey('error')) {
          throw Exception(response['error']);
        }
        
        // Handle different response structures
        Map<String, dynamic> historyData;
        if (response.containsKey('data')) {
          historyData = response['data'] as Map<String, dynamic>? ?? {};
        } else {
          historyData = response;
        }
        
        final historyResponse = SwipeHistoryResponse.fromJson(historyData);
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
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        backgroundColor: const Color(0xFF111418),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text(
          'Swipe History',
          style: TextStyle(
            color: Colors.white,
            fontSize: 24,
            fontWeight: FontWeight.w700,
          ),
        ),
        centerTitle: true,
      ),
      body: _buildBody(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFF111418),
            Color(0xFF1a1a2e),
          ],
        ),
      ),
      child: _isLoading
          ? const Center(
              child: CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
              ),
            )
          : _errorMessage != null
              ? _buildErrorState(themeManager)
              : _swipes.isEmpty
                  ? _buildEmptyState(themeManager)
                  : RefreshIndicator(
                      onRefresh: _loadSwipeHistory,
                      backgroundColor: const Color(0xFF1a1a2e),
                      color: const Color(0xFF00ffff),
                      child: ListView.builder(
                        controller: _scrollController,
                        padding: const EdgeInsets.all(16),
                        itemCount: _swipes.length + (_isLoadingMore ? 1 : 0),
                        itemBuilder: (context, index) {
                          if (index == _swipes.length) {
                            return const Padding(
                              padding: EdgeInsets.all(16),
                              child: Center(
                                child: CircularProgressIndicator(
                                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                                ),
                              ),
                            );
                          }

                          return _buildSwipeHistoryCard(_swipes[index], themeManager);
                        },
                      ),
                    ),
    );
  }

  Widget _buildSwipeHistoryCard(SwipeHistoryModel swipe, ThemeManager themeManager) {
    final isLike = swipe.swipeType == 'like';
    
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: (isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b)).withValues(alpha: 0.1),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Row(
          children: [
            // Profile picture with glow effect
            Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: (isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b)).withValues(alpha: 0.3),
                    blurRadius: 8,
                    spreadRadius: 2,
                  ),
                ],
              ),
              child: CircleAvatar(
                radius: 30,
                backgroundColor: const Color(0xFF2a2a3e),
                backgroundImage: swipe.targetUser.profilePictures.isNotEmpty
                    ? NetworkImage(swipe.targetUser.profilePictures.first)
                    : null,
                child: swipe.targetUser.profilePictures.isEmpty
                    ? Icon(Icons.person, color: const Color(0xFF00ffff), size: 30)
                    : null,
              ),
            ),
            const SizedBox(width: 16),
            
            // User info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    swipe.targetUser.name,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Age ${swipe.targetUser.age}',
                    style: TextStyle(
                      color: Colors.grey[300],
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    _formatTimeAgo(swipe.swipedAt),
                    style: TextStyle(
                      color: Colors.grey[400],
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            
            // Swipe action indicator
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: (isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b)).withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b),
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    isLike ? Icons.favorite : Icons.close,
                    color: isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b),
                    size: 16,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    isLike ? 'Liked' : 'Passed',
                    style: TextStyle(
                      color: isLike ? const Color(0xFF00ffff) : const Color(0xFFff6b6b),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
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
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: const Color(0xFFff6b6b).withValues(alpha: 0.1),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.error_outline,
              size: 64,
              color: Color(0xFFff6b6b),
            ),
          ),
          const SizedBox(height: 24),
          const Text(
            'Oops! Something went wrong',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 16,
              color: Colors.grey[300],
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 32),
          Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF00ffff), Color(0xFF0099cc)],
              ),
              borderRadius: BorderRadius.circular(25),
            ),
            child: ElevatedButton(
              onPressed: _loadSwipeHistory,
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                shadowColor: Colors.transparent,
                padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(25),
                ),
              ),
              child: const Text(
                'Try Again',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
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
          Container(
            padding: const EdgeInsets.all(30),
            decoration: BoxDecoration(
              color: const Color(0xFF00ffff).withValues(alpha: 0.1),
              shape: BoxShape.circle,
              border: Border.all(
                color: const Color(0xFF00ffff).withValues(alpha: 0.3),
                width: 2,
              ),
            ),
            child: const Icon(
              Icons.history,
              size: 80,
              color: Color(0xFF00ffff),
            ),
          ),
          const SizedBox(height: 32),
          const Text(
            'No Swipe History Yet',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'Start swiping to see your history here',
            style: TextStyle(
              fontSize: 16,
              color: Colors.grey[300],
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 40),
          Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF00ffff), Color(0xFF0099cc)],
              ),
              borderRadius: BorderRadius.circular(25),
            ),
            child: ElevatedButton(
              onPressed: () => Navigator.of(context).pop(),
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                shadowColor: Colors.transparent,
                padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(25),
                ),
              ),
              child: const Text(
                'Start Swiping',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _formatTimeAgo(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays == 0) {
      if (difference.inHours == 0) {
        if (difference.inMinutes == 0) {
          return 'Just now';
        }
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
