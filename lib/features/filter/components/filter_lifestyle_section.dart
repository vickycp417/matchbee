import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../shared/widgets/custom_dropdown.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/constants/filter_options.dart';

class FilterLifestyleSection extends StatelessWidget {
  final String? selectedExercise;
  final String? selectedDrinking;
  final String? selectedSmoking;
  final String? selectedLookingFor;
  final String? selectedKids;
  final String? selectedZodiac;
  final String? selectedReligion;
  final Function(String?) onExerciseChanged;
  final Function(String?) onDrinkingChanged;
  final Function(String?) onSmokingChanged;
  final Function(String?) onLookingForChanged;
  final Function(String?) onKidsChanged;
  final Function(String?) onZodiacChanged;
  final Function(String?) onReligionChanged;

  const FilterLifestyleSection({
    super.key,
    this.selectedExercise,
    this.selectedDrinking,
    this.selectedSmoking,
    this.selectedLookingFor,
    this.selectedKids,
    this.selectedZodiac,
    this.selectedReligion,
    required this.onExerciseChanged,
    required this.onDrinkingChanged,
    required this.onSmokingChanged,
    required this.onLookingForChanged,
    required this.onKidsChanged,
    required this.onZodiacChanged,
    required this.onReligionChanged,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Lifestyle', Icons.favorite, themeManager),
          const SizedBox(height: 20),
          _buildLifestyleGrid(),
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
        Text(
          title,
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w700,
            color: themeManager.primaryColor,
          ),
        ),
      ],
    );
  }

  Widget _buildLifestyleGrid() {
    final lifestyleOptions = [
      {
        'label': 'Exercise',
        'options': FilterOptions.exerciseOptions,
        'value': selectedExercise,
        'icon': Icons.fitness_center,
        'onChanged': onExerciseChanged,
      },
      {
        'label': 'Drinking',
        'options': FilterOptions.drinkingOptions,
        'value': selectedDrinking,
        'icon': Icons.local_bar,
        'onChanged': onDrinkingChanged,
      },
      {
        'label': 'Smoking',
        'options': FilterOptions.smokingOptions,
        'value': selectedSmoking,
        'icon': Icons.smoking_rooms,
        'onChanged': onSmokingChanged,
      },
      {
        'label': 'Looking For',
        'options': FilterOptions.lookingForOptions,
        'value': selectedLookingFor,
        'icon': Icons.search,
        'onChanged': onLookingForChanged,
      },
      {
        'label': 'Kids',
        'options': FilterOptions.kidsOptions,
        'value': selectedKids,
        'icon': Icons.child_care,
        'onChanged': onKidsChanged,
      },
      {
        'label': 'Zodiac',
        'options': FilterOptions.zodiacOptions,
        'value': selectedZodiac,
        'icon': Icons.star_outline,
        'onChanged': onZodiacChanged,
      },
      {
        'label': 'Religion',
        'options': FilterOptions.religionOptions,
        'value': selectedReligion,
        'icon': Icons.church,
        'onChanged': onReligionChanged,
      },
    ];

    return Column(
      children: lifestyleOptions.map((option) {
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