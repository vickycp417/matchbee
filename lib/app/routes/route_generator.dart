import 'package:flutter/material.dart';
import 'app_routes.dart';
import '../../features/auth/splash_screen.dart';
import '../../features/home/home_screen.dart';
import '../../features/profile/profile_screen.dart';
import '../../shared/widgets/navigation/main_app_scaffold.dart';

import '../../features/notifications/notification_history_screen.dart';
import '../../features/notifications/notification_settings_screen.dart';
import '../../features/matching/matches_screen.dart';
import '../../features/chat/chat_screen.dart';
import '../../shared/models/models.dart';

// Backdoor Love imports
import '../../features/backdoor/backdoor_setup_screen.dart';
import '../../features/backdoor/backdoor_privacy_screen.dart';

class RouteGenerator {
  static Route<dynamic> generateRoute(RouteSettings settings) {
    debugPrint('RouteGenerator: Generating route for ${settings.name}');
    switch (settings.name) {
      case AppRoutes.splash:
        return MaterialPageRoute(
          builder: (_) => const SplashScreen(),
          settings: settings,
        );

      case AppRoutes.mainApp:
        // Extract initial tab index from arguments if provided
        final int initialIndex = (settings.arguments as int?) ?? 0;
        return MaterialPageRoute(
          builder: (_) => MainAppScaffold(initialIndex: initialIndex),
          settings: settings,
        );

      case AppRoutes.home:
        return MaterialPageRoute(
          builder: (_) => const HomeScreen(),
          settings: settings,
        );

      case AppRoutes.profile:
        return MaterialPageRoute(
          builder: (_) => const ProfileScreen(),
          settings: settings,
        );

      case AppRoutes.profileView:
        if (settings.arguments is UserModel) {
          final UserModel user = settings.arguments as UserModel;
          return MaterialPageRoute(
            builder: (_) => ProfileScreen(viewUser: user),
            settings: settings,
          );
        } else {
          // Handle case where arguments are not UserModel
          return _errorRoute();
        }

      case AppRoutes.notifications:
        return MaterialPageRoute(
          builder: (_) => NotificationHistoryScreen(),
          settings: settings,
        );

      case '/notification-settings':
        return MaterialPageRoute(
          builder: (_) => NotificationSettingsScreen(),
          settings: settings,
        );

      case AppRoutes.matches:
        return MaterialPageRoute(
          builder: (_) => const MatchesScreen(),
          settings: settings,
        );

      case AppRoutes.chat:
        if (settings.arguments is Map<String, dynamic>) {
          final args = settings.arguments as Map<String, dynamic>;
          final ChatModel chat = args['chat'] as ChatModel;
          final UserModel otherUser = args['otherUser'] as UserModel;
          return MaterialPageRoute(
            builder: (_) => ChatScreen(chat: chat, otherUser: otherUser),
            settings: settings,
          );
        } else {
          return _errorRoute();
        }

      // Backdoor Love Routes
      case '/backdoor-setup':
        return MaterialPageRoute(
          builder: (_) => const BackdoorSetupScreen(),
          settings: settings,
        );

      case '/backdoor-privacy':
        return MaterialPageRoute(
          builder: (_) => const BackdoorPrivacyScreen(),
          settings: settings,
        );



      default:
        // Log unknown routes for debugging
        debugPrint('Unknown route: ${settings.name}');
        return _errorRoute();
    }
  }

  static Route<dynamic> _errorRoute() {
    return MaterialPageRoute(
      builder: (_) => Scaffold(
        appBar: AppBar(title: const Text('Error')),
        body: const Center(child: Text('Page not found')),
      ),
    );
  }
}
