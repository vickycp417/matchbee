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
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: themeManager.primaryColor.withValues(alpha: 0.1),
            blurRadius: 15,
            offset: const Offset(0, 5),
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
                size: 24,
              ),
              const SizedBox(width: 8),
              Text(
                'About Me',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              childAspectRatio: 2.2, // Better aspect ratio to prevent overflow
              crossAxisSpacing: 8,
              mainAxisSpacing: 8,
            ),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              return GestureDetector(
                onTap: () => onEditField(item),
                child: Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: themeManager.primaryColor.withValues(alpha: 0.05),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: themeManager.primaryColor.withValues(alpha: 0.1),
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
                                size: 16,
                              ),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(
                                  item['label'] as String,
                                  style: TextStyle(
                                    fontSize: 9,
                                    color: themeManager.textColor.withValues(alpha: 0.6),
                                    fontWeight: FontWeight.w500,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Expanded(
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: Padding(
                                padding: const EdgeInsets.only(left: 20),
                                child: Text(
                                  item['value'] as String,
                                  style: TextStyle(
                                    fontSize: 10,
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
                          child: const Icon(
                            Icons.edit,
                            color: Colors.white,
                            size: 10,
                          ),
                        ),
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
