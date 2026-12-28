import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:flutter/material.dart';

import '../../shared/models/notification/notification_settings.dart';
import '../../core/services/notification/notification_service.dart';
import '../../core/services/notification/notification_settings_service.dart';

class NotificationSettingsScreen extends StatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  _NotificationSettingsScreenState createState() => _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState extends State<NotificationSettingsScreen> {
  NotificationSettings? _settings;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    final settings = await NotificationSettingsService.getSettings();
    setState(() {
      _settings = settings;
      _isLoading = false;
    });
  }

  Future<void> _updateSetting(String key, bool value) async {
    if (_settings == null) return;

    NotificationSettings updatedSettings;
    switch (key) {
      case 'matchesEnabled':
        updatedSettings = _settings!.copyWith(matchesEnabled: value);
        break;
      case 'messagesEnabled':
        updatedSettings = _settings!.copyWith(messagesEnabled: value);
        break;
      case 'likesEnabled':
        updatedSettings = _settings!.copyWith(likesEnabled: value);
        break;
      case 'remindersEnabled':
        updatedSettings = _settings!.copyWith(remindersEnabled: value);
        break;
      case 'profileViewsEnabled':
        updatedSettings = _settings!.copyWith(profileViewsEnabled: value);
        break;
      case 'swipeFatigueEnabled':
        updatedSettings = _settings!.copyWith(swipeFatigueEnabled: value);
        break;
      case 'popularityBoostEnabled':
        updatedSettings = _settings!.copyWith(popularityBoostEnabled: value);
        break;
      case 'superLikesEnabled':
        updatedSettings = _settings!.copyWith(superLikesEnabled: value);
        break;
      case 'locationMatchesEnabled':
        updatedSettings = _settings!.copyWith(locationMatchesEnabled: value);
        break;
      case 'safetyAlertsEnabled':
        updatedSettings = _settings!.copyWith(safetyAlertsEnabled: value);
        break;
      case 'weeklyRecapEnabled':
        updatedSettings = _settings!.copyWith(weeklyRecapEnabled: value);
        break;
      default:
        return;
    }

    final success = await NotificationSettingsService.updateSettings(updatedSettings);
    if (success) {
      setState(() {
        _settings = updatedSettings;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return Scaffold(
        appBar: AppBar(title: Text('Notification Settings')),
        body: Center(child: LoadingWidget()),
      );
    }

    if (_settings == null) {
      return Scaffold(
        appBar: AppBar(title: Text('Notification Settings')),
        body: Center(child: Text('Failed to load settings')),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text('Notification Settings'),
        backgroundColor: Color(0xFF245E4E),
      ),
      body: ListView(
        padding: EdgeInsets.all(16),
        children: [
          _buildSection('Dating Notifications', [
            _buildSwitchTile(
              'New Matches',
              'Get notified when you have a new match',
              Icons.favorite,
              _settings!.matchesEnabled,
              (value) => _updateSetting('matchesEnabled', value),
            ),
            _buildSwitchTile(
              'New Messages',
              'Get notified when someone sends you a message',
              Icons.message,
              _settings!.messagesEnabled,
              (value) => _updateSetting('messagesEnabled', value),
            ),
            _buildSwitchTile(
              'Likes',
              'Get notified when someone likes your profile',
              Icons.thumb_up,
              _settings!.likesEnabled,
              (value) => _updateSetting('likesEnabled', value),
            ),
            _buildSwitchTile(
              'Super Likes',
              'Get notified when someone super likes you',
              Icons.star,
              _settings!.superLikesEnabled,
              (value) => _updateSetting('superLikesEnabled', value),
            ),
          ]),
          _buildSection('Activity Notifications', [
            _buildSwitchTile(
              'Profile Views',
              'Get notified when someone views your profile',
              Icons.visibility,
              _settings!.profileViewsEnabled,
              (value) => _updateSetting('profileViewsEnabled', value),
            ),
            _buildSwitchTile(
              'Popularity Boosts',
              'Get notified about popularity boosts',
              Icons.trending_up,
              _settings!.popularityBoostEnabled,
              (value) => _updateSetting('popularityBoostEnabled', value),
            ),
            _buildSwitchTile(
              'Location Matches',
              'Get notified about nearby matches',
              Icons.location_on,
              _settings!.locationMatchesEnabled,
              (value) => _updateSetting('locationMatchesEnabled', value),
            ),
          ]),
          _buildSection('General', [
            _buildSwitchTile(
              'Reminders',
              'Get reminded to check the app',
              Icons.notifications,
              _settings!.remindersEnabled,
              (value) => _updateSetting('remindersEnabled', value),
            ),
            _buildSwitchTile(
              'Weekly Recap',
              'Get weekly activity summaries',
              Icons.analytics,
              _settings!.weeklyRecapEnabled,
              (value) => _updateSetting('weeklyRecapEnabled', value),
            ),
            _buildSwitchTile(
              'Safety Alerts',
              'Important safety notifications',
              Icons.security,
              _settings!.safetyAlertsEnabled,
              (value) => _updateSetting('safetyAlertsEnabled', value),
            ),
          ]),
          _buildSection('Debug', [
            ListTile(
              title: Text('Test FCM Token Registration'),
              subtitle: Text('Force register FCM token with backend'),
              leading: Icon(Icons.bug_report, color: Color(0xFFD8B46D)),
              trailing: ElevatedButton(
                onPressed: _testFCMRegistration,
                child: Text('Test'),
              ),
            ),
          ]),
        ],
      ),
    );
  }

  Future<void> _testFCMRegistration() async {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Testing FCM token registration...')),
    );

    try {
      final notificationService = NotificationService();
      final success = await notificationService.forceRegisterFCMToken();
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(success 
              ? 'FCM token registered successfully!' 
              : 'FCM token registration failed'),
            backgroundColor: success ? Color(0xFF245E4E) : Colors.red,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Widget _buildSection(String title, List<Widget> children) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.symmetric(vertical: 16),
          child: Text(
            title,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: Color(0xFF245E4E),
            ),
          ),
        ),
        Card(
          child: Column(children: children),
        ),
        SizedBox(height: 16),
      ],
    );
  }

  Widget _buildSwitchTile(
    String title,
    String subtitle,
    IconData icon,
    bool value,
    Function(bool) onChanged,
  ) {
    return SwitchListTile(
      title: Text(title),
      subtitle: Text(subtitle),
      secondary: Icon(icon, color: Color(0xFF245E4E)),
      value: value,
      onChanged: onChanged,
      activeColor: Color(0xFF245E4E),
    );
  }
}
