import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../shared/models/user_model.dart';
import '../../../core/utils/blur_utils.dart';
import '../../../core/theme/app_color_tokens.dart';

class ModernProfileCard extends StatefulWidget {
  final UserModel user;
  final VoidCallback? onLike;
  final VoidCallback? onPass;
  final VoidCallback? onSuperLike;
  final VoidCallback? onTap;
  final bool showActions;
  final double height;

  const ModernProfileCard({
    super.key,
    required this.user,
    this.onLike,
    this.onPass,
    this.onSuperLike,
    this.onTap,
    this.showActions = true,
    this.height = 600,
  });

  @override
  State<ModernProfileCard> createState() => _ModernProfileCardState();
}

class _ModernProfileCardState extends State<ModernProfileCard>
    with TickerProviderStateMixin {
  late AnimationController _animationController;
  late AnimationController _glowController;
  late AnimationController _entryController;
  late AnimationController _indicatorController;
  late AnimationController _swipeController;

  late Animation<double> _scaleAnimation;
  late Animation<double> _glowAnimation;
  late Animation<double> _entryAnimation;
  late Animation<double> _indicatorAnimation;
  late Animation<Offset> _slideAnimation;
  late Animation<Offset> _swipeAnimation;
  late Animation<double> _swipeOpacity;

  int _currentImageIndex = 0;
  Offset _swipeOffset = Offset.zero;
  bool _isSwipeActive = false;
  String _swipeDirection = '';

  // Ninja mode detection
  bool get _isNinjaMode => widget.user.modeProfile != null;
  Map<String, dynamic>? get _ninjaProfile => widget.user.modeProfile;

  // Check if this is a matched user where reveal is allowed
  bool get _canRevealProfile =>
      _isNinjaMode &&
      (_ninjaProfile?['revealAfterMatch'] == true) &&
      _isMatchedAndRevealed; // This would come from match status

  // For now, assume not matched/revealed (this should be passed from parent or fetched)
  bool get _isMatchedAndRevealed => false;

  // Get display name (anonymized for ninja mode)
  String get _displayName {
    if (_isNinjaMode && !_canRevealProfile) {
      return _ninjaProfile?['anonymousName'] ?? 'Anonymous';
    }
    return widget.user.name;
  }

  // Get display age (ninja age range for ninja mode)
  String get _displayAge {
    if (_isNinjaMode && !_canRevealProfile) {
      final ageRange = _ninjaProfile?['ageRange'] ?? '25-30';
      return ageRange;
    }
    return '${widget.user.age}';
  }

  // Get display bio (ninja intro for ninja mode)
  String? get _displayBio {
    if (_isNinjaMode && !_canRevealProfile) {
      return _ninjaProfile?['shortIntro'] ?? 'Mysterious soul...';
    }
    return widget.user.bio;
  }

  // Get display job (hidden for ninja mode)
  String? get _displayJob {
    if (_isNinjaMode && !_canRevealProfile) {
      return '🤫 Secret';
    }
    return widget.user.job;
  }

  // Get display education (hidden for ninja mode)
  String? get _displayEducation {
    if (_isNinjaMode && !_canRevealProfile) {
      return '🎓 School of Mystery';
    }
    return widget.user.education;
  }

  // Get display interests (ninja interests for ninja mode)
  List<String> get _displayInterests {
    if (_isNinjaMode && !_canRevealProfile) {
      return ['Mystery', 'Adventure', 'Secrets'];
    }
    return widget.user.interests;
  }

  @override
  void initState() {
    super.initState();

    // Scale animation for tap feedback
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 200),
      vsync: this,
    );
    _scaleAnimation = Tween<double>(begin: 1.0, end: 0.98).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeInOut),
    );

    // Glow animation for neon effects
    _glowController = AnimationController(
      duration: const Duration(milliseconds: 2000),
      vsync: this,
    );
    _glowAnimation = Tween<double>(begin: 0.5, end: 1.0).animate(
      CurvedAnimation(parent: _glowController, curve: Curves.easeInOut),
    );

    // Entry animation for card appearance
    _entryController = AnimationController(
      duration: const Duration(milliseconds: 800),
      vsync: this,
    );
    _entryAnimation = CurvedAnimation(
      parent: _entryController,
      curve: Curves.easeOutCubic,
    );
    _slideAnimation = Tween<Offset>(
      begin: const Offset(0, 0.3),
      end: Offset.zero,
    ).animate(_entryAnimation);

    // Indicator animation for active photo
    _indicatorController = AnimationController(
      duration: const Duration(milliseconds: 400),
      vsync: this,
    );
    _indicatorAnimation = CurvedAnimation(
      parent: _indicatorController,
      curve: Curves.elasticOut,
    );

    // Swipe animation for gesture feedback
    _swipeController = AnimationController(
      duration: const Duration(milliseconds: 500),
      vsync: this,
    );
    _swipeAnimation = Tween<Offset>(
      begin: Offset.zero,
      end: Offset.zero,
    ).animate(
      CurvedAnimation(parent: _swipeController, curve: Curves.easeOutCubic),
    );
    _swipeOpacity = Tween<double>(
      begin: 1.0,
      end: 0.0,
    ).animate(_swipeController);

    // Start animations
    _entryController.forward();
    // Keep a single entry glow. Continuous animation across the stacked cards
    // keeps the web UI repainting even when the user is idle.
    _glowController.forward();
  }

  @override
  void didUpdateWidget(ModernProfileCard oldWidget) {
    super.didUpdateWidget(oldWidget);

    // Reset image index when user changes
    if (oldWidget.user.id != widget.user.id) {
      if (kDebugMode) {
        print('🔄 User changed: ${oldWidget.user.name} → ${widget.user.name}');
        print('   Resetting image index from $_currentImageIndex to 0');
      }
      setState(() {
        _currentImageIndex = 0;
      });
    }
  }

  @override
  void dispose() {
    _animationController.dispose();
    _glowController.dispose();
    _entryController.dispose();
    _indicatorController.dispose();
    _swipeController.dispose();
    super.dispose();
  }

  // Swipe gesture handlers
  void _onPanStart(DragStartDetails details) {
    setState(() {
      _isSwipeActive = true;
      _swipeOffset = Offset.zero;
      _swipeDirection = '';
    });
  }

  void _onPanUpdate(DragUpdateDetails details) {
    setState(() {
      _swipeOffset += details.delta;

      // Determine swipe direction based on offset
      if (_swipeOffset.dx.abs() > _swipeOffset.dy.abs()) {
        // Horizontal swipe
        if (_swipeOffset.dx > 50) {
          _swipeDirection = 'like';
        } else if (_swipeOffset.dx < -50) {
          _swipeDirection = 'pass';
        } else {
          _swipeDirection = '';
        }
      } else {
        // Vertical swipe
        if (_swipeOffset.dy > 50) {
          _swipeDirection = 'super_like';
        } else {
          _swipeDirection = '';
        }
      }
    });
  }

  void _onPanEnd(DragEndDetails details) {
    // Execute action based on swipe direction and distance
    const double threshold = 100.0;

    if (_swipeOffset.dx > threshold) {
      // Swipe right - Like
      _executeSwipeAction('like');
    } else if (_swipeOffset.dx < -threshold) {
      // Swipe left - Pass
      _executeSwipeAction('pass');
    } else if (_swipeOffset.dy > threshold) {
      // Swipe down - Super Like
      _executeSwipeAction('super_like');
    } else {
      // Reset if not enough distance
      _resetSwipe();
    }
  }

  void _executeSwipeAction(String action) {
    HapticFeedback.heavyImpact();

    // Set the swipe animation direction based on action
    Offset endOffset;
    switch (action) {
      case 'like':
        endOffset = const Offset(1.5, -0.5); // Right and up
        break;
      case 'pass':
        endOffset = const Offset(-1.5, -0.5); // Left and up
        break;
      case 'super_like':
        endOffset = const Offset(0, -1.5); // Down
        break;
      default:
        endOffset = Offset.zero;
    }

    // Update the animation to the correct end offset
    _swipeAnimation = Tween<Offset>(begin: Offset.zero, end: endOffset).animate(
      CurvedAnimation(parent: _swipeController, curve: Curves.easeOutCubic),
    );

    // Animate card exit
    _swipeController.forward().then((_) {
      switch (action) {
        case 'like':
          widget.onLike?.call();
          break;
        case 'pass':
          widget.onPass?.call();
          break;
        case 'super_like':
          widget.onSuperLike?.call();
          break;
      }
      _resetSwipe();
    });
  }

  void _resetSwipe() {
    setState(() {
      _isSwipeActive = false;
      _swipeOffset = Offset.zero;
      _swipeDirection = '';
    });
    _swipeController.reset();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AnimatedBuilder(
      animation: Listenable.merge([
        _entryAnimation,
        _scaleAnimation,
        _glowAnimation,
        _swipeController,
      ]),
      builder: (context, child) {
        return SlideTransition(
          position: _slideAnimation,
          child: FadeTransition(
            opacity: _entryAnimation,
            child: Transform.scale(
              scale: _scaleAnimation.value,
              child: Transform.translate(
                offset: Offset(
                  _swipeOffset.dx + (_swipeAnimation.value.dx * 500),
                  _swipeOffset.dy + (_swipeAnimation.value.dy * 500),
                ),
                child: Opacity(
                  opacity: _isSwipeActive ? 0.9 : _swipeOpacity.value,
                  child: GestureDetector(
                    onTapDown: (_) => _animationController.forward(),
                    onTapUp: (_) => _animationController.reverse(),
                    onTapCancel: () => _animationController.reverse(),
                    onTap: () {
                      HapticFeedback.mediumImpact();
                      if (kDebugMode) {
                        print('=== PROFILE CARD TAPPED ===');
                      }
                      if (kDebugMode) {
                        print('User: ${widget.user.name}');
                      }
                      if (kDebugMode) {
                        print('onTap callback exists: ${widget.onTap != null}');
                      }
                      widget.onTap?.call();
                      if (kDebugMode) {
                        print('=== END PROFILE CARD TAP ===');
                      }
                    },
                    onPanStart: _onPanStart,
                    onPanUpdate: _onPanUpdate,
                    onPanEnd: _onPanEnd,
                    child: Container(
                      height: widget.height,
                      margin: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(30),
                        // Trendy gradient border with neon glow
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            // ignore: deprecated_member_use
                            Theme.of(context).colorScheme.primary.withOpacity(
                              0.6 * _glowAnimation.value,
                            ),
                            // ignore: deprecated_member_use
                            Theme.of(context).colorScheme.secondary.withOpacity(
                              0.4 * _glowAnimation.value,
                            ),
                            Theme.of(context).colorScheme.tertiary.withOpacity(
                              0.5 * _glowAnimation.value,
                            ),
                            const Color(
                              0xFF1D5145,
                            ).withOpacity(0.3 * _glowAnimation.value),
                          ],
                        ),
                        boxShadow: [
                          // Primary neon glow
                          BoxShadow(
                            color: // ignore: deprecated_member_use
                                Theme.of(context).colorScheme.primary
                                .withOpacity(0.3 * _glowAnimation.value),
                            blurRadius: 25,
                            offset: const Offset(0, 8),
                            spreadRadius: 2,
                          ),
                          // Secondary purple glow
                          BoxShadow(
                            color: // ignore: deprecated_member_use
                                Theme.of(context).colorScheme.secondary
                                .withOpacity(0.2 * _glowAnimation.value),
                            blurRadius: 35,
                            offset: const Offset(-5, 10),
                            spreadRadius: 1,
                          ),
                          // Pink accent glow
                          BoxShadow(
                            color: Theme.of(context).colorScheme.tertiary
                                .withOpacity(0.25 * _glowAnimation.value),
                            blurRadius: 40,
                            offset: const Offset(5, 15),
                            spreadRadius: 0,
                          ),
                          // Deep shadow for depth
                          BoxShadow(
                            color: // ignore: deprecated_member_use
                                Colors.black.withOpacity(0.2),
                            blurRadius: 20,
                            offset: const Offset(0, 10),
                            spreadRadius: 0,
                          ),
                        ],
                      ),
                      child: Container(
                        margin: const EdgeInsets.all(
                          3,
                        ), // Space for gradient border
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(27),
                          // Glassmorphism background
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              Theme.of(context).colorScheme.surface,
                              Theme.of(
                                context,
                              ).colorScheme.surfaceContainerHighest,
                              Theme.of(
                                context,
                              ).colorScheme.surfaceContainerHighest,
                              Theme.of(context).colorScheme.surface,
                            ],
                          ),
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(27),
                          child: Stack(
                            children: [
                              // Background Image with enhanced styling
                              _buildImageSection(),

                              // Enhanced Gradient Overlay with trendy colors
                              _buildGradientOverlay(),

                              // Modern Neon Image Indicators
                              if (widget.user.profilePictures.length > 1)
                                _buildNeonImageIndicators(),

                              if (widget.user.aiMatchScore != null)
                                Positioned(
                                  top: 32,
                                  right: 16,
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                      vertical: 8,
                                    ),
                                    decoration: BoxDecoration(
                                      color: theme.colorScheme.primary
                                          .withValues(alpha: 0.92),
                                      borderRadius: BorderRadius.circular(20),
                                      border: Border.all(
                                        color: Colors.white.withValues(
                                          alpha: 0.7,
                                        ),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.auto_awesome,
                                          size: 15,
                                          color: theme.colorScheme.onPrimary,
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          '${widget.user.aiMatchScore}% fit',
                                          style: TextStyle(
                                            color: theme.colorScheme.onPrimary,
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),

                              // Enhanced Profile Info with glassmorphism
                              _buildEnhancedProfileInfo(theme),

                              // Swipe Direction Indicator
                              if (_isSwipeActive) _buildSwipeIndicator(),

                              // Updated Swipe Hint with gesture instructions
                              _buildSwipeInstructions(theme),

                              // Floating elements for extra style
                              _buildFloatingElements(),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildImageSection() {
    return Positioned.fill(
      child:
          widget.user.profilePictures.isNotEmpty
              ? PageView.builder(
                itemCount: widget.user.profilePictures.length,
                onPageChanged: (index) {
                  setState(() {
                    _currentImageIndex = index;
                  });
                  _indicatorController.forward().then(
                    (_) => _indicatorController.reverse(),
                  );
                  HapticFeedback.lightImpact();
                },
                itemBuilder: (context, index) {
                  return Container(
                    decoration: BoxDecoration(
                      image: DecorationImage(
                        image: NetworkImage(widget.user.profilePictures[index]),
                        fit: BoxFit.cover,
                      ),
                    ),
                    child: Stack(
                      children: [
                        // Apply blur effect for ninja mode
                        if (_isNinjaMode && !_canRevealProfile)
                          Positioned.fill(
                            child: BlurUtils.createNinjaBlur(
                              child: Container(),
                            ),
                          ),

                        // Trendy overlay effects
                        Container(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Colors.transparent,
                                // ignore: deprecated_member_use
                                Theme.of(
                                  context,
                                ).colorScheme.primary.withOpacity(0.05),
                                // ignore: deprecated_member_use
                                Theme.of(
                                  context,
                                ).colorScheme.secondary.withOpacity(0.1),
                                Colors.transparent,
                              ],
                              stops: const [0.0, 0.3, 0.7, 1.0],
                            ),
                          ),
                        ),

                        // Ninja mode indicator
                        if (_isNinjaMode && !_canRevealProfile)
                          Positioned(
                            top: 16,
                            left: 16,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    Theme.of(
                                      context,
                                    ).colorScheme.primary.withOpacity(0.9),
                                    Theme.of(
                                      context,
                                    ).colorScheme.secondary.withOpacity(0.8),
                                  ],
                                ),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: // ignore: deprecated_member_use
                                      Colors.white.withOpacity(0.3),
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(
                                      0xFF1D5145,
                                    ).withOpacity(0.5),
                                    blurRadius: 8,
                                    spreadRadius: 1,
                                  ),
                                ],
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Text(
                                    '🥷',
                                    style: TextStyle(fontSize: 10),
                                  ),
                                  const SizedBox(width: 3),
                                  const Text(
                                    'Ninja',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  );
                },
              )
              : Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      Colors.grey[800]!,
                      Colors.grey[700]!,
                      Colors.grey[600]!,
                    ],
                  ),
                ),
                child: Center(
                  child: Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [
                          // ignore: deprecated_member_use
                          Theme.of(
                            context,
                          ).colorScheme.primary.withOpacity(0.3),
                          // ignore: deprecated_member_use
                          Theme.of(
                            context,
                          ).colorScheme.secondary.withOpacity(0.2),
                        ],
                      ),
                    ),
                    child: const Icon(
                      Icons.person,
                      size: 80,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
    );
  }

  Widget _buildGradientOverlay() {
    return Positioned.fill(
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.transparent,
              Colors.transparent,
              // Trendy gradient colors
              // ignore: deprecated_member_use
              Theme.of(context).colorScheme.primary.withOpacity(0.1),
              // ignore: deprecated_member_use
              Theme.of(context).colorScheme.secondary.withOpacity(0.15),
              // ignore: deprecated_member_use
              Colors.black.withOpacity(0.4),
              // ignore: deprecated_member_use
              Colors.black.withOpacity(0.8),
            ],
            stops: const [0.0, 0.3, 0.5, 0.6, 0.8, 1.0],
          ),
        ),
      ),
    );
  }

  // Modern Neon Image Indicators with glow effects
  Widget _buildNeonImageIndicators() {
    return Positioned(
      top: 16,
      left: 16,
      right: 16,
      child: Row(
        children: List.generate(
          widget.user.profilePictures.length,
          (index) => Expanded(
            child: AnimatedBuilder(
              animation: _indicatorAnimation,
              builder: (context, child) {
                final isActive = index == _currentImageIndex;
                return Container(
                  height: isActive ? 4 : 3,
                  margin: EdgeInsets.only(
                    right:
                        index < widget.user.profilePictures.length - 1 ? 4 : 0,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(2),
                    gradient:
                        isActive
                            ? LinearGradient(
                              colors: [
                                // ignore: deprecated_member_use
                                Theme.of(
                                  context,
                                ).colorScheme.primary.withOpacity(0.9),
                                // ignore: deprecated_member_use
                                Theme.of(
                                  context,
                                ).colorScheme.secondary.withOpacity(0.7),
                                Theme.of(
                                  context,
                                ).colorScheme.tertiary.withOpacity(0.8),
                              ],
                            )
                            : null,
                    color:
                        isActive
                            ? null
                            : // ignore: deprecated_member_use
                            Colors.white.withOpacity(0.4),
                    boxShadow:
                        isActive
                            ? [
                              BoxShadow(
                                color: // ignore: deprecated_member_use
                                    Theme.of(
                                  context,
                                ).colorScheme.primary.withOpacity(
                                  0.6 * _indicatorAnimation.value,
                                ),
                                blurRadius: 8,
                                spreadRadius: 1,
                              ),
                              BoxShadow(
                                color: // ignore: deprecated_member_use
                                    Theme.of(
                                  context,
                                ).colorScheme.secondary.withOpacity(
                                  0.4 * _indicatorAnimation.value,
                                ),
                                blurRadius: 12,
                                spreadRadius: 0,
                              ),
                            ]
                            : [],
                  ),
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  // Enhanced Profile Info with glassmorphism
  Widget _buildEnhancedProfileInfo(ThemeData theme) {
    return Positioned(
      bottom: 24,
      left: 20,
      right: 20,
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(25),
          // Glassmorphism effect
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              // ignore: deprecated_member_use
              Colors.white.withOpacity(0.15),
              // ignore: deprecated_member_use
              Colors.white.withOpacity(0.05),
            ],
          ),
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
                  Theme.of(context).colorScheme.primary.withOpacity(0.1),
              blurRadius: 15,
              offset: const Offset(-5, -5),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Name and Age with neon glow
            Row(
              children: [
                Expanded(
                  child: Text(
                    '$_displayName, $_displayAge',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.5,
                      shadows: [
                        Shadow(
                          blurRadius: 10,
                          color: // ignore: deprecated_member_use
                              Theme.of(
                            context,
                          ).colorScheme.primary.withOpacity(0.5),
                        ),
                        const Shadow(blurRadius: 20, color: Colors.black54),
                      ],
                    ),
                  ),
                ),
                if (widget.user.isOnline)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [Color(0xFF245E4E), Color(0xFF8FBBA0)!],
                      ),
                      borderRadius: BorderRadius.circular(15),
                      boxShadow: [
                        BoxShadow(
                          color: // ignore: deprecated_member_use
                              Color(0xFF245E4E).withOpacity(0.5),
                          blurRadius: 8,
                          spreadRadius: 2,
                        ),
                      ],
                    ),
                    child: const Text(
                      'Online',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
              ],
            ),

            const SizedBox(height: 12),

            // Job and Education with gradient text
            if (_displayJob != null || _displayEducation != null)
              ShaderMask(
                shaderCallback:
                    (bounds) => LinearGradient(
                      colors: [
                        // ignore: deprecated_member_use
                        Theme.of(context).colorScheme.primary.withOpacity(0.8),
                        // ignore: deprecated_member_use
                        Theme.of(
                          context,
                        ).colorScheme.secondary.withOpacity(0.6),
                      ],
                    ).createShader(bounds),
                child: Text(
                  [
                    _displayJob,
                    _displayEducation,
                  ].where((item) => item != null).join(' • '),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),

            const SizedBox(height: 12),

            // Bio with soft glow
            if (_displayBio?.isNotEmpty == true)
              Text(
                _displayBio!,
                style: TextStyle(
                  color: // ignore: deprecated_member_use
                      Colors.white.withOpacity(0.9),
                  fontSize: 15,
                  fontWeight: FontWeight.w400,
                  height: 1.4,
                  shadows: [
                    Shadow(
                      blurRadius: 5,
                      color: // ignore: deprecated_member_use
                          Colors.black.withOpacity(0.3),
                    ),
                  ],
                ),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),

            if (widget.user.matchReasons.isNotEmpty) ...[
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.auto_awesome,
                    size: 15,
                    color: theme.colorScheme.secondary,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      widget.user.matchReasons.first,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.94),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ],

            const SizedBox(height: 16),

            // Interests with neon styling
            if (_displayInterests.isNotEmpty)
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children:
                    _displayInterests.take(3).map((interest) {
                      return Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              // ignore: deprecated_member_use
                              Theme.of(
                                context,
                              ).colorScheme.primary.withOpacity(0.3),
                              // ignore: deprecated_member_use
                              Theme.of(
                                context,
                              ).colorScheme.secondary.withOpacity(0.2),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: // ignore: deprecated_member_use
                                Theme.of(
                              context,
                            ).colorScheme.primary.withOpacity(0.4),
                            width: 1.5,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: // ignore: deprecated_member_use
                                  Theme.of(
                                context,
                              ).colorScheme.primary.withOpacity(0.2),
                              blurRadius: 8,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: Text(
                          interest,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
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

  // Swipe indicator to show direction and action
  Widget _buildSwipeIndicator() {
    Color indicatorColor;
    IconData indicatorIcon;
    String indicatorText;

    switch (_swipeDirection) {
      case 'like':
        indicatorColor = AppColorTokens.like;
        indicatorIcon = Icons.favorite;
        indicatorText = 'LIKE';
        break;
      case 'pass':
        indicatorColor = AppColorTokens.pass;
        indicatorIcon = Icons.close;
        indicatorText = 'PASS';
        break;
      case 'super_like':
        indicatorColor = AppColorTokens.superLike;
        indicatorIcon = Icons.star;
        indicatorText = 'SUPER LIKE';
        break;
      default:
        return const SizedBox.shrink();
    }

    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              indicatorColor.withOpacity(0.9),
              indicatorColor.withOpacity(0.7),
            ],
          ),
          borderRadius: BorderRadius.circular(30),
          border: Border.all(
            color: // ignore: deprecated_member_use
                Colors.white.withOpacity(0.3),
            width: 2,
          ),
          boxShadow: [
            BoxShadow(
              color: indicatorColor.withOpacity(0.6),
              blurRadius: 20,
              spreadRadius: 3,
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(indicatorIcon, color: Colors.white, size: 24),
            const SizedBox(width: 12),
            Text(
              indicatorText,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 18,
                fontWeight: FontWeight.bold,
                letterSpacing: 1.2,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Updated swipe instructions
  Widget _buildSwipeInstructions(ThemeData theme) {
    return Positioned(
      top: 24,
      right: 24,
      child: AnimatedBuilder(
        animation: _glowAnimation,
        builder: (context, child) {
          return Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [
                  // ignore: deprecated_member_use
                  Colors.black.withOpacity(0.8),
                  // ignore: deprecated_member_use
                  Theme.of(context).colorScheme.secondary.withOpacity(0.4),
                ],
              ),
              borderRadius: BorderRadius.circular(25),
              border: Border.all(
                color: // ignore: deprecated_member_use
                    Theme.of(
                  context,
                ).colorScheme.primary.withOpacity(0.4 * _glowAnimation.value),
                width: 1.5,
              ),
              boxShadow: [
                BoxShadow(
                  color: // ignore: deprecated_member_use
                      Theme.of(
                    context,
                  ).colorScheme.primary.withOpacity(0.3 * _glowAnimation.value),
                  blurRadius: 15,
                  spreadRadius: 1,
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.swipe,
                      color: Theme.of(context).colorScheme.primary,
                      size: 16,
                    ),
                    const SizedBox(width: 6),
                    ShaderMask(
                      shaderCallback:
                          (bounds) => LinearGradient(
                            colors: [
                              // ignore: deprecated_member_use
                              Theme.of(
                                context,
                              ).colorScheme.primary.withOpacity(0.9),
                              // ignore: deprecated_member_use
                              Theme.of(
                                context,
                              ).colorScheme.secondary.withOpacity(0.7),
                            ],
                          ).createShader(bounds),
                      child: const Text(
                        'Swipe to interact',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '← Pass • Like → • ↓ Super',
                  style: TextStyle(
                    color: // ignore: deprecated_member_use
                        Colors.white.withOpacity(0.7),
                    fontSize: 10,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  // Floating elements for extra trendy effects
  Widget _buildFloatingElements() {
    return Positioned.fill(
      child: IgnorePointer(
        child: AnimatedBuilder(
          animation: _glowAnimation,
          builder: (context, child) {
            return Stack(
              children: [
                // Top-left floating glow
                Positioned(
                  top: 60,
                  left: 30,
                  child: Container(
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          // ignore: deprecated_member_use
                          Theme.of(context).colorScheme.primary.withOpacity(
                            0.6 * _glowAnimation.value,
                          ),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),

                // Bottom-right floating glow
                Positioned(
                  bottom: 200,
                  right: 40,
                  child: Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          // ignore: deprecated_member_use
                          Theme.of(context).colorScheme.secondary.withOpacity(
                            0.5 * _glowAnimation.value,
                          ),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),

                // Center floating element
                Positioned(
                  top: 180,
                  left: 50,
                  child: Container(
                    width: 4,
                    height: 4,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          Theme.of(context).colorScheme.tertiary.withOpacity(
                            0.4 * _glowAnimation.value,
                          ),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
