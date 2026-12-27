import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:searchfield/searchfield.dart';
import '../../../shared/widgets/modern/modern_card.dart';
import '../../../shared/widgets/custom_dropdown.dart';
import '../../../shared/widgets/custom_range_slider.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/constants/filter_options.dart';

class FilterBasicSection extends StatelessWidget {
  final String? selectedGender;
  final RangeValues ageRange;
  final RangeValues distanceRange;
  final RangeValues heightRange;
  final RangeValues weightRange;
  final bool nearbyOnly;
  final TextEditingController hometownController;
  final TextEditingController jobController;
  final TextEditingController educationController;
  final List<SearchFieldListItem<String>> citySuggestions;
  final Function(String?) onGenderChanged;
  final Function(RangeValues) onAgeRangeChanged;
  final Function(RangeValues) onDistanceRangeChanged;
  final Function(RangeValues) onHeightRangeChanged;
  final Function(RangeValues) onWeightRangeChanged;
  final Function(bool) onNearbyOnlyChanged;
  final Function(String) onJobChanged;
  final Function(String) onEducationChanged;

  const FilterBasicSection({
    super.key,
    this.selectedGender,
    required this.ageRange,
    required this.distanceRange,
    required this.heightRange,
    required this.weightRange,
    required this.nearbyOnly,
    required this.hometownController,
    required this.jobController,
    required this.educationController,
    required this.citySuggestions,
    required this.onGenderChanged,
    required this.onAgeRangeChanged,
    required this.onDistanceRangeChanged,
    required this.onHeightRangeChanged,
    required this.onWeightRangeChanged,
    required this.onNearbyOnlyChanged,
    required this.onJobChanged,
    required this.onEducationChanged,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Basic Filters', Icons.tune, themeManager),
          const SizedBox(height: 20),
          CustomDropdown(
            label: 'Gender',
            options: FilterOptions.genderOptions,
            value: selectedGender,
            icon: Icons.person,
            onChanged: onGenderChanged,
          ),
          const SizedBox(height: 16),
          CustomRangeSlider(
            label: 'Age',
            values: ageRange,
            min: AppConstants.minAge,
            max: AppConstants.maxAge,
            onChanged: onAgeRangeChanged,
          ),
          const SizedBox(height: 16),
          CustomRangeSlider(
            label: 'Distance',
            values: distanceRange,
            min: AppConstants.minDistance,
            max: AppConstants.maxDistance,
            unit: ' km',
            onChanged: onDistanceRangeChanged,
          ),
          const SizedBox(height: 16),
          _buildNearbyToggle(themeManager),
          const SizedBox(height: 16),
          CustomRangeSlider(
            label: 'Height',
            values: heightRange,
            min: AppConstants.minHeight,
            max: AppConstants.maxHeight,
            unit: ' cm',
            onChanged: onHeightRangeChanged,
          ),
          const SizedBox(height: 16),
          CustomRangeSlider(
            label: 'Weight',
            values: weightRange,
            min: AppConstants.minWeight,
            max: AppConstants.maxWeight,
            unit: ' kg',
            onChanged: onWeightRangeChanged,
          ),
          const SizedBox(height: 16),
          _buildHometownSearch(themeManager),
          const SizedBox(height: 16),
          _buildJobEducationFields(themeManager),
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

  Widget _buildNearbyToggle(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.colorScheme.surface,
        borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
        border: Border.all(
          color: themeManager.currentThemeData.colorScheme.outline.withOpacity(0.2),
        ),
      ),
      child: Row(
        children: [
          Icon(
            Icons.location_on,
            color: themeManager.primaryColor,
            size: 20,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'Show nearby users only',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w500,
                color: themeManager.currentThemeData.colorScheme.onSurface,
              ),
            ),
          ),
          Switch(
            value: nearbyOnly,
            onChanged: onNearbyOnlyChanged,
            activeColor: themeManager.primaryColor,
          ),
        ],
      ),
    );
  }

  Widget _buildHometownSearch(ThemeManager themeManager) {
    return SearchField<String>(
      controller: hometownController,
      suggestions: citySuggestions,
      suggestionState: Suggestion.expand,
      textInputAction: TextInputAction.next,
      hint: 'Search Home Town',
      searchInputDecoration: InputDecoration(
        labelText: 'Home Town',
        prefixIcon: const Icon(Icons.location_city),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
          borderSide: BorderSide(
            color: themeManager.primaryColor.withOpacity(0.2),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
          borderSide: BorderSide(color: themeManager.primaryColor, width: 2),
        ),
        fillColor: themeManager.cardColor,
        filled: true,
        labelStyle: TextStyle(
          color: themeManager.textColor.withOpacity(0.7),
        ),
      ),
      maxSuggestionsInViewPort: 5,
      itemHeight: 50,
      onSuggestionTap: (SearchFieldListItem<String> item) {
        // Handle the hometown selection directly here
        hometownController.text = item.item!;
      },
      suggestionsDecoration: SuggestionDecoration(
        color: themeManager.cardColor,
        borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
        border: Border.all(
          color: themeManager.primaryColor.withOpacity(0.2),
        ),
      ),
    );
  }

  Widget _buildJobEducationFields(ThemeManager themeManager) {
    return Row(
      children: [
        Expanded(
          child: TextFormField(
            controller: jobController,
            decoration: InputDecoration(
              labelText: 'Job/Profession',
              prefixIcon: const Icon(Icons.work),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
                borderSide: BorderSide(
                  color: themeManager.primaryColor.withOpacity(0.2),
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
                borderSide: BorderSide(color: themeManager.primaryColor, width: 2),
              ),
              fillColor: themeManager.cardColor,
              filled: true,
              labelStyle: TextStyle(
                color: themeManager.textColor.withOpacity(0.7),
              ),
            ),
            onChanged: onJobChanged,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: TextFormField(
            controller: educationController,
            decoration: InputDecoration(
              labelText: 'Education',
              prefixIcon: const Icon(Icons.school),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
                borderSide: BorderSide(
                  color: themeManager.primaryColor.withOpacity(0.2),
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
                borderSide: BorderSide(color: themeManager.primaryColor, width: 2),
              ),
              fillColor: themeManager.cardColor,
              filled: true,
              labelStyle: TextStyle(
                color: themeManager.textColor.withOpacity(0.7),
              ),
            ),
            onChanged: onEducationChanged,
          ),
        ),
      ],
    );
  }
}