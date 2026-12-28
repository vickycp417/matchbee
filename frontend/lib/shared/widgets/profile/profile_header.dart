import 'package:flutter/material.dart';
import 'package:matchgpt/core/core.dart';

class ProfileHeader extends StatelessWidget {
  final Map<String, dynamic> profile;
  final ThemeManager themeManager;
  final int Function(String?) calculateAge;
  final bool isViewMode;

  const ProfileHeader({
    super.key,
    required this.profile,
    required this.themeManager,
    required this.calculateAge,
    this.isViewMode = false,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final profilePictures = profile['profilePictures'] as List?;
    final mainPhoto =
        profilePictures?.isNotEmpty == true ? profilePictures!.first : null;

    return SliverAppBar(
      expandedHeight: 296,
      floating: false,
      pinned: true,
      backgroundColor: theme.scaffoldBackgroundColor,
      surfaceTintColor: Colors.transparent,
      leading:
          isViewMode
              ? IconButton(
                tooltip: 'Back to profiles',
                icon: const Icon(Icons.arrow_back_rounded),
                onPressed: () => Navigator.of(context).pop(),
              )
              : null,
      actions:
          isViewMode
              ? null
              : [
                IconButton(
                  tooltip: 'Profile settings',
                  icon: const Icon(Icons.settings_outlined),
                  onPressed: () {},
                ),
                const SizedBox(width: 8),
              ],
      flexibleSpace: FlexibleSpaceBar(
        background: ColoredBox(
          color: theme.scaffoldBackgroundColor,
          child: Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 72, 24, 24),
              child: Material(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(24),
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: theme.colorScheme.outlineVariant),
                  ),
                  child: Row(
                    children: [
                      Hero(
                        tag: 'profile_image',
                        child: Container(
                          padding: const EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: theme.colorScheme.primary.withValues(
                                alpha: .6,
                              ),
                              width: 2,
                            ),
                          ),
                          child: CircleAvatar(
                            radius: 44,
                            backgroundColor:
                                theme.colorScheme.surfaceContainerHighest,
                            backgroundImage:
                                mainPhoto != null
                                    ? NetworkImage(mainPhoto)
                                    : null,
                            child:
                                mainPhoto == null
                                    ? Icon(
                                      Icons.person_outline_rounded,
                                      size: 42,
                                      color: theme.colorScheme.primary,
                                    )
                                    : null,
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              profile['name'] ?? 'Unknown',
                              style: theme.textTheme.headlineSmall?.copyWith(
                                color: theme.colorScheme.onSurface,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${calculateAge(profile['dateOfBirth'])} years old',
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant,
                              ),
                            ),
                            const SizedBox(height: 10),
                            _OnlineStatus(
                              isOnline: profile['isOnline'] == true,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _OnlineStatus extends StatelessWidget {
  final bool isOnline;

  const _OnlineStatus({required this.isOnline});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color =
        isOnline ? const Color(0xFF2FAD78) : theme.colorScheme.onSurfaceVariant;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: .28)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            isOnline ? Icons.circle : Icons.circle_outlined,
            size: 8,
            color: color,
          ),
          const SizedBox(width: 6),
          Text(
            isOnline ? 'Online' : 'Offline',
            style: theme.textTheme.labelMedium?.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}
