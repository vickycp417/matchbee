import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/services/mode_service.dart';
import '../../core/theme/theme_manager.dart';

class ModeSelectionScreen extends StatefulWidget {
  const ModeSelectionScreen({super.key});

  @override
  State<ModeSelectionScreen> createState() => _ModeSelectionScreenState();
}

class _ModeSelectionScreenState extends State<ModeSelectionScreen> {
  final ModeService _modeService = ModeService();
  Map<String, dynamic>? _modesData;
  bool _isLoading = true;
  String? _currentActiveMode;

  final List<String> _availableModes = [
    'swipeSizzle',
    'ninja',
    'backdoor',
    'roam',
  ];

  @override
  void initState() {
    super.initState();
    _loadModes();
  }

  Future<void> _loadModes() async {
    setState(() => _isLoading = true);
    final data = await _modeService.getUserModes();
    print('_loadModes received data: $data');
    if (mounted) {
      setState(() {
        _modesData = data;
        _currentActiveMode = data?['currentActiveMode'];
        _isLoading = false;
      });
    }
  }

  Future<void> _toggleMode(String mode, bool enable) async {
    final result = await _modeService.toggleMode(mode, enable);
    if (result != null && result['success'] == true) {
      await _loadModes();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(result['message'] ?? 'Mode updated successfully'),
          ),
        );
      }
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Failed to update mode'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Future<void> _switchActiveMode(String mode) async {
    final result = await _modeService.switchActiveMode(mode);
    if (result != null && result['success'] == true) {
      await _loadModes(); // Reload to get updated data
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Switched to ${_modeService.getModeDisplayName(mode)}'),
          ),
        );
      }
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Failed to switch mode'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Dating Modes'),
        backgroundColor: themeManager.currentThemeData.scaffoldBackgroundColor,
        elevation: 0,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadModes,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  _buildCurrentModeCard(themeManager),
                  const SizedBox(height: 24),
                  Text(
                    'Available Modes',
                    style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: themeManager.currentThemeData.colorScheme.onSurface,
                    ),
                  ),
                  const SizedBox(height: 16),
                  ..._availableModes.map((mode) => _buildModeCard(mode, themeManager)),
                  
                  // Debug info (remove in production)
                  if (_modesData != null) ...[
                    const SizedBox(height: 24),
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.grey.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Debug Info:',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: themeManager.currentThemeData.colorScheme.onSurface,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Raw Data: ${_modesData.toString()}',
                            style: TextStyle(
                              fontSize: 12,
                              color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _buildCurrentModeCard(ThemeManager themeManager) {
    if (_currentActiveMode == null) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            themeManager.primaryColor,
            themeManager.primaryColor.withOpacity(0.8),
          ],
        ),
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: themeManager.primaryColor.withOpacity(0.3),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                _modeService.getModeIcon(_currentActiveMode!),
                style: const TextStyle(fontSize: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Current Active Mode',
                      style: TextStyle(
                        color: Colors.white70,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    Text(
                      _modeService.getModeDisplayName(_currentActiveMode!),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            _modeService.getModeDescription(_currentActiveMode!),
            style: const TextStyle(
              color: Colors.white70,
              fontSize: 14,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModeCard(String mode, ThemeManager themeManager) {
    print('Building mode card for: $mode');
    print('Modes data: ${_modesData?['modes']}');
    print('Setup completed: ${_modesData?['setupCompleted']}');
    
    final modes = _modesData?['modes'] as Map<String, dynamic>? ?? {};
    final isEnabled = modes[mode] == true;
    final isActive = _currentActiveMode == mode;
    final setupCompleted = _modesData?['setupCompleted'] as Map<String, dynamic>? ?? {};
    final needsSetup = isEnabled && setupCompleted[mode] != true;

    print('Mode: $mode, Enabled: $isEnabled, Active: $isActive, NeedsSetup: $needsSetup');

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: BoxDecoration(
        color: themeManager.currentThemeData.cardColor,
        borderRadius: BorderRadius.circular(16),
        border: isActive
            ? Border.all(color: themeManager.primaryColor, width: 2)
            : Border.all(color: Colors.grey.withOpacity(0.2), width: 1),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: isActive 
                        ? themeManager.primaryColor.withOpacity(0.2)
                        : Colors.grey.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    _modeService.getModeIcon(mode),
                    style: const TextStyle(fontSize: 20),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              _modeService.getModeDisplayName(mode),
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                                color: themeManager.currentThemeData.colorScheme.onSurface,
                              ),
                            ),
                          ),
                          if (isActive)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: themeManager.primaryColor,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Text(
                                'ACTIVE',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _modeService.getModeDescription(mode),
                        style: TextStyle(
                          fontSize: 14,
                          color: themeManager.currentThemeData.colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 8),
                      // Status indicator
                      Row(
                        children: [
                          Container(
                            width: 8,
                            height: 8,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: isEnabled 
                                  ? (setupCompleted[mode] == true ? Colors.green : Colors.orange)
                                  : Colors.grey,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            isEnabled 
                                ? (setupCompleted[mode] == true ? 'Ready' : 'Setup Required')
                                : 'Disabled',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w500,
                              color: isEnabled 
                                  ? (setupCompleted[mode] == true ? Colors.green : Colors.orange)
                                  : Colors.grey,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: isEnabled,
                  onChanged: (value) => _toggleMode(mode, value),
                  activeColor: themeManager.primaryColor,
                ),
              ],
            ),
            if (isEnabled) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  if (needsSetup)
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                        decoration: BoxDecoration(
                          color: Colors.orange.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: Colors.orange.withOpacity(0.3)),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.settings_outlined,
                              color: Colors.orange,
                              size: 18,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Complete Setup',
                              style: TextStyle(
                                color: Colors.orange,
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    Expanded(
                      child: ElevatedButton(
                        onPressed: isActive ? null : () => _switchActiveMode(mode),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: isActive 
                              ? themeManager.primaryColor.withOpacity(0.3)
                              : themeManager.primaryColor,
                          foregroundColor: isActive ? Colors.grey : Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8),
                          ),
                          elevation: isActive ? 0 : 2,
                        ),
                        child: Text(
                          isActive ? 'Currently Active' : 'Switch to This Mode',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: isActive ? Colors.grey[600] : Colors.white,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}