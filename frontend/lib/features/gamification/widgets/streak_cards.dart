import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class StreakCards extends StatelessWidget {
  final StreakData streakData;
  final VoidCallback? onClaimLoginReward;

  const StreakCards({
    super.key,
    required this.streakData,
    this.onClaimLoginReward,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Streaks',
          style: TextStyle(
            color: Color(0xFF245E4E),
            fontSize: 20,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _buildStreakCard(
                title: 'Login Streak',
                current: streakData.loginStreak.current,
                longest: streakData.loginStreak.longest,
                icon: Icons.login,
                color: Color(0xFF245E4E),
                canClaim: streakData.loginStreak.canClaim,
                rewardPoints: streakData.loginStreak.rewardPoints,
                onClaim: onClaimLoginReward,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _buildStreakCard(
                title: 'Challenge Streak',
                current: streakData.challengeStreak.current,
                longest: streakData.challengeStreak.longest,
                icon: Icons.assignment_turned_in,
                color: Color(0xFF1D5145),
                multiplier: streakData.challengeStreak.bonusMultiplier,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _buildQuizStreakCard(streakData.quizStreak),
      ],
    );
  }

  Widget _buildStreakCard({
    required String title,
    required int current,
    required int longest,
    required IconData icon,
    required Color color,
    bool canClaim = false,
    int? rewardPoints,
    int? multiplier,
    VoidCallback? onClaim,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF173D35).withOpacity(0.9),
            Color(0xFFF6F7F3).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: color.withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: color.withOpacity(0.1),
            blurRadius: 12,
            spreadRadius: 0,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: color.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  icon,
                  color: color,
                  size: 20,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(
                    color: color,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 12),
          
          Text(
            current.toString(),
            style: TextStyle(
              color: color,
              fontSize: 24,
              fontWeight: FontWeight.w700,
              shadows: [
                Shadow(
                  color: color,
                  blurRadius: 6,
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 4),
          
          Text(
            'Best: $longest',
            style: const TextStyle(
              color: Color(0xFF5E6C66),
              fontSize: 12,
              fontWeight: FontWeight.w400,
            ),
          ),
          
          const SizedBox(height: 8),
          
          if (canClaim && onClaim != null) ...[
            GestureDetector(
              onTap: onClaim,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      color,
                      color.withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(8),
                  boxShadow: [
                    BoxShadow(
                      color: color.withOpacity(0.3),
                      blurRadius: 4,
                      spreadRadius: 0,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.star,
                      color: Colors.white,
                      size: 12,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      'Claim ${rewardPoints ?? 0}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ] else if (multiplier != null && multiplier > 1) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: color.withOpacity(0.2),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(
                  color: color.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Text(
                '${multiplier}x bonus',
                style: TextStyle(
                  color: color,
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

  Widget _buildQuizStreakCard(QuizStreak quizStreak) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF173D35).withOpacity(0.9),
            Color(0xFFF6F7F3).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: Color(0xFF1D5145).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Color(0xFF1D5145).withOpacity(0.1),
            blurRadius: 12,
            spreadRadius: 0,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Color(0xFF1D5145).withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(
              Icons.quiz,
              color: Color(0xFF1D5145),
              size: 24,
            ),
          ),
          
          const SizedBox(width: 16),
          
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Quiz Streak',
                  style: TextStyle(
                    color: Color(0xFF1D5145),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Text(
                      '${quizStreak.current} days',
                      style: const TextStyle(
                        color: Color(0xFF1D5145),
                        fontSize: 20,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '(Best: ${quizStreak.longest})',
                      style: const TextStyle(
                        color: Color(0xFF5E6C66),
                        fontSize: 12,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          
          if (quizStreak.bonusPoints > 0) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Color(0xFF1D5145).withOpacity(0.2),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: Color(0xFF1D5145).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.star,
                    color: Color(0xFF1D5145),
                    size: 12,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '+${quizStreak.bonusPoints}',
                    style: const TextStyle(
                      color: Color(0xFF1D5145),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}