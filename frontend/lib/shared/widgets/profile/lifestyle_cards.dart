import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class LifestyleCards extends StatelessWidget {
  final Map<String, dynamic> profile;
  final ThemeManager themeManager;
  final VoidCallback onEdit;

  const LifestyleCards({
    super.key,
    required this.profile,
    required this.themeManager,
    required this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    final lifestyleItems = [
      {
        'icon': Icons.fitness_center,
        'label': 'Exercise',
        'value': profile['exercise'] ?? 'N/A',
      },
      {
        'icon': Icons.local_bar,
        'label': 'Drinking',
        'value': profile['drinking'] ?? 'N/A',
      },
      {
        'icon': Icons.smoking_rooms,
        'label': 'Smoking',
        'value': profile['smoking'] ?? 'N/A',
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
                Icons.favorite_border,
                color: themeManager.primaryColor,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Lifestyle',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: themeManager.primaryColor,
                ),
              ),
              const Spacer(),
              IconButton(
                icon: Icon(
                  Icons.edit,
                  color: themeManager.primaryColor,
                  size: 28,
                ),
                onPressed: onEdit,
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children:
                lifestyleItems.map((item) {
                  return Expanded(
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withValues(alpha: 0.05),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: themeManager.primaryColor.withValues(alpha: 0.1),
                        ),
                      ),
                      child: Column(
                        children: [
                          Icon(
                            item['icon'] as IconData,
                            color: themeManager.primaryColor,
                            size: 24,
                          ),
                          const SizedBox(height: 8),
                          Text(
                            item['label'] as String,
                            style: TextStyle(
                              fontSize: 12,
                              color: themeManager.textColor.withValues(alpha: 0.7),
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            item['value'] as String,
                            style: TextStyle(
                              fontSize: 13,
                              color: themeManager.textColor,
                              fontWeight: FontWeight.bold,
                            ),
                            textAlign: TextAlign.center,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
          ),
        ],
      ),
    );
  }
}
