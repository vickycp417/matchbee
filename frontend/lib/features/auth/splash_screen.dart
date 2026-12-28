import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/features/home/home_screen.dart';
import 'package:matchgpt/core/services/notification/notification_service.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:flutter/foundation.dart';
import 'email_input_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  late AnimationController _fadeController;
  late AnimationController _scaleController;
  late Animation<double> _fadeAnimation;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();

    _fadeController = AnimationController(
      duration: const Duration(milliseconds: 1500),
      vsync: this,
    );

    _scaleController = AnimationController(
      duration: const Duration(milliseconds: 1000),
      vsync: this,
    );

    _fadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _fadeController, curve: Curves.easeInOut),
    );

    _scaleAnimation = Tween<double>(begin: 0.8, end: 1.0).animate(
      CurvedAnimation(parent: _scaleController, curve: Curves.elasticOut),
    );

    _fadeController.forward();
    _scaleController.forward();

    _navigateAfterDelay();
  }

  Future<void> _navigateAfterDelay() async {
    await Future.delayed(const Duration(seconds: 3));

    if (!mounted) return;

    try {
      final tokenManager = TokenManager();

      // Check if user is fully authenticated
      final isAuthenticated = await tokenManager.isUserAuthenticated();
      final tokenInfo = await tokenManager.getTokenInfo();

      if (kDebugMode) {
        print('Splash Debug - Authenticated: $isAuthenticated');
      }
      if (kDebugMode) {
        print('Splash Debug - Token Info: $tokenInfo');
      }

      if (isAuthenticated) {
        // Register FCM token for authenticated user
        try {
          final notificationService = NotificationService();
          await notificationService.registerFCMToken();
          if (kDebugMode) {
            print('FCM token registration completed');
          }
        } catch (e) {
          if (kDebugMode) {
            print('FCM token registration failed: $e');
          }
        }

        // User is fully authenticated and onboarded, go to home
        if (mounted) {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(builder: (_) => const HomeScreen()),
          );
        }
      } else {
        // Not authenticated or incomplete profile, go to login
        if (mounted) {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(builder: (_) => const EmailInputScreen()),
          );
        }
      }
    } catch (e) {
      if (kDebugMode) {
        print('Splash error: $e');
      }
      // If there's an error, navigate to login
      if (mounted) {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => const EmailInputScreen()),
        );
      }
    }
  }

  @override
  void dispose() {
    _fadeController.dispose();
    _scaleController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<ThemeManager>(
      builder: (context, themeManager, child) {
        return Scaffold(
          backgroundColor: themeManager.backgroundColor,
          body: Center(
            child: FadeTransition(
              opacity: _fadeAnimation,
              child: ScaleTransition(
                scale: _scaleAnimation,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Container(
                      width: 176,
                      height: 176,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: themeManager.primaryColor.withValues(
                          alpha: 0.08,
                        ),
                        border: Border.all(
                          color: themeManager.primaryColor.withValues(
                            alpha: 0.16,
                          ),
                        ),
                      ),
                    ),
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.favorite_rounded,
                          size: 38,
                          color: themeManager.primaryColor,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'MatchBee',
                          style: Theme.of(
                            context,
                          ).textTheme.headlineMedium?.copyWith(
                            color: themeManager.textColor,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'A little closer to your person',
                          style: Theme.of(
                            context,
                          ).textTheme.bodySmall?.copyWith(
                            color:
                                themeManager
                                    .currentThemeData
                                    .colorScheme
                                    .onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
