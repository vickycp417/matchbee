import 'package:flutter/material.dart';
import '../../app/routes/app_routes.dart';

class AppNavigation {
  /// Navigate to the main app with global bottom navigation
  /// [tabIndex] - which tab to open (0: Home, 1: Discovery, 2: Matches, 3: Messages, 4: Profile)
  static void navigateToMainApp(BuildContext context, {int tabIndex = 0}) {
    Navigator.pushNamedAndRemoveUntil(
      context,
      AppRoutes.mainApp,
      (route) => false,
      arguments: tabIndex,
    );
  }

  /// Navigate to a specific tab in the main app
  static void navigateToTab(BuildContext context, int tabIndex) {
    Navigator.pushNamedAndRemoveUntil(
      context,
      AppRoutes.mainApp,
      (route) => false,
      arguments: tabIndex,
    );
  }

  /// Navigate to home tab
  static void navigateToHome(BuildContext context) {
    navigateToTab(context, 0);
  }

  /// Navigate to discovery tab
  static void navigateToDiscovery(BuildContext context) {
    navigateToTab(context, 1);
  }

  /// Navigate to matches tab
  static void navigateToMatches(BuildContext context) {
    navigateToTab(context, 2);
  }

  /// Navigate to messages tab
  static void navigateToMessages(BuildContext context) {
    navigateToTab(context, 3);
  }

  /// Navigate to profile tab
  static void navigateToProfile(BuildContext context) {
    navigateToTab(context, 4);
  }
}

// Tab index constants for easy reference
class AppTabs {
  static const int home = 0;
  static const int discovery = 1;
  static const int matches = 2;
  static const int messages = 3;
  static const int profile = 4;
}