import 'package:flutter/material.dart';
import '../../core/services/gamification/gamification_service.dart';
import '../../shared/models/gamification/gamification_models_barrel.dart';
import '../../shared/widgets/loading_widget.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';
import 'widgets/dashboard_header.dart';
import 'widgets/points_card.dart';
import 'widgets/swipe_status_card.dart';
import 'widgets/streak_cards.dart';
import 'widgets/achievements_section.dart';
import 'widgets/weekly_progress_chart.dart';
import 'widgets/emergency_swipes_section.dart';

class GamificationDashboardScreen extends StatefulWidget {
  const GamificationDashboardScreen({super.key});

  @override
  State<GamificationDashboardScreen> createState() => _GamificationDashboardScreenState();
}

class _GamificationDashboardScreenState extends State<GamificationDashboardScreen> {
  final GamificationService _gamificationService = GamificationService();
  
  GamificationDashboard? _dashboard;
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    try {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });

      final dashboard = await _gamificationService.getDashboard();
      
      if (mounted) {
        setState(() {
          _dashboard = dashboard;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _claimLoginReward() async {
    try {
      final success = await _gamificationService.claimLoginReward();
      if (success && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Container(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          Colors.green.withOpacity(0.3),
                          Colors.green.withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(Icons.star, color: Colors.green, size: 20),
                  ),
                  const SizedBox(width: 12),
                  const Text(
                    'Login reward claimed!',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
            backgroundColor: const Color(0xFF1a1a2e),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: Colors.green.withOpacity(0.3),
                width: 1,
              ),
            ),
            margin: const EdgeInsets.all(16),
          ),
        );
        _loadDashboard(); // Refresh dashboard
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to claim reward: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        title: const Text(
          'Gamification',
          style: TextStyle(
            color: Color(0xFF00ffff),
            fontSize: 24,
            fontWeight: FontWeight.w600,
            shadows: [
              Shadow(
                color: Color(0xFF00ffff),
                blurRadius: 10,
              ),
            ],
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: Container(
          margin: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF00ffff).withOpacity(0.2),
                const Color(0xFF00ffff).withOpacity(0.1),
              ],
            ),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          child: IconButton(
            icon: const Icon(Icons.arrow_back, color: Color(0xFF00ffff), size: 24),
            onPressed: () => Navigator.pop(context),
          ),
        ),
        actions: [
          Container(
            margin: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF00ffff).withOpacity(0.2),
                  const Color(0xFF00ffff).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: IconButton(
              icon: const Icon(Icons.refresh, color: Color(0xFF00ffff), size: 24),
              onPressed: _loadDashboard,
            ),
          ),
        ],
        flexibleSpace: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF1a1a2e).withOpacity(0.95),
                const Color(0xFF111418).withOpacity(0.95),
              ],
            ),
          ),
        ),
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF111418),
              Color(0xFF1a1a2e),
              Color(0xFF111418),
            ],
            stops: [0.0, 0.5, 1.0],
          ),
        ),
        child: _buildBody(),
      ),
      bottomNavigationBar: const UnifiedBottomNavigation(currentIndex: -1), // No specific index for gamification
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: LoadingWidget());
    }

    if (_errorMessage != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              margin: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    const Color(0xFF1a1a2e).withOpacity(0.8),
                    const Color(0xFF111418).withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: Colors.red.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: Column(
                children: [
                  const Icon(
                    Icons.error_outline,
                    color: Colors.red,
                    size: 48,
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Failed to load gamification data',
                    style: TextStyle(
                      color: Color(0xFF00ffff),
                      fontSize: 18,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    _errorMessage!,
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 14,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: _loadDashboard,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF00ffff),
                      foregroundColor: const Color(0xFF111418),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    if (_dashboard == null) {
      return const Center(
        child: Text(
          'No gamification data available',
          style: TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 16,
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      backgroundColor: const Color(0xFF1a1a2e),
      color: const Color(0xFF00ffff),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Dashboard Header
            DashboardHeader(
              level: _dashboard!.level,
              todaysSummary: _dashboard!.todaysSummary,
            ),
            
            const SizedBox(height: 20),
            
            // Points and Swipes Row
            Row(
              children: [
                Expanded(
                  child: PointsCard(
                    pointsInfo: _dashboard!.points,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: SwipeStatusCard(
                    swipeStatus: _dashboard!.swipes,
                  ),
                ),
              ],
            ),
            
            const SizedBox(height: 20),
            
            // Streaks Section
            StreakCards(
              streakData: _dashboard!.streaks,
              onClaimLoginReward: _claimLoginReward,
            ),
            
            const SizedBox(height: 20),
            
            // Emergency Swipes Section
            EmergencySwipesSection(
              swipeStatus: _dashboard!.swipes,
              onRefresh: _loadDashboard,
            ),
            
            const SizedBox(height: 20),
            
            // Weekly Progress Chart
            WeeklyProgressChart(
              weeklyProgress: _dashboard!.weeklyProgress,
            ),
            
            const SizedBox(height: 20),
            
            // Achievements Section
            AchievementsSection(
              achievements: _dashboard!.achievements,
            ),
            
            const SizedBox(height: 100), // Bottom padding for navigation
          ],
        ),
      ),
    );
  }
}