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
      backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
      child: Column(
        children: [
          _buildDrawerHeader(themeManager),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
              children: [
                // Current Mode Display
                _buildCurrentModeSection(themeManager),
                
                const SizedBox(height: 16),
                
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
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Tools', [
                  _buildModernDrawerItem(Icons.my_location_outlined, 'Update Location', () async {
                    Navigator.pop(context);
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Updating location...')),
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
                      const SnackBar(content: Text('Settings coming soon!')),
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
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Premium', [
                  _buildModernDrawerItem(Icons.flash_on, 'Boost Profile', () {
                    Navigator.pop(context);
                    _showBoostDialog(context);
                  }, themeManager, isSpecial: true, specialColor: Colors.orange),
                  _buildModernDrawerItem(Icons.star, 'Go Premium', () {
                    Navigator.pop(context);
                    _showPremiumDialog(context);
                  }, themeManager, isSpecial: true, specialColor: Colors.amber),
                ], themeManager),
                
                const SizedBox(height: 16),
                
                _buildDrawerSection('Support', [
                  _buildModernDrawerItem(Icons.help_outline, 'Help & Support', () {
                    Navigator.pop(context);
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Help & Support coming soon!')),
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
                
                const SizedBox(height: 24),
                
                _buildModernDrawerItem(Icons.logout, 'Logout', () {
                  Navigator.pop(context);
                  widget.onLogout();
                }, themeManager, isDangerous: true),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentModeSection(ThemeManager themeManager) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            themeManager.primaryColor.withOpacity(0.1),
            themeManager.primaryColor.withOpacity(0.05),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: themeManager.primaryColor.withOpacity(0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor.withOpacity(0.2),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  _modeService.getModeIcon(_currentActiveMode ?? 'swipeSizzle'),
                  style: const TextStyle(fontSize: 16),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Current Mode',
                      style: TextStyle(
                        fontSize: 12,
                        color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    Text(
                      _modeService.getModeDisplayName(_currentActiveMode ?? 'swipeSizzle'),
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: themeManager.currentThemeData.colorScheme.onSurface,
                      ),
                    ),
                  ],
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
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ModeSelectionScreen()),
                ).then((_) => _loadCurrentMode());
              },
              icon: const Icon(Icons.swap_horiz, size: 16),
              label: const Text(
                'Switch Mode',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: themeManager.primaryColor,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 8),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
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
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                themeManager.primaryColor,
                themeManager.primaryColor.withOpacity(0.8),
                themeManager.currentThemeData.colorScheme.secondary.withOpacity(0.6),
              ],
            ),
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 16),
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
                              color: Colors.white.withOpacity(0.3),
                              width: 2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.2),
                                blurRadius: 8,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          child: CircleAvatar(
                            radius: 30,
                            backgroundImage: NetworkImage(profileImage),
                            onBackgroundImageError: (_, __) {},
                            child: profileImage == AppConstants.defaultProfileImage
                                ? Icon(
                                    Icons.person,
                                    size: 30,
                                    color: themeManager.primaryColor,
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
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.2),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Colors.white.withOpacity(0.3),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.edit,
                                color: Colors.white,
                                size: 14,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Edit',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Flexible(
                    child: Text(
                      userName,
                      style: const TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                        fontSize: 20,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Flexible(
                    child: Text(
                      userEmail.isNotEmpty ? userEmail : 'Complete your profile',
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.9),
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.star,
                          color: Colors.amber,
                          size: 12,
                        ),
                        const SizedBox(width: 3),
                        Text(
                          'Free Plan',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 10,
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
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
              letterSpacing: 0.5,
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
        ? Colors.red 
        : isSpecial && specialColor != null 
            ? specialColor 
            : themeManager.currentThemeData.colorScheme.onSurface;
    
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: isSpecial 
            ? (specialColor?.withOpacity(0.1) ?? themeManager.primaryColor.withOpacity(0.1))
            : null,
      ),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: itemColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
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
            fontWeight: isSpecial ? FontWeight.w600 : FontWeight.w500,
            fontSize: 15,
          ),
        ),
        trailing: badge != null 
            ? Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: themeManager.primaryColor,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  badge,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              )
            : isSpecial 
                ? Icon(
                    Icons.arrow_forward_ios,
                    color: itemColor,
                    size: 16,
                  )
                : null,
        onTap: onTap,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      ),
    );
  }

  void _showBoostDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Boost Your Profile'),
        content: const Text(
          'Get more visibility and matches by boosting your profile for 30 minutes!',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Boost feature coming soon!')),
              );
            },
            child: const Text('Boost Now'),
          ),
        ],
      ),
    );
  }

  void _showPremiumDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Go Premium'),
        content: const Text(
          'Unlock unlimited likes, see who liked you, and get priority matching!',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Maybe Later'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Premium features coming soon!'),
                ),
              );
            },
            child: const Text('Upgrade'),
          ),
        ],
      ),
    );
  }
}