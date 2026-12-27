import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';

class LookingForCard extends StatelessWidget {
  final List lookingFor;
  final ThemeManager themeManager;
  final VoidCallback onEdit;

  const LookingForCard({
    super.key,
    required this.lookingFor,
    required this.themeManager,
    required this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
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
              Icon(Icons.favorite, color: themeManager.primaryColor, size: 20),
              const SizedBox(width: 8),
              Text(
                'Looking For',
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
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: lookingFor.map<Widget>((item) {
              return Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      themeManager.primaryColor.withValues(alpha: 0.1),
                      themeManager.primaryColor.withValues(alpha: 0.05),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(25),
                  border: Border.all(
                    color: themeManager.primaryColor.withValues(alpha: 0.3),
                  ),
                ),
                child: Text(
                  item.toString(),
                  style: TextStyle(
                    color: themeManager.primaryColor,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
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
