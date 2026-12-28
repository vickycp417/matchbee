import 'package:flutter/material.dart';
import '../../core/services/backdoor/backdoor_service.dart';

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
  final int _pageCount = 4;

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

  // Options
  final List<String> _relationshipStatuses = [
    'single',
    'married', 
    'open-relationship',
    'divorced',
    'complicated',
  ];

  final List<String> _availableIntentTags = [
    'discreet',
    'adventurous',
    'experimental',
    'passionate',
    'playful',
    'intimate',
  ];

  final List<String> _experienceLevels = [
    'beginner',
    'intermediate',
    'experienced',
    'expert',
  ];

  final List<String> _availableInterests = [
    'photography',
    'travel',
    'cooking',
    'fitness',
    'music',
    'art',
    'reading',
    'dancing',
    'wine-tasting',
    'adventure-sports',
  ];

  final List<String> _encounterTypes = [
    'one-time',
    'friends-with-benefits',
    'ongoing-discrete',
    'emotional-connection',
  ];

  final List<String> _privacyLevels = [
    'very-private',
    'private',
    'semi-private',
    'open',
  ];

  final List<String> _distanceOptions = [
    '5-km',
    '10-km',
    '25-km',
    '50-km',
    'anywhere',
  ];

  final List<String> _availableKinks = [
    'role-play',
    'adventure',
    'romance',
    'massage',
    'outdoor',
    'toys',
    'fantasy',
    'domination',
    'submission',
  ];

  final List<String> _availableBoundaries = [
    'no-photos',
    'no-videos',
    'safe-words',
    'protection-required',
    'no-pain',
    'respect-limits',
  ];

  final List<String> _availableSexualInterests = [
    'vanilla',
    'kinky',
    'experimental',
    'romantic',
    'adventurous',
    'passionate',
  ];

  final List<String> _availableLimits = [
    'no-anal',
    'no-oral',
    'no-rough',
    'no-public',
    'no-group',
    'no-recording',
  ];

  final List<String> _availableDesires = [
    'slow-and-sensual',
    'fast-and-rough',
    'emotional-connection',
    'pure-physical',
    'experimental',
    'traditional',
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
    setState(() {
      _relationshipStatus = data['relationshipStatus'];
      _intentTags = List<String>.from(data['intentTags'] ?? []);
      _experienceLevel = data['experienceLevel'];
      _interests = List<String>.from(data['interests'] ?? []);
      _encounterType = data['encounterType'];
      _privacyLevel = data['privacyLevel'];
      _preferredDistance = data['preferredDistance'];
      _pillowTalkController.text = data['pillowTalk'] ?? '';
      _kinks = List<String>.from(data['kinks'] ?? []);
      _boundaries = List<String>.from(data['boundaries'] ?? []);
      _sexualExperience = data['sexualExperience'];
      _sexualInterests = List<String>.from(data['sexualInterests'] ?? []);
      _limits = List<String>.from(data['limits'] ?? []);
      _desires = List<String>.from(data['desires'] ?? []);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0f0f23),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF0f0f23),
              Color(0xFF1a1a2e),
              Color(0xFF16213e),
            ],
          ),
        ),
        child: SafeArea(
          child: Column(
            children: [
              _buildHeader(),
              _buildProgressIndicator(),
              Expanded(
                child: PageView(
                  controller: _pageController,
                  onPageChanged: (page) => setState(() => _currentPage = page),
                  children: [
                    _buildBasicInfoPage(),
                    _buildPreferencesPage(),
                    _buildSexualPreferencesPage(),
                    _buildPillowTalkPage(),
                  ],
                ),
              ),
              _buildBottomNavigation(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.all(20),
      child: Row(
        children: [
          Container(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: IconButton(
              icon: const Icon(
                Icons.arrow_back,
                color: Color(0xFFC84F6A),
              ),
              onPressed: () => Navigator.pop(context),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Text(
              widget.isEditing ? 'Edit Backdoor Profile' : 'Setup Backdoor Mode',
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w700,
                color: Color(0xFFC84F6A),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildProgressIndicator() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20),
      child: Column(
        children: [
          Row(
            children: List.generate(
              _pageCount,
              (index) => Expanded(
                child: Container(
                  height: 4,
                  margin: EdgeInsets.only(right: index < _pageCount - 1 ? 8 : 0),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(2),
                    gradient: index <= _currentPage
                        ? const LinearGradient(
                            colors: [Color(0xFFC84F6A), Color(0xFFE9A18D)],
                          )
                        : LinearGradient(
                            colors: [
                              const Color(0xFF1a1a2e).withOpacity(0.3),
                              const Color(0xFF111418).withOpacity(0.3),
                            ],
                          ),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            'Step ${_currentPage + 1} of $_pageCount',
            style: const TextStyle(
              fontSize: 14,
              color: Color(0xFF9CABBA),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBasicInfoPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Basic Information',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFC84F6A),
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Tell us about yourself for better matches',
                  style: TextStyle(
                    fontSize: 16,
                    color: Color(0xFF9CABBA),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Relationship Status'),
          _buildSingleSelect(
            _relationshipStatuses,
            _relationshipStatus,
            (value) => setState(() => _relationshipStatus = value),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Your Intent'),
          _buildMultiSelect(
            _availableIntentTags,
            _intentTags,
            (tags) => setState(() => _intentTags = tags),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Experience Level'),
          _buildSingleSelect(
            _experienceLevels,
            _experienceLevel,
            (value) => setState(() => _experienceLevel = value),
          ),
        ],
      ),
    );
  }

  Widget _buildPreferencesPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Your Preferences',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFC84F6A),
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Help us find the right connections for you',
                  style: TextStyle(
                    fontSize: 16,
                    color: Color(0xFF9CABBA),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Your Interests'),
          _buildMultiSelect(
            _availableInterests,
            _interests,
            (interests) => setState(() => _interests = interests),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Encounter Type'),
          _buildSingleSelect(
            _encounterTypes,
            _encounterType,
            (value) => setState(() => _encounterType = value),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Privacy Level'),
          _buildSingleSelect(
            _privacyLevels,
            _privacyLevel,
            (value) => setState(() => _privacyLevel = value),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Preferred Distance'),
          _buildSingleSelect(
            _distanceOptions,
            _preferredDistance,
            (value) => setState(() => _preferredDistance = value),
          ),
        ],
      ),
    );
  }

  Widget _buildSexualPreferencesPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Sexual Preferences',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFC84F6A),
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Share your preferences for better compatibility',
                  style: TextStyle(
                    fontSize: 16,
                    color: Color(0xFF9CABBA),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          _buildSectionTitle('Kinks & Interests'),
          _buildMultiSelect(
            _availableKinks,
            _kinks,
            (kinks) => setState(() => _kinks = kinks),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Boundaries'),
          _buildMultiSelect(
            _availableBoundaries,
            _boundaries,
            (boundaries) => setState(() => _boundaries = boundaries),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Sexual Experience'),
          _buildSingleSelect(
            _experienceLevels,
            _sexualExperience,
            (value) => setState(() => _sexualExperience = value),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Sexual Interests'),
          _buildMultiSelect(
            _availableSexualInterests,
            _sexualInterests,
            (interests) => setState(() => _sexualInterests = interests),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Limits'),
          _buildMultiSelect(
            _availableLimits,
            _limits,
            (limits) => setState(() => _limits = limits),
          ),

          const SizedBox(height: 24),
          _buildSectionTitle('Desires'),
          _buildMultiSelect(
            _availableDesires,
            _desires,
            (desires) => setState(() => _desires = desires),
          ),
        ],
      ),
    );
  }

  Widget _buildPillowTalkPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Pillow Talk Letter',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFC84F6A),
                  ),
                ),
                SizedBox(height: 8),
                Text(
                  'Write something enticing to attract the right connections',
                  style: TextStyle(
                    fontSize: 16,
                    color: Color(0xFF9CABBA),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
              ),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: TextField(
              controller: _pillowTalkController,
              maxLines: 6,
              maxLength: 500,
              decoration: const InputDecoration(
                hintText: 'Looking to explore new experiences discreetly...',
                border: InputBorder.none,
                contentPadding: EdgeInsets.all(16),
                hintStyle: TextStyle(
                  color: Color(0xFF9CABBA),
                ),
              ),
              style: const TextStyle(
                color: Colors.white,
              ),
            ),
          ),

          const SizedBox(height: 16),

          SizedBox(
            width: double.infinity,
            child: Container(
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [
                    Color(0xFFC84F6A),
                    Color(0xFFE9A18D),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: ElevatedButton.icon(
                onPressed: _isGeneratingSuggestions ? null : _generateAISuggestions,
                icon: _isGeneratingSuggestions 
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                        ),
                      )
                    : const Icon(Icons.auto_awesome, color: Color(0xFF111418)),
                label: Text(
                  _isGeneratingSuggestions ? 'Generating...' : 'Generate AI Suggestions',
                  style: const TextStyle(
                    color: Color(0xFF111418),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
              ),
            ),
          ),

          if (_aiSuggestions.isNotEmpty) ...[
            const SizedBox(height: 24),
            const Row(
              children: [
                Icon(
                  Icons.auto_awesome,
                  color: Color(0xFFC84F6A),
                  size: 20,
                ),
                SizedBox(width: 8),
                Text(
                  'AI Generated Suggestions',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFFC84F6A),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            const Text(
              'Choose a suggestion that resonates with you or use it as inspiration',
              style: TextStyle(
                fontSize: 14,
                color: Color(0xFF9CABBA),
              ),
            ),
            const SizedBox(height: 16),
            ..._aiSuggestions.map((suggestion) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF1a1a2e).withOpacity(0.3),
                    const Color(0xFF111418).withOpacity(0.3),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFFC84F6A).withOpacity(0.3),
                ),
              ),
              child: Material(
                color: Colors.transparent,
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () {
                    _pillowTalkController.text = suggestion;
                    setState(() => _aiSuggestions = []);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Suggestion applied!'),
                        backgroundColor: Color(0xFFC84F6A),
                      ),
                    );
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.lightbulb_outline,
                          color: Color(0xFFC84F6A),
                          size: 16,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            suggestion,
                            style: const TextStyle(
                              color: Colors.white,
                            ),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const Icon(
                          Icons.arrow_forward_ios,
                          color: Color(0xFF9CABBA),
                          size: 12,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            )),
            const SizedBox(height: 16),
            TextButton.icon(
              onPressed: () => setState(() => _aiSuggestions = []),
              icon: const Icon(Icons.close, color: Color(0xFFC84F6A)),
              label: const Text(
                'Dismiss',
                style: TextStyle(color: Color(0xFFC84F6A)),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Text(
        title,
        style: const TextStyle(
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: Color(0xFFC84F6A),
        ),
      ),
    );
  }

  Widget _buildSingleSelect(
    List<String> options,
    String? selectedValue,
    Function(String) onSelect,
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
              gradient: isSelected 
                  ? const LinearGradient(
                      colors: [
                        Color(0xFFC84F6A),
                        Color(0xFFE9A18D),
                      ],
                    )
                  : LinearGradient(
                      colors: [
                        const Color(0xFF1a1a2e).withOpacity(0.3),
                        const Color(0xFF111418).withOpacity(0.3),
                      ],
                    ),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected 
                    ? const Color(0xFFC84F6A)
                    : const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Text(
              option.replaceAll('-', ' ').split(' ').map((word) => 
                word[0].toUpperCase() + word.substring(1)).join(' '),
              style: TextStyle(
                color: isSelected 
                    ? const Color(0xFF111418)
                    : Colors.white,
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
              gradient: isSelected 
                  ? const LinearGradient(
                      colors: [
                        Color(0xFFC84F6A),
                        Color(0xFFE9A18D),
                      ],
                    )
                  : LinearGradient(
                      colors: [
                        const Color(0xFF1a1a2e).withOpacity(0.3),
                        const Color(0xFF111418).withOpacity(0.3),
                      ],
                    ),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: isSelected 
                    ? const Color(0xFFC84F6A)
                    : const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Text(
              option.replaceAll('-', ' ').split(' ').map((word) => 
                word[0].toUpperCase() + word.substring(1)).join(' '),
              style: TextStyle(
                color: isSelected 
                    ? const Color(0xFF111418)
                    : Colors.white,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildBottomNavigation() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.9),
            const Color(0xFF111418).withOpacity(0.9),
          ],
        ),
        border: Border(
          top: BorderSide(
            color: const Color(0xFFC84F6A).withOpacity(0.3),
          ),
        ),
      ),
      child: Row(
        children: [
          if (_currentPage > 0)
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                  border: Border.all(
                    color: const Color(0xFFC84F6A).withOpacity(0.3),
                    width: 1,
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: ElevatedButton(
                  onPressed: () {
                    _pageController.previousPage(
                      duration: const Duration(milliseconds: 300),
                      curve: Curves.easeInOut,
                    );
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.transparent,
                    shadowColor: Colors.transparent,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  child: const Text(
                    'Back',
                    style: TextStyle(
                      color: Color(0xFFC84F6A),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ),
          if (_currentPage > 0) const SizedBox(width: 16),
          Expanded(
            child: Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Color(0xFFC84F6A),
                    Color(0xFFE9A18D),
                  ],
                ),
                borderRadius: BorderRadius.all(Radius.circular(12)),
              ),
              child: ElevatedButton(
                onPressed: _isLoading ? null : _handleNext,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF111418)),
                        ),
                      )
                    : Text(
                        _currentPage == _pageCount - 1 ? 'Complete Setup' : 'Next',
                        style: const TextStyle(
                          color: Color(0xFF111418),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _handleNext() {
    if (_currentPage < _pageCount - 1) {
      if (_validateCurrentPage()) {
        _pageController.nextPage(
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
    } else {
      _completeSetup();
    }
  }

  bool _validateCurrentPage() {
    switch (_currentPage) {
      case 0: // Basic Info
        if (_relationshipStatus == null) {
          _showError('Please select your relationship status');
          return false;
        }
        if (_intentTags.isEmpty) {
          _showError('Please select at least one intent tag');
          return false;
        }
        if (_experienceLevel == null) {
          _showError('Please select your experience level');
          return false;
        }
        break;
      case 1: // Preferences
        if (_interests.isEmpty) {
          _showError('Please select at least one interest');
          return false;
        }
        if (_encounterType == null) {
          _showError('Please select an encounter type');
          return false;
        }
        if (_privacyLevel == null) {
          _showError('Please select a privacy level');
          return false;
        }
        if (_preferredDistance == null) {
          _showError('Please select a preferred distance');
          return false;
        }
        break;
      case 2: // Sexual Preferences
        if (_kinks.isEmpty) {
          _showError('Please select at least one interest');
          return false;
        }
        if (_boundaries.isEmpty) {
          _showError('Please select at least one boundary');
          return false;
        }
        break;
      case 3: // Pillow Talk
        if (_pillowTalkController.text.trim().isEmpty) {
          _showError('Please write your pillow talk letter');
          return false;
        }
        if (_pillowTalkController.text.trim().length < 50) {
          _showError('Please write at least 50 characters');
          return false;
        }
        break;
    }
    return true;
  }

  Future<void> _completeSetup() async {
    if (!_validateCurrentPage()) return;

    setState(() => _isLoading = true);

    try {
      final sexualPreferences = {
        'kinks': _kinks,
        'boundaries': _boundaries,
        'sexualExperience': _sexualExperience,
        'sexualInterests': _sexualInterests,
        'limits': _limits,
        'desires': _desires,
      };

      final result = await _backdoorService.setupBackdoorProfile(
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

      if (result != null) {
        _showSuccess(widget.isEditing ? 'Profile updated successfully!' : 'Backdoor mode setup complete!');
        Navigator.pop(context, true);
      } else {
        _showError('Setup failed. Please try again.');
      }
    } catch (e) {
      _showError('An error occurred. Please try again.');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Future<void> _generateAISuggestions() async {
    setState(() => _isGeneratingSuggestions = true);

    try {
      // Mock AI suggestions for now
      await Future.delayed(const Duration(seconds: 2));
      
      final suggestions = [
        'Looking for passionate encounters with someone who values discretion and mutual respect.',
        'Seeking adventurous connections for exploring fantasies in a safe, private environment.',
        'Interested in meaningful intimate experiences with like-minded individuals.',
        'Desire authentic chemistry with someone who appreciates both emotional and physical connection.',
      ];

      setState(() {
        _aiSuggestions = suggestions;
        _isGeneratingSuggestions = false;
      });
    } catch (e) {
      setState(() => _isGeneratingSuggestions = false);
      _showError('Failed to generate suggestions. Please try again.');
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

  void _showSuccess(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: const Color(0xFFC84F6A),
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