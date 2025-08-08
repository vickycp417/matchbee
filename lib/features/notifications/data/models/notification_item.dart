class NotificationItem {
  final String id;
  final String type;
  final String title;
  final String body;
  final Map<String, dynamic>? data;
  final String status;
  final DateTime createdAt;
  final DateTime? openedAt;

  NotificationItem({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    this.data,
    required this.status,
    required this.createdAt,
    this.openedAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: json['_id'],
      type: json['type'],
      title: json['title'],
      body: json['body'],
      data: json['data'],
      status: json['status'],
      createdAt: DateTime.parse(json['createdAt']),
      openedAt: json['openedAt'] != null ? DateTime.parse(json['openedAt']) : null,
    );
  }

  bool get isUnread => status != 'opened';
  
  String get timeAgo {
    final now = DateTime.now();
    final difference = now.difference(createdAt);
    
    if (difference.inDays > 0) {
      return '${difference.inDays}d ago';
    } else if (difference.inHours > 0) {
      return '${difference.inHours}h ago';
    } else if (difference.inMinutes > 0) {
      return '${difference.inMinutes}m ago';
    } else {
      return 'Just now';
    }
  }
}
