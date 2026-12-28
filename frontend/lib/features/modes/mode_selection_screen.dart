import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import '../../core/services/mode_service.dart';
import '../backdoor/backdoor_setup_screen.dart';
import '../ninja/ninja_setup_screen.dart';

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
    if (kDebugMode) {
      print('_loadModes received data: $data');
    }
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

  Future<void> _handleSetupMode(String mode) async {
    if (mode == 'backdoor') {
      final result = await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => const BackdoorSetupScreen(),
        ),
      );
      
      if (result == true) {
        // Setup completed successfully, reload modes and navigate to dashboard
        await _loadModes();
        // Note: Navigation to dashboard is now handled by the BackdoorSetupScreen itself
      }
    } else if (mode == 'ninja') {
      final result = await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => const NinjaSetupScreen(),
        ),
      );
      
      if (result == true) {
        // Setup completed successfully, reload modes and navigate to dashboard
        await _loadModes();
        // Note: Navigation to dashboard is now handled by the NinjaSetupScreen itself
      }
    } else {
      // Handle other mode setups
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${_modeService.getModeDisplayName(mode)} setup coming soon!'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF111418),
      extendBodyBehindAppBar: true,
      appBar: _buildModernAppBar(),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF111418),
              Color(0xFF1a1a2e),
              Color(0xFF111418),
            ],
            stops: [0.0, 0.5, 1.0],
          ),
        ),
        child: SafeArea(
          child: _isLoading
              ? _buildModernLoadingState()
              : RefreshIndicator(
                  onRefresh: _loadModes,
                  color: const Color(0xFFC84F6A),
                  backgroundColor: const Color(0xFF1a1a2e),
                  child: ListView(
                    padding: const EdgeInsets.all(20),
                    children: [
                      _buildModernCurrentModeCard(),
                      const SizedBox(height: 32),
                      _buildModernSectionHeader('Available Dating Modes'),
                      const SizedBox(height: 20),
                      ..._availableModes.map((mode) => _buildModernModeCard(mode)),
                      const SizedBox(height: 20),
                      _buildModernStatsCard(),
                    ],
                  ),
                ),
        ),
      ),
    );
  }

  PreferredSizeWidget _buildModernAppBar() {
    return AppBar(
      backgroundColor: Colors.transparent,
      elevation: 0,
      leading: IconButton(
        icon: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [
                const Color(0xFFC84F6A).withOpacity(0.2),
                const Color(0xFFC84F6A).withOpacity(0.1),
              ],
            ),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: const Color(0xFFC84F6A).withOpacity(0.3),
              width: 1,
            ),
          ),
          child: const Icon(
            Icons.arrow_back,
            color: Color(0xFFC84F6A),
            size: 20,
          ),
        ),
        onPressed: () => Navigator.pop(context),
      ),
      title: const Text(
        'Dating Modes',
        style: TextStyle(
          color: Color(0xFFC84F6A),
          fontSize: 24,
          fontWeight: FontWeight.w700,
        ),
      ),
      actions: [
        IconButton(
          icon: Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  const Color(0xFFC84F6A).withOpacity(0.2),
                  const Color(0xFFC84F6A).withOpacity(0.1),
                ],
              ),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: const Color(0xFFC84F6A).withOpacity(0.3),
                width: 1,
              ),
            ),
            child: const Icon(
              Icons.refresh,
              color: Color(0xFFC84F6A),
              size: 20,
            ),
          ),
          onPressed: _loadModes,
        ),
        const SizedBox(width: 16),
      ],
    );
  }

  Widget _buildModernLoadingState() {
    return Center(
      child: Container(
        padding: const EdgeInsets.all(40),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF1a1a2e).withOpacity(0.3),
              const Color(0xFF111418).withOpacity(0.3),
            ],
          ),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: const Color(0xFFC84F6A).withOpacity(0.3),
            width: 1,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFFC84F6A).withOpacity(0.2),
                    const Color(0xFFC84F6A).withOpacity(0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              child: const CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFC84F6A)),
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'Loading Dating Modes...',
              style: TextStyle(
                color: Color(0xFFC84F6A),
                fontSize: 18,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernSectionHeader(String title) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 4),
      child: Row(
        children: [
          Container(
            width: 4,
            height: 24,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0xFFC84F6A),
                  Color(0xFFC84F6A),
                ],
              ),
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 12),
          Text(
            title,
            style: const TextStyle(
              color: Color(0xFFC84F6A),
              fontSize: 20,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernCurrentModeCard() {
    if (_currentActiveMode == null) return const SizedBox.shrink();

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFFC84F6A).withOpacity(0.2),
            const Color(0xFFC84F6A).withOpacity(0.1),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.4),
          width: 2,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFC84F6A).withOpacity(0.2),
            blurRadius: 20,
            spreadRadius: 2,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFFC84F6A).withOpacity(0.3),
                        const Color(0xFFC84F6A).withOpacity(0.2),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Text(
                    _modeService.getModeIcon(_currentActiveMode!),
                    style: const TextStyle(fontSize: 32),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              const Color(0xFFC84F6A).withOpacity(0.3),
                              const Color(0xFFC84F6A).withOpacity(0.2),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Text(
                          'CURRENTLY ACTIVE',
                          style: TextStyle(
                            color: Color(0xFFC84F6A),
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.2,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _modeService.getModeDisplayName(_currentActiveMode!),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFC84F6A).withOpacity(0.2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.verified,
                    color: Color(0xFFC84F6A),
                    size: 24,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    const Color(0xFF1a1a2e).withOpacity(0.3),
                    const Color(0xFF111418).withOpacity(0.3),
                  ],
                ),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFFC84F6A).withOpacity(0.2),
                  width: 1,
                ),
              ),
              child: Text(
                _modeService.getModeDescription(_currentActiveMode!),
                style: const TextStyle(
                  color: Color(0xFF9CABBA),
                  fontSize: 14,
                  height: 1.4,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernModeCard(String mode) {
    if (kDebugMode) {
      print('Building modern mode card for: $mode');
      print('Modes data: ${_modesData?['modes']}');
      print('Setup completed: ${_modesData?['setupCompleted']}');
    }
    
    final modes = _modesData?['modes'] as Map<String, dynamic>? ?? {};
    final isEnabled = modes[mode] == true;
    final isActive = _currentActiveMode == mode;
    final setupCompleted = _modesData?['setupCompleted'] as Map<String, dynamic>? ?? {};
    final needsSetup = isEnabled && setupCompleted[mode] != true;

    if (kDebugMode) {
      print('Mode: $mode, Enabled: $isEnabled, Active: $isActive, NeedsSetup: $needsSetup');
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: isActive
              ? [
                  const Color(0xFFC84F6A).withOpacity(0.2),
                  const Color(0xFFC84F6A).withOpacity(0.1),
                ]
              : [
                  const Color(0xFF1a1a2e).withOpacity(0.3),
                  const Color(0xFF111418).withOpacity(0.3),
                ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: isActive
              ? const Color(0xFFC84F6A).withOpacity(0.6)
              : const Color(0xFFC84F6A).withOpacity(0.2),
          width: isActive ? 2 : 1,
        ),
        boxShadow: [
          if (isActive)
            BoxShadow(
              color: const Color(0xFFC84F6A).withOpacity(0.2),
              blurRadius: 20,
              spreadRadius: 2,
              offset: const Offset(0, 8),
            ),
          BoxShadow(
            color: const Color(0xFF000000).withOpacity(0.1),
            blurRadius: 10,
            spreadRadius: 0,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: isActive
                          ? [
                              const Color(0xFFC84F6A).withOpacity(0.3),
                              const Color(0xFFC84F6A).withOpacity(0.2),
                            ]
                          : [
                              const Color(0xFF1a1a2e).withOpacity(0.5),
                              const Color(0xFF111418).withOpacity(0.5),
                            ],
                    ),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isActive
                          ? const Color(0xFFC84F6A).withOpacity(0.4)
                          : const Color(0xFFC84F6A).withOpacity(0.2),
                      width: 1,
                    ),
                  ),
                  child: Text(
                    _modeService.getModeIcon(mode),
                    style: const TextStyle(fontSize: 24),
                  ),
                ),
                const SizedBox(width: 16),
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
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                                color: isActive
                                    ? const Color(0xFFC84F6A)
                                    : Colors.white,
                              ),
                            ),
                          ),
                          if (isActive)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    const Color(0xFFC84F6A),
                                    const Color(0xFFC84F6A).withOpacity(0.8),
                                  ],
                                ),
                                borderRadius: BorderRadius.circular(16),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFFC84F6A).withOpacity(0.3),
                                    blurRadius: 8,
                                    spreadRadius: 1,
                                  ),
                                ],
                              ),
                              child: const Text(
                                'ACTIVE',
                                style: TextStyle(
                                  color: Color(0xFF111418),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 1.2,
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _modeService.getModeDescription(mode),
                        style: const TextStyle(
                          fontSize: 14,
                          color: Color(0xFF9CABBA),
                          height: 1.4,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF1a1a2e).withOpacity(0.5),
                        const Color(0xFF111418).withOpacity(0.5),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: const Color(0xFFC84F6A).withOpacity(0.3),
                      width: 1,
                    ),
                  ),
                  child: Transform.scale(
                    scale: 0.9,
                    child: Switch(
                      value: isEnabled,
                      onChanged: (value) => _toggleMode(mode, value),
                      activeColor: const Color(0xFFC84F6A),
                      activeTrackColor: const Color(0xFFC84F6A).withOpacity(0.3),
                      inactiveThumbColor: const Color(0xFF9CABBA),
                      inactiveTrackColor: const Color(0xFF1a1a2e),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            // Status indicator
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: isEnabled 
                        ? (setupCompleted[mode] == true ? const Color(0xFFC84F6A) : Colors.orange)
                        : const Color(0xFF9CABBA),
                    boxShadow: [
                      if (isEnabled && setupCompleted[mode] == true)
                        BoxShadow(
                          color: const Color(0xFFC84F6A).withOpacity(0.5),
                          blurRadius: 8,
                          spreadRadius: 2,
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Text(
                  isEnabled 
                      ? (setupCompleted[mode] == true ? 'Ready to Use' : 'Setup Required')
                      : 'Disabled',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: isEnabled 
                        ? (setupCompleted[mode] == true ? const Color(0xFFC84F6A) : Colors.orange)
                        : const Color(0xFF9CABBA),
                  ),
                ),
              ],
            ),
            if (isEnabled) ...[
              const SizedBox(height: 20),
              if (needsSetup)
                _buildSetupButton(mode)
              else
                _buildActivateButton(mode, isActive),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildSetupButton(String mode) {
    return GestureDetector(
      onTap: () => _handleSetupMode(mode),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 20),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: [
              // ignore: deprecated_member_use
Colors.orange.withOpacity(0.8),
              // ignore: deprecated_member_use
Colors.orange.withOpacity(0.6),
            ],
          ),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.6),
            width: 1,
          ),
          boxShadow: [
            BoxShadow(
              color: // ignore: deprecated_member_use
Colors.orange.withOpacity(0.3),
              blurRadius: 12,
              spreadRadius: 1,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.settings_outlined,
              color: Colors.white,
              size: 20,
            ),
            const SizedBox(width: 12),
            const Text(
              'Complete Setup',
              style: TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActivateButton(String mode, bool isActive) {
    return GestureDetector(
      onTap: isActive ? null : () => _switchActiveMode(mode),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 300),
        padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 20),
        decoration: BoxDecoration(
          gradient: isActive
              ? LinearGradient(
                  colors: [
                    const Color(0xFFC84F6A).withOpacity(0.3),
                    const Color(0xFFC84F6A).withOpacity(0.2),
                  ],
                )
              : LinearGradient(
                  colors: [
                    const Color(0xFFC84F6A),
                    const Color(0xFFC84F6A).withOpacity(0.8),
                  ],
                ),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: const Color(0xFFC84F6A).withOpacity(isActive ? 0.4 : 0.8),
            width: 1,
          ),
          boxShadow: isActive
              ? []
              : [
                  BoxShadow(
                    color: const Color(0xFFC84F6A).withOpacity(0.3),
                    blurRadius: 12,
                    spreadRadius: 1,
                    offset: const Offset(0, 4),
                  ),
                ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              isActive ? Icons.check_circle : Icons.play_arrow,
              color: isActive ? const Color(0xFFC84F6A) : const Color(0xFF111418),
              size: 20,
            ),
            const SizedBox(width: 12),
            Text(
              isActive ? 'Currently Active' : 'Switch to This Mode',
              style: TextStyle(
                color: isActive ? const Color(0xFFC84F6A) : const Color(0xFF111418),
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildModernStatsCard() {
    final modes = _modesData?['modes'] as Map<String, dynamic>? ?? {};
    final enabledCount = modes.values.where((enabled) => enabled == true).length;
    final setupCompleted = _modesData?['setupCompleted'] as Map<String, dynamic>? ?? {};
    final readyCount = setupCompleted.values.where((ready) => ready == true).length;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            const Color(0xFF1a1a2e).withOpacity(0.3),
            const Color(0xFF111418).withOpacity(0.3),
          ],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: const Color(0xFFC84F6A).withOpacity(0.2),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFFC84F6A).withOpacity(0.2),
                      const Color(0xFFC84F6A).withOpacity(0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.analytics_outlined,
                  color: Color(0xFFC84F6A),
                  size: 20,
                ),
              ),
              const SizedBox(width: 12),
              const Text(
                'Dating Modes Overview',
                style: TextStyle(
                  color: Color(0xFFC84F6A),
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: _buildStatItem('Enabled', enabledCount.toString(), '${_availableModes.length}'),
              ),
              Container(
                width: 1,
                height: 40,
                color: const Color(0xFFC84F6A).withOpacity(0.2),
              ),
              Expanded(
                child: _buildStatItem('Ready', readyCount.toString(), enabledCount.toString()),
              ),
              Container(
                width: 1,
                height: 40,
                color: const Color(0xFFC84F6A).withOpacity(0.2),
              ),
              Expanded(
                child: _buildStatItem('Active', _currentActiveMode != null ? '1' : '0', '1'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatItem(String label, String value, String total) {
    return Column(
      children: [
        Text(
          '$value/$total',
          style: const TextStyle(
            color: Color(0xFFC84F6A),
            fontSize: 18,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF9CABBA),
            fontSize: 12,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}