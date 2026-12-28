import 'package:flutter/material.dart';
import '../../models/notification/notification_item.dart';

class NotificationTile extends StatelessWidget {
  final NotificationItem notification;
  final VoidCallback? onTap;
  final VoidCallback? onDismiss;

  const NotificationTile({
    super.key,
    required this.notification,
    this.onTap,
    this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    return Dismissible(
      key: Key(notification.id),
      direction: DismissDirection.endToStart,
      onDismissed: (_) => onDismiss?.call(),
      background: Container(
        alignment: Alignment.centerRight,
        padding: EdgeInsets.only(right: 20),
        color: Colors.red,
        child: Icon(
          Icons.delete,
          color: Colors.white,
        ),
      ),
      child: Card(
        margin: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        child: ListTile(
          leading: _buildNotificationIcon(),
          title: Text(
            notification.title,
            style: TextStyle(
              fontWeight: notification.isUnread ? FontWeight.bold : FontWeight.normal,
            ),
          ),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(notification.body),
              SizedBox(height: 4),
              Text(
                notification.timeAgo,
                style: TextStyle(
                  fontSize: 12,
                  color: Colors.grey[600],
                ),
              ),
            ],
          ),
          trailing: notification.isUnread
              ? Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: Color(0xFF245E4E),
                    shape: BoxShape.circle,
                  ),
                )
              : null,
          onTap: onTap,
        ),
      ),
    );
  }

  Widget _buildNotificationIcon() {
    IconData iconData;
    Color iconColor;

    switch (notification.type) {
      case 'new_match':
        iconData = Icons.favorite;
        iconColor = Colors.red;
        break;
      case 'new_message':
        iconData = Icons.message;
        iconColor = Color(0xFF1D5145);
        break;
      case 'someone_liked_you':
        iconData = Icons.thumb_up;
        iconColor = Color(0xFF245E4E);
        break;
      case 'super_like_received':
        iconData = Icons.star;
        iconColor = Color(0xFFD8B46D);
        break;
      case 'profile_view':
        iconData = Icons.visibility;
        iconColor = Color(0xFF1D5145);
        break;
      case 'swipe_fatigue_recovered':
        iconData = Icons.refresh;
        iconColor = Color(0xFFD8B46D);
        break;
      case 'popularity_boost':
        iconData = Icons.trending_up;
        iconColor = Color(0xFF245E4E);
        break;
      case 'location_match':
        iconData = Icons.location_on;
        iconColor = Colors.teal;
        break;
      case 'safety_alert':
        iconData = Icons.security;
        iconColor = Colors.red[800]!;
        break;
      default:
        iconData = Icons.notifications;
        iconColor = Colors.grey;
    }

    return CircleAvatar(
      backgroundColor: iconColor.withOpacity(0.1),
      child: Icon(
        iconData,
        color: iconColor,
        size: 20,
      ),
    );
  }
}
