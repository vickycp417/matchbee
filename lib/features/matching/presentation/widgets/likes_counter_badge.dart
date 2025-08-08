import 'package:matchgpt/features/matching/data/services/likes_api_service.dart';
import 'package:flutter/material.dart';

class LikesCounterBadge extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;

  const LikesCounterBadge({
    super.key,
    required this.child,
    this.onTap,
  });

  @override
  State<LikesCounterBadge> createState() => _LikesCounterBadgeState();
}

class _LikesCounterBadgeState extends State<LikesCounterBadge> {
  int _unviewedCount = 0;
  final LikesApiService _likesService = LikesApiService();

  @override
  void initState() {
    super.initState();
    _loadLikesCount();
  }

  Future<void> _loadLikesCount() async {
    try {
      final response = await _likesService.getLikesCount();
      if (mounted) {
        setState(() {
          _unviewedCount = response['unviewedCount'] ?? 0;
        });
      }
    } catch (e) {
      // Silently fail
    }
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: widget.onTap,
      child: Stack(
        children: [
          widget.child,
          if (_unviewedCount > 0)
            Positioned(
              right: 0,
              top: 0,
              child: Container(
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  color: Colors.red,
                  borderRadius: BorderRadius.circular(10),
                ),
                constraints: const BoxConstraints(
                  minWidth: 16,
                  minHeight: 16,
                ),
                child: Text(
                  _unviewedCount > 99 ? '99+' : _unviewedCount.toString(),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
