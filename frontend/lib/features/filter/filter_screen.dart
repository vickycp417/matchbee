import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:searchfield/searchfield.dart';

import '../../core/constants/app_constants.dart';
import '../../core/constants/filter_options.dart';
import '../../core/services/api_service.dart';
import '../../core/services/filter/filter_api_service.dart';
import '../../core/services/ai/ai_suggestion_service.dart';
import '../../shared/models/ai/ai_suggestion_models.dart';
import '../../shared/widgets/ai/ai_suggestion_widgets.dart';

// Import the new components
import 'components/filter_basic_section.dart';
import 'components/filter_lifestyle_section.dart';
import 'components/filter_interests_section.dart';
import 'components/filter_appearance_section.dart';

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
  
  // AI suggestions
  final AISuggestionService _aiSuggestionService = AISuggestionService();
  List<AISuggestion> _aiSuggestions = [];
  bool _isLoadingSuggestions = false;
  final bool _showAISuggestions = false;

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
    _loadAISuggestions();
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
      debugPrint('City search error: $e');
    }
  }

  Future<void> _loadUserFilters() async {
    setState(() => _isLoading = true);

    try {
      final response = await FilterApiService().getUserFilters();
      debugPrint('Filter API Response: $response');

      // Check for errors
      if (response['error'] != null || response['success'] == false) {
        debugPrint('API Error: ${response['message'] ?? response['error']}');
        setState(() {
          _hasActiveFilters = false;
        });
        return;
      }

      // Handle encrypted response format - check for 'filter' key
      Map<String, dynamic>? filterData;
      
      if (response['filter'] != null) {
        // Response has 'filter' key (from decrypted data)
        filterData = response['filter'] as Map<String, dynamic>;
      } else if (response['_id'] != null) {
        // Response is the filter object directly
        filterData = response;
      } else if (response['data'] != null && response['data'] is Map) {
        // Response has 'data' key with filter object
        filterData = response['data'] as Map<String, dynamic>;
      }

      if (filterData != null && filterData.isNotEmpty) {
        debugPrint('Applying filters to UI: $filterData');
        _applyFiltersToUI(filterData);
        setState(() {
          _hasActiveFilters = _hasAnyActiveFilters(filterData!);
        });
      } else {
        debugPrint('No filters found - showing default state');
        setState(() {
          _hasActiveFilters = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading filters: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load filters: $e')),
        );
      }
      setState(() {
        _hasActiveFilters = false;
      });
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  /// Check if any filters are actively set (not default values)
  bool _hasAnyActiveFilters(Map<String, dynamic> filters) {
    // Check if any filter field has a non-default value
    if (filters['gender'] != null) return true;
    if (filters['interests'] != null && (filters['interests'] as List).isNotEmpty) return true;
    if (filters['lookingFor'] != null && (filters['lookingFor'] as List).isNotEmpty) return true;
    if (filters['exercise'] != null) return true;
    if (filters['drinking'] != null) return true;
    if (filters['smoking'] != null) return true;
    if (filters['kids'] != null) return true;
    if (filters['zodiac'] != null) return true;
    if (filters['religion'] != null) return true;
    if (filters['hometown'] != null) return true;
    if (filters['job'] != null) return true;
    if (filters['education'] != null) return true;
    if (filters['nearbyOnly'] == true) return true;
    
    // Check ranges for non-default values
    if (filters['ageRange'] != null) {
      final ageRange = filters['ageRange'] as Map<String, dynamic>;
      if ((ageRange['min'] ?? 18) != 18 || (ageRange['max'] ?? 40) != 40) return true;
    }
    if (filters['distanceRange'] != null) {
      final distRange = filters['distanceRange'] as Map<String, dynamic>;
      if ((distRange['min'] ?? 1) != 1 || (distRange['max'] ?? 50) != 50) return true;
    }
    
    return false;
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

  Future<void> _loadAISuggestions() async {
    try {
      setState(() => _isLoadingSuggestions = true);
      
      final suggestions = await _aiSuggestionService.getFilterSuggestions();
      
      if (mounted) {
        setState(() {
          _aiSuggestions = suggestions;
          _isLoadingSuggestions = false;
        });
      }
    } catch (e) {
      debugPrint('Error loading AI suggestions: $e');
      if (mounted) {
        setState(() => _isLoadingSuggestions = false);
      }
    }
  }

  void _applySuggestion(AISuggestion suggestion) {
    if (suggestion is FilterSuggestion) {
      setState(() {
        switch (suggestion.filterField) {
          case 'ageRange':
            if (suggestion.suggestedValue is Map) {
              final range = suggestion.suggestedValue as Map<String, dynamic>;
              _ageRange = RangeValues(
                range['min']?.toDouble() ?? _ageRange.start,
                range['max']?.toDouble() ?? _ageRange.end,
              );
            }
            break;
          case 'distanceRange':
            if (suggestion.suggestedValue is Map) {
              final range = suggestion.suggestedValue as Map<String, dynamic>;
              _distanceRange = RangeValues(
                range['min']?.toDouble() ?? _distanceRange.start,
                range['max']?.toDouble() ?? _distanceRange.end,
              );
            }
            break;
          case 'interests':
            if (suggestion.suggestedValue is List) {
              _selectedInterests = List<String>.from(suggestion.suggestedValue);
            }
            break;
          default:
            // Handle other filter fields
            break;
        }
        _checkActiveFilters();
      });

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Applied suggestion: ${suggestion.title}'),
          backgroundColor: Colors.green,
        ),
      );
    }
  }

  void _dismissSuggestion(AISuggestion suggestion) {
    setState(() {
      _aiSuggestions.removeWhere((s) => s.id == suggestion.id);
    });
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

      bool isSuccess =
          response['success'] == true ||
          (response.containsKey('_id') && response['_id'] != null) ||
          (response.containsKey('filter') && response['filter'] != null) ||
          (response.containsKey('message') && response['message'].toString().contains('successfully'));

      debugPrint('Is success: $isSuccess');

      if (isSuccess) {
        if (mounted) {
          debugPrint('Navigating back to home screen...');
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Filters saved successfully')),
          );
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
        Navigator.of(context).pop(false);
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _resetFilters() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.2),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(Icons.refresh, color: Colors.orange, size: 24),
            ),
            const SizedBox(width: 12),
            const Text(
              'Reset Filters',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
        content: const Text(
          'Are you sure you want to reset all filters to default values? This action cannot be undone.',
          style: TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 16,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text(
              'Cancel',
              style: TextStyle(
                color: Color(0xFF9CABBA),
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

  void _onInterestToggle(String interest) {
    setState(() {
      if (_selectedInterests.contains(interest)) {
        _selectedInterests.remove(interest);
      } else {
        _selectedInterests.add(interest);
      }
      _checkActiveFilters();
    });
  }

  Widget _buildModernLoadingWidget() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(32),
        margin: const EdgeInsets.symmetric(horizontal: 24),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF1a1a2e).withOpacity(0.3),
              const Color(0xFF111418).withOpacity(0.3),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 20,
              spreadRadius: 0,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF00ffff),
                    const Color(0xFF00ffff).withOpacity(0.6),
                  ],
                ),
                borderRadius: BorderRadius.circular(30),
              ),
              child: const CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                strokeWidth: 3,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Loading Filters...',
              style: TextStyle(
                color: Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Please wait while we fetch your preferences',
              style: TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernWelcomeCard() {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.3),
            const Color(0xFF111418).withOpacity(0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00ffff).withOpacity(0.1),
            blurRadius: 20,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF00ffff).withOpacity(0.2),
                      const Color(0xFF00ffff).withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Icon(
                  Icons.tune,
                  color: Color(0xFF00ffff),
                  size: 28,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _hasActiveFilters ? 'Active Filters' : 'No Filters Set',
                      style: const TextStyle(
                        color: Color(0xFF00ffff),
                        fontSize: 20,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      _hasActiveFilters 
                          ? 'Your search preferences are active'
                          : 'Set your preferences to find your perfect match',
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFF1a1a2e).withOpacity(0.4),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.2),
                width: 1,
              ),
            ),
            child: Text(
              _hasActiveFilters
                  ? 'Your filters are helping us find better matches for you. You can adjust them anytime to refine your search.'
                  : 'Customize your search preferences to discover profiles that match your ideal partner. Set age ranges, location preferences, lifestyle choices, and more to find meaningful connections.',
              style: const TextStyle(
                color: Color(0xFFFFFFFF),
                fontSize: 15,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernActiveSummary() {
    List<String> activeFilters = [];
    
    if (_selectedGender != null) activeFilters.add('Gender: $_selectedGender');
    if (_ageRange != const RangeValues(18, 40)) {
      activeFilters.add('Age: ${_ageRange.start.round()}-${_ageRange.end.round()}');
    }
    if (_distanceRange != const RangeValues(1, 50)) {
      activeFilters.add('Distance: ${_distanceRange.start.round()}-${_distanceRange.end.round()} km');
    }
    if (_selectedInterests.isNotEmpty) {
      activeFilters.add('${_selectedInterests.length} interests');
    }
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF00ffff).withOpacity(0.1),
            const Color(0xFF00ffff).withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.4),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00ffff).withOpacity(0.15),
            blurRadius: 20,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF00ffff),
                      const Color(0xFF00ffff).withOpacity(0.8),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.filter_alt,
                  color: Color(0xFF111418),
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Active Filters',
                style: TextStyle(
                  color: Color(0xFF00ffff),
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: const Color(0xFF00ffff).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Text(
                  '${activeFilters.length}',
                  style: const TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: activeFilters.take(6).map((filter) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFF1a1a2e).withOpacity(0.6),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.2),
                    width: 1,
                  ),
                ),
                child: Text(
                  filter,
                  style: const TextStyle(
                    color: Color(0xFFFFFFFF),
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              );
            }).toList(),
          ),
          if (activeFilters.length > 6) ...[
            const SizedBox(height: 8),
            Text(
              '+${activeFilters.length - 6} more filters active',
              style: const TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 12,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildModernFilterSection(String title, IconData icon, Widget child) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.3),
            const Color(0xFF111418).withOpacity(0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00ffff).withOpacity(0.1),
            blurRadius: 20,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [
                  const Color(0xFF00ffff).withOpacity(0.1),
                  const Color(0xFF00ffff).withOpacity(0.05),
                ],
              ),
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(20),
                topRight: Radius.circular(20),
              ),
              border: Border(
                bottom: BorderSide(
                  color: const Color(0xFF00ffff).withOpacity(0.2),
                  width: 1,
                ),
              ),
            ),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF00ffff).withOpacity(0.2),
                        const Color(0xFF00ffff).withOpacity(0.1),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      width: 1,
                    ),
                  ),
                  child: Icon(
                    icon,
                    color: const Color(0xFF00ffff),
                    size: 24,
                  ),
                ),
                const SizedBox(width: 16),
                Text(
                  title,
                  style: const TextStyle(
                    color: Color(0xFF00ffff),
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(20),
            child: child,
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        title: Text(
          'Filters ${_hasActiveFilters ? '(Active)' : ''}',
          style: const TextStyle(
            color: Color(0xFF00ffff),
            fontSize: 24,
            fontWeight: FontWeight.w600,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Icon(
              Icons.arrow_back_ios_new,
              color: Color(0xFF00ffff),
              size: 18,
            ),
          ),
          onPressed: () => Navigator.pop(context),
        ),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 8),
            child: IconButton(
              onPressed: _loadAISuggestions,
              icon: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: _aiSuggestions.isNotEmpty 
                      ? const Color(0xFF00ffff).withOpacity(0.2)
                      : const Color(0xFF00ffff).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Icon(
                  Icons.auto_awesome,
                  color: Color(0xFF00ffff),
                  size: 20,
                ),
              ),
              tooltip: 'AI Suggestions',
            ),
          ),
          Container(
            margin: const EdgeInsets.only(right: 16),
            child: IconButton(
              onPressed: _isLoading || _isSaving ? null : _resetFilters,
              icon: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFF00ffff).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Icon(
                  Icons.refresh,
                  color: Color(0xFF00ffff),
                  size: 20,
                ),
              ),
              tooltip: 'Reset Filters',
            ),
          ),
        ],
        flexibleSpace: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFF1a1a2e).withOpacity(0.95),
                const Color(0xFF111418).withOpacity(0.95),
              ],
            ),
          ),
        ),
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF111418),
              Color(0xFF1a1a2e),
              Color(0xFF111418),
            ],
            stops: [0.0, 0.5, 1.0],
          ),
        ),
        child: _isLoading
            ? _buildModernLoadingWidget()
            : Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.only(
                        top: 100, // Account for app bar
                        left: 16,
                        right: 16,
                        bottom: 16,
                      ),
                      physics: const BouncingScrollPhysics(),
                      children: [
                        // Welcome message for first-time users
                        if (!_hasActiveFilters) ...[
                          _buildModernWelcomeCard(),
                          const SizedBox(height: 20),
                        ],

                        // Active filters summary
                        if (_hasActiveFilters) ...[
                          _buildModernActiveSummary(),
                          const SizedBox(height: 20),
                        ],

                        // AI Suggestions section
                        if (_aiSuggestions.isNotEmpty || _isLoadingSuggestions) ...[
                          _buildModernFilterSection(
                            'AI Suggestions',
                            Icons.auto_awesome,
                            AISuggestionsSection(
                              suggestions: _aiSuggestions,
                              isLoading: _isLoadingSuggestions,
                              onApplySuggestion: _applySuggestion,
                              onDismissSuggestion: _dismissSuggestion,
                              onRefreshSuggestions: _loadAISuggestions,
                            ),
                          ),
                          const SizedBox(height: 20),
                        ],

                        // Filter sections with modern containers
                        _buildModernFilterSection(
                          'Basic Filters',
                          Icons.person_outline,
                          FilterBasicSection(
                            selectedGender: _selectedGender,
                            ageRange: _ageRange,
                            distanceRange: _distanceRange,
                            heightRange: _heightRange,
                            weightRange: _weightRange,
                            nearbyOnly: _nearbyOnly,
                            hometownController: _hometownController,
                            jobController: _jobController,
                            educationController: _educationController,
                            citySuggestions: _citySuggestions,
                            onGenderChanged: (value) => setState(() {
                              _selectedGender = value;
                              _checkActiveFilters();
                            }),
                            onAgeRangeChanged: (range) => setState(() {
                              _ageRange = range;
                              _checkActiveFilters();
                            }),
                            onDistanceRangeChanged: (range) => setState(() {
                              _distanceRange = range;
                              _checkActiveFilters();
                            }),
                            onHeightRangeChanged: (range) => setState(() {
                              _heightRange = range;
                              _checkActiveFilters();
                            }),
                            onWeightRangeChanged: (range) => setState(() {
                              _weightRange = range;
                              _checkActiveFilters();
                            }),
                            onNearbyOnlyChanged: (value) => setState(() {
                              _nearbyOnly = value;
                              _checkActiveFilters();
                            }),
                            onJobChanged: (value) => setState(() {
                              _selectedJob = value.isEmpty ? null : value;
                              _checkActiveFilters();
                            }),
                            onEducationChanged: (value) => setState(() {
                              _selectedEducation = value.isEmpty ? null : value;
                              _checkActiveFilters();
                            }),
                          ),
                        ),
                        const SizedBox(height: 20),
                        
                        _buildModernFilterSection(
                          'Lifestyle & Preferences',
                          Icons.favorite_outline,
                          FilterLifestyleSection(
                            selectedExercise: _selectedExercise,
                            selectedDrinking: _selectedDrinking,
                            selectedSmoking: _selectedSmoking,
                            selectedLookingFor: _selectedLookingFor,
                            selectedKids: _selectedKids,
                            selectedZodiac: _selectedZodiac,
                            selectedReligion: _selectedReligion,
                            onExerciseChanged: (value) => setState(() {
                              _selectedExercise = value;
                              _checkActiveFilters();
                            }),
                            onDrinkingChanged: (value) => setState(() {
                              _selectedDrinking = value;
                              _checkActiveFilters();
                            }),
                            onSmokingChanged: (value) => setState(() {
                              _selectedSmoking = value;
                              _checkActiveFilters();
                            }),
                            onLookingForChanged: (value) => setState(() {
                              _selectedLookingFor = value;
                              _checkActiveFilters();
                            }),
                            onKidsChanged: (value) => setState(() {
                              _selectedKids = value;
                              _checkActiveFilters();
                            }),
                            onZodiacChanged: (value) => setState(() {
                              _selectedZodiac = value;
                              _checkActiveFilters();
                            }),
                            onReligionChanged: (value) => setState(() {
                              _selectedReligion = value;
                              _checkActiveFilters();
                            }),
                          ),
                        ),
                        const SizedBox(height: 20),
                        
                        _buildModernFilterSection(
                          'Interests',
                          Icons.interests_outlined,
                          FilterInterestsSection(
                            selectedInterests: _selectedInterests,
                            onInterestToggle: _onInterestToggle,
                          ),
                        ),
                        const SizedBox(height: 20),
                        
                        _buildModernFilterSection(
                          'Appearance Features',
                          Icons.face_outlined,
                          FilterAppearanceSection(
                            faceShape: _faceShape,
                            noseLengthType: _noseLengthType,
                            eyeColor: _eyeColor,
                            mouthWidthType: _mouthWidthType,
                            eyebrowDistance: _eyebrowDistance,
                            lipFullness: _lipFullness,
                            eyeOpenness: _eyeOpenness,
                            foreheadHeight: _foreheadHeight,
                            onFaceShapeChanged: (value) => setState(() {
                              _faceShape = value;
                              _checkActiveFilters();
                            }),
                            onNoseLengthTypeChanged: (value) => setState(() {
                              _noseLengthType = value;
                              _checkActiveFilters();
                            }),
                            onEyeColorChanged: (value) => setState(() {
                              _eyeColor = value;
                              _checkActiveFilters();
                            }),
                            onMouthWidthTypeChanged: (value) => setState(() {
                              _mouthWidthType = value;
                              _checkActiveFilters();
                            }),
                            onEyebrowDistanceChanged: (value) => setState(() {
                              _eyebrowDistance = value;
                              _checkActiveFilters();
                            }),
                            onLipFullnessChanged: (value) => setState(() {
                              _lipFullness = value;
                              _checkActiveFilters();
                            }),
                            onEyeOpennessChanged: (value) => setState(() {
                              _eyeOpenness = value;
                              _checkActiveFilters();
                            }),
                            onForeheadHeightChanged: (value) => setState(() {
                              _foreheadHeight = value;
                              _checkActiveFilters();
                            }),
                          ),
                        ),
                        const SizedBox(height: 120), // Space for floating button
                      ],
                    ),
                  ),
                ],
              ),
      ),
      floatingActionButton: Container(
        width: double.infinity,
        margin: const EdgeInsets.symmetric(horizontal: 20),
        child: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.centerLeft,
              end: Alignment.centerRight,
              colors: [
                const Color(0xFF00ffff),
                const Color(0xFF00ffff).withOpacity(0.8),
              ],
            ),
            borderRadius: BorderRadius.circular(16),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF00ffff).withOpacity(0.3),
                blurRadius: 20,
                spreadRadius: 0,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: ElevatedButton(
            onPressed: _isSaving ? null : _saveFilters,
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.transparent,
              foregroundColor: const Color(0xFF111418),
              elevation: 0,
              padding: const EdgeInsets.symmetric(vertical: 18),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (_isSaving) ...[
                  const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                      strokeWidth: 2,
                    ),
                  ),
                  const SizedBox(width: 12),
                ] else ...[
                  const Icon(Icons.check, size: 24),
                  const SizedBox(width: 12),
                ],
                Text(
                  _isSaving ? 'Saving Filters...' : 'Apply Filters',
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
    );
  }
}