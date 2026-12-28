import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';

class AboutMeGrid extends StatelessWidget {
  final Map<String, dynamic> profile;
  final ThemeManager themeManager;
  final Function(Map<String, dynamic>) onEditField;
  final String Function(dynamic) formatLookingFor;

  const AboutMeGrid({
    super.key,
    required this.profile,
    required this.themeManager,
    required this.onEditField,
    required this.formatLookingFor,
  });

  @override
  Widget build(BuildContext context) {
    final items = [
      {
        'icon': Icons.wc,
        'label': 'Gender',
        'value': profile['gender'] ?? 'N/A',
      },
      {
        'icon': Icons.school,
        'label': 'Education',
        'value': profile['education'] ?? 'N/A',
      },
      {
        'icon': Icons.child_care,
        'label': 'Kids',
        'value': profile['kids'] ?? 'N/A',
      },
      {
        'icon': Icons.monitor_weight,
        'label': 'Weight',
        'value': profile['weight'] != null ? '${profile['weight']} kg' : 'N/A',
      },
      {
        'icon': Icons.star,
        'label': 'Zodiac',
        'value': profile['zodiac'] ?? 'N/A',
      },
      {
        'icon': Icons.church,
        'label': 'Religion',
        'value': profile['religion'] ?? 'N/A',
      },
      {
        'icon': Icons.favorite,
        'label': 'Looking For',
        'value': formatLookingFor(profile['lookingFor']),
      },
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: themeManager.cardColor,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: .04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.info_outline,
                color: themeManager.primaryColor,
                size: 22,
              ),
              const SizedBox(width: 8),
              Text(
                'About Me',
                style: Theme.of(
                  context,
                ).textTheme.titleLarge?.copyWith(color: themeManager.textColor),
              ),
            ],
          ),
          const SizedBox(height: 20),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              childAspectRatio: 1.55,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
            ),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              return GestureDetector(
                onTap: () => onEditField(item),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color:
                        Theme.of(context).colorScheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: Theme.of(context).colorScheme.outlineVariant,
                    ),
                  ),
                  child: Stack(
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Row(
                            children: [
                              Icon(
                                item['icon'] as IconData,
                                color: themeManager.primaryColor,
                                size: 17,
                              ),
                              const SizedBox(width: 7),
                              Expanded(
                                child: Text(
                                  item['label'] as String,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color:
                                        Theme.of(
                                          context,
                                        ).colorScheme.onSurfaceVariant,
                                    fontWeight: FontWeight.w500,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 4),
                              Icon(
                                Icons.edit_outlined,
                                size: 13,
                                color:
                                    Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Expanded(
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: Padding(
                                padding: const EdgeInsets.only(left: 20),
                                child: Text(
                                  item['value'] as String,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: themeManager.textColor,
                                    fontWeight: FontWeight.w600,
                                  ),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
