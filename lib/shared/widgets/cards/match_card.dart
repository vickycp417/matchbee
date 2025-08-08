import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../../core/theme/theme_manager.dart';
import '../../../core/constants/app_constants.dart';
import '../../models/user_model.dart';

class MatchCard extends StatelessWidget {
  final UserModel user;
  final VoidCallback? onTap;

  const MatchCard({super.key, required this.user, this.onTap});

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return GestureDetector(
      onTap: onTap,
      child: Card(
        elevation: 8,
        margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [_buildImage(), _buildUserInfo(context, themeManager)],
        ),
      ),
    );
  }

  Widget _buildImage() {
    return ClipRRect(
      borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      child: Image.network(
        user.profilePictures.isNotEmpty
            ? user.profilePictures.first
            : AppConstants.defaultProfileImage,
        height: 320,
        width: double.infinity,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) {
          return Container(
            height: 320,
            width: double.infinity,
            color: Colors.grey[300],
            child: const Icon(Icons.person, size: 80, color: Colors.grey),
          );
        },
      ),
    );
  }

  Widget _buildUserInfo(BuildContext context, ThemeManager themeManager) {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${user.name}, ${user.age}',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              color: themeManager.primaryColor,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          if (user.bio != null) ...[
            Text(
              user.bio!,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: themeManager.textColor.withValues(alpha: 0.8),
              ),
            ),
            const SizedBox(height: 8),
          ],
          Row(
            children: [
              Icon(
                user.isOnline ? Icons.circle : Icons.circle_outlined,
                size: 12,
                color: user.isOnline ? Colors.green : Colors.grey,
              ),
              const SizedBox(width: 4),
              Text(
                user.isOnline ? 'Online' : 'Offline',
                style: TextStyle(
                  color: themeManager.textColor.withValues(alpha: 0.6),
                  fontSize: 12,
                ),
              ),
              const Spacer(),
              Text(
                'Score: ${user.profileScore}',
                style: TextStyle(
                  color: themeManager.primaryColor,
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
