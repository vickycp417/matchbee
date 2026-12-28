import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:flutter/material.dart';
import '../../shared/models/notification/notification_stats.dart';
import '../../core/services/notification/notification_api_service.dart';

class NotificationStatsScreen extends StatefulWidget {
  const NotificationStatsScreen({super.key});

  @override
  _NotificationStatsScreenState createState() =>
      _NotificationStatsScreenState();
}

class _NotificationStatsScreenState extends State<NotificationStatsScreen> {
  NotificationStats? _stats;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadStats();
  }

  Future<void> _loadStats() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final response = await NotificationApiService().getNotificationStats();
      if (response['success'] == true) {
        setState(() {
          _stats = NotificationStats.fromJson(response);
          _isLoading = false;
        });
      }
    } catch (e) {
      print('Error loading notification stats: $e');
      setState(() {
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Notification Stats'),
        backgroundColor: Color(0xFF245E4E),
        actions: [IconButton(icon: Icon(Icons.refresh), onPressed: _loadStats)],
      ),
      body:
          _isLoading
              ? Center(child: LoadingWidget())
              : _stats == null
              ? _buildErrorState()
              : _buildStatsContent(),
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.error_outline, size: 64, color: Colors.grey),
          SizedBox(height: 16),
          Text(
            'Failed to load stats',
            style: TextStyle(fontSize: 18, color: Colors.grey),
          ),
          SizedBox(height: 16),
          ElevatedButton(onPressed: _loadStats, child: Text('Retry')),
        ],
      ),
    );
  }

  Widget _buildStatsContent() {
    return RefreshIndicator(
      onRefresh: _loadStats,
      child: ListView(
        padding: EdgeInsets.all(16),
        children: [
          _buildOverallStatsCard(),
          SizedBox(height: 16),
          _buildTypeStatsSection(),
        ],
      ),
    );
  }

  Widget _buildOverallStatsCard() {
    final overall = _stats!.overall;

    return Card(
      child: Padding(
        padding: EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Overall Stats (${_stats!.period})',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Color(0xFF245E4E),
              ),
            ),
            SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Total',
                    overall.total.toString(),
                    Icons.notifications,
                    Color(0xFF1D5145),
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Sent',
                    overall.sent.toString(),
                    Icons.send,
                    Color(0xFF245E4E),
                  ),
                ),
              ],
            ),
            SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _buildStatItem(
                    'Opened',
                    overall.opened.toString(),
                    Icons.mark_email_read,
                    Color(0xFFD8B46D),
                  ),
                ),
                Expanded(
                  child: _buildStatItem(
                    'Open Rate',
                    '${overall.openRate.toStringAsFixed(1)}%',
                    Icons.analytics,
                    Color(0xFF1D5145),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTypeStatsSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'By Notification Type',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: Color(0xFF245E4E),
          ),
        ),
        SizedBox(height: 12),
        ..._stats!.byType.map((typeStats) => _buildTypeStatsCard(typeStats)),
      ],
    );
  }

  Widget _buildTypeStatsCard(NotificationTypeStats typeStats) {
    return Card(
      margin: EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  _getTypeIcon(typeStats.type),
                  color: Color(0xFF245E4E),
                  size: 20,
                ),
                SizedBox(width: 8),
                Text(
                  typeStats.displayName,
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
                Spacer(),
                Container(
                  padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: _getOpenRateColor(typeStats.openRate),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '${typeStats.openRate.toStringAsFixed(1)}%',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
            SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _buildSmallStatItem(
                    'Total',
                    typeStats.total.toString(),
                  ),
                ),
                Expanded(
                  child: _buildSmallStatItem('Sent', typeStats.sent.toString()),
                ),
                Expanded(
                  child: _buildSmallStatItem(
                    'Opened',
                    typeStats.opened.toString(),
                  ),
                ),
                Expanded(
                  child: _buildSmallStatItem(
                    'Failed',
                    typeStats.failed.toString(),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatItem(
    String label,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Icon(icon, color: color, size: 24),
          SizedBox(height: 8),
          Text(
            value,
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
          Text(label, style: TextStyle(fontSize: 12, color: Colors.grey[600])),
        ],
      ),
    );
  }

  Widget _buildSmallStatItem(String label, String value) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
        ),
        Text(label, style: TextStyle(fontSize: 12, color: Colors.grey[600])),
      ],
    );
  }

  IconData _getTypeIcon(String type) {
    switch (type) {
      case 'new_match':
        return Icons.favorite;
      case 'new_message':
        return Icons.message;
      case 'someone_liked_you':
        return Icons.thumb_up;
      case 'super_like_received':
        return Icons.star;
      case 'profile_view':
        return Icons.visibility;
      default:
        return Icons.notifications;
    }
  }

  Color _getOpenRateColor(double openRate) {
    if (openRate >= 80) return Color(0xFF245E4E);
    if (openRate >= 60) return Color(0xFFD8B46D);
    return Colors.red;
  }
}
