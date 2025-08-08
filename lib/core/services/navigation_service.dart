import 'package:matchgpt/features/home/presentation/screens/home_screen.dart';
import 'package:matchgpt/features/onboarding/presentation/screens/hook_name_screen.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:flutter/material.dart';
import 'dart:developer' as developer;


class NavigationService {
  static void handleOtpVerificationNavigation({
    required BuildContext context,
    required int statusCode,
    required OtpVerificationResponse otpResponse,
    required String email,
  }) {
    developer.log('Navigation - Status: $statusCode, ProfileStatus: ${otpResponse.profileStatus}');

    if (statusCode == 201) {
      // New User (Status 201) - Always redirect to profile completion
      developer.log('New user detected - redirecting to onboarding');
      _navigateToOnboarding(context, otpResponse.token, email);
    } else if (statusCode == 200) {
      // Existing User (Status 200) - Check profileStatus
      switch (otpResponse.profileStatus) {
        case 'pending':
          developer.log('Existing user with pending profile - redirecting to onboarding');
          _navigateToOnboarding(context, otpResponse.token, email);
          break;
        case 'completed':
          developer.log('Existing user with completed profile - redirecting to home');
          _navigateToHome(context);
          break;
        default:
          // Fallback: check user data completeness
          if (otpResponse.user.hasCompleteProfile) {
            developer.log('Profile appears complete - redirecting to home');
            _navigateToHome(context);
          } else {
            developer.log('Profile incomplete - redirecting to onboarding');
            _navigateToOnboarding(context, otpResponse.token, email);
          }
      }
    }
  }

  static void _navigateToHome(BuildContext context) {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (_) => const HomeScreen()),
    );
  }

  static void _navigateToOnboarding(BuildContext context, String token, String? email) {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (_) => HookNameScreen(token: token, email: email),
      ),
    );
  }
}
