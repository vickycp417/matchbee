import 'dart:convert';
import 'dart:developer' as developer;
import 'package:matchgpt/core/config/api_config.dart';
import 'package:http/http.dart' as http;
import 'token_manager.dart';
import 'encryption/api_encryption_service.dart';
import 'encryption/encryption_config_service.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal() {
    // Initialize encryption services
    _encryptionConfig.initialize().catchError((e) {
      developer.log('Failed to initialize encryption config: $e', name: 'ApiService');
    });
  }

  String get baseUrl => ApiConfig.backendBaseUrl;
  final ApiEncryptionService _encryption = ApiEncryptionService();
  final EncryptionConfigService _encryptionConfig = EncryptionConfigService();

  // Token refresh functionality
  Future<String?> _refreshToken() async {
    try {
      final email = await TokenManager().getUserEmail();

      if (email == null) {
        print('❌ NO EMAIL found for token refresh');
        developer.log('No email found for token refresh', name: 'ApiService');
        return null;
      }

      print('🔄 ATTEMPTING TOKEN REFRESH for email: $email');
      developer.log('Attempting token refresh for: $email', name: 'ApiService');

      // Use encrypted request for token refresh
      final encryptedBody = await _prepareRequestBody('/api/auth/refresh', {'email': email});
      final headers = _addEncryptionHeaders('/api/auth/refresh', {'Content-Type': 'application/json'});
      
      final response = await http.post(
        Uri.parse('$baseUrl/api/auth/refresh'),
        headers: headers,
        body: jsonEncode(encryptedBody),
      );

      print('🔄 TOKEN REFRESH RESPONSE [${response.statusCode}]: ${response.body}');
      developer.log(
        'Token refresh response [${response.statusCode}]: ${response.body}',
        name: 'ApiService',
      );

      if (response.statusCode == 200) {
        // Process encrypted response
        final processedData = await _processResponse('/api/auth/refresh', response);
        final newToken = processedData['token'];
        final userData = processedData['user'];

        if (newToken != null) {
          print('🎉 NEW JWT TOKEN RECEIVED: ${newToken.length > 50 ? newToken.substring(0, 50) + '...' : newToken}');
          
          // Store the refreshed auth data
          await TokenManager().storeAuthData(
            token: newToken,
            userId: userData?['_id'] ?? userData?['id'],
            userData: userData,
            email: email,
          );

          print('✅ TOKEN REFRESH COMPLETED SUCCESSFULLY');
          developer.log('Token refreshed successfully', name: 'ApiService');
          return newToken;
        }
      } else if (response.statusCode == 401 || response.statusCode == 400) {
        // Handle refresh failure
        try {
          final errorData = jsonDecode(response.body);
          final errorMessage = errorData['message'] ?? 'Token refresh failed';
          final errorCode = errorData['code'];
          print('❌ TOKEN REFRESH FAILED: $errorCode - $errorMessage');
          developer.log(
            'Token refresh failed: $errorCode - $errorMessage',
            name: 'ApiService',
          );
        } catch (e) {
          print('❌ TOKEN REFRESH FAILED with status: ${response.statusCode}');
          developer.log(
            'Token refresh failed with status: ${response.statusCode}',
            name: 'ApiService',
          );
        }
      }

      return null;
    } catch (e) {
      print('❌ TOKEN REFRESH ERROR: $e');
      developer.log('Token refresh error: $e', name: 'ApiService');
      return null;
    }
  }

  // Helper method to handle token refresh on 401/400 responses
  Future<http.Response> _handleTokenRefresh(
    Future<http.Response> Function(String token) apiCall,
    String originalToken,
  ) async {
    final response = await apiCall(originalToken);

    // Handle token-related errors with specific error codes
    if (response.statusCode == 401) {
      try {
        final errorData = jsonDecode(response.body);
        final errorCode = errorData['code'];
        final errorMessage = errorData['message'];

        developer.log(
          'Token error: $errorCode - $errorMessage',
          name: 'ApiService',
        );

        switch (errorCode) {
          case 'TOKEN_EXPIRED':
            developer.log(
              'Token expired, attempting refresh',
              name: 'ApiService',
            );
            final newToken = await _refreshToken();
            if (newToken != null) {
              developer.log(
                'Retrying API call with refreshed token',
                name: 'ApiService',
              );
              return await apiCall(newToken);
            } else {
              developer.log(
                'Token refresh failed for expired token',
                name: 'ApiService',
              );
              await _clearTokens();
            }
            break;

          case 'INVALID_TOKEN':
            developer.log(
              'Invalid token detected, clearing tokens',
              name: 'ApiService',
            );
            await _clearTokens();
            break;

          case 'TOKEN_ERROR':
          default:
            developer.log(
              'Token verification failed, clearing tokens',
              name: 'ApiService',
            );
            await _clearTokens();
            break;
        }
      } catch (e) {
        // Fallback for non-JSON responses or parsing errors
        developer.log(
          'Error parsing token error response: $e',
          name: 'ApiService',
        );
        if (response.body.contains('Invalid token') ||
            response.body.contains('Token expired') ||
            response.body.contains('Token verification failed')) {
          developer.log('Fallback token error handling', name: 'ApiService');
          final newToken = await _refreshToken();
          if (newToken != null) {
            developer.log(
              'Retrying API call with fallback refresh',
              name: 'ApiService',
            );
            return await apiCall(newToken);
          } else {
            await _clearTokens();
          }
        }
      }
    }

    return response;
  }

  // Helper method to clear all stored tokens and user data
  Future<void> _clearTokens() async {
    await TokenManager().clearAuthData();
  }

  // Convenience methods that handle full encryption/decryption cycle
  
  /// GET request with automatic response decryption
  Future<Map<String, dynamic>> getDecrypted(
    String endpoint, {
    Map<String, String>? headers,
  }) async {
    print('🔄 GET DECRYPTED: Making request to $endpoint');
    final response = await get(endpoint, headers: headers);
    print('🔄 GET DECRYPTED: Got response, now processing...');
    final processedResponse = await _processResponse(endpoint, response);
    print('🔄 GET DECRYPTED: Processing complete for $endpoint');
    return processedResponse;
  }

  /// POST request with automatic encryption/decryption
  Future<Map<String, dynamic>> postDecrypted(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    print('🔄 POST DECRYPTED: Making request to $endpoint');
    final response = await post(endpoint, body, headers: headers);
    print('🔄 POST DECRYPTED: Got response, now processing...');
    final processedResponse = await _processResponse(endpoint, response);
    print('🔄 POST DECRYPTED: Processing complete for $endpoint');
    return processedResponse;
  }

  /// PUT request with automatic encryption/decryption
  Future<Map<String, dynamic>> putDecrypted(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final response = await put(endpoint, body, headers: headers);
    return await _processResponse(endpoint, response);
  }

  /// PATCH request with automatic encryption/decryption
  Future<Map<String, dynamic>> patchDecrypted(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final response = await patch(endpoint, body, headers: headers);
    return await _processResponse(endpoint, response);
  }

  // Encryption configuration and testing methods

  /// Get current encryption status
  Future<Map<String, dynamic>> getEncryptionStatus() async {
    final status = await _encryptionConfig.getEncryptionStatus();
    return status.toMap();
  }

  /// Test encryption functionality
  Future<Map<String, dynamic>> testEncryption() async {
    final result = await _encryptionConfig.testEncryption();
    return result.toMap();
  }

  /// Check if encryption is available and working
  Future<bool> isEncryptionAvailable() async {
    return await _encryption.isEncryptionAvailable();
  }

  /// Force key rotation for security purposes
  Future<void> forceKeyRotation() async {
    await _encryptionConfig.forceKeyRotation();
  }

  /// Enable or disable encryption globally
  void setEncryptionEnabled(bool enabled) {
    _encryptionConfig.setEncryptionEnabled(enabled);
  }

  /// Check if encryption is enabled
  bool get isEncryptionEnabled => _encryptionConfig.isEncryptionEnabled;

  /// Get debug information for troubleshooting
  Future<Map<String, dynamic>> getEncryptionDebugInfo() async {
    return await _encryptionConfig.getDebugInfo();
  }

  // Helper method to prepare request with encryption
  Future<Map<String, dynamic>> _prepareRequestBody(
    String endpoint,
    Map<String, dynamic> body,
  ) async {
    if (_encryption.shouldEncryptEndpoint(endpoint)) {
      try {
        print('🔐 ENCRYPTING REQUEST for endpoint: $endpoint');
        return await _encryption.encryptRequest(body);
      } catch (e) {
        developer.log('CRITICAL: Encryption failed for auth endpoint: $e', name: 'ApiService');
        // Auth endpoints require MANDATORY encryption - do not fallback
        throw Exception('Encryption failed for auth endpoint $endpoint: $e');
      }
    }
    return body;
  }

  // Helper method to process response with decryption
  Future<Map<String, dynamic>> _processResponse(
    String endpoint,
    http.Response response,
  ) async {
    print('🔍 PROCESSING RESPONSE for $endpoint [${response.statusCode}]');
    print('🔍 Response body length: ${response.body.length}');
    
    if (response.statusCode >= 200 && response.statusCode < 300) {
      try {
        final responseData = jsonDecode(response.body) as Map<String, dynamic>;
        
        // Check if this endpoint should be decrypted
        final shouldDecrypt = _encryption.shouldDecryptResponse(endpoint);
        print('🔍 SHOULD DECRYPT CHECK: endpoint=$endpoint, shouldDecrypt=$shouldDecrypt');
        
        if (shouldDecrypt) {
          print('🔓 ENCRYPTED RESPONSE - Attempting decryption for $endpoint');
          print('🔍 Response data keys: ${responseData.keys}');
          final decryptedData = await _encryption.decryptResponse(responseData);
          print('✅ DECRYPTION COMPLETED for $endpoint');
          return decryptedData;
        }
        
        print('📄 NO DECRYPTION NEEDED for $endpoint');
        return responseData;
      } catch (e) {
        developer.log('Response processing failed: $e', name: 'ApiService');
        print('❌ ERROR in _processResponse: $e');
        // Return original response body as fallback
        return {'error': 'Response processing failed', 'originalBody': response.body};
      }
    }
    
    // For error responses, check if they need decryption too
    try {
      final errorData = jsonDecode(response.body) as Map<String, dynamic>;
      
      // Encrypted endpoints may return encrypted error responses
      if (_encryption.shouldDecryptResponse(endpoint) && errorData['encrypted'] == true) {
        print('🔓 ENCRYPTED ERROR RESPONSE - Attempting decryption');
        return await _encryption.decryptResponse(errorData);
      }
      
      return errorData;
    } catch (e) {
      return {'error': 'Invalid response format', 'body': response.body};
    }
  }

  // Helper method to add encryption headers
  Map<String, String> _addEncryptionHeaders(
    String endpoint,
    Map<String, String>? headers,
  ) {
    final requestHeaders = Map<String, String>.from(headers ?? {});
    
    // Add encryption headers for auth endpoints (mandatory encryption)
    if (_encryption.shouldEncryptEndpoint(endpoint)) {
      print('🔐 ADDING ENCRYPTION HEADERS for $endpoint');
      requestHeaders.addAll(_encryption.getEncryptionHeaders());
    }
    
    return requestHeaders;
  }

  // Helper method to add authentication headers
  Future<Map<String, String>> _addAuthHeaders(
    String endpoint,
    Map<String, String>? headers,
  ) async {
    final requestHeaders = Map<String, String>.from(headers ?? {});
    
    // Skip auth for public endpoints
    final publicEndpoints = [
      '/api/auth/getin',
      '/api/auth/otp/verify',
      '/api/auth/google',
      '/api/auth/refresh',
      '/api/health',
      '/api/version',
    ];
    
    final isPublicEndpoint = publicEndpoints.any((public) => endpoint.startsWith(public));
    
    // Add JWT token for protected endpoints
    if (!isPublicEndpoint && !requestHeaders.containsKey('Authorization')) {
      try {
        var token = await TokenManager().getValidToken();
        
        // If no valid token, try to refresh
        if (token == null) {
          print('🔄 ATTEMPTING TOKEN REFRESH for endpoint: $endpoint');
          token = await _refreshToken();
          
          if (token != null) {
            print('✅ TOKEN REFRESH SUCCESSFUL: ${token.length > 50 ? '${token.substring(0, 50)}...' : token}');
          } else {
            print('❌ TOKEN REFRESH FAILED - user needs to login again');
          }
        }
        
        if (token != null) {
          requestHeaders['Authorization'] = 'Bearer $token';
          // Print JWT token for debugging
          print('🔑 JWT TOKEN for $endpoint: ${token.length > 50 ? '${token.substring(0, 50)}...' : token}');
          developer.log('Added JWT token to request for $endpoint', name: 'ApiService');
        } else {
          print('❌ NO JWT TOKEN available for protected endpoint: $endpoint');
          developer.log('No valid JWT token available for protected endpoint: $endpoint', name: 'ApiService');
        }
      } catch (e) {
        print('❌ ERROR getting JWT token: $e');
        developer.log('Error getting JWT token: $e', name: 'ApiService');
      }
    } else if (isPublicEndpoint) {
      print('🌐 PUBLIC ENDPOINT (no JWT needed): $endpoint');
    } else if (requestHeaders.containsKey('Authorization')) {
      print('🔑 MANUAL JWT TOKEN already provided for: $endpoint');
    }
    
    return requestHeaders;
  }

  Future<http.Response> get(
    String endpoint, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    
    // Add auth and encryption headers
    final authHeaders = await _addAuthHeaders(endpoint, headers);
    final requestHeaders = _addEncryptionHeaders(endpoint, authHeaders);
    
    developer.log('GET $url', name: 'ApiService');
    if (requestHeaders.isNotEmpty) {
      final safeHeaders = Map<String, String>.from(requestHeaders);
      if (ApiConfig.enableVerboseLogging && safeHeaders.containsKey('Authorization')) {
        safeHeaders['Authorization'] = 'REDACTED';
      }
      developer.log('Headers: $safeHeaders', name: 'ApiService');
    }

    try {
      // Check if this request has an Authorization header
      final authHeader = requestHeaders['Authorization'];
      if (authHeader != null && authHeader.startsWith('Bearer ')) {
        final token = authHeader.substring(7);

        return await _handleTokenRefresh((newToken) async {
          final updatedHeaders = Map<String, String>.from(requestHeaders);
          updatedHeaders['Authorization'] = 'Bearer $newToken';
          print('🚀 MAKING GET REQUEST (with token refresh) to $endpoint...');
          final response = await http.get(url, headers: updatedHeaders).timeout(
            ApiConfig.requestTimeout,
            onTimeout: () {
              print('⏰ GET REQUEST TIMEOUT (token refresh) for $endpoint after ${ApiConfig.requestTimeout.inSeconds}s');
              throw Exception('Request timeout after ${ApiConfig.requestTimeout.inSeconds} seconds');
            },
          );
          print('📥 RAW GET RESPONSE (token refresh) [${response.statusCode}] for $endpoint');
          print('📄 GET Response body length: ${response.body.length} characters');
          print('📄 GET Response body preview: ${response.body.length > 200 ? '${response.body.substring(0, 200)}...' : response.body}');
          return response;
        }, token);
      } else {
        final response = await http.get(url, headers: requestHeaders);
        developer.log(
          'Response [${response.statusCode}]: ${response.body}',
          name: 'ApiService',
        );
        return response;
      }
    } catch (e) {
      developer.log('GET Error: $e', name: 'ApiService');
      rethrow;
    }
  }

  Future<http.Response> post(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    
    // Prepare request body with encryption if needed
    final processedBody = await _prepareRequestBody(endpoint, body);
    
    // Add auth and encryption headers
    final authHeaders = await _addAuthHeaders(endpoint, {
      'Content-Type': 'application/json',
      ...?headers,
    });
    final requestHeaders = _addEncryptionHeaders(endpoint, authHeaders);

    developer.log('POST $url', name: 'ApiService');
    final safeHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safeHeaders.containsKey('Authorization')) {
      safeHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safeHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(processedBody)}', name: 'ApiService');
    } else {
      developer.log('Body: <omitted due to logging settings>', name: 'ApiService');
    }

    try {
      // Check if this request has an Authorization header
      final authHeader = requestHeaders['Authorization'];
      if (authHeader != null && authHeader.startsWith('Bearer ')) {
        final token = authHeader.substring(7);

        return await _handleTokenRefresh((newToken) async {
          final updatedHeaders = Map<String, String>.from(requestHeaders);
          updatedHeaders['Authorization'] = 'Bearer $newToken';
          print('🚀 MAKING POST REQUEST (with token refresh) to $endpoint...');
          final response = await http.post(
            url,
            headers: updatedHeaders,
            body: jsonEncode(processedBody),
          ).timeout(
            ApiConfig.requestTimeout,
            onTimeout: () {
              print('⏰ REQUEST TIMEOUT (token refresh) for $endpoint after ${ApiConfig.requestTimeout.inSeconds}s');
              throw Exception('Request timeout after ${ApiConfig.requestTimeout.inSeconds} seconds');
            },
          );
          print('📥 RAW RESPONSE (token refresh) [${response.statusCode}] for $endpoint');
          print('📄 Response body length: ${response.body.length} characters');
          print('📄 Response body preview: ${response.body.length > 200 ? '${response.body.substring(0, 200)}...' : response.body}');
          return response;
        }, token);
      } else {
        print('🚀 MAKING POST REQUEST to $endpoint...');
        final response = await http.post(
          url,
          headers: requestHeaders,
          body: jsonEncode(processedBody),
        ).timeout(
          ApiConfig.requestTimeout,
          onTimeout: () {
            print('⏰ REQUEST TIMEOUT for $endpoint after ${ApiConfig.requestTimeout.inSeconds}s');
            throw Exception('Request timeout after ${ApiConfig.requestTimeout.inSeconds} seconds');
          },
        );
        print('📥 RAW RESPONSE [${response.statusCode}] for $endpoint');
        print('📄 Response body length: ${response.body.length} characters');
        print('📄 Response body preview: ${response.body.length > 200 ? '${response.body.substring(0, 200)}...' : response.body}');
        developer.log(
          'Response [${response.statusCode}]: ${response.body}',
          name: 'ApiService',
        );
        return response;
      }
    } catch (e) {
      print('❌ POST ERROR for $endpoint: $e');
      developer.log('POST Error: $e', name: 'ApiService');
      rethrow;
    }
  }

  Future<http.Response> put(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    
    // Prepare request body with encryption if needed
    final processedBody = await _prepareRequestBody(endpoint, body);
    
    // Add auth and encryption headers
    final authHeaders = await _addAuthHeaders(endpoint, {
      'Content-Type': 'application/json',
      ...?headers,
    });
    final requestHeaders = _addEncryptionHeaders(endpoint, authHeaders);

    developer.log('PUT $url', name: 'ApiService');
    final safePutHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safePutHeaders.containsKey('Authorization')) {
      safePutHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safePutHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(processedBody)}', name: 'ApiService');
    } else {
      developer.log('Body: <omitted due to logging settings>', name: 'ApiService');
    }

    try {
      // Check if this request has an Authorization header
      final authHeader = requestHeaders['Authorization'];
      if (authHeader != null && authHeader.startsWith('Bearer ')) {
        final token = authHeader.substring(7);

        return await _handleTokenRefresh((newToken) async {
          final updatedHeaders = Map<String, String>.from(requestHeaders);
          updatedHeaders['Authorization'] = 'Bearer $newToken';
          return await http.put(
            url,
            headers: updatedHeaders,
            body: jsonEncode(processedBody),
          );
        }, token);
      } else {
        final response = await http.put(
          url,
          headers: requestHeaders,
          body: jsonEncode(processedBody),
        );
        developer.log(
          'Response [${response.statusCode}]: ${response.body}',
          name: 'ApiService',
        );
        return response;
      }
    } catch (e) {
      developer.log('PUT Error: $e', name: 'ApiService');
      rethrow;
    }
  }

  Future<http.Response> patch(
    String endpoint,
    Map<String, dynamic> body, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    
    // Prepare request body with encryption if needed
    final processedBody = await _prepareRequestBody(endpoint, body);
    
    // Add auth and encryption headers
    final authHeaders = await _addAuthHeaders(endpoint, {
      'Content-Type': 'application/json',
      ...?headers,
    });
    final requestHeaders = _addEncryptionHeaders(endpoint, authHeaders);

    developer.log('PATCH $url', name: 'ApiService');
    final safePatchHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safePatchHeaders.containsKey('Authorization')) {
      safePatchHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safePatchHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(processedBody)}', name: 'ApiService');
    } else {
      developer.log('Body: <omitted due to logging settings>', name: 'ApiService');
    }

    try {
      // Check if this request has an Authorization header
      final authHeader = requestHeaders['Authorization'];
      if (authHeader != null && authHeader.startsWith('Bearer ')) {
        final token = authHeader.substring(7);

        return await _handleTokenRefresh((newToken) async {
          final updatedHeaders = Map<String, String>.from(requestHeaders);
          updatedHeaders['Authorization'] = 'Bearer $newToken';
          return await http.patch(
            url,
            headers: updatedHeaders,
            body: jsonEncode(processedBody),
          );
        }, token);
      } else {
        final response = await http.patch(
          url,
          headers: requestHeaders,
          body: jsonEncode(processedBody),
        );
        developer.log(
          'Response [${response.statusCode}]: ${response.body}',
          name: 'ApiService',
        );
        return response;
      }
    } catch (e) {
      developer.log('PATCH Error: $e', name: 'ApiService');
      rethrow;
    }
  }

  Future<http.Response> delete(
    String endpoint, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    developer.log('DELETE $url', name: 'ApiService');
    if (headers != null) {
      developer.log('Headers: $headers', name: 'ApiService');
    }

    try {
      final response = await http.delete(url, headers: headers);
      developer.log(
        'Response [${response.statusCode}]: ${response.body}',
        name: 'ApiService',
      );
      return response;
    } catch (e) {
      developer.log('DELETE Error: $e', name: 'ApiService');
      rethrow;
    }
  }

  Future<http.StreamedResponse> multipartPost(
    String endpoint,
    Map<String, String> fields,
    List<String> filePaths,
    String? selfiePath, {
    Map<String, String>? headers,
    String fileFieldName = 'profilePictures',
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    developer.log('MULTIPART POST $url', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Fields: $fields', name: 'ApiService');
      developer.log('Files: $filePaths', name: 'ApiService');
      if (selfiePath != null) {
        developer.log('Selfie: $selfiePath', name: 'ApiService');
      }
    } else {
      developer.log('Multipart payload omitted due to logging settings', name: 'ApiService');
    }

    try {
      print('🚀 CREATING MULTIPART REQUEST...');
      var request = http.MultipartRequest('POST', url);

      if (headers != null) {
        request.headers.addAll(headers);
        print('📋 Headers added: ${headers.keys}');
      }

      print('📝 Adding ${fields.length} fields...');
      fields.forEach((key, value) {
        request.fields[key] = value;
      });

      print('📁 Adding ${filePaths.length} profile pictures...');
      for (var path in filePaths) {
        request.files.add(
          await http.MultipartFile.fromPath(fileFieldName, path),
        );
      }

      // Add selfie as a separate field
      if (selfiePath != null) {
        print('🤳 Adding selfie...');
        request.files.add(
          await http.MultipartFile.fromPath('selfie', selfiePath),
        );
      }

      print('📤 SENDING MULTIPART REQUEST...');
      final response = await request.send();
      print('📥 MULTIPART RESPONSE: Status ${response.statusCode}');
      print('📥 Response headers: ${response.headers}');
      return response;
    } catch (e, stackTrace) {
      print('❌ MULTIPART POST ERROR: $e');
      print('❌ Stack trace: $stackTrace');
      developer.log('MULTIPART POST Error: $e', name: 'ApiService');
      rethrow;
    }
  }
}
