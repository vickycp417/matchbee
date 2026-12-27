import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';


class BioCard extends StatelessWidget {
  final String bio;
  final ThemeManager themeManager;
  final VoidCallback onEdit;

  const BioCard({
    super.key,
    required this.bio,
    required this.themeManager,
    required this.onEdit,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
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
                Icons.person_outline,
                color: themeManager.primaryColor,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Bio',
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
          const SizedBox(height: 12),
          Text(
            bio,
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor,
              height: 1.6,
            ),
          ),
        ],
      ),
    );
  }
}
