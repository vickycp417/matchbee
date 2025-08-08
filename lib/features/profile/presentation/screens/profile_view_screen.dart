import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/features/profile/data/services/user_api_service.dart';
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

      // Loading full profile data

      // Try to fetch full profile data
      final response = await _userApiService.getUserProfile(widget.user.id);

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
        final fullUser = UserModel.fromJson(userData);
        // Full user data loaded successfully
        setState(() {
          _fullUserData = fullUser;
          _isLoading = false;
        });
      } else if (response['success'] == false) {
        // API call failed, using basic user data
        setState(() {
          _fullUserData = widget.user;
          _isLoading = false;
          _errorMessage = 'API Error: ${response['message']}';
        });
      } else {
        // No user data in response, using basic data
        // Fallback to basic user data
        setState(() {
          _fullUserData = widget.user;
          _isLoading = false;
          _errorMessage = 'API returned unexpected format';
        });
      }
    } catch (e) {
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
      appBar: AppBar(
        backgroundColor: themeManager.primaryColor,
        title: Text(
          currentUser.name,
          style: const TextStyle(color: Colors.white),
        ),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          if (_errorMessage != null)
            IconButton(
              icon: const Icon(Icons.refresh, color: Colors.white),
              onPressed: _loadFullUserProfile,
              tooltip: 'Retry loading profile',
            ),
        ],
      ),
      body:
          _isLoading
              ? const LoadingWidget(message: 'Loading profile details...')
              : SingleChildScrollView(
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
                            const Icon(Icons.warning, color: Colors.orange),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _errorMessage!,
                                style: const TextStyle(color: Colors.orange),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],

                    // Profile Pictures
                    _buildProfilePictures(),
                    const SizedBox(height: 20),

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
                  ],
                ),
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
    return SizedBox(
      height: 400,
      child:
          currentUser.profilePictures.isNotEmpty
              ? PageView.builder(
                itemCount: currentUser.profilePictures.length,
                itemBuilder: (context, index) {
                  return Container(
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      image: DecorationImage(
                        image: NetworkImage(currentUser.profilePictures[index]),
                        fit: BoxFit.cover,
                      ),
                    ),
                  );
                },
              )
              : Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  color: Colors.grey[300],
                ),
                child: const Center(
                  child: Icon(Icons.person, size: 100, color: Colors.grey),
                ),
              ),
    );
  }

  Widget _buildBasicInfo(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              currentUser.name,
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 8),
            if (currentUser.age > 0) ...[
              Text(
                'Age: ${currentUser.age}',
                style: TextStyle(
                  fontSize: 16,
                  color: themeManager.textColor.withAlpha(179),
                ),
              ),
              const SizedBox(height: 4),
            ] else if (currentUser.dateOfBirth?.isNotEmpty == true) ...[
              Text(
                'Born: ${currentUser.dateOfBirth}',
                style: TextStyle(
                  fontSize: 16,
                  color: themeManager.textColor.withAlpha(179),
                ),
              ),
              const SizedBox(height: 4),
            ],
            if (currentUser.hometown?.isNotEmpty == true) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  Icon(
                    Icons.location_on,
                    size: 16,
                    color: themeManager.textColor.withAlpha(179),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    currentUser.hometown!,
                    style: TextStyle(
                      fontSize: 16,
                      color: themeManager.textColor.withAlpha(179),
                    ),
                  ),
                ],
              ),
            ],
            if (currentUser.job?.isNotEmpty == true) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  Icon(
                    Icons.work,
                    size: 16,
                    color: themeManager.textColor.withAlpha(179),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    currentUser.job!,
                    style: TextStyle(
                      fontSize: 16,
                      color: themeManager.textColor.withAlpha(179),
                    ),
                  ),
                ],
              ),
            ],
            if (currentUser.education?.isNotEmpty == true) ...[
              const SizedBox(height: 4),
              Row(
                children: [
                  Icon(
                    Icons.school,
                    size: 16,
                    color: themeManager.textColor.withAlpha(179),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    currentUser.education!,
                    style: TextStyle(
                      fontSize: 16,
                      color: themeManager.textColor.withAlpha(179),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildBioSection(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'About',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              currentUser.bio ?? '',
              style: TextStyle(
                fontSize: 16,
                color: themeManager.textColor.withAlpha(179),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInterestsSection(ThemeManager themeManager) {
    return Card(
      color: themeManager.cardColor,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Interests',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children:
                  currentUser.interests.map((interest) {
                    return Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withAlpha(51),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: themeManager.primaryColor,
                          width: 1,
                        ),
                      ),
                      child: Text(
                        interest,
                        style: TextStyle(
                          color: themeManager.primaryColor,
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    );
                  }).toList(),
            ),
          ],
        ),
      ),
    );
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
    return Row(
      children: [
        Expanded(
          child: ElevatedButton.icon(
            onPressed: () {
              // Like functionality placeholder
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Like functionality coming soon!'),
                ),
              );
            },
            icon: const Icon(Icons.favorite, color: Colors.white),
            label: const Text('Like', style: TextStyle(color: Colors.white)),
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.pink,
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: ElevatedButton.icon(
            onPressed: () {
              Navigator.pop(context);
            },
            icon: const Icon(Icons.chat, color: Colors.white),
            label: const Text('Message', style: TextStyle(color: Colors.white)),
            style: ElevatedButton.styleFrom(
              backgroundColor: themeManager.primaryColor,
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
          ),
        ),
      ],
    );
  }
}
