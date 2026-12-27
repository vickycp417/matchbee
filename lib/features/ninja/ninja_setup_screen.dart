import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import '../../core/services/ninja/ninja_service.dart';
import '../../core/services/mode_service.dart';
import '../../shared/widgets/navigation/main_app_scaffold.dart';

class NinjaSetupScreen extends StatefulWidget {
  final bool isEditing;
  final Map<String, dynamic>? existingData;

  const NinjaSetupScreen({
    super.key,
    this.isEditing = false,
    this.existingData,
  });

  @override
  State<NinjaSetupScreen> createState() => _NinjaSetupScreenState();
}

class _NinjaSetupScreenState extends State<NinjaSetupScreen> {
  final PageController _pageController = PageController();
  final NinjaService _ninjaService = NinjaService();
  final ModeService _modeService = ModeService();
  
  int _currentPage = 0;
  bool _isLoading = false;
  bool _isGeneratingSuggestions = false;
  List<String> _nameSuggestions = [];
  List<String> _introSuggestions = [];
  final int _pageCount = 3;

  // Form controllers
  final TextEditingController _anonymousNameController = TextEditingController();
  final TextEditingController _shortIntroController = TextEditingController();
  final TextEditingController _customCityController = TextEditingController();

  // Form data
  String? _selectedAgeRange;
  String? _selectedCity;
  bool _allowSecretMessage = true;
  bool _revealAfterMatch = true;
  String? _voiceMessage;
  
  // Advanced ninja features
  String _mysteryLevel = 'medium';
  bool _ghostMode = false;
  bool _aiCategorization = true;

  // Options
  List<String> _ageRanges = [];
  List<String> _popularCities = [];

  @override
  void initState() {
    super.initState();
    _loadOptions();
    if (widget.isEditing && widget.existingData != null) {
      _loadExistingData();
    }
  }

  void _loadOptions() {
    setState(() {
      _ageRanges = _ninjaService.getAgeRangeOptions();
      _popularCities = _ninjaService.getPopularCities();
    });
  }

  void _loadExistingData() {
    final data = widget.existingData!;
    setState(() {
      _anonymousNameController.text = data['anonymousName'] ?? '';
      _selectedAgeRange = data['ageRange'];
      _selectedCity = data['cityOnly'];
      _shortIntroController.text = data['shortIntro'] ?? '';
      _allowSecretMessage = data['allowSecretMessage'] ?? true;
      _revealAfterMatch = data['revealAfterMatch'] ?? true;
      _voiceMessage = data['voiceMessage'];
      
      // Advanced features
      _mysteryLevel = data['mysteryLevel'] ?? 'medium';
      _ghostMode = data['ghostMode'] ?? false;
      _aiCategorization = data['aiCategorization'] ?? true;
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
                  onPageChanged: (index) {
                    setState(() {
                      _currentPage = index;
                    });
                  },
                  children: [
                    _buildIdentityPage(),
                    _buildPreferencesPage(),
                    _buildFinalPage(),
                  ],
                ),
              ),
              _buildNavigationButtons(),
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
          IconButton(
            icon: Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF6a4c93).withOpacity(0.3),
                    const Color(0xFF6a4c93).withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFF6a4c93).withOpacity(0.3),
                  width: 1,
                ),
              ),
              child: const Icon(
                Icons.arrow_back,
                color: Color(0xFF6a4c93),
                size: 20,
              ),
            ),
            onPressed: () => Navigator.pop(context),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Text(
                      '🥷',
                      style: TextStyle(fontSize: 24),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      widget.isEditing ? 'Edit Ninja Profile' : 'Ninja Mode Setup',
                      style: const TextStyle(
                        color: Color(0xFF6a4c93),
                        fontSize: 24,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                const Text(
                  'Anonymous dating until you both match',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildProgressIndicator() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        children: List.generate(
          _pageCount,
          (index) => Expanded(
            child: Container(
              margin: EdgeInsets.only(right: index < _pageCount - 1 ? 8 : 0),
              height: 4,
              decoration: BoxDecoration(
                gradient: index <= _currentPage
                    ? const LinearGradient(
                        colors: [Color(0xFF6a4c93), Color(0xFF9b59b6)],
                      )
                    : null,
                color: index <= _currentPage ? null : const Color(0xFF1a1a2e),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildIdentityPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionTitle('Create Your Anonymous Identity'),
          const SizedBox(height: 24),
          
          // Anonymous Name
          _buildFormSection(
            title: 'Anonymous Name',
            subtitle: 'Choose a mysterious identity',
            child: Column(
              children: [
                _buildTextField(
                  controller: _anonymousNameController,
                  hintText: 'e.g., MysteriousVikas',
                  validator: (value) {
                    if (value?.isEmpty ?? true) return 'Anonymous name is required';
                    if (!_ninjaService.isValidAnonymousName(value!)) {
                      return 'Name must be 3-20 characters, letters/numbers only';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),
                if (_nameSuggestions.isNotEmpty) ...[
                  _buildSuggestionChips(_nameSuggestions, (suggestion) {
                    _anonymousNameController.text = suggestion;
                  }),
                  const SizedBox(height: 16),
                ],
                _buildSuggestionButton(
                  'Generate Name Ideas',
                  _generateNameSuggestions,
                  _isGeneratingSuggestions,
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 32),
          
          // Age Range
          _buildFormSection(
            title: 'Age Range',
            subtitle: 'Select your age range',
            child: _buildAgeRangeSelector(),
          ),
          
          const SizedBox(height: 32),
          
          // City
          _buildFormSection(
            title: 'City',
            subtitle: 'Where are you located?',
            child: _buildCitySelector(),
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
          _buildSectionTitle('Profile & Preferences'),
          const SizedBox(height: 24),
          
          // Short Intro
          _buildFormSection(
            title: 'Short Introduction',
            subtitle: 'Tell something intriguing about yourself',
            child: Column(
              children: [
                _buildTextField(
                  controller: _shortIntroController,
                  hintText: 'Love mystery and deep conversations...',
                  maxLines: 3,
                  maxLength: 200,
                  validator: (value) {
                    if (value?.isEmpty ?? true) return 'Introduction is required';
                    if (!_ninjaService.isValidIntro(value!)) {
                      return 'Introduction must be 10-200 characters';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),
                if (_introSuggestions.isNotEmpty) ...[
                  _buildSuggestionChips(_introSuggestions, (suggestion) {
                    _shortIntroController.text = suggestion;
                  }),
                  const SizedBox(height: 16),
                ],
                _buildSuggestionButton(
                  'Generate Intro Ideas',
                  _generateIntroSuggestions,
                  _isGeneratingSuggestions,
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 32),
          
          // Advanced Ninja Features
          _buildFormSection(
            title: 'Advanced Features',
            subtitle: 'Enhanced anonymity and discovery options',
            child: Column(
              children: [
                _buildMysteryLevelSelector(),
                const SizedBox(height: 16),
                _buildToggleOption(
                  title: 'Ghost Mode',
                  subtitle: 'Hide your activity completely from other users',
                  value: _ghostMode,
                  onChanged: (value) => setState(() => _ghostMode = value),
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 32),
          
          // Privacy Settings
          _buildFormSection(
            title: 'Privacy Settings',
            subtitle: 'Control your anonymous experience',
            child: Column(
              children: [
                _buildToggleOption(
                  title: 'Allow Secret Messages',
                  subtitle: 'Let others send you anonymous messages',
                  value: _allowSecretMessage,
                  onChanged: (value) => setState(() => _allowSecretMessage = value),
                ),
                const SizedBox(height: 16),
                _buildToggleOption(
                  title: 'Reveal After Match',
                  subtitle: 'Automatically reveal identity when you both match',
                  value: _revealAfterMatch,
                  onChanged: (value) => setState(() => _revealAfterMatch = value),
                ),
                const SizedBox(height: 16),
                _buildToggleOption(
                  title: 'AI Categorization',
                  subtitle: 'Let AI suggest compatibility hints based on your profile',
                  value: _aiCategorization,
                  onChanged: (value) => setState(() => _aiCategorization = value),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFinalPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionTitle('Profile Summary'),
          const SizedBox(height: 24),
          
          // Profile Preview
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF6a4c93).withOpacity(0.2),
                  const Color(0xFF6a4c93).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: const Color(0xFF6a4c93).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            const Color(0xFF6a4c93).withOpacity(0.3),
                            const Color(0xFF6a4c93).withOpacity(0.2),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Text('🥷', style: TextStyle(fontSize: 24)),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _anonymousNameController.text.isNotEmpty 
                                ? _anonymousNameController.text 
                                : 'Anonymous',
                            style: const TextStyle(
                              color: Color(0xFF6a4c93),
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${_selectedAgeRange ?? 'Age range'} • ${_selectedCity ?? 'City'}',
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
                    color: const Color(0xFF1a1a2e).withOpacity(0.5),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _shortIntroController.text.isNotEmpty 
                        ? _shortIntroController.text 
                        : 'Your introduction will appear here...',
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 14,
                      height: 1.4,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                _buildPreviewRow('Secret Messages', _allowSecretMessage ? 'Enabled' : 'Disabled'),
                _buildPreviewRow('Reveal After Match', _revealAfterMatch ? 'Yes' : 'No'),
                _buildPreviewRow('Mystery Level', _mysteryLevel.toUpperCase()),
                _buildPreviewRow('Ghost Mode', _ghostMode ? 'Enabled' : 'Disabled'),
                _buildPreviewRow('AI Categorization', _aiCategorization ? 'Enabled' : 'Disabled'),
              ],
            ),
          ),
          
          const SizedBox(height: 32),
          
          // Final notes
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFF1a1a2e).withOpacity(0.3),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFF6a4c93).withOpacity(0.2),
                width: 1,
              ),
            ),
            child: Column(
              children: [
                const Icon(
                  Icons.security,
                  color: Color(0xFF6a4c93),
                  size: 24,
                ),
                const SizedBox(height: 8),
                const Text(
                  'Your Privacy is Protected',
                  style: TextStyle(
                    color: Color(0xFF6a4c93),
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Your real identity stays hidden until you choose to reveal it or both match.',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                    height: 1.4,
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(
        color: Color(0xFF6a4c93),
        fontSize: 20,
        fontWeight: FontWeight.w700,
      ),
    );
  }

  Widget _buildFormSection({
    required String title,
    required String subtitle,
    required Widget child,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          subtitle,
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 14,
          ),
        ),
        const SizedBox(height: 16),
        child,
      ],
    );
  }

  Widget _buildTextField({
    required TextEditingController controller,
    required String hintText,
    int maxLines = 1,
    int? maxLength,
    String? Function(String?)? validator,
  }) {
    return TextFormField(
      controller: controller,
      maxLines: maxLines,
      maxLength: maxLength,
      style: const TextStyle(color: Colors.white),
      decoration: InputDecoration(
        hintText: hintText,
        hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
        filled: true,
        fillColor: const Color(0xFF1a1a2e).withOpacity(0.5),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: const Color(0xFF6a4c93).withOpacity(0.3),
          ),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: const Color(0xFF6a4c93).withOpacity(0.3),
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(
            color: Color(0xFF6a4c93),
            width: 2,
          ),
        ),
      ),
      validator: validator,
    );
  }

  Widget _buildAgeRangeSelector() {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: _ageRanges.map((range) {
        final isSelected = _selectedAgeRange == range;
        return GestureDetector(
          onTap: () => setState(() => _selectedAgeRange = range),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              gradient: isSelected
                  ? const LinearGradient(
                      colors: [Color(0xFF6a4c93), Color(0xFF9b59b6)],
                    )
                  : null,
              color: isSelected ? null : const Color(0xFF1a1a2e).withOpacity(0.5),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isSelected 
                    ? const Color(0xFF6a4c93) 
                    : const Color(0xFF6a4c93).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Text(
              range,
              style: TextStyle(
                color: isSelected ? Colors.white : const Color(0xFF9CABBA),
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildCitySelector() {
    return Column(
      children: [
        // Popular cities
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: _popularCities.take(10).map((city) {
            final isSelected = _selectedCity == city;
            return GestureDetector(
              onTap: () => setState(() {
                _selectedCity = city;
                _customCityController.clear();
              }),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(
                  gradient: isSelected
                      ? const LinearGradient(
                          colors: [Color(0xFF6a4c93), Color(0xFF9b59b6)],
                        )
                      : null,
                  color: isSelected ? null : const Color(0xFF1a1a2e).withOpacity(0.5),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isSelected 
                        ? const Color(0xFF6a4c93) 
                        : const Color(0xFF6a4c93).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Text(
                  city,
                  style: TextStyle(
                    color: isSelected ? Colors.white : const Color(0xFF9CABBA),
                    fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),
        // Custom city input
        Row(
          children: [
            const Text(
              'Or type your city:',
              style: TextStyle(
                color: Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: TextFormField(
                controller: _customCityController,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  hintText: 'Enter city name',
                  hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
                  filled: true,
                  fillColor: const Color(0xFF1a1a2e).withOpacity(0.5),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide(
                      color: const Color(0xFF6a4c93).withOpacity(0.3),
                    ),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide(
                      color: const Color(0xFF6a4c93).withOpacity(0.3),
                    ),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(
                      color: Color(0xFF6a4c93),
                      width: 2,
                    ),
                  ),
                ),
                onChanged: (value) {
                  if (value.isNotEmpty) {
                    setState(() => _selectedCity = value);
                  }
                },
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildMysteryLevelSelector() {
    final levels = [
      {'value': 'low', 'title': 'Low Mystery', 'subtitle': 'Show more profile hints'},
      {'value': 'medium', 'title': 'Medium Mystery', 'subtitle': 'Balanced anonymity'},
      {'value': 'high', 'title': 'High Mystery', 'subtitle': 'Maximum anonymity'},
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Mystery Level',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Control how much information others can see about you',
          style: TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 14,
          ),
        ),
        const SizedBox(height: 12),
        ...levels.map((level) {
          final isSelected = _mysteryLevel == level['value'];
          return Container(
            margin: const EdgeInsets.only(bottom: 8),
            child: GestureDetector(
              onTap: () => setState(() => _mysteryLevel = level['value']!),
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: isSelected
                      ? LinearGradient(
                          colors: [
                            const Color(0xFF6a4c93).withOpacity(0.3),
                            const Color(0xFF6a4c93).withOpacity(0.1),
                          ],
                        )
                      : null,
                  color: isSelected ? null : const Color(0xFF1a1a2e).withOpacity(0.3),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isSelected 
                        ? const Color(0xFF6a4c93) 
                        : const Color(0xFF6a4c93).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: isSelected 
                            ? const Color(0xFF6a4c93).withOpacity(0.3)
                            : const Color(0xFF9CABBA).withOpacity(0.2),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(
                        level['value'] == 'low' ? Icons.visibility :
                        level['value'] == 'medium' ? Icons.visibility_outlined :
                        Icons.visibility_off,
                        color: isSelected ? const Color(0xFF6a4c93) : const Color(0xFF9CABBA),
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            level['title']!,
                            style: TextStyle(
                              color: isSelected ? const Color(0xFF6a4c93) : Colors.white,
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            level['subtitle']!,
                            style: const TextStyle(
                              color: Color(0xFF9CABBA),
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (isSelected) ...[
                      const Icon(
                        Icons.check_circle,
                        color: Color(0xFF6a4c93),
                        size: 20,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          );
        }).toList(),
      ],
    );
  }

  Widget _buildToggleOption({
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e).withOpacity(0.5),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: const Color(0xFF6a4c93).withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
          Switch(
            value: value,
            onChanged: onChanged,
            activeColor: const Color(0xFF6a4c93),
            activeTrackColor: const Color(0xFF6a4c93).withOpacity(0.3),
            inactiveThumbColor: const Color(0xFF9CABBA),
            inactiveTrackColor: const Color(0xFF1a1a2e),
          ),
        ],
      ),
    );
  }

  Widget _buildSuggestionChips(List<String> suggestions, Function(String) onTap) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: suggestions.map((suggestion) {
        return GestureDetector(
          onTap: () => onTap(suggestion),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFF1a1a2e).withOpacity(0.5),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: const Color(0xFF6a4c93).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  suggestion,
                  style: const TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 12,
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(
                  Icons.add,
                  color: Color(0xFF6a4c93),
                  size: 16,
                ),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildSuggestionButton(String text, VoidCallback onPressed, bool isLoading) {
    return GestureDetector(
      onTap: isLoading ? null : onPressed,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              const Color(0xFF6a4c93).withOpacity(0.2),
              const Color(0xFF6a4c93).withOpacity(0.1),
            ],
          ),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: const Color(0xFF6a4c93).withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (isLoading) ...[
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF6a4c93)),
                ),
              ),
              const SizedBox(width: 8),
            ] else ...[
              const Icon(
                Icons.auto_awesome,
                color: Color(0xFF6a4c93),
                size: 16,
              ),
              const SizedBox(width: 8),
            ],
            Text(
              text,
              style: const TextStyle(
                color: Color(0xFF6a4c93),
                fontSize: 14,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPreviewRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 14,
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              color: Color(0xFF6a4c93),
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNavigationButtons() {
    return Container(
      padding: const EdgeInsets.all(20),
      child: Row(
        children: [
          if (_currentPage > 0)
            Expanded(
              child: GestureDetector(
                onTap: _previousPage,
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF1a1a2e).withOpacity(0.5),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: const Color(0xFF6a4c93).withOpacity(0.3),
                      width: 1,
                    ),
                  ),
                  child: const Text(
                    'Previous',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ),
          if (_currentPage > 0) const SizedBox(width: 16),
          Expanded(
            flex: _currentPage == 0 ? 1 : 1,
            child: GestureDetector(
              onTap: _isLoading ? null : (_currentPage == _pageCount - 1 ? _setupProfile : _nextPage),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF6a4c93), Color(0xFF9b59b6)],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF6a4c93).withOpacity(0.3),
                      blurRadius: 12,
                      spreadRadius: 1,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (_isLoading) ...[
                      const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                        ),
                      ),
                      const SizedBox(width: 12),
                    ],
                    Text(
                      _currentPage == _pageCount - 1 
                          ? (widget.isEditing ? 'Update Profile' : 'Complete Setup')
                          : 'Next',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    if (!_isLoading && _currentPage < _pageCount - 1) ...[
                      const SizedBox(width: 8),
                      const Icon(
                        Icons.arrow_forward,
                        color: Colors.white,
                        size: 20,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _nextPage() {
    if (_currentPage < _pageCount - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  void _previousPage() {
    if (_currentPage > 0) {
      _pageController.previousPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  Future<void> _generateNameSuggestions() async {
    setState(() => _isGeneratingSuggestions = true);
    try {
      final suggestions = await _ninjaService.generateAnonymousNameSuggestions(
        interests: ['mystery', 'adventure', 'romance'], // Default interests for ninja mode
        age: _selectedAgeRange != null ? _parseAgeFromRange(_selectedAgeRange!) : null,
      );
      setState(() => _nameSuggestions = suggestions);
    } catch (e) {
      if (kDebugMode) {
        print('Error generating name suggestions: $e');
      }
    } finally {
      setState(() => _isGeneratingSuggestions = false);
    }
  }

  // Helper method to parse age from age range
  int? _parseAgeFromRange(String ageRange) {
    try {
      // Extract the first number from ranges like "25-30", "30-35", etc.
      final match = RegExp(r'^(\d+)').firstMatch(ageRange);
      if (match != null) {
        return int.parse(match.group(1)!);
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  Future<void> _generateIntroSuggestions() async {
    setState(() => _isGeneratingSuggestions = true);
    try {
      final suggestions = await _ninjaService.generateIntroSuggestions(
        ageRange: _selectedAgeRange,
        city: _selectedCity,
        interests: ['travel', 'music', 'art'], // Default interests
      );
      setState(() => _introSuggestions = suggestions);
    } catch (e) {
      if (kDebugMode) {
        print('Error generating intro suggestions: $e');
      }
    } finally {
      setState(() => _isGeneratingSuggestions = false);
    }
  }

  Future<void> _setupProfile() async {
    if (!_validateForm()) return;

    setState(() => _isLoading = true);

    try {
      Map<String, dynamic>? result;
      
      if (widget.isEditing) {
        result = await _ninjaService.updateNinjaProfile(
          anonymousName: _anonymousNameController.text.trim(),
          ageRange: _selectedAgeRange!,
          cityOnly: _selectedCity!,
          shortIntro: _shortIntroController.text.trim(),
          voiceMessage: _voiceMessage,
          allowSecretMessage: _allowSecretMessage,
          revealAfterMatch: _revealAfterMatch,
        );
      } else {
        result = await _ninjaService.setupNinjaProfile(
          anonymousName: _anonymousNameController.text.trim(),
          ageRange: _selectedAgeRange!,
          cityOnly: _selectedCity!,
          shortIntro: _shortIntroController.text.trim(),
          voiceMessage: _voiceMessage,
          allowSecretMessage: _allowSecretMessage,
          revealAfterMatch: _revealAfterMatch,
        );
      }

      if (result != null && result['success'] == true) {
        _showSnackBar(
          widget.isEditing 
              ? 'Ninja profile updated successfully!' 
              : 'Ninja mode setup completed!',
          isError: false,
        );

        // If not editing, switch to ninja mode and navigate to main app
        if (!widget.isEditing) {
          await _modeService.switchActiveMode('ninja');
          if (mounted) {
            Navigator.of(context).pushAndRemoveUntil(
              MaterialPageRoute(builder: (context) => const MainAppScaffold()),
              (route) => false,
            );
          }
        } else {
          // If editing, just go back
          if (mounted) {
            Navigator.pop(context, true);
          }
        }
      } else {
        _showSnackBar(
          'Failed to ${widget.isEditing ? 'update' : 'setup'} ninja profile. Please try again.',
          isError: true,
        );
      }
    } catch (e) {
      if (kDebugMode) {
        print('Error in ninja setup: $e');
      }
      _showSnackBar(
        'An error occurred. Please try again.',
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  bool _validateForm() {
    if (_anonymousNameController.text.trim().isEmpty) {
      _showSnackBar('Please enter an anonymous name', isError: true);
      return false;
    }

    if (!_ninjaService.isValidAnonymousName(_anonymousNameController.text.trim())) {
      _showSnackBar('Anonymous name must be 3-20 characters, letters/numbers only', isError: true);
      return false;
    }

    if (_selectedAgeRange == null) {
      _showSnackBar('Please select an age range', isError: true);
      return false;
    }

    if (_selectedCity == null || 
        (_selectedCity!.isEmpty && _customCityController.text.trim().isEmpty)) {
      _showSnackBar('Please select or enter a city', isError: true);
      return false;
    }

    if (_shortIntroController.text.trim().isEmpty) {
      _showSnackBar('Please enter a short introduction', isError: true);
      return false;
    }

    if (!_ninjaService.isValidIntro(_shortIntroController.text.trim())) {
      _showSnackBar('Introduction must be 10-200 characters', isError: true);
      return false;
    }

    // Update city if custom city was entered
    if (_customCityController.text.trim().isNotEmpty) {
      _selectedCity = _customCityController.text.trim();
    }

    return true;
  }

  void _showSnackBar(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? Colors.red : const Color(0xFF6a4c93),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    );
  }

  @override
  void dispose() {
    _pageController.dispose();
    _anonymousNameController.dispose();
    _shortIntroController.dispose();
    _customCityController.dispose();
    super.dispose();
  }
}