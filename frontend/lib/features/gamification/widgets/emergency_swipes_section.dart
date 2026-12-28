import 'package:flutter/material.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';
import '../../../core/services/gamification/emergency_swipes_service.dart';

class EmergencySwipesSection extends StatefulWidget {
  final SwipeStatus swipeStatus;
  final VoidCallback? onRefresh;

  const EmergencySwipesSection({
    super.key,
    required this.swipeStatus,
    this.onRefresh,
  });

  @override
  State<EmergencySwipesSection> createState() => _EmergencySwipesSectionState();
}

class _EmergencySwipesSectionState extends State<EmergencySwipesSection> {
  final EmergencySwipesService _emergencySwipesService = EmergencySwipesService();
  
  EmergencySwipeOptions? _options;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _loadEmergencyOptions();
  }

  Future<void> _loadEmergencyOptions() async {
    try {
      setState(() => _isLoading = true);
      final options = await _emergencySwipesService.getEmergencySwipeOptions();
      if (mounted) {
        setState(() {
          _options = options;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _watchAd() async {
    try {
      final success = await _emergencySwipesService.watchAdForSwipes();
      if (success && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Swipes earned from watching ad!'),
            backgroundColor: Colors.green,
          ),
        );
        widget.onRefresh?.call();
        _loadEmergencyOptions();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to watch ad: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.swipeStatus.canEarnEmergency) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Earn Emergency Swipes',
          style: TextStyle(
            color: Color(0xFFC84F6A),
            fontSize: 20,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        
        if (_isLoading) ...[
          Container(
            padding: const EdgeInsets.all(24),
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
            ),
            child: const Center(
              child: CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
              ),
            ),
          ),
        ] else if (_options != null) ...[
          _buildEmergencyOptions(),
        ] else ...[
          Container(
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
                color: const Color(0xFF9CABBA).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Text(
              'Emergency swipe options not available',
              style: TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildEmergencyOptions() {
    return Column(
      children: [
        // Watch Ad Option
        if (_options!.watchAd.available) ...[
          _buildWatchAdCard(),
          const SizedBox(height: 12),
        ],
        
        // Mini Challenge Option
        if (_options!.miniChallenge.available) ...[
          _buildMiniChallengeCard(),
          const SizedBox(height: 12),
        ],
        
        // Points Purchase Option
        if (_options!.pointsPurchase.available) ...[
          _buildPointsPurchaseCard(),
        ],
      ],
    );
  }

  Widget _buildWatchAdCard() {
    final watchAd = _options!.watchAd;
    final canWatch = watchAd.canWatchAd;
    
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
          color: canWatch 
              ? Colors.green.withOpacity(0.3)
              : const Color(0xFF9CABBA).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: canWatch 
                  ? Colors.green.withOpacity(0.2)
                  : const Color(0xFF9CABBA).withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              Icons.play_circle_filled,
              color: canWatch ? Colors.green : const Color(0xFF9CABBA),
              size: 24,
            ),
          ),
          
          const SizedBox(width: 16),
          
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Watch Ad',
                  style: TextStyle(
                    color: canWatch ? Colors.green : const Color(0xFF9CABBA),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Earn ${watchAd.swipesReward} swipes',
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
                if (!canWatch) ...[
                  const SizedBox(height: 4),
                  Text(
                    '${watchAd.adsWatchedToday}/${watchAd.maxDailyAds} watched today',
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 11,
                    ),
                  ),
                ],
              ],
            ),
          ),
          
          if (canWatch) ...[
            GestureDetector(
              onTap: _watchAd,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.green,
                      Colors.green.withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'Watch',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMiniChallengeCard() {
    final miniChallenge = _options!.miniChallenge;
    final canComplete = miniChallenge.canCompleteChallenge;
    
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
          color: canComplete 
              ? Colors.blue.withOpacity(0.3)
              : const Color(0xFF9CABBA).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: canComplete 
                  ? Colors.blue.withOpacity(0.2)
                  : const Color(0xFF9CABBA).withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              Icons.quiz,
              color: canComplete ? Colors.blue : const Color(0xFF9CABBA),
              size: 24,
            ),
          ),
          
          const SizedBox(width: 16),
          
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Mini Challenge',
                  style: TextStyle(
                    color: canComplete ? Colors.blue : const Color(0xFF9CABBA),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Answer quick questions',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
                if (!canComplete) ...[
                  const SizedBox(height: 4),
                  Text(
                    '${miniChallenge.challengesCompletedToday}/${miniChallenge.maxDailyChallenges} completed today',
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 11,
                    ),
                  ),
                ],
              ],
            ),
          ),
          
          if (canComplete) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Colors.blue,
                    Colors.blue.withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Text(
                'Start',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildPointsPurchaseCard() {
    final pointsPurchase = _options!.pointsPurchase;
    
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
          color: const Color(0xFFC84F6A).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFC84F6A).withOpacity(0.2),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(
              Icons.shopping_cart,
              color: Color(0xFFC84F6A),
              size: 24,
            ),
          ),
          
          const SizedBox(width: 16),
          
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Use Points',
                  style: TextStyle(
                    color: Color(0xFFC84F6A),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'You have ${pointsPurchase.currentPoints} points',
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  const Color(0xFFC84F6A),
                  const Color(0xFFC84F6A).withOpacity(0.8),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Text(
              'Shop',
              style: TextStyle(
                color: Color(0xFF111418),
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}