import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:matchgpt/core/core.dart';
import '../constants/app_constants.dart';
import 'token_manager.dart';

class ModeService {
  static final ModeService _instance = ModeService._internal();
  factory ModeService() => _instance;
  ModeService._internal();

  final TokenManager _tokenManager = TokenManager();

  // Get user's current modes
  Future<Map<String, dynamic>?> getUserModes() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().get(
        '/api/modes',
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('getUserModes Response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        print('getUserModes Data: $data');
        return data['data'];
      }
      return null;
    } catch (e) {
      print('Error fetching user modes: $e');
      return null;
    }
  }

  // Toggle mode on/off
  Future<Map<String, dynamic>?> toggleMode(String mode, bool enable) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().patch(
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

      print('toggleMode Response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        print('toggleMode Data: $data');
        return data;
      }
      return null;
    } catch (e) {
      print('Error toggling mode: $e');
      return null;
    }
  }

  // Switch active mode
  Future<Map<String, dynamic>?> switchActiveMode(String mode) async {
    try {
      final token = await TokenManager().getValidToken();
      if (token == null) return null;

      final response = await ApiService().patch(
        '/api/modes/switch',
        {
          'mode': mode,
        },
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
      );

      print('switchActiveMode Response [${response.statusCode}]: ${response.body}');

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        print('switchActiveMode Data: $data');
        return data;
      }
      return null;
    } catch (e) {
      print('Error switching mode: $e');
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