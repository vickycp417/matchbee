import 'package:flutter/material.dart';

class PointsDisplay extends StatelessWidget {
  final int points;
  final bool showAnimation;
  final VoidCallback? onTap;
  final double? fontSize;
  final Color? textColor;
  final bool compact;

  const PointsDisplay({
    super.key,
    required this.points,
    this.showAnimation = false,
    this.onTap,
    this.fontSize,
    this.textColor,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: EdgeInsets.symmetric(
          horizontal: compact ? 8 : 12,
          vertical: compact ? 4 : 8,
        ),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFFC84F6A).withOpacity(0.2),
              const Color(0xFFC84F6A).withOpacity(0.1),
            ],
          ),
          borderRadius: BorderRadius.circular(compact ? 16 : 20),
          border: Border.all(
            color: const Color(0xFFC84F6A).withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFFC84F6A).withOpacity(0.1),
              blurRadius: 8,
              spreadRadius: 0,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: EdgeInsets.all(compact ? 4 : 6),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFFC84F6A),
                    const Color(0xFFC84F6A).withOpacity(0.8),
                  ],
                ),
                borderRadius: BorderRadius.circular(compact ? 8 : 10),
              ),
              child: Icon(
                Icons.stars,
                color: const Color(0xFF111418),
                size: compact ? 14 : 16,
              ),
            ),
            SizedBox(width: compact ? 6 : 8),
            Text(
              _formatPoints(points),
              style: TextStyle(
                color: textColor ?? const Color(0xFFC84F6A),
                fontSize: fontSize ?? (compact ? 14 : 16),
                fontWeight: FontWeight.w600,
                shadows: const [
                  Shadow(
                    color: Color(0xFFC84F6A),
                    blurRadius: 4,
                  ),
                ],
              ),
            ),
            if (!compact) ...[
              const SizedBox(width: 4),
              Text(
                'pts',
                style: TextStyle(
                  color: (textColor ?? const Color(0xFFC84F6A)).withOpacity(0.7),
                  fontSize: (fontSize ?? 16) * 0.8,
                  fontWeight: FontWeight.w400,
                ),
              ),
            ],
          ],
        ),
      ),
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

class AnimatedPointsDisplay extends StatefulWidget {
  final int points;
  final int? previousPoints;
  final Duration animationDuration;
  final VoidCallback? onTap;

  const AnimatedPointsDisplay({
    super.key,
    required this.points,
    this.previousPoints,
    this.animationDuration = const Duration(milliseconds: 800),
    this.onTap,
  });

  @override
  State<AnimatedPointsDisplay> createState() => _AnimatedPointsDisplayState();
}

class _AnimatedPointsDisplayState extends State<AnimatedPointsDisplay>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<int> _pointsAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      duration: widget.animationDuration,
      vsync: this,
    );

    _setupAnimation();
    _controller.forward();
  }

  void _setupAnimation() {
    final startValue = widget.previousPoints ?? widget.points;
    _pointsAnimation = IntTween(
      begin: startValue,
      end: widget.points,
    ).animate(CurvedAnimation(
      parent: _controller,
      curve: Curves.easeOutCubic,
    ));
  }

  @override
  void didUpdateWidget(AnimatedPointsDisplay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.points != widget.points) {
      _setupAnimation();
      _controller.reset();
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _pointsAnimation,
      builder: (context, child) {
        return PointsDisplay(
          points: _pointsAnimation.value,
          onTap: widget.onTap,
          showAnimation: true,
        );
      },
    );
  }
}