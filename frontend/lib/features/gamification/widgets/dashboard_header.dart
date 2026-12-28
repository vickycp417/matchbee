import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class DashboardHeader extends StatelessWidget {
  final int level;
  final TodaysSummary todaysSummary;

  const DashboardHeader({
    super.key,
    required this.level,
    required this.todaysSummary,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFF173D35).withOpacity(0.9),
            Color(0xFFF6F7F3).withOpacity(0.9),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: Color(0xFF245E4E).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Color(0xFF245E4E).withOpacity(0.1),
            blurRadius: 20,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0xFF245E4E),
                      Color(0xFF245E4E).withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: Color(0xFF245E4E).withOpacity(0.3),
                      blurRadius: 8,
                      spreadRadius: 0,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.emoji_events,
                  color: Color(0xFF183D35),
                  size: 24,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Level $level',
                      style: const TextStyle(
                        color: Color(0xFF245E4E),
                        fontSize: 24,
                        fontWeight: FontWeight.w700,
                        shadows: [
                          Shadow(
                            color: Color(0xFF245E4E),
                            blurRadius: 8,
                          ),
                        ],
                      ),
                    ),
                    const Text(
                      'Dating Master',
                      style: TextStyle(
                        color: Color(0xFF5E6C66),
                        fontSize: 14,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 20),
          
          // Today's Summary
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFF183D35).withOpacity(0.5),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: Color(0xFF245E4E).withOpacity(0.2),
                width: 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Today\'s Progress',
                  style: TextStyle(
                    color: Color(0xFF245E4E),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _buildSummaryItem(
                        icon: Icons.stars,
                        label: 'Points',
                        value: todaysSummary.pointsEarned.toString(),
                        color: Color(0xFF245E4E),
                      ),
                    ),
                    Expanded(
                      child: _buildSummaryItem(
                        icon: Icons.assignment_turned_in,
                        label: 'Challenges',
                        value: todaysSummary.challengesCompleted.toString(),
                        color: Color(0xFF245E4E),
                      ),
                    ),
                    Expanded(
                      child: _buildSummaryItem(
                        icon: Icons.swipe,
                        label: 'Swipes',
                        value: todaysSummary.swipesUsed.toString(),
                        color: Color(0xFFD8B46D),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    _buildStatusChip(
                      icon: Icons.login,
                      label: 'Login Reward',
                      isCompleted: todaysSummary.loginRewardClaimed,
                    ),
                    const SizedBox(width: 8),
                    _buildStatusChip(
                      icon: Icons.quiz,
                      label: 'Daily Quiz',
                      isCompleted: todaysSummary.quizCompleted,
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

  Widget _buildSummaryItem({
    required IconData icon,
    required String label,
    required String value,
    required Color color,
  }) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withOpacity(0.2),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(
            icon,
            color: color,
            size: 20,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(
            color: color,
            fontSize: 18,
            fontWeight: FontWeight.w700,
          ),
        ),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF5E6C66),
            fontSize: 12,
            fontWeight: FontWeight.w400,
          ),
        ),
      ],
    );
  }

  Widget _buildStatusChip({
    required IconData icon,
    required String label,
    required bool isCompleted,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: isCompleted 
            ? Color(0xFF245E4E).withOpacity(0.2)
            : Color(0xFF5E6C66).withOpacity(0.2),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isCompleted 
              ? Color(0xFF245E4E).withOpacity(0.3)
              : Color(0xFF5E6C66).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            isCompleted ? Icons.check_circle : icon,
            color: isCompleted ? Color(0xFF245E4E) : Color(0xFF5E6C66),
            size: 14,
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              color: isCompleted ? Color(0xFF245E4E) : Color(0xFF5E6C66),
              fontSize: 12,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}