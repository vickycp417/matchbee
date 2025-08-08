import 'package:matchgpt/features/onboarding/presentation/screens/onboarding_flow.dart';
import 'package:flutter/material.dart';

class HookNameScreen extends StatelessWidget {
  final String token;
  final String? email;
  const HookNameScreen({required this.token, this.email, super.key});

  @override
  Widget build(BuildContext context) {
    return OnboardingFlow(token: token, email: email);
  }
}
