import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/theme/theme_manager.dart';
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
            onGenerateRoute: RouteGenerator.generateRoute,
            initialRoute: AppRoutes.splash,
            debugShowCheckedModeBanner: false,
          );
        },
      ),
    );
  }
}
