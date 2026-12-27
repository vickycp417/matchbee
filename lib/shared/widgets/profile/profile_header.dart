// ignore_for_file: deprecated_member_use

import 'package:matchgpt/core/core.dart';
import 'package:flutter/material.dart';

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
    final profilePictures = profile['profilePictures'] as List?;
    final mainPhoto =
        profilePictures?.isNotEmpty == true ? profilePictures!.first : null;

    return SliverAppBar(
      expandedHeight: 320,
      floating: false,
      pinned: true,
      backgroundColor: const Color(0xFF111418),
      leading: isViewMode
          ? IconButton(
              icon: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: const Color(0xFF00ffff).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: const Color(0xFF00ffff).withOpacity(0.3),
                    width: 1,
                  ),
                ),
                child: const Icon(
                  Icons.arrow_back_ios_new,
                  color: Color(0xFF00ffff),
                  size: 18,
                ),
              ),
              onPressed: () => Navigator.of(context).pop(),
            )
          : null,
      flexibleSpace: FlexibleSpaceBar(
        background: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                Color(0xFF111418),
                Color(0xFF1a1a2e),
              ],
              stops: [0.3, 1.0],
            ),
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Background overlay with glassmorphism effect
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      const Color(0xFF1a1a2e).withOpacity(0.3),
                      const Color(0xFF111418).withOpacity(0.3),
                    ],
                  ),
                ),
              ),
              // Profile content
              Positioned(
                bottom: 30,
                left: 24,
                right: 24,
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        const Color(0xFF1a1a2e).withOpacity(0.4),
                        const Color(0xFF111418).withOpacity(0.4),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: const Color(0xFF00ffff).withOpacity(0.3),
                      width: 1,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF00ffff).withOpacity(0.1),
                        blurRadius: 20,
                        spreadRadius: 0,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Hero(
                        tag: 'profile_image',
                        child: Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: const Color(0xFF00ffff), 
                              width: 3
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF00ffff).withOpacity(0.3),
                                blurRadius: 15,
                                spreadRadius: 2,
                                offset: const Offset(0, 5),
                              ),
                            ],
                          ),
                          child: CircleAvatar(
                            radius: 55,
                            backgroundColor: const Color(0xFF1a1a2e),
                            backgroundImage:
                                mainPhoto != null ? NetworkImage(mainPhoto) : null,
                            child: mainPhoto == null
                                ? const Icon(
                                    Icons.person,
                                    size: 55,
                                    color: Color(0xFF00ffff),
                                  )
                                : null,
                          ),
                        ),
                      ),
                      const SizedBox(width: 20),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              profile['name'] ?? 'Unknown',
                              style: const TextStyle(
                                fontSize: 28,
                                fontWeight: FontWeight.bold,
                                color: Color(0xFF00ffff),
                                shadows: [
                                  Shadow(
                                    color: Color(0xFF00ffff),
                                    blurRadius: 10,
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '${calculateAge(profile['dateOfBirth'])} years old',
                              style: const TextStyle(
                                fontSize: 16,
                                color: Color(0xFF9CABBA),
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: profile['isOnline'] == true
                                      ? [
                                          
Colors.green.withOpacity(0.8),
                                          
Colors.green.withOpacity(0.6),
                                        ]
                                      : [
                                          const Color(0xFF9CABBA).withOpacity(0.7),
                                          const Color(0xFF9CABBA).withOpacity(0.5),
                                        ],
                                ),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: profile['isOnline'] == true
                                      ? // ignore: deprecated_member_use
Colors.green.withOpacity(0.5)
                                      : const Color(0xFF9CABBA).withOpacity(0.3),
                                  width: 1,
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: profile['isOnline'] == true
                                          ? Colors.white
                                          : const Color(0xFF9CABBA),
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    profile['isOnline'] == true
                                        ? 'Online'
                                        : 'Offline',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: Colors.white,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      actions: isViewMode
          ? null
          : [
              Container(
                margin: const EdgeInsets.only(right: 16),
                child: IconButton(
                  icon: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF00ffff).withOpacity(0.1),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: const Color(0xFF00ffff).withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: const Icon(
                      Icons.settings,
                      color: Color(0xFF00ffff),
                      size: 20,
                    ),
                  ),
                  onPressed: () {
                    // Settings or other actions
                  },
                ),
              ),
            ],
    );
  }
}
