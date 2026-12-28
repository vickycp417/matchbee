import 'package:flutter/material.dart';
import '../../core/services/notification/notification_service.dart';
import 'notification_history_screen.dart';
import 'notification_settings_screen.dart';
import 'notification_stats_screen.dart';

class NotificationDemoScreen extends StatefulWidget {
  const NotificationDemoScreen({super.key});

  @override
  _NotificationDemoScreenState createState() => _NotificationDemoScreenState();
}

class _NotificationDemoScreenState extends State<NotificationDemoScreen> {
  final NotificationService _notificationService = NotificationService();
  int _unreadCount = 0;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _loadUnreadCount();
  }

  Future<void> _loadUnreadCount() async {
    final count = await _notificationService.getUnreadCount();
    setState(() {
      _unreadCount = count;
    });
  }

  Future<void> _registerFCMToken() async {
    setState(() {
      _isLoading = true;
    });

    final success = await _notificationService.registerFCMToken();
    
    setState(() {
      _isLoading = false;
    });

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(success 
          ? 'FCM token registered successfully!' 
          : 'Failed to register FCM token'),
        backgroundColor: success ? Color(0xFF245E4E) : Colors.red,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Notifications'),
        backgroundColor: Color(0xFF245E4E),
        actions: [
          if (_unreadCount > 0)
            Padding(
              padding: EdgeInsets.only(right: 16),
              child: Center(
                child: Container(
                  padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.red,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '$_unreadCount',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
      body: Padding(
        padding: EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Notification System',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF245E4E),
                      ),
                    ),
                    SizedBox(height: 8),
                    Text(
                      'Complete notification system with Firebase Cloud Messaging, local notifications, and comprehensive settings.',
                      style: TextStyle(color: Colors.grey[600]),
                    ),
                    SizedBox(height: 16),
                    if (_unreadCount > 0)
                      Container(
                        padding: EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: // ignore: deprecated_member_use
Color(0xFFD8B46D).withOpacity(0.1),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: // ignore: deprecated_member_use
Color(0xFFD8B46D).withOpacity(0.3)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.notifications_active, color: Color(0xFFD8B46D)),
                            SizedBox(width: 8),
                            Text(
                              'You have $_unreadCount unread notifications',
                              style: TextStyle(
                                color: Color(0xFF87651F),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
            SizedBox(height: 16),
            _buildActionButton(
              'View Notifications',
              Icons.notifications,
              Color(0xFF1D5145),
              () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => NotificationHistoryScreen()),
              ),
            ),
            SizedBox(height: 12),
            _buildActionButton(
              'Notification Settings',
              Icons.settings,
              Color(0xFF245E4E),
              () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => NotificationSettingsScreen()),
              ),
            ),
            SizedBox(height: 12),
            _buildActionButton(
              'Notification Stats',
              Icons.analytics,
              Color(0xFF1D5145),
              () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => NotificationStatsScreen()),
              ),
            ),
            SizedBox(height: 12),
            _buildActionButton(
              'Register FCM Token',
              Icons.cloud_upload,
              Color(0xFFD8B46D),
              _isLoading ? null : _registerFCMToken,
            ),
            SizedBox(height: 24),
            Text(
              'Features Included:',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
              ),
            ),
            SizedBox(height: 8),
            ..._buildFeatureList(),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButton(
    String title,
    IconData icon,
    Color color,
    VoidCallback? onPressed,
  ) {
    return ElevatedButton.icon(
      onPressed: onPressed,
      icon: _isLoading && title.contains('FCM')
          ? SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Icon(icon),
      label: Text(title),
      style: ElevatedButton.styleFrom(
        backgroundColor: color,
        foregroundColor: Colors.white,
        padding: EdgeInsets.symmetric(vertical: 12),
      ),
    );
  }

  List<Widget> _buildFeatureList() {
    final features = [
      '🔔 Firebase Cloud Messaging integration',
      '📱 Local notifications with custom icons',
      '⚙️ Comprehensive notification settings',
      '📊 Notification statistics and analytics',
      '🔄 Real-time notification handling',
      '📜 Notification history with pagination',
      '🎯 Smart notification routing',
      '🔕 Quiet hours support',
      '📍 Location-based notifications',
      '🛡️ Safety alerts and system notifications',
    ];

    return features.map((feature) => Padding(
      padding: EdgeInsets.only(bottom: 4),
      child: Text(
        feature,
        style: TextStyle(color: Colors.grey[700]),
      ),
    )).toList();
  }
}
