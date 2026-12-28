import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/services/backdoor/backdoor_service.dart';
import '../../core/theme/theme_manager.dart';
import '../../shared/utils/app_navigation.dart';

class BackdoorPrivacyScreen extends StatefulWidget {
  const BackdoorPrivacyScreen({super.key});

  @override
  State<BackdoorPrivacyScreen> createState() => _BackdoorPrivacyScreenState();
}

class _BackdoorPrivacyScreenState extends State<BackdoorPrivacyScreen> {
  final BackdoorService _backdoorService = BackdoorService();
  
  bool _isLoading = false;
  bool _ghostMode = false;
  bool _autoDeleteMessages = true;
  bool _screenshotProtection = true;
  String _privacyLevel = 'ultra-private';
  int _messageRetentionDays = 7;

  final List<String> _privacyLevels = [
    'ultra-private',
    'somewhat-discreet',
    'moderately-open',
    'dont-care',
  ];

  final List<int> _retentionOptions = [1, 3, 7, 14, 30];

  @override
  void initState() {
    super.initState();
    _loadPrivacySettings();
  }

  Future<void> _loadPrivacySettings() async {
    // Load current privacy settings
    // This would typically come from your API
    setState(() {
      _ghostMode = false;
      _autoDeleteMessages = true;
      _screenshotProtection = true;
      _privacyLevel = 'ultra-private';
      _messageRetentionDays = 7;
    });
  }

  Future<void> _updatePrivacySettings() async {
    setState(() => _isLoading = true);

    try {
      final response = await _backdoorService.updatePrivacySettings(
        ghostMode: _ghostMode,
        autoDeleteMessages: _autoDeleteMessages,
        screenshotProtection: _screenshotProtection,
        privacyLevel: _privacyLevel,
        messageRetentionDays: _messageRetentionDays,
      );

      if (response != null && response['success'] == true) {
        _showSuccess('Privacy settings updated successfully');
      } else {
        _showError('Failed to update privacy settings');
      }
    } catch (e) {
      _showError('Error updating settings: ${e.toString()}');
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Icon(
              Icons.security,
              color: themeManager.primaryColor,
              size: 20,
            ),
            const SizedBox(width: 8),
            const Text('Privacy Settings'),
          ],
        ),
        backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
        elevation: 0,
        actions: [
          TextButton(
            onPressed: _isLoading ? null : _updatePrivacySettings,
            child: _isLoading
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Text(
                    'Save',
                    style: TextStyle(
                      color: themeManager.primaryColor,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _buildWarningCard(themeManager),
            const SizedBox(height: 24),
            _buildPrivacyModeSection(themeManager),
            const SizedBox(height: 24),
            _buildMessageSecuritySection(themeManager),
            const SizedBox(height: 24),
            _buildPrivacyLevelSection(themeManager),
            const SizedBox(height: 24),
            _buildDataManagementSection(themeManager),
          ],
        ),
      ),
    );
  }

  Widget _buildWarningCard(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            // ignore: deprecated_member_use
Color(0xFFD8B46D).withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: // ignore: deprecated_member_use
Color(0xFFD8B46D).withOpacity(0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.warning_amber,
                color: Color(0xFF87651F),
                size: 24,
              ),
              const SizedBox(width: 12),
              Text(
                'Ultra-Private Mode',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF87651F),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'These settings control your privacy and discretion level. Higher privacy settings provide better protection but may limit discoverability.',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.currentThemeData.colorScheme.onSurface,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPrivacyModeSection(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Privacy Mode',
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 16),
        
        _buildSettingTile(
          title: 'Ghost Mode',
          subtitle: 'Invisible to discovery algorithms. Others cannot find you.',
          icon: Icons.visibility_off,
          value: _ghostMode,
          onChanged: (value) => setState(() => _ghostMode = value),
          themeManager: themeManager,
          isHighPrivacy: true,
        ),
      ],
    );
  }

  Widget _buildMessageSecuritySection(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Message Security',
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 16),
        
        _buildSettingTile(
          title: 'Auto-Delete Messages',
          subtitle: 'Messages automatically delete after retention period',
          icon: Icons.auto_delete,
          value: _autoDeleteMessages,
          onChanged: (value) => setState(() => _autoDeleteMessages = value),
          themeManager: themeManager,
          isHighPrivacy: true,
        ),
        
        const SizedBox(height: 16),
        
        _buildSettingTile(
          title: 'Screenshot Protection',
          subtitle: 'Prevent screenshots and screen recording (where supported)',
          icon: Icons.screenshot_monitor,
          value: _screenshotProtection,
          onChanged: (value) => setState(() => _screenshotProtection = value),
          themeManager: themeManager,
          isHighPrivacy: true,
        ),

        if (_autoDeleteMessages) ...[
          const SizedBox(height: 16),
          _buildRetentionSelector(themeManager),
        ],
      ],
    );
  }

  Widget _buildRetentionSelector(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.grey.withOpacity(0.2),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Message Retention Period',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: _retentionOptions.map((days) {
              final isSelected = _messageRetentionDays == days;
              return GestureDetector(
                onTap: () => setState(() => _messageRetentionDays = days),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: isSelected
                        ? themeManager.primaryColor
                        : // ignore: deprecated_member_use
Colors.grey.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: isSelected
                          ? themeManager.primaryColor
                          : // ignore: deprecated_member_use
Colors.grey.withOpacity(0.3),
                    ),
                  ),
                  child: Text(
                    days == 1 ? '1 day' : '$days days',
                    style: TextStyle(
                      color: isSelected
                          ? Colors.white
                          : themeManager.currentThemeData.colorScheme.onSurface,
                      fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildPrivacyLevelSection(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Privacy Level',
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          'Controls how much information others can see about you',
          style: TextStyle(
            fontSize: 14,
            color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 16),
        
        Column(
          children: _privacyLevels.map((level) {
            final isSelected = _privacyLevel == level;
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              child: Material(
                color: Colors.transparent,
                borderRadius: BorderRadius.circular(8),
                clipBehavior: Clip.antiAlias,
                child: RadioListTile<String>(
                  value: level,
                  groupValue: _privacyLevel,
                  onChanged: (value) => setState(() => _privacyLevel = value!),
                  title: Text(
                    _getPrivacyLevelTitle(level),
                    style: TextStyle(
                      fontWeight: FontWeight.w600,
                      color: themeManager.currentThemeData.colorScheme.onSurface,
                    ),
                  ),
                  subtitle: Text(
                    _getPrivacyLevelDescription(level),
                    style: TextStyle(
                      fontSize: 12,
                      color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  activeColor: themeManager.primaryColor,
                  tileColor: isSelected
                      ? themeManager.primaryColor.withOpacity(0.1)
                      : themeManager.currentThemeData.colorScheme.surface,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                    side: BorderSide(
                      color: isSelected
                          ? themeManager.primaryColor
                          : // ignore: deprecated_member_use
Colors.grey.withOpacity(0.2),
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildDataManagementSection(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Data Management',
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.bold,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 16),
        
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
                // ignore: deprecated_member_use
Colors.red.withOpacity(0.05),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    Icons.delete_forever,
                    color: Colors.red[700],
                    size: 24,
                  ),
                  const SizedBox(width: 12),
                  Text(
                    'Emergency Delete',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: Colors.red[700],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Permanently delete ALL backdoor data including profile, matches, chats, and preferences. This action cannot be undone.',
                style: TextStyle(
                  fontSize: 14,
                  color: themeManager.currentThemeData.colorScheme.onSurface,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: _showEmergencyDeleteDialog,
                  style: OutlinedButton.styleFrom(
                    side: BorderSide(color: Colors.red[700]!),
                    foregroundColor: Colors.red[700],
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  child: const Text('Emergency Delete All Data'),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildSettingTile({
    required String title,
    required String subtitle,
    required IconData icon,
    required bool value,
    required Function(bool) onChanged,
    required ThemeManager themeManager,
    bool isHighPrivacy = false,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isHighPrivacy && value
              ? // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.3)
              : // ignore: deprecated_member_use
Colors.grey.withOpacity(0.2),
        ),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: (isHighPrivacy && value ? Color(0xFF245E4E) : themeManager.primaryColor)
                  .withOpacity(0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(
              icon,
              color: isHighPrivacy && value ? Color(0xFF245E4E) : themeManager.primaryColor,
              size: 24,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: TextStyle(
                    fontSize: 12,
                    color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                    height: 1.3,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Switch(
            value: value,
            onChanged: onChanged,
            activeColor: isHighPrivacy ? Color(0xFF245E4E) : themeManager.primaryColor,
          ),
        ],
      ),
    );
  }

  String _getPrivacyLevelTitle(String level) {
    switch (level) {
      case 'ultra-private':
        return 'Ultra Private';
      case 'somewhat-discreet':
        return 'Somewhat Discreet';
      case 'moderately-open':
        return 'Moderately Open';
      case 'dont-care':
        return "Don't Care";
      default:
        return level;
    }
  }

  String _getPrivacyLevelDescription(String level) {
    switch (level) {
      case 'ultra-private':
        return 'Maximum security, ghost mode enabled, minimal information shared';
      case 'somewhat-discreet':
        return 'Balanced privacy with some profile visibility';
      case 'moderately-open':
        return 'Basic privacy features with normal discoverability';
      case 'dont-care':
        return 'Minimal privacy restrictions for maximum connections';
      default:
        return '';
    }
  }

  void _showEmergencyDeleteDialog() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        title: Row(
          children: [
            Icon(
              Icons.warning_amber,
              color: Colors.red[700],
              size: 28,
            ),
            const SizedBox(width: 12),
            const Text('Emergency Delete'),
          ],
        ),
        content: const Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'This will permanently delete ALL your backdoor data:',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            SizedBox(height: 8),
            Text('• Profile and preferences'),
            Text('• All matches and connections'),
            Text('• Chat history and messages'),
            Text('• Sexual preferences (encrypted)'),
            SizedBox(height: 12),
            Text(
              'This action cannot be undone!',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: Colors.red,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              _performEmergencyDelete();
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.red[700],
              foregroundColor: Colors.white,
            ),
            child: const Text('Delete Everything'),
          ),
        ],
      ),
    );
  }

  Future<void> _performEmergencyDelete() async {
    try {
      final response = await _backdoorService.emergencyDeleteAllData();
      
      if (response != null && response['success'] == true) {
        _showSuccess('All backdoor data has been permanently deleted');
        // Navigate back to main app or setup screen
        AppNavigation.navigateToHome(context);
      } else {
        _showError('Failed to delete data. Please try again.');
      }
    } catch (e) {
      _showError('Error deleting data: ${e.toString()}');
    }
  }

  void _showSuccess(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Color(0xFF245E4E),
      ),
    );
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }
}
