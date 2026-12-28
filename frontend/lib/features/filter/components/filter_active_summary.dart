import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../core/theme/theme_manager.dart';

class FilterActiveSummary extends StatelessWidget {
  final String? selectedGender;
  final RangeValues ageRange;
  final RangeValues distanceRange;
  final RangeValues heightRange;
  final RangeValues weightRange;
  final String? selectedHometown;
  final String? selectedJob;
  final String? selectedEducation;
  final String? selectedExercise;
  final String? selectedDrinking;
  final String? selectedSmoking;
  final String? selectedLookingFor;
  final String? selectedKids;
  final String? selectedZodiac;
  final String? selectedReligion;
  final List<String> selectedInterests;
  final bool nearbyOnly;
  final String? faceShape;
  final String? noseLengthType;
  final String? eyeColor;

  const FilterActiveSummary({
    super.key,
    this.selectedGender,
    required this.ageRange,
    required this.distanceRange,
    required this.heightRange,
    required this.weightRange,
    this.selectedHometown,
    this.selectedJob,
    this.selectedEducation,
    this.selectedExercise,
    this.selectedDrinking,
    this.selectedSmoking,
    this.selectedLookingFor,
    this.selectedKids,
    this.selectedZodiac,
    this.selectedReligion,
    required this.selectedInterests,
    required this.nearbyOnly,
    this.faceShape,
    this.noseLengthType,
    this.eyeColor,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);
    List<String> activeFilters = [];

    if (selectedGender != null) activeFilters.add('Gender: $selectedGender');
    if (ageRange != const RangeValues(18, 40)) {
      activeFilters.add('Age: ${ageRange.start.round()}-${ageRange.end.round()}');
    }
    if (distanceRange != const RangeValues(1, 50)) {
      activeFilters.add('Distance: ${distanceRange.start.round()}-${distanceRange.end.round()} km');
    }
    if (heightRange != const RangeValues(140, 200)) {
      activeFilters.add('Height: ${heightRange.start.round()}-${heightRange.end.round()} cm');
    }
    if (weightRange != const RangeValues(40, 120)) {
      activeFilters.add('Weight: ${weightRange.start.round()}-${weightRange.end.round()} kg');
    }
    if (selectedHometown != null) activeFilters.add('Hometown: $selectedHometown');
    if (selectedJob != null) activeFilters.add('Job: $selectedJob');
    if (selectedEducation != null) activeFilters.add('Education: $selectedEducation');
    if (selectedExercise != null) activeFilters.add('Exercise: $selectedExercise');
    if (selectedDrinking != null) activeFilters.add('Drinking: $selectedDrinking');
    if (selectedSmoking != null) activeFilters.add('Smoking: $selectedSmoking');
    if (selectedLookingFor != null) activeFilters.add('Looking for: $selectedLookingFor');
    if (selectedKids != null) activeFilters.add('Kids: $selectedKids');
    if (selectedZodiac != null) activeFilters.add('Zodiac: $selectedZodiac');
    if (selectedReligion != null) activeFilters.add('Religion: $selectedReligion');
    if (selectedInterests.isNotEmpty) {
      activeFilters.add('Interests: ${selectedInterests.take(3).join(', ')}${selectedInterests.length > 3 ? '...' : ''}');
    }
    if (nearbyOnly) activeFilters.add('Nearby Only');
    if (faceShape != null) activeFilters.add('Face: $faceShape');
    if (eyeColor != null) activeFilters.add('Eyes: $eyeColor');
    if (noseLengthType != null) activeFilters.add('Nose: $noseLengthType');

    return ModernCard(
      showGradient: true,
      gradientColors: [
        themeManager.primaryColor.withOpacity(0.1),
        // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.05),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(Icons.filter_alt, color: Color(0xFF245E4E), size: 20),
              ),
              const SizedBox(width: 12),
              Text(
                'Active Filters (${activeFilters.length})',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF245E4E),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (activeFilters.isEmpty)
            Text(
              'No active filters',
              style: TextStyle(
                color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                fontStyle: FontStyle.italic,
              ),
            )
          else
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: activeFilters.take(10).map((filter) {
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.1),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.3),
                    ),
                  ),
                  child: Text(
                    filter,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: themeManager.currentThemeData.colorScheme.onSurface,
                    ),
                  ),
                );
              }).toList(),
            ),
          if (activeFilters.length > 10) ...[
            const SizedBox(height: 8),
            Text(
              'And ${activeFilters.length - 10} more filters...',
              style: TextStyle(
                fontSize: 12,
                color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                fontStyle: FontStyle.italic,
              ),
            ),
          ],
        ],
      ),
    );
  }
}