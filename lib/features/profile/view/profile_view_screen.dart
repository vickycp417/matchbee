import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:ui';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/core/services/profile/user_api_service.dart';
import 'package:matchgpt/core/services/chat/chat_api_service.dart';
import 'package:matchgpt/shared/widgets/loading_widget.dart';
import 'package:matchgpt/core/utils/blur_utils.dart';
import 'package:matchgpt/core/utils/distance_utils.dart';
import 'package:matchgpt/core/services/location_service.dart';
import 'package:matchgpt/features/chat/chat_screen.dart';
import 'package:matchgpt/shared/widgets/common/safe_network_image.dart';

class ProfileViewScreen extends StatefulWidget {
  final UserModel user;

  const ProfileViewScreen({super.key, required this.user});

  @override
  State<ProfileViewScreen> createState() => _ProfileViewScreenState();
}

class _ProfileViewScreenState extends State<ProfileViewScreen> 
    with TickerProviderStateMixin {
  UserModel? _fullUserData;
  bool _isLoading = true;
  final UserApiService _userApiService = UserApiService();
  
  // Mode detection
  bool get _isNinjaMode => widget.user.modeProfile != null;
  Map<String, dynamic>? get _ninjaProfile => widget.user.modeProfile;
  
  // Check if this is a matched user where reveal is allowed
  bool get _canRevealProfile => _isNinjaMode && 
      (_ninjaProfile?['revealAfterMatch'] == true) && 
      _isMatchedAndRevealed; // This would come from match status
  
  // For now, assume not matched/revealed (this should be passed from parent or fetched)
  bool get _isMatchedAndRevealed => false;
  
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
  bool _isLiking = false;
  
  // Scroll controller for parallax effect
  final ScrollController _scrollController = ScrollController();
  
  @override
  void initState() {
    super.initState();
    _initializeAnimations();
    _setupScrollListener();
    _loadFullUserProfile();
    
    // Debug ninja mode detection
    print('🔍 NINJA DEBUG: ProfileViewScreen initialized');
    print('🔍 User ID: ${widget.user.id}');
    print('🔍 User name: ${widget.user.name}');
    print('🔍 Has modeProfile: ${widget.user.modeProfile != null}');
    print('🔍 ModeProfile data: ${widget.user.modeProfile}');
    print('🔍 _isNinjaMode: $_isNinjaMode');
    
    if (_isNinjaMode) {
      final ninjaData = _ninjaProfile!;
      print('🔍 Ninja allowSecretMessage: ${ninjaData['allowSecretMessage']}');
      print('🔍 Ninja matchId: ${ninjaData['matchId']}');
      print('🔍 Should show secret message UI: ${ninjaData['allowSecretMessage'] == true}');
    } else {
      print('🔍 Not in ninja mode - secret messages will not be available');
    }
  }

  /// Navigate to unified chat screen
  void _navigateToChat(String chatId, UserModel otherUser) {
    // Create a ChatModel for the unified chat system
    final chat = ChatModel(
      id: chatId,
      matchId: '',
      participants: [otherUser.id],
      createdAt: DateTime.now(),
      updatedAt: DateTime.now(),
      participant: otherUser,
      mode: 'ninja',
      chatAccepted: true, // Assume accepted if we're navigating to it
    );

    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => ChatScreen(
          chat: chat,
          otherUser: otherUser,
        ),
      ),
    );
  }

  /// Compose and send a ninja secret message to this user (if allowed)
  /// Implements both Profile and Match secret message flows as documented in NinjaSecretMessageFlow.md
  /// - Profile Flow: Send to any user from their profile (no match required)
  /// - Match Flow: Send during ninja match reveal window (match required)
  Future<void> _showSecretComposer() async {
    final chatService = ChatApiService();
    final controller = TextEditingController();
    String? validationError;
    
    // Determine which flow to use based on available data
    final ninjaData = widget.user.modeProfile;
    final hasMatchId = ninjaData?['matchId'] != null;
    final isMatchFlow = hasMatchId;

    final shouldSend = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          backgroundColor: const Color(0xFF1a1a2e),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          title: Row(
            children: [
              Icon(
                isMatchFlow ? Icons.timer : Icons.message, 
                color: const Color(0xFF00ffff), 
                size: 20,
              ),
              const SizedBox(width: 8),
              Text(
                isMatchFlow 
                  ? 'Send Match Secret 💌'
                  : 'Send Secret Message 💌',
                style: const TextStyle(color: Color(0xFF00ffff), fontSize: 18),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Send your first message to start a ninja chat.',
                style: TextStyle(color: Color(0xFF9CABBA), fontSize: 14),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: controller,
                maxLength: 100,
                maxLines: 3,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  hintText: 'Write a short secret (max 100 chars)...',
                  hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: BorderSide(color: const Color(0xFF00ffff).withOpacity(0.3)),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(color: Color(0xFF00ffff)),
                  ),
                  errorText: validationError,
                  errorStyle: const TextStyle(color: Colors.redAccent),
                ),
                onChanged: (text) {
                  setState(() {
                    if (text.trim().isEmpty) {
                      validationError = 'Message cannot be empty';
                    } else if (text.length > 100) {
                      validationError = 'Message too long (max 100 characters)';
                    } else {
                      validationError = null;
                    }
                  });
                },
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: isMatchFlow 
                    ? const Color(0xFFFFA726).withOpacity(0.1)
                    : const Color(0xFF6a4c93).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  isMatchFlow
                    ? '⏰ Match flow: Only one secret per match allowed'
                    : '💬 Profile flow: Start anonymous conversation',
                  style: TextStyle(
                    color: isMatchFlow ? const Color(0xFFFFA726) : const Color(0xFF6a4c93),
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel', style: TextStyle(color: Color(0xFF9CABBA))),
            ),
            ElevatedButton(
              onPressed: () {
                final text = controller.text.trim();
                if (text.isEmpty || text.length > 100) return;
                Navigator.of(ctx).pop(true);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: validationError == null ? const Color(0xFF00ffff) : Colors.grey,
                foregroundColor: const Color(0xFF111418),
              ),
              child: Text(isMatchFlow ? 'Send to Match' : 'Send Anonymous'),
            ),
          ],
        ),
      ),
    );

    if (shouldSend != true) return;

    final message = controller.text.trim();
    
    // Client-side validation as per documentation
    if (message.isEmpty) {
      _showErrorSnackBar('Message cannot be empty');
      return;
    }
    
    if (message.length > 100) {
      _showErrorSnackBar('Message too long (max 100 characters)');
      return;
    }

    // Show loading indicator
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const CircularProgressIndicator(color: Color(0xFF00ffff)),
            const SizedBox(height: 16),
            Text(
              isMatchFlow ? 'Sending match secret...' : 'Sending secret message...',
              style: const TextStyle(color: Colors.white),
            ),
          ],
        ),
      ),
    );

    try {
      Map<String, dynamic> response;
      
      // Use unified first message system for all ninja chats
      final targetUserId = widget.user.id;
      print('🔍 DEBUG: Using unified first message flow with targetUserId: $targetUserId');
      
      // Send first message using unified system
      response = await chatService.sendFirstMessage(targetUserId, message);
      
      Navigator.of(context).pop(); // Remove loading indicator

      // Handle response according to unified system
      if (response['success'] == true) {
        _showSuccessSnackBar('First message sent successfully! 💌');
        
        // Navigate to the created chat
        if (response['chatId'] != null) {
          _navigateToChat(response['chatId'], widget.user);
        }
      } else {
        // Handle error cases
        _handleApiError(response, false);
      }
      
    } catch (e) {
      Navigator.of(context).pop();
      _showErrorSnackBar('Network error: ${e.toString()}');
    }
  }

  /// Handle API errors for unified system
  void _handleApiError(Map<String, dynamic> response, [bool isMatchFlow = false]) {
    final message = response['message']?.toString() ?? 'Unknown error';
    
    if (message.toLowerCase().contains('not found')) {
      _showErrorSnackBar('User not found');
    } else if (message.toLowerCase().contains('not authorized')) {
      _showErrorSnackBar('You are not authorized to send messages to this user');
    } else if (message.toLowerCase().contains('validation') || 
               message.toLowerCase().contains('invalid')) {
      _showErrorSnackBar('Invalid message format');
    } else {
      _showErrorSnackBar('Failed to send first message: $message');
    }
  }

  /// Show error snackbar with consistent styling
  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.error_outline, color: Colors.white, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text(message, style: const TextStyle(color: Colors.white))),
          ],
        ),
        backgroundColor: Colors.redAccent,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    );
  }

  /// Show success snackbar with consistent styling
  void _showSuccessSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle_outline, color: Colors.white, size: 20),
            const SizedBox(width: 8),
            Expanded(child: Text(message, style: const TextStyle(color: Colors.white))),
          ],
        ),
        backgroundColor: Colors.green,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    );
  }

  /// Test version of secret composer that bypasses all validation for debugging
  Future<void> _showTestSecretComposer() async {
    final controller = TextEditingController();
    String? validationError;

    final shouldSend = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setState) => AlertDialog(
          backgroundColor: const Color(0xFF1a1a2e),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: const Color(0xFF00ffff).withOpacity(0.3),
              width: 1,
            ),
          ),
          title: const Row(
            children: [
              Icon(Icons.bug_report, color: Color(0xFF00ffff), size: 20),
              SizedBox(width: 8),
              Text('🧪 Test Secret Message', style: TextStyle(color: Color(0xFF00ffff), fontSize: 18)),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'This is a test version - no API calls will be made.',
                style: TextStyle(color: Color(0xFFFFA726), fontSize: 14),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: controller,
                maxLength: 100,
                maxLines: 3,
                style: const TextStyle(color: Colors.white),
                decoration: InputDecoration(
                  hintText: 'Write a test secret message...',
                  hintStyle: const TextStyle(color: Color(0xFF9CABBA)),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: BorderSide(color: const Color(0xFF00ffff).withOpacity(0.3)),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(color: Color(0xFF00ffff)),
                  ),
                  errorText: validationError,
                  errorStyle: const TextStyle(color: Colors.redAccent),
                ),
                onChanged: (text) {
                  setState(() {
                    if (text.trim().isEmpty) {
                      validationError = 'Message cannot be empty';
                    } else if (text.length > 100) {
                      validationError = 'Message too long (max 100 characters)';
                    } else {
                      validationError = null;
                    }
                  });
                },
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel', style: TextStyle(color: Color(0xFF9CABBA))),
            ),
            ElevatedButton(
              onPressed: () {
                final text = controller.text.trim();
                if (text.isEmpty || text.length > 100) return;
                Navigator.of(ctx).pop(true);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: validationError == null ? const Color(0xFF00ffff) : Colors.grey,
                foregroundColor: const Color(0xFF111418),
              ),
              child: const Text('Test Send'),
            ),
          ],
        ),
      ),
    );

    if (shouldSend == true) {
      final message = controller.text.trim();
      _showSuccessSnackBar('🧪 Test: Would send "$message" (${message.length} chars)');
    }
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
    // Scroll listener for future parallax effects if needed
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
      });

      print('=== PROFILE VIEW SCREEN DEBUG ===');
      print('Loading full profile for user ID: ${widget.user.id}');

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
        });
      }
    } catch (e) {
      setState(() {
        _fullUserData = widget.user;
        _isLoading = false;
      });
    }
  }

  UserModel get currentUser {
    final user = _fullUserData ?? widget.user;
    
    // If in ninja mode and not revealed, return modified user with ninja data
    if (_isNinjaMode && !_canRevealProfile) {
      return _createNinjaDisplayUser(user);
    }
    
    return user;
  }
  
  // Create a modified user object for ninja mode display
  UserModel _createNinjaDisplayUser(UserModel originalUser) {
    final ninjaData = _ninjaProfile!;
    
    return UserModel(
      id: originalUser.id,
      name: ninjaData['anonymousName'] ?? 'Anonymous',
      email: '', // Hidden
      dateOfBirth: _calculateBirthDateFromAge(_parseAgeFromRange(ninjaData['ageRange'] ?? '25-30')),
      bio: ninjaData['shortIntro'] ?? 'Mysterious soul...',
      interests: ['Mystery', 'Adventure', 'Secrets'], // Generic ninja interests
      gender: originalUser.gender, // Keep original for matching
      profilePictures: _getBlurredPhotos(originalUser.profilePictures),
      location: originalUser.location,
      lookingFor: ['Secret connections'], // Generic
      isOnline: originalUser.isOnline,
      distance: originalUser.distance,
      // Hide personal details
      job: '🤫 Secret',
      education: '🎓 School of Mystery',
      hometown: ninjaData['cityOnly'] ?? 'Unknown',
      height: '', // Hidden
      weight: '', // Hidden
      drinking: '🍷 Perhaps',
      smoking: '🚭 Maybe',
      exercise: '🏃 Sometimes',
      religion: '✨ Believer',
      zodiac: '🌟 Mysterious',
      kids: '👶 Maybe',
      modeProfile: originalUser.modeProfile,
    );
  }
  
  // Parse age from ninja age range
  int _parseAgeFromRange(String ageRange) {
    try {
      final match = RegExp(r'^(\d+)').firstMatch(ageRange);
      if (match != null) {
        return int.parse(match.group(1)!);
      }
      return 25; // Default
    } catch (e) {
      return 25;
    }
  }
  
  // Calculate birth date from age
  String _calculateBirthDateFromAge(int age) {
    final now = DateTime.now();
    final birthYear = now.year - age;
    return '$birthYear-01-01T00:00:00.000Z';
  }
  
  // Create blurred photo URLs (for demo, we'll use the same URLs with blur effect)
  List<String> _getBlurredPhotos(List<String> originalPhotos) {
    // In a real implementation, you might:
    // 1. Use a blur service/API
    // 2. Apply client-side blur filters
    // 3. Have pre-blurred versions stored
    // For now, we'll return the same URLs and apply blur in UI
    return originalPhotos;
  }
  
  // Ninja mode info card
  Widget _buildNinjaModeInfoCard() {
    final ninjaData = _ninjaProfile!;
    
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF6a4c93).withOpacity(0.2),
            const Color(0xFF9b59b6).withOpacity(0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: const Color(0xFF6a4c93).withOpacity(0.3),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF6a4c93).withOpacity(0.2),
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
                      const Color(0xFF6a4c93).withOpacity(0.3),
                      const Color(0xFF9b59b6).withOpacity(0.2),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF6a4c93).withOpacity(0.3),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: const Text('🥷', style: TextStyle(fontSize: 24)),
              ),
              const SizedBox(width: 12),
              const Text(
                'Ninja Mode Profile',
                style: TextStyle(
                  color: Color(0xFF6a4c93),
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          // Ninja mode features
          _buildNinjaFeature(
            Icons.visibility_off,
            'Anonymous Identity',
            'Real identity hidden until both match',
          ),
          const SizedBox(height: 12),
          
          _buildNinjaFeature(
            Icons.location_city,
            'City Location',
            '${ninjaData['cityOnly'] ?? 'Unknown'} area',
          ),
          const SizedBox(height: 12),
          
          if (ninjaData['allowSecretMessage'] == true)
            _buildNinjaFeature(
              Icons.message,
              'Secret Messages',
              ninjaData['matchId'] != null 
                ? 'Can send secret during match reveal window'
                : 'Can send anonymous messages anytime',
            ),
          
          if (ninjaData['allowSecretMessage'] == true)
            const SizedBox(height: 12),
            
          // Show ninja status for unified system
          _buildNinjaStatusCard(ninjaData),
          const SizedBox(height: 12),
          
          // Debug: Show what ninja data is available and which flow will be used
          Container(
            padding: const EdgeInsets.all(12),
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '🔍 Debug: Secret Message Flow Detection',
                  style: TextStyle(color: Colors.orange, fontSize: 12, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Text(
                  'Flow: ${ninjaData['matchId'] != null ? "MATCH FLOW (during reveal window)" : "PROFILE FLOW (direct to user)"}',
                  style: const TextStyle(color: Colors.orange, fontSize: 11, fontWeight: FontWeight.bold),
                ),
                Text(
                  'allowSecretMessage: ${ninjaData['allowSecretMessage']}',
                  style: const TextStyle(color: Colors.orange, fontSize: 11),
                ),
                Text(
                  'matchId: ${ninjaData['matchId']}',
                  style: const TextStyle(color: Colors.orange, fontSize: 11),
                ),
                Text(
                  'All keys: ${ninjaData.keys.toList()}',
                  style: const TextStyle(color: Colors.orange, fontSize: 11),
                ),
              ],
            ),
          ),
          
          // Always show secret message buttons (both flows supported now)
          Container(
            padding: const EdgeInsets.only(top: 8.0),
            child: Column(
              children: [
                // Test button that bypasses all validations
                Align(
                  alignment: Alignment.centerLeft,
                  child: ElevatedButton.icon(
                    onPressed: _isLoading ? null : () => _showTestSecretComposer(),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF00ffff),
                      foregroundColor: const Color(0xFF111418),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                    icon: const Icon(Icons.send_rounded, size: 18),
                    label: const Text('🧪 Test Secret Message (Debug)'),
                  ),
                ),
                const SizedBox(height: 8),
                // Main secret message button (supports both flows)
                Align(
                  alignment: Alignment.centerLeft,
                  child: ElevatedButton.icon(
                    onPressed: _isLoading ? null : () => _showSecretComposer(),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: ninjaData['matchId'] != null 
                        ? const Color(0xFFFFA726)  // Orange for match flow
                        : const Color(0xFF6a4c93), // Purple for profile flow
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                    icon: Icon(
                      ninjaData['matchId'] != null ? Icons.timer : Icons.message, 
                      size: 18,
                    ),
                    label: Text(
                      ninjaData['matchId'] != null 
                        ? '⏰ Send Match Secret' 
                        : '� Send Secret Message',
                    ),
                  ),
                ),
              ],
            ),
          ),
          

          
          _buildNinjaFeature(
            ninjaData['revealAfterMatch'] == true 
                ? Icons.visibility 
                : Icons.visibility_off,
            'Identity Reveal',
            ninjaData['revealAfterMatch'] == true
                ? 'Willing to reveal after matching'
                : 'Prefers to stay anonymous',
          ),
        ],
      ),
    );
  }
  
  Widget _buildNinjaFeature(IconData icon, String title, String description) {
    return Row(
      children: [
        Icon(
          icon,
          color: const Color(0xFF6a4c93).withOpacity(0.8),
          size: 18,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
              Text(
                description,
                style: const TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
  
  /// Build simple ninja status card for unified system
  Widget _buildNinjaStatusCard(Map<String, dynamic> ninjaData) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            const Color(0xFF6a4c93).withOpacity(0.1),
            Colors.transparent,
          ],
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: const Color(0xFF6a4c93).withOpacity(0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.chat_bubble_outline,
                color: Color(0xFF6a4c93),
                size: 18,
              ),
              const SizedBox(width: 8),
              const Text(
                'Ninja Chat Available',
                style: TextStyle(
                  color: Color(0xFF6a4c93),
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          const Text(
            'Send your first message to start an anonymous conversation.',
            style: TextStyle(
              color: Color(0xFF9CABBA),
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
  

  

  
  // Ninja mode basic info card (limited information)
  Widget _buildNinjaBasicInfoCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF6a4c93).withOpacity(0.2),
            const Color(0xFF9b59b6).withOpacity(0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(25),
        border: Border.all(
          color: const Color(0xFF6a4c93).withOpacity(0.3),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF6a4c93).withOpacity(0.2),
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
                      const Color(0xFF6a4c93).withOpacity(0.3),
                      const Color(0xFF9b59b6).withOpacity(0.2),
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
                'Basic Info',
                style: TextStyle(
                  color: Color(0xFF6a4c93),
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          
          _buildNinjaInfoRow(Icons.cake, 'Age', '${currentUser.age}'),
          const SizedBox(height: 12),
          
          _buildNinjaInfoRow(Icons.location_city, 'Location', 
              _ninjaProfile?['cityOnly'] ?? 'Unknown'),
          const SizedBox(height: 12),
          
          _buildNinjaInfoRow(Icons.wc, 'Gender', currentUser.gender ?? 'Not specified'),
          
          const SizedBox(height: 16),
          
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFF6a4c93).withOpacity(0.1),
              borderRadius: BorderRadius.circular(15),
              border: Border.all(
                color: const Color(0xFF6a4c93).withOpacity(0.3),
              ),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.lock,
                  color: Color(0xFF6a4c93),
                  size: 16,
                ),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'More details will be revealed after matching',
                    style: TextStyle(
                      color: Color(0xFF9CABBA),
                      fontSize: 12,
                      fontStyle: FontStyle.italic,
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
  
  Widget _buildNinjaInfoRow(IconData icon, String label, String value) {
    return Row(
      children: [
        Icon(
          icon,
          color: const Color(0xFF6a4c93).withOpacity(0.8),
          size: 18,
        ),
        const SizedBox(width: 8),
        Text(
          '$label: ',
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 14,
          ),
        ),
        Text(
          value,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 14,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: Color(0xFF0A0A0A),
        body: LoadingWidget(message: 'Loading profile details...'),
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFF0A0A0A),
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

          // Floating action buttons
          _buildFloatingActions(),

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
            const Color(0xFF0A0A0A),
            const Color(0xFF1A0B2E).withOpacity(0.8),
            const Color(0xFF16213E).withOpacity(0.6),
            const Color(0xFF0F3460).withOpacity(0.8),
            const Color(0xFF0A0A0A),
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
                Colors.pink.withOpacity(0.6),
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
                      decoration: const BoxDecoration(),
                      child: Stack(
                        children: [
                          SafeNetworkImage(
                            imageUrl: photos[index],
                            width: double.infinity,
                            height: double.infinity,
                            fit: BoxFit.cover,
                          ),
                          // Apply blur effect for ninja mode
                          if (_isNinjaMode && !_canRevealProfile)
                            Positioned.fill(
                              child: BlurUtils.createNinjaBlur(
                                child: Container(),
                              ),
                            ),
                          
                          // Gradient overlay
                          Container(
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
                          
                          // Ninja mode indicator
                          if (_isNinjaMode && !_canRevealProfile)
                            Positioned(
                              top: 80,
                              left: 16,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    colors: [
                                      const Color(0xFF6a4c93).withOpacity(0.9),
                                      const Color(0xFF9b59b6).withOpacity(0.8),
                                    ],
                                  ),
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(
                                    color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.3),
                                  ),
                                  boxShadow: [
                                    BoxShadow(
                                      color: const Color(0xFF6a4c93).withOpacity(0.5),
                                      blurRadius: 10,
                                      spreadRadius: 1,
                                    ),
                                  ],
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Text('🥷', style: TextStyle(fontSize: 14)),
                                    const SizedBox(width: 4),
                                    const Text(
                                      'Ninja Mode',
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
                              ? Colors.cyan
                              : // ignore: deprecated_member_use
Colors.white.withOpacity(0.4),
                          boxShadow: _currentPhotoIndex == entry.key ? [
                            BoxShadow(
                              color: // ignore: deprecated_member_use
Colors.cyan.withOpacity(0.5),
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
Colors.cyan.withOpacity(0.5),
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
Colors.cyan.withOpacity(0.8),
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
Colors.cyan.withOpacity(0.7),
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
                              color: Colors.green,
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: // ignore: deprecated_member_use
Colors.green.withOpacity(0.5),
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
                              color: Colors.green,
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
            const Color(0xFF1A0B2E).withOpacity(0.9),
            const Color(0xFF16213E).withOpacity(0.8),
            const Color(0xFF0F3460).withOpacity(0.9),
          ],
        ),
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(30),
          topRight: Radius.circular(30),
        ),
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.cyan.withOpacity(0.1),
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
Colors.cyan.withOpacity(0.6),
                        // ignore: deprecated_member_use
Colors.purple.withOpacity(0.4),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(2),
                    boxShadow: [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Colors.cyan.withOpacity(0.3),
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
    
    // 0. Ninja mode info (if in ninja mode)
    if (_isNinjaMode && !_canRevealProfile) {
      print('🔍 NINJA DEBUG: Building ninja mode info card');
      print('🔍 Ninja data: $_ninjaProfile');
      
      mixedContent.add(_buildNinjaModeInfoCard());
      mixedContent.add(const SizedBox(height: 20));
      
      // In ninja mode, show limited content
      // 1. Bio section (ninja bio)
      if (currentUser.bio?.isNotEmpty == true) {
        mixedContent.add(_buildModernBioCard());
        mixedContent.add(const SizedBox(height: 20));
      }
      
      // 2. Interests (ninja interests)
      if (currentUser.interests.isNotEmpty) {
        mixedContent.add(_buildInterestsCard());
        mixedContent.add(const SizedBox(height: 20));
      }
      
      // 3. Looking for (ninja looking for)
      if (currentUser.lookingFor.isNotEmpty) {
        mixedContent.add(_buildLookingForCard());
        mixedContent.add(const SizedBox(height: 20));
      }
      
      // 4. Basic info only
      mixedContent.add(_buildNinjaBasicInfoCard());
      
      return mixedContent;
    }
    
    // Normal mode - show full content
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
    // Don't show additional photos in ninja mode
    if (_isNinjaMode && !_canRevealProfile) {
      return const SizedBox.shrink();
    }
    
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
Colors.cyan.withOpacity(0.3),
                // ignore: deprecated_member_use
Colors.purple.withOpacity(0.2),
                Colors.pink.withOpacity(0.3),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            boxShadow: [
              BoxShadow(
                color: // ignore: deprecated_member_use
Colors.cyan.withOpacity(0.3),
                blurRadius: 20,
                offset: const Offset(0, 8),
              ),
              BoxShadow(
                color: Colors.pink.withOpacity(0.2),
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
                  SafeNetworkImage(
                    imageUrl: photoUrl,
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
Colors.cyan.withOpacity(0.1),
                          // ignore: deprecated_member_use
Colors.purple.withOpacity(0.2),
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
Colors.cyan.withOpacity(0.8),
                            // ignore: deprecated_member_use
Colors.purple.withOpacity(0.6),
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
Colors.cyan.withOpacity(0.1),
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
                      Colors.pink.withOpacity(0.6),
                      // ignore: deprecated_member_use
Colors.purple.withOpacity(0.4),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.pink.withOpacity(0.3),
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
              color: Color(0xFF9CABBA),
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
                      Colors.blue.withOpacity(0.6),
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
Colors.cyan.withOpacity(0.7),
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    currentUser.job!,
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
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
Colors.cyan.withOpacity(0.7),
                  size: 18,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    currentUser.education!,
                    style: const TextStyle(
                      color: Color(0xFF9CABBA),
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
Colors.orange.withOpacity(0.6),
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
Colors.cyan.withOpacity(0.3),
                      // ignore: deprecated_member_use
Colors.purple.withOpacity(0.2),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: // ignore: deprecated_member_use
Colors.cyan.withOpacity(0.4),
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
                      Colors.pink.withOpacity(0.6),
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
                      Colors.pink.withOpacity(0.3),
                      // ignore: deprecated_member_use
Colors.red.withOpacity(0.2),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: Colors.pink.withOpacity(0.4),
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
Colors.green.withOpacity(0.6),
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
Colors.cyan.withOpacity(0.7),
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

  // Floating action buttons
  Widget _buildFloatingActions() {
    return Positioned(
      bottom: 40,
      left: 0,
      right: 0,
      child: ScaleTransition(
        scale: _actionButtonAnimation,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 40),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              // Pass button
              GestureDetector(
                onTap: _handlePass,
                child: Container(
                  width: 60,
                  height: 60,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        Colors.grey[700]!,
                        Colors.grey[600]!,
                      ],
                    ),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
                        blurRadius: 15,
                        offset: const Offset(0, 5),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.close,
                    color: Colors.white,
                    size: 30,
                  ),
                ),
              ),
              
              // Super like button
              GestureDetector(
                onTap: _handleSuperLike,
                child: Container(
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        Colors.blue[400]!,
                        Colors.blue[600]!,
                      ],
                    ),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: Colors.blue.withOpacity(0.4),
                        blurRadius: 15,
                        offset: const Offset(0, 5),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.star,
                    color: Colors.white,
                    size: 25,
                  ),
                ),
              ),
              
              // Like button
              GestureDetector(
                onTap: _handleLike,
                child: Container(
                  width: 60,
                  height: 60,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        Colors.green[400]!,
                        Colors.green[600]!,
                      ],
                    ),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: // ignore: deprecated_member_use
Colors.green.withOpacity(0.4),
                        blurRadius: 15,
                        offset: const Offset(0, 5),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.favorite,
                    color: Colors.white,
                    size: 30,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // Action handlers
  void _handleLike() async {
    setState(() => _isLiking = true);
    _heartController.forward().then((_) {
      _heartController.reverse();
      setState(() => _isLiking = false);
    });
    
    HapticFeedback.mediumImpact();
    // TODO: Implement like functionality
  }

  void _handlePass() async {
    HapticFeedback.lightImpact();
    // TODO: Implement pass functionality
  }

  void _handleSuperLike() async {
    HapticFeedback.heavyImpact();
    // TODO: Implement super like functionality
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
              const Color(0xFF1A0B2E).withOpacity(0.9),
              const Color(0xFF0F3460).withOpacity(0.9),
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
    // In ninja mode, don't allow full screen photo viewing
    if (_isNinjaMode && !_canRevealProfile) {
      _showNinjaModePhotoDialog();
      return;
    }
    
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
                      child: SafeNetworkImage(
                        imageUrl: currentUser.profilePictures[index],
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
  
  // Show dialog explaining ninja mode photo restrictions
  void _showNinjaModePhotoDialog() {
    showDialog(
      context: context,
      builder: (BuildContext context) {
        return Dialog(
          backgroundColor: Colors.transparent,
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFF6a4c93).withOpacity(0.9),
                  const Color(0xFF9b59b6).withOpacity(0.8),
                ],
              ),
              borderRadius: BorderRadius.circular(25),
              border: Border.all(
                color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.3),
                width: 1.5,
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF6a4c93).withOpacity(0.5),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Ninja emoji with glow effect
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      colors: [
                        // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
                        Colors.transparent,
                      ],
                    ),
                    shape: BoxShape.circle,
                  ),
                  child: const Text(
                    '🥷',
                    style: TextStyle(fontSize: 48),
                  ),
                ),
                const SizedBox(height: 16),
                
                // Title
                const Text(
                  'Ninja Mode Privacy',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),
                
                // Description
                const Text(
                  'Photos are protected in ninja mode. Full images will be revealed after matching to maintain anonymity.',
                  style: TextStyle(
                    color: Color(0xFF9CABBA),
                    fontSize: 16,
                    height: 1.4,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                
                // Close button
                GestureDetector(
                  onTap: () => Navigator.pop(context),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 24,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
                          // ignore: deprecated_member_use
Colors.white.withOpacity(0.1),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.3),
                      ),
                    ),
                    child: const Text(
                      'Got it',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}