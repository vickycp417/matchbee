import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/core/services/profile/user_api_service.dart';
import 'package:matchgpt/core/utils/distance_utils.dart';
import 'package:matchgpt/core/services/location_service.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';

class ProfilePreviewScreen extends StatefulWidget {
  final UserModel user;

  const ProfilePreviewScreen({super.key, required this.user});

  @override
  State<ProfilePreviewScreen> createState() => _ProfilePreviewScreenState();
}

class _ProfilePreviewScreenState extends State<ProfilePreviewScreen> 
    with TickerProviderStateMixin {
  UserModel? _fullUserData;
  bool _isLoading = true;
  String? _errorMessage;
  final UserApiService _userApiService = UserApiService();
  
  // Animation controllers
  late AnimationController _photoController;
  late AnimationController _actionButtonController;
  late AnimationController _contentController;
  late AnimationController _heartController;
  
  // Animations
  late Animation<double> _photoAnimation;
  late Animation<double> _actionButtonAnimation;
  late Animation<Offset> _contentSlideAnimation;
  late Animation<double> _heartAnimation;
  
  // Photo management
  int _currentPhotoIndex = 0;
  final PageController _photoPageController = PageController();
  
  // Interactive states
  final bool _showBioExpanded = false;
  final bool _isLiking = false;
  final bool _isPassing = false;
  
  // Scroll controller for parallax effect
  final ScrollController _scrollController = ScrollController();
  double _scrollOffset = 0.0;
  
  @override
  void initState() {
    super.initState();
    _initializeAnimations();
    _setupScrollListener();
    _loadFullUserProfile();
  }

  void _initializeAnimations() {
    // Photo transition animations
    _photoController = AnimationController(
      duration: const Duration(milliseconds: 800),
      vsync: this,
    );
    _photoAnimation = CurvedAnimation(
      parent: _photoController,
      curve: Curves.easeOutCubic,
    );

    // Action button animations
    _actionButtonController = AnimationController(
      duration: const Duration(milliseconds: 600),
      vsync: this,
    );
    _actionButtonAnimation = CurvedAnimation(
      parent: _actionButtonController,
      curve: Curves.elasticOut,
    );

    // Content slide animations
    _contentController = AnimationController(
      duration: const Duration(milliseconds: 700),
      vsync: this,
    );
    _contentSlideAnimation = Tween<Offset>(
      begin: const Offset(0, 1),
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _contentController,
      curve: Curves.easeOutCubic,
    ));

    // Heart animation for likes
    _heartController = AnimationController(
      duration: const Duration(milliseconds: 400),
      vsync: this,
    );
    _heartAnimation = CurvedAnimation(
      parent: _heartController,
      curve: Curves.elasticOut,
    );

    // Start entrance animations
    _photoController.forward();
    _contentController.forward();
    _actionButtonController.forward();
  }

  void _setupScrollListener() {
    _scrollController.addListener(() {
      setState(() {
        _scrollOffset = _scrollController.offset;
      });
    });
  }

  @override
  void dispose() {
    _photoController.dispose();
    _actionButtonController.dispose();
    _contentController.dispose();
    _heartController.dispose();
    _photoPageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadFullUserProfile() async {
    try {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
      });

      if (kDebugMode) {
        print('=== PROFILE VIEW SCREEN DEBUG ===');
      }
      if (kDebugMode) {
        print('Loading full profile for user ID: ${widget.user.id}');
      }

      final response = await _userApiService.getUserProfile(widget.user.id);
      
      Map<String, dynamic>? userData;
      if (response['user'] != null) {
        userData = response['user'];
      } else if (response.containsKey('_id') || response.containsKey('id')) {
        userData = response;
      }

      if (userData != null) {
        final fullUser = UserModel.fromJson(userData);
        setState(() {
          _fullUserData = fullUser;
          _isLoading = false;
        });
      } else {
        setState(() {
          _fullUserData = widget.user;
          _isLoading = false;
          _errorMessage = 'Could not load full profile details';
        });
      }
    } catch (e) {
      setState(() {
        _fullUserData = widget.user;
        _isLoading = false;
        _errorMessage = 'Could not load full profile details: $e';
      });
    }
  }

  UserModel get currentUser {
    final user = _fullUserData ?? widget.user;
    return user;
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: Color(0xFFF6F7F3),
        body: LoadingWidget(message: 'Loading profile details...'),
      );
    }

    return Scaffold(
      backgroundColor: Color(0xFFF6F7F3),
      extendBodyBehindAppBar: true,
      body: Stack(
        children: [
          // Trendy animated gradient background
          _buildAnimatedBackground(),
          
          // Main content with parallax scroll
          CustomScrollView(
            controller: _scrollController,
            physics: const BouncingScrollPhysics(),
            slivers: [
              // Photo gallery header
              SliverToBoxAdapter(
                child: _buildPhotoGallery(),
              ),
              
              // Profile content card
              SliverToBoxAdapter(
                child: SlideTransition(
                  position: _contentSlideAnimation,
                  child: _buildProfileContent(),
                ),
              ),
            ],
          ),

          // Custom app bar with blur effect
          _buildCustomAppBar(),

       

          // Heart animation overlay for likes
          if (_isLiking) _buildHeartAnimation(),
        ],
      ),
    );
  }

  // Trendy animated gradient background
  Widget _buildAnimatedBackground() {
    return AnimatedContainer(
      duration: const Duration(seconds: 3),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFFF6F7F3),
            Color(0xFF173D35).withOpacity(0.8),
            Color(0xFF1D5145).withOpacity(0.6),
            Color(0xFF173D35).withOpacity(0.8),
            Color(0xFFF6F7F3),
          ],
          stops: const [0.0, 0.2, 0.5, 0.8, 1.0],
        ),
      ),
    );
  }

  // Modern heart animation
  Widget _buildHeartAnimation() {
    return Center(
      child: ScaleTransition(
        scale: _heartAnimation,
        child: Container(
          width: 100,
          height: 100,
          decoration: BoxDecoration(
            gradient: RadialGradient(
              colors: [
                // ignore: deprecated_member_use
Colors.red.withOpacity(0.8),
                Color(0xFF245E4E).withOpacity(0.6),
              ],
            ),
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: // ignore: deprecated_member_use
Colors.red.withOpacity(0.5),
                blurRadius: 20,
                spreadRadius: 5,
              ),
            ],
          ),
          child: const Icon(
            Icons.favorite,
            color: Colors.white,
            size: 50,
          ),
        ),
      ),
    );
  }

  // Modern photo gallery with swipe gestures and indicators
  Widget _buildPhotoGallery() {
    final photos = currentUser.profilePictures.isNotEmpty 
        ? currentUser.profilePictures 
        : ['https://via.placeholder.com/400x600/2a2a2a/ffffff?text=No+Photo'];

    return FadeTransition(
      opacity: _photoAnimation,
      child: SizedBox(
        height: 600,
        child: Stack(
          children: [
            // Photo PageView with hero animation
            PageView.builder(
              controller: _photoPageController,
              onPageChanged: (index) {
                setState(() {
                  _currentPhotoIndex = index;
                });
                HapticFeedback.lightImpact();
              },
              itemCount: photos.length,
              itemBuilder: (context, index) {
                return Hero(
                  tag: 'profile_photo_${currentUser.id}_$index',
                  child: GestureDetector(
                    onTap: () => _showFullScreenPhoto(index),
                    child: Container(
                      decoration: BoxDecoration(
                        image: DecorationImage(
                          image: NetworkImage(photos[index]),
                          fit: BoxFit.cover,
                        ),
                      ),
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Colors.transparent,
                              Colors.transparent,
                              // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
                              // ignore: deprecated_member_use
Colors.black.withOpacity(0.7),
                            ],
                            stops: const [0.0, 0.5, 0.8, 1.0],
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),

            // Photo indicators with neon effect
            if (photos.length > 1)
              Positioned(
                top: 60,
                left: 16,
                right: 16,
                child: Row(
                  children: photos.asMap().entries.map((entry) {
                    return Expanded(
                      child: Container(
                        height: 3,
                        margin: EdgeInsets.symmetric(horizontal: 2),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(2),
                          color: _currentPhotoIndex == entry.key
                              ? Color(0xFF1D5145)
                              : // ignore: deprecated_member_use
Colors.white.withOpacity(0.4),
                          boxShadow: _currentPhotoIndex == entry.key ? [
                            BoxShadow(
                              color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.5),
                              blurRadius: 8,
                              spreadRadius: 1,
                            ),
                          ] : [],
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),

            // Profile info overlay with glassmorphism
            Positioned(
              bottom: 0,
              left: 0,
              right: 0,
              child: Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      // ignore: deprecated_member_use
Colors.black.withOpacity(0.8),
                    ],
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Name and age with neon glow
                    Text(
                      '${currentUser.name}, ${currentUser.age}',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 32,
                        fontWeight: FontWeight.bold,
                        shadows: [
                          Shadow(
                            blurRadius: 10,
                            color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.5),
                          ),
                          const Shadow(
                            blurRadius: 20,
                            color: Colors.black54,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    
                    // Location and distance
                    Row(
                      children: [
                        Icon(
                          Icons.location_on,
                          color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.8),
                          size: 16,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: FutureBuilder<String>(
                            future: _buildLocationText(),
                            builder: (context, snapshot) {
                              return Text(
                                snapshot.data ?? 'Loading location...',
                                style: TextStyle(
                                  color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.7),
                                  fontSize: 16,
                                  shadows: [
                                    Shadow(
                                      blurRadius: 10,
                                      color: Colors.black54,
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                        ),
                        if (currentUser.isOnline == true) ...[
                          const SizedBox(width: 12),
                          Container(
                            width: 8,
                            height: 8,
                            decoration: BoxDecoration(
                              color: Color(0xFF245E4E),
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.5),
                                  blurRadius: 8,
                                  spreadRadius: 2,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 4),
                          const Text(
                            'Online now',
                            style: TextStyle(
                              color: Color(0xFF245E4E),
                              fontSize: 14,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Modern profile content with glassmorphism and neon accents
  Widget _buildProfileContent() {
    return Container(
      transform: Matrix4.translationValues(0, -30, 0),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFF173D35).withOpacity(0.9),
            Color(0xFF1D5145).withOpacity(0.8),
            Color(0xFF173D35).withOpacity(0.9),
          ],
        ),
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(30),
          topRight: Radius.circular(30),
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
              Colors.transparent,
            ],
          ),
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(30),
            topRight: Radius.circular(30),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Handle bar with neon glow
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.6),
                        // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.4),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(2),
                    boxShadow: [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.3),
                        blurRadius: 8,
                        spreadRadius: 1,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),

              // Article-style mixed content layout
              ..._buildMixedContentLayout(),
              
              const SizedBox(height: 100), // Space for floating buttons
            ],
          ),
        ),
      ),
    );
  }

  // Create article-style mixed layout with photos between content
  List<Widget> _buildMixedContentLayout() {
    List<Widget> mixedContent = [];
    final photos = currentUser.profilePictures.isNotEmpty 
        ? currentUser.profilePictures.cast<String>()
        : <String>[];
    
    int photoIndex = 1; // Start from second photo (first is in header)
    
    // 1. Bio section
    if (currentUser.bio?.isNotEmpty == true) {
      mixedContent.add(_buildModernBioCard());
      mixedContent.add(const SizedBox(height: 20));
    }

    // 2. Photo after bio
    if (photoIndex < photos.length) {
      mixedContent.add(_buildArticlePhoto(photos[photoIndex], photoIndex));
      mixedContent.add(const SizedBox(height: 20));
      photoIndex++;
    }

    // 3. Work & Education
    if (currentUser.job?.isNotEmpty == true || 
        currentUser.education?.isNotEmpty == true) {
      mixedContent.add(_buildWorkEducationCard());
      mixedContent.add(const SizedBox(height: 20));
    }

    // 4. Photo after work
    if (photoIndex < photos.length) {
      mixedContent.add(_buildArticlePhoto(photos[photoIndex], photoIndex));
      mixedContent.add(const SizedBox(height: 20));
      photoIndex++;
    }

    // 5. Interests
    if (currentUser.interests.isNotEmpty) {
      mixedContent.add(_buildInterestsCard());
      mixedContent.add(const SizedBox(height: 20));
    }

    // 6. Photo after interests
    if (photoIndex < photos.length) {
      mixedContent.add(_buildArticlePhoto(photos[photoIndex], photoIndex));
      mixedContent.add(const SizedBox(height: 20));
      photoIndex++;
    }

    // 7. Looking for
    if (currentUser.lookingFor.isNotEmpty) {
      mixedContent.add(_buildLookingForCard());
      mixedContent.add(const SizedBox(height: 20));
    }

    // 8. Photo after looking for
    if (photoIndex < photos.length) {
      mixedContent.add(_buildArticlePhoto(photos[photoIndex], photoIndex));
      mixedContent.add(const SizedBox(height: 20));
      photoIndex++;
    }

    // 9. Lifestyle
    if (_hasLifestyleInfo()) {
      mixedContent.add(_buildLifestyleCard());
      mixedContent.add(const SizedBox(height: 20));
    }

    // 10. Photo after lifestyle
    if (photoIndex < photos.length) {
      mixedContent.add(_buildArticlePhoto(photos[photoIndex], photoIndex));
      mixedContent.add(const SizedBox(height: 20));
      photoIndex++;
    }

    // 11. Additional info
    mixedContent.add(_buildAdditionalInfoCard());

    return mixedContent;
  }

  // Article-style photo widget with trendy effects
  Widget _buildArticlePhoto(String photoUrl, int index) {
    return Hero(
      tag: 'article_photo_${currentUser.id}_$index',
      child: GestureDetector(
        onTap: () => _showFullScreenPhoto(index),
        child: Container(
          width: double.infinity,
          height: 300,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(25),
            gradient: LinearGradient(
              colors: [
                // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.3),
                // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.2),
                Color(0xFF245E4E).withOpacity(0.3),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            boxShadow: [
              BoxShadow(
                color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.3),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
              BoxShadow(
                color: Color(0xFF245E4E).withOpacity(0.2),
                blurRadius: 15,
                offset: const Offset(5, 0),
              ),
            ],
          ),
          child: Container(
            margin: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(23),
              color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(23),
              child: Stack(
                children: [
                  Image.network(
                    photoUrl,
                    width: double.infinity,
                    height: double.infinity,
                    fit: BoxFit.cover,
                  ),
                  
                  // Trendy gradient overlay
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.transparent,
                          // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.1),
                          // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.2),
                        ],
                        stops: const [0.0, 0.7, 1.0],
                      ),
                    ),
                  ),
                  
                  // Stylish tap indicator
                  Positioned(
                    bottom: 16,
                    right: 16,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.8),
                            // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.6),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.3),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.zoom_in,
                            color: Colors.white,
                            size: 16,
                          ),
                          const SizedBox(width: 4),
                          const Text(
                            'Tap to enlarge',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  // Modern bio card with glassmorphism
  Widget _buildModernBioCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
          BoxShadow(
            color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.1),
            blurRadius: 15,
            offset: const Offset(-5, -5),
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
                      Color(0xFF245E4E).withOpacity(0.6),
                      // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: Color(0xFF245E4E).withOpacity(0.3),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.psychology_rounded,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'About Me',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            currentUser.bio ?? 'No bio available',
            style: const TextStyle(
              color: Color(0xFF5E6C66),
              fontSize: 16,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }

  // Work and education card
  Widget _buildWorkEducationCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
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
                      Color(0xFF1D5145).withOpacity(0.6),
                      Colors.indigo.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.work_outline,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Work & Education',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (currentUser.job?.isNotEmpty == true) ...[
            Row(
              children: [
                Icon(
                  Icons.business_center,
                  color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.7),
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    currentUser.job!,
                    style: const TextStyle(
                      color: Color(0xFF5E6C66),
                      fontSize: 16,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
          ],
          if (currentUser.education?.isNotEmpty == true) ...[
            Row(
              children: [
                Icon(
                  Icons.school,
                  color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.7),
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    currentUser.education!,
                    style: const TextStyle(
                      color: Color(0xFF5E6C66),
                      fontSize: 16,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  // Interests card with modern styling
  Widget _buildInterestsCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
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
                      // ignore: deprecated_member_use
Color(0xFFD8B46D).withOpacity(0.6),
                      Colors.deepOrange.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.favorite_border,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Interests',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: currentUser.interests.map((interest) {
              return Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.3),
                      // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.2),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.4),
                  ),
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
        ],
      ),
    );
  }

  // Looking for card
  Widget _buildLookingForCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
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
                      Color(0xFF245E4E).withOpacity(0.6),
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.search,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Looking For',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: currentUser.lookingFor.map((item) {
              return Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0xFF245E4E).withOpacity(0.3),
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: Color(0xFF245E4E).withOpacity(0.4),
                  ),
                ),
                child: Text(
                  item,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  // Lifestyle card
  Widget _buildLifestyleCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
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
                      // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.6),
                      Colors.teal.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.spa,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Lifestyle',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          ..._buildLifestyleItems(),
        ],
      ),
    );
  }

  // Additional info card
  Widget _buildAdditionalInfoCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
            // ignore: deprecated_member_use
Colors.white.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, 8),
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
                      Colors.indigo.withOpacity(0.6),
                      Colors.deepPurple.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.info_outline,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Additional Info',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _buildInfoRow(Icons.cake, 'Age', '${currentUser.age}'),
          if (currentUser.height != null)
            _buildInfoRow(Icons.height, 'Height', '${currentUser.height} cm'),
          if (currentUser.weight != null)
            _buildInfoRow(Icons.fitness_center, 'Weight', '${currentUser.weight} kg'),
        ],
      ),
    );
  }

  // Helper methods
  Widget _buildInfoRow(IconData icon, String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Icon(
            icon,
            color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.7),
            size: 18,
          ),
          const SizedBox(width: 12),
          Text(
            '$label: ',
            style: TextStyle(
              color: Colors.grey[400],
              fontSize: 16,
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 16,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildLifestyleItems() {
    List<Widget> items = [];
    
    if (currentUser.smoking != null) {
      items.add(_buildInfoRow(Icons.smoking_rooms, 'Smoking', currentUser.smoking!));
    }
    if (currentUser.drinking != null) {
      items.add(_buildInfoRow(Icons.local_bar, 'Drinking', currentUser.drinking!));
    }
    // Diet property not available in UserModel
    
    return items;
  }

  bool _hasLifestyleInfo() {
    return currentUser.smoking != null || 
           currentUser.drinking != null;
  }

  Future<String> _buildLocationText() async {
    // If user has location, calculate distance from current user
    if (currentUser.location != null) {
      try {
        final lat = currentUser.location!.latitude;
        final lng = currentUser.location!.longitude;
        
        // Get current user's location
        final storedLocation = await LocationService().getStoredLocation();
        if (storedLocation != null) {
          final currentLat = storedLocation['latitude'] as double;
          final currentLng = storedLocation['longitude'] as double;
          
          // Calculate distance
          final distanceKm = DistanceUtils.calculateDistance(
            lat1: currentLat,
            lon1: currentLng,
            lat2: lat,
            lon2: lng,
          );
          
          final formattedDistance = DistanceUtils.formatDistance(distanceKm);
          final category = DistanceUtils.getDistanceCategory(distanceKm);
          
          return '$formattedDistance away • $category';
        }
      } catch (e) {
        debugPrint('Error calculating distance: $e');
      }
      
      // Fallback to showing coordinates if distance calculation fails
      final lat = currentUser.location!.latitude;
      final lng = currentUser.location!.longitude;
      return 'Lat: ${lat.toStringAsFixed(2)}, Lng: ${lng.toStringAsFixed(2)}';
    }
    
    if (currentUser.hometown?.isNotEmpty == true) {
      return currentUser.hometown!;
    }
    
    return 'Location unknown';
  }

  // Custom app bar with blur effect
  Widget _buildCustomAppBar() {
    return Positioned(
      top: 0,
      left: 0,
      right: 0,
      child: Container(
        height: 100,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              // ignore: deprecated_member_use
Colors.black.withOpacity(0.7),
              Colors.transparent,
            ],
          ),
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                // Back button
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
                      ),
                    ),
                    child: const Icon(
                      Icons.arrow_back_ios_new,
                      color: Colors.white,
                      size: 20,
                    ),
                  ),
                ),
                
                // Options button
                GestureDetector(
                  onTap: _showOptionsMenu,
                  child: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
                      ),
                    ),
                    child: const Icon(
                      Icons.more_horiz,
                      color: Colors.white,
                      size: 20,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showOptionsMenu() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF173D35).withOpacity(0.9),
              Color(0xFF173D35).withOpacity(0.9),
            ],
          ),
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(25),
            topRight: Radius.circular(25),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.3),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const SizedBox(height: 20),
              _buildOptionItem(Icons.report, 'Report', () {
                Navigator.pop(context);
                // TODO: Implement report functionality
              }),
              _buildOptionItem(Icons.block, 'Block', () {
                Navigator.pop(context);
                // TODO: Implement block functionality
              }),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildOptionItem(IconData icon, String title, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(16),
        margin: const EdgeInsets.only(bottom: 8),
        decoration: BoxDecoration(
          color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
          borderRadius: BorderRadius.circular(15),
          border: Border.all(
            color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
          ),
        ),
        child: Row(
          children: [
            Icon(icon, color: Colors.white, size: 24),
            const SizedBox(width: 16),
            Text(
              title,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showFullScreenPhoto(int index) {
    Navigator.push(
      context,
      PageRouteBuilder(
        pageBuilder: (context, animation, secondaryAnimation) {
          return Scaffold(
            backgroundColor: Colors.black,
            body: Stack(
              children: [
                Center(
                  child: Hero(
                    tag: 'profile_photo_${currentUser.id}_$index',
                    child: InteractiveViewer(
                      child: Image.network(
                        currentUser.profilePictures[index],
                        fit: BoxFit.contain,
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
                        color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.5),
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
              ],
            ),
          );
        },
        transitionDuration: const Duration(milliseconds: 300),
      ),
    );
  }
}