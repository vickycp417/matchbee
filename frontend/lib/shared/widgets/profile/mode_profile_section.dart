import 'package:flutter/material.dart';
import '../../../core/theme/theme_manager.dart';
import '../modern/modern_card.dart';

/// A custom widget to display mode-specific profile information
/// Supports all dating modes: Backdoor, Ninja, Roam, and Swipe Sizzle
class ModeProfileSection extends StatelessWidget {
  final Map<String, dynamic> profile;
  final ThemeManager themeManager;
  final bool isViewMode;
  final VoidCallback? onEdit;

  const ModeProfileSection({
    super.key,
    required this.profile,
    required this.themeManager,
    this.isViewMode = false,
    this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    final modeProfile = profile['modeProfile'] as Map<String, dynamic>?;
    final currentMode = profile['currentActiveMode'] as String? ?? 'swipeSizzle';
    
    // Don't show if no mode profile data
    if (modeProfile == null) return const SizedBox.shrink();
    
    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Mode Header
          _buildModeHeader(context, currentMode),
          const SizedBox(height: 20),
          
          // Mode-specific content based on mode type
          _buildModeContent(modeProfile, currentMode),
        ],
      ),
    );
  }

  Widget _buildModeHeader(BuildContext context, String currentMode) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: _getModeColor(currentMode).withOpacity(0.2),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(
            _getModeIcon(currentMode),
            color: _getModeColor(currentMode),
            size: 24,
          ),
        ),
        const SizedBox(width: 16),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${_getModeDisplayName(currentMode)} Profile',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: themeManager.currentThemeData.colorScheme.onSurface,
                ),
              ),
              Text(
                'Mode-specific preferences and settings',
                style: TextStyle(
                  fontSize: 14,
                  color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
        if (!isViewMode && onEdit != null)
          IconButton(
            onPressed: onEdit,
            icon: Icon(
              Icons.edit_outlined,
              color: themeManager.primaryColor,
            ),
          ),
      ],
    );
  }

  Widget _buildModeContent(Map<String, dynamic> modeProfile, String currentMode) {
    switch (currentMode) {
      case 'backdoor':
        return _buildBackdoorModeContent(modeProfile);
      case 'ninja':
        return _buildNinjaModeContent(modeProfile);
      case 'roam':
        return _buildRoamModeContent(modeProfile);
      default:
        return _buildSwipeSizzleModeContent(modeProfile);
    }
  }

  Widget _buildBackdoorModeContent(Map<String, dynamic> modeProfile) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (modeProfile['bio'] != null) ...[
          _buildModeField('Bio', modeProfile['bio'], Icons.psychology),
          const SizedBox(height: 12),
        ],
        if (modeProfile['experienceLevel'] != null) ...[
          _buildModeField('Experience Level', modeProfile['experienceLevel'], Icons.stars),
          const SizedBox(height: 12),
        ],
        if (modeProfile['relationshipStatus'] != null) ...[
          _buildModeField('Relationship Status', modeProfile['relationshipStatus'], Icons.favorite),
          const SizedBox(height: 12),
        ],
        if (modeProfile['encounterType'] != null) ...[
          _buildModeField('Encounter Type', modeProfile['encounterType'], Icons.schedule),
          const SizedBox(height: 12),
        ],
        if (modeProfile['privacyLevel'] != null) ...[
          _buildModeField('Privacy Level', modeProfile['privacyLevel'], Icons.security),
          const SizedBox(height: 12),
        ],
        if (modeProfile['interests'] != null && (modeProfile['interests'] as List).isNotEmpty) ...[
          _buildModeInterests('Backdoor Interests', modeProfile['interests']),
          const SizedBox(height: 12),
        ],
        if (modeProfile['boundaries'] != null && (modeProfile['boundaries'] as List).isNotEmpty) ...[
          _buildModeInterests('Boundaries', modeProfile['boundaries']),
          const SizedBox(height: 12),
        ],
        if (modeProfile['desires'] != null && (modeProfile['desires'] as List).isNotEmpty) ...[
          _buildModeInterests('Desires', modeProfile['desires']),
        ],
      ],
    );
  }

  Widget _buildNinjaModeContent(Map<String, dynamic> modeProfile) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (modeProfile['anonymousName'] != null) ...[
          _buildModeField('Anonymous Name', modeProfile['anonymousName'], Icons.person_outline),
          const SizedBox(height: 12),
        ],
        if (modeProfile['bio'] != null) ...[
          _buildModeField('Anonymous Bio', modeProfile['bio'], Icons.psychology),
          const SizedBox(height: 12),
        ],
        if (modeProfile['anonymityLevel'] != null) ...[
          _buildModeField('Anonymity Level', modeProfile['anonymityLevel'], Icons.visibility_off),
          const SizedBox(height: 12),
        ],
        if (modeProfile['revealStatus'] != null) ...[
          _buildModeField('Reveal Status', modeProfile['revealStatus'], Icons.remove_red_eye),
          const SizedBox(height: 12),
        ],
        if (modeProfile['interests'] != null && (modeProfile['interests'] as List).isNotEmpty) ...[
          _buildModeInterests('Anonymous Interests', modeProfile['interests']),
          const SizedBox(height: 12),
        ],
        if (modeProfile['revealTriggers'] != null && (modeProfile['revealTriggers'] as List).isNotEmpty) ...[
          _buildModeInterests('Reveal Triggers', modeProfile['revealTriggers']),
        ],
      ],
    );
  }

  Widget _buildRoamModeContent(Map<String, dynamic> modeProfile) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (modeProfile['companionType'] != null) ...[
          _buildModeField('Companion Type', modeProfile['companionType'], Icons.people),
          const SizedBox(height: 12),
        ],
        if (modeProfile['bio'] != null) ...[
          _buildModeField('Roam Bio', modeProfile['bio'], Icons.psychology),
          const SizedBox(height: 12),
        ],
        if (modeProfile['safetyLevel'] != null) ...[
          _buildModeField('Safety Level', modeProfile['safetyLevel'], Icons.security),
          const SizedBox(height: 12),
        ],
        if (modeProfile['activityTypes'] != null && (modeProfile['activityTypes'] as List).isNotEmpty) ...[
          _buildModeInterests('Activity Types', modeProfile['activityTypes']),
          const SizedBox(height: 12),
        ],
        if (modeProfile['interests'] != null && (modeProfile['interests'] as List).isNotEmpty) ...[
          _buildModeInterests('Roam Interests', modeProfile['interests']),
          const SizedBox(height: 12),
        ],
        if (modeProfile['availability'] != null) ...[
          _buildAvailabilitySection(modeProfile['availability']),
        ],
      ],
    );
  }

  Widget _buildSwipeSizzleModeContent(Map<String, dynamic> modeProfile) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (modeProfile['bio'] != null) ...[
          _buildModeField('Dating Bio', modeProfile['bio'], Icons.psychology),
          const SizedBox(height: 12),
        ],
        if (modeProfile['interests'] != null && (modeProfile['interests'] as List).isNotEmpty) ...[
          _buildModeInterests('Dating Interests', modeProfile['interests']),
        ],
      ],
    );
  }

  Widget _buildModeField(String label, String value, IconData icon) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: themeManager.primaryColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(
            icon,
            size: 16,
            color: themeManager.primaryColor,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: themeManager.currentThemeData.colorScheme.onSurface,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                value,
                style: TextStyle(
                  fontSize: 14,
                  color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildModeInterests(String label, List interests) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: interests.map<Widget>((interest) {
            return Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: themeManager.primaryColor.withOpacity(0.1),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: themeManager.primaryColor.withOpacity(0.3),
                ),
              ),
              child: Text(
                interest.toString(),
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                  color: themeManager.primaryColor,
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildAvailabilitySection(Map<String, dynamic> availability) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Availability',
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            if (availability['weekdays'] == true)
              _buildAvailabilityChip('Weekdays'),
            if (availability['weekends'] == true) ...[
              const SizedBox(width: 8),
              _buildAvailabilityChip('Weekends'),
            ],
            if (availability['evenings'] == true) ...[
              const SizedBox(width: 8),
              _buildAvailabilityChip('Evenings'),
            ],
          ],
        ),
      ],
    );
  }

  Widget _buildAvailabilityChip(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.3),
        ),
      ),
      child: Text(
        label,
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: Color(0xFF245E4E),
        ),
      ),
    );
  }

  // Helper methods for mode styling
  Color _getModeColor(String mode) {
    switch (mode) {
      case 'backdoor':
        return Colors.red;
      case 'ninja':
        return Color(0xFF1D5145);
      case 'roam':
        return Color(0xFF1D5145);
      default:
        return Color(0xFF245E4E);
    }
  }

  IconData _getModeIcon(String mode) {
    switch (mode) {
      case 'backdoor':
        return Icons.lock;
      case 'ninja':
        return Icons.visibility_off;
      case 'roam':
        return Icons.explore;
      default:
        return Icons.favorite;
    }
  }

  String _getModeDisplayName(String mode) {
    switch (mode) {
      case 'backdoor':
        return 'Backdoor Love';
      case 'ninja':
        return 'Ninja Mode';
      case 'roam':
        return 'Roam Mode';
      default:
        return 'Swipe Sizzle';
    }
  }
}