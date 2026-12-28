import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/match/matching_api_service.dart';
import 'package:matchgpt/shared/models/match_stats_model.dart';
import 'package:matchgpt/shared/widgets/widgets.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'match_history_screen.dart';

class MatchStatsScreen extends StatefulWidget {
  const MatchStatsScreen({super.key});

  @override
  State<MatchStatsScreen> createState() => _MatchStatsScreenState();
}

class _MatchStatsScreenState extends State<MatchStatsScreen> {
  final MatchingApiService _matchingService = MatchingApiService();
  
  MatchStatsModel? _stats;
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadStats();
  }

  Future<void> _loadStats() async {
    if (!mounted) return;
    
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await _matchingService.getMatchStats();
      
      if (mounted) {
        // Check if response has error
        if (response.containsKey('error')) {
          throw Exception(response['error']);
        }
        
        // Handle different API response structures
        Map<String, dynamic> statsData;
        if (response.containsKey('data')) {
          final data = response['data'];
          if (data is Map<String, dynamic>) {
            statsData = data['stats'] ?? data;
          } else {
            throw Exception('Invalid data format in response');
          }
        } else if (response.containsKey('stats')) {
          statsData = response['stats'];
        } else {
          statsData = response;
        }
        
        setState(() {
          _stats = MatchStatsModel.fromJson(statsData);
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Failed to load statistics: ${e.toString()}';
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _resetFatigue() async {
    try {
      await _matchingService.resetFatigue();
      _loadStats(); // Reload stats after reset
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Swipe limits reset successfully!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to reset limits: ${e.toString()}')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        backgroundColor: const Color(0xFF111418),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Colors.white),
          onPressed: () => Navigator.pop(context),
        ),
        title: const Text(
          'Match Statistics',
          style: TextStyle(
            color: Colors.white,
            fontSize: 24,
            fontWeight: FontWeight.w700,
          ),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.history, color: Color(0xFFC84F6A)),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => const MatchHistoryScreen(),
                ),
              );
            },
            tooltip: 'View History',
          ),
          IconButton(
            icon: const Icon(Icons.refresh, color: Color(0xFFC84F6A)),
            onPressed: _loadStats,
            tooltip: 'Refresh Stats',
          ),
        ],
      ),
      body: _buildBody(themeManager),
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading statistics...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_stats == null) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: _loadStats,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _buildOverallStats(themeManager),
            const SizedBox(height: 24),
            _buildTodayStats(themeManager),
            const SizedBox(height: 24),
            _buildRateStats(themeManager),
            const SizedBox(height: 24),
            _buildFatigueStatus(themeManager),
          ],
        ),
      ),
    );
  }

  Widget _buildOverallStats(ThemeManager themeManager) {
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFC84F6A).withOpacity(0.1),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Overall Statistics',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Color(0xFFC84F6A),
            ),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: _buildStatItem(
                  'Total Swipes',
                  _stats!.totalSwipes.toString(),
                  Icons.swipe_rounded,
                  const Color(0xFFC84F6A),
                ),
              ),
              Expanded(
                child: _buildStatItem(
                  'Total Likes',
                  _stats!.totalLikes.toString(),
                  Icons.favorite,
                  Colors.red,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: _buildStatItem(
                  'Total Passes',
                  '${_stats!.totalSwipes - _stats!.totalLikes}',
                  Icons.close_rounded,
                  Colors.grey,
                ),
              ),
              Expanded(
                child: _buildStatItem(
                  'Total Matches',
                  _stats!.totalMatches.toString(),
                  Icons.favorite_border,
                  Colors.green,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTodayStats(ThemeManager themeManager) {
    // Calculate today's stats from recent activity
    final today = DateTime.now();
    final recentActivity = _stats!.recentActivity ?? [];
    
    final swipesToday = recentActivity.where((activity) {
      final activityDate = DateTime.parse(activity['createdAt']);
      return activityDate.year == today.year &&
             activityDate.month == today.month &&
             activityDate.day == today.day;
    }).length;
    
    final likesToday = recentActivity.where((activity) {
      final activityDate = DateTime.parse(activity['createdAt']);
      return activityDate.year == today.year &&
             activityDate.month == today.month &&
             activityDate.day == today.day &&
             activity['swipeType'] == 'like';
    }).length;
    
    final matchesToday = recentActivity.where((activity) {
      final activityDate = DateTime.parse(activity['createdAt']);
      return activityDate.year == today.year &&
             activityDate.month == today.month &&
             activityDate.day == today.day &&
             activity['isMatch'] == true;
    }).length;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFC84F6A).withOpacity(0.1),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Today\'s Activity',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Color(0xFFC84F6A),
            ),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: _buildStatItem(
                  'Swipes Today',
                  swipesToday.toString(),
                  Icons.today_rounded,
                  const Color(0xFFC84F6A),
                ),
              ),
              Expanded(
                child: _buildStatItem(
                  'Likes Today',
                  likesToday.toString(),
                  Icons.favorite_outline,
                  Colors.red,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: _buildStatItem(
                  'Matches Today',
                  matchesToday.toString(),
                  Icons.star_rounded,
                  Colors.yellow,
                ),
              ),
              Expanded(
                child: _buildStatItem(
                  'Remaining',
                  '${100 - swipesToday}', // Assuming 100 daily limit
                  Icons.hourglass_bottom_rounded,
                  Colors.orange,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildRateStats(ThemeManager themeManager) {
    // Calculate rates as percentages
    final likeRate = _stats!.likeRate / 100.0; // API returns as percentage
    final matchRate = _stats!.matchRate / 100.0; // API returns as percentage

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFC84F6A).withOpacity(0.1),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Success Rates',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Color(0xFFC84F6A),
            ),
          ),
          const SizedBox(height: 20),
          _buildProgressBar(
            'Like Rate',
            likeRate,
            '${_stats!.likeRate}%',
            Colors.blue,
          ),
          const SizedBox(height: 20),
          _buildProgressBar(
            'Match Rate',
            matchRate,
            '${_stats!.matchRate}%',
            Colors.green,
          ),
        ],
      ),
    );
  }

  Widget _buildFatigueStatus(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: _stats!.fatigueTriggered 
              ? // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3)
              : themeManager.primaryColor.withOpacity(0.1),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  _stats!.fatigueTriggered ? Icons.warning : Icons.check_circle,
                  color: _stats!.fatigueTriggered ? Colors.orange : Colors.green,
                ),
                const SizedBox(width: 8),
                Text(
                  'Swipe Status',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                    color: themeManager.primaryColor,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              _stats!.fatigueTriggered 
                  ? 'Daily swipe limit reached'
                  : 'You can continue swiping',
              style: TextStyle(
                fontSize: 16,
                color: _stats!.fatigueTriggered 
                    ? Colors.orange 
                    : Colors.green,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Swipes remaining: ${_stats!.swipesRemaining}',
              style: TextStyle(
                fontSize: 14,
                color: themeManager.textColor.withOpacity(0.7),
              ),
            ),
            if (_stats!.resetTime != null) ...[
              const SizedBox(height: 8),
              Text(
                'Resets at: ${_formatResetTime(_stats!.resetTime!)}',
                style: TextStyle(
                  fontSize: 14,
                  color: themeManager.textColor.withOpacity(0.7),
                ),
              ),
            ],
            if (_stats!.fatigueTriggered) ...[
              const SizedBox(height: 16),
              CustomButton(
                text: 'Reset Limits (Admin)',
                onPressed: _resetFatigue,
                type: ButtonType.outline,
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStatItem(
    String label,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0f0f23),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: color.withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Column(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: const TextStyle(
              fontSize: 12,
              color: Colors.white70,
              fontWeight: FontWeight.w500,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildProgressBar(
    String label,
    double value,
    String percentage,
    Color color,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: Colors.white,
              ),
            ),
            Text(
              percentage,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Container(
          height: 8,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(4),
            color: color.withOpacity(0.2),
          ),
          child: FractionallySizedBox(
            alignment: Alignment.centerLeft,
            widthFactor: value.clamp(0.0, 1.0),
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(4),
                color: color,
                boxShadow: [
                  BoxShadow(
                    color: color.withOpacity(0.5),
                    blurRadius: 4,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildErrorState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.error_outline,
            size: 64,
            color: themeManager.textColor.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          CustomButton(
            text: 'Retry',
            onPressed: _loadStats,
            width: 120,
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.analytics,
            size: 64,
            color: themeManager.textColor.withOpacity(0.5),
          ),
          const SizedBox(height: 16),
          Text(
            'No statistics available',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Start swiping to see your stats',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.textColor.withOpacity(0.7),
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  String _formatResetTime(DateTime resetTime) {
    final now = DateTime.now();
    final difference = resetTime.difference(now);

    if (difference.inHours > 0) {
      return '${difference.inHours}h ${difference.inMinutes % 60}m';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes}m';
    } else {
      return 'Soon';
    }
  }
}
