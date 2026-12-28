import 'dart:developer' as developer;

import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/core/services/auth/auth_api_service.dart';
import 'package:matchgpt/core/services/auth/google_auth_service.dart';
import 'package:matchgpt/core/services/notification/notification_service.dart';
import 'package:matchgpt/shared/models/models.dart';
import 'package:matchgpt/shared/widgets/custom_button.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:matchgpt/features/home/home_screen.dart';



class EmailInputScreen extends StatefulWidget {
  const EmailInputScreen({super.key});

  @override
  State<EmailInputScreen> createState() => _EmailInputScreenState();
}

class _EmailInputScreenState extends State<EmailInputScreen> {
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _otpController = TextEditingController();
  final _formKey = GlobalKey<FormState>();
  bool _otpSent = false;
  bool _canResend = false;
  int _secondsLeft = 30;
  String? _email;
  bool _timerRunning = false;
  bool _isLoading = false;
  bool _isGoogleLoading = false;

  @override
  void dispose() {
    _timerRunning = false; // Stop timer when widget is disposed
    _emailController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _startTimer() {
    if (_timerRunning) return;
    _timerRunning = true;
    setState(() {
      _secondsLeft = 30;
      _canResend = false;
    });

    // Use a more efficient timer approach
    _runTimer();
  }

  void _runTimer() async {
    while (_timerRunning && _secondsLeft > 0) {
      await Future.delayed(const Duration(seconds: 1));
      if (!mounted) return; // Check if widget is still mounted

      if (_secondsLeft > 1) {
        setState(() => _secondsLeft--);
      } else {
        setState(() {
          _canResend = true;
          _timerRunning = false;
        });
        break;
      }
    }
  }

  Future<void> _handleContinue() async {
    if (_formKey.currentState!.validate()) {
      setState(() => _isLoading = true);
      _email = _emailController.text;

      try {
        final response = await ApiService().post('/api/auth/getin', {
          'email': _email,
        });

        if (response.statusCode == 200) {
          setState(() {
            _otpSent = true;
            _isLoading = false;
          });
          _startTimer();
        } else {
          setState(() => _isLoading = false);
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Failed to send OTP. Please try again.'),
            ),
          );
        }
      } catch (e) {
        setState(() => _isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Network error. Please try again.')),
        );
      }
    }
  }

  Future<void> _handleResend() async {
    if (_email != null) {
      final response = await ApiService().post('/api/auth/getin', {
        'email': _email,
      });
      if (response.statusCode == 200) {
        _startTimer();
      }
    }
  }

  Future<void> _handleVerifyOtp() async {
    final otp = _otpController.text;
    if (_email != null && otp.isNotEmpty) {
      setState(() => _isLoading = true);

      try {
        // Use AuthApiService to handle encrypted responses properly
        final responseData = await AuthApiService().verifyOTP(_email!, otp);

        if (!mounted) return;

        // Handle successful verification
        if (responseData['success'] == true) {
          try {
            // Ensure proper type casting for the response data
            final responseMap = Map<String, dynamic>.from(responseData);
            final otpResponse = OtpVerificationResponse.fromJson(responseMap);

            developer.log('OTP Verification - Success: ${responseData['success']}, ProfileStatus: ${otpResponse.profileStatus}');

            // Store auth data
            print('💾 STORING AUTH DATA:');
            print('💾 Token: ${otpResponse.token}');
            print('💾 User ID: ${otpResponse.user.id}');
            print('💾 Profile Status: ${otpResponse.profileStatus}');
            print('💾 User Profile Status: ${otpResponse.user.profileStatus}');
            
            await TokenManager().storeAuthData(
              token: otpResponse.token,
              userId: otpResponse.user.id,
              userData: otpResponse.user.toJson(),
              email: _email!,
            );
            
            print('✅ AUTH DATA STORED SUCCESSFULLY');

            // Register FCM token after successful authentication
            try {
              final notificationService = NotificationService();
              await notificationService.registerFCMToken();
              developer.log('FCM token registered successfully after login');
            } catch (e) {
              developer.log('FCM token registration failed: $e');
            }

            if (!mounted) return;

            // Use navigation service to handle routing
            NavigationService.handleOtpVerificationNavigation(
              context: context,
              statusCode: 200, // Success status for decrypted response
              otpResponse: otpResponse,
              email: _email!,
            );
          } catch (e) {
            developer.log('Error parsing OTP response: $e');
            setState(() => _isLoading = false);
            if (mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Error parsing response. Please try again.')),
              );
            }
          }
        } else {
          setState(() => _isLoading = false);
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('OTP verification failed.')),
            );
          }
        }
      } catch (e) {
        developer.log('Network error during OTP verification: $e');
        setState(() => _isLoading = false);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Network error. Please try again.')),
          );
        }
      }
    }
  }

  Future<void> _handleGoogleSignIn() async {
    setState(() => _isGoogleLoading = true);

    try {
      final googleAuthService = GoogleAuthService();
      final result = await googleAuthService.signInWithGoogle();

      if (!mounted) return;

      if (result != null) {
        // Parse the response similar to OTP verification
        final otpResponse = OtpVerificationResponse.fromJson(result);

        // Store auth data
        await TokenManager().storeAuthData(
          token: otpResponse.token,
          userId: otpResponse.user.id,
          userData: otpResponse.user.toJson(),
          email: otpResponse.user.email,
        );

        // Register FCM token after successful authentication
        try {
          final notificationService = NotificationService();
          await notificationService.registerFCMToken();
          developer.log('FCM token registered successfully after Google login');
        } catch (e) {
          developer.log('FCM token registration failed: $e');
        }

        if (!mounted) return;

        // Navigate based on profile status
        NavigationService.handleOtpVerificationNavigation(
          context: context,
          statusCode: 200, // Assume success for Google login
          otpResponse: otpResponse,
          email: otpResponse.user.email,
        );
      }
    } catch (e) {
      developer.log('Google Sign-In error: $e');
      if (mounted) {
        final message = e is StateError
            ? e.message.toString()
            : 'Google Sign-In failed. Please try again.';
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(message),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isGoogleLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Scaffold(
      backgroundColor: themeManager.backgroundColor,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: MediaQuery.of(context).size.height - 
                          MediaQuery.of(context).padding.top - 
                          MediaQuery.of(context).padding.bottom - 48, // 24 padding * 2
              ),
              child: IntrinsicHeight(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const SizedBox(height: 40), // Reduced from 60
                    Text(
                      'Enter your\nemail address',
                      style: TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.bold,
                        color: themeManager.textColor,
                      ),
                    ),
                const SizedBox(height: 16),
                Text(
                  _otpSent
                      ? 'Enter the OTP sent to your email'
                      : 'We\'ll send you a verification code',
                  style: TextStyle(
                    fontSize: 16,
                    color: themeManager.textColor.withValues(alpha: 0.7),
                  ),
                ),
                const SizedBox(height: 48),
                TextFormField(
                  controller: _emailController,
                  keyboardType: TextInputType.emailAddress,
                  readOnly: _otpSent,
                  decoration: InputDecoration(
                    labelText: 'Email Address',
                    hintText: 'example@email.com',
                    prefixIcon: const Icon(Icons.email),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: BorderSide(
                        color: themeManager.primaryColor,
                        width: 2,
                      ),
                    ),
                  ),
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Please enter your email';
                    }
                    if (!RegExp(r'^[^@]+@[^@]+\.[^@]+').hasMatch(value)) {
                      return 'Please enter a valid email address';
                    }
                    return null;
                  },
                ),
                if (_otpSent) ...[
                  const SizedBox(height: 24),
                  TextFormField(
                    controller: _otpController,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(
                      labelText: 'Enter OTP',
                      prefixIcon: const Icon(Icons.lock),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide(
                          color: themeManager.primaryColor,
                          width: 2,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        _canResend
                            ? 'Didn\'t receive OTP?'
                            : 'Resend in $_secondsLeft sec',
                        style: TextStyle(
                          color: themeManager.textColor.withValues(alpha: 0.7),
                        ),
                      ),
                      if (_canResend)
                        TextButton(
                          onPressed: _handleResend,
                          child: const Text('Resend'),
                        ),
                    ],
                  ),
                ],
                const Spacer(),
                
                // Google Sign-In Button
                if (!_otpSent) ...[
                  CustomButton(
                    text: 'Continue with Google',
                    isLoading: _isGoogleLoading,
                    onPressed: _handleGoogleSignIn,
                    backgroundColor: Colors.white,
                    textColor: Colors.black87,
                    iconWidget: Image.asset(
                      'assets/images/google_logo.png',
                      height: 20,
                      width: 20,
                      errorBuilder: (context, error, stackTrace) => 
                        const Icon(Icons.login, color: Colors.black87),
                    ),
                  ),
                  const SizedBox(height: 16),
                  
                  // Divider
                  Row(
                    children: [
                      Expanded(
                        child: Divider(
                          color: themeManager.textColor.withValues(alpha: 0.3),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        child: Text(
                          'or',
                          style: TextStyle(
                            color: themeManager.textColor.withValues(alpha: 0.6),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Divider(
                          color: themeManager.textColor.withValues(alpha: 0.3),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                ],
                
                CustomButton(
                  text: _otpSent ? 'Verify OTP' : 'Continue with Email',
                  isLoading: _isLoading,
                  onPressed: _otpSent ? _handleVerifyOtp : _handleContinue,
                ),
                const SizedBox(height: 16),
                Center(
                  child: TextButton(
                    onPressed: () {
                      Navigator.pushReplacement(
                        context,
                        MaterialPageRoute(builder: (_) => const HomeScreen()),
                      );
                    },
                    child: Text(
                      'Skip for now',
                      style: TextStyle(
                        color: themeManager.textColor.withValues(alpha: 0.6),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 20), // Reduced from 24
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
