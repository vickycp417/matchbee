import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/like_model.dart';
import 'package:flutter/material.dart';

class LikeCard extends StatelessWidget {
  final LikeModel like;
  final ThemeManager themeManager;
  final VoidCallback onLikeBack;
  final VoidCallback onPass;
  final VoidCallback onViewProfile;

  const LikeCard({
    super.key,
    required this.like,
    required this.themeManager,
    required this.onLikeBack,
    required this.onPass,
    required this.onViewProfile,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      elevation: like.isViewed ? 2 : 6,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: like.isViewed 
            ? BorderSide.none 
            : BorderSide(color: themeManager.primaryColor, width: 2),
      ),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          gradient: like.isViewed 
              ? null 
              : LinearGradient(
                  colors: [
                    themeManager.primaryColor.withValues(alpha: 0.05),
                    Colors.transparent,
                  ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Row(
                children: [
                  // Profile Picture with online indicator
                  Stack(
                    children: [
                      GestureDetector(
                        onTap: onViewProfile,
                        child: CircleAvatar(
                          radius: 35,
                          backgroundImage: like.user.profilePictures.isNotEmpty
                              ? NetworkImage(like.user.profilePictures.first)
                              : null,
                          child: like.user.profilePictures.isEmpty
                              ? const Icon(Icons.person, size: 35)
                              : null,
                        ),
                      ),
                      if (like.user.isOnline)
                        Positioned(
                          bottom: 2,
                          right: 2,
                          child: Container(
                            width: 16,
                            height: 16,
                            decoration: BoxDecoration(
                              color: Color(0xFF245E4E),
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                          ),
                        ),
                      if (!like.isViewed)
                        Positioned(
                          top: 0,
                          right: 0,
                          child: Container(
                            width: 12,
                            height: 12,
                            decoration: const BoxDecoration(
                              color: Colors.red,
                              shape: BoxShape.circle,
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 16),

                  // User Info
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              '${like.user.name}, ${like.user.age}',
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                                color: themeManager.textColor,
                              ),
                            ),
                            if (like.isMutual) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: Color(0xFF245E4E),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Text(
                                  'MATCH',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 4),
                        if (like.user.bio != null) ...[
                          Text(
                            like.user.bio!,
                            style: TextStyle(
                              fontSize: 14,
                              color: themeManager.textColor.withValues(alpha: 0.7),
                            ),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 4),
                        ],
                        Row(
                          children: [
                            Icon(
                              Icons.favorite,
                              size: 16,
                              color: themeManager.primaryColor,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              _formatLikeDate(like.likedAt),
                              style: TextStyle(
                                fontSize: 12,
                                color: themeManager.primaryColor,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),

              // Message if available
              if (like.message != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: themeManager.primaryColor.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Message:',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: themeManager.primaryColor,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        like.message!,
                        style: TextStyle(
                          fontSize: 14,
                          color: themeManager.textColor,
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              // Interests preview
              if (like.user.interests.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: like.user.interests.take(3).map((interest) {
                    return Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        interest,
                        style: TextStyle(
                          fontSize: 12,
                          color: themeManager.primaryColor,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],

              const SizedBox(height: 16),

              // Action Buttons
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: onPass,
                      icon: const Icon(Icons.close, size: 18),
                      label: const Text('Pass'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.grey[600],
                        side: BorderSide(color: Colors.grey[300]!),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: onViewProfile,
                      icon: const Icon(Icons.person, size: 18),
                      label: const Text('View'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: themeManager.primaryColor,
                        side: BorderSide(color: themeManager.primaryColor),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: onLikeBack,
                      icon: const Icon(Icons.favorite, size: 18),
                      label: Text(like.isMutual ? 'Chat' : 'Like'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: themeManager.primaryColor,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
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

  String _formatLikeDate(DateTime date) {
    final now = DateTime.now();
    final difference = now.difference(date);

    if (difference.inDays > 0) {
      return '${difference.inDays} day${difference.inDays == 1 ? '' : 's'} ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours} hour${difference.inHours == 1 ? '' : 's'} ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes} minute${difference.inMinutes == 1 ? '' : 's'} ago';
    } else {
      return 'Just now';
    }
  }
}
