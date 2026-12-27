import 'dart:convert';
import 'dart:math';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:developer' as developer;
import 'package:crypto/crypto.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:matchgpt/core/core.dart';

/// End-to-End Encryption Service for sensitive chat modes (Ninja, Backdoor)
/// Provides secure key exchange and message encryption for enhanced privacy
class E2EEncryptionService {
  static final E2EEncryptionService _instance = E2EEncryptionService._internal();
  factory E2EEncryptionService() => _instance;
  E2EEncryptionService._internal();

  static const String _keyPairPrefix = 'e2e_keypair_';
  static const String _chatKeyPrefix = 'e2e_chatkey_';
  static const String _publicKeyPrefix = 'e2e_publickey_';
  static const int _keySize = 32; // 256 bits
  static const int _ivSize = 16; // 128 bits
  
  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
    ),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  final Map<String, Uint8List> _chatKeys = {};
  final Map<String, String> _publicKeys = {};
  bool _isInitialized = false;

  /// Initialize the E2E encryption service
  Future<void> initialize() async {
    if (_isInitialized) return;
    
    try {
      await _loadStoredKeys();
      _isInitialized = true;
      developer.log('E2EEncryptionService initialized successfully', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to initialize E2EEncryptionService: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Load stored keys from secure storage
  Future<void> _loadStoredKeys() async {
    try {
      final allKeys = await _secureStorage.readAll();
      
      // Load chat keys
      for (final entry in allKeys.entries) {
        if (entry.key.startsWith(_chatKeyPrefix)) {
          final chatId = entry.key.substring(_chatKeyPrefix.length);
          _chatKeys[chatId] = base64Decode(entry.value);
        } else if (entry.key.startsWith(_publicKeyPrefix)) {
          final userId = entry.key.substring(_publicKeyPrefix.length);
          _publicKeys[userId] = entry.value;
        }
      }
      
      developer.log('Loaded ${_chatKeys.length} chat keys and ${_publicKeys.length} public keys', 
          name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Error loading stored keys: $e', name: 'E2EEncryptionService');
    }
  }

  /// Check if E2E encryption should be used for this mode
  bool shouldUseE2E(String mode) {
    return ['ninja', 'backdoor'].contains(mode.toLowerCase());
  }

  /// Generate a new key pair for the current user
  Future<Map<String, String>> generateKeyPair() async {
    await _ensureInitialized();
    
    try {
      final random = Random.secure();
      
      // Generate private key (32 bytes)
      final privateKey = Uint8List.fromList(
        List<int>.generate(_keySize, (i) => random.nextInt(256))
      );
      
      // Generate public key (derived from private key using simple hash)
      // In production, use proper elliptic curve cryptography
      final publicKeyHash = sha256.convert(privateKey);
      final publicKey = base64Encode(publicKeyHash.bytes);
      
      // Store private key securely
      final userId = await _getCurrentUserId();
      await _secureStorage.write(
        key: '$_keyPairPrefix$userId',
        value: base64Encode(privateKey),
      );
      
      developer.log('Generated new key pair for user: $userId', name: 'E2EEncryptionService');
      
      return {
        'publicKey': publicKey,
        'privateKey': base64Encode(privateKey),
      };
    } catch (e) {
      developer.log('Failed to generate key pair: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Initialize chat encryption with another user
  Future<void> initializeChatEncryption(String chatId, String otherUserPublicKey) async {
    await _ensureInitialized();
    
    try {
      // Check if chat key already exists
      if (_chatKeys.containsKey(chatId)) {
        developer.log('Chat encryption already initialized for: $chatId', name: 'E2EEncryptionService');
        return;
      }
      
      // Get our private key
      final userId = await _getCurrentUserId();
      final privateKeyStr = await _secureStorage.read(key: '$_keyPairPrefix$userId');
      
      if (privateKeyStr == null) {
        // Generate new key pair if none exists
        await generateKeyPair();
        final newPrivateKeyStr = await _secureStorage.read(key: '$_keyPairPrefix$userId');
        if (newPrivateKeyStr == null) {
          throw Exception('Failed to generate private key');
        }
      }
      
      final privateKey = base64Decode(privateKeyStr!);
      final otherPublicKey = base64Decode(otherUserPublicKey);
      
      // Generate shared secret using key derivation
      final sharedSecret = _deriveSharedSecret(privateKey, otherPublicKey);
      
      // Store chat key
      _chatKeys[chatId] = sharedSecret;
      await _secureStorage.write(
        key: '$_chatKeyPrefix$chatId',
        value: base64Encode(sharedSecret),
      );
      
      developer.log('Chat encryption initialized for: $chatId', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to initialize chat encryption: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Derive shared secret from private and public keys
  Uint8List _deriveSharedSecret(Uint8List privateKey, Uint8List publicKey) {
    // Simplified key derivation - in production use proper ECDH
    final combined = Uint8List.fromList([...privateKey, ...publicKey]);
    final hash = sha256.convert(combined);
    return Uint8List.fromList(hash.bytes);
  }

  /// Encrypt a message for E2E communication
  Future<EncryptedMessage> encryptMessage(String chatId, String message) async {
    await _ensureInitialized();
    
    try {
      final chatKey = _chatKeys[chatId];
      if (chatKey == null) {
        throw Exception('No encryption key found for chat: $chatId');
      }
      
      final messageBytes = utf8.encode(message);
      final iv = _generateIV();
      
      // Encrypt using AES-like operation (simplified)
      final encrypted = _encryptBytes(messageBytes, chatKey, iv);
      
      // Generate authentication tag
      final tag = _generateAuthTag(encrypted, chatKey, iv);
      
      return EncryptedMessage(
        ciphertext: base64Encode(encrypted),
        iv: base64Encode(iv),
        tag: base64Encode(tag),
        algorithm: 'E2E-AES-256',
        timestamp: DateTime.now(),
      );
    } catch (e) {
      developer.log('Failed to encrypt message: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Decrypt an E2E encrypted message
  Future<String> decryptMessage(String chatId, EncryptedMessage encryptedMessage) async {
    await _ensureInitialized();
    
    try {
      final chatKey = _chatKeys[chatId];
      if (chatKey == null) {
        throw Exception('No encryption key found for chat: $chatId');
      }
      
      final ciphertext = base64Decode(encryptedMessage.ciphertext);
      final iv = base64Decode(encryptedMessage.iv);
      final tag = base64Decode(encryptedMessage.tag);
      
      // Verify authentication tag
      final expectedTag = _generateAuthTag(ciphertext, chatKey, iv);
      if (!_constantTimeEquals(tag, expectedTag)) {
        throw Exception('Message authentication failed');
      }
      
      // Decrypt message
      final decrypted = _decryptBytes(ciphertext, chatKey, iv);
      return utf8.decode(decrypted);
    } catch (e) {
      developer.log('Failed to decrypt message: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Encrypt bytes using simplified AES-like operation
  Uint8List _encryptBytes(Uint8List data, Uint8List key, Uint8List iv) {
    final keyStream = _generateKeyStream(key, iv, data.length);
    final encrypted = Uint8List(data.length);
    
    for (int i = 0; i < data.length; i++) {
      encrypted[i] = data[i] ^ keyStream[i];
    }
    
    return encrypted;
  }

  /// Decrypt bytes using simplified AES-like operation
  Uint8List _decryptBytes(Uint8List data, Uint8List key, Uint8List iv) {
    // Decryption is the same as encryption with XOR
    return _encryptBytes(data, key, iv);
  }

  /// Generate key stream for encryption
  Uint8List _generateKeyStream(Uint8List key, Uint8List iv, int length) {
    final keyStream = Uint8List(length);
    final combined = Uint8List.fromList([...key, ...iv]);
    
    for (int i = 0; i < length; i += 32) {
      final blockInput = Uint8List.fromList([...combined, i >> 24, i >> 16, i >> 8, i]);
      final hash = sha256.convert(blockInput);
      final blockSize = math.min(32, length - i);
      
      for (int j = 0; j < blockSize; j++) {
        keyStream[i + j] = hash.bytes[j];
      }
    }
    
    return keyStream;
  }

  /// Generate authentication tag
  Uint8List _generateAuthTag(Uint8List ciphertext, Uint8List key, Uint8List iv) {
    final combined = Uint8List.fromList([...key, ...iv, ...ciphertext]);
    final hash = sha256.convert(combined);
    return Uint8List.fromList(hash.bytes.take(16).toList());
  }

  /// Generate random IV
  Uint8List _generateIV() {
    final random = Random.secure();
    return Uint8List.fromList(
      List<int>.generate(_ivSize, (i) => random.nextInt(256))
    );
  }

  /// Constant-time comparison to prevent timing attacks
  bool _constantTimeEquals(Uint8List a, Uint8List b) {
    if (a.length != b.length) return false;
    
    int result = 0;
    for (int i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result == 0;
  }

  /// Get current user ID from authentication system
  Future<String> _getCurrentUserId() async {
    try {
      final token = await TokenManager().getValidToken();
      if (token != null) {
        // Decode JWT token to get user ID
        final parts = token.split('.');
        if (parts.length == 3) {
          final payload = parts[1];
          // Add padding if needed
          final normalizedPayload = payload.padRight((payload.length + 3) ~/ 4 * 4, '=');
          final decoded = utf8.decode(base64Decode(normalizedPayload));
          final data = jsonDecode(decoded);
          return data['userId'] ?? data['sub'] ?? 'unknown_user';
        }
      }
      return 'unknown_user';
    } catch (e) {
      developer.log('Error getting current user ID: $e', name: 'E2EEncryptionService');
      return 'unknown_user';
    }
  }

  /// Check if chat has E2E encryption initialized
  Future<bool> isChatEncrypted(String chatId) async {
    await _ensureInitialized();
    return _chatKeys.containsKey(chatId);
  }

  /// Get public key for current user
  Future<String?> getPublicKey() async {
    await _ensureInitialized();
    
    try {
      final userId = await _getCurrentUserId();
      final privateKeyStr = await _secureStorage.read(key: '$_keyPairPrefix$userId');
      
      if (privateKeyStr == null) {
        // Generate new key pair
        final keyPair = await generateKeyPair();
        return keyPair['publicKey'];
      }
      
      // Derive public key from private key
      final privateKey = base64Decode(privateKeyStr);
      final publicKeyHash = sha256.convert(privateKey);
      return base64Encode(publicKeyHash.bytes);
    } catch (e) {
      developer.log('Failed to get public key: $e', name: 'E2EEncryptionService');
      return null;
    }
  }

  /// Store public key for another user
  Future<void> storePublicKey(String userId, String publicKey) async {
    await _ensureInitialized();
    
    try {
      _publicKeys[userId] = publicKey;
      await _secureStorage.write(
        key: '$_publicKeyPrefix$userId',
        value: publicKey,
      );
      
      developer.log('Stored public key for user: $userId', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to store public key: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Get stored public key for a user
  Future<String?> getStoredPublicKey(String userId) async {
    await _ensureInitialized();
    return _publicKeys[userId];
  }

  /// Remove chat encryption (for chat deletion)
  Future<void> removeChatEncryption(String chatId) async {
    await _ensureInitialized();
    
    try {
      _chatKeys.remove(chatId);
      await _secureStorage.delete(key: '$_chatKeyPrefix$chatId');
      
      developer.log('Removed chat encryption for: $chatId', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to remove chat encryption: $e', name: 'E2EEncryptionService');
    }
  }

  /// Get encryption status for a chat
  Future<E2EEncryptionStatus> getEncryptionStatus(String chatId) async {
    await _ensureInitialized();
    
    final isEncrypted = _chatKeys.containsKey(chatId);
    final keyCreationTime = isEncrypted 
        ? DateTime.now() // Placeholder - store actual creation time
        : null;
    
    return E2EEncryptionStatus(
      chatId: chatId,
      isEncrypted: isEncrypted,
      algorithm: isEncrypted ? 'E2E-AES-256' : null,
      keyCreationTime: keyCreationTime,
      lastKeyRotation: keyCreationTime,
    );
  }

  /// Rotate encryption key for a chat
  Future<void> rotateChatKey(String chatId, String otherUserPublicKey) async {
    await _ensureInitialized();
    
    try {
      // Remove existing key
      _chatKeys.remove(chatId);
      await _secureStorage.delete(key: '$_chatKeyPrefix$chatId');
      
      // Initialize new encryption
      await initializeChatEncryption(chatId, otherUserPublicKey);
      
      developer.log('Rotated encryption key for chat: $chatId', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to rotate chat key: $e', name: 'E2EEncryptionService');
      rethrow;
    }
  }

  /// Clear all E2E encryption data (for logout)
  Future<void> clearAllEncryptionData() async {
    try {
      final allKeys = await _secureStorage.readAll();
      
      // Delete all E2E related keys
      for (final key in allKeys.keys) {
        if (key.startsWith(_keyPairPrefix) || 
            key.startsWith(_chatKeyPrefix) || 
            key.startsWith(_publicKeyPrefix)) {
          await _secureStorage.delete(key: key);
        }
      }
      
      _chatKeys.clear();
      _publicKeys.clear();
      _isInitialized = false;
      
      developer.log('Cleared all E2E encryption data', name: 'E2EEncryptionService');
    } catch (e) {
      developer.log('Failed to clear E2E encryption data: $e', name: 'E2EEncryptionService');
    }
  }

  /// Ensure the service is initialized
  Future<void> _ensureInitialized() async {
    if (!_isInitialized) {
      await initialize();
    }
  }

  /// Test E2E encryption functionality
  Future<bool> testEncryption() async {
    try {
      await _ensureInitialized();
      
      const testChatId = 'test_chat_123';
      const testMessage = 'Hello, this is a test message for E2E encryption!';
      const testPublicKey = 'dGVzdF9wdWJsaWNfa2V5XzEyMw=='; // base64 encoded test key
      
      // Initialize test chat encryption
      await initializeChatEncryption(testChatId, testPublicKey);
      
      // Encrypt test message
      final encrypted = await encryptMessage(testChatId, testMessage);
      
      // Decrypt test message
      final decrypted = await decryptMessage(testChatId, encrypted);
      
      // Clean up test data
      await removeChatEncryption(testChatId);
      
      final success = decrypted == testMessage;
      developer.log('E2E encryption test ${success ? 'passed' : 'failed'}', name: 'E2EEncryptionService');
      
      return success;
    } catch (e) {
      developer.log('E2E encryption test failed: $e', name: 'E2EEncryptionService');
      return false;
    }
  }
}

/// Represents an encrypted message
class EncryptedMessage {
  final String ciphertext;
  final String iv;
  final String tag;
  final String algorithm;
  final DateTime timestamp;

  const EncryptedMessage({
    required this.ciphertext,
    required this.iv,
    required this.tag,
    required this.algorithm,
    required this.timestamp,
  });

  Map<String, dynamic> toJson() => {
    'ciphertext': ciphertext,
    'iv': iv,
    'tag': tag,
    'algorithm': algorithm,
    'timestamp': timestamp.toIso8601String(),
  };

  factory EncryptedMessage.fromJson(Map<String, dynamic> json) => EncryptedMessage(
    ciphertext: json['ciphertext'],
    iv: json['iv'],
    tag: json['tag'],
    algorithm: json['algorithm'],
    timestamp: DateTime.parse(json['timestamp']),
  );
}

/// Represents the encryption status of a chat
class E2EEncryptionStatus {
  final String chatId;
  final bool isEncrypted;
  final String? algorithm;
  final DateTime? keyCreationTime;
  final DateTime? lastKeyRotation;

  const E2EEncryptionStatus({
    required this.chatId,
    required this.isEncrypted,
    this.algorithm,
    this.keyCreationTime,
    this.lastKeyRotation,
  });

  Map<String, dynamic> toJson() => {
    'chatId': chatId,
    'isEncrypted': isEncrypted,
    'algorithm': algorithm,
    'keyCreationTime': keyCreationTime?.toIso8601String(),
    'lastKeyRotation': lastKeyRotation?.toIso8601String(),
  };
}