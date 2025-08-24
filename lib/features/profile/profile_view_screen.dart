import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/core/services/profile/user_api_service.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';

class ProfileViewScreen extends StatefulWidget {
  final UserModel user;

  const ProfileViewScreen({super.key, required this.user});

  @override
  State<ProfileViewScreen> createState() => _ProfileViewScreenState();
}

class _ProfileViewScreenState extends State<ProfileViewScreen> {
  UserModel? _fullUserData;
  bool _isLoading = true;
  String? _errorMessage;
  final UserApiService _userApiService = UserApiService();

  @override
  void initState() {
    super.initState();
    _loadFullUserProfile();
  }

  Future<void> _loadFullUserProfile() async {
    try {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });

      print('=== PROFILE VIEW SCREEN DEBUG ===');
      print('Loading full profile for user ID: ${widget.user.id}');
      print('Initial user data: ${widget.user.name}, ${widget.user.age}');
      print('Initial bio: ${widget.user.bio}');
      print('Initial job: ${widget.user.job}');
      print('Initial profile pictures: ${widget.user.profilePictures}');

      // Try to fetch full profile data
      final response = await _userApiService.getUserProfile(widget.user.id);
      
      print('=== USER API RESPONSE ===');
      print('Response: $response');
      print('=== END USER API RESPONSE ===');

      // Process API response

      // Check if response contains user data directly or wrapped in 'user' key
      Map<String, dynamic>? userData;
      if (response['user'] != null) {
        userData = response['user'];
      } else if (response.containsKey('_id') || response.containsKey('id')) {
        // API returns user data directly (not wrapped)
        userData = response;
      }

      if (userData != null) {
        print('=== FULL USER DATA LOADED ===');
        final fullUser = UserModel.fromJson(userData);
        print('Full user loaded: ${fullUser.name}, Age: ${fullUser.age}');
        print('Full user bio: ${fullUser.bio}');
        print('Full user job: ${fullUser.job}');
        print('Full user interests: ${fullUser.interests}');
        print('=== END FULL USER DATA ===');
        
        // Full user data loaded successfully
        setState(() {
          _fullUserData = fullUser;
          _isLoading = false;
        });
      } else if (response['success'] == false) {
        print('=== API ERROR - USING BASIC DATA ===');
        print('Error message: ${response['message']}');
        print('Using basic user data instead');
        print('=== END API ERROR ===');
        
        // API call failed, using basic user data
        setState(() {
          _fullUserData = widget.user;
          _isLoading = false;
          _errorMessage = 'API Error: ${response['message']}';
        });
      } else {
        print('=== UNEXPECTED FORMAT - USING BASIC DATA ===');
        print('Response format not recognized');
        print('Using basic user data instead');
        print('=== END UNEXPECTED FORMAT ===');
        
        // No user data in response, using basic data
        // Fallback to basic user data
        setState(() {
          _fullUserData = widget.user;
          _isLoading = false;
          _errorMessage = 'API returned unexpected format';
        });
      }
    } catch (e) {
      print('=== PROFILE LOADING ERROR ===');
      print('Error loading full profile: $e');
      print('Falling back to basic user data');
      print('Basic user: ${widget.user.name}, ${widget.user.age}');
      print('=== END PROFILE LOADING ERROR ===');
      
      // Error loading full profile, using basic data
      // Fallback to basic user data
      setState(() {
        _fullUserData = widget.user;
        _isLoading = false;
        _errorMessage = 'Could not load full profile details: $e';
      });
    }
  }

  UserModel get currentUser {
    final user = _fullUserData ?? widget.user;
    // Return current user data
    return user;
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      body:
          _isLoading
              ? const LoadingWidget(message: 'Loading profile details...')
              : CustomScrollView(
                slivers: [
                  // App Bar with profile image
                  SliverAppBar(
                    expandedHeight: 400,
                    pinned: true,
                    backgroundColor: const Color(0xFF1B2127),
                    leading: IconButton(
                      icon: const Icon(Icons.arrow_back, color: Colors.white),
                      onPressed: () => Navigator.pop(context),
                    ),
                    actions: [
                      if (_errorMessage != null)
                        IconButton(
                          icon: const Icon(Icons.refresh, color: Colors.white),
                          onPressed: _loadFullUserProfile,
                          tooltip: 'Retry loading profile',
                        ),
                    ],
                    flexibleSpace: FlexibleSpaceBar(
                      background: _buildProfilePictures(),
                    ),
                  ),

                  // Profile content
                  SliverToBoxAdapter(
                    child: Container(
                      decoration: const BoxDecoration(
                        color: Color(0xFF1B2127),
                        borderRadius: BorderRadius.only(
                          topLeft: Radius.circular(24),
                          topRight: Radius.circular(24),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Error message if any
                            if (_errorMessage != null) ...[
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                margin: const EdgeInsets.only(bottom: 16),
                                decoration: BoxDecoration(
                                  color: Colors.orange.withAlpha(51),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: Colors.orange),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.warning,
                                      color: Colors.orange,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        _errorMessage!,
                                        style: const TextStyle(
                                          color: Colors.orange,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],

                            // Basic Info
                            _buildBasicInfo(themeManager),
                            const SizedBox(height: 20),

                            // Bio
                            if (currentUser.bio?.isNotEmpty == true) ...[
                              _buildBioSection(themeManager),
                              const SizedBox(height: 20),
                            ],

                            // Interests
                            if (currentUser.interests.isNotEmpty) ...[
                              _buildInterestsSection(themeManager),
                              const SizedBox(height: 20),
                            ],

                            // Lifestyle Info (if available)
                            if (_hasLifestyleInfo()) ...[
                              _buildLifestyleSection(themeManager),
                              const SizedBox(height: 20),
                            ],

                            // Action Buttons
                            _buildActionButtons(context, themeManager),
                            const SizedBox(height: 20),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
    );
  }

  bool _hasLifestyleInfo() {
    return currentUser.height?.isNotEmpty == true ||
        currentUser.exercise?.isNotEmpty == true ||
        currentUser.drinking?.isNotEmpty == true ||
        currentUser.smoking?.isNotEmpty == true;
  }

  Widget _buildProfilePictures() {
    return Stack(
      children: [
        currentUser.profilePictures.isNotEmpty
            ? PageView.builder(
              itemCount: currentUser.profilePictures.length,
              itemBuilder: (context, index) {
                return Container(
                  decoration: BoxDecoration(
                    image: DecorationImage(
                      image: NetworkImage(currentUser.profilePictures[index]),
                      fit: BoxFit.cover,
                    ),
                  ),
                );
              },
            )
            : Container(
              color: const Color(0xFF283039),
              child: const Center(
                child: Icon(Icons.person, size: 100, color: Colors.white54),
              ),
            ),
        // Gradient overlay
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          child: Container(
            height: 120,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Colors.transparent, Colors.black.withOpacity(0.8)],
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.end,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${currentUser.name}, ${currentUser.age}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  if (currentUser.hometown?.isNotEmpty == true)
                    Text(
                      '${_calculateDistance()} miles away',
                      style: const TextStyle(
                        color: Color(0xFF9CABBA),
                        fontSize: 14,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  String _calculateDistance() {
    // Mock distance calculation - in real app, calculate based on location
    return '34';
  }

  Widget _buildBasicInfo(ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Bio section
          if (currentUser.bio?.isNotEmpty == true) ...[
            Text(
              currentUser.bio!,
              style: const TextStyle(color: Color(0xFF9CABBA), fontSize: 16),
            ),
            const SizedBox(height: 16),
          ],

          // Job and Education
          if (currentUser.job?.isNotEmpty == true || currentUser.education?.isNotEmpty == true) ...[
            const Text(
              'Work & Education',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            if (currentUser.job?.isNotEmpty == true)
              _buildInfoRow(Icons.work, 'Job', currentUser.job!),
            if (currentUser.education?.isNotEmpty == true)
              _buildInfoRow(Icons.school, 'Education', currentUser.education!),
            const SizedBox(height: 16),
          ],

          // Location info
          if (currentUser.hometown?.isNotEmpty == true) ...[
            const Text(
              'Location',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            _buildInfoRow(Icons.location_on, 'Hometown', currentUser.hometown!),
            const SizedBox(height: 16),
          ],

          // Looking for
          if (currentUser.lookingFor.isNotEmpty) ...[
            const Text(
              'Looking For',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: currentUser.lookingFor.map((item) {
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.pink.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: Colors.pink),
                  ),
                  child: Text(
                    item,
                    style: const TextStyle(
                      color: Colors.pink,
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
          ],

          // Interests section
          if (currentUser.interests.isNotEmpty) ...[
            const Text(
              'Interests',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: currentUser.interests.map((interest) {
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFF283039),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    interest,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 16),
          ],

          // Zodiac sign
          if (currentUser.zodiac?.isNotEmpty == true) ...[
            const Text(
              'Zodiac',
              style: TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 8),
            _buildInfoRow(Icons.star, 'Sign', currentUser.zodiac!),
            const SizedBox(height: 16),
          ],
        ],
      ),
    );
  }

  Widget _buildInfoRow(IconData icon, String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(
            icon,
            size: 20,
            color: const Color(0xFF9CABBA),
          ),
          const SizedBox(width: 12),
          Text(
            '$label: ',
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w500,
              color: Colors.white,
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 16,
                color: Color(0xFF9CABBA),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBioSection(ThemeManager themeManager) {
    // Bio is now integrated into basic info section
    return const SizedBox.shrink();
  }

  Widget _buildInterestsSection(ThemeManager themeManager) {
    // Interests are now integrated into basic info section
    return const SizedBox.shrink();
  }

  Widget _buildLifestyleSection(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Lifestyle',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 12),
            if (currentUser.height?.isNotEmpty == true)
              _buildLifestyleItem(
                Icons.height,
                'Height',
                currentUser.height!,
                themeManager,
              ),
            if (currentUser.exercise?.isNotEmpty == true)
              _buildLifestyleItem(
                Icons.fitness_center,
                'Exercise',
                currentUser.exercise!,
                themeManager,
              ),
            if (currentUser.drinking?.isNotEmpty == true)
              _buildLifestyleItem(
                Icons.local_bar,
                'Drinking',
                currentUser.drinking!,
                themeManager,
              ),
            if (currentUser.smoking?.isNotEmpty == true)
              _buildLifestyleItem(
                Icons.smoking_rooms,
                'Smoking',
                currentUser.smoking!,
                themeManager,
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildLifestyleItem(
    IconData icon,
    String label,
    String value,
    ThemeManager themeManager,
  ) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Icon(icon, size: 20, color: themeManager.textColor.withAlpha(179)),
          const SizedBox(width: 12),
          Text(
            '$label: ',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w500,
              color: themeManager.textColor,
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontSize: 16,
              color: themeManager.textColor.withAlpha(179),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionButtons(BuildContext context, ThemeManager themeManager) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: const BoxDecoration(color: Color(0xFF1B2127)),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          // Pass button
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(32),
            ),
            child: IconButton(
              onPressed: () {
                Navigator.pop(context);
              },
              icon: const Icon(Icons.close, color: Colors.red, size: 32),
            ),
          ),

          // Like button
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(32),
            ),
            child: IconButton(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Like functionality coming soon!'),
                  ),
                );
              },
              icon: const Icon(Icons.favorite, color: Colors.green, size: 32),
            ),
          ),
        ],
      ),
    );
  }
}
