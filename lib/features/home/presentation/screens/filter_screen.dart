import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:searchfield/searchfield.dart';

import '../../../../core/constants/app_constants.dart';
import '../../../../core/constants/filter_options.dart';
import '../../../../core/services/api_service.dart';
import '../../data/services/filter_api_service.dart';
import '../../../../shared/widgets/custom_button.dart';
import '../../../../shared/widgets/custom_dropdown.dart';
import '../../../../shared/widgets/custom_range_slider.dart';
import '../../../../core/theme/theme_manager.dart';
import 'home_screen.dart';

class FilterScreen extends StatefulWidget {
  const FilterScreen({super.key});

  @override
  State<FilterScreen> createState() => _FilterScreenState();
}

class _FilterScreenState extends State<FilterScreen> {
  // Filter values
  String? _selectedGender;
  RangeValues _ageRange = const RangeValues(18, 40);
  RangeValues _distanceRange = const RangeValues(1, 50);
  RangeValues _heightRange = const RangeValues(140, 200);
  RangeValues _weightRange = const RangeValues(40, 120);
  String? _selectedHometown;
  String? _selectedJob;
  String? _selectedEducation;
  String? _selectedExercise;
  String? _selectedDrinking;
  String? _selectedSmoking;
  String? _selectedLookingFor;
  String? _selectedKids;
  String? _selectedZodiac;
  String? _selectedReligion;
  List<String> _selectedInterests = [];
  bool _nearbyOnly = false;

  // Landmark features
  String? _faceShape;
  String? _noseLengthType;
  String? _eyeColor;
  String? _mouthWidthType;
  String? _eyebrowDistance;
  String? _lipFullness;
  String? _eyeOpenness;
  String? _foreheadHeight;

  final TextEditingController _hometownController = TextEditingController();
  final TextEditingController _jobController = TextEditingController();
  final TextEditingController _educationController = TextEditingController();
  List<SearchFieldListItem<String>> _citySuggestions = [];

  bool _isLoading = false;
  bool _isSaving = false;
  bool _hasActiveFilters = false;

  @override
  void initState() {
    super.initState();
    _hometownController.addListener(_onCitySearch);
    _loadUserFilters();
  }

  @override
  void dispose() {
    _hometownController.removeListener(_onCitySearch);
    _hometownController.dispose();
    _jobController.dispose();
    _educationController.dispose();
    super.dispose();
  }

  void _onCitySearch() async {
    final query = _hometownController.text;
    if (query.isEmpty) {
      setState(() => _citySuggestions = []);
      return;
    }

    try {
      final response = await ApiService().get(
        '${AppConstants.placesApiEndpoint}?input=$query',
      );
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final predictions = data['predictions'] as List;
        setState(() {
          _citySuggestions =
              predictions
                  .map((city) => SearchFieldListItem<String>(city as String))
                  .toList();
        });
      }
    } catch (e) {
      // Handle error silently
      debugPrint('City search error: $e');
    }
  }

  Future<void> _loadUserFilters() async {
    setState(() => _isLoading = true);

    try {
      final response = await FilterApiService().getUserFilters();
      debugPrint('Filter API Response: $response');

      // Check if response has data (either direct data or wrapped in success/data)
      if (response.isNotEmpty && response['_id'] != null) {
        // Direct response format
        debugPrint('Applying filters to UI: $response');
        _applyFiltersToUI(response);
      } else if (response['success'] == true && response['data'] != null) {
        // Wrapped response format
        final filters = response['data'] as Map<String, dynamic>;
        debugPrint('Applying filters to UI: $filters');
        _applyFiltersToUI(filters);
      } else {
        debugPrint(
          'No filters found or API returned error: ${response['message']}',
        );
      }
    } catch (e) {
      debugPrint('Error loading filters: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Failed to load filters')));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _applyFiltersToUI(Map<String, dynamic> filters) {
    setState(() {
      _selectedGender = filters['gender'];
      debugPrint('Setting gender: $_selectedGender');

      // Handle age range - check both formats
      if (filters['ageRange'] != null) {
        final ageRange = filters['ageRange'] as Map<String, dynamic>;
        if (ageRange['min'] != null && ageRange['max'] != null) {
          _ageRange = RangeValues(
            ageRange['min'].toDouble(),
            ageRange['max'].toDouble(),
          );
          debugPrint(
            'Setting age range: ${_ageRange.start} - ${_ageRange.end}',
          );
        }
      } else if (filters['ageMin'] != null && filters['ageMax'] != null) {
        _ageRange = RangeValues(
          filters['ageMin'].toDouble(),
          filters['ageMax'].toDouble(),
        );
        debugPrint('Setting age range: ${_ageRange.start} - ${_ageRange.end}');
      }

      // Handle distance range
      if (filters['distanceRange'] != null) {
        final distanceRange = filters['distanceRange'] as Map<String, dynamic>;
        if (distanceRange['min'] != null && distanceRange['max'] != null) {
          _distanceRange = RangeValues(
            distanceRange['min'].toDouble(),
            distanceRange['max'].toDouble(),
          );
          debugPrint(
            'Setting distance range: ${_distanceRange.start} - ${_distanceRange.end}',
          );
        }
      } else if (filters['distanceMin'] != null &&
          filters['distanceMax'] != null) {
        _distanceRange = RangeValues(
          filters['distanceMin'].toDouble(),
          filters['distanceMax'].toDouble(),
        );
        debugPrint(
          'Setting distance range: ${_distanceRange.start} - ${_distanceRange.end}',
        );
      }

      // Handle height range
      if (filters['heightRange'] != null) {
        final heightRange = filters['heightRange'] as Map<String, dynamic>;
        if (heightRange['min'] != null && heightRange['max'] != null) {
          _heightRange = RangeValues(
            heightRange['min'].toDouble(),
            heightRange['max'].toDouble(),
          );
          debugPrint(
            'Setting height range: ${_heightRange.start} - ${_heightRange.end}',
          );
        }
      } else if (filters['heightMin'] != null && filters['heightMax'] != null) {
        _heightRange = RangeValues(
          filters['heightMin'].toDouble(),
          filters['heightMax'].toDouble(),
        );
        debugPrint(
          'Setting height range: ${_heightRange.start} - ${_heightRange.end}',
        );
      }

      // Handle weight range
      if (filters['weightRange'] != null) {
        final weightRange = filters['weightRange'] as Map<String, dynamic>;
        if (weightRange['min'] != null && weightRange['max'] != null) {
          _weightRange = RangeValues(
            weightRange['min'].toDouble(),
            weightRange['max'].toDouble(),
          );
          debugPrint(
            'Setting weight range: ${_weightRange.start} - ${_weightRange.end}',
          );
        }
      } else if (filters['weightMin'] != null && filters['weightMax'] != null) {
        _weightRange = RangeValues(
          filters['weightMin'].toDouble(),
          filters['weightMax'].toDouble(),
        );
        debugPrint(
          'Setting weight range: ${_weightRange.start} - ${_weightRange.end}',
        );
      }

      _selectedHometown = filters['hometown'];
      _selectedJob = filters['job'];
      _selectedEducation = filters['education'];
      _selectedExercise = filters['exercise'];
      _selectedDrinking = filters['drinking'];
      _selectedSmoking = filters['smoking'];
      _selectedLookingFor = filters['lookingFor'];
      _selectedKids = filters['kids'];
      _selectedZodiac = filters['zodiac'];
      _selectedReligion = filters['religion'];
      
      // Debug: Check if values exist in options
      if (_selectedExercise != null && !FilterOptions.exerciseOptions.contains(_selectedExercise)) {
        debugPrint('WARNING: Exercise value "$_selectedExercise" not in options: ${FilterOptions.exerciseOptions}');
        _selectedExercise = null;
      }
      if (_selectedDrinking != null && !FilterOptions.drinkingOptions.contains(_selectedDrinking)) {
        debugPrint('WARNING: Drinking value "$_selectedDrinking" not in options: ${FilterOptions.drinkingOptions}');
        _selectedDrinking = null;
      }
      if (_selectedSmoking != null && !FilterOptions.smokingOptions.contains(_selectedSmoking)) {
        debugPrint('WARNING: Smoking value "$_selectedSmoking" not in options: ${FilterOptions.smokingOptions}');
        _selectedSmoking = null;
      }
      _nearbyOnly = filters['nearbyOnly'] ?? false;

      debugPrint(
        'Setting lifestyle filters - Exercise: $_selectedExercise, Drinking: $_selectedDrinking, Smoking: $_selectedSmoking',
      );

      if (filters['interests'] != null) {
        _selectedInterests = List<String>.from(filters['interests']);
        debugPrint('Setting interests: $_selectedInterests');
      }

      // Landmark features
      _faceShape = filters['faceShape'];
      _noseLengthType = filters['noseLengthType'];
      _eyeColor = filters['eyeColor'];
      _mouthWidthType = filters['mouthWidthType'];
      _eyebrowDistance = filters['eyebrowDistance'];
      _lipFullness = filters['lipFullness'];
      _eyeOpenness = filters['eyeOpenness'];
      _foreheadHeight = filters['foreheadHeight'];

      debugPrint(
        'Setting landmark features - Face: $_faceShape, Eyes: $_eyeColor, Nose: $_noseLengthType',
      );

      if (_selectedHometown != null) {
        _hometownController.text = _selectedHometown!;
        debugPrint('Setting hometown controller: ${_hometownController.text}');
      }

      _checkActiveFilters();
    });
  }

  void _checkActiveFilters() {
    _hasActiveFilters =
        _selectedGender != null ||
        _ageRange != const RangeValues(18, 40) ||
        _distanceRange != const RangeValues(1, 50) ||
        _heightRange != const RangeValues(140, 200) ||
        _weightRange != const RangeValues(40, 120) ||
        _selectedHometown != null ||
        _selectedJob != null ||
        _selectedEducation != null ||
        _selectedExercise != null ||
        _selectedDrinking != null ||
        _selectedSmoking != null ||
        _selectedLookingFor != null ||
        _selectedKids != null ||
        _selectedZodiac != null ||
        _selectedReligion != null ||
        _selectedInterests.isNotEmpty ||
        _nearbyOnly ||
        _faceShape != null ||
        _noseLengthType != null ||
        _eyeColor != null ||
        _mouthWidthType != null ||
        _eyebrowDistance != null ||
        _lipFullness != null ||
        _eyeOpenness != null ||
        _foreheadHeight != null;

    debugPrint('Has active filters: $_hasActiveFilters');
  }

  Future<void> _saveFilters() async {
    setState(() => _isSaving = true);

    try {
      final filters = {
        'gender': _selectedGender,
        'ageMin': _ageRange.start.round(),
        'ageMax': _ageRange.end.round(),
        'distanceMin': _distanceRange.start.round(),
        'distanceMax': _distanceRange.end.round(),
        'heightMin': _heightRange.start.round(),
        'heightMax': _heightRange.end.round(),
        'weightMin': _weightRange.start.round(),
        'weightMax': _weightRange.end.round(),
        'hometown':
            _hometownController.text.isNotEmpty
                ? _hometownController.text
                : null,
        'job': _selectedJob,
        'education': _selectedEducation,
        'exercise': _selectedExercise,
        'drinking': _selectedDrinking,
        'smoking': _selectedSmoking,
        'lookingFor': _selectedLookingFor,
        'kids': _selectedKids,
        'zodiac': _selectedZodiac,
        'religion': _selectedReligion,
        'interests': _selectedInterests,
        'nearbyOnly': _nearbyOnly,
        // Landmark features
        'faceShape': _faceShape,
        'noseLengthType': _noseLengthType,
        'eyeColor': _eyeColor,
        'mouthWidthType': _mouthWidthType,
        'eyebrowDistance': _eyebrowDistance,
        'lipFullness': _lipFullness,
        'eyeOpenness': _eyeOpenness,
        'foreheadHeight': _foreheadHeight,
      };

      final response = await FilterApiService().createOrUpdateFilters(filters);
      debugPrint('Save filters response: $response');

      // Handle both response formats - direct response or wrapped in success
      bool isSuccess =
          response['success'] == true ||
          (response.containsKey('_id') && response['_id'] != null);

      debugPrint('Is success: $isSuccess');

      if (isSuccess) {
        if (mounted) {
          debugPrint('Navigating back to home screen...');
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Filters saved successfully')),
          );
          // Simply pop back to the previous screen (home screen)
          Navigator.of(context).pop(true);
        }
      } else {
        debugPrint('Save failed, response: $response');
        throw Exception(response['message'] ?? 'Failed to save filters');
      }
    } catch (e) {
      debugPrint('Error saving filters: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to save filters: ${e.toString()}')),
        );
        // Even if save fails, go back to previous screen
        Navigator.of(context).pop(false);
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _resetFilters() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Reset Filters'),
            content: const Text(
              'Are you sure you want to reset all filters to default values?',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: const Text('Cancel'),
              ),
              TextButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text('Reset'),
              ),
            ],
          ),
    );

    if (confirmed != true) return;

    try {
      await FilterApiService().deleteUserFilters();

      // Reset UI to defaults
      setState(() {
        _selectedGender = null;
        _ageRange = const RangeValues(18, 40);
        _distanceRange = const RangeValues(1, 50);
        _heightRange = const RangeValues(140, 200);
        _weightRange = const RangeValues(40, 120);
        _selectedHometown = null;
        _selectedJob = null;
        _selectedEducation = null;
        _selectedExercise = null;
        _selectedDrinking = null;
        _selectedSmoking = null;
        _selectedLookingFor = null;
        _selectedKids = null;
        _selectedZodiac = null;
        _selectedReligion = null;
        _selectedInterests = [];
        _nearbyOnly = false;

        // Reset landmark features
        _faceShape = null;
        _noseLengthType = null;
        _eyeColor = null;
        _mouthWidthType = null;
        _eyebrowDistance = null;
        _lipFullness = null;
        _eyeOpenness = null;
        _foreheadHeight = null;

        _hometownController.clear();
      });

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Filters reset successfully')),
        );
      }
    } catch (e) {
      debugPrint('Error resetting filters: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to reset filters')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Text('Filters'),
            if (_hasActiveFilters) ...[
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'Active',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ],
        ),
        backgroundColor: themeManager.primaryColor,
        elevation: 0,
        actions: [
          TextButton(
            onPressed: _isLoading || _isSaving ? null : _resetFilters,
            child: const Text('Reset', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.all(
                        AppConstants.defaultPadding,
                      ),
                      children: [
                        if (_hasActiveFilters) ...[
                          _buildActiveFiltersSummary(themeManager),
                          const SizedBox(height: 24),
                        ],
                        _buildBasicFilters(themeManager),
                        const SizedBox(height: 24),
                        _buildLifestyleFilters(themeManager),
                        const SizedBox(height: 24),
                        _buildInterestsSection(themeManager),
                        const SizedBox(height: 24),
                        _buildLandmarkFeatures(themeManager),
                        const SizedBox(height: 32),
                      ],
                    ),
                  ),
                  _buildApplyButton(),
                ],
              ),
    );
  }

  Widget _buildBasicFilters(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Basic Filters',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: themeManager.primaryColor,
          ),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Gender',
          options: FilterOptions.genderOptions,
          value: _selectedGender,
          onChanged:
              (val) => setState(() {
                _selectedGender = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomRangeSlider(
          label: 'Age',
          values: _ageRange,
          min: AppConstants.minAge,
          max: AppConstants.maxAge,
          onChanged:
              (range) => setState(() {
                _ageRange = range;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: CustomRangeSlider(
                label: 'Distance',
                values: _distanceRange,
                min: AppConstants.minDistance,
                max: AppConstants.maxDistance,
                unit: ' km',
                onChanged:
                    (range) => setState(() {
                      _distanceRange = range;
                      _checkActiveFilters();
                    }),
              ),
            ),
            const SizedBox(width: 16),
            Column(
              children: [
                const Text('Nearby Only'),
                Switch(
                  value: _nearbyOnly,
                  onChanged:
                      (val) => setState(() {
                        _nearbyOnly = val;
                        _checkActiveFilters();
                      }),
                  activeColor: themeManager.primaryColor,
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 16),
        CustomRangeSlider(
          label: 'Height',
          values: _heightRange,
          min: AppConstants.minHeight,
          max: AppConstants.maxHeight,
          unit: ' cm',
          onChanged:
              (range) => setState(() {
                _heightRange = range;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomRangeSlider(
          label: 'Weight',
          values: _weightRange,
          min: AppConstants.minWeight,
          max: AppConstants.maxWeight,
          unit: ' kg',
          onChanged:
              (range) => setState(() {
                _weightRange = range;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        _buildHometownSearch(themeManager),
      ],
    );
  }

  Widget _buildLifestyleFilters(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Lifestyle',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: themeManager.primaryColor,
          ),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Exercise',
          options: FilterOptions.exerciseOptions,
          value: _selectedExercise,
          onChanged:
              (val) => setState(() {
                _selectedExercise = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Drinking',
          options: FilterOptions.drinkingOptions,
          value: _selectedDrinking,
          onChanged:
              (val) => setState(() {
                _selectedDrinking = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Smoking',
          options: FilterOptions.smokingOptions,
          value: _selectedSmoking,
          onChanged:
              (val) => setState(() {
                _selectedSmoking = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Looking For',
          options: FilterOptions.lookingForOptions,
          value: _selectedLookingFor,
          onChanged:
              (val) => setState(() {
                _selectedLookingFor = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Kids',
          options: FilterOptions.kidsOptions,
          value: _selectedKids,
          onChanged:
              (val) => setState(() {
                _selectedKids = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Zodiac',
          options: FilterOptions.zodiacOptions,
          value: _selectedZodiac,
          onChanged:
              (val) => setState(() {
                _selectedZodiac = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Religion',
          options: FilterOptions.religionOptions,
          value: _selectedReligion,
          onChanged:
              (val) => setState(() {
                _selectedReligion = val;
                _checkActiveFilters();
              }),
        ),
      ],
    );
  }

  Widget _buildInterestsSection(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Interests',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: themeManager.primaryColor,
          ),
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children:
              FilterOptions.interestOptions.map((interest) {
                final selected = _selectedInterests.contains(interest);
                return FilterChip(
                  label: Text(interest),
                  selected: selected,
                  onSelected: (val) {
                    setState(() {
                      if (val) {
                        _selectedInterests.add(interest);
                      } else {
                        _selectedInterests.remove(interest);
                      }
                      _checkActiveFilters();
                    });
                  },
                  selectedColor: themeManager.primaryColor,
                  backgroundColor: themeManager.cardColor,
                  checkmarkColor: Colors.white,
                );
              }).toList(),
        ),
      ],
    );
  }

  Widget _buildLandmarkFeatures(ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Landmark Features',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.bold,
            color: themeManager.primaryColor,
          ),
        ),
        const SizedBox(height: 16),
        CustomDropdown(
          label: 'Face Shape',
          options: FilterOptions.faceShapeOptions,
          value: _faceShape,
          onChanged:
              (val) => setState(() {
                _faceShape = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Nose Length',
          options: FilterOptions.noseLengthOptions,
          value: _noseLengthType,
          onChanged:
              (val) => setState(() {
                _noseLengthType = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Eye Color',
          options: FilterOptions.eyeColorOptions,
          value: _eyeColor,
          onChanged:
              (val) => setState(() {
                _eyeColor = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Mouth Width',
          options: FilterOptions.mouthWidthOptions,
          value: _mouthWidthType,
          onChanged:
              (val) => setState(() {
                _mouthWidthType = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Eyebrow Distance',
          options: FilterOptions.eyebrowDistanceOptions,
          value: _eyebrowDistance,
          onChanged:
              (val) => setState(() {
                _eyebrowDistance = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Lip Fullness',
          options: FilterOptions.lipFullnessOptions,
          value: _lipFullness,
          onChanged:
              (val) => setState(() {
                _lipFullness = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Eye Openness',
          options: FilterOptions.eyeOpennessOptions,
          value: _eyeOpenness,
          onChanged:
              (val) => setState(() {
                _eyeOpenness = val;
                _checkActiveFilters();
              }),
        ),
        const SizedBox(height: 12),
        CustomDropdown(
          label: 'Forehead Height',
          options: FilterOptions.foreheadHeightOptions,
          value: _foreheadHeight,
          onChanged:
              (val) => setState(() {
                _foreheadHeight = val;
                _checkActiveFilters();
              }),
        ),
      ],
    );
  }

  Widget _buildHometownSearch(ThemeManager themeManager) {
    return SearchField<String>(
      controller: _hometownController,
      suggestions: _citySuggestions,
      suggestionState: Suggestion.expand,
      textInputAction: TextInputAction.next,
      hint: 'Search Home Town',
      searchInputDecoration: InputDecoration(
        labelText: 'Home Town',
        prefixIcon: const Icon(Icons.location_city),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
          borderSide: BorderSide(
            color: themeManager.primaryColor.withValues(alpha: 0.2),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
          borderSide: BorderSide(color: themeManager.primaryColor, width: 2),
        ),
        fillColor: themeManager.cardColor,
        filled: true,
        labelStyle: TextStyle(
          color: themeManager.textColor.withValues(alpha: 0.7),
        ),
      ),
      maxSuggestionsInViewPort: 5,
      itemHeight: 50,
      onSuggestionTap: (item) {
        setState(() {
          _hometownController.text = item.searchKey;
          _citySuggestions = [];
        });
        FocusScope.of(context).unfocus();
      },
      suggestionsDecoration: SuggestionDecoration(
        color: themeManager.cardColor,
        borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
        border: Border.all(
          color: themeManager.primaryColor.withValues(alpha: 0.2),
        ),
      ),
    );
  }

  Widget _buildActiveFiltersSummary(ThemeManager themeManager) {
    List<String> activeFilters = [];

    if (_selectedGender != null) activeFilters.add('Gender: $_selectedGender');
    if (_ageRange != const RangeValues(18, 40)) {
      activeFilters.add(
        'Age: ${_ageRange.start.round()}-${_ageRange.end.round()}',
      );
    }
    if (_distanceRange != const RangeValues(1, 50)) {
      activeFilters.add(
        'Distance: ${_distanceRange.start.round()}-${_distanceRange.end.round()}km',
      );
    }
    if (_heightRange != const RangeValues(140, 200)) {
      activeFilters.add(
        'Height: ${_heightRange.start.round()}-${_heightRange.end.round()}cm',
      );
    }
    if (_weightRange != const RangeValues(40, 120)) {
      activeFilters.add(
        'Weight: ${_weightRange.start.round()}-${_weightRange.end.round()}kg',
      );
    }
    if (_selectedHometown != null)
      activeFilters.add('Hometown: $_selectedHometown');
    if (_selectedExercise != null)
      activeFilters.add('Exercise: $_selectedExercise');
    if (_selectedDrinking != null)
      activeFilters.add('Drinking: $_selectedDrinking');
    if (_selectedSmoking != null)
      activeFilters.add('Smoking: $_selectedSmoking');
    if (_selectedLookingFor != null)
      activeFilters.add('Looking for: $_selectedLookingFor');
    if (_selectedKids != null) activeFilters.add('Kids: $_selectedKids');
    if (_selectedZodiac != null) activeFilters.add('Zodiac: $_selectedZodiac');
    if (_selectedReligion != null)
      activeFilters.add('Religion: $_selectedReligion');
    if (_selectedInterests.isNotEmpty) {
      activeFilters.add(
        'Interests: ${_selectedInterests.take(3).join(', ')}${_selectedInterests.length > 3 ? '...' : ''}',
      );
    }
    if (_nearbyOnly) activeFilters.add('Nearby Only');

    // Landmark features
    if (_faceShape != null) activeFilters.add('Face: $_faceShape');
    if (_eyeColor != null) activeFilters.add('Eyes: $_eyeColor');
    if (_noseLengthType != null) activeFilters.add('Nose: $_noseLengthType');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.primaryColor.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(AppConstants.cardBorderRadius),
        border: Border.all(
          color: themeManager.primaryColor.withValues(alpha: 0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.filter_list,
                color: themeManager.primaryColor,
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                'Active Filters (${activeFilters.length})',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children:
                activeFilters
                    .map(
                      (filter) => Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: themeManager.primaryColor.withValues(
                            alpha: 0.1,
                          ),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: themeManager.primaryColor.withValues(
                              alpha: 0.3,
                            ),
                          ),
                        ),
                        child: Text(
                          filter,
                          style: TextStyle(
                            fontSize: 12,
                            color: themeManager.textColor,
                          ),
                        ),
                      ),
                    )
                    .toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildApplyButton() {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(AppConstants.defaultPadding),
        child: Column(
          children: [
            CustomButton(
              text: _isSaving ? 'Saving...' : 'Apply Filters',
              onPressed: _isSaving ? null : _saveFilters,
            ),
            const SizedBox(height: 8),
            // Test button to verify navigation works
            TextButton(
              onPressed: () {
                debugPrint('Test navigation button pressed');
                Navigator.of(context).pop(true);
              },
              child: const Text('Test Navigation (Debug)'),
            ),
          ],
        ),
      ),
    );
  }
}
