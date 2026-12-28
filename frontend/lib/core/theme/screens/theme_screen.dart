import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../theme/theme_manager.dart';

class ThemeScreen extends StatelessWidget {
  const ThemeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Appearance'),
        backgroundColor: themeManager.backgroundColor,
        elevation: 0,
      ),
      body: Column(
        children: [
          // Dark/Light Mode Toggle
          Container(
            margin: const EdgeInsets.all(16),
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: themeManager.cardColor,
                  borderRadius: BorderRadius.circular(24),
              border: Border.all(
                color: themeManager.primaryColor.withValues(alpha: 0.2),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Dark Mode',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w500,
                    color: themeManager.textColor,
                  ),
                ),
                Switch(
                  value: themeManager.isDarkMode,
                  onChanged: (value) => themeManager.setBrightness(value),
                  activeColor: themeManager.primaryColor,
                ),
              ],
            ),
          ),

          Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'YOUR MATCHBEE PALETTE',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                  letterSpacing: 1.1,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),

          // Theme Selection
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: themeManager.availableThemes.length,
              itemBuilder: (context, index) {
                final themeType = themeManager.availableThemes[index];
                final themeInfo = themeManager.getThemeInfo(themeType);
                final isSelected = themeManager.currentTheme == themeType;

                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(
                      color:
                          isSelected
                              ? themeManager.primaryColor
                              : themeManager.primaryColor.withValues(
                                alpha: 0.2,
                              ),
                      width: isSelected ? 2 : 1,
                    ),
                  ),
                  child: Material(
                    color: Colors.transparent,
                    borderRadius: BorderRadius.circular(24),
                    clipBehavior: Clip.antiAlias,
                    child: ListTile(
                      contentPadding: const EdgeInsets.all(16),
                      title: Text(
                        'Warm Rose',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: themeManager.textColor,
                        ),
                      ),
                      subtitle: Row(
                        children: [
                          _buildColorCircle(themeInfo['lightPrimary']),
                          const SizedBox(width: 8),
                          _buildColorCircle(themeInfo['lightSecondary']),
                          const SizedBox(width: 16),
                          _buildColorCircle(themeInfo['darkPrimary']),
                          const SizedBox(width: 8),
                          _buildColorCircle(themeInfo['darkSecondary']),
                        ],
                      ),
                      trailing:
                          isSelected
                              ? Icon(
                                Icons.check_circle,
                                color: themeManager.primaryColor,
                              )
                              : null,
                      onTap: () => themeManager.setTheme(themeType),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildColorCircle(Color color) {
    return Container(
      width: 24,
      height: 24,
      decoration: BoxDecoration(
        color: color,
        shape: BoxShape.circle,
        border: Border.all(color: Colors.grey.withValues(alpha: 0.3)),
      ),
    );
  }
}
