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
            context,
            'Height',
            '${profile['height'] ?? 'N/A'} cm',
            Icons.height,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard(
            context,
            'Location',
            profile['hometown'] ?? 'N/A',
            Icons.location_on,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildStatCard(
            context,
            'Job',
            profile['job'] ?? 'N/A',
            Icons.work,
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard(
    BuildContext context,
    String label,
    String value,
    IconData icon,
  ) {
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
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 16),
        decoration: BoxDecoration(
          color: themeManager.cardColor,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: Theme.of(context).colorScheme.outlineVariant,
          ),
        ),
        child: Stack(
          children: [
            Column(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: themeManager.primaryColor.withValues(alpha: .09),
                    borderRadius: BorderRadius.circular(13),
                  ),
                  alignment: Alignment.center,
                  child: Icon(icon, color: themeManager.primaryColor, size: 20),
                ),
                const SizedBox(height: 10),
                Text(
                  label,
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  value,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                    color: themeManager.textColor,
                  ),
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
