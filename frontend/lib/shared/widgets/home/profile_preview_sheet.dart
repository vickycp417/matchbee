import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/user_model.dart';
import '../../../core/theme/theme_manager.dart';
import '../modern/modern_card.dart';
import '../modern/modern_button.dart';

class ProfilePreviewSheet extends StatefulWidget {
  final UserModel user;
  final VoidCallback onLike;
  final VoidCallback onPass;
  final VoidCallback onViewFull;
  final bool showActionButtons;

  const ProfilePreviewSheet({
    super.key,
    required this.user,
    required this.onLike,
    required this.onPass,
    required this.onViewFull,
    this.showActionButtons = true,
  });

  @override
  State<ProfilePreviewSheet> createState() => _ProfilePreviewSheetState();
}

class _ProfilePreviewSheetState extends State<ProfilePreviewSheet>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<double> _slideAnimation;
  final int _currentPhotoIndex = 0;
  
  // Add getter for user
  UserModel get user => widget.user;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 300),
      vsync: this,
    );
    _slideAnimation = Tween<double>(begin: 1.0, end: 0.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeInOut),
    );
    _animationController.forward();
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);
    final screenHeight = MediaQuery.of(context).size.height;

    return AnimatedBuilder(
      animation: _slideAnimation,
      builder: (context, child) {
        return Transform.translate(
          offset: Offset(0, screenHeight * _slideAnimation.value),
          child: Container(
            height: screenHeight * 0.9,
            decoration: BoxDecoration(
              color: themeManager.currentThemeData.scaffoldBackgroundColor,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(24),
              ),
              boxShadow: [
                BoxShadow(
                  color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.2),
                  blurRadius: 20,
                  offset: const Offset(0, -5),
                ),
              ],
            ),
            child: Column(
              children: [
                _buildModernHandle(themeManager),
                Expanded(
                  child: SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    child: Column(
                      children: [
                        _buildModernPhotoSection(themeManager),
                        _buildModernInfoSection(themeManager),
                        if (widget.user.profilePictures.length > 1)
                          _buildPhotoGallery(themeManager),
                        _buildModernLookingForSection(themeManager),
                        _buildModernInterestsSection(themeManager),
                        _buildModernLocationSection(themeManager),
                        SizedBox(height: widget.showActionButtons ? 120 : 20),
                      ],
                    ),
                  ),
                ),
                _buildModernActionButtons(themeManager),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildModernHandle(ThemeManager themeManager) {
    return Container(
      width: 50,
      height: 5,
      margin: const EdgeInsets.symmetric(vertical: 16),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.colorScheme.outline.withOpacity(0.3),
        borderRadius: BorderRadius.circular(3),
      ),
    );
  }

  Widget _buildModernPhotoSection(ThemeManager themeManager) {
    final mainPhoto = widget.user.profilePictures.isNotEmpty
        ? widget.user.profilePictures.first
        : null;

    return Container(
      height: 450,
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: themeManager.primaryColor.withOpacity(0.2),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Stack(
        children: [
          GestureDetector(
            onTap: mainPhoto == null ? null : () => _openImageViewer(mainPhoto),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(24),
              child: mainPhoto == null || mainPhoto.isEmpty
                  ? _buildMainPhotoFallback(themeManager)
                  : Image.network(
                      mainPhoto,
                      fit: BoxFit.cover,
                      width: double.infinity,
                      height: double.infinity,
                      errorBuilder: (context, error, stackTrace) =>
                          _buildMainPhotoFallback(themeManager),
                    ),
            ),
          ),
          _buildModernGradientOverlay(),
          _buildModernQuickInfo(themeManager),
          _buildModernImageIndicator(themeManager),
        ],
      ),
    );
  }

  Widget _buildMainPhotoFallback(ThemeManager themeManager) {
    return Container(
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.colorScheme.surface,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Icon(
        Icons.person,
        size: 120,
        color: themeManager.currentThemeData.colorScheme.outline,
      ),
    );
  }

  Widget _buildImageOpenIndicator() {
    return Positioned(
      top: 20,
      right: 20,
      child: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.6),
          borderRadius: BorderRadius.circular(20),
        ),
        child: const Icon(Icons.open_in_full, color: Colors.white, size: 20),
      ),
    );
  }

  void _openImageViewer(String imageUrl) {
    showDialog(
      context: context,
      builder:
          (context) => Dialog(
            backgroundColor: Colors.black,
            insetPadding: EdgeInsets.zero,
            child: Stack(
              children: [
                Container(
                  width: double.infinity,
                  height: double.infinity,
                  color: Colors.black,
                  child: InteractiveViewer(
                    child: Center(
                      child: Image.network(
                        imageUrl,
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) {
                          return Container(
                            color: Colors.grey[800],
                            child: const Icon(
                              Icons.image,
                              size: 100,
                              color: Colors.grey,
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 50,
                  right: 20,
                  child: GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.7),
                        borderRadius: BorderRadius.circular(20),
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
          ),
    );
  }

  Widget _buildPhotoIndicators(int count) {
    return Positioned(
      top: 16,
      left: 16,
      right: 16,
      child: Row(
        children: List.generate(
          count,
          (index) => Expanded(
            child: Container(
              height: 4,
              margin: const EdgeInsets.symmetric(horizontal: 2),
              decoration: BoxDecoration(
                color:
                    _currentPhotoIndex == index
                        ? Colors.white
                        : Colors.white.withValues(alpha: 0.4),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildGradientOverlay() {
    return Positioned(
      bottom: 0,
      left: 0,
      right: 0,
      child: Container(
        height: 100,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Colors.transparent, Colors.black.withValues(alpha: 0.7)],
          ),
        ),
      ),
    );
  }

  Widget _buildQuickInfo() {
    return Positioned(
      bottom: 16,
      left: 16,
      right: 16,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${widget.user.name}, ${widget.user.age}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                if (widget.user.job != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    widget.user.job!,
                    style: const TextStyle(color: Colors.white, fontSize: 16),
                  ),
                ],
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: widget.user.isOnline ? Color(0xFF245E4E) : Colors.grey,
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                  color: (widget.user.isOnline ? Color(0xFF245E4E) : Colors.grey)
                      .withValues(alpha: 0.3),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Text(
              widget.user.isOnline ? 'Online' : _getLastActiveText(),
              style: const TextStyle(
                color: Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _getLastActiveText() {
    if (widget.user.lastActive == null) return 'Offline';

    final now = DateTime.now();
    final difference = now.difference(widget.user.lastActive!);

    if (difference.inMinutes < 60) {
      return '${difference.inMinutes}m ago';
    } else if (difference.inHours < 24) {
      return '${difference.inHours}h ago';
    } else {
      return '${difference.inDays}d ago';
    }
  }

  Widget _buildInfoSection(ThemeManager themeManager) {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (widget.user.bio != null) ...[
            Text(
              'About Me',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              widget.user.bio!,
              style: TextStyle(
                fontSize: 16,
                color: themeManager.textColor.withValues(alpha: 0.8),
                height: 1.4,
              ),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 16),
          ],

          // Profile Score
          Row(
            children: [
              Icon(Icons.star, color: Color(0xFFD8B46D), size: 20),
              const SizedBox(width: 4),
              Text(
                'Profile Score: ${widget.user.profileScore}',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Quick Info Icons Row
          _buildQuickInfoRow(themeManager),
        ],
      ),
    );
  }

  Widget _buildQuickInfoRow(ThemeManager themeManager) {
    return Wrap(
      spacing: 16,
      runSpacing: 12,
      children: [
        if (widget.user.height != null)
          _buildQuickInfoItem(Icons.height, widget.user.height!, themeManager),
        if (widget.user.gender != null)
          _buildQuickInfoItem(Icons.person, widget.user.gender!, themeManager),
        if (widget.user.job != null)
          _buildQuickInfoItem(Icons.work, widget.user.job!, themeManager),
        if (widget.user.education != null)
          _buildQuickInfoItem(
            Icons.school,
            widget.user.education!,
            themeManager,
          ),
        if (widget.user.exercise != null)
          _buildQuickInfoItem(
            Icons.fitness_center,
            widget.user.exercise!,
            themeManager,
          ),
        if (widget.user.drinking != null)
          _buildQuickInfoItem(
            Icons.local_bar,
            widget.user.drinking!,
            themeManager,
          ),
        if (widget.user.smoking != null)
          _buildQuickInfoItem(
            Icons.smoking_rooms,
            widget.user.smoking!,
            themeManager,
          ),
        if (widget.user.kids != null)
          _buildQuickInfoItem(
            Icons.child_care,
            widget.user.kids!,
            themeManager,
          ),
        if (widget.user.religion != null)
          _buildQuickInfoItem(
            Icons.church,
            widget.user.religion!,
            themeManager,
          ),
        if (widget.user.zodiac != null)
          _buildQuickInfoItem(
            Icons.star_outline,
            widget.user.zodiac!,
            themeManager,
          ),
      ],
    );
  }

  Widget _buildQuickInfoItem(
    IconData icon,
    String value,
    ThemeManager themeManager,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: themeManager.primaryColor.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: themeManager.primaryColor.withValues(alpha: 0.3),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, color: themeManager.primaryColor, size: 16),
          const SizedBox(width: 6),
          Text(
            value,
            style: TextStyle(
              color: themeManager.primaryColor,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInterestsSection(ThemeManager themeManager) {
    if (widget.user.interests.isEmpty) return const SizedBox.shrink();

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            Color(0xFF1D5145).withValues(alpha: 0.05),
            Color(0xFF1D5145).withValues(alpha: 0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Color(0xFF1D5145).withValues(alpha: 0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.interests, color: Color(0xFF1D5145), size: 24),
              const SizedBox(width: 8),
              const Text(
                'Interests',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1D5145),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children:
                widget.user.interests.take(8).map((interest) {
                  return Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          Color(0xFF1D5145).withValues(alpha: 0.8),
                          Color(0xFF1D5145),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [
                        BoxShadow(
                          color: Color(0xFF1D5145).withValues(alpha: 0.3),
                          blurRadius: 6,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Text(
                      interest,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  );
                }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionWithPhoto(int photoIndex, ThemeManager themeManager) {
    if (widget.user.profilePictures.length <= photoIndex) {
      return const SizedBox.shrink();
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
      height: 320,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.15),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Stack(
        children: [
          GestureDetector(
            onTap:
                () => _openImageViewer(widget.user.profilePictures[photoIndex]),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: Image.network(
                widget.user.profilePictures[photoIndex],
                fit: BoxFit.cover,
                width: double.infinity,
                height: double.infinity,
                errorBuilder: (context, error, stackTrace) {
                  return Container(
                    color: Colors.grey[300],
                    child: const Icon(
                      Icons.image,
                      size: 80,
                      color: Colors.grey,
                    ),
                  );
                },
              ),
            ),
          ),
          Positioned(
            top: 12,
            right: 12,
            child: Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: Colors.black.withValues(alpha: 0.6),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.open_in_full,
                color: Colors.white,
                size: 16,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLookingForSection(ThemeManager themeManager) {
    if (widget.user.lookingFor.isEmpty) return const SizedBox.shrink();

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            themeManager.primaryColor.withValues(alpha: 0.05),
            themeManager.primaryColor.withValues(alpha: 0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: themeManager.primaryColor.withValues(alpha: 0.2),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.favorite, color: themeManager.primaryColor, size: 24),
              const SizedBox(width: 8),
              Text(
                'Looking For',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children:
                widget.user.lookingFor.map((item) {
                  return Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          themeManager.primaryColor.withValues(alpha: 0.8),
                          themeManager.primaryColor,
                        ],
                      ),
                      borderRadius: BorderRadius.circular(25),
                      boxShadow: [
                        BoxShadow(
                          color: themeManager.primaryColor.withValues(
                            alpha: 0.3,
                          ),
                          blurRadius: 8,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Text(
                      item,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 15,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  );
                }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildLocationSection(ThemeManager themeManager) {
    if (widget.user.hometown == null) return const SizedBox.shrink();

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            Color(0xFF1D5145).withValues(alpha: 0.05),
            Color(0xFF1D5145).withValues(alpha: 0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Color(0xFF1D5145).withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Color(0xFF1D5145).withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.location_on, color: Color(0xFF1D5145), size: 28),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Location',
                  style: TextStyle(
                    fontSize: 14,
                    color: Color(0xFF1D5145),
                    fontWeight: FontWeight.w500,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  widget.user.hometown!,
                  style: TextStyle(
                    fontSize: 18,
                    color: themeManager.textColor,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionButtons(ThemeManager themeManager) {
    if (!widget.showActionButtons) {
      return const SizedBox.shrink();
    }
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: themeManager.backgroundColor,
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.1),
            blurRadius: 15,
            offset: const Offset(0, -5),
          ),
        ],
      ),
      child: Row(
        children: [
          // Pass Button
          Expanded(
            child: Container(
              height: 56,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [Colors.red.withValues(alpha: 0.8), Colors.red],
                ),
                borderRadius: BorderRadius.circular(28),
                boxShadow: [
                  BoxShadow(
                    color: Colors.red.withValues(alpha: 0.3),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: ElevatedButton.icon(
                onPressed: widget.onPass,
                icon: const Icon(Icons.close, size: 24),
                label: const Text(
                  'Pass',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  foregroundColor: Colors.white,
                  shadowColor: Colors.transparent,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(28),
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 16),

          // Like Button
          Expanded(
            child: Container(
              height: 56,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    themeManager.primaryColor.withValues(alpha: 0.8),
                    themeManager.primaryColor,
                  ],
                ),
                borderRadius: BorderRadius.circular(28),
                boxShadow: [
                  BoxShadow(
                    color: themeManager.primaryColor.withValues(alpha: 0.4),
                    blurRadius: 15,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: ElevatedButton.icon(
                onPressed: widget.onLike,
                icon: const Icon(Icons.favorite, size: 24),
                label: const Text(
                  'Like',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  foregroundColor: Colors.white,
                  shadowColor: Colors.transparent,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(28),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernGradientOverlay() {
    return Positioned(
      bottom: 0,
      left: 0,
      right: 0,
      child: Container(
        height: 150,
        decoration: BoxDecoration(
          borderRadius: const BorderRadius.only(
            bottomLeft: Radius.circular(24),
            bottomRight: Radius.circular(24),
          ),
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.transparent,
              // ignore: deprecated_member_use
Colors.black.withOpacity(0.3),
              // ignore: deprecated_member_use
Colors.black.withOpacity(0.8),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModernQuickInfo(ThemeManager themeManager) {
    return Positioned(
      bottom: 20,
      left: 20,
      right: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${widget.user.name}, ${widget.user.age}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 28,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.5,
                      ),
                    ),
                    if (widget.user.job != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        widget.user.job!,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              _buildModernOnlineStatus(),
            ],
          ),
          const SizedBox(height: 12),
          if (widget.user.profileScore > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: Color(0xFFD8B46D).withOpacity(0.9),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.star, color: Colors.white, size: 16),
                  const SizedBox(width: 4),
                  Text(
                    'Score: ${widget.user.profileScore}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildModernOnlineStatus() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: widget.user.isOnline 
            ? // ignore: deprecated_member_use
Color(0xFF245E4E).withOpacity(0.9)
            : // ignore: deprecated_member_use
Colors.grey.withOpacity(0.9),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: (widget.user.isOnline ? Color(0xFF245E4E) : Colors.grey)
                .withOpacity(0.4),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Text(
            widget.user.isOnline ? 'Online' : _getLastActiveText(),
            style: const TextStyle(
              color: Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernImageIndicator(ThemeManager themeManager) {
    return Positioned(
      top: 20,
      right: 20,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: // ignore: deprecated_member_use
Colors.white.withOpacity(0.2),
            width: 1,
          ),
        ),
        child: const Icon(
          Icons.open_in_full,
          color: Colors.white,
          size: 20,
        ),
      ),
    );
  }

  Widget _buildModernInfoSection(ThemeManager themeManager) {
    return ModernCard(
      margin: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (widget.user.bio != null) ...[
            Row(
              children: [
                Icon(
                  Icons.info_outline,
                  color: themeManager.primaryColor,
                  size: 24,
                ),
                const SizedBox(width: 8),
                Text(
                  'About Me',
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: themeManager.primaryColor,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              widget.user.bio!,
              style: TextStyle(
                fontSize: 16,
                color: themeManager.currentThemeData.colorScheme.onSurface,
                height: 1.5,
              ),
            ),
            const SizedBox(height: 20),
          ],
          _buildModernQuickInfoGrid(themeManager),
        ],
      ),
    );
  }

  Widget _buildModernQuickInfoGrid(ThemeManager themeManager) {
    final infoItems = <Map<String, dynamic>>[];
    
    if (widget.user.height != null) {
      infoItems.add({'icon': Icons.height, 'label': 'Height', 'value': widget.user.height!});
    }
    if (widget.user.gender != null) {
      infoItems.add({'icon': Icons.person, 'label': 'Gender', 'value': widget.user.gender!});
    }
    if (widget.user.education != null) {
      infoItems.add({'icon': Icons.school, 'label': 'Education', 'value': widget.user.education!});
    }
    if (widget.user.exercise != null) {
      infoItems.add({'icon': Icons.fitness_center, 'label': 'Exercise', 'value': widget.user.exercise!});
    }
    if (widget.user.drinking != null) {
      infoItems.add({'icon': Icons.local_bar, 'label': 'Drinking', 'value': widget.user.drinking!});
    }
    if (widget.user.smoking != null) {
      infoItems.add({'icon': Icons.smoking_rooms, 'label': 'Smoking', 'value': widget.user.smoking!});
    }

    if (infoItems.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Quick Info',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w600,
            color: themeManager.currentThemeData.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            childAspectRatio: 2.8,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
          ),
          itemCount: infoItems.length,
          itemBuilder: (context, index) {
            final item = infoItems[index];
            return Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: themeManager.primaryColor.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: themeManager.primaryColor.withOpacity(0.2),
                  width: 1,
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    item['icon'],
                    color: themeManager.primaryColor,
                    size: 16,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          item['label'],
                          style: TextStyle(
                            fontSize: 9,
                            color: themeManager.primaryColor,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        Text(
                          item['value'],
                          style: TextStyle(
                            fontSize: 11,
                            color: themeManager.currentThemeData.colorScheme.onSurface,
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _buildPhotoGallery(ThemeManager themeManager) {
    if (widget.user.profilePictures.length <= 1) return const SizedBox.shrink();

    return ModernCard(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  Icons.photo_library,
                  color: themeManager.primaryColor,
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Photo Gallery',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: themeManager.primaryColor,
                      ),
                    ),
                    Text(
                      'Tap to view full size',
                      style: TextStyle(
                        fontSize: 12,
                        color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          // Photo counter
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: themeManager.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: themeManager.primaryColor.withOpacity(0.3),
                width: 1,
              ),
            ),
            child: Text(
              '${widget.user.profilePictures.length - 1} more photos',
              style: TextStyle(
                fontSize: 12,
                color: themeManager.primaryColor,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: 160,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 4),
              itemCount: widget.user.profilePictures.length - 1,
              itemBuilder: (context, index) {
                final photoIndex = index + 1; // Skip first photo
                return Container(
                  width: 120,
                  margin: const EdgeInsets.only(right: 16),
                  child: GestureDetector(
                    onTap: () => _openImageViewer(widget.user.profilePictures[photoIndex]),
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
                            blurRadius: 8,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: Stack(
                          children: [
                            Image.network(
                              widget.user.profilePictures[photoIndex],
                              fit: BoxFit.cover,
                              width: double.infinity,
                              height: double.infinity,
                              errorBuilder: (context, error, stackTrace) {
                                return Container(
                                  color: Colors.grey[300],
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(
                                        Icons.image_not_supported,
                                        color: Colors.grey[600],
                                        size: 32,
                                      ),
                                      const SizedBox(height: 8),
                                      Text(
                                        'Image not\navailable',
                                        textAlign: TextAlign.center,
                                        style: TextStyle(
                                          color: Colors.grey[600],
                                          fontSize: 10,
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                            // Gradient overlay for better tap indication
                            Positioned.fill(
                              child: Container(
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(16),
                                  gradient: LinearGradient(
                                    begin: Alignment.topCenter,
                                    end: Alignment.bottomCenter,
                                    colors: [
                                      Colors.transparent,
                                      // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            // Tap indicator
                            Positioned(
                              top: 8,
                              right: 8,
                              child: Container(
                                padding: const EdgeInsets.all(6),
                                decoration: BoxDecoration(
                                  color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.6),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: const Icon(
                                  Icons.zoom_in,
                                  color: Colors.white,
                                  size: 16,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernLookingForSection(ThemeManager themeManager) {
    if (widget.user.lookingFor.isEmpty) return const SizedBox.shrink();

    return ModernCard(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      showGradient: true,
      gradientColors: [
        themeManager.primaryColor.withOpacity(0.1),
        themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.05),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.favorite,
                color: themeManager.primaryColor,
                size: 24,
              ),
              const SizedBox(width: 8),
              Text(
                'Looking For',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  color: themeManager.primaryColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: widget.user.lookingFor.map((item) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      themeManager.primaryColor,
                      themeManager.currentThemeData.colorScheme.secondary,
                    ],
                  ),
                  borderRadius: BorderRadius.circular(25),
                  boxShadow: [
                    BoxShadow(
                      color: themeManager.primaryColor.withOpacity(0.3),
                      blurRadius: 8,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Text(
                  item,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildModernInterestsSection(ThemeManager themeManager) {
    if (widget.user.interests.isEmpty) return const SizedBox.shrink();

    return ModernCard(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      showGradient: true,
      gradientColors: [
        // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.1),
        Color(0xFF1D5145).withOpacity(0.05),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.interests,
                color: Color(0xFF1D5145),
                size: 24,
              ),
              const SizedBox(width: 8),
              const Text(
                'Interests',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF1D5145),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: widget.user.interests.take(8).map((interest) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF1D5145), Color(0xFF1D5145)],
                  ),
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: [
                    BoxShadow(
                      color: // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.3),
                      blurRadius: 6,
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
    );
  }

  Widget _buildModernLocationSection(ThemeManager themeManager) {
    if (widget.user.hometown == null) return const SizedBox.shrink();

    return ModernCard(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      showGradient: true,
      gradientColors: [
        Color(0xFF1D5145).withOpacity(0.1),
        // ignore: deprecated_member_use
Color(0xFF1D5145).withOpacity(0.05),
      ],
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Color(0xFF1D5145).withOpacity(0.2),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.location_on,
              color: Color(0xFF1D5145),
              size: 32,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Location',
                  style: TextStyle(
                    fontSize: 14,
                    color: Color(0xFF1D5145),
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  widget.user.hometown!,
                  style: TextStyle(
                    fontSize: 18,
                    color: themeManager.currentThemeData.colorScheme.onSurface,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernActionButtons(ThemeManager themeManager) {
    if (!widget.showActionButtons) return const SizedBox.shrink();
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.scaffoldBackgroundColor,
        boxShadow: [
          BoxShadow(
            color: // ignore: deprecated_member_use
Colors.black.withOpacity(0.1),
            blurRadius: 20,
            offset: const Offset(0, -10),
          ),
        ],
      ),
      child: SafeArea(
        child: Row(
          children: [
            Expanded(
              child: ModernButton(
                text: 'Pass',
                onPressed: widget.onPass,
                style: ModernButtonStyle.outline,
                size: ModernButtonSize.large,
                icon: Icons.close,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: ModernButton(
                text: 'Like',
                onPressed: widget.onLike,
                style: ModernButtonStyle.gradient,
                size: ModernButtonSize.large,
                icon: Icons.favorite,
              ),
            ),
          ],
        ),
      ),
    );
  }}
