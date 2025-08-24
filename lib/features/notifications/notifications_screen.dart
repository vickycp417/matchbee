import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../shared/models/notification_model.dart';
import '../../core/theme/theme_manager.dart';
import '../../shared/widgets/loading_widget.dart';
import '../../shared/widgets/notification/swipeable_notification_tile.dart';
import '../../shared/widgets/notification/swipe_tutorial_overlay.dart';
import '../matching/likes/who_likes_you_screen.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {

  List<NotificationModel> _notifications = [];
  bool _isLoading = true;
  String? _errorMessage;
  bool _hasMore = true;
  bool _isLoadingMore = false;
  bool _showTutorial = false;

  @override
  void initState() {
    super.initState();
    _loadNotifications();
    _checkShowTutorial();
  }

  Future<void> _checkShowTutorial() async {
    final prefs = await SharedPreferences.getInstance();
    final hasSeenTutorial = prefs.getBool('notifications_swipe_tutorial_seen') ?? false;
    
    if (!hasSeenTutorial) {
      // Wait a bit for the screen to load
      await Future.delayed(const Duration(milliseconds: 1000));
      if (mounted) {
        setState(() {
          _showTutorial = true;
        });
      }
    }
  }

  Future<void> _dismissTutorial() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('notifications_swipe_tutorial_seen', true);
    
    setState(() {
      _showTutorial = false;
    });
  }

  Future<void> _loadNotifications({bool refresh = false}) async {
    if (refresh) {
      setState(() {
        _hasMore = true;
        _notifications.clear();
        _isLoading = true;
        _errorMessage = null;
      });
    }

    try {
      // TODO: Implement actual API call when available
      // For now, create mock notifications
      await Future.delayed(const Duration(seconds: 1));
      
      final mockNotifications = _generateMockNotifications();
      
      setState(() {
        if (refresh) {
          _notifications = mockNotifications;
        } else {
          _notifications.addAll(mockNotifications);
        }
        _isLoading = false;
        _isLoadingMore = false;
        _hasMore = mockNotifications.length == 20; // Assume 20 per page
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load notifications: ${e.toString()}';
        _isLoading = false;
        _isLoadingMore = false;
      });
    }
  }

  List<NotificationModel> _generateMockNotifications() {
    return [
      NotificationModel(
        id: '1',
        type: 'new_match',
        title: 'New Match! 💕',
        body: 'You and Sarah liked each other!',
        data: {'matchId': 'match_1', 'userId': 'user_1'},
        isRead: false,
        createdAt: DateTime.now().subtract(const Duration(minutes: 30)),
      ),
      NotificationModel(
        id: '2',
        type: 'new_message',
        title: 'New Message',
        body: 'Alex sent you a message',
        data: {'chatId': 'chat_1', 'userId': 'user_2'},
        isRead: false,
        createdAt: DateTime.now().subtract(const Duration(hours: 2)),
      ),
      NotificationModel(
        id: '3',
        type: 'profile_liked',
        title: 'Someone Likes You! 👀',
        body: 'You have a new admirer',
        data: {'userId': 'user_3'},
        isRead: true,
        createdAt: DateTime.now().subtract(const Duration(hours: 5)),
      ),
      NotificationModel(
        id: '4',
        type: 'engagement_reminder',
        title: 'Don\'t Miss Out!',
        body: 'You have 3 new potential matches waiting',
        data: {},
        isRead: true,
        createdAt: DateTime.now().subtract(const Duration(days: 1)),
      ),
    ];
  }

  Future<void> _loadMoreNotifications() async {
    if (_isLoadingMore || !_hasMore) return;

    setState(() => _isLoadingMore = true);
    await _loadNotifications();
  }

  Future<void> _markAsRead(NotificationModel notification) async {
    try {
      // TODO: Implement actual API call
      // await _serviceManager.markNotificationAsOpened(notification.id);
      
      setState(() {
        final index = _notifications.indexWhere((n) => n.id == notification.id);
        if (index != -1) {
          _notifications[index] = notification.copyWith(isRead: !notification.isRead);
        }
      });
      
      _showSnackBar(notification.isRead 
          ? '✅ Marked as unread' 
          : '📖 Marked as read');
    } catch (e) {
      _showSnackBar('Failed to update notification');
    }
  }

  Future<void> _deleteNotification(NotificationModel notification) async {
    try {
      // Store the notification and its index for potential undo
      final deletedNotification = notification;
      final deletedIndex = _notifications.indexWhere((n) => n.id == notification.id);
      
      // Remove from UI immediately
      setState(() {
        _notifications.removeWhere((n) => n.id == notification.id);
      });
      
      // Show snackbar with undo option
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Row(
              children: [
                Icon(Icons.delete, color: Colors.white, size: 20),
                SizedBox(width: 8),
                Text('Notification deleted'),
              ],
            ),
            backgroundColor: Colors.red[600],
            action: SnackBarAction(
              label: 'Undo',
              textColor: Colors.white,
              onPressed: () {
                // Restore the notification
                setState(() {
                  if (deletedIndex >= 0 && deletedIndex <= _notifications.length) {
                    _notifications.insert(deletedIndex, deletedNotification);
                  } else {
                    _notifications.add(deletedNotification);
                  }
                });
              },
            ),
            duration: const Duration(seconds: 4),
          ),
        );
      }
      
      // TODO: Implement actual API call after delay
      // Future.delayed(const Duration(seconds: 4), () async {
      //   await _serviceManager.deleteNotification(notification.id);
      // });
      
    } catch (e) {
      _showSnackBar('Failed to delete notification');
    }
  }

  void _handleNotificationTap(NotificationModel notification) {
    _markAsRead(notification);
    
    // Handle navigation based on notification type
    switch (notification.type) {
      case 'new_match':
        // Navigate to matches screen
        _showSnackBar('Navigate to matches - coming soon!');
        break;
      case 'new_message':
        // Navigate to specific chat
        _showSnackBar('Navigate to chat - coming soon!');
        break;
      case 'profile_liked':
        // Navigate to likes screen
        Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
        );
        break;
      default:
        // Default action
        break;
    }
  }

  void _showSnackBar(String message) {
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(message)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Text('Notifications'),
            const SizedBox(width: 8),
            if (_notifications.where((n) => !n.isRead).isNotEmpty)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.red,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '${_notifications.where((n) => !n.isRead).length}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
          ],
        ),
        backgroundColor: themeManager.primaryColor,
        actions: [
          IconButton(
            icon: const Icon(Icons.help_outline),
            onPressed: () {
              setState(() {
                _showTutorial = true;
              });
            },
            tooltip: 'Show swipe tutorial',
          ),
          IconButton(
            icon: const Icon(Icons.settings),
            onPressed: () => _showNotificationSettings(),
          ),
        ],
      ),
      body: Stack(
        children: [
          _buildBody(themeManager),
          if (_showTutorial)
            SwipeTutorialOverlay(
              onDismiss: _dismissTutorial,
            ),
        ],
      ),
      floatingActionButton: _notifications.isNotEmpty
          ? FloatingActionButton.extended(
              onPressed: _showQuickActions,
              backgroundColor: themeManager.primaryColor,
              icon: const Icon(Icons.flash_on, color: Colors.white),
              label: const Text(
                'Quick Actions',
                style: TextStyle(color: Colors.white),
              ),
            )
          : null,
    );
  }

  Widget _buildBody(ThemeManager themeManager) {
    if (_isLoading) {
      return const LoadingWidget(message: 'Loading notifications...');
    }

    if (_errorMessage != null) {
      return _buildErrorState(themeManager);
    }

    if (_notifications.isEmpty) {
      return _buildEmptyState(themeManager);
    }

    return RefreshIndicator(
      onRefresh: () => _loadNotifications(refresh: true),
      child: NotificationListener<ScrollNotification>(
        onNotification: (ScrollNotification scrollInfo) {
          if (scrollInfo.metrics.pixels == scrollInfo.metrics.maxScrollExtent) {
            _loadMoreNotifications();
          }
          return false;
        },
        child: ListView.builder(
          itemCount: _notifications.length + (_hasMore ? 1 : 0),
          itemBuilder: (context, index) {
            if (index == _notifications.length) {
              return _isLoadingMore
                  ? const Padding(
                      padding: EdgeInsets.all(16),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  : const SizedBox.shrink();
            }

            final notification = _notifications[index];
            return SwipeableNotificationTile(
              notification: notification,
              themeManager: themeManager,
              onTap: () => _handleNotificationTap(notification),
              onLongPress: () => _showNotificationOptions(notification),
              onMarkAsRead: () => _markAsRead(notification),
              onDelete: () => _deleteNotification(notification),
            );
          },
        ),
      ),
    );
  }



  Widget _buildEmptyState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.notifications_none,
            size: 80,
            color: themeManager.textColor.withValues(alpha: 0.3),
          ),
          const SizedBox(height: 16),
          Text(
            'No notifications yet',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'We\'ll notify you about matches, messages, and more!',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.5),
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildErrorState(ThemeManager themeManager) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.error_outline,
            size: 80,
            color: Colors.red.withValues(alpha: 0.7),
          ),
          const SizedBox(height: 16),
          Text(
            'Failed to load notifications',
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _errorMessage!,
            style: TextStyle(
              fontSize: 14,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 24),
          ElevatedButton(
            onPressed: () => _loadNotifications(refresh: true),
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
            ),
            child: const Text(
              'Try Again',
              style: TextStyle(color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }



  void _showNotificationOptions(NotificationModel notification) {
    showModalBottomSheet(
      context: context,
      builder: (context) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!notification.isRead)
            ListTile(
              leading: const Icon(Icons.mark_email_read),
              title: const Text('Mark as Read'),
              onTap: () {
                Navigator.pop(context);
                _markAsRead(notification);
              },
            ),
          ListTile(
            leading: const Icon(Icons.delete, color: Colors.red),
            title: const Text('Delete', style: TextStyle(color: Colors.red)),
            onTap: () {
              Navigator.pop(context);
              _showDeleteConfirmation(notification);
            },
          ),
        ],
      ),
    );
  }

  void _showDeleteConfirmation(NotificationModel notification) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete Notification'),
        content: const Text('Are you sure you want to delete this notification?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              _deleteNotification(notification);
            },
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
  }

  void _showQuickActions() {
    final unreadCount = _notifications.where((n) => !n.isRead).length;
    
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 40,
            height: 4,
            margin: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const Padding(
            padding: EdgeInsets.all(16),
            child: Text(
              'Quick Actions',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
          ),
          if (unreadCount > 0) ...[
            ListTile(
              leading: const Icon(Icons.mark_email_read, color: Colors.green),
              title: Text('Mark All as Read ($unreadCount)'),
              onTap: () {
                Navigator.pop(context);
                _markAllAsRead();
              },
            ),
          ],
          ListTile(
            leading: const Icon(Icons.delete_sweep, color: Colors.red),
            title: const Text('Clear All Read'),
            onTap: () {
              Navigator.pop(context);
              _clearAllRead();
            },
          ),
          ListTile(
            leading: const Icon(Icons.refresh, color: Colors.blue),
            title: const Text('Refresh'),
            onTap: () {
              Navigator.pop(context);
              _loadNotifications(refresh: true);
            },
          ),
          const SizedBox(height: 16),
        ],
      ),
    );
  }

  void _markAllAsRead() {
    setState(() {
      _notifications = _notifications.map((n) => n.copyWith(isRead: true)).toList();
    });
    _showSnackBar('All notifications marked as read');
  }

  void _clearAllRead() {
    final readCount = _notifications.where((n) => n.isRead).length;
    if (readCount == 0) {
      _showSnackBar('No read notifications to clear');
      return;
    }
    
    setState(() {
      _notifications.removeWhere((n) => n.isRead);
    });
    _showSnackBar('$readCount read notifications cleared');
  }

  void _showNotificationSettings() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 40,
            height: 4,
            margin: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(
              color: Colors.grey[300],
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const Padding(
            padding: EdgeInsets.all(16),
            child: Text(
              'Notification Settings',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
          ),
          ListTile(
            leading: const Icon(Icons.notifications),
            title: const Text('Push Notifications'),
            trailing: Switch(
              value: true, // TODO: Get from settings
              onChanged: (value) {
                // TODO: Update notification settings
                _showSnackBar('Settings update coming soon!');
              },
            ),
          ),
          ListTile(
            leading: const Icon(Icons.favorite),
            title: const Text('Match Notifications'),
            trailing: Switch(
              value: true, // TODO: Get from settings
              onChanged: (value) {
                // TODO: Update notification settings
                _showSnackBar('Settings update coming soon!');
              },
            ),
          ),
          ListTile(
            leading: const Icon(Icons.message),
            title: const Text('Message Notifications'),
            trailing: Switch(
              value: true, // TODO: Get from settings
              onChanged: (value) {
                // TODO: Update notification settings
                _showSnackBar('Settings update coming soon!');
              },
            ),
          ),
          const SizedBox(height: 16),
        ],
      ),
    );
  }
}
