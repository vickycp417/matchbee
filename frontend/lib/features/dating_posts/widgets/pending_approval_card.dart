import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../../../shared/models/dating_post_model.dart';

class PendingApprovalCard extends StatelessWidget {
  final PendingApprovalPost post;
  final VoidCallback? onApprove;
  final VoidCallback? onDecline;

  const PendingApprovalCard({
    super.key,
    required this.post,
    this.onApprove,
    this.onDecline,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildHeader(),
          _buildContent(),
          _buildMedia(),
          _buildActions(),
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: const Color(0xFF0f3460),
            backgroundImage: post.authorId.profilePictureUrl?.isNotEmpty == true
                ? CachedNetworkImageProvider(post.authorId.profilePictureUrl!)
                : null,
            child: post.authorId.profilePictureUrl?.isEmpty != false
                ? const Icon(Icons.person, color: Color(0xFF9CABBA))
                : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  post.authorName,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                Text(
                  '${post.hoursAgo} hours ago',
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFFFF6B6B).withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: const Color(0xFFFF6B6B),
                width: 1,
              ),
            ),
            child: const Text(
              'PENDING',
              style: TextStyle(
                color: Color(0xFFFF6B6B),
                fontSize: 10,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContent() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (post.caption.isNotEmpty) ...[
            Text(
              post.caption,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 14,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 12),
          ],
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFFC84F6A).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  post.dateType.toUpperCase(),
                  style: const TextStyle(
                    color: Color(0xFFC84F6A),
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Row(
                children: List.generate(5, (index) {
                  return Icon(
                    index < post.experienceRating ? Icons.star : Icons.star_border,
                    color: index < post.experienceRating
                        ? const Color(0xFFFFD700)
                        : const Color(0xFF9CABBA),
                    size: 16,
                  );
                }),
              ),
              const Spacer(),
              if (post.mediaCount > 0) ...[
                Icon(
                  post.mediaCount > 1 ? Icons.photo_library : Icons.photo,
                  color: const Color(0xFF9CABBA),
                  size: 16,
                ),
                const SizedBox(width: 4),
                Text(
                  '${post.mediaCount}',
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
              ],
            ],
          ),
          if (post.hashtags.isNotEmpty) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 4,
              children: post.hashtags.map((tag) => Text(
                '#$tag',
                style: const TextStyle(
                  color: Color(0xFFC84F6A),
                  fontSize: 12,
                ),
              )).toList(),
            ),
          ],
          const SizedBox(height: 16),
        ],
      ),
    );
  }

  Widget _buildMedia() {
    if (post.mediaUrls.isEmpty) return const SizedBox.shrink();

    return Container(
      height: 200,
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: const Color(0xFF0f3460),
      ),
      child: post.mediaUrls.length == 1
          ? ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: CachedNetworkImage(
                imageUrl: post.mediaUrls.first,
                fit: BoxFit.cover,
                width: double.infinity,
                placeholder: (context, url) => Container(
                  color: const Color(0xFF0f3460),
                  child: const Center(
                    child: CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
                      strokeWidth: 2,
                    ),
                  ),
                ),
                errorWidget: (context, url, error) => Container(
                  color: const Color(0xFF0f3460),
                  child: const Icon(
                    Icons.broken_image,
                    color: Color(0xFF9CABBA),
                    size: 32,
                  ),
                ),
              ),
            )
          : _buildMediaGrid(),
    );
  }

  Widget _buildMediaGrid() {
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: GridView.builder(
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          childAspectRatio: 1,
          crossAxisSpacing: 2,
          mainAxisSpacing: 2,
        ),
        itemCount: post.mediaUrls.length > 4 ? 4 : post.mediaUrls.length,
        itemBuilder: (context, index) {
          if (index == 3 && post.mediaUrls.length > 4) {
            return Stack(
              fit: StackFit.expand,
              children: [
                CachedNetworkImage(
                  imageUrl: post.mediaUrls[index],
                  fit: BoxFit.cover,
                  placeholder: (context, url) => Container(
                    color: const Color(0xFF0f3460),
                  ),
                  errorWidget: (context, url, error) => Container(
                    color: const Color(0xFF0f3460),
                    child: const Icon(Icons.broken_image, color: Color(0xFF9CABBA)),
                  ),
                ),
                Container(
                  color: Colors.black54,
                  child: Center(
                    child: Text(
                      '+${post.mediaUrls.length - 3}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ],
            );
          }

          return CachedNetworkImage(
            imageUrl: post.mediaUrls[index],
            fit: BoxFit.cover,
            placeholder: (context, url) => Container(
              color: const Color(0xFF0f3460),
            ),
            errorWidget: (context, url, error) => Container(
              color: const Color(0xFF0f3460),
              child: const Icon(Icons.broken_image, color: Color(0xFF9CABBA)),
            ),
          );
        },
      ),
    );
  }

  Widget _buildActions() {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF0f3460).withOpacity(0.5),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.info_outline,
                  color: const Color(0xFFC84F6A),
                  size: 16,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${post.authorName} wants to share this experience with you. Approve to make it visible on your profile.',
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 12,
                      height: 1.3,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: onDecline,
                  icon: const Icon(Icons.close, size: 16),
                  label: const Text('Decline'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFFFF6B6B),
                    side: const BorderSide(color: Color(0xFFFF6B6B)),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: onApprove,
                  icon: const Icon(Icons.check, size: 16),
                  label: const Text('Approve'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFC84F6A),
                    foregroundColor: const Color(0xFF1a1a2e),
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}