import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class PointsCard extends StatelessWidget {
  final PointsInfo pointsInfo;

  const PointsCard({
    super.key,
    required this.pointsInfo,
  });

  @override
  Widget build(BuildContext context) {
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
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00ffff).withOpacity(0.1),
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
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF00ffff),
                      const Color(0xFF00ffff).withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(
                  Icons.stars,
                  color: Color(0xFF111418),
                  size: 20,
                ),
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Points',
                  style: TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 12),
          
          Text(
            _formatPoints(pointsInfo.balance),
            style: const TextStyle(
              color: Color(0xFF00ffff),
              fontSize: 28,
              fontWeight: FontWeight.w700,
              shadows: [
                Shadow(
                  color: Color(0xFF00ffff),
                  blurRadius: 8,
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 8),
          
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.green.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: Colors.green.withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.trending_up,
                      color: Colors.green,
                      size: 12,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '+${pointsInfo.todayEarned}',
                      style: const TextStyle(
                        color: Colors.green,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              const Text(
                'today',
                style: TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 12,
                  fontWeight: FontWeight.w400,
                ),
              ),
            ],
          ),
          
          const SizedBox(height: 12),
          
          // Points breakdown
          Column(
            children: [
              _buildPointsRow(
                'Total Earned',
                pointsInfo.totalEarned,
                Icons.add_circle_outline,
                Colors.green,
              ),
              const SizedBox(height: 4),
              _buildPointsRow(
                'Total Spent',
                pointsInfo.totalSpent,
                Icons.remove_circle_outline,
                Colors.red,
              ),
              const SizedBox(height: 4),
              _buildPointsRow(
                'This Week',
                pointsInfo.weeklyEarned,
                Icons.calendar_today,
                const Color(0xFF00ffff),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildPointsRow(String label, int value, IconData icon, Color color) {
    return Row(
      children: [
        Icon(
          icon,
          color: color.withOpacity(0.7),
          size: 14,
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 12,
            fontWeight: FontWeight.w400,
          ),
        ),
        const Spacer(),
        Text(
          _formatPoints(value),
          style: TextStyle(
            color: color,
            fontSize: 12,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }

  String _formatPoints(int points) {
    if (points >= 1000000) {
      return '${(points / 1000000).toStringAsFixed(1)}M';
    } else if (points >= 1000) {
      return '${(points / 1000).toStringAsFixed(1)}K';
    } else {
      return points.toString();
    }
  }
}