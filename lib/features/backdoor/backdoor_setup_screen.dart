import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/services/backdoor/backdoor_service.dart';
import '../../core/theme/theme_manager.dart';

class BackdoorSetupScreen extends StatefulWidget {
  final bool isEditing;
  final Map<String, dynamic>? existingData;

  const BackdoorSetupScreen({
    super.key,
    this.isEditing = false,
    this.existingData,
  });

  @override
  State<BackdoorSetupScreen> createState() => _BackdoorSetupScreenState();
}

class _BackdoorSetupScreenState extends State<BackdoorSetupScreen> {
  final PageController _pageController = PageController();
  final BackdoorService _backdoorService = BackdoorService();
  
  int _currentPage = 0;
  bool _isLoading = false;
  bool _isGeneratingSuggestions = false;
  List<String> _aiSuggestions = [];

  // Form data
  String? _relationshipStatus;
  List<String> _intentTags = [];
  String? _experienceLevel;
  List<String> _interests = [];
  String? _encounterType;
  String? _privacyLevel;
  String? _preferredDistance;
  final TextEditingController _pillowTalkController = TextEditingController();
  
  // Sexual preferences
  List<String> _kinks = [];
  List<String> _boundaries = [];
  String? _sexualExperience;
  List<String> _sexualInterests = [];
  List<String> _limits = [];
  List<String> _desires = [];

  final List<String> _relationshipStatuses = [
    'single',
    'married', 
    'open-relationship',
    'divorced',
    'complicated',
    'separated',
    'polyamorous',
    'curious',
  ];

  final List<String> _availableIntentTags = [
    'discreet',
    'spice-up',
    'adventure',
    'exploration',
    'no-strings',
    'chemistry',
    'emotional',
    'physical',
    'confidence',
    'experiment',
  ];

  final List<String> _experienceLevels = [
    'beginner',
    'intermediate',
    'experienced',
    'expert',
  ];

  final List<String> _availableInterests = [
    'adventurous',
    'open-to-explore',
    'passionate',
    'spontaneous',
    'intimate',
    'experimental',
    'traditional',
    'kinky',
  ];

  final List<String> _encounterTypes = [
    'one-time',
    'ongoing',
    'casual',
    'regular',
    'friends-plus',
    'see-what-happens',
  ];

  final List<String> _privacyLevels = [
    'ultra-private',
    'very-private',
    'private',
    'discreet',
    'somewhat-discreet',
    'moderately-open',
    'dont-care',
  ];

  final List<String> _distanceOptions = [
    'nearby',
    'within-city',
    'flexible',
    'anywhere',
    'same-city',
    'regional',
  ];

  final List<String> _availableKinks = [
    'adventure',
    'roleplay',
    'outdoor',
    'romantic',
    'spontaneous',
  ];

  final List<String> _availableBoundaries = [
    'patience',
    'safety',
    'respect',
    'communication',
    'consent',
  ];

  final List<String> _availableSexualInterests = [
    'discovery',
    'intimacy',
    'passion',
    'connection',
    'adventure',
  ];

  final List<String> _availableLimits = [
    'pressure',
    'rushing',
    'disrespect',
    'unsafe',
  ];

  final List<String> _availableDesires = [
    'adventure',
    'connection',
    'passion',
    'intimacy',
    'exploration',
  ];

  @override
  void initState() {
    super.initState();
    if (widget.isEditing && widget.existingData != null) {
      _loadExistingData();
    }
  }

  void _loadExistingData() {
    final data = widget.existingData!;
    _relationshipStatus = data['relationshipStatus'];
    _intentTags = List<String>.from(data['intentTags'] ?? []);
    _experienceLevel = data['experienceLevel'];
    _interests = List<String>.from(data['interests'] ?? []);
    _encounterType = data['encounterType'];
    _privacyLevel = data['privacyLevel'];
    _preferredDistance = data['preferredDistance'];
    _pillowTalkController.text = data['pillowTalkLetter'] ?? '';
    
    final sexualPrefs = data['sexualPreferences'] as Map<String, dynamic>? ?? {};
    _kinks = List<String>.from(sexualPrefs['kinks'] ?? []);
    _boundaries = List<String>.from(sexualPrefs['boundaries'] ?? []);
    _sexualExperience = sexualPrefs['experience'];
    _sexualInterests = List<String>.from(sexualPrefs['interests'] ?? []);
    _limits = List<String>.from(sexualPrefs['limits'] ?? []);
    _desires = List<String>.from(sexualPrefs['desires'] ?? []);
  }

  Future<void> _generateAISuggestions() async {
    // Allow generation even with empty text for initial suggestions
    final inputText = _pillowTalkController.text.trim();
    final requestText = inputText.isEmpty ? "Looking to explore new experiences discreetly" : inputText;

    setState(() => _isGeneratingSuggestions = true);

    try {
      final suggestions = await _backdoorService.generatePillowTalkSuggestions(requestText);

      if (suggestions != null && suggestions.isNotEmpty) {
        setState(() {
          _aiSuggestions = suggestions.take(10).toList(); // Limit to 10 suggestions
        });
        
        // Show success message
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Generated ${_aiSuggestions.length} AI suggestions'),
              backgroundColor: Colors.green,
              duration: const Duration(seconds: 2),
            ),
          );
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('No suggestions were generated. Please try again.'),
              backgroundColor: Colors.orange,
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        // Extract the error message from the exception
        String errorMessage = 'Error generating suggestions. Please try again.';
        if (e is Exception) {
          final exceptionMessage = e.toString().replaceFirst('Exception: ', '');
          if (exceptionMessage.isNotEmpty && exceptionMessage != 'Exception') {
            errorMessage = exceptionMessage;
          }
        }
        
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(errorMessage),
            backgroundColor: Colors.red,
            duration: const Duration(seconds: 3),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isGeneratingSuggestions = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.isEditing ? 'Edit Backdoor Profile' : 'Setup Backdoor Mode'),
        backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
        elevation: 0,
      ),
      body: Column(
        children: [
          _buildProgressIndicator(themeManager),
          Expanded(
            child: PageView(
              controller: _pageController,
              onPageChanged: (page) => setState(() => _currentPage = page),
              children: [
                _buildBasicInfoPage(themeManager),
                _buildPreferencesPage(themeManager),
                _buildSexualPreferencesPage(themeManager),
                _buildPillowTalkPage(themeManager),
              ],
            ),
          ),
          _buildBottomNavigation(themeManager),
        ],
      ),
    );
  }

  Widget _buildProgressIndicator(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: List.generate(4, (index) {
          return Expanded(
            child: Container(
              margin: EdgeInsets.only(right: index < 3 ? 8 : 0),
              height: 4,
              decoration: BoxDecoration(
                color: index <= _currentPage 
                    ? themeManager.primaryColor 
                    : Colors.grey.withOpacity(0.3),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          );
        }),
      ),
    );
  }

  Widget _buildBasicInfoPage(ThemeManager themeManager) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Basic Information',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Tell us about yourself for discreet connections',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Relationship Status', themeManager),
          _buildSingleSelect(
            _relationshipStatuses,
            _relationshipStatus,
            (value) => setState(() => _relationshipStatus = value),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Your Intentions', themeManager),
          _buildMultiSelect(
            _availableIntentTags,
            _intentTags,
            (tags) => setState(() => _intentTags = tags),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Experience Level', themeManager),
          _buildSingleSelect(
            _experienceLevels,
            _experienceLevel,
            (value) => setState(() => _experienceLevel = value),
            themeManager,
          ),
        ],
      ),
    );
  }

  Widget _buildPreferencesPage(ThemeManager themeManager) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Your Preferences',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Help us find the right connections for you',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Your Interests', themeManager),
          _buildMultiSelect(
            _availableInterests,
            _interests,
            (interests) => setState(() => _interests = interests),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Encounter Type', themeManager),
          _buildSingleSelect(
            _encounterTypes,
            _encounterType,
            (value) => setState(() => _encounterType = value),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Privacy Level', themeManager),
          _buildSingleSelect(
            _privacyLevels,
            _privacyLevel,
            (value) => setState(() => _privacyLevel = value),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Preferred Distance', themeManager),
          _buildSingleSelect(
            _distanceOptions,
            _preferredDistance,
            (value) => setState(() => _preferredDistance = value),
            themeManager,
          ),
        ],
      ),
    );
  }

  Widget _buildSexualPreferencesPage(ThemeManager themeManager) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Sexual Preferences',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Share your preferences for better compatibility',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Kinks & Interests', themeManager),
          _buildMultiSelect(
            _availableKinks,
            _kinks,
            (kinks) => setState(() => _kinks = kinks),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Boundaries', themeManager),
          _buildMultiSelect(
            _availableBoundaries,
            _boundaries,
            (boundaries) => setState(() => _boundaries = boundaries),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Sexual Experience', themeManager),
          _buildSingleSelect(
            _experienceLevels,
            _sexualExperience,
            (value) => setState(() => _sexualExperience = value),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Sexual Interests', themeManager),
          _buildMultiSelect(
            _availableSexualInterests,
            _sexualInterests,
            (interests) => setState(() => _sexualInterests = interests),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Limits', themeManager),
          _buildMultiSelect(
            _availableLimits,
            _limits,
            (limits) => setState(() => _limits = limits),
            themeManager,
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Desires', themeManager),
          _buildMultiSelect(
            _availableDesires,
            _desires,
            (desires) => setState(() => _desires = desires),
            themeManager,
          ),
        ],
      ),
    );
  }

  Widget _buildPillowTalkPage(ThemeManager themeManager) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Pillow Talk Letter',
            style: TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Write something enticing to attract the right connections',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 24),

          // Text input field
          Container(
            decoration: BoxDecoration(
              border: Border.all(color: Colors.grey.withOpacity(0.3)),
              borderRadius: BorderRadius.circular(12),
            ),
            child: TextField(
              controller: _pillowTalkController,
              maxLines: 6,
              maxLength: 500,
              decoration: InputDecoration(
                hintText: 'Looking to explore new experiences discreetly...',
                border: InputBorder.none,
                contentPadding: const EdgeInsets.all(16),
                hintStyle: TextStyle(
                  color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                ),
              ),
              style: TextStyle(
                color: themeManager.currentThemeData.colorScheme.onSurface,
              ),
            ),
          ),

          const SizedBox(height: 16),

          // AI Generation Button
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: _isGeneratingSuggestions ? null : _generateAISuggestions,
              icon: _isGeneratingSuggestions 
                  ? SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(
                          themeManager.primaryColor,
                        ),
                      ),
                    )
                  : Icon(
                      Icons.auto_awesome,
                      color: themeManager.primaryColor,
                    ),
              label: Text(
                _isGeneratingSuggestions 
                    ? 'Generating AI Suggestions...' 
                    : 'Get AI Suggestions',
                style: TextStyle(
                  color: themeManager.primaryColor,
                  fontWeight: FontWeight.w600,
                ),
              ),
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: themeManager.primaryColor),
                padding: const EdgeInsets.symmetric(vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
            ),
          ),

          // AI Suggestions List
          if (_aiSuggestions.isNotEmpty) ...[
            const SizedBox(height: 24),
            Row(
              children: [
                Icon(
                  Icons.auto_awesome,
                  color: themeManager.primaryColor,
                  size: 20,
                ),
                const SizedBox(width: 8),
                Text(
                  'AI Generated Suggestions',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Choose a suggestion that resonates with you or use it as inspiration',
              style: TextStyle(
                fontSize: 14,
                color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 16),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 1,
                childAspectRatio: 4.5,
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
              ),
              itemCount: _aiSuggestions.length,
              itemBuilder: (context, index) {
                final suggestion = _aiSuggestions[index];
                return Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        themeManager.currentThemeData.cardColor,
                        themeManager.currentThemeData.cardColor.withOpacity(0.8),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: themeManager.primaryColor.withOpacity(0.3),
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.05),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: () {
                        _pillowTalkController.text = suggestion;
                        setState(() => _aiSuggestions = []);
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('Bio selected: "${suggestion.substring(0, suggestion.length > 30 ? 30 : suggestion.length)}..."'),
                            duration: const Duration(seconds: 2),
                            backgroundColor: Colors.green,
                          ),
                        );
                      },
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Row(
                          children: [
                            Container(
                              width: 4,
                              height: double.infinity,
                              decoration: BoxDecoration(
                                color: themeManager.primaryColor,
                                borderRadius: BorderRadius.circular(2),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                suggestion,
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w500,
                                  color: themeManager.currentThemeData.colorScheme.onSurface,
                                  height: 1.3,
                                ),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  decoration: BoxDecoration(
                                    color: themeManager.primaryColor.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: IconButton(
                                    icon: Icon(
                                      Icons.content_copy,
                                      color: themeManager.primaryColor,
                                      size: 18,
                                    ),
                                    onPressed: () {
                                      _pillowTalkController.text = suggestion;
                                      setState(() => _aiSuggestions = []);
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                          content: Text('Bio copied to text field'),
                                          duration: Duration(seconds: 2),
                                          backgroundColor: Colors.green,
                                        ),
                                      );
                                    },
                                    tooltip: 'Use this bio',
                                    constraints: const BoxConstraints(
                                      minWidth: 32,
                                      minHeight: 32,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 4),
                                Container(
                                  decoration: BoxDecoration(
                                    color: Colors.orange.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: IconButton(
                                    icon: Icon(
                                      Icons.add_circle_outline,
                                      color: Colors.orange,
                                      size: 18,
                                    ),
                                    onPressed: () {
                                      final currentText = _pillowTalkController.text.trim();
                                      final newText = currentText.isEmpty 
                                          ? suggestion 
                                          : '$currentText\n\n$suggestion';
                                      _pillowTalkController.text = newText;
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        const SnackBar(
                                          content: Text('Bio added to text field'),
                                          duration: Duration(seconds: 2),
                                          backgroundColor: Colors.orange,
                                        ),
                                      );
                                    },
                                    tooltip: 'Add to existing text',
                                    constraints: const BoxConstraints(
                                      minWidth: 32,
                                      minHeight: 32,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _isGeneratingSuggestions ? null : () {
                      setState(() => _aiSuggestions = []);
                      _generateAISuggestions();
                    },
                    icon: _isGeneratingSuggestions
                        ? SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(
                                themeManager.primaryColor,
                              ),
                            ),
                          )
                        : const Icon(Icons.refresh, size: 16),
                    label: Text(_isGeneratingSuggestions ? 'Generating...' : 'Generate More'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: themeManager.primaryColor,
                      side: BorderSide(color: themeManager.primaryColor.withOpacity(0.5)),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () {
                      setState(() => _aiSuggestions = []);
                    },
                    icon: const Icon(Icons.close, size: 16),
                    label: const Text('Dismiss'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.grey[600],
                      foregroundColor: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ],

          const SizedBox(height: 24),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.orange.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.info_outline,
                  color: Colors.orange,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Keep it tasteful and respectful. This will be visible to potential matches.',
                    style: TextStyle(
                      color: Colors.orange.shade700,
                      fontSize: 14,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title, ThemeManager themeManager) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: themeManager.currentThemeData.colorScheme.onSurface,
        ),
      ),
    );
  }

  Widget _buildSingleSelect(
    List<String> options,
    String? selectedValue,
    Function(String) onSelect,
    ThemeManager themeManager,
  ) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: options.map((option) {
        final isSelected = selectedValue == option;
        return GestureDetector(
          onTap: () => onSelect(option),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: isSelected 
                  ? themeManager.primaryColor 
                  : themeManager.currentThemeData.cardColor,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected 
                    ? themeManager.primaryColor 
                    : Colors.grey.withOpacity(0.3),
              ),
            ),
            child: Text(
              option.replaceAll('-', ' ').split(' ').map((word) => 
                word[0].toUpperCase() + word.substring(1)).join(' '),
              style: TextStyle(
                color: isSelected 
                    ? Colors.white 
                    : themeManager.currentThemeData.colorScheme.onSurface,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildMultiSelect(
    List<String> options,
    List<String> selectedValues,
    Function(List<String>) onSelect,
    ThemeManager themeManager,
  ) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: options.map((option) {
        final isSelected = selectedValues.contains(option);
        return GestureDetector(
          onTap: () {
            List<String> newSelection = List.from(selectedValues);
            if (isSelected) {
              newSelection.remove(option);
            } else {
              newSelection.add(option);
            }
            onSelect(newSelection);
          },
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: isSelected 
                  ? themeManager.primaryColor 
                  : themeManager.currentThemeData.cardColor,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected 
                    ? themeManager.primaryColor 
                    : Colors.grey.withOpacity(0.3),
              ),
            ),
            child: Text(
              option.replaceAll('-', ' ').split(' ').map((word) => 
                word[0].toUpperCase() + word.substring(1)).join(' '),
              style: TextStyle(
                color: isSelected 
                    ? Colors.white 
                    : themeManager.currentThemeData.colorScheme.onSurface,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildBottomNavigation(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.cardColor,
        border: Border(
          top: BorderSide(color: Colors.grey.withOpacity(0.2)),
        ),
      ),
      child: Row(
        children: [
          if (_currentPage > 0)
            Expanded(
              child: OutlinedButton(
                onPressed: () {
                  _pageController.previousPage(
                    duration: const Duration(milliseconds: 300),
                    curve: Curves.easeInOut,
                  );
                },
                child: const Text('Back'),
              ),
            ),
          if (_currentPage > 0) const SizedBox(width: 16),
          Expanded(
            child: ElevatedButton(
              onPressed: _isLoading ? null : _handleNext,
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: _isLoading
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : Text(
                      _currentPage == 3 
                          ? (widget.isEditing ? 'Update Profile' : 'Complete Setup')
                          : 'Next',
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }

  void _handleNext() {
    if (_currentPage < 3) {
      if (_validateCurrentPage()) {
        _pageController.nextPage(
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
    } else {
      _submitProfile();
    }
  }

  bool _validateCurrentPage() {
    switch (_currentPage) {
      case 0:
        if (_relationshipStatus == null || _intentTags.isEmpty || _experienceLevel == null) {
          _showError('Please fill all required fields');
          return false;
        }
        break;
      case 1:
        if (_interests.isEmpty || _encounterType == null || 
            _privacyLevel == null || _preferredDistance == null) {
          _showError('Please fill all required fields');
          return false;
        }
        break;
      case 2:
        if (_kinks.isEmpty || _boundaries.isEmpty || _sexualExperience == null) {
          _showError('Please fill all required fields');
          return false;
        }
        break;
      case 3:
        if (_pillowTalkController.text.trim().isEmpty) {
          _showError('Please write your pillow talk letter');
          return false;
        }
        break;
    }
    return true;
  }

  Future<void> _submitProfile() async {
    setState(() => _isLoading = true);

    try {
      final sexualPreferences = {
        'kinks': _kinks,
        'boundaries': _boundaries,
        'experience': _sexualExperience,
        'interests': _sexualInterests,
        'limits': _limits,
        'desires': _desires,
      };

      Map<String, dynamic>? result;

      if (widget.isEditing) {
        result = await _backdoorService.updateBackdoorProfile(
          relationshipStatus: _relationshipStatus!,
          intentTags: _intentTags,
          experienceLevel: _experienceLevel!,
          interests: _interests,
          encounterType: _encounterType!,
          privacyLevel: _privacyLevel!,
          preferredDistance: _preferredDistance!,
          pillowTalkLetter: _pillowTalkController.text.trim(),
          sexualPreferences: sexualPreferences,
        );
      } else {
        result = await _backdoorService.setupBackdoorProfile(
          relationshipStatus: _relationshipStatus!,
          intentTags: _intentTags,
          experienceLevel: _experienceLevel!,
          interests: _interests,
          encounterType: _encounterType!,
          privacyLevel: _privacyLevel!,
          preferredDistance: _preferredDistance!,
          pillowTalkLetter: _pillowTalkController.text.trim(),
          sexualPreferences: sexualPreferences,
        );
      }

      if (result != null && result['success'] == true) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(result['message'] ?? 'Profile setup completed successfully'),
              backgroundColor: Colors.green,
            ),
          );
          Navigator.pop(context, true); // Return true to indicate success
        }
      } else {
        _showError('Failed to setup profile. Please try again.');
      }
    } catch (e) {
      _showError('An error occurred. Please try again.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Colors.red,
      ),
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    _pillowTalkController.dispose();
    super.dispose();
  }
}