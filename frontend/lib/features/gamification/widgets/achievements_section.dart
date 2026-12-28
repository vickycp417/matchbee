import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class AchievementsSection extends StatelessWidget {
  final List<Achievement> achievements;

  const AchievementsSection({
    super.key,
    required this.achievements,
  });

  @override
  Widget build(BuildContext context) {
    final unlockedAchievements = achievements.where((a) => a.unlocked).toList();
    final lockedAchievements = achievements.where((a) => !a.unlocked).toList();
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Text(
              'Achievements',
              style: TextStyle(
                color: Color(0xFFC84F6A),
                fontSize: 20,
                fontWeight: FontWeight.w700,
              ),
            ),
            const Spacer(),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: const Color(0xFFC84F6A).withOpacity(0.2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFFC84F6A).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Text(
                '${unlockedAchievements.length}/${achievements.length}',
                style: const TextStyle(
                  color: Color(0xFFC84F6A),
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
        
        const SizedBox(height: 12),
        
        // Progress bar
        Container(
          height: 6,
          decoration: BoxDecoration(
            color: const Color(0xFF9CABBA).withOpacity(0.2),
            borderRadius: BorderRadius.circular(3),
          ),
          child: FractionallySizedBox(
            alignment: Alignment.centerLeft,
            widthFactor: achievements.isNotEmpty 
                ? unlockedAchievements.length / achievements.length 
                : 0,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFFC84F6A),
                    const Color(0xFFC84F6A).withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(3),
              ),
            ),
          ),
        ),
        
        const SizedBox(height: 16),
        
        // Recent unlocked achievements
        if (unlockedAchievements.isNotEmpty) ...[
          const Text(
            'Recent Unlocks',
            style: TextStyle(
              color: Color(0xFFC84F6A),
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 120,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              itemCount: unlockedAchievements.take(5).length,
              itemBuilder: (context, index) {
                final achievement = unlockedAchievements[index];
                return Container(
                  width: 100,
                  margin: const EdgeInsets.only(right: 12),
                  child: _buildAchievementCard(achievement, true),
                );
              },
            ),
          ),
          const SizedBox(height: 16),
        ],
        
        // Progress achievements
        if (lockedAchievements.any((a) => a.progress != null)) ...[
          const Text(
            'In Progress',
            style: TextStyle(
              color: Color(0xFFC84F6A),
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 8),
          ...lockedAchievements
              .where((a) => a.progress != null)
              .take(3)
              .map((achievement) => Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: _buildProgressAchievementCard(achievement),
                  )),
        ],
      ],
    );
  }

  Widget _buildAchievementCard(Achievement achievement, bool isUnlocked) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: isUnlocked
              ? [
                  Colors.amber.withOpacity(0.3),
                  Colors.amber.withOpacity(0.1),
                ]
              : [
                  const Color(0xFF1a1a2e).withOpacity(0.9),
                  const Color(0xFF111418).withOpacity(0.9),
                ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isUnlocked
              ? Colors.amber.withOpacity(0.5)
              : const Color(0xFF9CABBA).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: isUnlocked
            ? [
                BoxShadow(
                  color: Colors.amber.withOpacity(0.2),
                  blurRadius: 8,
                  spreadRadius: 0,
                  offset: const Offset(0, 2),
                ),
              ]
            : null,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: isUnlocked
                  ? Colors.amber.withOpacity(0.3)
                  : const Color(0xFF9CABBA).withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              Icons.emoji_events,
              color: isUnlocked ? Colors.amber : const Color(0xFF9CABBA),
              size: 24,
            ),
          ),
          
          const SizedBox(height: 8),
          
          Text(
            achievement.name,
            style: TextStyle(
              color: isUnlocked ? Colors.amber : const Color(0xFF9CABBA),
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          
          const SizedBox(height: 4),
          
          if (isUnlocked) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: Colors.amber.withOpacity(0.2),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                '${achievement.points} pts',
                style: const TextStyle(
                  color: Colors.amber,
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildProgressAchievementCard(Achievement achievement) {
    final progress = achievement.progress!;
    
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.9),
            const Color(0xFF111418).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFC84F6A).withOpacity(0.2),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Icon(
              Icons.emoji_events,
              color: Color(0xFFC84F6A),
              size: 20,
            ),
          ),
          
          const SizedBox(width: 12),
          
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  achievement.name,
                  style: const TextStyle(
                    color: Color(0xFFC84F6A),
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                
                const SizedBox(height: 4),
                
                Text(
                  achievement.description,
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                
                const SizedBox(height: 8),
                
                // Progress bar
                Container(
                  height: 4,
                  decoration: BoxDecoration(
                    color: const Color(0xFF9CABBA).withOpacity(0.2),
                    borderRadius: BorderRadius.circular(2),
                  ),
                  child: FractionallySizedBox(
                    alignment: Alignment.centerLeft,
                    widthFactor: progress.percentage / 100,
                    child: Container(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            const Color(0xFFC84F6A),
                            const Color(0xFFC84F6A).withOpacity(0.8),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                ),
                
                const SizedBox(height: 4),
                
                Row(
                  children: [
                    Text(
                      '${progress.current}/${progress.target}',
                      style: const TextStyle(
                        color: Color(0xFFC84F6A),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const Spacer(),
                    Text(
                      '${achievement.points} pts',
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}