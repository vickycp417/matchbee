import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../shared/widgets/custom_dropdown.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/constants/filter_options.dart';

class FilterAppearanceSection extends StatelessWidget {
  final String? faceShape;
  final String? noseLengthType;
  final String? eyeColor;
  final String? mouthWidthType;
  final String? eyebrowDistance;
  final String? lipFullness;
  final String? eyeOpenness;
  final String? foreheadHeight;
  final Function(String?) onFaceShapeChanged;
  final Function(String?) onNoseLengthTypeChanged;
  final Function(String?) onEyeColorChanged;
  final Function(String?) onMouthWidthTypeChanged;
  final Function(String?) onEyebrowDistanceChanged;
  final Function(String?) onLipFullnessChanged;
  final Function(String?) onEyeOpennessChanged;
  final Function(String?) onForeheadHeightChanged;

  const FilterAppearanceSection({
    super.key,
    required this.faceShape,
    required this.noseLengthType,
    required this.eyeColor,
    required this.mouthWidthType,
    required this.eyebrowDistance,
    required this.lipFullness,
    required this.eyeOpenness,
    required this.foreheadHeight,
    required this.onFaceShapeChanged,
    required this.onNoseLengthTypeChanged,
    required this.onEyeColorChanged,
    required this.onMouthWidthTypeChanged,
    required this.onEyebrowDistanceChanged,
    required this.onLipFullnessChanged,
    required this.onEyeOpennessChanged,
    required this.onForeheadHeightChanged,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Appearance Preferences', Icons.face, themeManager),
          const SizedBox(height: 16),
          Text(
            'Optional: Filter by specific facial features',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 20),
          _buildLandmarkGrid(themeManager),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title, IconData icon, ThemeManager themeManager) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: themeManager.primaryColor.withOpacity(0.2),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: themeManager.primaryColor, size: 20),
        ),
        const SizedBox(width: 12),
        // Make the title flexible so it won't cause Row overflow on narrow screens
        Expanded(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: themeManager.primaryColor,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildLandmarkGrid(ThemeManager themeManager) {
    final landmarkOptions = [
      {
        'label': 'Face Shape',
        'options': FilterOptions.faceShapeOptions,
        'value': faceShape,
        'icon': Icons.face,
        'onChanged': onFaceShapeChanged,
      },
      {
        'label': 'Eye Color',
        'options': FilterOptions.eyeColorOptions,
        'value': eyeColor,
        'icon': Icons.visibility,
        'onChanged': onEyeColorChanged,
      },
      {
        'label': 'Nose Length',
        'options': FilterOptions.noseLengthOptions,
        'value': noseLengthType,
        'icon': Icons.face_retouching_natural,
        'onChanged': onNoseLengthTypeChanged,
      },
      {
        'label': 'Mouth Width',
        'options': FilterOptions.mouthWidthOptions,
        'value': mouthWidthType,
        'icon': Icons.sentiment_satisfied,
        'onChanged': onMouthWidthTypeChanged,
      },
      {
        'label': 'Eyebrow Distance',
        'options': FilterOptions.eyebrowDistanceOptions,
        'value': eyebrowDistance,
        'icon': Icons.face_2,
        'onChanged': onEyebrowDistanceChanged,
      },
      {
        'label': 'Lip Fullness',
        'options': FilterOptions.lipFullnessOptions,
        'value': lipFullness,
        'icon': Icons.favorite_border,
        'onChanged': onLipFullnessChanged,
      },
      {
        'label': 'Eye Openness',
        'options': FilterOptions.eyeOpennessOptions,
        'value': eyeOpenness,
        'icon': Icons.remove_red_eye,
        'onChanged': onEyeOpennessChanged,
      },
      {
        'label': 'Forehead Height',
        'options': FilterOptions.foreheadHeightOptions,
        'value': foreheadHeight,
        'icon': Icons.face_3,
        'onChanged': onForeheadHeightChanged,
      },
    ];

    return Column(
      children: landmarkOptions.map((option) {
        return Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: CustomDropdown(
            label: option['label'] as String,
            options: option['options'] as List<String>,
            value: option['value'] as String?,
            icon: option['icon'] as IconData,
            onChanged: option['onChanged'] as Function(String?),
          ),
        );
      }).toList(),
    );
  }
}