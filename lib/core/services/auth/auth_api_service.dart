import 'package:matchgpt/core/core.dart';
import '../gamification/gamification_integration_service.dart';

/// Authentication API service for dating app
class AuthApiService {
  static final AuthApiService _instance = AuthApiService._internal();
  factory AuthApiService() => _instance;
  AuthApiService._internal();

  final ApiService _apiService = ApiService();
  final GamificationIntegrationService _gamificationIntegration =
      GamificationIntegrationService();

  // ==================== AUTHENTICATION ====================

  /// User Registration - POST /api/auth/register
  /// Implements encrypted request/response as per auth_encryption.md
  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    required String name,
    String? phone,
  }) async {
    print('🔐 REGISTER: Sending encrypted request to /api/auth/register');
    
    final result = await _apiService.postDecrypted('/api/auth/register', {
      'email': email,
      'password': password,
      'name': name,
      if (phone != null) 'phone': phone,
    });

    // Check for successful registration
    if (result['success'] == true) {
      final data = result['data'] as Map<String, dynamic>?;
      if (data != null) {
        print('🎉 REGISTRATION SUCCESS - User ID: ${data['userId']}');
        print('📧 Verification required: ${data['verificationRequired']}');
      }
    }

    return result;
  }

  /// User Login (Get In) - POST /api/auth/getin
  /// Implements encrypted request/response as per auth_encryption.md
  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
  }) async {
    print('🔐 LOGIN: Sending encrypted request to /api/auth/getin');
    
    final result = await _apiService.postDecrypted('/api/auth/getin', {
      'email': email,
      'password': password,
    });

    // Check for successful login
    if (result['success'] == true) {
      final data = result['data'] as Map<String, dynamic>?;
      if (data != null) {
        print('🎉 LOGIN SUCCESS - Access Token: ${data['accessToken'] != null ? 'Present' : 'Missing'}');
        print('👤 User: ${data['user']?['name']} (${data['user']?['email']})');
        print('⏰ Expires in: ${data['expiresIn']} seconds');
        
        // Award gamification points for successful login
        try {
          await _gamificationIntegration.onUserLogin(loginMethod: 'password');
        } catch (e) {
          print('Gamification error in login: $e');
        }
      }
    }

    return result;
  }

  /// Send OTP to email for login (legacy method - now calls login)
  @Deprecated('Use login() method instead')
  Future<Map<String, dynamic>> sendOTP(String email) async {
    // This is now deprecated as per the documentation
    // The backend expects email + password for /api/auth/getin
    throw Exception('sendOTP is deprecated. Use login() with email and password instead.');
  }

  /// OTP Verification - POST /api/auth/otp/verify
  /// Implements encrypted request/response as per auth_encryption.md
  Future<Map<String, dynamic>> verifyOTP(String email, String otp) async {
    print('🔐 OTP VERIFY: Sending encrypted request to /api/auth/otp/verify');
    
    final result = await _apiService.postDecrypted('/api/auth/otp/verify', {
      'email': email,
      'otp': otp,
    });

    print('🔍 OTP VERIFICATION RESULT: $result');
    
    // Check for decryption failures
    if (result['_decryption_failed'] == true) {
      print('⚠️  DECRYPTION FAILED - Response is still encrypted');
      return {
        'success': false,
        'error': {
          'code': 'ENC_001',
          'message': 'Request processing failed',
          'timestamp': DateTime.now().millisecondsSinceEpoch,
        },
      };
    }
    
    // Check for successful verification with proper response structure
    if (result['success'] == true) {
      final data = result['data'] as Map<String, dynamic>?;
      if (data != null) {
        print('🎉 OTP VERIFIED - Access Token: ${data['accessToken'] != null ? 'Present' : 'Missing'}');
        print('👤 User: ${data['user']?['name']} (${data['user']?['email']})');
        print('✅ Verified: ${data['user']?['verified']}');
        print('⏰ Expires in: ${data['expiresIn']} seconds');
        
        // Award gamification points for successful login
        try {
          await _gamificationIntegration.onUserLogin(loginMethod: 'otp');
        } catch (e) {
          print('Gamification error in verifyOTP: $e');
        }
      }
    }

    return result;
  }

  /// Token Refresh - POST /api/auth/refresh
  /// Implements encrypted request/response as per auth_encryption.md
  Future<Map<String, dynamic>> refreshToken(String refreshToken) async {
    print('🔐 REFRESH TOKEN: Sending encrypted request to /api/auth/refresh');
    
    final result = await _apiService.postDecrypted('/api/auth/refresh', {
      'refreshToken': refreshToken,
    });

    // Check for successful token refresh
    if (result['success'] == true) {
      final data = result['data'] as Map<String, dynamic>?;
      if (data != null) {
        print('🎉 TOKEN REFRESH SUCCESS - New Access Token: ${data['accessToken'] != null ? 'Present' : 'Missing'}');
        print('🔄 New Refresh Token: ${data['refreshToken'] != null ? 'Present' : 'Missing'}');
        print('⏰ Expires in: ${data['expiresIn']} seconds');
      }
    }

    return result;
  }

  /// Google Authentication - POST /api/auth/google
  /// Implements encrypted request/response as per auth_encryption.md
  Future<Map<String, dynamic>> authenticateWithGoogle({
    required String googleToken,
    String? email,
  }) async {
    try {
      print('🔐 GOOGLE AUTH: Sending encrypted request to /api/auth/google');
      
      final requestData = <String, dynamic>{
        'idToken': googleToken, // Backend expects 'idToken' not 'googleToken'
      };
      
      // Add email if provided
      if (email != null && email.isNotEmpty) {
        requestData['email'] = email;
        print('📧 Including email in request: $email');
      } else {
        print('⚠️ No email provided for Google auth');
      }
      
      print('📤 Request data: ${requestData.keys}');
      
      final responseData = await _apiService.postDecrypted('/api/auth/google', requestData);

      // Check for success in the decrypted response
      if (responseData['success'] == true) {
        final data = responseData['data'] as Map<String, dynamic>?;
        if (data != null) {
          print('🎉 GOOGLE AUTH SUCCESS - Access Token: ${data['accessToken'] != null ? 'Present' : 'Missing'}');
          print('👤 User: ${data['user']?['name']} (${data['user']?['email']})');
          print('🆕 Is New User: ${data['isNewUser']}');
          print('✅ Verified: ${data['user']?['verified']}');
          print('🖼️ Avatar: ${data['user']?['avatar'] != null ? 'Present' : 'Missing'}');
          print('⏰ Expires in: ${data['expiresIn']} seconds');
          
          // Award gamification points for successful authentication
          try {
            final isNewUser = data['isNewUser'] ?? false;
            if (isNewUser) {
              await _gamificationIntegration.onUserRegistration(
                registrationMethod: 'google',
              );
            } else {
              await _gamificationIntegration.onUserLogin(loginMethod: 'google');
            }
          } catch (e) {
            print('Gamification error in authenticateWithGoogle: $e');
          }
        }
      }

      return responseData;
    } catch (e) {
      throw Exception('Google authentication failed: $e');
    }
  }
}
