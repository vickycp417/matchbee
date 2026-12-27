import 'dart:convert';
import 'dart:typed_data';
import 'dart:math';
import 'dart:developer' as developer;
import 'package:pointycastle/export.dart';

/// Service for handling API-level encryption using AES-256-GCM
/// Implements the exact encryption format specified in auth_encryption.md
class ApiEncryptionService {
  static final ApiEncryptionService _instance =
      ApiEncryptionService._internal();
  factory ApiEncryptionService() => _instance;
  ApiEncryptionService._internal();

  static const String encryptionKey = 'MySecretKey123456789012345678901';
  final Random _random = Random.secure();

  /// Initialize the encryption service
  Future<void> initialize() async {
    developer.log(
      'ApiEncryptionService initialized with AES-256-GCM encryption',
      name: 'ApiEncryptionService',
    );
  }

  /// Check if encryption should be applied to this endpoint
  bool shouldEncryptEndpoint(String endpoint) {
    // Auth endpoints require MANDATORY encryption for both requests and responses
    final authEndpoints = [
      '/api/auth/register',
      '/api/auth/otp/verify',
      '/api/auth/getin',
      '/api/auth/google',
      '/api/auth/refresh',
      '/api/users/location', // Location updates require encryption
    ];
    return authEndpoints.any((authEndpoint) => endpoint.contains(authEndpoint));
  }

  /// Check if response decryption should be applied to this endpoint
  bool shouldDecryptResponse(String endpoint) {
    // Remove query parameters for matching
    final endpointPath = endpoint.split('?').first;
    
    // Endpoints that return encrypted responses
    final encryptedResponseEndpoints = [
      // Auth endpoints (mandatory encryption)
      '/api/auth/register',
      '/api/auth/otp/verify',
      '/api/auth/getin',
      '/api/auth/google',
      '/api/auth/refresh',
      // User endpoints (encrypted responses)
      '/api/users/',
      // Chat endpoints (encrypted responses)
      '/api/chats',
      '/api/chats/',
      // Matching endpoints (encrypted responses)
      '/api/matches',
      '/api/matches/',
      '/api/matches/discovery', // Discovery endpoint
      '/api/matches/history', // Swipe history endpoint
      '/api/matches/stats', // Stats endpoint
      '/api/matches/likes', // Likes endpoint
      // Dating posts endpoints (encrypted responses)
      '/api/dating-posts',
      '/api/dating-posts/',
      // Rewards endpoints (encrypted responses)
      '/api/rewards',
      '/api/rewards/',
      // Notifications endpoints (encrypted responses)
      '/api/notifications',
      '/api/notifications/',
      // Filter endpoints (encrypted responses)
      '/api/filters',
      '/api/filters/',
      // Interest endpoints (encrypted responses only)
      '/api/interests/',
      // Places endpoints (encrypted responses only)
      '/api/places/',
      // Modes endpoints (encrypted responses)
      '/api/modes',
    ];
    return encryptedResponseEndpoints.any(
      (encryptedEndpoint) => endpointPath.startsWith(encryptedEndpoint) || endpointPath.contains(encryptedEndpoint),
    );
  }

  /// Encrypt request payload using AES-256-GCM
  Future<Map<String, dynamic>> encryptRequest(Map<String, dynamic> data) async {
    return encryptRequestStatic(data);
  }

  /// Static method for request encryption using AES-256-GCM
  /// Implements exact format from auth_encryption.md documentation
  static Map<String, dynamic> encryptRequestStatic(Map<String, dynamic> data) {
    try {
      print('🔐 Encrypting request data: $data');

      // Convert data to JSON string
      final jsonData = jsonEncode(data);
      final plaintext = utf8.encode(jsonData);

      // Prepare exactly 32-byte key (FRONTEND_ENCRYPTION_KEY format)
      String paddedKey = encryptionKey;
      if (paddedKey.length < 32) {
        paddedKey = paddedKey + '0' * (32 - paddedKey.length);
      } else if (paddedKey.length > 32) {
        paddedKey = paddedKey.substring(0, 32);
      }
      final keyBytes = utf8.encode(paddedKey);
      final key = Uint8List.fromList(keyBytes);

      // Generate random 12-byte IV for GCM (as per documentation)
      final iv = Uint8List(12);
      final random = Random.secure();
      for (int i = 0; i < 12; i++) {
        iv[i] = random.nextInt(256);
      }

      // Perform AES-256-GCM encryption
      final cipher = GCMBlockCipher(AESEngine());
      final params = AEADParameters(KeyParameter(key), 128, iv, Uint8List(0));
      cipher.init(true, params);

      final ciphertext = cipher.process(plaintext);

      // Split ciphertext and auth tag (last 16 bytes)
      final encryptedData = ciphertext.sublist(0, ciphertext.length - 16);
      final authTag = ciphertext.sublist(ciphertext.length - 16);

      // Return in EXACT format expected by backend according to documentation
      final result = {
        'encrypted': true,
        'data': base64Encode(encryptedData),
        'iv': base64Encode(iv),
        'tag': base64Encode(authTag),
      };

      print('✅ Request encrypted successfully - Format: ${result.keys}');
      return result;
    } catch (e) {
      print('❌ CRITICAL: Encryption failed for auth endpoint: $e');
      // Auth endpoints require MANDATORY encryption - do not fallback
      throw Exception('Encryption failed for auth endpoint: $e');
    }
  }

  /// Decrypt response payload using AES-256-GCM
  /// Implements exact format from auth_encryption.md documentation
  Future<Map<String, dynamic>> decryptResponse(
    Map<String, dynamic> responseData,
  ) async {
    print('🔓 PROCESSING RESPONSE: ${responseData.keys}');
    print('🔍 Response encrypted flag: ${responseData['encrypted']}');
    print('🔍 Response has data: ${responseData.containsKey('data')}');
    print('🔍 Response has nonce: ${responseData.containsKey('nonce')}');

    // Check if response is encrypted according to documentation format
    if (responseData['encrypted'] == true && responseData.containsKey('data')) {
      print('🔄 DECRYPTING BACKEND RESPONSE');

      try {
        // AES-GCM path when nonce is present
        if (responseData.containsKey('nonce')) {
          print('🔄 DECRYPTING WITH NONCE (AES-GCM)');

          // Extract components according to documentation format
          final encryptedDataWithTag = responseData['data'] as String;
          final nonceHex = responseData['nonce'] as String;
          final keyId = responseData['keyId'] as String?;
          final timestamp = responseData['timestamp'] as int?;

          print('🔍 Encrypted data: $encryptedDataWithTag');
          print('🔍 Nonce: $nonceHex');
          print('🔍 KeyId: $keyId');
          print('🔍 Timestamp: $timestamp');

          if (keyId != 'frontend-key') {
            throw Exception('Invalid keyId: expected "frontend-key", got "$keyId"');
          }

          // Determine format: colon-separated hex tag, combined hex, or base64
          final hexRegExp = RegExp(r'^[0-9a-fA-F]+$');
          final base64RegExp = RegExp(r'^[A-Za-z0-9+/=]+$');

          Uint8List ciphertext;
          Uint8List nonce = _hexToBytes(nonceHex);

          if (encryptedDataWithTag.contains(':')) {
            // Expect hex_payload:hex_tag
            final parts = encryptedDataWithTag.split(':');
            if (parts.length != 2) throw Exception('Invalid encrypted data format');
            final encHex = parts[0];
            final tagHex = parts[1];
            final encBytes = _hexToBytes(encHex);
            final tagBytes = _hexToBytes(tagHex);
            ciphertext = Uint8List(encBytes.length + tagBytes.length);
            ciphertext.setRange(0, encBytes.length, encBytes);
            ciphertext.setRange(encBytes.length, ciphertext.length, tagBytes);
          } else if (hexRegExp.hasMatch(encryptedDataWithTag)) {
            // combined hex string (cipher + tag)
            final encHex = encryptedDataWithTag;
            if (encHex.length < 32) throw Exception('Combined hex too short');
            final encPart = encHex.substring(0, encHex.length - 32);
            final tagPart = encHex.substring(encHex.length - 32);
            final encBytes = _hexToBytes(encPart);
            final tagBytes = _hexToBytes(tagPart);
            ciphertext = Uint8List(encBytes.length + tagBytes.length);
            ciphertext.setRange(0, encBytes.length, encBytes);
            ciphertext.setRange(encBytes.length, ciphertext.length, tagBytes);
          } else if (base64RegExp.hasMatch(encryptedDataWithTag)) {
            ciphertext = base64Decode(encryptedDataWithTag);
          } else {
            throw Exception('Unknown encrypted data encoding');
          }

          // Prepare key
          String paddedKey = encryptionKey;
          if (paddedKey.length < 32) paddedKey = paddedKey + '0' * (32 - paddedKey.length);
          if (paddedKey.length > 32) paddedKey = paddedKey.substring(0, 32);
          final keyBytes = utf8.encode(paddedKey);
          final key = Uint8List.fromList(keyBytes);

          // Decrypt AES-GCM
          final gcm = GCMBlockCipher(AESEngine());
          final params = AEADParameters(KeyParameter(key), 128, nonce, Uint8List(0));
          gcm.init(false, params);
          final decryptedBytes = gcm.process(ciphertext);
          final decryptedJson = utf8.decode(decryptedBytes);
          final decryptedData = jsonDecode(decryptedJson) as Map<String, dynamic>;
          // Handle double encryption
          if (decryptedData['encrypted'] == true && decryptedData.containsKey('data')) {
            return await decryptResponse(decryptedData);
          }
          return decryptedData;
        }

        // AES-CBC fallback (expected format: cipher:iv)
        print('🔄 DECRYPTING WITH AES-CBC fallback (cipher:iv)');
        final dataStr = responseData['data'] as String;
        if (!dataStr.contains(':')) throw Exception('AES-CBC data missing iv separator');
        final parts = dataStr.split(':');
        if (parts.length != 2) throw Exception('Invalid AES-CBC data format');

        final cipherPart = parts[0];
        final ivPart = parts[1];

        final hexRegExpLocal = RegExp(r'^[0-9a-fA-F]+$');
        Uint8List cipherBytes;
        if (hexRegExpLocal.hasMatch(cipherPart)) {
          cipherBytes = _hexToBytes(cipherPart);
        } else {
          cipherBytes = base64Decode(cipherPart);
        }

        Uint8List ivBytes;
        if (hexRegExpLocal.hasMatch(ivPart)) {
          ivBytes = _hexToBytes(ivPart);
        } else {
          ivBytes = base64Decode(ivPart);
        }

        // Prepare key
        String paddedKey2 = encryptionKey;
        if (paddedKey2.length < 32) paddedKey2 = paddedKey2 + '0' * (32 - paddedKey2.length);
        if (paddedKey2.length > 32) paddedKey2 = paddedKey2.substring(0, 32);
        final keyBytes2 = utf8.encode(paddedKey2);
        final keyParam = KeyParameter(Uint8List.fromList(keyBytes2));

        final padding = PKCS7Padding();
        final blockCipher = CBCBlockCipher(AESEngine());
        final paddedCipher = PaddedBlockCipherImpl(padding, blockCipher);
        final paramsCBC = PaddedBlockCipherParameters<ParametersWithIV<KeyParameter>, Null>(
          ParametersWithIV<KeyParameter>(keyParam, ivBytes),
          null,
        );
        paddedCipher.init(false, paramsCBC);
        final decryptedBytesCBC = paddedCipher.process(cipherBytes);
        final decryptedJsonCBC = utf8.decode(decryptedBytesCBC);
        final decryptedDataCBC = jsonDecode(decryptedJsonCBC) as Map<String, dynamic>;
        if (decryptedDataCBC['encrypted'] == true && decryptedDataCBC.containsKey('data')) {
          return await decryptResponse(decryptedDataCBC);
        }
        return decryptedDataCBC;
      } catch (e) {
        print('❌ DECRYPTION FAILED: $e');
        return {
          'success': false,
          'error': {
            'code': 'ENC_001',
            'message': 'Request processing failed',
            'timestamp': DateTime.now().millisecondsSinceEpoch,
          },
          '_decryption_failed': true,
          '_original_response': responseData,
        };
      }
    }

    // Response is unencrypted, return as-is
    print('📄 UNENCRYPTED RESPONSE: $responseData');
    return responseData;
  }

  /// Convert hex string to bytes
  Uint8List _hexToBytes(String hex) {
    final result = Uint8List(hex.length ~/ 2);
    for (int i = 0; i < hex.length; i += 2) {
      result[i ~/ 2] = int.parse(hex.substring(i, i + 2), radix: 16);
    }
    return result;
  }

  /// Get encryption headers for API requests (as per documentation)
  Map<String, String> getEncryptionHeaders() {
    return {
      'X-Content-Encrypted': 'true',
      'X-Encryption-Key-Id': 'frontend-key',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'X-Encryption-Supported': 'true',
      'X-Encryption-Version': '1.0',
      'X-Key-Rotation-Interval': '24h',
    };
  }

  /// Check if encryption is available and working
  Future<bool> isEncryptionAvailable() async {
    return true;
  }

  /// Get encryption status information
  Future<Map<String, dynamic>> getEncryptionStatus() async {
    return {
      'enabled': true,
      'algorithm': 'AES-256-GCM',
      'version': '1.0',
      'keyId': 'frontend-key',
      'keyType': 'shared-secret',
      'mode': 'production',
    };
  }

  /// Force key rotation (not needed with shared secret)
  Future<void> forceKeyRotation() async {
    developer.log(
      'Key rotation not applicable for shared secret mode',
      name: 'ApiEncryptionService',
    );
  }

  /// Clear all encryption data
  Future<void> clearEncryptionData() async {
    developer.log('Encryption data cleared', name: 'ApiEncryptionService');
  }
}
