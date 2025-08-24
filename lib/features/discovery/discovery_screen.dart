import 'package:flutter/material.dart';
import '../../shared/models/discovery_models.dart';
import '../../core/services/discovery/discovery_api_service.dart';
import '../../shared/widgets/loading_widget.dart';
import '../../shared/widgets/modern/modern_app_bar.dart';
import '../../shared/widgets/modern/modern_card.dart';
import '../../shared/widgets/modern/modern_button.dart';
import '../profile/profile_view_screen.dart';
import '../../shared/models/user_model.dart';
import '../../shared/widgets/home/profile_preview_sheet.dart';
import '../home/home_screen.dart';
import '../matching/matches_screen.dart';
import '../chat/chat_list_screen.dart';
import '../profile/profile_screen.dart';

class DiscoveryScreen extends StatefulWidget {
  const DiscoveryScreen({super.key});

  @override
  State<DiscoveryScreen> createState() => _DiscoveryScreenState();
}

class _DiscoveryScreenState extends State<DiscoveryScreen> {
  final DiscoveryApiService _discoveryService = DiscoveryApiService();
  DiscoveryResponse? _discoveryData;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadDiscoveryData();
  }

  Future<void> _loadDiscoveryData() async {
    try {
      setState(() {
        _isLoading = true;
        _error = null;
      });

      final data = await _discoveryService.getDiscoveryMatches();

      setState(() {
        _discoveryData = data;
        _isLoading = false;
      });
    } catch (e) {
      print('=== DISCOVERY API ERROR ===');
      print('Error: $e');
      print('=== END ERROR ===');

      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  void _onProfileTap(DiscoveryMatch match) {
    // Print match data for debugging
    print('=== PROFILE TAP DEBUG ===');
    print('Match ID: ${match.id}');
    print('Match Name: ${match.name}');
    print('Match Age: ${match.age}');
    print('Match Bio: ${match.bio}');
    print('Match Job: ${match.job}');
    print('Match Education: ${match.education}');
    print('Match Hometown: ${match.hometown}');
    print('Match Interests: ${match.interests}');
    print('Match Profile Pictures: ${match.profilePictures}');
    print('Match Percentage: ${match.matchPercentage}');
    print('Match Reason: ${match.matchReason}');
    print('Match Exercise: ${match.exercise}');
    print('Match Drinking: ${match.drinking}');
    print('Match Smoking: ${match.smoking}');
    print('Match Looking For: ${match.lookingFor}');
    print('Match Zodiac: ${match.zodiac}');
    print('Match Face Matching: ${match.faceMatching}');
    print('Match Profile Score: ${match.profileScore}');
    print('Match Is Online: ${match.isOnline}');
    print('Match Last Active: ${match.lastActive}');
    print('=== END PROFILE TAP DEBUG ===');

    // Convert DiscoveryMatch to UserModel for profile preview
    // Calculate approximate dateOfBirth from age
    final now = DateTime.now();
    final approximateBirthYear = now.year - match.age;
    final dateOfBirth =
        DateTime(
          approximateBirthYear,
          now.month,
          now.day,
        ).toIso8601String().split('T')[0];

    final user = UserModel(
      id: match.id,
      email: '', // Not available in discovery match
      name: match.name,
      dateOfBirth: dateOfBirth, // Calculate from age
      bio: match.bio,
      interests: match.interests,
      gender: null, // Not available in discovery match
      profilePictures: match.profilePictures,
      location: null, // Not available in discovery match
      profileScore: match.profileScore ?? 0,
      lastActive: match.lastActive,
      isOnline: match.isOnline,
      height: null, // Not available in discovery match
      weight: null, // Not available in discovery match
      hometown: match.hometown,
      job: match.job,
      education: match.education,
      exercise: match.exercise,
      drinking: match.drinking,
      smoking: match.smoking,
      lookingFor: match.lookingFor != null ? [match.lookingFor!] : [],
      kids: null, // Not available in discovery match
      zodiac: match.zodiac,
      religion: null, // Not available in discovery match
      faceMatching: match.faceMatching ?? false,
      profileStatus: 'active', // Assume active
    );

    print('=== CONVERTED USER MODEL ===');
    print('User ID: ${user.id}');
    print('User Name: ${user.name}');
    print('User Age: ${user.age}');
    print('User Bio: ${user.bio}');
    print('User Job: ${user.job}');
    print('User Profile Pictures: ${user.profilePictures}');
    print('=== END USER MODEL ===');

    // Show ProfilePreviewSheet instead of navigating directly
    _showProfilePreview(user);
  }

  void _showProfilePreview(UserModel user) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder:
          (context) => ProfilePreviewSheet(
            user: user,
            onLike: () {
              Navigator.pop(context);
              _handleLike(user);
            },
            onPass: () {
              Navigator.pop(context);
              _handlePass(user);
            },
            onViewFull: () {
              Navigator.pop(context);
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => ProfileViewScreen(user: user),
                ),
              );
            },
          ),
    );
  }

  void _handleLike(UserModel user) {
    // Handle like action
    print('=== LIKE ACTION ===');
    print('Liked user: ${user.name}');
    print('=== END LIKE ACTION ===');

    // Show feedback to user
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.favorite, color: Colors.white),
            const SizedBox(width: 8),
            Text('Liked ${user.name}!'),
          ],
        ),
        backgroundColor: Colors.green,
        duration: const Duration(seconds: 2),
      ),
    );

    // TODO: Implement actual like API call here
    // await _matchingService.swipeProfile(user.id, 'like');
  }

  void _handlePass(UserModel user) {
    // Handle pass action
    print('=== PASS ACTION ===');
    print('Passed user: ${user.name}');
    print('=== END PASS ACTION ===');

    // Show feedback to user
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.close, color: Colors.white),
            const SizedBox(width: 8),
            Text('Passed ${user.name}'),
          ],
        ),
        backgroundColor: Colors.grey,
        duration: const Duration(seconds: 1),
      ),
    );

    // TODO: Implement actual pass API call here
    // await _matchingService.swipeProfile(user.id, 'pass');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: ModernAppBar(
        title: 'Discovery',
        showGradient: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadDiscoveryData,
          ),
        ],
      ),
      body: _buildBody(),
      bottomNavigationBar: _buildBottomNavigation(),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: LoadingWidget());
    }

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, size: 64, color: Colors.grey[400]),
            const SizedBox(height: 16),
            Text(
              'Failed to load discovery matches',
              style: TextStyle(fontSize: 18, color: Colors.grey[600]),
            ),
            const SizedBox(height: 8),
            Text(
              _error!,
              style: TextStyle(fontSize: 14, color: Colors.grey[500]),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _loadDiscoveryData,
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    if (_discoveryData == null) {
      return const Center(child: Text('No discovery data available'));
    }

    return RefreshIndicator(
      onRefresh: _loadDiscoveryData,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Summary Header
            _buildSummaryHeader(),

            // Categories
            ...(_discoveryData!.categories.allCategories.map(
              (category) => _buildCategorySection(category),
            )),

            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  Widget _buildSummaryHeader() {
    final summary = _discoveryData!.summary;
    final theme = Theme.of(context);

    return ModernCard(
      showGradient: true,
      gradientColors: [theme.colorScheme.primary, theme.colorScheme.secondary],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Discovery Summary',
            style: theme.textTheme.headlineMedium?.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: _buildSummaryItem(
                  'Total Matches',
                  '${summary.totalMatches}',
                  Icons.favorite,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: _buildSummaryItem(
                  'Categories',
                  '${summary.totalCategories}',
                  Icons.category,
                ),
              ),
            ],
          ),
          if (summary.bestCategory != null) ...[
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.15),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: Colors.white.withOpacity(0.2),
                  width: 1,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: Colors.yellow.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Icon(
                      Icons.star,
                      color: Colors.yellow,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Best Category',
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.8),
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        Text(
                          summary.bestCategory!.name,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      '${summary.bestCategory!.count}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSummaryItem(String label, String value, IconData icon) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.2),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Icon(icon, color: Colors.white, size: 24),
          const SizedBox(height: 8),
          Text(
            value,
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: Colors.white70),
          ),
        ],
      ),
    );
  }

  Widget _buildCategorySection(DiscoveryCategory category) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Category Header
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Row(
            children: [
              Text(
                category.title,
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: _getCategoryColor(category.title),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '${category.count}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
        ),

        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            category.description,
            style: TextStyle(fontSize: 14, color: Colors.grey[600]),
          ),
        ),

        const SizedBox(height: 12),

        // Grid of profiles
        if (category.matches.isNotEmpty)
          SizedBox(
            height: 200,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: category.matches.length,
              itemBuilder: (context, index) {
                final match = category.matches[index];
                return _buildProfileCard(match);
              },
            ),
          )
        else
          Padding(
            padding: const EdgeInsets.all(16),
            child: Center(
              child: Text(
                'No matches found in this category',
                style: TextStyle(
                  color: Colors.grey[500],
                  fontStyle: FontStyle.italic,
                ),
              ),
            ),
          ),

        const SizedBox(height: 16),
      ],
    );
  }

  Widget _buildProfileCard(DiscoveryMatch match) {
    final theme = Theme.of(context);

    // Ensure age is displayed properly
    int displayAge = match.age;
    if (displayAge == 0) {
      // If age is 0, try to calculate from other data or use a default
      displayAge = 25; // Default age if not available
    }

    return GestureDetector(
      onTap: () => _onProfileTap(match),
      child: Container(
        width: 160, // Increased width for better content fit
        margin: const EdgeInsets.only(right: 16), // Increased margin
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          color: theme.colorScheme.surface,
          boxShadow: [
            BoxShadow(
              color: theme.shadowColor.withOpacity(0.08),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
            BoxShadow(
              color: theme.shadowColor.withOpacity(0.04),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          children: [
            // Profile Image
            Expanded(
              flex: 3, // Give more space to image
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(16),
                    topRight: Radius.circular(16),
                  ),
                  color: Colors.grey[200],
                ),
                child: Stack(
                  children: [
                    ClipRRect(
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(16),
                        topRight: Radius.circular(16),
                      ),
                      child:
                          match.profilePictures.isNotEmpty
                              ? Image.network(
                                match.profilePictures.first,
                                width: double.infinity,
                                height: double.infinity,
                                fit: BoxFit.cover,
                                errorBuilder: (context, error, stackTrace) {
                                  return Container(
                                    color: Colors.grey[200],
                                    child: Icon(
                                      Icons.person,
                                      size: 48,
                                      color: Colors.grey[400],
                                    ),
                                  );
                                },
                              )
                              : Container(
                                color: Colors.grey[200],
                                child: Icon(
                                  Icons.person,
                                  size: 48,
                                  color: Colors.grey[400],
                                ),
                              ),
                    ),

                    // Gradient overlay for better text readability
                    Positioned(
                      bottom: 0,
                      left: 0,
                      right: 0,
                      child: Container(
                        height: 40,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Colors.transparent,
                              Colors.black.withOpacity(0.3),
                            ],
                          ),
                          borderRadius: const BorderRadius.only(
                            topLeft: Radius.circular(16),
                            topRight: Radius.circular(16),
                          ),
                        ),
                      ),
                    ),

                    // Match percentage badge
                    Positioned(
                      top: 10,
                      right: 10,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: _getMatchColor(match.matchPercentage),
                          borderRadius: BorderRadius.circular(12),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withOpacity(0.2),
                              blurRadius: 4,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: Text(
                          '${match.matchPercentage}%',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),

                    // Online status
                    if (match.isOnline)
                      Positioned(
                        top: 10,
                        left: 10,
                        child: Container(
                          width: 16,
                          height: 16,
                          decoration: BoxDecoration(
                            color: Colors.green,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 2),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withOpacity(0.2),
                                blurRadius: 4,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),

            // Profile Info
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(16),
                  bottomRight: Radius.circular(16),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Name and Age
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          match.name,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: theme.colorScheme.onSurface,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primary.withOpacity(0.15),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: theme.colorScheme.primary.withOpacity(0.3),
                            width: 0.5,
                          ),
                        ),
                        child: Text(
                          '$displayAge',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: theme.colorScheme.primary,
                          ),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 3),

                  // Job or Match reason (show only one to save space)
                  if (match.job != null && match.job!.isNotEmpty)
                    Text(
                      match.job!,
                      style: TextStyle(
                        fontSize: 11,
                        color: theme.colorScheme.onSurfaceVariant,
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    )
                  else if (match.matchReason != null &&
                      match.matchReason!.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 4,
                        vertical: 1,
                      ),
                      decoration: BoxDecoration(
                        color: theme.colorScheme.secondary.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: theme.colorScheme.secondary.withOpacity(0.3),
                          width: 0.5,
                        ),
                      ),
                      child: Text(
                        match.matchReason!,
                        style: TextStyle(
                          fontSize: 10,
                          color: theme.colorScheme.secondary,
                          fontWeight: FontWeight.w600,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    )
                  else
                    Text(
                      'New match',
                      style: TextStyle(
                        fontSize: 11,
                        color: theme.colorScheme.onSurfaceVariant.withOpacity(
                          0.6,
                        ),
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Color _getCategoryColor(String title) {
    switch (title.toLowerCase()) {
      case '100% perfect match':
        return Colors.red;
      case 'shared interests':
        return Colors.blue;
      case 'same goals':
        return Colors.green;
      case 'lifestyle match':
        return Colors.orange;
      case 'zodiac compatibility':
        return Colors.purple;
      default:
        return Colors.grey;
    }
  }

  Color _getMatchColor(int percentage) {
    if (percentage >= 90) return Colors.green;
    if (percentage >= 75) return Colors.orange;
    if (percentage >= 60) return Colors.blue;
    return Colors.grey;
  }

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
              _buildNavItem(Icons.explore, 'Discover', true, () {
                // Current screen - Discovery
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
              _buildNavItem(Icons.person, 'Profile', false, () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ProfileScreen()),
                );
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
}
