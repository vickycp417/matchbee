import 'package:flutter/material.dart';
import '../../../core/theme/theme_manager.dart';
import '../modern/modern_card.dart';
import '../modern/modern_button.dart';

class AddPhotosPrompt extends StatelessWidget {
  final ThemeManager themeManager;
  final int currentPhotoCount;
  final VoidCallback onAddPhoto;

  const AddPhotosPrompt({
    super.key,
    required this.themeManager,
    required this.currentPhotoCount,
    required this.onAddPhoto,
  });

  @override
  Widget build(BuildContext context) {
    return ModernCard(
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(50),
            ),
            child: Icon(
              Icons.add_a_photo_outlined,
              size: 32,
              color: themeManager.primaryColor,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            currentPhotoCount == 0 ? 'Add Your First Photo' : 'Add More Photos',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w600,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            currentPhotoCount == 0
                ? 'Show your personality with great photos'
                : 'You can add up to ${6 - currentPhotoCount} more photos',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 20),
          ModernButton(
            text: currentPhotoCount == 0 ? 'Add Photo' : 'Add More Photos',
            onPressed: onAddPhoto,
            style: ModernButtonStyle.gradient,
            size: ModernButtonSize.medium,
            icon: Icons.add_a_photo,
          ),
        ],
      ),
    );
  }
}