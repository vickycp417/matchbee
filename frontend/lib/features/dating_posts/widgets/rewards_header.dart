import 'package:flutter/material.dart';
import '../../../shared/models/dating_post_model.dart';

class RewardsHeader extends StatelessWidget {
  final UserRewards? userRewards;
  final bool isLoading;
  final VoidCallback? onRefresh;

  const RewardsHeader({
    super.key,
    this.userRewards,
    this.isLoading = false,
    this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
        ),
      );
    }

    if (userRewards == null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.error_outline,
              size: 64,
              color: const Color(0xFF9CABBA).withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'Failed to load rewards',
              style: TextStyle(
                color: const Color(0xFF9CABBA).withOpacity(0.7),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: onRefresh,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFC84F6A),
                foregroundColor: const Color(0xFF1a1a2e),
              ),
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () async {
        onRefresh?.call();
      },
      color: const Color(0xFFC84F6A),
      backgroundColor: const Color(0xFF1a1a2e),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _buildRewardsOverview(),
            const SizedBox(height: 24),
            _buildLevelProgress(),
            const SizedBox(height: 24),
            _buildDatingStreak(),
            const SizedBox(height: 24),
            _buildBadgesSection(),
            const SizedBox(height: 24),
            _buildRecentAchievements(),
            const SizedBox(height: 24),
            _buildPointsHistory(),
          ],
        ),
      ),
    );
  }

  Widget _buildRewardsOverview() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFFC84F6A),
            Color(0xFF0099cc),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        children: [
          Row(
            children: [
              const Icon(
                Icons.star,
                color: Colors.white,
                size: 32,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Total Points',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    Text(
                      '${userRewards!.totalPoints}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 32,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const Text(
                    'Level',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  Text(
                    '${userRewards!.currentLevel}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 24,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: _buildStatItem(
                  icon: Icons.emoji_events,
                  label: 'Badges',
                  value: '${userRewards!.badges.length}',
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: _buildStatItem(
                  icon: Icons.local_fire_department,
                  label: 'Streak',
                  value: '${userRewards!.datingStreak.current}',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatItem({
    required IconData icon,
    required String label,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          Icon(
            icon,
            color: Colors.white,
            size: 24,
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          Text(
            label,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLevelProgress() {
    final currentLevel = userRewards!.currentLevel;
    final pointsForCurrentLevel = (currentLevel - 1) * 100;
    final pointsForNextLevel = currentLevel * 100;
    final progressInLevel = userRewards!.totalPoints - pointsForCurrentLevel;
    final pointsNeededForLevel = pointsForNextLevel - pointsForCurrentLevel;
    final progress = progressInLevel / pointsNeededForLevel;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.trending_up,
                color: Color(0xFFC84F6A),
                size: 24,
              ),
              const SizedBox(width: 8),
              const Text(
                'Level Progress',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              Text(
                'Level $currentLevel',
                style: const TextStyle(
                  color: Color(0xFFC84F6A),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          LinearProgressIndicator(
            value: progress.clamp(0.0, 1.0),
            backgroundColor: const Color(0xFF0f3460),
            valueColor: const AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
            minHeight: 8,
          ),
          
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '$progressInLevel / $pointsNeededForLevel points',
                style: const TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 12,
                ),
              ),
              Text(
                '${pointsNeededForLevel - progressInLevel} to next level',
                style: const TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDatingStreak() {
    final streak = userRewards!.datingStreak;
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.local_fire_department,
                color: Colors.orange,
                size: 24,
              ),
              const SizedBox(width: 8),
              const Text(
                'Dating Streak',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Current Streak',
                      style: TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                    ),
                    Text(
                      '${streak.current} days',
                      style: const TextStyle(
                        color: Colors.orange,
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Longest Streak',
                      style: TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                    ),
                    Text(
                      '${streak.longest} days',
                      style: const TextStyle(
                        color: Color(0xFFC84F6A),
                        fontSize: 24,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildBadgesSection() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.emoji_events,
                color: Colors.amber,
                size: 24,
              ),
              SizedBox(width: 8),
              Text(
                'Badges',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          if (userRewards!.badges.isEmpty)
            const Center(
              child: Text(
                'No badges earned yet',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                ),
              ),
            )
          else
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: userRewards!.badges.map((badge) {
                return _buildBadgeItem(badge);
              }).toList(),
            ),
        ],
      ),
    );
  }

  Widget _buildBadgeItem(String badge) {
    final badgeData = _getBadgeData(badge);
    
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFF0f3460),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: badgeData['color'],
          width: 1,
        ),
      ),
      child: Column(
        children: [
          Icon(
            badgeData['icon'],
            color: badgeData['color'],
            size: 32,
          ),
          const SizedBox(height: 8),
          Text(
            badgeData['name'],
            style: TextStyle(
              color: badgeData['color'],
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildRecentAchievements() {
    final recentAchievements = userRewards!.achievements
        .where((a) => DateTime.now().difference(a.dateEarned).inDays < 7)
        .toList();
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.celebration,
                color: Color(0xFFC84F6A),
                size: 24,
              ),
              SizedBox(width: 8),
              Text(
                'Recent Achievements',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          if (recentAchievements.isEmpty)
            const Center(
              child: Text(
                'No recent achievements',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                ),
              ),
            )
          else
            Column(
              children: recentAchievements.map((achievement) {
                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0f3460),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.star,
                        color: Colors.amber,
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              achievement.description,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 14,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            Text(
                              _formatDate(achievement.dateEarned),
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
              }).toList(),
            ),
        ],
      ),
    );
  }

  Widget _buildPointsHistory() {
    final recentHistory = userRewards!.pointsHistory
        .take(5)
        .toList();
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.1),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(
                Icons.history,
                color: Color(0xFFC84F6A),
                size: 24,
              ),
              SizedBox(width: 8),
              Text(
                'Recent Points',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          if (recentHistory.isEmpty)
            const Center(
              child: Text(
                'No points history',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                ),
              ),
            )
          else
            Column(
              children: recentHistory.map((history) {
                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0f3460),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        history.points > 0 ? Icons.add : Icons.remove,
                        color: history.points > 0 ? Colors.green : Colors.red,
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              history.description,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 14,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            Text(
                              _formatDate(history.date),
                              style: const TextStyle(
                                color: Color(0xFF9CABBA),
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        '${history.points > 0 ? '+' : ''}${history.points}',
                        style: TextStyle(
                          color: history.points > 0 ? Colors.green : Colors.red,
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }

  Map<String, dynamic> _getBadgeData(String badge) {
    switch (badge.toLowerCase()) {
      case 'first_post':
        return {
          'name': 'First Post',
          'icon': Icons.camera_alt,
          'color': Colors.green,
        };
      case 'photo_lover':
        return {
          'name': 'Photo Lover',
          'icon': Icons.photo_camera,
          'color': Colors.blue,
        };
      case 'social_butterfly':
        return {
          'name': 'Social Butterfly',
          'icon': Icons.favorite,
          'color': Colors.pink,
        };
      case 'adventurer':
        return {
          'name': 'Adventurer',
          'icon': Icons.explore,
          'color': Colors.orange,
        };
      case 'romantic':
        return {
          'name': 'Romantic',
          'icon': Icons.favorite_border,
          'color': Colors.red,
        };
      default:
        return {
          'name': badge.replaceAll('_', ' ').toUpperCase(),
          'icon': Icons.star,
          'color': const Color(0xFFC84F6A),
        };
    }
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
}