import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class WeeklyProgressChart extends StatelessWidget {
  final WeeklyProgress weeklyProgress;

  const WeeklyProgressChart({
    super.key,
    required this.weeklyProgress,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Weekly Progress',
          style: TextStyle(
            color: Color(0xFFC84F6A),
            fontSize: 20,
            fontWeight: FontWeight.w700,
          ),
        ),
        
        const SizedBox(height: 12),
        
        Container(
          padding: const EdgeInsets.all(20),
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
              color: const Color(0xFFC84F6A).withOpacity(0.3),
              width: 1,
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFFC84F6A).withOpacity(0.1),
                blurRadius: 12,
                spreadRadius: 0,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Column(
            children: [
              // Weekly summary stats
              Row(
                children: [
                  Expanded(
                    child: _buildWeeklyStat(
                      'Points Earned',
                      weeklyProgress.pointsEarned.toString(),
                      Icons.stars,
                      const Color(0xFFC84F6A),
                    ),
                  ),
                  Expanded(
                    child: _buildWeeklyStat(
                      'Challenges',
                      weeklyProgress.challengesCompleted.toString(),
                      Icons.assignment_turned_in,
                      Colors.green,
                    ),
                  ),
                  Expanded(
                    child: _buildWeeklyStat(
                      'Streak Days',
                      weeklyProgress.streakDays.toString(),
                      Icons.local_fire_department,
                      Colors.orange,
                    ),
                  ),
                ],
              ),
              
              const SizedBox(height: 20),
              
              // Daily activity chart
              const Text(
                'Daily Activity',
                style: TextStyle(
                  color: Color(0xFFC84F6A),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
              
              const SizedBox(height: 12),
              
              SizedBox(
                height: 120,
                child: _buildActivityChart(),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildWeeklyStat(String label, String value, IconData icon, Color color) {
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
        const SizedBox(height: 8),
        Text(
          value,
          style: TextStyle(
            color: color,
            fontSize: 20,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 12,
            fontWeight: FontWeight.w400,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildActivityChart() {
    if (weeklyProgress.dailyActivities.isEmpty) {
      return const Center(
        child: Text(
          'No activity data available',
          style: TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 14,
          ),
        ),
      );
    }

    // Get the maximum points for scaling
    final maxPoints = weeklyProgress.dailyActivities
        .map((activity) => activity.points)
        .reduce((a, b) => a > b ? a : b);
    
    final scaledMaxPoints = maxPoints > 0 ? maxPoints : 1;

    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: weeklyProgress.dailyActivities.map((activity) {
        final dayName = _getDayName(activity.date);
        final height = (activity.points / scaledMaxPoints) * 80;
        final isToday = _isToday(activity.date);
        
        return Column(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            // Points value
            if (activity.points > 0) ...[
              Text(
                activity.points.toString(),
                style: TextStyle(
                  color: isToday ? const Color(0xFFC84F6A) : const Color(0xFF9CABBA),
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 4),
            ],
            
            // Activity bar
            Container(
              width: 24,
              height: height.clamp(4.0, 80.0),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: isToday
                      ? [
                          const Color(0xFFC84F6A),
                          const Color(0xFFC84F6A).withOpacity(0.7),
                        ]
                      : [
                          const Color(0xFF9CABBA).withOpacity(0.6),
                          const Color(0xFF9CABBA).withOpacity(0.3),
                        ],
                ),
                borderRadius: BorderRadius.circular(4),
              ),
            ),
            
            const SizedBox(height: 8),
            
            // Day label
            Text(
              dayName,
              style: TextStyle(
                color: isToday ? const Color(0xFFC84F6A) : const Color(0xFF9CABBA),
                fontSize: 11,
                fontWeight: isToday ? FontWeight.w600 : FontWeight.w400,
              ),
            ),
            
            // Activity indicators
            const SizedBox(height: 4),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (activity.loginReward) ...[
                  Container(
                    width: 4,
                    height: 4,
                    decoration: const BoxDecoration(
                      color: Colors.green,
                      shape: BoxShape.circle,
                    ),
                  ),
                ],
                if (activity.challenges > 0) ...[
                  if (activity.loginReward) const SizedBox(width: 2),
                  Container(
                    width: 4,
                    height: 4,
                    decoration: const BoxDecoration(
                      color: Colors.blue,
                      shape: BoxShape.circle,
                    ),
                  ),
                ],
              ],
            ),
          ],
        );
      }).toList(),
    );
  }

  String _getDayName(DateTime date) {
    final weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return weekdays[date.weekday - 1];
  }

  bool _isToday(DateTime date) {
    final now = DateTime.now();
    return date.year == now.year &&
           date.month == now.month &&
           date.day == now.day;
  }
}