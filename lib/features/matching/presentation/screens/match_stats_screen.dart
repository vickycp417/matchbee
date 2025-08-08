import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/matching/data/services/matching_api_service.dart';
import 'package:matchgpt/shared/models/match_stats_model.dart';
import 'package:matchgpt/shared/widgets/widgets.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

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
        setState(() {
          _stats = MatchStatsModel.fromJson(response);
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
      backgroundColor: themeManager.backgroundColor,
      appBar: AppBar(
        title: const Text('Match Statistics'),
        backgroundColor: themeManager.primaryColor,
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadStats,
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
    return Card(
      color: themeManager.cardColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: themeManager.primaryColor.withOpacity(0.1),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Overall Statistics',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.primaryColor,
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Total Swipes',
                    _stats!.totalSwipes.toString(),
                    Icons.swipe,
                    themeManager,
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Total Likes',
                    _stats!.totalLikes.toString(),
                    Icons.favorite,
                    themeManager,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Total Passes',
                    _stats!.totalPasses.toString(),
                    Icons.close,
                    themeManager,
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Total Matches',
                    _stats!.totalMatches.toString(),
                    Icons.favorite_border,
                    themeManager,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTodayStats(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: themeManager.primaryColor.withOpacity(0.1),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Today\'s Activity',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.primaryColor,
              ),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Swipes Today',
                    _stats!.swipesToday.toString(),
                    Icons.today,
                    themeManager,
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Likes Today',
                    _stats!.likesToday.toString(),
                    Icons.favorite_outline,
                    themeManager,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Matches Today',
                    _stats!.matchesToday.toString(),
                    Icons.star,
                    themeManager,
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Remaining',
                    _stats!.swipesRemaining.toString(),
                    Icons.hourglass_empty,
                    themeManager,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRateStats(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: themeManager.primaryColor.withOpacity(0.1),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Success Rates',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.primaryColor,
              ),
            ),
            const SizedBox(height: 16),
            _buildProgressBar(
              'Like Rate',
              _stats!.likeRate,
              '${(_stats!.likeRate * 100).toStringAsFixed(1)}%',
              Colors.blue,
              themeManager,
            ),
            const SizedBox(height: 16),
            _buildProgressBar(
              'Match Rate',
              _stats!.matchRate,
              '${(_stats!.matchRate * 100).toStringAsFixed(1)}%',
              Colors.green,
              themeManager,
            ),
          ],
        ),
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
              ? Colors.orange.withOpacity(0.3)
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
    ThemeManager themeManager,
  ) {
    return Column(
      children: [
        Icon(icon, color: themeManager.primaryColor, size: 24),
        const SizedBox(height: 8),
        Text(
          value,
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: themeManager.textColor,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            color: themeManager.textColor.withOpacity(0.7),
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildProgressBar(
    String label,
    double value,
    String percentage,
    Color color,
    ThemeManager themeManager,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              label,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w600,
                color: themeManager.textColor,
              ),
            ),
            Text(
              percentage,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        LinearProgressIndicator(
          value: value,
          backgroundColor: color.withOpacity(0.2),
          valueColor: AlwaysStoppedAnimation<Color>(color),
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
