class NotificationStats {
  final String period;
  final List<NotificationTypeStats> byType;
  final OverallStats overall;

  NotificationStats({
    required this.period,
    required this.byType,
    required this.overall,
  });

  factory NotificationStats.fromJson(Map<String, dynamic> json) {
    return NotificationStats(
      period: json['period'],
      byType: (json['byType'] as List)
          .map((item) => NotificationTypeStats.fromJson(item))
          .toList(),
      overall: OverallStats.fromJson(json['overall']),
    );
  }
}

class NotificationTypeStats {
  final String type;
  final int total;
  final int sent;
  final int opened;
  final int failed;
  final double openRate;

  NotificationTypeStats({
    required this.type,
    required this.total,
    required this.sent,
    required this.opened,
    required this.failed,
    required this.openRate,
  });

  factory NotificationTypeStats.fromJson(Map<String, dynamic> json) {
    return NotificationTypeStats(
      type: json['type'],
      total: json['total'],
      sent: json['sent'],
      opened: json['opened'],
      failed: json['failed'],
      openRate: json['openRate']?.toDouble() ?? 0.0,
    );
  }

  String get displayName {
    switch (type) {
      case 'new_match':
        return 'New Matches';
      case 'new_message':
        return 'Messages';
      case 'someone_liked_you':
        return 'Likes';
      case 'super_like_received':
        return 'Super Likes';
      case 'profile_view':
        return 'Profile Views';
      default:
        return type.replaceAll('_', ' ').split(' ').map((word) => 
          word[0].toUpperCase() + word.substring(1)).join(' ');
    }
  }
}

class OverallStats {
  final int total;
  final int sent;
  final int opened;
  final int failed;

  OverallStats({
    required this.total,
    required this.sent,
    required this.opened,
    required this.failed,
  });

  factory OverallStats.fromJson(Map<String, dynamic> json) {
    return OverallStats(
      total: json['total'] ?? 0,
      sent: json['sent'] ?? 0,
      opened: json['opened'] ?? 0,
      failed: json['failed'] ?? 0,
    );
  }

  double get openRate => sent > 0 ? (opened / sent) * 100 : 0.0;
}
