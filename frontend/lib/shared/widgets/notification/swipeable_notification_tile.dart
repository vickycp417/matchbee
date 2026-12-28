import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';


class SwipeableNotificationTile extends StatefulWidget {
  final NotificationModel notification;
  final ThemeManager themeManager;
  final VoidCallback onTap;
  final VoidCallback onLongPress;
  final VoidCallback onMarkAsRead;
  final VoidCallback onDelete;

  const SwipeableNotificationTile({
    super.key,
    required this.notification,
    required this.themeManager,
    required this.onTap,
    required this.onLongPress,
    required this.onMarkAsRead,
    required this.onDelete,
  });

  @override
  State<SwipeableNotificationTile> createState() => _SwipeableNotificationTileState();
}

class _SwipeableNotificationTileState extends State<SwipeableNotificationTile>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<double> _scaleAnimation;
  
  double _dragExtent = 0;
  bool _dragUnderway = false;
  
  static const double _kSwipeThreshold = 0.4;
  static const double _kMaxSwipeDistance = 100.0;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 200),
      vsync: this,
    );
    _scaleAnimation = Tween<double>(
      begin: 1.0,
      end: 0.0,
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

  void _handleDragStart(DragStartDetails details) {
    _dragUnderway = true;
  }

  void _handleDragUpdate(DragUpdateDetails details) {
    if (!_dragUnderway) return;

    final delta = details.primaryDelta! / context.size!.width;
    final newExtent = _dragExtent + delta;
    
    // Add haptic feedback when crossing threshold
    if (_dragExtent.abs() < _kSwipeThreshold && newExtent.abs() >= _kSwipeThreshold) {
      HapticFeedback.lightImpact();
    }
    
    _dragExtent = newExtent;
    
    // Clamp the drag extent with some resistance at the edges
    if (_dragExtent.abs() > 0.8) {
      _dragExtent = _dragExtent.sign * (0.8 + (_dragExtent.abs() - 0.8) * 0.2);
    }
    _dragExtent = _dragExtent.clamp(-1.0, 1.0);
    
    setState(() {});
  }

  void _handleDragEnd(DragEndDetails details) {
    if (!_dragUnderway) return;
    
    _dragUnderway = false;
    
    final velocity = details.primaryVelocity! / context.size!.width;
    
    // Determine action based on swipe direction and distance
    if (_dragExtent.abs() > _kSwipeThreshold || velocity.abs() > 0.5) {
      if (_dragExtent > 0) {
        // Swiped right - mark as read/unread
        _performSwipeAction(SwipeAction.markAsRead);
      } else {
        // Swiped left - delete
        _performSwipeAction(SwipeAction.delete);
      }
    } else {
      // Reset position
      _resetPosition();
    }
  }

  void _performSwipeAction(SwipeAction action) {
    // Add haptic feedback for action
    HapticFeedback.mediumImpact();
    
    if (action == SwipeAction.delete) {
      // For delete, animate out completely
      _animationController.forward().then((_) {
        widget.onDelete();
      });
    } else {
      // For mark as read, just reset position and call action
      widget.onMarkAsRead();
      _resetPosition();
    }
  }

  void _resetPosition() {
    setState(() {
      _dragExtent = 0;
    });
    _animationController.reset();
  }

  Color _getSwipeColor() {
    if (_dragExtent > 0) {
      // Right swipe - mark as read (blue/green)
      return widget.notification.isRead ? Color(0xFFD8B46D) : Color(0xFF245E4E);
    } else {
      // Left swipe - delete (red)
      return Colors.red;
    }
  }

  IconData _getSwipeIcon() {
    if (_dragExtent > 0) {
      // Right swipe - mark as read/unread
      return widget.notification.isRead ? Icons.mark_email_unread : Icons.mark_email_read;
    } else {
      // Left swipe - delete
      return Icons.delete;
    }
  }

  String _getSwipeText() {
    if (_dragExtent > 0) {
      return widget.notification.isRead ? 'Mark Unread' : 'Mark Read';
    } else {
      return 'Delete';
    }
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _animationController,
      builder: (context, child) {
        return Transform.scale(
          scale: _scaleAnimation.value == 0 ? 1.0 : _scaleAnimation.value,
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Stack(
              children: [
                // Background action indicator
                if (_dragExtent != 0) _buildSwipeBackground(),
                
                // Main notification tile
                Transform.translate(
                  offset: Offset(_dragExtent * _kMaxSwipeDistance, 0),
                  child: GestureDetector(
                    onHorizontalDragStart: _handleDragStart,
                    onHorizontalDragUpdate: _handleDragUpdate,
                    onHorizontalDragEnd: _handleDragEnd,
                    child: _buildNotificationCard(),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildSwipeBackground() {
    final swipeColor = _getSwipeColor();
    final swipeIcon = _getSwipeIcon();
    final swipeText = _getSwipeText();
    final isRightSwipe = _dragExtent > 0;
    final intensity = (_dragExtent.abs() / _kSwipeThreshold).clamp(0.0, 1.0);
    final isActive = _dragExtent.abs() >= _kSwipeThreshold;
    
    return Positioned.fill(
      child: Container(
        decoration: BoxDecoration(
          color: swipeColor.withValues(alpha: 0.1 + (intensity * 0.1)),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: swipeColor.withValues(alpha: 0.3 + (intensity * 0.4)),
            width: isActive ? 3 : 2,
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(
            mainAxisAlignment: isRightSwipe 
                ? MainAxisAlignment.start 
                : MainAxisAlignment.end,
            children: [
              AnimatedScale(
                scale: 0.8 + (intensity * 0.4),
                duration: const Duration(milliseconds: 100),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      swipeIcon,
                      color: swipeColor,
                      size: 28 + (intensity * 8),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      swipeText,
                      style: TextStyle(
                        color: swipeColor,
                        fontSize: 12 + (intensity * 2),
                        fontWeight: isActive ? FontWeight.w900 : FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNotificationCard() {
    return Card(
      elevation: widget.notification.isRead ? 1 : 3,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        leading: CircleAvatar(
          backgroundColor: widget.notification.isRead 
              ? Colors.grey[400] 
              : widget.themeManager.primaryColor,
          child: Icon(
            _getNotificationIcon(widget.notification.type),
            color: Colors.white,
            size: 20,
          ),
        ),
        title: Text(
          widget.notification.title,
          style: TextStyle(
            fontWeight: widget.notification.isRead ? FontWeight.normal : FontWeight.bold,
            color: widget.themeManager.textColor,
          ),
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: 4),
            Text(
              widget.notification.body,
              style: TextStyle(
                color: widget.themeManager.textColor.withValues(alpha: 0.7),
                fontWeight: widget.notification.isRead ? FontWeight.normal : FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Text(
                  _formatNotificationTime(widget.notification.createdAt),
                  style: TextStyle(
                    fontSize: 12,
                    color: widget.themeManager.textColor.withValues(alpha: 0.5),
                  ),
                ),
                const Spacer(),
                if (!widget.notification.isRead)
                  Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: widget.themeManager.primaryColor,
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
          ],
        ),
        onTap: widget.onTap,
        onLongPress: widget.onLongPress,
      ),
    );
  }

  IconData _getNotificationIcon(String type) {
    switch (type) {
      case 'new_match':
        return Icons.favorite;
      case 'new_message':
        return Icons.message;
      case 'profile_liked':
        return Icons.thumb_up;
      case 'engagement_reminder':
        return Icons.notifications_active;
      default:
        return Icons.notifications;
    }
  }

  String _formatNotificationTime(DateTime timestamp) {
    final now = DateTime.now();
    final difference = now.difference(timestamp);

    if (difference.inDays > 0) {
      if (difference.inDays == 1) {
        return 'Yesterday';
      } else if (difference.inDays < 7) {
        return '${difference.inDays} days ago';
      } else {
        return '${timestamp.day}/${timestamp.month}/${timestamp.year}';
      }
    } else if (difference.inHours > 0) {
      return '${difference.inHours} hour${difference.inHours == 1 ? '' : 's'} ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes} minute${difference.inMinutes == 1 ? '' : 's'} ago';
    } else {
      return 'Just now';
    }
  }
}

enum SwipeAction {
  markAsRead,
  delete,
}
