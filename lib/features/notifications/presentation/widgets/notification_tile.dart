import 'package:flutter/material.dart';
import '../../data/models/notification_item.dart';

class NotificationTile extends StatelessWidget {
  final NotificationItem notification;
  final VoidCallback? onTap;
  final VoidCallback? onDismiss;

  const NotificationTile({
    Key? key,
    required this.notification,
    this.onTap,
    this.onDismiss,
  }) : super(key: key);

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
                    color: Colors.pink,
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
        iconColor = Colors.blue;
        break;
      case 'someone_liked_you':
        iconData = Icons.thumb_up;
        iconColor = Colors.green;
        break;
      case 'super_like_received':
        iconData = Icons.star;
        iconColor = Colors.amber;
        break;
      case 'profile_view':
        iconData = Icons.visibility;
        iconColor = Colors.purple;
        break;
      case 'swipe_fatigue_recovered':
        iconData = Icons.refresh;
        iconColor = Colors.orange;
        break;
      case 'popularity_boost':
        iconData = Icons.trending_up;
        iconColor = Colors.pink;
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
