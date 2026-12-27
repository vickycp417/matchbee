import 'package:matchgpt/core/core.dart';

class ModeService {
  static final ModeService _instance = ModeService._internal();
  factory ModeService() => _instance;
  ModeService._internal();

  // Get user's current modes
  Future<Map<String, dynamic>?> getUserModes() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      // Use getDecrypted to automatically handle encrypted responses
      final processedData = await ApiService().getDecrypted(
        '/api/modes',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      return processedData['data'];
    } catch (e) {
      print('❌ Error in getUserModes: $e');
      return null;
    }
  }

  // Toggle mode on/off
  Future<Map<String, dynamic>?> toggleMode(String mode, bool enable) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      // Use patchDecrypted to handle potential encrypted responses
      final data = await ApiService().patchDecrypted(
        '/api/modes/toggle',
        {
          'mode': mode,
          'enable': enable,
        },
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      return data;
    } catch (e) {
      print('❌ Error in toggleMode: $e');
      return null;
    }
  }

  // Switch active mode
  Future<Map<String, dynamic>?> switchActiveMode(String mode) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      // Use patchDecrypted to handle potential encrypted responses
      final data = await ApiService().patchDecrypted(
        '/api/modes/switch',
        {
          'mode': mode,
        },
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      return data;
    } catch (e) {
      print('❌ Error in switchActiveMode: $e');
      return null;
    }
  }

  // Helper method to get mode display name
  String getModeDisplayName(String mode) {
    switch (mode) {
      case 'swipeSizzle':
        return 'Traditional Dating (Swipe Sizzle)';
      case 'ninja':
        return 'Ninja Mode (Anonymous Dating)';
      case 'backdoor':
        return 'Backdoor Love (Adult/Discreet)';
      case 'roam':
        return 'Roam Mode (Social Companions)';
      default:
        return mode;
    }
  }

  // Helper method to get mode icon
  String getModeIcon(String mode) {
    switch (mode) {
      case 'swipeSizzle':
        return '💕';
      case 'ninja':
        return '🥷';
      case 'backdoor':
        return '🔒';
      case 'roam':
        return '🌍';
      default:
        return '❓';
    }
  }

  // Helper method to get mode description
  String getModeDescription(String mode) {
    switch (mode) {
      case 'swipeSizzle':
        return 'Classic dating experience with swipe gestures';
      case 'ninja':
        return 'Date anonymously until you both match';
      case 'backdoor':
        return 'Discreet connections for adult encounters';
      case 'roam':
        return 'Find social companions and activity partners';
      default:
        return '';
    }
  }
}