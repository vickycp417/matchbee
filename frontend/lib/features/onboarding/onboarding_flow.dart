import 'dart:convert';
import 'dart:io';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/home/home_screen.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:geolocator/geolocator.dart';
import 'package:searchfield/searchfield.dart';
import 'package:dart_jsonwebtoken/dart_jsonwebtoken.dart';

class OnboardingData {
  String token;
  String? userId;
  String name = '';
  String email = '';
  String gender = '';
  String bio = '';
  List<String> interests = [];
  String height = '';
  String weight = '';
  String hometown = '';
  String job = '';
  String education = '';
  String? exercise;
  String? drinking;
  String? smoking;
  List<String> lookingFor = [];
  String? kids;
  String? zodiac;
  String? religion;
  String? dateOfBirth;
  List<String> profilePictures = [];
  String? selfiePath;
  double? latitude;
  double? longitude;

  OnboardingData({required this.token}) {
    _decodeToken();
  }

  void _decodeToken() {
    try {
      // Decode JWT without verification (since we trust it from our backend)
      final jwt = JWT.decode(token);
      final payload = jwt.payload as Map<String, dynamic>;

      userId = payload['id']?.toString();
      if (email.isEmpty && payload['email'] != null) {
        email = payload['email'].toString();
      }
      print('Debug - Extracted userId: $userId, email: $email');
    } catch (e) {
      // If token decoding fails, continue without userId
    }
  }

  Map<String, dynamic> toJson() => {
    'userId': userId,
    'name': name,
    'email': email,
    'gender': gender,
    'bio': bio,
    'interests': interests,
    'height': height,
    'weight': weight,
    'hometown': hometown,
    'job': job,
    'education': education,
    'exercise': exercise,
    'drinking': drinking,
    'smoking': smoking,
    'lookingFor': lookingFor,
    'kids': kids,
    'zodiac': zodiac,
    'religion': religion,
    'dateOfBirth': dateOfBirth,
    'latitude': latitude,
    'longitude': longitude,
  };
}

class OnboardingFlow extends StatefulWidget {
  final String token;
  final String? email;
  const OnboardingFlow({required this.token, this.email, super.key});

  @override
  State<OnboardingFlow> createState() => _OnboardingFlowState();
}

class _OnboardingFlowState extends State<OnboardingFlow> {
  final PageController _pageController = PageController();
  late OnboardingData _data;
  int _currentStep = 0;
  final int _totalSteps = 5;

  @override
  void initState() {
    super.initState();
    _data = OnboardingData(token: widget.token);
    if (widget.email != null) {
      _data.email = widget.email!;
    }
  }

  void _nextStep() {
    if (_currentStep < _totalSteps - 1) {
      setState(() => _currentStep++);
      _pageController.nextPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  void _previousStep() {
    if (_currentStep > 0) {
      setState(() => _currentStep--);
      _pageController.previousPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  Future<void> _submitProfile() async {
    try {
      // Ensure we have current location
      if (_data.latitude == null || _data.longitude == null) {
        bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
        LocationPermission permission = await Geolocator.checkPermission();

        if (!serviceEnabled) {
          await Geolocator.openLocationSettings();
          return;
        }

        if (permission == LocationPermission.denied) {
          permission = await Geolocator.requestPermission();
          if (permission == LocationPermission.denied) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Location permission is required to submit.'),
              ),
            );
            return;
          }
        }

        if (permission == LocationPermission.deniedForever) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Location permissions are permanently denied.'),
            ),
          );
          return;
        }

        Position position = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
        );
        _data.latitude = position.latitude;
        _data.longitude = position.longitude;
      }

      // Prepare fields for multipart request
      final Map<String, String> fields = {
        "token": _data.token,
        "userId": _data.userId ?? "",
        "name": _data.name,
        "email": _data.email,
        "gender": _data.gender,
        "bio": _data.bio,
        "height": _data.height,
        "weight": _data.weight,
        "hometown": _data.hometown,
        "job": _data.job,
        "education": _data.education,
        "exercise": _data.exercise ?? "",
        "drinking": _data.drinking ?? "",
        "smoking": _data.smoking ?? "",
        "lookingFor": jsonEncode(_data.lookingFor),
        "kids": _data.kids ?? "",
        "zodiac": _data.zodiac ?? "",
        "religion": _data.religion ?? "",
        "dateOfBirth": _data.dateOfBirth ?? "",
        "latitude": _data.latitude.toString(),
        "longitude": _data.longitude.toString(),
        "interests": jsonEncode(_data.interests),
      };

      final apiService = ApiService();
      print('🚀 SUBMITTING PROFILE - Making multipart request...');

      var response = await apiService.multipartPost(
        '/api/users/register',
        fields,
        _data.profilePictures,
        _data.selfiePath,
        headers: {'Authorization': 'Bearer ${_data.token}'},
      );

      print('📥 PROFILE SUBMISSION RESPONSE: Status ${response.statusCode}');

      if (response.statusCode == 200) {
        print('✅ SUCCESS RESPONSE - Reading response body...');
        var responseBody = await response.stream.bytesToString();
        print('📄 Response body length: ${responseBody.length} characters');
        print(
          '📄 Response body preview: ${responseBody.length > 200 ? responseBody.substring(0, 200) + '...' : responseBody}',
        );

        final data = jsonDecode(responseBody);
        print('✅ PARSED JSON RESPONSE: ${data.keys}');

        // Extract user data and userId
        final userData = data['user'] ?? data;
        final userId = userData['_id'] ?? userData['id'] ?? _data.userId;
        final token = data['token'] ?? _data.token;

        // Store user data, token, and userId
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('user', jsonEncode(userData));
        await prefs.setString('token', token);
        await prefs.setString('userId', userId?.toString() ?? '');
        await prefs.setBool('onboarding_completed', true);

        // Debug: Print what we're storing
        print('Debug - Storing userId: $userId');
        print('Debug - Storing token: ${token.substring(0, 20)}...');
        print('Debug - User data keys: ${userData.keys}');

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile created successfully!')),
        );

        Navigator.pushAndRemoveUntil(
          context,
          MaterialPageRoute(builder: (_) => const HomeScreen()),
          (route) => false,
        );
      } else {
        print('❌ ERROR RESPONSE: Status ${response.statusCode}');
        var errorBody = await response.stream.bytesToString();
        print('❌ Error body: $errorBody');
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: ${response.statusCode}\n$errorBody')),
        );
      }
    } catch (e, stackTrace) {
      print('❌ PROFILE SUBMISSION EXCEPTION: $e');
      print('❌ Stack trace: $stackTrace');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Error: ${e.toString()}')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: themeManager.backgroundColor,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading:
            _currentStep > 0
                ? IconButton(
                  icon: Icon(Icons.arrow_back, color: themeManager.textColor),
                  onPressed: _previousStep,
                )
                : null,
        actions: [
          TextButton(
            onPressed:
                () => Navigator.pushReplacement(
                  context,
                  MaterialPageRoute(builder: (_) => const HomeScreen()),
                ),
            child: Text(
              'Skip',
              style: TextStyle(
                color: themeManager.textColor.withValues(alpha: 0.7),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            // Progress indicator
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              child: Row(
                children: List.generate(_totalSteps, (index) {
                  return Expanded(
                    child: Container(
                      height: 4,
                      margin: EdgeInsets.only(
                        right: index < _totalSteps - 1 ? 8 : 0,
                      ),
                      decoration: BoxDecoration(
                        color:
                            index <= _currentStep
                                ? themeManager.primaryColor
                                : themeManager.primaryColor.withValues(
                                  alpha: 0.2,
                                ),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  );
                }),
              ),
            ),
            // Content
            Expanded(
              child: PageView(
                controller: _pageController,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  _BasicInfoStep(data: _data, onNext: _nextStep),
                  _PersonalityStep(data: _data, onNext: _nextStep),
                  _InterestsStep(data: _data, onNext: _nextStep),
                  _PersonalDetailsStep(data: _data, onNext: _nextStep),
                  _PhotosStep(data: _data, onSubmit: _submitProfile),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// Step 1: Basic Info
class _BasicInfoStep extends StatefulWidget {
  final OnboardingData data;
  final VoidCallback onNext;

  const _BasicInfoStep({required this.data, required this.onNext});

  @override
  State<_BasicInfoStep> createState() => _BasicInfoStepState();
}

class _BasicInfoStepState extends State<_BasicInfoStep> {
  final _nameController = TextEditingController();
  final _bioController = TextEditingController();
  String? _selectedGender;

  final List<Map<String, String>> _genders = [
    {'label': 'Male', 'emoji': '🕺'},
    {'label': 'Bearded Guy', 'emoji': '🧔'},
    {'label': 'Superhero Man', 'emoji': '🦸‍♂️'},
    {'label': 'Female', 'emoji': '💃'},
    {'label': 'Princess', 'emoji': '👸'},
    {'label': 'Superhero Woman', 'emoji': '🦸‍♀️'},
    {'label': 'Non-binary', 'emoji': '🧑‍🎤'},
    {'label': 'Unicorn', 'emoji': '🦄'},
    {'label': 'Robot', 'emoji': '🤖'},
    {'label': 'Alien', 'emoji': '👽'},
    {'label': 'Gen Z', 'emoji': '🧑‍🦱'},
    {'label': 'It\'s Complicated', 'emoji': '🌀'},
    {'label': 'Prefer Not to Say', 'emoji': '🙈'},
    {'label': 'Custom', 'emoji': '✨'},
  ];

  @override
  void initState() {
    super.initState();
    _nameController.text = widget.data.name;
    _bioController.text = widget.data.bio;
    _selectedGender = widget.data.gender.isNotEmpty ? widget.data.gender : null;
  }

  bool get _canContinue =>
      _nameController.text.isNotEmpty &&
      _bioController.text.isNotEmpty &&
      _selectedGender != null;

  void _continue() {
    widget.data.name = _nameController.text;
    widget.data.bio = _bioController.text;
    widget.data.gender = _selectedGender!;
    widget.onNext();
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: SingleChildScrollView(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: MediaQuery.of(context).size.height - 200,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Let\'s get to know you! 👋',
                style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.bold,
                  color: themeManager.textColor,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Tell us a bit about yourself',
                style: TextStyle(
                  fontSize: 16,
                  color: themeManager.textColor.withValues(alpha: 0.7),
                ),
              ),
              const SizedBox(height: 32),

              // Name field
              TextField(
                controller: _nameController,
                decoration: InputDecoration(
                  labelText: 'Your name',
                  prefixIcon: const Icon(Icons.person),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 24),

              // Gender selection
              Text(
                'I am...',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: themeManager.textColor,
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 12,
                runSpacing: 12,
                children:
                    _genders.map((gender) {
                      final isSelected = _selectedGender == gender['label'];
                      return GestureDetector(
                        onTap:
                            () => setState(
                              () => _selectedGender = gender['label'],
                            ),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 12,
                          ),
                          decoration: BoxDecoration(
                            color:
                                isSelected
                                    ? themeManager.primaryColor.withValues(
                                      alpha: 0.15,
                                    )
                                    : themeManager.cardColor,
                            borderRadius: BorderRadius.circular(25),
                            border: Border.all(
                              color:
                                  isSelected
                                      ? themeManager.primaryColor
                                      : Colors.transparent,
                              width: 2,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                gender['emoji']!,
                                style: const TextStyle(fontSize: 20),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                gender['label']!,
                                style: TextStyle(
                                  color:
                                      isSelected
                                          ? themeManager.primaryColor
                                          : themeManager.textColor,
                                  fontWeight:
                                      isSelected
                                          ? FontWeight.bold
                                          : FontWeight.normal,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }).toList(),
              ),
              const SizedBox(height: 24),

              // Bio field with AI features
              _BioFieldWithAI(
                controller: _bioController,
                onChanged: () => setState(() {}),
              ),

              const SizedBox(height: 40),

              // Continue button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _canContinue ? _continue : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: themeManager.primaryColor,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: const Text(
                    'Continue',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// Step 2: Personality & Lifestyle
class _PersonalityStep extends StatefulWidget {
  final OnboardingData data;
  final VoidCallback onNext;

  const _PersonalityStep({required this.data, required this.onNext});

  @override
  State<_PersonalityStep> createState() => _PersonalityStepState();
}

class _PersonalityStepState extends State<_PersonalityStep> {
  final Map<String, List<String>> _options = {
    'exercise': [
      'I do',
      'Not into it',
      'Rarely',
      'Only if running from a bear',
      'Depends on my mood',
    ],
    'drinking': [
      'Cheers!',
      'Not my thing',
      'Socially',
      'Only on weekends',
      'Only if it\'s free',
    ],
    'smoking': [
      'Nope',
      'Occasionally',
      'Only at parties',
      'Only when my food is on fire',
      'Trying to quit',
    ],
    'lookingFor': [
      'Life partner',
      'Something casual',
      'Just friends',
      'One night adventure',
      'Intimacy',
      'Partner in crime',
      'Someone to share memes with',
    ],
  };

  Map<String, String> _selected = {};
  Set<String> _selectedLookingFor = {};

  @override
  void initState() {
    super.initState();
    _selected = {
      'exercise': widget.data.exercise ?? '',
      'drinking': widget.data.drinking ?? '',
      'smoking': widget.data.smoking ?? '',
    };
    _selectedLookingFor = widget.data.lookingFor.toSet();
  }

  bool get _canContinue =>
      _selected.values.where((v) => v.isNotEmpty).length >= 2 ||
      _selectedLookingFor.isNotEmpty;

  void _continue() {
    widget.data.exercise = _selected['exercise'];
    widget.data.drinking = _selected['drinking'];
    widget.data.smoking = _selected['smoking'];
    widget.data.lookingFor = _selectedLookingFor.toList();
    widget.onNext();
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Your vibe ✨',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Help others get to know your lifestyle',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 32),

          Expanded(
            child: ListView(
              children:
                  _options.entries.map((entry) {
                    final key = entry.key;
                    final options = entry.value;
                    final title =
                        {
                          'exercise': 'Exercise?',
                          'drinking': 'Drinking?',
                          'smoking': 'Smoking?',
                          'lookingFor': 'Looking for?',
                        }[key]!;

                    if (key == 'lookingFor') {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '$title (Select multiple)',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                              color: themeManager.textColor,
                            ),
                          ),
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children:
                                options.map((option) {
                                  final isSelected = _selectedLookingFor
                                      .contains(option);
                                  return GestureDetector(
                                    onTap:
                                        () => setState(() {
                                          if (isSelected) {
                                            _selectedLookingFor.remove(option);
                                          } else {
                                            _selectedLookingFor.add(option);
                                          }
                                        }),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 16,
                                        vertical: 10,
                                      ),
                                      decoration: BoxDecoration(
                                        color:
                                            isSelected
                                                ? themeManager.primaryColor
                                                    .withValues(alpha: 0.15)
                                                : themeManager.cardColor,
                                        borderRadius: BorderRadius.circular(20),
                                        border: Border.all(
                                          color:
                                              isSelected
                                                  ? themeManager.primaryColor
                                                  : Colors.transparent,
                                          width: 2,
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          if (isSelected)
                                            Icon(
                                              Icons.check_circle,
                                              color: themeManager.primaryColor,
                                              size: 16,
                                            ),
                                          if (isSelected)
                                            const SizedBox(width: 4),
                                          Text(
                                            option,
                                            style: TextStyle(
                                              color:
                                                  isSelected
                                                      ? themeManager
                                                          .primaryColor
                                                      : themeManager.textColor,
                                              fontWeight:
                                                  isSelected
                                                      ? FontWeight.bold
                                                      : FontWeight.normal,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                }).toList(),
                          ),
                          const SizedBox(height: 24),
                        ],
                      );
                    }

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: themeManager.textColor,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children:
                              options.map((option) {
                                final isSelected = _selected[key] == option;
                                return GestureDetector(
                                  onTap:
                                      () => setState(
                                        () => _selected[key] = option,
                                      ),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 16,
                                      vertical: 10,
                                    ),
                                    decoration: BoxDecoration(
                                      color:
                                          isSelected
                                              ? themeManager.primaryColor
                                                  .withValues(alpha: 0.15)
                                              : themeManager.cardColor,
                                      borderRadius: BorderRadius.circular(20),
                                      border: Border.all(
                                        color:
                                            isSelected
                                                ? themeManager.primaryColor
                                                : Colors.transparent,
                                        width: 2,
                                      ),
                                    ),
                                    child: Text(
                                      option,
                                      style: TextStyle(
                                        color:
                                            isSelected
                                                ? themeManager.primaryColor
                                                : themeManager.textColor,
                                        fontWeight:
                                            isSelected
                                                ? FontWeight.bold
                                                : FontWeight.normal,
                                      ),
                                    ),
                                  ),
                                );
                              }).toList(),
                        ),
                        const SizedBox(height: 24),
                      ],
                    );
                  }).toList(),
            ),
          ),

          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _canContinue ? _continue : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Continue',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// step 3: Interests

class _InterestsStep extends StatefulWidget {
  final OnboardingData data;
  final VoidCallback onNext;

  const _InterestsStep({required this.data, required this.onNext});

  @override
  State<_InterestsStep> createState() => _InterestsStepState();
}

class _InterestsStepState extends State<_InterestsStep> {
  final List<String> _popularInterests = [
    'Fishing',
    'Hiking',
    'Music',
    'Reading',
    'Travel',
    'Cooking',
    'Photography',
    'Sports',
    'Movies',
    'Art',
    'Fitness',
    'Gaming',
    'Gardening',
    'Dogs',
    'Cats',
    'Coffee',
    'Wine',
    'Beach',
    'Mountains',
    'Comedy',
  ];

  final Set<String> _selectedInterests = {};
  final _searchController = TextEditingController();
  List<String> _searchSuggestions = [];

  @override
  void initState() {
    super.initState();
    _selectedInterests.addAll(widget.data.interests);
  }

  bool get _canContinue => _selectedInterests.isNotEmpty;

  void _continue() {
    widget.data.interests = _selectedInterests.toList();
    widget.onNext();
  }

  Future<void> _fetchSearchSuggestions(String prefix) async {
    if (prefix.isEmpty) {
      setState(() => _searchSuggestions = []);
      return;
    }
    try {
      final data = await ApiService().getDecrypted(
        '/api/interests/search?prefix=$prefix',
      );
      print('🔍 INTERESTS SEARCH UI RECEIVED DATA: $data');
      print('🔍 INTERESTS SEARCH DATA KEYS: ${data.keys}');
      print('🔍 INTERESTS SUGGESTIONS FIELD: ${data['suggestions']}');

      if (data['suggestions'] != null) {
        setState(() {
          _searchSuggestions = List<String>.from(data['suggestions']);
        });
        print(
          '🔍 INTERESTS UI UPDATED WITH ${_searchSuggestions.length} SUGGESTIONS',
        );
      } else {
        print('❌ NO suggestions FIELD IN INTERESTS RESPONSE');
      }
    } catch (e) {
      print('❌ INTERESTS SEARCH UI ERROR: $e');
    }
  }

  Future<void> _fetchRelatedSuggestions(String selected) async {
    try {
      final data = await ApiService().getDecrypted(
        '/api/interests/suggest?selected=$selected',
      );
      setState(() {
        // Add new related suggestions to the popular interests if not already present
        for (final s in data['suggestions']) {
          if (!_popularInterests.contains(s)) {
            _popularInterests.add(s);
          }
        }
      });
    } catch (e) {
      // Handle error silently
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'What do you love? 💕',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Pick your interests (${_selectedInterests.length}/10 selected)',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 24),

          // Search field
          TextField(
            controller: _searchController,
            decoration: InputDecoration(
              hintText: 'Search or add custom interests...',
              prefixIcon: const Icon(Icons.search),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            onChanged: _fetchSearchSuggestions,
            onSubmitted: (value) {
              if (value.isNotEmpty && !_selectedInterests.contains(value)) {
                setState(() => _selectedInterests.add(value));
                _searchController.clear();
              }
            },
          ),
          const SizedBox(height: 16),

          // Search suggestions
          if (_searchSuggestions.isNotEmpty)
            Container(
              margin: const EdgeInsets.only(bottom: 16),
              constraints: const BoxConstraints(maxHeight: 150),
              decoration: BoxDecoration(
                color: themeManager.cardColor,
                border: Border.all(
                  color: themeManager.primaryColor.withValues(alpha: 0.2),
                ),
                borderRadius: BorderRadius.circular(12),
                boxShadow: [
                  BoxShadow(
                    color: themeManager.primaryColor.withValues(alpha: 0.05),
                    blurRadius: 4,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: _searchSuggestions.length,
                itemBuilder: (context, index) {
                  final suggestion = _searchSuggestions[index];
                  return ListTile(
                    title: Text(
                      suggestion,
                      style: TextStyle(color: themeManager.textColor),
                    ),
                    onTap: () async {
                      if (_selectedInterests.length < 10 &&
                          !_selectedInterests.contains(suggestion)) {
                        setState(() {
                          _selectedInterests.add(suggestion);
                          _searchController.clear();
                          _searchSuggestions = [];
                        });
                        await _fetchRelatedSuggestions(suggestion);
                      }
                    },
                    hoverColor: themeManager.primaryColor.withValues(
                      alpha: 0.08,
                    ),
                  );
                },
              ),
            ),

          // Selected interests
          if (_selectedInterests.isNotEmpty) ...[
            Text(
              'Selected:',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: themeManager.primaryColor,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children:
                  _selectedInterests.map((interest) {
                    return Chip(
                      label: Text(interest),
                      backgroundColor: themeManager.primaryColor.withValues(
                        alpha: 0.15,
                      ),
                      deleteIcon: Icon(
                        Icons.close,
                        color: themeManager.primaryColor,
                        size: 18,
                      ),
                      onDeleted:
                          () => setState(
                            () => _selectedInterests.remove(interest),
                          ),
                    );
                  }).toList(),
            ),
            const SizedBox(height: 24),
          ],

          // Popular interests
          Text(
            'Popular interests:',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 12),

          Expanded(
            child: SingleChildScrollView(
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children:
                    _popularInterests.map((interest) {
                      final isSelected = _selectedInterests.contains(interest);
                      return GestureDetector(
                        onTap: () async {
                          setState(() {
                            if (isSelected) {
                              _selectedInterests.remove(interest);
                            } else if (_selectedInterests.length < 10) {
                              _selectedInterests.add(interest);
                            }
                          });
                          if (!isSelected && _selectedInterests.length <= 10) {
                            await _fetchRelatedSuggestions(interest);
                          }
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color:
                                isSelected
                                    ? themeManager.primaryColor.withValues(
                                      alpha: 0.15,
                                    )
                                    : themeManager.cardColor,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color:
                                  isSelected
                                      ? themeManager.primaryColor
                                      : Colors.transparent,
                              width: 2,
                            ),
                          ),
                          child: Text(
                            interest,
                            style: TextStyle(
                              color:
                                  isSelected
                                      ? themeManager.primaryColor
                                      : themeManager.textColor,
                              fontWeight:
                                  isSelected
                                      ? FontWeight.bold
                                      : FontWeight.normal,
                            ),
                          ),
                        ),
                      );
                    }).toList(),
              ),
            ),
          ),

          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _canContinue ? _continue : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Continue',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// Step 4: Photos
class _PhotosStep extends StatefulWidget {
  final OnboardingData data;
  final Future<void> Function() onSubmit;

  const _PhotosStep({required this.data, required this.onSubmit});

  @override
  State<_PhotosStep> createState() => _PhotosStepState();
}

class _PhotosStepState extends State<_PhotosStep> {
  final List<String> _photos = [];
  String? _selfiePath;
  bool _isSubmitting = false;

  bool get _canSubmit => _photos.isNotEmpty && _selfiePath != null;

  Future<void> _pickPhoto() async {
    if (_photos.length >= 6) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Maximum 6 photos allowed')));
      return;
    }
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(source: ImageSource.gallery);
    if (pickedFile != null) {
      setState(() => _photos.add(pickedFile.path));
      widget.data.profilePictures = _photos;
    }
  }

  Future<void> _takePhoto() async {
    if (_photos.length >= 6) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Maximum 6 photos allowed')));
      return;
    }
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(source: ImageSource.camera);
    if (pickedFile != null) {
      setState(() => _photos.add(pickedFile.path));
      widget.data.profilePictures = _photos;
    }
  }

  Future<void> _pickMultiplePhotos() async {
    final remainingSlots = 6 - _photos.length;
    if (remainingSlots <= 0) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Maximum 6 photos allowed')));
      return;
    }

    try {
      final picker = ImagePicker();
      final List<XFile> images = await picker.pickMultiImage(
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 85,
      );

      if (images.isNotEmpty) {
        // Limit to remaining slots
        final limitedImages = images.take(remainingSlots).toList();

        if (images.length > remainingSlots) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Only $remainingSlots more photos can be added'),
            ),
          );
        }

        setState(() {
          _photos.addAll(limitedImages.map((image) => image.path));
          widget.data.profilePictures = _photos;
        });
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error picking images: ${e.toString()}')),
      );
    }
  }

  Future<void> _takeSelfie() async {
    final picker = ImagePicker();
    final pickedFile = await picker.pickImage(
      source: ImageSource.camera,
      preferredCameraDevice: CameraDevice.front,
    );
    if (pickedFile != null) {
      setState(() => _selfiePath = pickedFile.path);
      widget.data.selfiePath = _selfiePath;
    }
  }

  void _removePhoto(int index) {
    setState(() => _photos.removeAt(index));
    widget.data.profilePictures = _photos;
  }

  Future<void> _submit() async {
    setState(() => _isSubmitting = true);
    await widget.onSubmit();
    setState(() => _isSubmitting = false);
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Show your best self! 📸',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Add photos (${_photos.length}/6) and take a selfie for verification',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 32),

          // Photo grid
          Expanded(
            child: GridView.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
              ),
              itemCount: 6, // Always show 6 slots
              itemBuilder: (context, index) {
                if (index < _photos.length) {
                  // Show existing photo
                  return Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            boxShadow: [
                              BoxShadow(
                                color: themeManager.primaryColor.withOpacity(
                                  0.2,
                                ),
                                blurRadius: 8,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Image.file(
                            File(_photos[index]),
                            fit: BoxFit.cover,
                            width: double.infinity,
                            height: double.infinity,
                          ),
                        ),
                      ),
                      Positioned(
                        top: 8,
                        right: 8,
                        child: GestureDetector(
                          onTap: () => _removePhoto(index),
                          child: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: // ignore: deprecated_member_use
                                  Colors.red.withOpacity(0.9),
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: // ignore: deprecated_member_use
                                      Colors.black.withOpacity(0.3),
                                  blurRadius: 4,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: const Icon(
                              Icons.close,
                              color: Colors.white,
                              size: 16,
                            ),
                          ),
                        ),
                      ),
                    ],
                  );
                } else {
                  // Show empty slot with add button
                  return GestureDetector(
                    onTap: () {
                      showModalBottomSheet(
                        context: context,
                        backgroundColor: themeManager.cardColor,
                        shape: const RoundedRectangleBorder(
                          borderRadius: BorderRadius.vertical(
                            top: Radius.circular(20),
                          ),
                        ),
                        builder:
                            (context) => Container(
                              padding: const EdgeInsets.all(20),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    'Add Photo(s)',
                                    style: TextStyle(
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold,
                                      color: themeManager.textColor,
                                    ),
                                  ),
                                  const SizedBox(height: 20),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: ElevatedButton.icon(
                                          onPressed: () {
                                            Navigator.pop(context);
                                            _pickPhoto();
                                          },
                                          icon: const Icon(Icons.photo_library),
                                          label: const Text('Gallery'),
                                          style: ElevatedButton.styleFrom(
                                            backgroundColor:
                                                themeManager.primaryColor,
                                            padding: const EdgeInsets.symmetric(
                                              vertical: 12,
                                            ),
                                            shape: RoundedRectangleBorder(
                                              borderRadius:
                                                  BorderRadius.circular(12),
                                            ),
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: ElevatedButton.icon(
                                          onPressed: () {
                                            Navigator.pop(context);
                                            _takePhoto();
                                          },
                                          icon: const Icon(Icons.camera_alt),
                                          label: const Text('Camera'),
                                          style: ElevatedButton.styleFrom(
                                            backgroundColor:
                                                themeManager.primaryColor,
                                            padding: const EdgeInsets.symmetric(
                                              vertical: 12,
                                            ),
                                            shape: RoundedRectangleBorder(
                                              borderRadius:
                                                  BorderRadius.circular(12),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  SizedBox(
                                    width: double.infinity,
                                    child: ElevatedButton.icon(
                                      onPressed: () {
                                        Navigator.pop(context);
                                        _pickMultiplePhotos();
                                      },
                                      icon: const Icon(
                                        Icons.photo_library_outlined,
                                      ),
                                      label: Text(
                                        'Multiple Photos (${6 - _photos.length} slots left)',
                                      ),
                                      style: ElevatedButton.styleFrom(
                                        backgroundColor: themeManager
                                            .primaryColor
                                            .withOpacity(0.8),
                                        padding: const EdgeInsets.symmetric(
                                          vertical: 12,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            12,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                      );
                    },
                    child: Container(
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: themeManager.primaryColor.withOpacity(0.3),
                          width: 2,
                          style: BorderStyle.solid,
                        ),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.add_photo_alternate,
                            size: 40,
                            color: themeManager.primaryColor.withOpacity(0.7),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Add Photo',
                            style: TextStyle(
                              fontSize: 12,
                              color: themeManager.primaryColor.withOpacity(0.7),
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }
              },
            ),
          ),

          const SizedBox(height: 24),

          // Photo action buttons
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _pickPhoto,
                  icon: const Icon(Icons.photo_library),
                  label: const Text('Gallery'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _takePhoto,
                  icon: const Icon(Icons.camera_alt),
                  label: const Text('Camera'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Multiple photos button
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: _photos.length >= 6 ? null : _pickMultiplePhotos,
              icon: const Icon(Icons.photo_library_outlined),
              label: Text(
                'Select Multiple Photos (${6 - _photos.length} slots left)',
              ),
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),

          const SizedBox(height: 24),

          // Selfie section
          Text(
            'Verification Selfie (Required) 🤳',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: themeManager.primaryColor,
            ),
          ),
          const SizedBox(height: 12),
          GestureDetector(
            onTap: _takeSelfie,
            child: Container(
              width: 120,
              height: 120,
              decoration: BoxDecoration(
                color:
                    _selfiePath != null
                        ? Colors.transparent
                        : themeManager.primaryColor.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(60),
                border: Border.all(color: themeManager.primaryColor, width: 2),
              ),
              child:
                  _selfiePath != null
                      ? ClipRRect(
                        borderRadius: BorderRadius.circular(60),
                        child: Image.file(
                          File(_selfiePath!),
                          fit: BoxFit.cover,
                        ),
                      )
                      : Icon(
                        Icons.camera_alt,
                        size: 40,
                        color: themeManager.primaryColor,
                      ),
            ),
          ),
          const SizedBox(height: 12),
          ElevatedButton.icon(
            onPressed: _takeSelfie,
            icon: const Icon(Icons.camera_front),
            label: Text(_selfiePath != null ? 'Retake Selfie' : 'Take Selfie'),
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
          ),

          const SizedBox(height: 16),

          // Submit button
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _canSubmit && !_isSubmitting ? _submit : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child:
                  _isSubmitting
                      ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          color: Colors.white,
                          strokeWidth: 2,
                        ),
                      )
                      : const Text(
                        'Complete Profile',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
            ),
          ),
        ],
      ),
    );
  }
}

// Bio field with AI features
class _BioFieldWithAI extends StatefulWidget {
  final TextEditingController controller;
  final VoidCallback onChanged;

  const _BioFieldWithAI({required this.controller, required this.onChanged});

  @override
  State<_BioFieldWithAI> createState() => _BioFieldWithAIState();
}

class _BioFieldWithAIState extends State<_BioFieldWithAI> {
  List<String> _correctedBios = [];
  List<String> _generatedBios = [];
  List<String> _searchSuggestions = [];
  final List<String> _selectedInterests = [];
  bool _isCorrecting = false;
  bool _isGenerating = false;
  final _interestSearchController = TextEditingController();

  Future<void> _correctBio() async {
    final bio = widget.controller.text.trim();
    if (bio.isEmpty) return;
    setState(() {
      _isCorrecting = true;
      _correctedBios = [];
    });
    try {
      final data = await ApiService().postDecrypted(
        '/api/interests/correct-bio',
        {'bio': bio},
      );
      print('🎯 UI RECEIVED DATA: $data');
      print('🎯 DATA KEYS: ${data.keys}');
      print('🎯 CORRECTED BIO FIELD: ${data['correctedBio']}');

      if (data['correctedBio'] != null) {
        final correctedList = data['correctedBio'];
        setState(() {
          // Handle both string array and object array formats
          if (correctedList is List) {
            _correctedBios =
                correctedList.map((item) {
                  if (item is String) {
                    return item;
                  } else if (item is Map && item['bio'] != null) {
                    return item['bio'] as String;
                  } else {
                    return item.toString();
                  }
                }).toList();
          } else {
            _correctedBios = [];
          }
        });
        print('🎯 UI UPDATED WITH ${_correctedBios.length} SUGGESTIONS');
      } else {
        print('❌ NO correctedBio FIELD IN RESPONSE');
      }
    } catch (e) {
      print('❌ UI ERROR: $e');
    }
    setState(() => _isCorrecting = false);
  }

  Future<void> _generateBio() async {
    if (_selectedInterests.isEmpty) return;
    setState(() {
      _isGenerating = true;
      _generatedBios = [];
    });
    try {
      final data = await ApiService().postDecrypted(
        '/api/interests/generate-bio',
        {'interests': _selectedInterests},
      );
      print('🎯 GENERATE BIO UI RECEIVED DATA: $data');
      print('🎯 GENERATE BIO DATA KEYS: ${data.keys}');
      print('🎯 BIOS FIELD: ${data['bios']}');

      if (data['bios'] != null) {
        final biosList = data['bios'] as List;
        setState(() {
          // Extract the 'bio' field from each object
          _generatedBios =
              biosList.map((item) => item['bio'] as String).toList();
        });
        print('🎯 GENERATE BIO UI UPDATED WITH ${_generatedBios.length} BIOS');
      } else {
        print('❌ NO bios FIELD IN GENERATE BIO RESPONSE');
      }
    } catch (e) {
      print('❌ GENERATE BIO UI ERROR: $e');
    }
    setState(() => _isGenerating = false);
  }

  Future<void> _fetchSearchSuggestions(String prefix) async {
    if (prefix.isEmpty) {
      setState(() => _searchSuggestions = []);
      return;
    }
    try {
      final data = await ApiService().getDecrypted(
        '/api/interests/search?prefix=$prefix',
      );
      setState(() {
        _searchSuggestions = List<String>.from(data['suggestions']);
      });
    } catch (e) {
      // Handle error silently
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextFormField(
          controller: widget.controller,
          maxLines: 3,
          decoration: InputDecoration(
            labelText: 'Tell us about yourself',
            hintText: 'I love fishing, hiking, and good coffee...',
            prefixIcon: const Icon(Icons.edit),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            suffixIcon: IconButton(
              icon: Icon(Icons.auto_fix_high, color: themeManager.primaryColor),
              tooltip: 'AI Correct',
              onPressed: _isCorrecting ? null : _correctBio,
            ),
          ),
          onChanged: (_) => widget.onChanged(),
        ),
        const SizedBox(height: 16),
        if (_isCorrecting) const Center(child: CircularProgressIndicator()),
        if (_correctedBios.isNotEmpty) ...[
          Text(
            'AI Suggestions:',
            style: TextStyle(
              color: themeManager.primaryColor,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          ..._correctedBios.map(
            (bio) => Card(
              color: themeManager.cardColor,
              margin: const EdgeInsets.symmetric(vertical: 4),
              child: ListTile(
                title: Text(
                  bio,
                  style: TextStyle(color: themeManager.textColor),
                ),
                trailing: IconButton(
                  icon: Icon(Icons.check, color: themeManager.primaryColor),
                  onPressed: () {
                    setState(() {
                      widget.controller.text = bio;
                      _correctedBios = [];
                    });
                    widget.onChanged();
                  },
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
        ],
        Divider(color: themeManager.primaryColor.withValues(alpha: 0.2)),
        const SizedBox(height: 8),
        Text(
          'Or generate a bio from your interests',
          style: TextStyle(
            color: themeManager.primaryColor,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _interestSearchController,
          decoration: InputDecoration(
            labelText: 'Search interests',
            prefixIcon: Icon(Icons.search, color: themeManager.primaryColor),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
          onChanged: _fetchSearchSuggestions,
        ),
        if (_searchSuggestions.isNotEmpty)
          Container(
            margin: const EdgeInsets.only(top: 8),
            constraints: const BoxConstraints(maxHeight: 120),
            decoration: BoxDecoration(
              color: themeManager.cardColor,
              border: Border.all(
                color: themeManager.primaryColor.withValues(alpha: 0.2),
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: _searchSuggestions.length,
              itemBuilder: (context, index) {
                final suggestion = _searchSuggestions[index];
                final alreadySelected = _selectedInterests.contains(suggestion);
                return ListTile(
                  title: Text(
                    suggestion,
                    style: TextStyle(
                      color:
                          alreadySelected
                              ? themeManager.primaryColor
                              : themeManager.textColor,
                      fontWeight:
                          alreadySelected ? FontWeight.bold : FontWeight.normal,
                    ),
                  ),
                  trailing:
                      alreadySelected
                          ? Icon(Icons.check, color: themeManager.primaryColor)
                          : null,
                  onTap: () {
                    setState(() {
                      if (!alreadySelected) {
                        _selectedInterests.add(suggestion);
                      }
                      _interestSearchController.clear();
                      _searchSuggestions = [];
                    });
                  },
                );
              },
            ),
          ),
        if (_selectedInterests.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children:
                _selectedInterests.map((interest) {
                  return Chip(
                    label: Text(interest),
                    backgroundColor: themeManager.primaryColor.withValues(
                      alpha: 0.15,
                    ),
                    deleteIcon: Icon(
                      Icons.close,
                      color: themeManager.primaryColor,
                    ),
                    onDeleted:
                        () =>
                            setState(() => _selectedInterests.remove(interest)),
                  );
                }).toList(),
          ),
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: ElevatedButton.icon(
              onPressed:
                  _isGenerating || _selectedInterests.isEmpty
                      ? null
                      : _generateBio,
              icon: const Icon(Icons.auto_awesome, color: Colors.white),
              label: const Text('Generate Bio'),
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),
        ],
        if (_isGenerating) const Center(child: CircularProgressIndicator()),
        if (_generatedBios.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(
            'AI Generated Bios:',
            style: TextStyle(
              color: themeManager.primaryColor,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          ..._generatedBios.map(
            (bio) => Card(
              color: themeManager.cardColor,
              margin: const EdgeInsets.symmetric(vertical: 4),
              child: ListTile(
                title: Text(
                  bio,
                  style: TextStyle(color: themeManager.textColor),
                ),
                trailing: IconButton(
                  icon: Icon(Icons.check, color: themeManager.primaryColor),
                  onPressed: () {
                    setState(() {
                      widget.controller.text = bio;
                      _generatedBios = [];
                    });
                    widget.onChanged();
                  },
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

// Step 4: Personal Details
class _PersonalDetailsStep extends StatefulWidget {
  final OnboardingData data;
  final VoidCallback onNext;

  const _PersonalDetailsStep({required this.data, required this.onNext});

  @override
  State<_PersonalDetailsStep> createState() => _PersonalDetailsStepState();
}

class _PersonalDetailsStepState extends State<_PersonalDetailsStep> {
  final _heightController = TextEditingController();
  final _weightController = TextEditingController();
  final _hometownController = TextEditingController();
  final _jobController = TextEditingController();
  final _educationController = TextEditingController();

  List<SearchFieldListItem<String>> _citySuggestions = [];
  String? _kidsValue;
  String? _zodiacValue;
  String? _religionValue;
  DateTime? _selectedDate;

  final List<String> _kidsOptions = [
    'Yes',
    'No',
    'Maybe someday',
    'Only if they\'re puppies',
    'I am the kid',
  ];
  final List<String> _zodiacOptions = [
    'Aries',
    'Taurus',
    'Gemini',
    'Cancer',
    'Leo',
    'Virgo',
    'Libra',
    'Scorpio',
    'Sagittarius',
    'Capricorn',
    'Aquarius',
    'Pisces',
  ];
  final List<String> _religionOptions = [
    'Spiritual-ish',
    'Jedi',
    'Believer in good vibes',
    'Pastafarian',
    'Coffee is my religion',
    'Universe enthusiast',
    'Memeology',
    'Looking for answers in pizza',
  ];

  @override
  void initState() {
    super.initState();
    _heightController.text = widget.data.height;
    _weightController.text = widget.data.weight;
    _hometownController.text = widget.data.hometown;
    _jobController.text = widget.data.job;
    _educationController.text = widget.data.education;
    _kidsValue = widget.data.kids;
    _zodiacValue = widget.data.zodiac;
    _religionValue = widget.data.religion;
    if (widget.data.dateOfBirth != null) {
      try {
        _selectedDate = DateTime.parse(widget.data.dateOfBirth!);
      } catch (e) {
        _selectedDate = null;
      }
    }
    _hometownController.addListener(_onCitySearch);
    _getCurrentLocation();
  }

  @override
  void dispose() {
    _hometownController.removeListener(_onCitySearch);
    super.dispose();
  }

  Future<void> _getCurrentLocation() async {
    try {
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return;

      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) return;
      }

      if (permission == LocationPermission.deniedForever) return;

      Position position = await Geolocator.getCurrentPosition();
      widget.data.latitude = position.latitude;
      widget.data.longitude = position.longitude;
    } catch (e) {
      // Handle error silently
    }
  }

  void _onCitySearch() async {
    final query = _hometownController.text;
    if (query.isEmpty) {
      setState(() => _citySuggestions = []);
      return;
    }
    try {
      final data = await ApiService().getDecrypted(
        '/api/places/autocomplete?input=$query',
      );
      print('🏙️ CITY SEARCH UI RECEIVED DATA: $data');
      print('🏙️ CITY SEARCH DATA KEYS: ${data.keys}');
      print('🏙️ PREDICTIONS FIELD: ${data['predictions']}');

      if (data['predictions'] != null) {
        final predictions = data['predictions'] as List;
        setState(() {
          _citySuggestions =
              predictions
                  .map((city) => SearchFieldListItem<String>(city as String))
                  .toList();
        });
        print('🏙️ CITY UI UPDATED WITH ${_citySuggestions.length} CITIES');
      } else {
        print('❌ NO predictions FIELD IN CITY RESPONSE');
      }
    } catch (e) {
      print('❌ CITY SEARCH UI ERROR: $e');
    }
  }

  void _onCitySelected(SearchFieldListItem<String> item) {
    setState(() {
      _hometownController.text = item.searchKey;
      _citySuggestions = [];
    });
    FocusScope.of(context).unfocus();
  }

  bool get _canContinue => true; // Allow to continue even if fields are empty

  void _continue() {
    widget.data.height = _heightController.text;
    widget.data.weight = _weightController.text;
    widget.data.hometown = _hometownController.text;
    widget.data.job = _jobController.text;
    widget.data.education = _educationController.text;
    widget.data.kids = _kidsValue;
    widget.data.zodiac = _zodiacValue;
    widget.data.religion = _religionValue;
    widget.data.dateOfBirth = _selectedDate?.toIso8601String();
    widget.onNext();
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'A bit more about you 📝',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: themeManager.textColor,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Optional details to help others know you better',
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withValues(alpha: 0.7),
            ),
          ),
          const SizedBox(height: 24),

          Expanded(
            child: SingleChildScrollView(
              child: Column(
                children: [
                  // Height & Weight
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _heightController,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: 'Height (cm)',
                            prefixIcon: const Icon(Icons.height),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: TextField(
                          controller: _weightController,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: 'Weight (kg)',
                            prefixIcon: const Icon(Icons.monitor_weight),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  // Job & Education
                  TextField(
                    controller: _jobController,
                    decoration: InputDecoration(
                      labelText: 'Job/Profession',
                      prefixIcon: const Icon(Icons.work),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _educationController,
                    decoration: InputDecoration(
                      labelText: 'Education',
                      prefixIcon: const Icon(Icons.school),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Location search
                  SearchField<String>(
                    controller: _hometownController,
                    suggestions: _citySuggestions,
                    suggestionState: Suggestion.expand,
                    textInputAction: TextInputAction.next,
                    hint: 'Search Home Town',
                    searchInputDecoration: InputDecoration(
                      labelText: 'Home Town',
                      prefixIcon: const Icon(Icons.location_city),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    maxSuggestionsInViewPort: 5,
                    itemHeight: 50,
                    onSuggestionTap: _onCitySelected,
                    suggestionsDecoration: SuggestionDecoration(
                      color: themeManager.cardColor,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: themeManager.primaryColor.withValues(alpha: 0.2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Date of Birth
                  GestureDetector(
                    onTap: () async {
                      final DateTime? picked = await showDatePicker(
                        context: context,
                        initialDate: _selectedDate ?? DateTime(2000),
                        firstDate: DateTime(1950),
                        lastDate: DateTime.now().subtract(
                          const Duration(days: 365 * 18),
                        ), // Must be 18+
                        builder: (context, child) {
                          return Theme(
                            data: Theme.of(context).copyWith(
                              colorScheme: Theme.of(context).colorScheme
                                  .copyWith(primary: themeManager.primaryColor),
                            ),
                            child: child!,
                          );
                        },
                      );
                      if (picked != null && picked != _selectedDate) {
                        setState(() {
                          _selectedDate = picked;
                        });
                      }
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 16,
                      ),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            Icons.calendar_today,
                            color: themeManager.primaryColor,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              _selectedDate != null
                                  ? '${_selectedDate!.day}/${_selectedDate!.month}/${_selectedDate!.year}'
                                  : 'Select Date of Birth',
                              style: TextStyle(
                                fontSize: 16,
                                color:
                                    _selectedDate != null
                                        ? themeManager.textColor
                                        : themeManager.textColor.withValues(
                                          alpha: 0.6,
                                        ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Dropdowns
                  DropdownButtonFormField<String>(
                    value: _kidsValue,
                    items:
                        _kidsOptions
                            .map(
                              (e) => DropdownMenuItem(value: e, child: Text(e)),
                            )
                            .toList(),
                    onChanged: (val) => setState(() => _kidsValue = val),
                    decoration: InputDecoration(
                      labelText: 'Kids',
                      prefixIcon: Icon(
                        Icons.child_friendly,
                        color: themeManager.primaryColor,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    value: _zodiacValue,
                    items:
                        _zodiacOptions
                            .map(
                              (e) => DropdownMenuItem(value: e, child: Text(e)),
                            )
                            .toList(),
                    onChanged: (val) => setState(() => _zodiacValue = val),
                    decoration: InputDecoration(
                      labelText: 'Zodiac',
                      prefixIcon: Icon(
                        Icons.star,
                        color: themeManager.primaryColor,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    value: _religionValue,
                    items:
                        _religionOptions
                            .map(
                              (e) => DropdownMenuItem(value: e, child: Text(e)),
                            )
                            .toList(),
                    onChanged: (val) => setState(() => _religionValue = val),
                    decoration: InputDecoration(
                      labelText: 'Religion',
                      prefixIcon: Icon(
                        Icons.self_improvement,
                        color: themeManager.primaryColor,
                      ),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _canContinue ? _continue : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Continue',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
