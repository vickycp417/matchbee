import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';

class StatsRow extends StatelessWidget {
  final Map<String, dynamic> profile;
  final ThemeManager themeManager;
  final Function(String, String) onEditBasicInfo;

  const StatsRow({
    super.key,
    required this.profile,
    required this.themeManager,
    required this.onEditBasicInfo,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: _buildStatCard(
            'Height',
            '${profile['height'] ?? 'N/A'} cm',
            Icons.height,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard(
            'Location',
            profile['hometown'] ?? 'N/A',
            Icons.location_on,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard('Job', profile['job'] ?? 'N/A', Icons.work),
        ),
      ],
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon) {
    return GestureDetector(
      onTap: () {
        final field = label.toLowerCase();
        if (field == 'height' || field == 'location' || field == 'job') {
          final fieldMap = {
            'height': 'height',
            'location': 'hometown',
            'job': 'job',
          };
          onEditBasicInfo(fieldMap[field]!, value.replaceAll(' cm', ''));
        }
      },
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: themeManager.cardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: themeManager.primaryColor.withValues(alpha: 0.2),
            width: 1,
          ),
        ),
        child: Stack(
          children: [
            Column(
              children: [
                Icon(icon, color: themeManager.primaryColor, size: 28),
                const SizedBox(height: 8),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 12,
                    color: themeManager.textColor.withValues(alpha: 0.7),
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 14,
                    color: themeManager.textColor,
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
            // Edit icon positioned at top-right corner
            Positioned(
              top: -4,
              right: -4,
              child: Container(
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.edit, color: Colors.white, size: 14),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
