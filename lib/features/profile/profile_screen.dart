import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import '../../core/theme/theme_manager.dart';
import '../../core/services/api_service.dart';
import '../../core/services/profile/user_api_service.dart';
import '../../shared/models/models.dart';
import '../../shared/widgets/profile/profile_header.dart';
import '../../shared/widgets/profile/bio_card.dart';
import '../../shared/widgets/profile/stats_row.dart';
import '../../shared/widgets/profile/about_me_grid.dart';
import '../../shared/widgets/profile/interests_card.dart';
import '../../shared/widgets/profile/looking_for_card.dart';
import '../../shared/widgets/profile/lifestyle_cards.dart';
import '../../shared/widgets/profile/photos_grid.dart';
import '../../shared/widgets/profile/mode_profile_section.dart';
import '../../shared/widgets/profile/profile_edit_dialogs.dart';
import '../../shared/widgets/profile/photo_manager.dart';
import '../../shared/widgets/profile/add_photos_prompt.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';

class ProfileScreen extends StatefulWidget {
  final UserModel? viewUser; // If provided, view this user's profile (read-only)
  final bool showBottomNav;

  const ProfileScreen({super.key, this.viewUser, this.showBottomNav = true});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen>
    with TickerProviderStateMixin {
  Map<String, dynamic>? _userProfile;
  bool _isLoading = true;
  String? _error;
  late AnimationController _animationController;
  late Animation<double> _fadeAnimation;
  late Animation<Offset> _slideAnimation;

  // Check if we're viewing another user's profile (read-only mode)
  bool get _isViewMode {
    // If no viewUser is provided, we're viewing our own profile
    if (widget.viewUser == null) return false;

    // If viewUser is provided, check if it's actually our own profile
    // This handles cases where our own profile might be passed as viewUser
    if (_userProfile != null) {
      final currentUserId = _userProfile!['_id'] ?? _userProfile!['id'];
      final viewUserId = widget.viewUser!.id;
      return currentUserId != viewUserId;
    }

    // Default to view mode if we can't determine
    return true;
  }

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 800),
      vsync: this,
    );
    _fadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeInOut),
    );
    _slideAnimation = Tween<Offset>(
      begin: const Offset(0, 0.3),
      end: Offset.zero,
    ).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeOutCubic),
    );

    _loadProfile();
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  Future<void> _loadProfile() async {
    try {
      // If viewing another user's profile, use the provided user data
      if (widget.viewUser != null) {
        setState(() {
          _userProfile = widget.viewUser!.toJson();
          _isLoading = false;
        });
        _animationController.forward();
        return;
      }

      // Otherwise, load current user's profile from API
      final prefs = await SharedPreferences.getInstance();
      final userId = prefs.getString('userId');
      final token = prefs.getString('token') ?? prefs.getString('auth_token');

      if (token == null) {
        setState(() {
          _error = 'No authentication token found';
          _isLoading = false;
        });
        return;
      }

      // If userId is null, try to get it from stored user data
      String? finalUserId = userId;
      if (finalUserId == null) {
        final userDataString = prefs.getString('user');
        if (userDataString != null) {
          try {
            final userData = jsonDecode(userDataString);
            finalUserId = userData['_id'] ?? userData['id'];
          } catch (e) {
            // Failed to parse stored user data, continue without userId
          }
        }
      }

      if (finalUserId == null) {
        setState(() {
          _error = 'User ID not found. Please login again.';
          _isLoading = false;
        });
        return;
      }

      // Use UserApiService which handles encryption automatically
      final profileData = await UserApiService().getUserProfile(finalUserId);

      debugPrint(
        'Profile API Response Data: ${jsonEncode(profileData)}',
        wrapWidth: 1024,
      );
      
      print('🔍 Profile Data Keys: ${profileData.keys.toList()}');
      print('🔍 Profile Data Success: ${profileData['success']}');
      print('🔍 Profile Data Error: ${profileData['error']}');
      print('🔍 Profile Data Contains user: ${profileData.containsKey('user')}');

      if (profileData['success'] != false && profileData['error'] == null) {
        setState(() {
          // Handle both direct user data and nested response structure
          if (profileData.containsKey('user')) {
            // API returns: { "user": {...}, "currentActiveMode": "...", "modeProfile": {...} }
            print('✅ Using nested user structure');
            _userProfile = profileData;
          } else {
            // API returns: { "_id": "...", "name": "...", ... }
            print('✅ Using direct user data structure');
            _userProfile = {'user': profileData};
          }
          print('✅ Profile loaded successfully');
          _isLoading = false;
        });
        _animationController.forward();
      } else {
        // Handle error response
        final errorMessage = profileData['message'] ?? profileData['error'] ?? 'Failed to load profile';
        print('❌ Profile load error: $errorMessage');
        setState(() {
          _error = errorMessage.toString();
          _isLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _error = 'Network error: ${e.toString()}';
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: const Color(0xFF111418),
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
            : _error != null
                ? _buildModernErrorWidget()
                : _buildModernProfileContent(themeManager),
      ),
      bottomNavigationBar: (!_isViewMode && widget.showBottomNav) 
          ? const UnifiedBottomNavigation(currentIndex: 5) 
          : null,
    );
  }



  Widget _buildModernLoadingWidget() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          color: const Color(0xFF1a1a2e).withOpacity(0.3),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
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
            Text(
              'Loading Profile...',
              style: TextStyle(
                color: const Color(0xFF00ffff),
                fontSize: 18,
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Please wait while we fetch your details',
              style: TextStyle(
                color: const Color(0xFF9CABBA),
                fontSize: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernErrorWidget() {
    return Center(
      child: Container(
        margin: const EdgeInsets.all(24),
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          color: const Color(0xFF1a1a2e).withOpacity(0.3),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.1),
                borderRadius: BorderRadius.circular(40),
                border: Border.all(
                  color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.3),
                  width: 2,
                ),
              ),
              child: const Icon(
                Icons.error_outline,
                color: Colors.red,
                size: 40,
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Oops! Something went wrong',
              style: TextStyle(
                color: const Color(0xFFFFFFFF),
                fontSize: 20,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _error!,
              textAlign: TextAlign.center,
              style: TextStyle(
                color: const Color(0xFF9CABBA),
                fontSize: 16,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: () {
                setState(() {
                  _isLoading = true;
                  _error = null;
                });
                _loadProfile();
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00ffff),
                foregroundColor: const Color(0xFF111418),
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Try Again',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernProfileContent(ThemeManager themeManager) {
    final responseData = _userProfile!;
    // Extract user data from the response structure
    final profile = responseData['user'] ?? responseData;
    
    print('🔍 Building profile content with data: ${profile.keys.toList()}');
    
    // Check if profile has required fields
    if (profile.isEmpty || profile['_id'] == null) {
      print('❌ Profile data is empty or missing _id');
      return _buildModernErrorWidget();
    }
    
    print('✅ Profile has valid data, rendering UI');

    return FadeTransition(
      opacity: _fadeAnimation,
      child: SlideTransition(
        position: _slideAnimation,
        child: CustomScrollView(
          physics: const BouncingScrollPhysics(),
          slivers: [
            // Modern Profile Header with SliverAppBar
            ProfileHeader(
              profile: profile,
              themeManager: themeManager,
              calculateAge: _calculateAge,
              isViewMode: _isViewMode,
            ),

            // Profile Content
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                      // Bio Section
                      if (profile['bio'] != null &&
                          profile['bio'].toString().isNotEmpty) ...[
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: BioCard(
                            bio: profile['bio'],
                            themeManager: themeManager,
                            onEdit:
                                _isViewMode
                                    ? _doNothing
                                    : () =>
                                        _editBio(profile['bio'], themeManager),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Quick Stats
                      Container(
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
                            color: const Color(0xFF00ffff).withOpacity(0.3),
                            width: 1,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF00ffff).withOpacity(0.1),
                              blurRadius: 15,
                              spreadRadius: 0,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: StatsRow(
                          profile: profile,
                          themeManager: themeManager,
                          onEditBasicInfo:
                              _isViewMode ? _doNothingWithParams : _editBasicInfo,
                        ),
                      ),
                      const SizedBox(height: 16),

                      // About Me Grid
                      Container(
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
                            color: const Color(0xFF00ffff).withOpacity(0.3),
                            width: 1,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF00ffff).withOpacity(0.1),
                              blurRadius: 15,
                              spreadRadius: 0,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: AboutMeGrid(
                          profile: profile,
                          themeManager: themeManager,
                          onEditField:
                              _isViewMode ? _doNothingWithMap : _editAboutMeField,
                          formatLookingFor: _formatLookingFor,
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Interests
                      if (profile['interests'] != null &&
                          (profile['interests'] as List).isNotEmpty) ...[
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: InterestsCard(
                            interests: profile['interests'],
                            themeManager: themeManager,
                            onEdit:
                                _isViewMode
                                    ? _doNothing
                                    : () => _editInterests(
                                      profile['interests'],
                                      themeManager,
                                    ),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Looking For
                      if (profile['lookingFor'] != null &&
                          _formatLookingFor(profile['lookingFor']) !=
                              'N/A') ...[
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: LookingForCard(
                            lookingFor:
                                profile['lookingFor'] is List
                                    ? profile['lookingFor']
                                    : [profile['lookingFor']],
                            themeManager: themeManager,
                            onEdit:
                                _isViewMode
                                    ? _doNothing
                                    : () => _editLookingFor(
                                      profile['lookingFor'],
                                      themeManager,
                                    ),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Lifestyle
                      Container(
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
                            color: const Color(0xFF00ffff).withOpacity(0.3),
                            width: 1,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF00ffff).withOpacity(0.1),
                              blurRadius: 15,
                              spreadRadius: 0,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: LifestyleCards(
                          profile: profile,
                          themeManager: themeManager,
                          onEdit:
                              _isViewMode
                                  ? _doNothing
                                  : () => _editLifestyle(themeManager),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Mode-Specific Profile Section
                      if (responseData['modeProfile'] != null)
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: ModeProfileSection(
                            profile: responseData,
                            themeManager: themeManager,
                            isViewMode: _isViewMode,
                            onEdit: () => _editModeProfile(
                              responseData['currentActiveMode'] ?? 'swipeSizzle',
                              responseData['modeProfile'],
                              themeManager,
                            ),
                          ),
                        ),
                      const SizedBox(height: 16),

                      // Profile Pictures
                      if (profile['profilePictures'] != null &&
                          (profile['profilePictures'] as List).isNotEmpty) ...[
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: PhotosGrid(
                            photos: profile['profilePictures'],
                            themeManager: themeManager,
                            onShowFullScreen: _showFullScreenImage,
                            onDeletePhoto:
                                _isViewMode ? _doNothingWithIndex : _deletePhoto,
                            onAddPhoto:
                                _isViewMode
                                    ? _doNothing
                                    : () => _addPhoto(themeManager),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Add Photos Section (if no photos or less than 6)
                      if (!_isViewMode &&
                          (profile['profilePictures'] == null ||
                              (profile['profilePictures'] as List).length <
                                  6)) ...[
                        Container(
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
                              color: const Color(0xFF00ffff).withOpacity(0.3),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.1),
                                blurRadius: 15,
                                spreadRadius: 0,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: AddPhotosPrompt(
                            themeManager: themeManager,
                            currentPhotoCount: profile['profilePictures']?.length ?? 0,
                            onAddPhoto: () => _addPhoto(themeManager),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      const SizedBox(height: 100), // Space for bottom nav
                    ],
                  ),
                ),
            ),
          ],
        ),
      ),
    );
  }

  // Empty callback functions for view mode
  void _doNothing() {}
  void _doNothingWithParams(String a, String b) {}
  void _doNothingWithMap(Map<String, dynamic> map) {}
  void _doNothingWithIndex(int index) {}



  // Edit methods
  void _editBio(String currentBio, ThemeManager themeManager) {
    ProfileEditDialogs.editBio(
      context,
      currentBio,
      themeManager,
      (newBio) => _updateProfile({'bio': newBio}),
    );
  }

  void _editBasicInfo(String field, String currentValue) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);
    ProfileEditDialogs.editBasicInfo(
      context,
      field,
      currentValue,
      themeManager,
      _updateProfile,
    );
  }

  void _editInterests(List currentInterests, ThemeManager themeManager) {
    ProfileEditDialogs.editInterests(
      context,
      currentInterests,
      themeManager,
      (newInterests) => _updateProfile({'interests': newInterests}),
    );
  }

  void _editLookingFor(dynamic currentValue, ThemeManager themeManager) {
    ProfileEditDialogs.editLookingFor(
      context,
      currentValue,
      themeManager,
      (newList) => _updateProfile({'lookingFor': newList}),
    );
  }

  void _editLifestyle(ThemeManager themeManager) {
    final responseData = _userProfile!;
    final profile = responseData['user'] ?? responseData;
    
    final currentValues = <String, String>{
      'exercise': (profile['exercise'] ?? '').toString(),
      'drinking': (profile['drinking'] ?? '').toString(),
      'smoking': (profile['smoking'] ?? '').toString(),
    };

    ProfileEditDialogs.editLifestyle(
      context,
      currentValues,
      themeManager,
      _updateProfile,
    );
  }

  void _addPhoto(ThemeManager themeManager) {
    PhotoManager.showAddPhotoOptions(
      context,
      themeManager,
      (photos) => _uploadPhotos(photos),
    );
  }



  Future<void> _uploadPhotos(List<XFile> images, {int? replaceIndex}) async {
    if (images.isEmpty) return;

    // Show loading dialog
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) {
        final themeManager = Provider.of<ThemeManager>(context);
        return AlertDialog(
          backgroundColor: themeManager.cardColor,
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(
                  themeManager.primaryColor,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                replaceIndex != null
                    ? 'Replacing photo...'
                    : 'Uploading ${images.length} photo(s)...',
                style: TextStyle(color: themeManager.textColor),
              ),
            ],
          ),
        );
      },
    );

    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('token');

      if (token == null) {
        Navigator.pop(context); // Close loading dialog
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Authentication error')));
        return;
      }

      // Create multipart request
      final uri = Uri.parse(
        '${ApiService().baseUrl}/api/users/upload-pictures',
      );
      final request = http.MultipartRequest('POST', uri);

      // Add authorization header
      request.headers['Authorization'] = 'Bearer $token';

      // Add images to request
      for (final image in images) {
        final file = await http.MultipartFile.fromPath(
          'pictures',
          image.path,
          filename: image.name,
        );
        request.files.add(file);
      }

      // Send request
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      Navigator.pop(context); // Close loading dialog

      if (response.statusCode == 200 || response.statusCode == 207) {
        final uploadResponseData = jsonDecode(response.body);

        // Handle successful upload
        if (uploadResponseData['uploadedPictures'] != null) {
          final uploadedUrls =
              (uploadResponseData['uploadedPictures'] as List)
                  .map((pic) => pic['url'] as String)
                  .toList();

          // Update profile pictures
          final profileResponseData = _userProfile!;
          final profile = profileResponseData['user'] ?? profileResponseData;
          final currentPictures = List<String>.from(
            profile['profilePictures'] ?? [],
          );

          if (replaceIndex != null && replaceIndex < currentPictures.length) {
            // Replace existing photo
            currentPictures[replaceIndex] = uploadedUrls.first;
          } else {
            // Add new photos
            currentPictures.addAll(uploadedUrls);
          }

          // Update local state
          setState(() {
            if (_userProfile!.containsKey('user')) {
              _userProfile!['user']['profilePictures'] = currentPictures;
            } else {
              _userProfile!['profilePictures'] = currentPictures;
            }
          });

          // Update stored user data
          await prefs.setString('user', jsonEncode(_userProfile));

          // Show success message
          final successCount =
              uploadResponseData['uploadSummary']['successful'] ??
              uploadedUrls.length;
          final failedCount = uploadResponseData['uploadSummary']['failed'] ?? 0;

          String message = 'Successfully uploaded $successCount photo(s)';
          if (failedCount > 0) {
            message += '. $failedCount upload(s) failed.';
          }

          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(message)));
        }
      } else {
        // Handle error responses
        final errorData = jsonDecode(response.body);
        final errorMessage = errorData['message'] ?? 'Upload failed';

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(errorMessage)));
      }
    } catch (e) {
      Navigator.pop(context); // Close loading dialog if still open
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Upload error: ${e.toString()}')));
    }
  }

  void _showFullScreenImage(BuildContext context, String imageUrl, int index) {
    PhotoManager.showFullScreenImage(
      context,
      imageUrl,
      index,
      canDelete: !_isViewMode,
      onDelete: _isViewMode ? null : _deletePhoto,
    );
  }

  void _deletePhoto(int index) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);
    PhotoManager.showDeletePhotoConfirmation(
      context,
      themeManager,
      () {
        // Remove photo from list and update profile
        final responseData = _userProfile!;
        final profile = responseData['user'] ?? responseData;
        final photos = List<String>.from(profile['profilePictures']);
        photos.removeAt(index);
        _updateProfile({'profilePictures': photos});
      },
    );
  }

  void _editAboutMeField(Map<String, dynamic> item) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);
    ProfileEditDialogs.editAboutMeField(
      context,
      item,
      themeManager,
      _updateProfile,
    );
  }



  Future<void> _updateProfile(Map<String, dynamic> updates) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('token');
      final userId = prefs.getString('userId');

      if (token == null || userId == null) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Authentication error')));
        return;
      }

      final response = await ApiService().put(
        '/api/users/$userId',
        updates,
        headers: {'Authorization': 'Bearer $token'},
      );
      print('Update profile response: ${response.body}');

      if (response.statusCode == 200) {
        // Update local profile data
        setState(() {
          if (_userProfile!.containsKey('user')) {
            _userProfile!['user'].addAll(updates);
          } else {
            _userProfile!.addAll(updates);
          }
        });

        // Update stored user data
        await prefs.setString('user', jsonEncode(_userProfile));

        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile updated successfully!')),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to update profile')),
        );
      }
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Error: ${e.toString()}')));
    }
  }

  // Helper methods for formatting
  String _formatLookingFor(dynamic lookingFor) {
    if (lookingFor == null) return 'N/A';
    if (lookingFor is String) return lookingFor;
    if (lookingFor is List) {
      if (lookingFor.isEmpty) return 'N/A';
      if (lookingFor.length == 1) return lookingFor.first.toString();
      if (lookingFor.length == 2) return '${lookingFor[0]} & ${lookingFor[1]}';
      return '${lookingFor[0]}, ${lookingFor[1]} & ${lookingFor.length - 2} more';
    }
    return 'N/A';
  }

  // Helper methods for the widget components
  int _calculateAge(String? dateOfBirth) {
    if (dateOfBirth == null) return 0;
    try {
      final birthDate = DateTime.parse(dateOfBirth);
      final today = DateTime.now();
      int age = today.year - birthDate.year;
      if (today.month < birthDate.month ||
          (today.month == birthDate.month && today.day < birthDate.day)) {
        age--;
      }
      return age;
    } catch (e) {
      return 0;
    }
  }



  void _editModeProfile(String mode, Map<String, dynamic> modeProfile, ThemeManager themeManager) {
    // TODO: Implement mode-specific profile editing
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('${_getModeDisplayName(mode)} profile editing coming soon!'),
      ),
    );
  }

  String _getModeDisplayName(String mode) {
    switch (mode) {
      case 'backdoor':
        return 'Backdoor Love';
      case 'ninja':
        return 'Ninja Mode';
      case 'roam':
        return 'Roam Mode';
      default:
        return 'Swipe Sizzle';
    }
  }
}
