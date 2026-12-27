import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:searchfield/searchfield.dart';

import '../../core/constants/app_constants.dart';
import '../../core/constants/filter_options.dart';
import '../../core/services/api_service.dart';
import '../../core/services/filter/filter_api_service.dart';
import '../../shared/widgets/custom_dropdown.dart';
import '../../shared/widgets/custom_range_slider.dart';
import '../../shared/widgets/modern/modern_app_bar.dart';
import '../../shared/widgets/modern/modern_card.dart';
import '../../shared/widgets/modern/modern_button.dart';
import '../../core/theme/theme_manager.dart';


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
      if (_selectedExercise != null &&
          !FilterOptions.exerciseOptions.contains(_selectedExercise)) {
        debugPrint(
          'WARNING: Exercise value "$_selectedExercise" not in options: ${FilterOptions.exerciseOptions}',
        );
        _selectedExercise = null;
      }
      if (_selectedDrinking != null &&
          !FilterOptions.drinkingOptions.contains(_selectedDrinking)) {
        debugPrint(
          'WARNING: Drinking value "$_selectedDrinking" not in options: ${FilterOptions.drinkingOptions}',
        );
        _selectedDrinking = null;
      }
      if (_selectedSmoking != null &&
          !FilterOptions.smokingOptions.contains(_selectedSmoking)) {
        debugPrint(
          'WARNING: Smoking value "$_selectedSmoking" not in options: ${FilterOptions.smokingOptions}',
        );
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

      if (_selectedJob != null) {
        _jobController.text = _selectedJob!;
        debugPrint('Setting job controller: ${_jobController.text}');
      }

      if (_selectedEducation != null) {
        _educationController.text = _selectedEducation!;
        debugPrint(
          'Setting education controller: ${_educationController.text}',
        );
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
        'job': _jobController.text.isNotEmpty ? _jobController.text : null,
        'education':
            _educationController.text.isNotEmpty
                ? _educationController.text
                : null,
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
    final themeManager = Provider.of<ThemeManager>(context, listen: false);

    final confirmed = await showDialog<bool>(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: themeManager.cardColor,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
            ),
            title: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(Icons.refresh, color: Colors.orange, size: 24),
                ),
                const SizedBox(width: 12),
                Text(
                  'Reset Filters',
                  style: TextStyle(
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            content: Text(
              'Are you sure you want to reset all filters to default values? This action cannot be undone.',
              style: TextStyle(
                color:
                    themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                fontSize: 16,
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: Text(
                  'Cancel',
                  style: TextStyle(
                    color:
                        themeManager
                            .currentThemeData
                            .colorScheme
                            .onSurfaceVariant,
                  ),
                ),
              ),
              ElevatedButton(
                onPressed: () => Navigator.pop(context, true),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.orange,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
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
        _jobController.clear();
        _educationController.clear();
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
      appBar: ModernAppBar(
        title: 'Filters ${_hasActiveFilters ? '(Active)' : ''}',
        showGradient: true,
        actions: [
          IconButton(
            onPressed: _isLoading || _isSaving ? null : _resetFilters,
            icon: const Icon(Icons.refresh),
            tooltip: 'Reset Filters',
          ),
        ],
      ),
      body:
          _isLoading
              ? Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      themeManager.primaryColor.withOpacity(0.1),
                      themeManager.currentThemeData.colorScheme.surface,
                    ],
                  ),
                ),
                child: Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          color: themeManager.cardColor,
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: [
                            BoxShadow(
                              color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
                              blurRadius: 20,
                              offset: const Offset(0, 10),
                            ),
                          ],
                        ),
                        child: Column(
                          children: [
                            CircularProgressIndicator(
                              color: themeManager.primaryColor,
                              strokeWidth: 3,
                            ),
                            const SizedBox(height: 20),
                            Text(
                              'Loading your filters...',
                              style: TextStyle(
                                color:
                                    themeManager
                                        .currentThemeData
                                        .colorScheme
                                        .onSurface,
                                fontSize: 16,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              )
              : Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.all(16),
                      physics: const BouncingScrollPhysics(),
                      children: [
                        // Welcome message for first-time users
                        if (!_hasActiveFilters) ...[
                          _buildWelcomeCard(themeManager),
                          const SizedBox(height: 20),
                        ],

                        // Active filters summary
                        if (_hasActiveFilters) ...[
                          _buildModernActiveFiltersSummary(themeManager),
                          const SizedBox(height: 20),
                        ],

                        _buildModernBasicFilters(themeManager),
                        const SizedBox(height: 20),
                        _buildModernLifestyleFilters(themeManager),
                        const SizedBox(height: 20),
                        _buildModernInterestsSection(themeManager),
                        const SizedBox(height: 20),
                        _buildModernLandmarkFeatures(themeManager),
                        const SizedBox(
                          height: 100,
                        ), // Space for floating button
                      ],
                    ),
                  ),
                ],
              ),
      floatingActionButton: _buildModernApplyButton(themeManager),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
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

  Widget _buildJobEducationFields(ThemeManager themeManager) {
    return Row(
      children: [
        Expanded(
          child: TextFormField(
            controller: _jobController,
            decoration: InputDecoration(
              labelText: 'Job/Profession',
              prefixIcon: const Icon(Icons.work),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(
                  AppConstants.cardBorderRadius,
                ),
                borderSide: BorderSide(
                  color: themeManager.primaryColor.withValues(alpha: 0.2),
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(
                  AppConstants.cardBorderRadius,
                ),
                borderSide: BorderSide(
                  color: themeManager.primaryColor,
                  width: 2,
                ),
              ),
              fillColor: themeManager.cardColor,
              filled: true,
              labelStyle: TextStyle(
                color: themeManager.textColor.withValues(alpha: 0.7),
              ),
            ),
            onChanged: (value) {
              setState(() {
                _selectedJob = value.isEmpty ? null : value;
                _checkActiveFilters();
              });
            },
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: TextFormField(
            controller: _educationController,
            decoration: InputDecoration(
              labelText: 'Education',
              prefixIcon: const Icon(Icons.school),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(
                  AppConstants.cardBorderRadius,
                ),
                borderSide: BorderSide(
                  color: themeManager.primaryColor.withValues(alpha: 0.2),
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(
                  AppConstants.cardBorderRadius,
                ),
                borderSide: BorderSide(
                  color: themeManager.primaryColor,
                  width: 2,
                ),
              ),
              fillColor: themeManager.cardColor,
              filled: true,
              labelStyle: TextStyle(
                color: themeManager.textColor.withValues(alpha: 0.7),
              ),
            ),
            onChanged: (value) {
              setState(() {
                _selectedEducation = value.isEmpty ? null : value;
                _checkActiveFilters();
              });
            },
          ),
        ),
      ],
    );
  }

  Widget _buildWelcomeCard(ThemeManager themeManager) {
    return ModernCard(
      showGradient: true,
      gradientColors: [
        themeManager.primaryColor.withOpacity(0.15),
        themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.1),
      ],
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(50),
            ),
            child: Icon(Icons.tune, color: themeManager.primaryColor, size: 32),
          ),
          const SizedBox(height: 16),
          Text(
            'Customize Your Experience',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: themeManager.primaryColor,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(
            'Set your preferences below to find exactly who you\'re looking for. The more specific you are, the better your matches will be!',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              height: 1.4,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: themeManager.primaryColor.withOpacity(0.3),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.lightbulb_outline,
                  color: themeManager.primaryColor,
                  size: 16,
                ),
                const SizedBox(width: 6),
                Text(
                  'Tip: You can always change these later',
                  style: TextStyle(
                    fontSize: 12,
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernActiveFiltersSummary(ThemeManager themeManager) {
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
    if (_selectedHometown != null) {
      activeFilters.add('Hometown: $_selectedHometown');
    }
    if (_selectedJob != null) activeFilters.add('Job: $_selectedJob');
    if (_selectedEducation != null) {
      activeFilters.add('Education: $_selectedEducation');
    }
    if (_selectedExercise != null) {
      activeFilters.add('Exercise: $_selectedExercise');
    }
    if (_selectedDrinking != null) {
      activeFilters.add('Drinking: $_selectedDrinking');
    }
    if (_selectedSmoking != null) {
      activeFilters.add('Smoking: $_selectedSmoking');
    }
    if (_selectedLookingFor != null) {
      activeFilters.add('Looking for: $_selectedLookingFor');
    }
    if (_selectedKids != null) activeFilters.add('Kids: $_selectedKids');
    if (_selectedZodiac != null) activeFilters.add('Zodiac: $_selectedZodiac');
    if (_selectedReligion != null) {
      activeFilters.add('Religion: $_selectedReligion');
    }
    if (_selectedInterests.isNotEmpty) {
      activeFilters.add('${_selectedInterests.length} interests');
    }
    if (_nearbyOnly) activeFilters.add('Nearby Only');

    // Landmark features
    if (_faceShape != null) activeFilters.add('Face: $_faceShape');
    if (_eyeColor != null) activeFilters.add('Eyes: $_eyeColor');
    if (_noseLengthType != null) activeFilters.add('Nose: $_noseLengthType');

    return ModernCard(
      showGradient: true,
      gradientColors: [
        themeManager.primaryColor.withOpacity(0.1),
        themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.05),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  Icons.filter_list,
                  color: themeManager.primaryColor,
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              Text(
                'Active Filters (${activeFilters.length})',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          if (activeFilters.isNotEmpty) ...[
            const SizedBox(height: 16),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children:
                  activeFilters.map((filter) {
                    return Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: themeManager.primaryColor.withOpacity(0.3),
                        ),
                      ),
                      child: Text(
                        filter,
                        style: TextStyle(
                          fontSize: 12,
                          color:
                              themeManager
                                  .currentThemeData
                                  .colorScheme
                                  .onSurface,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    );
                  }).toList(),
            ),
          ] else ...[
            const SizedBox(height: 12),
            Text(
              'No filters applied yet. Set your preferences below.',
              style: TextStyle(
                fontSize: 14,
                color:
                    themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                fontStyle: FontStyle.italic,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildModernBasicFilters(ThemeManager themeManager) {
    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Basic Filters', Icons.tune, themeManager),
          const SizedBox(height: 20),
          CustomDropdown(
            label: 'Gender',
            options: FilterOptions.genderOptions,
            value: _selectedGender,
            icon: Icons.person,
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
          CustomRangeSlider(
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
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.currentThemeData.colorScheme.surface,
              borderRadius: BorderRadius.circular(
                AppConstants.cardBorderRadius,
              ),
              border: Border.all(
                color: themeManager.currentThemeData.colorScheme.outline
                    .withOpacity(0.2),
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
                      color:
                          themeManager.currentThemeData.colorScheme.onSurface,
                    ),
                  ),
                ),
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
          const SizedBox(height: 16),
          _buildJobEducationFields(themeManager),
        ],
      ),
    );
  }

  Widget _buildModernLifestyleFilters(ThemeManager themeManager) {
    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader('Lifestyle', Icons.favorite, themeManager),
          const SizedBox(height: 20),
          _buildLifestyleGrid(themeManager),
        ],
      ),
    );
  }

  Widget _buildLifestyleGrid(ThemeManager themeManager) {
    final lifestyleOptions = [
      {
        'label': 'Exercise',
        'options': FilterOptions.exerciseOptions,
        'value': _selectedExercise,
        'icon': Icons.fitness_center,
      },
      {
        'label': 'Drinking',
        'options': FilterOptions.drinkingOptions,
        'value': _selectedDrinking,
        'icon': Icons.local_bar,
      },
      {
        'label': 'Smoking',
        'options': FilterOptions.smokingOptions,
        'value': _selectedSmoking,
        'icon': Icons.smoking_rooms,
      },
      {
        'label': 'Looking For',
        'options': FilterOptions.lookingForOptions,
        'value': _selectedLookingFor,
        'icon': Icons.search,
      },
      {
        'label': 'Kids',
        'options': FilterOptions.kidsOptions,
        'value': _selectedKids,
        'icon': Icons.child_care,
      },
      {
        'label': 'Zodiac',
        'options': FilterOptions.zodiacOptions,
        'value': _selectedZodiac,
        'icon': Icons.star_outline,
      },
      {
        'label': 'Religion',
        'options': FilterOptions.religionOptions,
        'value': _selectedReligion,
        'icon': Icons.church,
      },
    ];

    return Column(
      children:
          lifestyleOptions.map((option) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: CustomDropdown(
                label: option['label'] as String,
                options: option['options'] as List<String>,
                value: option['value'] as String?,
                icon: option['icon'] as IconData,
                onChanged: (String? newValue) {
                  setState(() {
                    switch (option['label']) {
                      case 'Exercise':
                        _selectedExercise = newValue;
                        break;
                      case 'Drinking':
                        _selectedDrinking = newValue;
                        break;
                      case 'Smoking':
                        _selectedSmoking = newValue;
                        break;
                      case 'Looking For':
                        _selectedLookingFor = newValue;
                        break;
                      case 'Kids':
                        _selectedKids = newValue;
                        break;
                      case 'Zodiac':
                        _selectedZodiac = newValue;
                        break;
                      case 'Religion':
                        _selectedReligion = newValue;
                        break;
                    }
                    _checkActiveFilters();
                  });
                },
              ),
            );
          }).toList(),
    );
  }

  Widget _buildModernInterestsSection(ThemeManager themeManager) {
    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            'Interests',
            Icons.favorite_outline,
            themeManager,
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: themeManager.primaryColor.withOpacity(0.2),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.info_outline,
                  color: themeManager.primaryColor,
                  size: 20,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Tap to select interests that matter to you (${_selectedInterests.length} selected)',
                    style: TextStyle(
                      fontSize: 14,
                      color:
                          themeManager.currentThemeData.colorScheme.onSurface,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children:
                FilterOptions.interestOptions.map((interest) {
                  final selected = _selectedInterests.contains(interest);
                  return GestureDetector(
                    onTap: () {
                      setState(() {
                        if (selected) {
                          _selectedInterests.remove(interest);
                        } else {
                          _selectedInterests.add(interest);
                        }
                        _checkActiveFilters();
                      });
                    },
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 18,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        gradient:
                            selected
                                ? LinearGradient(
                                  colors: [
                                    themeManager.primaryColor,
                                    themeManager.primaryColor.withOpacity(0.8),
                                  ],
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                )
                                : null,
                        color:
                            selected
                                ? null
                                : themeManager
                                    .currentThemeData
                                    .colorScheme
                                    .surface,
                        borderRadius: BorderRadius.circular(25),
                        border: Border.all(
                          color:
                              selected
                                  ? themeManager.primaryColor
                                  : themeManager
                                      .currentThemeData
                                      .colorScheme
                                      .outline
                                      .withOpacity(0.3),
                          width: selected ? 2 : 1,
                        ),
                        boxShadow:
                            selected
                                ? [
                                  BoxShadow(
                                    color: themeManager.primaryColor
                                        .withOpacity(0.4),
                                    blurRadius: 12,
                                    offset: const Offset(0, 4),
                                  ),
                                ]
                                : [
                                  BoxShadow(
                                    color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.05),
                                    blurRadius: 4,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (selected) ...[
                            Icon(
                              Icons.check_circle,
                              color: Colors.white,
                              size: 16,
                            ),
                            const SizedBox(width: 6),
                          ],
                          Text(
                            interest,
                            style: TextStyle(
                              color:
                                  selected
                                      ? Colors.white
                                      : themeManager
                                          .currentThemeData
                                          .colorScheme
                                          .onSurface,
                              fontSize: 14,
                              fontWeight:
                                  selected ? FontWeight.w600 : FontWeight.w500,
                            ),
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

  Widget _buildModernLandmarkFeatures(ThemeManager themeManager) {
    return ModernCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            'Appearance Preferences',
            Icons.face,
            themeManager,
          ),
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

  Widget _buildLandmarkGrid(ThemeManager themeManager) {
    final landmarkOptions = [
      {
        'label': 'Face Shape',
        'options': FilterOptions.faceShapeOptions,
        'value': _faceShape,
        'icon': Icons.face,
      },
      {
        'label': 'Eye Color',
        'options': FilterOptions.eyeColorOptions,
        'value': _eyeColor,
        'icon': Icons.visibility,
      },
      {
        'label': 'Nose Length',
        'options': FilterOptions.noseLengthOptions,
        'value': _noseLengthType,
        'icon': Icons.face_retouching_natural,
      },
      {
        'label': 'Mouth Width',
        'options': FilterOptions.mouthWidthOptions,
        'value': _mouthWidthType,
        'icon': Icons.sentiment_satisfied,
      },
      {
        'label': 'Eyebrow Distance',
        'options': FilterOptions.eyebrowDistanceOptions,
        'value': _eyebrowDistance,
        'icon': Icons.face_2,
      },
      {
        'label': 'Lip Fullness',
        'options': FilterOptions.lipFullnessOptions,
        'value': _lipFullness,
        'icon': Icons.favorite_border,
      },
      {
        'label': 'Eye Openness',
        'options': FilterOptions.eyeOpennessOptions,
        'value': _eyeOpenness,
        'icon': Icons.remove_red_eye,
      },
      {
        'label': 'Forehead Height',
        'options': FilterOptions.foreheadHeightOptions,
        'value': _foreheadHeight,
        'icon': Icons.face_3,
      },
    ];

    return Column(
      children:
          landmarkOptions.map((option) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: CustomDropdown(
                label: option['label'] as String,
                options: option['options'] as List<String>,
                value: option['value'] as String?,
                icon: option['icon'] as IconData,
                onChanged: (String? newValue) {
                  setState(() {
                    switch (option['label']) {
                      case 'Face Shape':
                        _faceShape = newValue;
                        break;
                      case 'Eye Color':
                        _eyeColor = newValue;
                        break;
                      case 'Nose Length':
                        _noseLengthType = newValue;
                        break;
                      case 'Mouth Width':
                        _mouthWidthType = newValue;
                        break;
                      case 'Eyebrow Distance':
                        _eyebrowDistance = newValue;
                        break;
                      case 'Lip Fullness':
                        _lipFullness = newValue;
                        break;
                      case 'Eye Openness':
                        _eyeOpenness = newValue;
                        break;
                      case 'Forehead Height':
                        _foreheadHeight = newValue;
                        break;
                    }
                    _checkActiveFilters();
                  });
                },
              ),
            );
          }).toList(),
    );
  }

  Widget _buildSectionHeader(
    String title,
    IconData icon,
    ThemeManager themeManager,
  ) {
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

  Widget _buildModernApplyButton(ThemeManager themeManager) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(horizontal: 20),
      child: ModernButton(
        text: _isSaving ? 'Saving Filters...' : 'Apply Filters',
        onPressed: _isSaving ? null : _saveFilters,
        style: ModernButtonStyle.gradient,
        size: ModernButtonSize.large,
        icon: _isSaving ? null : Icons.check,
        isFullWidth: true,
      ),
    );
  }
}
