import 'package:flutter/material.dart';
import '../../../shared/models/user_model.dart';

class MatchDialog extends StatelessWidget {
  final UserModel matchedUser;
  final VoidCallback onKeepSwiping;
  final VoidCallback onSendMessage;

  const MatchDialog({
    super.key,
    required this.matchedUser,
    required this.onKeepSwiping,
    required this.onSendMessage,
  });

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.transparent,
      child: Container(
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              Color(0xFF245E4E).withValues(alpha: 0.9),
              Color(0xFF1D5145).withValues(alpha: 0.9),
            ],
          ),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('🎉', style: TextStyle(fontSize: 60)),
            const SizedBox(height: 16),
            const Text(
              "It's a Match!",
              style: TextStyle(
                color: Colors.white,
                fontSize: 28,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                CircleAvatar(
                  radius: 30,
                  backgroundImage:
                      matchedUser.profilePictures.isNotEmpty
                          ? NetworkImage(
                            matchedUser.profilePictures.first,
                          )
                          : null,
                  child:
                      matchedUser.profilePictures.isEmpty
                          ? const Icon(Icons.person, size: 30)
                          : null,
                ),
                const SizedBox(width: 16),
                const Icon(Icons.favorite, color: Colors.white, size: 24),
                const SizedBox(width: 16),
                const CircleAvatar(
                  radius: 30,
                  child: Icon(Icons.person, size: 30),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              'You and ${matchedUser.name} liked each other!',
              style: const TextStyle(color: Colors.white, fontSize: 16),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            Row(
              children: [
                Expanded(
                  child: TextButton(
                    onPressed: onKeepSwiping,
                    child: const Text(
                      'Keep Swiping',
                      style: TextStyle(color: Colors.white),
                    ),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: ElevatedButton(
                    onPressed: onSendMessage,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: Color(0xFF245E4E),
                    ),
                    child: const Text('Send Message'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}