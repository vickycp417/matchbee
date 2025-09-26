import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import '../../core/theme/theme_manager.dart';
import '../../core/services/api_service.dart';
import '../../shared/models/models.dart';
import '../../shared/widgets/modern/modern_app_bar.dart';
import '../../shared/widgets/modern/modern_card.dart';
import '../../shared/widgets/modern/modern_button.dart';
import '../../shared/widgets/profile/profile_header.dart';
import '../../shared/widgets/profile/bio_card.dart';
import '../../shared/widgets/profile/stats_row.dart';
import '../../shared/widgets/profile/about_me_grid.dart';
import '../../shared/widgets/profile/interests_card.dart';
import '../../shared/widgets/profile/looking_for_card.dart';
import '../../shared/widgets/profile/lifestyle_cards.dart';
import '../../shared/widgets/profile/photos_grid.dart';
import 'dialogs/location_search_dialog.dart';
import 'dialogs/interests_edit_sheet.dart';
import 'dialogs/lifestyle_edit_dialog.dart';
import 'dialogs/bio_edit_sheet.dart';
import '../home/home_screen.dart';
import '../discovery/discovery_screen.dart';
import '../matching/matches_screen.dart';
import '../chat/chat_list_screen.dart';

class ProfileScreen extends StatefulWidget {
  final UserModel?
  viewUser; // If provided, view this user's profile (read-only)

  const ProfileScreen({super.key, this.viewUser});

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

      final response = await ApiService().get(
        '/api/users/$finalUserId',
        headers: {'Authorization': 'Bearer $token'},
      );

      //print the entire response body for debugging purposes curently it showing only less than 1000 characters
      debugPrint(
        'Profile API Response Body: ${response.body}',
        wrapWidth: 1024,
      );

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body);
        setState(() {
          // If the response contains a 'user' key, use it
          _userProfile = decoded['user'] ?? decoded;
          _isLoading = false;
        });
        _animationController.forward();
      } else if (response.statusCode == 401) {
        setState(() {
          _error = 'Unauthorized access';
          _isLoading = false;
        });
      } else if (response.statusCode == 404) {
        setState(() {
          _error = 'User not found';
          _isLoading = false;
        });
      } else {
        setState(() {
          _error = 'Failed to load profile';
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
      backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
      appBar:
          _isViewMode
              ? ModernAppBar(title: 'Profile', showGradient: true)
              : null,
      body:
          _isLoading
              ? _buildModernLoadingWidget(themeManager)
              : _error != null
              ? _buildModernErrorWidget(themeManager)
              : _buildModernProfileContent(themeManager),
      bottomNavigationBar: !_isViewMode ? _buildBottomNavigation() : null,
    );
  }

  Widget _buildModernLoadingWidget(ThemeManager themeManager) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            themeManager.primaryColor.withValues(alpha: 0.1),
            themeManager.currentThemeData.scaffoldBackgroundColor,
          ],
        ),
      ),
      child: Center(
        child: ModernCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(50),
                ),
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(
                    themeManager.primaryColor,
                  ),
                  strokeWidth: 4,
                ),
              ),
              const SizedBox(height: 24),
              Text(
                'Loading your profile...',
                style: TextStyle(
                  color: themeManager.currentThemeData.colorScheme.onSurface,
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Getting everything ready for you',
                style: TextStyle(
                  color:
                      themeManager
                          .currentThemeData
                          .colorScheme
                          .onSurfaceVariant,
                  fontSize: 14,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModernErrorWidget(ThemeManager themeManager) {
    return Center(
      child: ModernCard(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: themeManager.currentThemeData.colorScheme.error
                    .withOpacity(0.1),
                borderRadius: BorderRadius.circular(50),
              ),
              child: Icon(
                Icons.error_outline,
                size: 64,
                color: themeManager.currentThemeData.colorScheme.error,
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Oops! Something went wrong',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w700,
                color: themeManager.currentThemeData.colorScheme.onSurface,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              _error!,
              style: TextStyle(
                fontSize: 16,
                color:
                    themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            ModernButton(
              text: 'Try Again',
              onPressed: () {
                setState(() {
                  _isLoading = true;
                  _error = null;
                });
                _loadProfile();
              },
              style: ModernButtonStyle.gradient,
              size: ModernButtonSize.medium,
              icon: Icons.refresh,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernProfileContent(ThemeManager themeManager) {
    final profile = _userProfile!;

    return FadeTransition(
      opacity: _fadeAnimation,
      child: SlideTransition(
        position: _slideAnimation,
        child: CustomScrollView(
          physics: const BouncingScrollPhysics(),
          slivers: [
            // Modern Profile Header
            ProfileHeader(
              profile: profile,
              themeManager: themeManager,
              calculateAge: _calculateAge,
            ),

            // Profile Content
            SliverToBoxAdapter(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      themeManager.primaryColor.withValues(alpha: 0.05),
                      themeManager.currentThemeData.scaffoldBackgroundColor,
                    ],
                  ),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      // Bio Section
                      if (profile['bio'] != null &&
                          profile['bio'].toString().isNotEmpty) ...[
                        BioCard(
                          bio: profile['bio'],
                          themeManager: themeManager,
                          onEdit:
                              _isViewMode
                                  ? _doNothing
                                  : () =>
                                      _editBio(profile['bio'], themeManager),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Quick Stats
                      StatsRow(
                        profile: profile,
                        themeManager: themeManager,
                        onEditBasicInfo:
                            _isViewMode ? _doNothingWithParams : _editBasicInfo,
                      ),
                      const SizedBox(height: 16),

                      // About Me Grid
                      AboutMeGrid(
                        profile: profile,
                        themeManager: themeManager,
                        onEditField:
                            _isViewMode ? _doNothingWithMap : _editAboutMeField,
                        formatLookingFor: _formatLookingFor,
                      ),
                      const SizedBox(height: 16),

                      // Interests
                      if (profile['interests'] != null &&
                          (profile['interests'] as List).isNotEmpty) ...[
                        InterestsCard(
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
                        const SizedBox(height: 16),
                      ],

                      // Looking For
                      if (profile['lookingFor'] != null &&
                          _formatLookingFor(profile['lookingFor']) !=
                              'N/A') ...[
                        LookingForCard(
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
                        const SizedBox(height: 16),
                      ],

                      // Lifestyle
                      LifestyleCards(
                        profile: profile,
                        themeManager: themeManager,
                        onEdit:
                            _isViewMode
                                ? _doNothing
                                : () => _editLifestyle(themeManager),
                      ),
                      const SizedBox(height: 16),

                      // Profile Pictures
                      if (profile['profilePictures'] != null &&
                          (profile['profilePictures'] as List).isNotEmpty) ...[
                        PhotosGrid(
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
                        const SizedBox(height: 16),
                      ],

                      // Add Photos Section (if no photos or less than 6)
                      if (!_isViewMode &&
                          (profile['profilePictures'] == null ||
                              (profile['profilePictures'] as List).length <
                                  6)) ...[
                        _buildAddPhotosPrompt(themeManager),
                        const SizedBox(height: 16),
                      ],

                      const SizedBox(height: 100), // Space for bottom nav
                    ],
                  ),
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

  Widget _buildBottomNavigation() {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFF1B2127),
        border: Border(top: BorderSide(color: Color(0xFF283039))),
      ),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _buildNavItem(Icons.home, 'Home', false, () {
                Navigator.pushReplacement(
                  context,
                  MaterialPageRoute(builder: (_) => const HomeScreen()),
                );
              }),
              _buildNavItem(Icons.explore, 'Discover', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const DiscoveryScreen()),
                );
              }),
              _buildNavItem(Icons.people, 'Matches', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const MatchesScreen()),
                );
              }),
              _buildNavItem(Icons.chat, 'Messages', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ChatListScreen()),
                );
              }),
              _buildNavItem(Icons.person, 'Profile', true, () {
                // Current screen - Profile
              }),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNavItem(
    IconData icon,
    String label,
    bool isActive,
    VoidCallback onTap,
  ) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color:
                  isActive ? const Color(0xFF0D7FF2) : const Color(0xFF9CABBA),
              size: 24,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color:
                    isActive
                        ? const Color(0xFF0D7FF2)
                        : const Color(0xFF9CABBA),
                fontSize: 12,
                fontWeight: isActive ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Edit methods
  void _editBio(String currentBio, ThemeManager themeManager) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => BioEditSheet(
            currentBio: currentBio,
            themeManager: themeManager,
            onSave: (newBio) => _updateProfile({'bio': newBio}),
          ),
    );
  }

  void _editBasicInfo(String field, String currentValue) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);

    // Special handling for location field
    if (field == 'hometown') {
      showDialog(
        context: context,
        builder:
            (context) => LocationSearchDialog(
              currentLocation: currentValue,
              themeManager: themeManager,
              onLocationSelected: (location) {
                _updateProfile({field: location});
              },
            ),
      );
      return;
    }

    final controller = TextEditingController(text: currentValue);

    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: themeManager.cardColor,
            title: Text(
              'Edit ${field.toUpperCase()}',
              style: TextStyle(color: themeManager.textColor),
            ),
            content: TextField(
              controller: controller,
              keyboardType:
                  field == 'height' || field == 'weight'
                      ? TextInputType.number
                      : TextInputType.text,
              decoration: InputDecoration(
                labelText: field.toUpperCase(),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                suffixText:
                    field == 'height'
                        ? 'cm'
                        : field == 'weight'
                        ? 'kg'
                        : null,
              ),
              style: TextStyle(color: themeManager.textColor),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(
                  'Cancel',
                  style: TextStyle(
                    color: themeManager.textColor.withOpacity(0.7),
                  ),
                ),
              ),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  _updateProfile({field: controller.text});
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: themeManager.primaryColor,
                ),
                child: const Text('Save'),
              ),
            ],
          ),
    );
  }

  void _editInterests(List currentInterests, ThemeManager themeManager) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => InterestsEditSheet(
            currentInterests: currentInterests.cast<String>(),
            themeManager: themeManager,
            onSave:
                (newInterests) => _updateProfile({'interests': newInterests}),
          ),
    );
  }

  void _editLookingFor(dynamic currentValue, ThemeManager themeManager) {
    final lookingForOptions = [
      'Life partner',
      'Something casual',
      'Just friends',
      'One night adventure',
      'Intimacy',
      'Partner in crime',
      'Someone to share memes with',
    ];

    Set<String> selectedOptions = {};
    if (currentValue is List) {
      selectedOptions = currentValue.cast<String>().toSet();
    } else if (currentValue is String) {
      selectedOptions = {currentValue};
    }

    showDialog(
      context: context,
      builder:
          (context) => StatefulBuilder(
            builder:
                (context, setState) => AlertDialog(
                  backgroundColor: themeManager.cardColor,
                  title: Text(
                    'Edit Looking For',
                    style: TextStyle(color: themeManager.textColor),
                  ),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    children:
                        lookingForOptions.map((option) {
                          final isSelected = selectedOptions.contains(option);
                          return CheckboxListTile(
                            title: Text(
                              option,
                              style: TextStyle(color: themeManager.textColor),
                            ),
                            value: isSelected,
                            onChanged: (value) {
                              setState(() {
                                if (value == true) {
                                  selectedOptions.add(option);
                                } else {
                                  selectedOptions.remove(option);
                                }
                              });
                            },
                            activeColor: themeManager.primaryColor,
                          );
                        }).toList(),
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text(
                        'Cancel',
                        style: TextStyle(
                          color: themeManager.textColor.withOpacity(0.7),
                        ),
                      ),
                    ),
                    ElevatedButton(
                      onPressed: () {
                        Navigator.pop(context);
                        _updateProfile({
                          'lookingFor': selectedOptions.toList(),
                        });
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: themeManager.primaryColor,
                      ),
                      child: const Text('Save'),
                    ),
                  ],
                ),
          ),
    );
  }

  void _editLifestyle(ThemeManager themeManager) {
    final currentValues = <String, String>{
      'exercise': (_userProfile!['exercise'] ?? '').toString(),
      'drinking': (_userProfile!['drinking'] ?? '').toString(),
      'smoking': (_userProfile!['smoking'] ?? '').toString(),
    };

    showDialog(
      context: context,
      builder:
          (context) => LifestyleEditDialog(
            currentValues: currentValues,
            themeManager: themeManager,
            onSave:
                (updates) => _updateProfile(updates.cast<String, dynamic>()),
          ),
    );
  }

  void _addPhoto(ThemeManager themeManager) {
    showModalBottomSheet(
      context: context,
      backgroundColor: themeManager.cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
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
                          _pickPhotoForAdd(false);
                        },
                        icon: const Icon(Icons.photo_library),
                        label: const Text('Gallery'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: themeManager.primaryColor,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.pop(context);
                          _pickPhotoForAdd(true);
                        },
                        icon: const Icon(Icons.camera_alt),
                        label: const Text('Camera'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: themeManager.primaryColor,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
    );
  }

  Future<void> _pickPhotoForAdd(bool useCamera) async {
    try {
      final ImagePicker picker = ImagePicker();
      final XFile? image = await picker.pickImage(
        source: useCamera ? ImageSource.camera : ImageSource.gallery,
        maxWidth: 1920,
        maxHeight: 1920,
        imageQuality: 85,
      );

      if (image != null) {
        await _uploadPhotos([image]);
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error picking image: ${e.toString()}')),
      );
    }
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
        final responseData = jsonDecode(response.body);

        // Handle successful upload
        if (responseData['uploadedPictures'] != null) {
          final uploadedUrls =
              (responseData['uploadedPictures'] as List)
                  .map((pic) => pic['url'] as String)
                  .toList();

          // Update profile pictures
          final currentPictures = List<String>.from(
            _userProfile!['profilePictures'] ?? [],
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
            _userProfile!['profilePictures'] = currentPictures;
          });

          // Update stored user data
          await prefs.setString('user', jsonEncode(_userProfile));

          // Show success message
          final successCount =
              responseData['uploadSummary']['successful'] ??
              uploadedUrls.length;
          final failedCount = responseData['uploadSummary']['failed'] ?? 0;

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
    showDialog(
      context: context,
      barrierDismissible: true,
      builder:
          (context) => Dialog(
            backgroundColor: Colors.transparent,
            child: Stack(
              children: [
                Center(
                  child: Hero(
                    tag: 'photo_$index',
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(20),
                      child: Image.network(
                        imageUrl,
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) {
                          return Container(
                            width: 300,
                            height: 300,
                            color: Colors.grey.withOpacity(0.3),
                            child: const Icon(
                              Icons.image_not_supported,
                              color: Colors.white,
                              size: 64,
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 40,
                  right: 20,
                  child: GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.black.withOpacity(0.5),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close,
                        color: Colors.white,
                        size: 24,
                      ),
                    ),
                  ),
                ),
                if (!_isViewMode)
                  Positioned(
                    top: 40,
                    right: 80,
                    child: GestureDetector(
                      onTap: () {
                        Navigator.pop(context);
                        _deletePhoto(index);
                      },
                      child: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.red.withOpacity(0.8),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.delete,
                          color: Colors.white,
                          size: 24,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
    );
  }

  void _deletePhoto(int index) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: themeManager.cardColor,
            title: Text(
              'Delete Photo',
              style: TextStyle(color: themeManager.textColor),
            ),
            content: Text(
              'Are you sure you want to delete this photo?',
              style: TextStyle(color: themeManager.textColor),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(
                  'Cancel',
                  style: TextStyle(
                    color: themeManager.textColor.withOpacity(0.7),
                  ),
                ),
              ),
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(context);
                  // Remove photo from list and update profile
                  final photos = List<String>.from(
                    _userProfile!['profilePictures'],
                  );
                  photos.removeAt(index);
                  _updateProfile({'profilePictures': photos});
                },
                style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
                child: const Text('Delete'),
              ),
            ],
          ),
    );
  }

  void _editAboutMeField(Map<String, dynamic> item) {
    final themeManager = Provider.of<ThemeManager>(context, listen: false);
    final label = item['label'] as String;
    final currentValue = item['value'] as String;

    // Define field mappings and options
    final fieldMappings = {
      'Gender': 'gender',
      'Height': 'height',
      'Education': 'education',
      'Job': 'job',
      'Weight': 'weight',
      'Kids': 'kids',
      'Zodiac': 'zodiac',
      'Religion': 'religion',
    };

    final dropdownOptions = {
      'Gender': ['Male', 'Female', 'Non-binary', 'Prefer not to say'],
    };

    final field = fieldMappings[label];
    if (field == null) return;

    if (dropdownOptions.containsKey(label)) {
      _editDropdownField(
        field,
        currentValue == 'N/A' ? null : currentValue,
        dropdownOptions[label]!,
        themeManager,
      );
    } else {
      _editBasicInfo(
        field,
        currentValue == 'N/A'
            ? ''
            : currentValue.replaceAll(' cm', '').replaceAll(' kg', ''),
      );
    }
  }

  void _editDropdownField(
    String field,
    String? currentValue,
    List<String> options,
    ThemeManager themeManager,
  ) {
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            backgroundColor: themeManager.cardColor,
            title: Text(
              'Edit ${field.toUpperCase()}',
              style: TextStyle(color: themeManager.textColor),
            ),
            content: SizedBox(
              width: double.maxFinite,
              height: MediaQuery.of(context).size.height * 0.6,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children:
                      options.map((option) {
                        final isSelected = currentValue == option;
                        return Container(
                          margin: const EdgeInsets.symmetric(vertical: 2),
                          child: ListTile(
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 8,
                            ),
                            title: Text(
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
                                fontSize: 14,
                              ),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                            leading: Radio<String>(
                              value: option,
                              groupValue: currentValue,
                              onChanged: (value) {
                                Navigator.pop(context);
                                _updateProfile({field: value});
                              },
                              activeColor: themeManager.primaryColor,
                            ),
                            onTap: () {
                              Navigator.pop(context);
                              _updateProfile({field: option});
                            },
                          ),
                        );
                      }).toList(),
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(
                  'Cancel',
                  style: TextStyle(
                    color: themeManager.textColor.withOpacity(0.7),
                  ),
                ),
              ),
            ],
          ),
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
          _userProfile!.addAll(updates);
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

  Widget _buildAddPhotosPrompt(ThemeManager themeManager) {
    final currentPhotoCount = _userProfile!['profilePictures']?.length ?? 0;

    return ModernCard(
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(50),
            ),
            child: Icon(
              Icons.add_a_photo_outlined,
              size: 32,
              color: themeManager.primaryColor,
            ),
          ),
          const SizedBox(height: 16),
          Text(
            currentPhotoCount == 0 ? 'Add Your First Photo' : 'Add More Photos',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w600,
              color: themeManager.currentThemeData.colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            currentPhotoCount == 0
                ? 'Show your personality with great photos'
                : 'You can add up to ${6 - currentPhotoCount} more photos',
            style: TextStyle(
              fontSize: 14,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 20),
          ModernButton(
            text: currentPhotoCount == 0 ? 'Add Photo' : 'Add More Photos',
            onPressed: () => _addPhoto(themeManager),
            style: ModernButtonStyle.gradient,
            size: ModernButtonSize.medium,
            icon: Icons.add_a_photo,
          ),
        ],
      ),
    );
  }
}
