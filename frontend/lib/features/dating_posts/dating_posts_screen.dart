import 'package:flutter/material.dart';

import '../../shared/models/dating_post_model.dart';
import '../../core/services/dating_post_api_service.dart';
import 'widgets/dating_post_card.dart';
import 'widgets/create_post_bottom_sheet.dart';
import 'widgets/pending_approval_card.dart';
import 'widgets/rewards_header.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';

class DatingPostsScreen extends StatefulWidget {
  final bool showBottomNav;

  const DatingPostsScreen({
    super.key,
    this.showBottomNav = true,
  });

  @override
  State<DatingPostsScreen> createState() => _DatingPostsScreenState();
}

class _DatingPostsScreenState extends State<DatingPostsScreen>
    with TickerProviderStateMixin {
  late TabController _tabController;
  final DatingPostApiService _apiService = DatingPostApiService();
  
  List<DatingPost> _feedPosts = [];
  List<DatingPost> _userPosts = [];
  List<PendingApprovalPost> _pendingPosts = [];
  UserRewards? _userRewards;
  PendingApprovalSummary? _pendingSummary;
  
  bool _isLoadingFeed = false;
  bool _isLoadingUserPosts = false;
  bool _isLoadingPending = false;
  bool _isLoadingRewards = false;
  
  int _feedPage = 1;
  int _userPostsPage = 1;
  int _pendingPage = 1;
  bool _hasMoreFeedPosts = true;
  bool _hasMoreUserPosts = true;
  bool _hasMorePendingPosts = true;
  
  String? _selectedDateType;
  int? _minRating;

  final ScrollController _feedScrollController = ScrollController();
  final ScrollController _userPostsScrollController = ScrollController();
  final ScrollController _pendingScrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _setupScrollListeners();
    _loadInitialData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _feedScrollController.dispose();
    _userPostsScrollController.dispose();
    _pendingScrollController.dispose();
    super.dispose();
  }

  void _setupScrollListeners() {
    _feedScrollController.addListener(() {
      if (_feedScrollController.position.pixels >=
          _feedScrollController.position.maxScrollExtent - 200) {
        _loadMoreFeedPosts();
      }
    });

    _userPostsScrollController.addListener(() {
      if (_userPostsScrollController.position.pixels >=
          _userPostsScrollController.position.maxScrollExtent - 200) {
        _loadMoreUserPosts();
      }
    });

    _pendingScrollController.addListener(() {
      if (_pendingScrollController.position.pixels >=
          _pendingScrollController.position.maxScrollExtent - 200) {
        _loadMorePendingPosts();
      }
    });
  }

  Future<void> _loadInitialData() async {
    await Future.wait([
      _loadFeedPosts(refresh: true),
      _loadUserPosts(refresh: true),
      _loadPendingPosts(refresh: true),
      _loadUserRewards(),
    ]);
  }

  Future<void> _loadFeedPosts({bool refresh = false}) async {
    if (_isLoadingFeed || (!_hasMoreFeedPosts && !refresh)) return;

    setState(() {
      _isLoadingFeed = true;
      if (refresh) {
        _feedPage = 1;
        _hasMoreFeedPosts = true;
      }
    });

    try {
      final response = await _apiService.getDatingPostsFeed(
        dateType: _selectedDateType,
        minRating: _minRating,
        page: _feedPage,
        limit: 20,
      );

      print('[DatingPostsScreen] 📊 ===== FEED API RESPONSE DEBUG =====');
      print('[DatingPostsScreen] 🌐 Request params: dateType=$_selectedDateType, minRating=$_minRating, page=$_feedPage, limit=20');
      print('[DatingPostsScreen] 📋 Response keys: ${response.keys.toList()}');
      print('[DatingPostsScreen] 📊 Full response structure: ${response.toString()}');
      
      // Check for errors
      if (response['error'] != null || response['success'] == false) {
        print('[DatingPostsScreen] ❌ API Error: ${response['message'] ?? response['error']}');
        _showErrorSnackBar('Failed to load feed: ${response['message'] ?? response['error']}');
        return;
      }
      
      // Check if posts exist
      if (response['posts'] == null) {
        print('[DatingPostsScreen] ⚠️ No posts array in response!');
        setState(() {
          _feedPosts = [];
          _hasMoreFeedPosts = false;
        });
        return;
      }
      
      if (response['posts'] != null) {
        print('[DatingPostsScreen] 📝 Posts array length: ${(response['posts'] as List).length}');
        final postsList = response['posts'] as List;
        for (int i = 0; i < postsList.length && i < 3; i++) {
          final post = postsList[i];
          print('[DatingPostsScreen] 📄 Post $i structure: ${post.keys.toList()}');
          print('[DatingPostsScreen] 🔍 Post $i sample data: {');
          print('    _id: ${post['_id']}');
          print('    authorId: ${post['authorId']}');
          print('    author: ${post['author']?.runtimeType} - ${post['author']?.toString()}');
          print('    caption: "${post['caption']}"');
          print('    mediaUrls: ${post['mediaUrls']?.runtimeType} - ${post['mediaUrls']?.toString()}');
          print('    likesCount: ${post['likesCount']}');
          print('    isLiked: ${post['isLiked']}');
          print('    partnerApproved: ${post['partnerApproved']}');
          print('    createdAt: ${post['createdAt']}');
          print('[DatingPostsScreen] }');
        }
      }
      
      if (response['pagination'] != null) {
        print('[DatingPostsScreen] 📄 Pagination: ${response['pagination']}');
      } else {
        print('[DatingPostsScreen] ⚠️ No pagination info in response!');
      }
      print('[DatingPostsScreen] ===== END FEED API RESPONSE DEBUG =====');
      
      final List<DatingPost> newPosts = (response['posts'] as List)
          .map((post) {
            print('[DatingPostsScreen] 🔍 Processing post: ${post['_id']}');
            try {
              final datingPost = DatingPost.fromJson(post);
              print('[DatingPostsScreen] ✅ Successfully parsed post: ${post['_id']}');
              return datingPost;
            } catch (e) {
              print('[DatingPostsScreen] ❌ Failed to parse post ${post['_id']}: $e');
              rethrow;
            }
          })
          .toList();

      print('[DatingPostsScreen] ✅ Parsed ${newPosts.length} posts successfully');

      setState(() {
        if (refresh) {
          _feedPosts = newPosts;
        } else {
          _feedPosts.addAll(newPosts);
        }
        // Fix pagination - API returns pagination info
        final pagination = response['pagination'];
        final currentPage = pagination?['page'] ?? _feedPage;
        final totalPages = pagination?['pages'] ?? 1;
        _hasMoreFeedPosts = currentPage < totalPages;
        _feedPage++;
      });
    } catch (e) {
      print('Error loading feed posts: $e');
      _showErrorSnackBar('Failed to load posts');
    } finally {
      setState(() {
        _isLoadingFeed = false;
      });
    }
  }

  Future<void> _loadMoreFeedPosts() async {
    if (!_hasMoreFeedPosts || _isLoadingFeed) return;
    await _loadFeedPosts();
  }

  Future<void> _loadUserPosts({bool refresh = false}) async {
    if (_isLoadingUserPosts || (!_hasMoreUserPosts && !refresh)) return;

    setState(() {
      _isLoadingUserPosts = true;
      if (refresh) {
        _userPostsPage = 1;
        _hasMoreUserPosts = true;
      }
    });

    try {
      final response = await _apiService.getUserDatingPosts(
        page: _userPostsPage,
        limit: 20,
      );

      print('[DatingPostsScreen] 📊 Raw user posts response: ${response.toString()}');

      // Check for errors
      if (response['error'] != null || response['success'] == false) {
        print('[DatingPostsScreen] ❌ API Error: ${response['message'] ?? response['error']}');
        _showErrorSnackBar('Failed to load user posts: ${response['message'] ?? response['error']}');
        return;
      }
      
      // Check if posts exist
      if (response['posts'] == null) {
        print('[DatingPostsScreen] ⚠️ No posts array in response!');
        setState(() {
          _userPosts = [];
          _hasMoreUserPosts = false;
        });
        return;
      }

      final List<DatingPost> newPosts = (response['posts'] as List)
          .map((post) {
            print('[DatingPostsScreen] 🔍 Processing user post: ${post['_id']}');
            return DatingPost.fromJson(post);
          })
          .toList();

      print('[DatingPostsScreen] ✅ Parsed ${newPosts.length} user posts successfully');

      setState(() {
        if (refresh) {
          _userPosts = newPosts;
        } else {
          _userPosts.addAll(newPosts);
        }
        // Fix pagination - API returns pagination info
        final pagination = response['pagination'];
        final currentPage = pagination?['page'] ?? _userPostsPage;
        final totalPages = pagination?['pages'] ?? 1;
        _hasMoreUserPosts = currentPage < totalPages;
        _userPostsPage++;
      });
    } catch (e) {
      print('Error loading user posts: $e');
      _showErrorSnackBar('Failed to load your posts');
    } finally {
      setState(() {
        _isLoadingUserPosts = false;
      });
    }
  }

  Future<void> _loadMoreUserPosts() async {
    if (!_hasMoreUserPosts || _isLoadingUserPosts) return;
    await _loadUserPosts();
  }

  Future<void> _loadPendingPosts({bool refresh = false}) async {
    if (_isLoadingPending || (!_hasMorePendingPosts && !refresh)) return;

    setState(() {
      _isLoadingPending = true;
      if (refresh) {
        _pendingPage = 1;
        _hasMorePendingPosts = true;
      }
    });

    try {
      final response = await _apiService.getPendingApprovals(
        page: _pendingPage,
        limit: 10,
      );

      // Check for errors
      if (response['error'] != null || response['success'] == false) {
        print('[DatingPostsScreen] ❌ API Error: ${response['message'] ?? response['error']}');
        _showErrorSnackBar('Failed to load pending posts: ${response['message'] ?? response['error']}');
        return;
      }
      
      // Check if pending posts exist
      if (response['pendingPosts'] == null) {
        print('[DatingPostsScreen] ⚠️ No pendingPosts array in response!');
        setState(() {
          _pendingPosts = [];
          _hasMorePendingPosts = false;
        });
        return;
      }

      final List<PendingApprovalPost> newPosts = (response['pendingPosts'] as List)
          .map((post) => PendingApprovalPost.fromJson(post))
          .toList();

      setState(() {
        if (refresh) {
          _pendingPosts = newPosts;
        } else {
          _pendingPosts.addAll(newPosts);
        }
        _hasMorePendingPosts = response['pagination']?['page'] < response['pagination']?['pages'];
        _pendingPage++;
        _pendingSummary = PendingApprovalSummary.fromJson(response['summary'] ?? {});
      });
    } catch (e) {
      print('Error loading pending posts: $e');
      _showErrorSnackBar('Failed to load pending approvals');
    } finally {
      setState(() {
        _isLoadingPending = false;
      });
    }
  }

  Future<void> _loadMorePendingPosts() async {
    if (!_hasMorePendingPosts || _isLoadingPending) return;
    await _loadPendingPosts();
  }

  Future<void> _loadUserRewards() async {
    setState(() {
      _isLoadingRewards = true;
    });

    try {
      final response = await _apiService.getUserRewards();
      
      // Check if response is an error
      if (response['error'] != null || response['success'] == false) {
        print('⚠️ Rewards API error: ${response['message'] ?? response['error']}');
        // Don't show error for rewards as it's not critical
        return;
      }
      
      // Check if rewards data exists
      if (response['rewards'] != null) {
        setState(() {
          _userRewards = UserRewards.fromJson(response['rewards']);
        });
      }
    } catch (e) {
      print('Error loading user rewards: $e');
      // Don't show error for rewards as it's not critical
    } finally {
      setState(() {
        _isLoadingRewards = false;
      });
    }
  }

  void _showCreatePostBottomSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => CreatePostBottomSheet(
        onPostCreated: () {
          _loadUserPosts(refresh: true);
          _loadFeedPosts(refresh: true);
          _loadUserRewards();
        },
      ),
    );
  }

  void _showFilterBottomSheet() {
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF1a1a2e),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => _buildFilterBottomSheet(),
    );
  }

  Widget _buildFilterBottomSheet() {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Filter Posts',
            style: TextStyle(
              color: Colors.white,
              fontSize: 20,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 20),
          
          // Date Type Filter
          const Text(
            'Date Type',
            style: TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 14,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: ['dinner', 'coffee', 'adventure', 'casual', 'romantic']
                .map((type) => FilterChip(
                      label: Text(type.toUpperCase()),
                      selected: _selectedDateType == type,
                      onSelected: (selected) {
                        setState(() {
                          _selectedDateType = selected ? type : null;
                        });
                      },
                      backgroundColor: const Color(0xFF0f3460),
                      selectedColor: const Color(0xFF00ffff).withOpacity(0.2),
                      labelStyle: TextStyle(
                        color: _selectedDateType == type
                            ? const Color(0xFF00ffff)
                            : const Color(0xFF9CABBA),
                      ),
                    ))
                .toList(),
          ),
          
          const SizedBox(height: 20),
          
          // Rating Filter
          const Text(
            'Minimum Rating',
            style: TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 14,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: List.generate(5, (index) {
              final rating = index + 1;
              return GestureDetector(
                onTap: () {
                  setState(() {
                    _minRating = _minRating == rating ? null : rating;
                  });
                },
                child: Container(
                  margin: const EdgeInsets.only(right: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: _minRating == rating
                        ? const Color(0xFF00ffff).withOpacity(0.2)
                        : const Color(0xFF0f3460),
                    borderRadius: BorderRadius.circular(8),
                    border: _minRating == rating
                        ? Border.all(color: const Color(0xFF00ffff))
                        : null,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.star,
                        size: 16,
                        color: _minRating == rating
                            ? const Color(0xFF00ffff)
                            : const Color(0xFF9CABBA),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '$rating+',
                        style: TextStyle(
                          color: _minRating == rating
                              ? const Color(0xFF00ffff)
                              : const Color(0xFF9CABBA),
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
          ),
          
          const SizedBox(height: 20),
          
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () {
                    setState(() {
                      _selectedDateType = null;
                      _minRating = null;
                    });
                    Navigator.pop(context);
                    _loadFeedPosts(refresh: true);
                  },
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFF9CABBA),
                    side: const BorderSide(color: Color(0xFF9CABBA)),
                  ),
                  child: const Text('Clear'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton(
                  onPressed: () {
                    Navigator.pop(context);
                    _loadFeedPosts(refresh: true);
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF00ffff),
                    foregroundColor: const Color(0xFF1a1a2e),
                  ),
                  child: const Text('Apply'),
                ),
              ),
            ],
          ),
          
          SizedBox(height: MediaQuery.of(context).padding.bottom),
        ],
      ),
    );
  }

  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0f3460),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1a1a2e),
        elevation: 0,
        title: const Text(
          'Dating Posts',
          style: TextStyle(
            color: Colors.white,
            fontSize: 20,
            fontWeight: FontWeight.bold,
          ),
        ),
        actions: [
          IconButton(
            onPressed: _showFilterBottomSheet,
            icon: const Icon(Icons.filter_list, color: Color(0xFF00ffff)),
          ),
          IconButton(
            onPressed: _showCreatePostBottomSheet,
            icon: const Icon(Icons.add, color: Color(0xFF00ffff)),
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: const Color(0xFF00ffff),
          labelColor: const Color(0xFF00ffff),
          unselectedLabelColor: const Color(0xFF9CABBA),
          isScrollable: true,
          tabs: [
            Tab(text: 'Feed'),
            Tab(text: 'My Posts'),
            Tab(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('Pending'),
                  if (_pendingSummary?.totalPending != null && _pendingSummary!.totalPending > 0) ...[
                    const SizedBox(width: 4),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFF6B6B),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        '${_pendingSummary!.totalPending}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Tab(text: 'Rewards'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildFeedTab(),
          _buildMyPostsTab(),
          _buildPendingTab(),
          _buildRewardsTab(),
        ],
      ),
      bottomNavigationBar: widget.showBottomNav
          ? const UnifiedBottomNavigation(currentIndex: 4)
          : null,
    );
  }

  Widget _buildFeedTab() {
    if (_feedPosts.isEmpty && _isLoadingFeed) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
        ),
      );
    }

    if (_feedPosts.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.favorite_border,
              size: 64,
              color: const Color(0xFF9CABBA).withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No dating posts yet',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.7),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Be the first to share your dating experience!',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.5),
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _showCreatePostBottomSheet,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00ffff),
                foregroundColor: const Color(0xFF1a1a2e),
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              ),
              child: const Text('Create First Post'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => _loadFeedPosts(refresh: true),
      color: const Color(0xFF00ffff),
      backgroundColor: const Color(0xFF1a1a2e),
      child: ListView.builder(
        controller: _feedScrollController,
        padding: const EdgeInsets.all(16),
        itemCount: _feedPosts.length + (_hasMoreFeedPosts ? 1 : 0),
        itemBuilder: (context, index) {
          if (index >= _feedPosts.length) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                ),
              ),
            );
          }

          return DatingPostCard(
            post: _feedPosts[index],
            onLike: () => _handleLikePost(_feedPosts[index]),
            onComment: (comment) => _handleAddComment(_feedPosts[index], comment),
            onApprove: _feedPosts[index].status == 'pending' && 
                      _feedPosts[index].partnerId != null
                ? () => _handleApprovePost(_feedPosts[index])
                : null,
          );
        },
      ),
    );
  }

  Widget _buildMyPostsTab() {
    if (_userPosts.isEmpty && _isLoadingUserPosts) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
        ),
      );
    }

    if (_userPosts.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.photo_camera_outlined,
              size: 64,
              color: const Color(0xFF9CABBA).withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No posts yet',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.7),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Share your amazing dating experiences!',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.5),
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _showCreatePostBottomSheet,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00ffff),
                foregroundColor: const Color(0xFF1a1a2e),
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              ),
              child: const Text('Create Post'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => _loadUserPosts(refresh: true),
      color: const Color(0xFF00ffff),
      backgroundColor: const Color(0xFF1a1a2e),
      child: ListView.builder(
        controller: _userPostsScrollController,
        padding: const EdgeInsets.all(16),
        itemCount: _userPosts.length + (_hasMoreUserPosts ? 1 : 0),
        itemBuilder: (context, index) {
          if (index >= _userPosts.length) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                ),
              ),
            );
          }

          return DatingPostCard(
            post: _userPosts[index],
            onLike: () => _handleLikePost(_userPosts[index]),
            onComment: (comment) => _handleAddComment(_userPosts[index], comment),
            isOwnPost: true,
          );
        },
      ),
    );
  }

  Widget _buildRewardsTab() {
    return RewardsHeader(
      userRewards: _userRewards,
      isLoading: _isLoadingRewards,
      onRefresh: _loadUserRewards,
    );
  }

  Widget _buildPendingTab() {
    if (_pendingPosts.isEmpty && _isLoadingPending) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
        ),
      );
    }

    if (_pendingPosts.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.approval_outlined,
              size: 64,
              color: const Color(0xFF9CABBA).withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No pending approvals',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.7),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Posts requiring your approval will appear here',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.5),
                fontSize: 14,
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () => _loadPendingPosts(refresh: true),
      color: const Color(0xFF00ffff),
      backgroundColor: const Color(0xFF1a1a2e),
      child: Column(
        children: [
          if (_pendingSummary != null) _buildPendingSummaryHeader(),
          Expanded(
            child: ListView.builder(
              controller: _pendingScrollController,
              padding: const EdgeInsets.all(16),
              itemCount: _pendingPosts.length + (_hasMorePendingPosts ? 1 : 0),
              itemBuilder: (context, index) {
                if (index >= _pendingPosts.length) {
                  return const Center(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: CircularProgressIndicator(
                        valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                      ),
                    ),
                  );
                }

                return PendingApprovalCard(
                  post: _pendingPosts[index],
                  onApprove: () => _handleApprovePendingPost(_pendingPosts[index]),
                  onDecline: () => _handleDeclinePendingPost(_pendingPosts[index]),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPendingSummaryHeader() {
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: const Color(0xFFFF6B6B).withOpacity(0.3),
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFFF6B6B).withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              Icons.pending_actions,
              color: const Color(0xFFFF6B6B),
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${_pendingSummary!.totalPending} Pending Approval${_pendingSummary!.totalPending == 1 ? '' : 's'}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (_pendingSummary!.oldestRequestHours > 0)
                  Text(
                    'Oldest request: ${_pendingSummary!.oldestRequestText}',
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 12,
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _handleLikePost(DatingPost post) async {
    try {
      await _apiService.toggleLikePost(post.id);
      
      // Update local state
      setState(() {
        final feedIndex = _feedPosts.indexWhere((p) => p.id == post.id);
        if (feedIndex != -1) {
          _feedPosts[feedIndex] = _feedPosts[feedIndex].copyWith(
            isLikedByUser: !_feedPosts[feedIndex].isLikedByUser,
            likesCount: _feedPosts[feedIndex].isLikedByUser
                ? _feedPosts[feedIndex].likesCount - 1
                : _feedPosts[feedIndex].likesCount + 1,
          );
        }
        
        final userIndex = _userPosts.indexWhere((p) => p.id == post.id);
        if (userIndex != -1) {
          _userPosts[userIndex] = _userPosts[userIndex].copyWith(
            isLikedByUser: !_userPosts[userIndex].isLikedByUser,
            likesCount: _userPosts[userIndex].isLikedByUser
                ? _userPosts[userIndex].likesCount - 1
                : _userPosts[userIndex].likesCount + 1,
          );
        }
      });
    } catch (e) {
      print('Error toggling like: $e');
      _showErrorSnackBar('Failed to update like');
    }
  }

  Future<void> _handleAddComment(DatingPost post, String comment) async {
    try {
      await _apiService.addComment(post.id, comment);
      
      // Update local state
      setState(() {
        final feedIndex = _feedPosts.indexWhere((p) => p.id == post.id);
        if (feedIndex != -1) {
          _feedPosts[feedIndex] = _feedPosts[feedIndex].copyWith(
            commentsCount: _feedPosts[feedIndex].commentsCount + 1,
          );
        }
        
        final userIndex = _userPosts.indexWhere((p) => p.id == post.id);
        if (userIndex != -1) {
          _userPosts[userIndex] = _userPosts[userIndex].copyWith(
            commentsCount: _userPosts[userIndex].commentsCount + 1,
          );
        }
      });
    } catch (e) {
      print('Error adding comment: $e');
      _showErrorSnackBar('Failed to add comment');
    }
  }

  Future<void> _handleApprovePost(DatingPost post) async {
    try {
      await _apiService.approvePost(post.id);
      
      // Refresh both feeds to get updated data
      await Future.wait([
        _loadFeedPosts(refresh: true),
        _loadUserPosts(refresh: true),
      ]);
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Post approved successfully!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      print('Error approving post: $e');
      _showErrorSnackBar('Failed to approve post');
    }
  }

  Future<void> _handleApprovePendingPost(PendingApprovalPost post) async {
    try {
      await _apiService.approvePost(post.id);
      
      // Remove from pending list and refresh data
      setState(() {
        _pendingPosts.removeWhere((p) => p.id == post.id);
        if (_pendingSummary != null) {
          _pendingSummary = PendingApprovalSummary(
            totalPending: _pendingSummary!.totalPending - 1,
            oldestRequestHours: _pendingSummary!.oldestRequestHours,
          );
        }
      });
      
      // Refresh feeds to show the approved post
      await Future.wait([
        _loadFeedPosts(refresh: true),
        _loadUserPosts(refresh: true),
      ]);
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Approved ${post.authorName}\'s post!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      print('Error approving pending post: $e');
      _showErrorSnackBar('Failed to approve post');
    }
  }

  Future<void> _handleDeclinePendingPost(PendingApprovalPost post) async {
    // Show confirmation dialog
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        title: const Text(
          'Decline Post',
          style: TextStyle(color: Colors.white),
        ),
        content: Text(
          'Are you sure you want to decline ${post.authorName}\'s post? This action cannot be undone.',
          style: const TextStyle(color: Color(0xFF9CABBA)),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: Color(0xFF9CABBA)),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text(
              'Decline',
              style: TextStyle(color: Color(0xFFFF6B6B)),
            ),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      try {
        // For now, just remove from local list since we don't have a decline API
        // You can implement a decline API endpoint later
        setState(() {
          _pendingPosts.removeWhere((p) => p.id == post.id);
          if (_pendingSummary != null) {
            _pendingSummary = PendingApprovalSummary(
              totalPending: _pendingSummary!.totalPending - 1,
              oldestRequestHours: _pendingSummary!.oldestRequestHours,
            );
          }
        });
        
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Declined ${post.authorName}\'s post'),
              backgroundColor: const Color(0xFFFF6B6B),
            ),
          );
        }
      } catch (e) {
        print('Error declining pending post: $e');
        _showErrorSnackBar('Failed to decline post');
      }
    }
  }
}