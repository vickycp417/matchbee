import 'package:flutter/material.dart';
import '../../shared/models/discovery_models.dart';
import '../../core/services/discovery/discovery_api_service.dart';
import '../profile/view/profile_view_screen.dart';
import '../../shared/models/user_model.dart';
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
      if (!mounted || _disposed) return;

      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  void _onProfileTap(DiscoveryMatch match) {
    // Print match data for debugging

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
      aiMatchScore: match.matchPercentage,
      matchReasons:
          match.matchReason.trim().isEmpty ? const [] : [match.matchReason],
    );

    // Show ProfilePreviewSheet instead of navigating directly
    _showProfilePreview(user);
  }

  void _showProfilePreview(UserModel user) {
    // Temporarily bypass ProfilePreviewSheet and go directly to ProfileViewScreen
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => ProfileViewScreen(user: user)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;

    return Scaffold(
      backgroundColor: theme.scaffoldBackgroundColor,
      appBar: AppBar(
        backgroundColor: colors.surface,
        elevation: 0,
        leading: const SizedBox(width: 16),
        title: Text(
          'Discovery',
          style: theme.textTheme.titleLarge?.copyWith(
            color: colors.onSurface,
            fontSize: 24,
            fontWeight: FontWeight.w700,
          ),
        ),
        centerTitle: true,
        actions: [
          IconButton(
            icon: Icon(Icons.refresh, color: colors.primary),
            onPressed: _loadDiscoveryData,
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: _buildBody(),
      bottomNavigationBar:
          widget.showBottomNav
              ? const UnifiedBottomNavigation(currentIndex: 1)
              : null,
    );
  }

  Widget _buildBody() {
    final theme = Theme.of(context);
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [theme.scaffoldBackgroundColor, theme.colorScheme.surface],
        ),
      ),
      child: _buildContent(),
    );
  }

  Widget _buildContent() {
    if (_isLoading) {
      return Center(
        child: CircularProgressIndicator(
          valueColor: AlwaysStoppedAnimation<Color>(
            Theme.of(context).colorScheme.primary,
          ),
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
                color: Theme.of(
                  context,
                ).colorScheme.error.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.error_outline,
                size: 64,
                color: Theme.of(context).colorScheme.error,
              ),
            ),
            const SizedBox(height: 24),
            Text(
              'Failed to load discovery matches',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontSize: 24,
                fontWeight: FontWeight.w700,
                color: Theme.of(context).colorScheme.onSurface,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              _error!,
              style: TextStyle(
                fontSize: 16,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    Theme.of(context).colorScheme.primary,
                    Theme.of(context).colorScheme.secondary,
                  ],
                ),
                borderRadius: BorderRadius.circular(25),
              ),
              child: ElevatedButton(
                onPressed: _loadDiscoveryData,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.transparent,
                  shadowColor: Colors.transparent,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 32,
                    vertical: 12,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(25),
                  ),
                ),
                child: Text(
                  'Retry',
                  style: TextStyle(
                    color: Theme.of(context).colorScheme.onPrimary,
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
      return Center(
        child: Text(
          'No discovery data available',
          style: TextStyle(
            color: Theme.of(context).colorScheme.onSurface,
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
      backgroundColor: Theme.of(context).colorScheme.surface,
      color: Theme.of(context).colorScheme.primary,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Summary Header
            _buildSummaryHeader(),

            // Categories
            ...(_discoveryData!.categories.map(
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
    final colors = Theme.of(context).colorScheme;

    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: colors.outlineVariant.withValues(alpha: 0.7)),
        boxShadow: [
          BoxShadow(
            color: colors.primary.withValues(alpha: 0.08),
            blurRadius: 18,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Discovery Summary',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              color: colors.onSurface,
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
                  colors.primary,
                ),
              ),
            ],
          ),
          if (summary.bestCategory != null) ...[
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: colors.surfaceContainerHighest,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: colors.secondary.withValues(alpha: 0.35),
                  width: 1,
                ),
              ),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: colors.secondary.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Icon(Icons.star, color: colors.secondary, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Best Category',
                          style: TextStyle(
                            color: colors.onSurfaceVariant,
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        Text(
                          summary.bestCategory!.name,
                          style: TextStyle(
                            color: colors.onSurface,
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
                      color: colors.secondary.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: colors.secondary, width: 1),
                    ),
                    child: Text(
                      '${summary.bestCategory!.count}',
                      style: TextStyle(
                        color: colors.secondary,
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

  Widget _buildSummaryItem(
    String label,
    String value,
    IconData icon,
    Color color,
  ) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.3), width: 1),
      ),
      child: Column(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(height: 12),
          Text(
            value,
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: Theme.of(context).colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontWeight: FontWeight.w500,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }

  Widget _buildCategorySection(DiscoveryCategory category) {
    final colors = Theme.of(context).colorScheme;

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
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: colors.onSurface,
                ),
              ),
              const SizedBox(width: 12),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 6,
                ),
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
            style: TextStyle(fontSize: 14, color: colors.onSurfaceVariant),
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
                  color: colors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: colors.outlineVariant, width: 1),
                ),
                child: Text(
                  'No matches found in this category',
                  style: TextStyle(
                    color: colors.onSurfaceVariant,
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
    final colors = Theme.of(context).colorScheme;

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
          color: colors.surface,
          border: Border.all(
            color: colors.outlineVariant.withValues(alpha: 0.7),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: colors.primary.withValues(alpha: 0.08),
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
                  color: colors.surfaceContainerHighest,
                ),
                child: Stack(
                  children: [
                    ClipRRect(
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(20),
                        topRight: Radius.circular(20),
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
                                    color: colors.surfaceContainerHighest,
                                    child: Icon(
                                      Icons.person,
                                      size: 48,
                                      color: colors.primary,
                                    ),
                                  );
                                },
                              )
                              : Container(
                                color: colors.surfaceContainerHighest,
                                child: Icon(
                                  Icons.person,
                                  size: 48,
                                  color: colors.primary,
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
                              // ignore: deprecated_member_use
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
                              color: _getMatchColor(
                                match.matchPercentage,
                              ).withOpacity(0.5),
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
              decoration: BoxDecoration(
                color: colors.surface,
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
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: colors.onSurface,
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
                          color: colors.secondary.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: colors.secondary, width: 1),
                        ),
                        child: Text(
                          '$displayAge',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: colors.onSurface,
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
                        color: colors.onSurfaceVariant,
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
                        color: colors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: colors.primary.withValues(alpha: 0.45),
                          width: 1,
                        ),
                      ),
                      child: Text(
                        match.matchReason,
                        style: TextStyle(
                          fontSize: 11,
                          color: colors.primary,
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
    final colors = Theme.of(context).colorScheme;
    switch (title.toLowerCase()) {
      case '100% perfect match':
        return colors.tertiary;
      case 'shared interests':
        return colors.primary;
      case 'same goals':
        return colors.secondary;
      case 'lifestyle match':
        return colors.tertiary;
      case 'zodiac compatibility':
        return colors.primary;
      default:
        return colors.onSurfaceVariant;
    }
  }

  Color _getMatchColor(int percentage) {
    final colors = Theme.of(context).colorScheme;
    if (percentage >= 90) return colors.tertiary;
    if (percentage >= 75) return colors.primary;
    if (percentage >= 60) return colors.secondary;
    return colors.onSurfaceVariant;
  }
}
