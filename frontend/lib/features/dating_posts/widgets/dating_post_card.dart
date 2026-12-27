import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';

import '../../../shared/models/dating_post_model.dart';

class DatingPostCard extends StatefulWidget {
  final DatingPost post;
  final VoidCallback? onLike;
  final Function(String)? onComment;
  final VoidCallback? onApprove;
  final bool isOwnPost;

  const DatingPostCard({
    super.key,
    required this.post,
    this.onLike,
    this.onComment,
    this.onApprove,
    this.isOwnPost = false,
  });

  @override
  State<DatingPostCard> createState() => _DatingPostCardState();
}

class _DatingPostCardState extends State<DatingPostCard>
    with TickerProviderStateMixin {
  late AnimationController _likeAnimationController;
  late Animation<double> _likeAnimation;
  final PageController _mediaPageController = PageController();
  final TextEditingController _commentController = TextEditingController();
  
  int _currentMediaIndex = 0;
  bool _showCommentInput = false;

  @override
  void initState() {
    super.initState();
    _likeAnimationController = AnimationController(
      duration: const Duration(milliseconds: 200),
      vsync: this,
    );
    _likeAnimation = Tween<double>(
      begin: 1.0,
      end: 1.3,
    ).animate(CurvedAnimation(
      parent: _likeAnimationController,
      curve: Curves.elasticOut,
    ));
  }

  @override
  void dispose() {
    _likeAnimationController.dispose();
    _mediaPageController.dispose();
    _commentController.dispose();
    super.dispose();
  }

  void _handleLike() {
    if (widget.onLike != null) {
      widget.onLike!();
      _likeAnimationController.forward().then((_) {
        _likeAnimationController.reverse();
      });
    }
  }

  void _handleComment() {
    setState(() {
      _showCommentInput = !_showCommentInput;
    });
  }

  void _submitComment() {
    if (_commentController.text.trim().isEmpty) return;
    
    if (widget.onComment != null) {
      widget.onComment!(_commentController.text.trim());
      _commentController.clear();
      setState(() {
        _showCommentInput = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildHeader(),
          _buildMedia(),
          _buildActions(),
          _buildCaption(),
          _buildHashtags(),
          _buildLocation(),
          _buildStatusBadge(),
          _buildCommentsList(),
          if (_showCommentInput) _buildCommentInput(),
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          // User avatar
          CircleAvatar(
            radius: 20,
            backgroundImage: widget.post.userProfile?.profilePictureUrl != null
                ? CachedNetworkImageProvider(widget.post.userProfile!.profilePictureUrl!)
                : null,
            backgroundColor: const Color(0xFF00ffff).withOpacity(0.2),
            child: widget.post.userProfile?.profilePictureUrl == null
                ? Text(
                    widget.post.userProfile?.name.substring(0, 1).toUpperCase() ?? 'U',
                    style: const TextStyle(
                      color: Color(0xFF00ffff),
                      fontWeight: FontWeight.bold,
                    ),
                  )
                : null,
          ),
          const SizedBox(width: 12),
          
          // User info
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      widget.post.userProfile?.name ?? 'Unknown User',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (widget.post.partnerProfile != null) ...[
                      const Text(
                        ' with ',
                        style: TextStyle(
                          color: Color(0xFF9CABBA),
                          fontSize: 14,
                        ),
                      ),
                      Text(
                        widget.post.partnerProfile!.name,
                        style: const TextStyle(
                          color: Color(0xFF00ffff),
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    Text(
                      _formatDate(widget.post.createdAt),
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: _getDateTypeColor(widget.post.dateType).withOpacity(0.2),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: _getDateTypeColor(widget.post.dateType),
                          width: 0.5,
                        ),
                      ),
                      child: Text(
                        widget.post.dateType.toUpperCase(),
                        style: TextStyle(
                          color: _getDateTypeColor(widget.post.dateType),
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          
          // Rating
          Row(
            children: List.generate(5, (index) {
              return Icon(
                index < widget.post.experienceRating
                    ? Icons.star
                    : Icons.star_border,
                size: 16,
                color: index < widget.post.experienceRating
                    ? Colors.amber
                    : const Color(0xFF9CABBA),
              );
            }),
          ),
        ],
      ),
    );
  }

  Widget _buildMedia() {
    if (widget.post.mediaUrls.isEmpty) return const SizedBox.shrink();

    return Container(
      height: 300,
      margin: const EdgeInsets.symmetric(horizontal: 16),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: widget.post.mediaUrls.length == 1
            ? _buildSingleMedia(widget.post.mediaUrls.first, widget.post.mediaTypes.first)
            : _buildMultipleMedia(),
      ),
    );
  }

  Widget _buildSingleMedia(String url, String type) {
    if (type == 'video') {
      return Stack(
        alignment: Alignment.center,
        children: [
          CachedNetworkImage(
            imageUrl: url,
            fit: BoxFit.cover,
            width: double.infinity,
            placeholder: (context, url) => Container(
              color: const Color(0xFF0f3460),
              child: const Center(
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
                ),
              ),
            ),
            errorWidget: (context, url, error) => Container(
              color: const Color(0xFF0f3460),
              child: const Icon(
                Icons.error,
                color: Color(0xFF9CABBA),
                size: 48,
              ),
            ),
          ),
          Container(
            decoration: BoxDecoration(
              color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
              shape: BoxShape.circle,
            ),
            padding: const EdgeInsets.all(12),
            child: const Icon(
              Icons.play_arrow,
              color: Colors.white,
              size: 32,
            ),
          ),
        ],
      );
    }

    return CachedNetworkImage(
      imageUrl: url,
      fit: BoxFit.cover,
      width: double.infinity,
      placeholder: (context, url) => Container(
        color: const Color(0xFF0f3460),
        child: const Center(
          child: CircularProgressIndicator(
            valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
          ),
        ),
      ),
      errorWidget: (context, url, error) => Container(
        color: const Color(0xFF0f3460),
        child: const Icon(
          Icons.error,
          color: Color(0xFF9CABBA),
          size: 48,
        ),
      ),
    );
  }

  Widget _buildMultipleMedia() {
    return Stack(
      children: [
        PageView.builder(
          controller: _mediaPageController,
          onPageChanged: (index) {
            setState(() {
              _currentMediaIndex = index;
            });
          },
          itemCount: widget.post.mediaUrls.length,
          itemBuilder: (context, index) {
            return _buildSingleMedia(
              widget.post.mediaUrls[index],
              widget.post.mediaTypes[index],
            );
          },
        ),
        
        // Page indicators
        Positioned(
          bottom: 8,
          left: 0,
          right: 0,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(
              widget.post.mediaUrls.length,
              (index) => Container(
                margin: const EdgeInsets.symmetric(horizontal: 2),
                width: 6,
                height: 6,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: _currentMediaIndex == index
                      ? const Color(0xFF00ffff)
                      : // ignore: deprecated_member_use
Colors.white.withOpacity(0.5),
                ),
              ),
            ),
          ),
        ),
        
        // Media count
        Positioned(
          top: 8,
          right: 8,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              '${_currentMediaIndex + 1}/${widget.post.mediaUrls.length}',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildActions() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      child: Row(
        children: [
          // Like button
          GestureDetector(
            onTap: _handleLike,
            child: AnimatedBuilder(
              animation: _likeAnimation,
              builder: (context, child) {
                return Transform.scale(
                  scale: _likeAnimation.value,
                  child: Row(
                    children: [
                      Icon(
                        widget.post.isLikedByUser
                            ? Icons.favorite
                            : Icons.favorite_border,
                        color: widget.post.isLikedByUser
                            ? Colors.red
                            : const Color(0xFF9CABBA),
                        size: 24,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '${widget.post.likesCount}',
                        style: const TextStyle(
                          color: Color(0xFF9CABBA),
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
          
          const SizedBox(width: 20),
          
          // Comment button
          GestureDetector(
            onTap: _handleComment,
            child: Row(
              children: [
                Icon(
                  Icons.chat_bubble_outline,
                  color: _showCommentInput
                      ? const Color(0xFF00ffff)
                      : const Color(0xFF9CABBA),
                  size: 24,
                ),
                const SizedBox(width: 4),
                Text(
                  '${widget.post.commentsCount}',
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          
          const SizedBox(width: 20),
          
          // Points earned
          if (widget.post.rewardPoints > 0) ...[
            Row(
              children: [
                const Icon(
                  Icons.star,
                  color: Colors.amber,
                  size: 20,
                ),
                const SizedBox(width: 4),
                Text(
                  '+${widget.post.rewardPoints}',
                  style: const TextStyle(
                    color: Colors.amber,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(width: 20),
          ],
          
          const Spacer(),
          
          // Approve button (for pending posts)
          if (widget.onApprove != null) ...[
            ElevatedButton(
              onPressed: widget.onApprove,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00ffff),
                foregroundColor: const Color(0xFF1a1a2e),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              child: const Text(
                'Approve',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildCaption() {
    if (widget.post.caption.isEmpty) return const SizedBox.shrink();
    
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Text(
        widget.post.caption,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 14,
          height: 1.4,
        ),
      ),
    );
  }

  Widget _buildHashtags() {
    if (widget.post.hashtags.isEmpty) return const SizedBox.shrink();
    
    return Padding(
      padding: const EdgeInsets.only(left: 16, right: 16, top: 8),
      child: Wrap(
        spacing: 8,
        runSpacing: 4,
        children: widget.post.hashtags.map((hashtag) {
          return Text(
            '#$hashtag',
            style: const TextStyle(
              color: Color(0xFF00ffff),
              fontSize: 14,
              fontWeight: FontWeight.w500,
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildLocation() {
    if (widget.post.location == null) return const SizedBox.shrink();
    
    return Padding(
      padding: const EdgeInsets.only(left: 16, right: 16, top: 8),
      child: Row(
        children: [
          const Icon(
            Icons.location_on,
            color: Color(0xFF9CABBA),
            size: 16,
          ),
          const SizedBox(width: 4),
          Text(
            widget.post.location!.name,
            style: const TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatusBadge() {
    if (widget.post.status == 'approved') return const SizedBox.shrink();
    
    return Padding(
      padding: const EdgeInsets.only(left: 16, right: 16, top: 8, bottom: 16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: _getStatusColor(widget.post.status).withOpacity(0.2),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: _getStatusColor(widget.post.status),
            width: 0.5,
          ),
        ),
        child: Text(
          _getStatusText(widget.post.status),
          style: TextStyle(
            color: _getStatusColor(widget.post.status),
            fontSize: 10,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  Widget _buildCommentInput() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: const BoxDecoration(
        border: Border(
          top: BorderSide(
            color: Color(0xFF00ffff),
            width: 0.5,
          ),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: _commentController,
              style: const TextStyle(color: Colors.white),
              decoration: InputDecoration(
                hintText: 'Add a comment...',
                hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(20),
                  borderSide: const BorderSide(color: Color(0xFF00ffff)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(20),
                  borderSide: BorderSide(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                  ),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(20),
                  borderSide: const BorderSide(color: Color(0xFF00ffff)),
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
              ),
              maxLines: null,
              textInputAction: TextInputAction.send,
              onSubmitted: (_) => _submitComment(),
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            onPressed: _submitComment,
            icon: const Icon(
              Icons.send,
              color: Color(0xFF00ffff),
            ),
          ),
        ],
      ),
    );
  }

  String _formatDate(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays > 0) {
      return '${difference.inDays}d ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours}h ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes}m ago';
    } else {
      return 'Just now';
    }
  }

  Color _getDateTypeColor(String dateType) {
    switch (dateType.toLowerCase()) {
      case 'dinner':
        return Colors.orange;
      case 'coffee':
        return Colors.brown;
      case 'adventure':
        return Colors.green;
      case 'romantic':
        return Colors.pink;
      case 'casual':
        return Colors.blue;
      default:
        return const Color(0xFF00ffff);
    }
  }

  Color _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'pending':
        return Colors.orange;
      case 'approved':
        return Colors.green;
      case 'rejected':
        return Colors.red;
      default:
        return const Color(0xFF9CABBA);
    }
  }

  String _getStatusText(String status) {
    switch (status.toLowerCase()) {
      case 'pending':
        return 'PENDING APPROVAL';
      case 'approved':
        return 'APPROVED';
      case 'rejected':
        return 'REJECTED';
      default:
        return status.toUpperCase();
    }
  }

  Widget _buildCommentsList() {
    if (widget.post.comments.isEmpty) {
      return const SizedBox.shrink();
    }

    // Show only the latest comment in the feed
    final latestComment = widget.post.comments.first;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 8),
          // Latest comment
          _buildCommentItem(latestComment, isLatestOnly: true),
          // Show remaining comments count if there are more
          if (widget.post.comments.length > 1)
            GestureDetector(
              onTap: () {
                // TODO: Navigate to post detail screen to show all comments
                print('Navigate to post details to view all ${widget.post.comments.length} comments');
              },
              child: Padding(
                padding: const EdgeInsets.only(top: 4, left: 28),
                child: Text(
                  'View all ${widget.post.comments.length} comments',
                  style: const TextStyle(
                    color: Color(0xFF00ffff), // Use cyan color for visibility
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ),
          const SizedBox(height: 8),
        ],
      ),
    );
  }

  Widget _buildCommentItem(DatingPostComment comment, {bool isLatestOnly = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Comment author avatar
          CircleAvatar(
            radius: 12,
            backgroundImage: comment.userProfile?.profilePictureUrl != null
                ? CachedNetworkImageProvider(comment.userProfile!.profilePictureUrl!)
                : null,
            backgroundColor: const Color(0xFF00ffff).withOpacity(0.2),
            child: comment.userProfile?.profilePictureUrl == null
                ? const Icon(
                    Icons.person,
                    size: 14,
                    color: Color(0xFF00ffff),
                  )
                : null,
          ),
          const SizedBox(width: 8),
          // Comment content
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      comment.userProfile?.name ?? 'User',
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                        color: Colors.white, // White text for dark theme
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      comment.timeAgo,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF9CABBA), // Light grey for dark theme
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  comment.content,
                  style: const TextStyle(
                    fontSize: 13,
                    color: Color(0xFF9CABBA), // Light grey for comment text
                    height: 1.3,
                  ),
                  maxLines: isLatestOnly ? 2 : null,
                  overflow: isLatestOnly ? TextOverflow.ellipsis : null,
                ),
                if (comment.likesCount > 0 && !isLatestOnly)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(
                      '${comment.likesCount} ${comment.likesCount == 1 ? 'like' : 'likes'}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: Color(0xFF9CABBA),
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}