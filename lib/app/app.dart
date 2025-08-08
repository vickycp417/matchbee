import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/theme_manager.dart';
// import '../features/notifications/data/services/firebase_notification_service.dart';
import 'routes/route_generator.dart';
import 'routes/app_routes.dart';

class MatchGPTApp extends StatelessWidget {
  const MatchGPTApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => ThemeManager(),
      child: Consumer<ThemeManager>(
        builder: (context, themeManager, _) {
          return MaterialApp(
            title: 'MatchGPT Dating App',
            theme: themeManager.currentThemeData,
            // navigatorKey: FirebaseNotificationService.navigatorKey, // TODO: Enable when Firebase is configured
            onGenerateRoute: RouteGenerator.generateRoute,
            initialRoute: AppRoutes.splash,
            debugShowCheckedModeBanner: false,
          );
        },
      ),
    );
  }
}
