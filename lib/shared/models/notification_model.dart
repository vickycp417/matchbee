class NotificationModel {
  final String id;
  final String type;
  final String title;
  final String body;
  final Map<String, dynamic> data;
  final bool isRead;
  final DateTime createdAt;

  NotificationModel({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    this.data = const {},
    this.isRead = false,
    required this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    return NotificationModel(
      id: json['id'] ?? '',
      type: json['type'] ?? '',
      title: json['title'] ?? '',
      body: json['body'] ?? '',
      data: Map<String, dynamic>.from(json['data'] ?? {}),
      isRead: json['isRead'] ?? false,
      createdAt: DateTime.parse(json['createdAt']),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'title': title,
      'body': body,
      'data': data,
      'isRead': isRead,
      'createdAt': createdAt.toIso8601String(),
    };
  }

  NotificationModel copyWith({
    String? id,
    String? type,
    String? title,
    String? body,
    Map<String, dynamic>? data,
    bool? isRead,
    DateTime? createdAt,
  }) {
    return NotificationModel(
      id: id ?? this.id,
      type: type ?? this.type,
      title: title ?? this.title,
      body: body ?? this.body,
      data: data ?? this.data,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}

class NotificationSettings {
  final bool pushNotifications;
  final bool emailNotifications;
  final bool matchNotifications;
  final bool messageNotifications;
  final bool likeNotifications;
  final bool marketingNotifications;

  NotificationSettings({
    this.pushNotifications = true,
    this.emailNotifications = false,
    this.matchNotifications = true,
    this.messageNotifications = true,
    this.likeNotifications = true,
    this.marketingNotifications = false,
  });

  factory NotificationSettings.fromJson(Map<String, dynamic> json) {
    return NotificationSettings(
      pushNotifications: json['pushNotifications'] ?? true,
      emailNotifications: json['emailNotifications'] ?? false,
      matchNotifications: json['matchNotifications'] ?? true,
      messageNotifications: json['messageNotifications'] ?? true,
      likeNotifications: json['likeNotifications'] ?? true,
      marketingNotifications: json['marketingNotifications'] ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'pushNotifications': pushNotifications,
      'emailNotifications': emailNotifications,
      'matchNotifications': matchNotifications,
      'messageNotifications': messageNotifications,
      'likeNotifications': likeNotifications,
      'marketingNotifications': marketingNotifications,
    };
  }

  NotificationSettings copyWith({
    bool? pushNotifications,
    bool? emailNotifications,
    bool? matchNotifications,
    bool? messageNotifications,
    bool? likeNotifications,
    bool? marketingNotifications,
  }) {
    return NotificationSettings(
      pushNotifications: pushNotifications ?? this.pushNotifications,
      emailNotifications: emailNotifications ?? this.emailNotifications,
      matchNotifications: matchNotifications ?? this.matchNotifications,
      messageNotifications: messageNotifications ?? this.messageNotifications,
      likeNotifications: likeNotifications ?? this.likeNotifications,
      marketingNotifications: marketingNotifications ?? this.marketingNotifications,
    );
  }
}

class NotificationStats {
  final int totalNotifications;
  final int unreadCount;
  final int todayCount;
  final int weekCount;
  final Map<String, int> typeBreakdown;

  NotificationStats({
    required this.totalNotifications,
    required this.unreadCount,
    required this.todayCount,
    required this.weekCount,
    required this.typeBreakdown,
  });

  factory NotificationStats.fromJson(Map<String, dynamic> json) {
    return NotificationStats(
      totalNotifications: json['totalNotifications'] ?? 0,
      unreadCount: json['unreadCount'] ?? 0,
      todayCount: json['todayCount'] ?? 0,
      weekCount: json['weekCount'] ?? 0,
      typeBreakdown: Map<String, int>.from(json['typeBreakdown'] ?? {}),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'totalNotifications': totalNotifications,
      'unreadCount': unreadCount,
      'todayCount': todayCount,
      'weekCount': weekCount,
      'typeBreakdown': typeBreakdown,
    };
  }
}
