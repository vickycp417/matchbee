import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/theme/warm_rose_tokens.dart';
import '../../models/user_model.dart';

class SwipeableProfileCard extends StatefulWidget {
  final UserModel user;
  final VoidCallback? onTap;
  final Function(bool isLike)? onSwipe;
  final bool isTopCard;

  const SwipeableProfileCard({
    super.key,
    required this.user,
    this.onTap,
    this.onSwipe,
    this.isTopCard = true,
  });

  @override
  State<SwipeableProfileCard> createState() => _SwipeableProfileCardState();
}

class _SwipeableProfileCardState extends State<SwipeableProfileCard>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<double> _rotationAnimation;
  late Animation<Offset> _positionAnimation;

  
  Offset _dragOffset = Offset.zero;
  bool _isDragging = false;
  
  static const double _swipeThreshold = 100.0;
  static const double _rotationFactor = 0.3;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 300),
      vsync: this,
    );
    
    _rotationAnimation = Tween<double>(
      begin: 0.0,
      end: 0.0,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.easeOut,
    ));
    
    _positionAnimation = Tween<Offset>(
      begin: Offset.zero,
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.easeOut,
    ));
    

  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  void _handlePanStart(DragStartDetails details) {
    _isDragging = true;
  }

  void _handlePanUpdate(DragUpdateDetails details) {
    if (!_isDragging) return;
    
    setState(() {
      _dragOffset += details.delta;
    });
    
    // Add haptic feedback when crossing threshold
    final distance = _dragOffset.dx.abs();
    if (distance > _swipeThreshold && distance < _swipeThreshold + 10) {
      HapticFeedback.lightImpact();
    }
  }

  void _handlePanEnd(DragEndDetails details) {
    if (!_isDragging) return;
    
    _isDragging = false;
    final distance = _dragOffset.dx.abs();
    final velocity = details.velocity.pixelsPerSecond.dx.abs();
    
    // Determine if swipe should trigger action
    if (distance > _swipeThreshold || velocity > 1000) {
      final isLike = _dragOffset.dx > 0;
      _performSwipe(isLike);
    } else {
      _resetPosition();
    }
  }

  void _performSwipe(bool isLike) {
    HapticFeedback.mediumImpact();
    
    // Animate card off screen
    final screenWidth = MediaQuery.of(context).size.width;
    final endOffset = Offset(
      isLike ? screenWidth * 1.5 : -screenWidth * 1.5,
      _dragOffset.dy,
    );
    
    _positionAnimation = Tween<Offset>(
      begin: _dragOffset,
      end: endOffset,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.easeOut,
    ));
    
    _rotationAnimation = Tween<double>(
      begin: _dragOffset.dx * _rotationFactor / 100,
      end: isLike ? 0.3 : -0.3,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.easeOut,
    ));
    
    _animationController.forward().then((_) {
      widget.onSwipe?.call(isLike);
    });
  }

  void _resetPosition() {
    _positionAnimation = Tween<Offset>(
      begin: _dragOffset,
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.elasticOut,
    ));
    
    _rotationAnimation = Tween<double>(
      begin: _dragOffset.dx * _rotationFactor / 100,
      end: 0.0,
    ).animate(CurvedAnimation(
      parent: _animationController,
      curve: Curves.elasticOut,
    ));
    
    _animationController.forward().then((_) {
      setState(() {
        _dragOffset = Offset.zero;
      });
      _animationController.reset();
    });
  }

  Color _getSwipeColor() {
    if (_dragOffset.dx > _swipeThreshold) {
      return WarmRoseTokens.like;
    } else if (_dragOffset.dx < -_swipeThreshold) {
      return WarmRoseTokens.pass;
    }
    return Colors.transparent;
  }

  IconData _getSwipeIcon() {
    if (_dragOffset.dx > _swipeThreshold) {
      return Icons.favorite;
    } else if (_dragOffset.dx < -_swipeThreshold) {
      return Icons.close;
    }
    return Icons.help;
  }

  String _getSwipeText() {
    if (_dragOffset.dx > _swipeThreshold) {
      return 'LIKE';
    } else if (_dragOffset.dx < -_swipeThreshold) {
      return 'PASS';
    }
    return '';
  }





  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);
    final screenSize = MediaQuery.of(context).size;
    
    return AnimatedBuilder(
      animation: _animationController,
      builder: (context, child) {
        final currentOffset = _animationController.isAnimating 
            ? _positionAnimation.value 
            : _dragOffset;
        final currentRotation = _animationController.isAnimating 
            ? _rotationAnimation.value 
            : _dragOffset.dx * _rotationFactor / 100;
        final currentScale = widget.isTopCard 
            ? 1.0 
            : 0.95 + (_dragOffset.dx.abs() / screenSize.width) * 0.05;
            
        return Transform.translate(
          offset: currentOffset,
          child: Transform.rotate(
            angle: currentRotation,
            child: Transform.scale(
              scale: currentScale,
              child: GestureDetector(
                onPanStart: _handlePanStart,
                onPanUpdate: _handlePanUpdate,
                onPanEnd: _handlePanEnd,
                onTap: widget.onTap,
                child: Stack(
                  children: [
                    _buildCard(themeManager),
                    if (_dragOffset.dx.abs() > 50) _buildSwipeIndicator(),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildCard(ThemeManager themeManager) {
    return Card(
      elevation: widget.isTopCard ? 12 : 4,
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: Container(
          height: 600,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Colors.transparent,
                Colors.black.withValues(alpha: 0.7),
              ],
              stops: const [0.6, 1.0],
            ),
          ),
          child: Stack(
            children: [
              _buildProfileImage(),
              _buildUserInfo(themeManager),
              _buildProfileScore(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProfileImage() {
    final imageUrl = widget.user.profilePictures.isNotEmpty
        ? widget.user.profilePictures.first
        : null;
    return Positioned.fill(
      child: imageUrl == null || imageUrl.isEmpty
          ? _profileImageFallback()
          : Image.network(
              imageUrl,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) => _profileImageFallback(),
            ),
    );
  }

  Widget _profileImageFallback() {
    return Container(
      color: Colors.grey[300],
      child: const Icon(
        Icons.person,
        size: 100,
        color: Colors.grey,
      ),
    );
  }

  Widget _buildUserInfo(ThemeManager themeManager) {
    return Positioned(
      bottom: 0,
      left: 0,
      right: 0,
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.transparent,
              Colors.black.withValues(alpha: 0.8),
            ],
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            // Name and Age
            Text(
              '${widget.user.name}, ${widget.user.age}',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 32,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            
            // Job/Profession
            if (widget.user.job != null) ...[
              Row(
                children: [
                  const Icon(Icons.work, color: Colors.white70, size: 18),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      widget.user.job!,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ] else if (widget.user.education != null) ...[
              Row(
                children: [
                  const Icon(Icons.school, color: Colors.white70, size: 18),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      widget.user.education!,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }



  Widget _buildProfileScore() {
    return Positioned(
      top: 20,
      right: 20,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.6),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.star, color: Colors.amber, size: 16),
            const SizedBox(width: 4),
            Text(
              '${widget.user.profileScore}',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 14,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSwipeIndicator() {
    final swipeColor = _getSwipeColor();
    final swipeIcon = _getSwipeIcon();
    final swipeText = _getSwipeText();
    final opacity = (_dragOffset.dx.abs() / _swipeThreshold).clamp(0.0, 1.0);
    
    return Positioned.fill(
      child: Container(
        decoration: BoxDecoration(
          color: swipeColor.withValues(alpha: 0.3 * opacity),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: swipeColor.withValues(alpha: opacity),
            width: 3,
          ),
        ),
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                swipeIcon,
                color: swipeColor,
                size: 80 * opacity,
              ),
              const SizedBox(height: 16),
              Text(
                swipeText,
                style: TextStyle(
                  color: swipeColor,
                  fontSize: 24 * opacity,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
