import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/theme_manager.dart';
import '../core/services/match/likes_notification_service.dart';
import 'routes/route_generator.dart';
import 'routes/app_routes.dart';

class MatchGPTApp extends StatelessWidget {
  const MatchGPTApp({super.key});

  // Global static instance that persists across hot reloads
  static LikesNotificationService? _globalLikesService;
  
  static LikesNotificationService get likesService {
    if (_globalLikesService == null || _globalLikesService!.isDisposed) {
      _globalLikesService = LikesNotificationService();
    }
    return _globalLikesService!;
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => ThemeManager()),
        ChangeNotifierProvider.value(value: likesService),
      ],
      child: Consumer<ThemeManager>(
        builder: (context, themeManager, _) {
          return MaterialApp(
            title: 'MatchGPT Dating App',
            theme: themeManager.currentThemeData,
            onGenerateRoute: RouteGenerator.generateRoute,
            initialRoute: AppRoutes.splash,
            debugShowCheckedModeBanner: false,
          );
        },
      ),
    );
  }
}
