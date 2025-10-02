import 'package:flutter/material.dart';
import '../../shared/models/discovery_models.dart';
import '../../core/services/discovery/discovery_api_service.dart';
import '../profile/view/profile_view_screen.dart';
import '../../shared/models/user_model.dart';
import '../../shared/widgets/home/profile_preview_sheet.dart';
import '../../shared/widgets/navigation/unified_bottom_navigation.dart';

class DiscoveryScreen extends StatefulWidget {
  final bool showBottomNav;
  
  const DiscoveryScreen({super.key, this.showBottomNav = true});

  @override
  State<DiscoveryScreen> createState() => _DiscoveryScreenState();
}

class _DiscoveryScreenState extends State<DiscoveryScreen> {
  final DiscoveryApiService _discoveryService = DiscoveryApiService();
  DiscoveryResponse? _discoveryData;
  bool _isLoading = true;
  String? _error;
  bool _disposed = false;

  @override
  void initState() {
    super.initState();
    _loadDiscoveryData();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  Future<void> _loadDiscoveryData() async {
    if (!mounted || _disposed) return;
    
    try {
      setState(() {
        _isLoading = true;
        _error = null;
      });

      final data = await _discoveryService.getDiscoveryMatches();

      if (!mounted || _disposed) return;

      setState(() {
        _discoveryData = data;
        _isLoading = false;
      });
    } catch (e) {
      print('=== DISCOVERY API ERROR ===');
      print('Error: $e');
      print('=== END ERROR ===');

      if (!mounted || _disposed) return;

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
    _showSnackBar(
      'Liked ${user.name}!',
      backgroundColor: Colors.green,
      icon: Icons.favorite,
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
    _showSnackBar(
      'Passed ${user.name}',
      backgroundColor: Colors.grey,
      icon: Icons.close,
    );

    // TODO: Implement actual pass API call here
    // await _matchingService.swipeProfile(user.id, 'pass');
  }

  void _showSnackBar(String message, {Color? backgroundColor, IconData? icon}) {
    if (mounted && !_disposed && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Row(
            children: [
              if (icon != null) ...[
                Icon(icon, color: Colors.white),
                const SizedBox(width: 8),
              ],
              Text(message),
            ],
          ),
          backgroundColor: backgroundColor,
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      appBar: AppBar(
        backgroundColor: const Color(0xFF111418),
        elevation: 0,
        leading: const SizedBox.shrink(),
        title: const Text(
          'Discovery',
          style: TextStyle(
            color: Colors.white,
            fontSize: 24,
            fontWeight: FontWeight.w700,
          ),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: Color(0xFF00ffff)),
            onPressed: _loadDiscoveryData,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: _buildBody(),
      bottomNavigationBar: widget.showBottomNav ? const UnifiedBottomNavigation(currentIndex: 1) : null,
    );
  }

  Widget _buildBody() {
    return Container(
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
      child: _buildContent(),
    );
  }

  Widget _buildContent() {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF00ffff)),
        ),
      );
    }

    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFFff6b6b).withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.error_outline,
                size: 64,
                color: Color(0xFFff6b6b),
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'Failed to load discovery matches',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _error!,
              style: TextStyle(
                fontSize: 16,
                color: Colors.grey[300],
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            Container(
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Color(0xFF00ffff), Color(0xFF0099cc)],
                ),
                borderRadius: BorderRadius.circular(25),
              ),
              child: ElevatedButton(
                onPressed: _loadDiscoveryData,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(25),
                  ),
                ),
                child: const Text(
                  'Retry',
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
      );
    }

    if (_discoveryData == null) {
      return const Center(
        child: Text(
          'No discovery data available',
          style: TextStyle(
            color: Colors.white,
            fontSize: 18,
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: () async {
        if (mounted && !_disposed) {
          await _loadDiscoveryData();
        }
      },
      backgroundColor: const Color(0xFF1a1a2e),
      color: const Color(0xFF00ffff),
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

    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: const Color(0xFF1a1a2e),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFF00ffff).withOpacity(0.3),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00ffff).withOpacity(0.1),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Discovery Summary',
            style: TextStyle(
              color: Color(0xFF00ffff),
              fontSize: 24,
              fontWeight: FontWeight.w700,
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
                  Colors.red,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: _buildSummaryItem(
                  'Categories',
                  '${summary.totalCategories}',
                  Icons.category,
                  const Color(0xFF00ffff),
                ),
              ),
            ],
          ),
          if (summary.bestCategory != null) ...[
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF0f0f23),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: Colors.yellow.withOpacity(0.3),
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
                            color: Colors.grey[300],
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
                      color: Colors.yellow.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: Colors.yellow,
                        width: 1,
                      ),
                    ),
                    child: Text(
                      '${summary.bestCategory!.count}',
                      style: const TextStyle(
                        color: Colors.yellow,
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

  Widget _buildSummaryItem(String label, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0f0f23),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: color.withOpacity(0.3),
          width: 1,
        ),
      ),
      child: Column(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: const TextStyle(
              fontSize: 12,
              color: Colors.white70,
              fontWeight: FontWeight.w500,
            ),
            textAlign: TextAlign.center,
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
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
              const SizedBox(width: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: _getCategoryColor(category.title).withOpacity(0.2),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: _getCategoryColor(category.title),
                    width: 1,
                  ),
                ),
                child: Text(
                  '${category.count}',
                  style: TextStyle(
                    color: _getCategoryColor(category.title),
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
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
            style: TextStyle(
              fontSize: 14,
              color: Colors.grey[300],
            ),
          ),
        ),

        const SizedBox(height: 16),

        // Grid of profiles
        if (category.matches.isNotEmpty)
          SizedBox(
            height: 240,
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
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: const Color(0xFF1a1a2e),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: Colors.grey.withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: Text(
                  'No matches found in this category',
                  style: TextStyle(
                    color: Colors.grey[400],
                    fontStyle: FontStyle.italic,
                    fontSize: 16,
                  ),
                ),
              ),
            ),
          ),

        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildProfileCard(DiscoveryMatch match) {
    // Ensure age is displayed properly
    int displayAge = match.age;
    if (displayAge == 0) {
      // If age is 0, try to calculate from other data or use a default
      displayAge = 25; // Default age if not available
    }

    return GestureDetector(
      onTap: () => _onProfileTap(match),
      child: Container(
        width: 180,
        margin: const EdgeInsets.only(right: 16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          color: const Color(0xFF1a1a2e),
          border: Border.all(
            color: const Color(0xFF00ffff).withOpacity(0.3),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF00ffff).withOpacity(0.1),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          children: [
            // Profile Image
            Expanded(
              flex: 3,
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(20),
                    topRight: Radius.circular(20),
                  ),
                  color: const Color(0xFF2a2a3e),
                ),
                child: Stack(
                  children: [
                    ClipRRect(
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(20),
                        topRight: Radius.circular(20),
                      ),
                      child: match.profilePictures.isNotEmpty
                          ? Image.network(
                              match.profilePictures.first,
                              width: double.infinity,
                              height: double.infinity,
                              fit: BoxFit.cover,
                              errorBuilder: (context, error, stackTrace) {
                                return Container(
                                  color: const Color(0xFF2a2a3e),
                                  child: const Icon(
                                    Icons.person,
                                    size: 48,
                                    color: Color(0xFF00ffff),
                                  ),
                                );
                              },
                            )
                          : Container(
                              color: const Color(0xFF2a2a3e),
                              child: const Icon(
                                Icons.person,
                                size: 48,
                                color: Color(0xFF00ffff),
                              ),
                            ),
                    ),

                    // Gradient overlay for better text readability
                    Positioned(
                      bottom: 0,
                      left: 0,
                      right: 0,
                      child: Container(
                        height: 60,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Colors.transparent,
                              Colors.black.withOpacity(0.7),
                            ],
                          ),
                        ),
                      ),
                    ),

                    // Match percentage badge
                    Positioned(
                      top: 12,
                      right: 12,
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
                              color: _getMatchColor(match.matchPercentage).withOpacity(0.5),
                              blurRadius: 8,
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
                        top: 12,
                        left: 12,
                        child: Container(
                          width: 16,
                          height: 16,
                          decoration: BoxDecoration(
                            color: const Color(0xFF00ff88),
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 2),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ff88).withOpacity(0.5),
                                blurRadius: 8,
                                spreadRadius: 2,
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
              padding: const EdgeInsets.all(16),
              decoration: const BoxDecoration(
                color: Color(0xFF1a1a2e),
                borderRadius: BorderRadius.only(
                  bottomLeft: Radius.circular(20),
                  bottomRight: Radius.circular(20),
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
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF00ffff).withOpacity(0.2),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: const Color(0xFF00ffff),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          '$displayAge',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF00ffff),
                          ),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 8),

                  // Job or Match reason
                  if (match.job != null && match.job!.isNotEmpty)
                    Text(
                      match.job!,
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.grey[300],
                        fontWeight: FontWeight.w500,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    )
                  else if (match.matchReason.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.purple.withOpacity(0.2),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: Colors.purple.withOpacity(0.5),
                          width: 1,
                        ),
                      ),
                      child: Text(
                        match.matchReason,
                        style: const TextStyle(
                          fontSize: 11,
                          color: Colors.purple,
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
                        fontSize: 12,
                        color: Colors.grey[400],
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
        return const Color(0xFFff6b6b);
      case 'shared interests':
        return const Color(0xFF00ffff);
      case 'same goals':
        return const Color(0xFF00ff88);
      case 'lifestyle match':
        return const Color(0xFFffaa00);
      case 'zodiac compatibility':
        return const Color(0xFFaa88ff);
      default:
        return const Color(0xFF888888);
    }
  }

  Color _getMatchColor(int percentage) {
    if (percentage >= 90) return const Color(0xFF00ff88);
    if (percentage >= 75) return const Color(0xFF00ffff);
    if (percentage >= 60) return const Color(0xFFffaa00);
    return const Color(0xFF888888);
  }
}
