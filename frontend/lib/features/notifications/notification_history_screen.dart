import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:flutter/material.dart';
import '../../shared/models/notification/notification_item.dart';
import '../../core/services/notification/notification_history_service.dart';
import '../../shared/widgets/notification/notification_tile.dart';

class NotificationHistoryScreen extends StatefulWidget {
  const NotificationHistoryScreen({super.key});

  @override
  _NotificationHistoryScreenState createState() => _NotificationHistoryScreenState();
}

class _NotificationHistoryScreenState extends State<NotificationHistoryScreen> {
  List<NotificationItem> _notifications = [];
  bool _isLoading = true;
  bool _isLoadingMore = false;
  int _currentPage = 1;
  final int _pageSize = 20;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _loadNotifications();
    _scrollController.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollController.position.pixels == _scrollController.position.maxScrollExtent) {
      _loadMoreNotifications();
    }
  }

  Future<void> _loadNotifications() async {
    setState(() {
      _isLoading = true;
    });

    final notifications = await NotificationHistoryService.getHistory(
      page: 1,
      limit: _pageSize,
    );

    setState(() {
      _notifications = notifications;
      _currentPage = 1;
      _isLoading = false;
    });
  }

  Future<void> _loadMoreNotifications() async {
    if (_isLoadingMore) return;

    setState(() {
      _isLoadingMore = true;
    });

    final notifications = await NotificationHistoryService.getHistory(
      page: _currentPage + 1,
      limit: _pageSize,
    );

    setState(() {
      _notifications.addAll(notifications);
      _currentPage++;
      _isLoadingMore = false;
    });
  }

  Future<void> _markAsRead(NotificationItem notification) async {
    if (notification.isUnread) {
      final success = await NotificationHistoryService.markAsOpened(notification.id);
      if (success) {
        setState(() {
          final index = _notifications.indexWhere((n) => n.id == notification.id);
          if (index != -1) {
            _notifications[index] = NotificationItem(
              id: notification.id,
              type: notification.type,
              title: notification.title,
              body: notification.body,
              data: notification.data,
              status: 'opened',
              createdAt: notification.createdAt,
              openedAt: DateTime.now(),
            );
          }
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Notifications'),
        backgroundColor: Color(0xFF245E4E),
        actions: [
          IconButton(
            icon: Icon(Icons.refresh),
            onPressed: _loadNotifications,
          ),
        ],
      ),
      body: _isLoading
          ? Center(child: LoadingWidget())
          : _notifications.isEmpty
              ? _buildEmptyState()
              : _buildNotificationsList(),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.notifications_none,
            size: 64,
            color: Colors.grey,
          ),
          SizedBox(height: 16),
          Text(
            'No notifications yet',
            style: TextStyle(
              fontSize: 18,
              color: Colors.grey,
            ),
          ),
          SizedBox(height: 8),
          Text(
            'When you get matches, messages, and likes,\nthey\'ll appear here',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Colors.grey[600],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNotificationsList() {
    return RefreshIndicator(
      onRefresh: _loadNotifications,
      child: ListView.builder(
        controller: _scrollController,
        itemCount: _notifications.length + (_isLoadingMore ? 1 : 0),
        itemBuilder: (context, index) {
          if (index == _notifications.length) {
            return Center(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: CircularProgressIndicator(),
              ),
            );
          }

          final notification = _notifications[index];
          return NotificationTile(
            notification: notification,
            onTap: () => _markAsRead(notification),
            onDismiss: () {
              setState(() {
                _notifications.removeAt(index);
              });
            },
          );
        },
      ),
    );
  }
}
