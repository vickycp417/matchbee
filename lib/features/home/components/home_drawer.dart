import 'package:flutter/material.dart';
import 'package:matchgpt/features/matching/likes/who_likes_you_screen.dart';
import 'package:provider/provider.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/services/location_service.dart';
import '../../../core/services/token_manager.dart';
import '../../../core/services/mode_service.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/theme/screens/theme_screen.dart';
import '../../profile/profile_screen.dart';
import '../../debug/location_debug_screen.dart';
import '../../matching/matches_screen.dart';
import '../../chat/chat_list_screen.dart';
import '../../filter/filter_screen.dart';
import '../../modes/mode_selection_screen.dart';

class HomeDrawer extends StatefulWidget {
  final VoidCallback onLogout;
  final VoidCallback onLoadMatches;

  const HomeDrawer({
    super.key,
    required this.onLogout,
    required this.onLoadMatches,
  });

  @override
  State<HomeDrawer> createState() => _HomeDrawerState();
}

class _HomeDrawerState extends State<HomeDrawer> {
  final ModeService _modeService = ModeService();
  String? _currentActiveMode;

  @override
  void initState() {
    super.initState();
    _loadCurrentMode();
  }

  Future<void> _loadCurrentMode() async {
    final modesData = await _modeService.getUserModes();
    if (mounted) {
      setState(() {
        _currentActiveMode = modesData?['currentActiveMode'] ?? 'swipeSizzle';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Drawer(
      backgroundColor: const Color(0xFF111418),
      child: Column(
        children: [
          _buildDrawerHeader(themeManager),
          Expanded(
            child: Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Color(0xFF111418),
                    Color(0xFF1a1a2e),
                  ],
                ),
              ),
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                children: [
                  // Current Mode Display
                  _buildCurrentModeSection(themeManager),
                  
                  const SizedBox(height: 24),
                  
                  _buildDrawerSection('Navigation', [
                    _buildModernDrawerItem(Icons.person_outline, 'Profile', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const ProfileScreen()),
                      );
                    }, themeManager),
                    _buildModernDrawerItem(Icons.visibility_outlined, 'Who Likes You', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const WhoLikesYouScreen()),
                      );
                    }, themeManager, badge: '3'),
                    _buildModernDrawerItem(Icons.favorite_outline, 'My Matches', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const MatchesScreen()),
                      );
                    }, themeManager),
                    _buildModernDrawerItem(Icons.chat_outlined, 'Messages', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const ChatListScreen()),
                      );
                    }, themeManager),
                  ], themeManager),
                  
                  const SizedBox(height: 24),
                  
                  _buildDrawerSection('Tools', [
                    _buildModernDrawerItem(Icons.my_location_outlined, 'Update Location', () async {
                      Navigator.pop(context);
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Updating location...'),
                          backgroundColor: Color(0xFF00ffff),
                        ),
                      );
                      final success = await LocationService().forceUpdateLocation();
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            success
                                ? 'Location updated successfully!'
                                : 'Failed to update location. Please check permissions.',
                          ),
                          backgroundColor: success ? const Color(0xFF00ff88) : const Color(0xFFff6b6b),
                        ),
                      );
                    }, themeManager),
                    _buildModernDrawerItem(Icons.tune, 'Filters', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const FilterScreen()),
                      ).then((result) {
                        if (result == true) {
                          widget.onLoadMatches();
                        }
                      });
                    }, themeManager),
                    _buildModernDrawerItem(Icons.settings_outlined, 'Settings', () {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Settings coming soon!'),
                          backgroundColor: Color(0xFF00ffff),
                        ),
                      );
                    }, themeManager),
                    _buildModernDrawerItem(Icons.palette_outlined, 'Theme', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const ThemeScreen()),
                      );
                    }, themeManager),
                  ], themeManager),
                  
                  const SizedBox(height: 24),
                  
                  _buildDrawerSection('Premium', [
                    _buildModernDrawerItem(Icons.flash_on, 'Boost Profile', () {
                      Navigator.pop(context);
                      _showBoostDialog(context);
                    }, themeManager, isSpecial: true, specialColor: const Color(0xFFffaa00)),
                    _buildModernDrawerItem(Icons.star, 'Go Premium', () {
                      Navigator.pop(context);
                      _showPremiumDialog(context);
                    }, themeManager, isSpecial: true, specialColor: const Color(0xFFffdd00)),
                  ], themeManager),
                  
                  const SizedBox(height: 24),
                  
                  _buildDrawerSection('Support', [
                    _buildModernDrawerItem(Icons.help_outline, 'Help & Support', () {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Help & Support coming soon!'),
                          backgroundColor: Color(0xFF00ffff),
                        ),
                      );
                    }, themeManager),
                    _buildModernDrawerItem(Icons.bug_report_outlined, 'Location Debug', () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const LocationDebugScreen()),
                      );
                    }, themeManager),
                  ], themeManager),
                  
                  const SizedBox(height: 32),
                  
                  _buildModernDrawerItem(Icons.logout, 'Logout', () {
                    Navigator.pop(context);
                    widget.onLogout();
                  }, themeManager, isDangerous: true),
                
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentModeSection(ThemeManager themeManager) {
    final isBackdoorMode = _currentActiveMode == 'backdoor';
    
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isBackdoorMode 
            ? const Color(0xFFff6b6b).withOpacity(0.5)
            : const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: isBackdoorMode 
              ? const Color(0xFFff6b6b).withOpacity(0.1)
              : const Color(0xFF00ffff).withOpacity(0.1),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isBackdoorMode 
                    ? const Color(0xFFff6b6b).withOpacity(0.2)
                    : const Color(0xFF00ffff).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isBackdoorMode 
                      ? const Color(0xFFff6b6b)
                      : const Color(0xFF00ffff),
                    width: 1,
                  ),
                ),
                child: isBackdoorMode
                  ? const Icon(
                      Icons.lock,
                      color: Color(0xFFff6b6b),
                      size: 20,
                    )
                  : Text(
                      _modeService.getModeIcon(_currentActiveMode ?? 'swipeSizzle'),
                      style: const TextStyle(
                        fontSize: 20,
                        color: Color(0xFF00ffff),
                      ),
                    ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Current Mode',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.grey[300],
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isBackdoorMode 
                        ? 'Backdoor Love'
                        : _modeService.getModeDisplayName(_currentActiveMode ?? 'swipeSizzle'),
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: isBackdoorMode 
                          ? const Color(0xFFff6b6b)
                          : Colors.white,
                      ),
                    ),
                    if (isBackdoorMode)
                      Text(
                        'Ultra-Private Mode Active',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: const Color(0xFFff6b6b).withOpacity(0.8),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: isBackdoorMode 
                    ? [const Color(0xFFff6b6b), const Color(0xFFff4757)]
                    : [const Color(0xFF00ffff), const Color(0xFF0099cc)],
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: ElevatedButton.icon(
                onPressed: () {
                  Navigator.pop(context);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ModeSelectionScreen()),
                  ).then((_) => _loadCurrentMode());
                },
                icon: const Icon(Icons.swap_horiz, size: 18, color: Colors.white),
                label: const Text(
                  'Switch Mode',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDrawerHeader(ThemeManager themeManager) {
    return FutureBuilder<Map<String, dynamic>?>(
      future: TokenManager().getUserData(),
      builder: (context, snapshot) {
        final userData = snapshot.data;
        final userName = userData?['name'] ?? 'User';
        final userEmail = userData?['email'] ?? '';
        final profilePictures = userData?['profilePictures'] as List?;
        final profileImage =
            profilePictures?.isNotEmpty == true
                ? profilePictures!.first
                : AppConstants.defaultProfileImage;

        return Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                Color(0xFF00ffff),
                Color(0xFF0099cc),
                Color(0xFF006699),
              ],
            ),
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      GestureDetector(
                        onTap: () {
                          Navigator.pop(context);
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const ProfileScreen()),
                          );
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: Colors.white.withOpacity(0.5),
                              width: 3,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.3),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                              BoxShadow(
                                color: Colors.white.withOpacity(0.2),
                                blurRadius: 8,
                                spreadRadius: 1,
                              ),
                            ],
                          ),
                          child: CircleAvatar(
                            radius: 32,
                            backgroundImage: NetworkImage(profileImage),
                            onBackgroundImageError: (_, __) {},
                            child: profileImage == AppConstants.defaultProfileImage
                                ? const Icon(
                                    Icons.person,
                                    size: 32,
                                    color: Colors.white,
                                  )
                                : null,
                          ),
                        ),
                      ),
                      const Spacer(),
                      GestureDetector(
                        onTap: () {
                          Navigator.pop(context);
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const ProfileScreen()),
                          );
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.2),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: Colors.white.withOpacity(0.4),
                              width: 1,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.1),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.edit,
                                color: Colors.white,
                                size: 16,
                              ),
                              SizedBox(width: 6),
                              Text(
                                'Edit',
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
                  const SizedBox(height: 16),
                  Flexible(
                    child: Text(
                      userName,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 22,
                        shadows: [
                          Shadow(
                            color: Colors.black26,
                            offset: Offset(0, 1),
                            blurRadius: 2,
                          ),
                        ],
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Flexible(
                    child: Text(
                      userEmail.isNotEmpty ? userEmail : 'Complete your profile',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.9),
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        shadows: const [
                          Shadow(
                            color: Colors.black26,
                            offset: Offset(0, 1),
                            blurRadius: 2,
                          ),
                        ],
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: Colors.white.withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.star,
                          color: Colors.amber,
                          size: 14,
                        ),
                        SizedBox(width: 6),
                        Text(
                          'Free Plan',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildDrawerSection(String title, List<Widget> items, ThemeManager themeManager) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Text(
            title,
            style: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w700,
              color: Color(0xFF00ffff),
              letterSpacing: 1.2,
            ),
          ),
        ),
        ...items,
      ],
    );
  }

  Widget _buildModernDrawerItem(
    IconData icon, 
    String title, 
    VoidCallback onTap, 
    ThemeManager themeManager, {
    String? badge,
    bool isSpecial = false,
    bool isDangerous = false,
    Color? specialColor,
  }) {
    Color itemColor = isDangerous 
        ? const Color(0xFFff6b6b)
        : isSpecial && specialColor != null 
            ? specialColor 
            : Colors.white;
    
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isSpecial 
            ? (specialColor?.withOpacity(0.1) ?? const Color(0xFF1a1a2e))
            : isDangerous
                ? const Color(0xFFff6b6b).withOpacity(0.1)
                : const Color(0xFF1a1a2e).withOpacity(0.5),
        border: Border.all(
          color: isSpecial || isDangerous
              ? itemColor.withOpacity(0.3)
              : Colors.white.withOpacity(0.1),
          width: 1,
        ),
      ),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: itemColor.withOpacity(0.2),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: itemColor.withOpacity(0.5),
              width: 1,
            ),
          ),
          child: Icon(
            icon, 
            color: itemColor,
            size: 20,
          ),
        ),
        title: Text(
          title,
          style: TextStyle(
            color: itemColor,
            fontWeight: isSpecial || isDangerous ? FontWeight.w700 : FontWeight.w600,
            fontSize: 15,
          ),
        ),
        trailing: badge != null 
            ? Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF00ffff), Color(0xFF0099cc)],
                  ),
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      blurRadius: 8,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Text(
                  badge,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              )
            : isSpecial || isDangerous
                ? Icon(
                    Icons.arrow_forward_ios,
                    color: itemColor,
                    size: 16,
                  )
                : null,
        onTap: onTap,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      ),
    );
  }

  void _showBoostDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: const Color(0xFFffaa00).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: const Text(
          'Boost Your Profile',
          style: TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: const Text(
          'Get more visibility and matches by boosting your profile for 30 minutes!',
          style: TextStyle(
            color: Colors.white70,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Cancel',
              style: TextStyle(color: Colors.white54),
            ),
          ),
          Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFFffaa00), Color(0xFFff8800)],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: ElevatedButton(
              onPressed: () {
                Navigator.pop(context);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Boost feature coming soon!'),
                    backgroundColor: Color(0xFFffaa00),
                  ),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                shadowColor: Colors.transparent,
              ),
              child: const Text(
                'Boost Now',
                style: TextStyle(color: Colors.white),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showPremiumDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: const Color(0xFF1a1a2e),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: const Color(0xFFffdd00).withOpacity(0.3),
            width: 1,
          ),
        ),
        title: const Text(
          'Go Premium',
          style: TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: const Text(
          'Unlock unlimited likes, see who liked you, and get priority matching!',
          style: TextStyle(
            color: Colors.white70,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text(
              'Maybe Later',
              style: TextStyle(color: Colors.white54),
            ),
          ),
          Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFFffdd00), Color(0xFFffaa00)],
              ),
              borderRadius: BorderRadius.circular(12),
            ),
            child: ElevatedButton(
              onPressed: () {
                Navigator.pop(context);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Premium features coming soon!'),
                    backgroundColor: Color(0xFFffdd00),
                  ),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.transparent,
                shadowColor: Colors.transparent,
              ),
              child: const Text(
                'Upgrade',
                style: TextStyle(color: Colors.white),
              ),
            ),
          ),
        ],
      ),
    );
  }
}