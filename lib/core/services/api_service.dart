import 'dart:convert';
import 'dart:developer' as developer;
import 'package:matchgpt/core/config/api_config.dart';
import 'package:http/http.dart' as http;
import 'token_manager.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  String get baseUrl => ApiConfig.backendBaseUrl;

  // Token refresh functionality
  Future<String?> _refreshToken() async {
    try {
      final email = await TokenManager().getUserEmail();

      if (email == null) {
        developer.log('No email found for token refresh', name: 'ApiService');
        return null;
      }

      developer.log('Attempting token refresh for: $email', name: 'ApiService');

      final response = await http.post(
        Uri.parse('$baseUrl/api/auth/refresh'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'email': email}),
      );

      developer.log(
        'Token refresh response [${response.statusCode}]: ${response.body}',
        name: 'ApiService',
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final newToken = data['token'];
        final userData = data['user'];

        if (newToken != null) {
          // Store the refreshed auth data
          await TokenManager().storeAuthData(
            token: newToken,
            userId: userData?['_id'] ?? userData?['id'],
            userData: userData,
            email: email,
          );

          developer.log('Token refreshed successfully', name: 'ApiService');
          return newToken;
        }
      } else if (response.statusCode == 401 || response.statusCode == 400) {
        // Handle refresh failure
        try {
          final errorData = jsonDecode(response.body);
          final errorMessage = errorData['message'] ?? 'Token refresh failed';
          final errorCode = errorData['code'];
          developer.log(
            'Token refresh failed: $errorCode - $errorMessage',
            name: 'ApiService',
          );
        } catch (e) {
          developer.log(
            'Token refresh failed with status: ${response.statusCode}',
            name: 'ApiService',
          );
        }
      }

      return null;
    } catch (e) {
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

  Future<http.Response> get(
    String endpoint, {
    Map<String, String>? headers,
  }) async {
    final url = Uri.parse('$baseUrl$endpoint');
    developer.log('GET $url', name: 'ApiService');
    if (headers != null) {
      final safeHeaders = Map<String, String>.from(headers);
      if (ApiConfig.enableVerboseLogging && safeHeaders.containsKey('Authorization')) {
        safeHeaders['Authorization'] = 'REDACTED';
      }
      developer.log('Headers: $safeHeaders', name: 'ApiService');
    }

    try {
      // Check if this request has an Authorization header
      final authHeader = headers?['Authorization'];
      if (authHeader != null && authHeader.startsWith('Bearer ')) {
        final token = authHeader.substring(7);

        return await _handleTokenRefresh((newToken) async {
          final updatedHeaders = Map<String, String>.from(headers ?? {});
          updatedHeaders['Authorization'] = 'Bearer $newToken';
          return await http.get(url, headers: updatedHeaders);
        }, token);
      } else {
        final response = await http.get(url, headers: headers);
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
    final requestHeaders = {'Content-Type': 'application/json', ...?headers};

    developer.log('POST $url', name: 'ApiService');
    final safeHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safeHeaders.containsKey('Authorization')) {
      safeHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safeHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(body)}', name: 'ApiService');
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
          return await http.post(
            url,
            headers: updatedHeaders,
            body: jsonEncode(body),
          );
        }, token);
      } else {
        final response = await http.post(
          url,
          headers: requestHeaders,
          body: jsonEncode(body),
        );
        developer.log(
          'Response [${response.statusCode}]: ${response.body}',
          name: 'ApiService',
        );
        return response;
      }
    } catch (e) {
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
    final requestHeaders = {'Content-Type': 'application/json', ...?headers};

    developer.log('PUT $url', name: 'ApiService');
    final safePutHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safePutHeaders.containsKey('Authorization')) {
      safePutHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safePutHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(body)}', name: 'ApiService');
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
            body: jsonEncode(body),
          );
        }, token);
      } else {
        final response = await http.put(
          url,
          headers: requestHeaders,
          body: jsonEncode(body),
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
    final requestHeaders = {'Content-Type': 'application/json', ...?headers};

    developer.log('PATCH $url', name: 'ApiService');
    final safePatchHeaders = Map<String, String>.from(requestHeaders);
    if (ApiConfig.enableVerboseLogging && safePatchHeaders.containsKey('Authorization')) {
      safePatchHeaders['Authorization'] = 'REDACTED';
    }
    developer.log('Headers: $safePatchHeaders', name: 'ApiService');
    if (ApiConfig.enableVerboseLogging) {
      developer.log('Body: ${jsonEncode(body)}', name: 'ApiService');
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
            body: jsonEncode(body),
          );
        }, token);
      } else {
        final response = await http.patch(
          url,
          headers: requestHeaders,
          body: jsonEncode(body),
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
      var request = http.MultipartRequest('POST', url);

      if (headers != null) {
        request.headers.addAll(headers);
      }

      fields.forEach((key, value) {
        request.fields[key] = value;
      });

      for (var path in filePaths) {
        request.files.add(
          await http.MultipartFile.fromPath(fileFieldName, path),
        );
      }

      // Add selfie as a separate field
      if (selfiePath != null) {
        request.files.add(
          await http.MultipartFile.fromPath('selfie', selfiePath),
        );
      }

      return await request.send();
    } catch (e) {
      developer.log('MULTIPART POST Error: $e', name: 'ApiService');
      rethrow;
    }
  }
}
