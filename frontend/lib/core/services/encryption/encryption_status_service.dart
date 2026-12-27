import 'dart:convert';
import 'dart:developer' as developer;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'e2e_encryption_service.dart';
import 'e2e_key_manager.dart';
import '../api_service.dart';

/// Service for tracking and managing encryption status across the app
class EncryptionStatusService {
  static final EncryptionStatusService _instance = EncryptionStatusService._internal();
  factory EncryptionStatusService() => _instance;
  EncryptionStatusService._internal();

  static const String _encryptionStatusKey = 'encryption_status';
  static const String _chatEncryptionStatusKey = 'chat_encryption_status';
  
  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
    ),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  final E2EEncryptionService _e2eService = E2EEncryptionService();
  final E2EKeyManager _keyManager = E2EKeyManager();
  final ApiService _apiService = ApiService();
  
  bool _isInitialized = false;
  Map<String, ChatEncryptionStatus> _chatStatuses = {};

  /// Initialize the encryption status service
  Future<void> initialize() async {
    if (_isInitialized) return;
    
    try {
      await _e2eService.initialize();
      await _keyManager.initialize();
      await _loadChatStatuses();
      
      _isInitialized = true;
      developer.log('EncryptionStatusService initialized successfully', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Failed to initialize EncryptionStatusService: $e', name: 'EncryptionStatusService');
      rethrow;
    }
  }

  /// Load chat encryption statuses from storage
  Future<void> _loadChatStatuses() async {
    try {
      final statusStr = await _secureStorage.read(key: _chatEncryptionStatusKey);
      if (statusStr != null) {
        final statusData = jsonDecode(statusStr) as Map<String, dynamic>;
        
        _chatStatuses = statusData.map((key, value) => 
          MapEntry(key, ChatEncryptionStatus.fromJson(value))
        );
      }
    } catch (e) {
      developer.log('Error loading chat statuses: $e', name: 'EncryptionStatusService');
      _chatStatuses = {};
    }
  }

  /// Save chat encryption statuses to storage
  Future<void> _saveChatStatuses() async {
    try {
      final statusData = _chatStatuses.map((key, value) => 
        MapEntry(key, value.toJson())
      );
      
      await _secureStorage.write(
        key: _chatEncryptionStatusKey,
        value: jsonEncode(statusData),
      );
    } catch (e) {
      developer.log('Error saving chat statuses: $e', name: 'EncryptionStatusService');
    }
  }

  /// Update encryption status for a chat
  Future<void> updateChatEncryptionStatus(String chatId, {
    bool? isEncrypted,
    String? encryptionType,
    DateTime? lastKeyRotation,
    String? error,
  }) async {
    await _ensureInitialized();
    
    try {
      final currentStatus = _chatStatuses[chatId] ?? ChatEncryptionStatus(
        chatId: chatId,
        isEncrypted: false,
        encryptionType: null,
        lastUpdated: DateTime.now(),
      );

      final updatedStatus = ChatEncryptionStatus(
        chatId: chatId,
        isEncrypted: isEncrypted ?? currentStatus.isEncrypted,
        encryptionType: encryptionType ?? currentStatus.encryptionType,
        lastKeyRotation: lastKeyRotation ?? currentStatus.lastKeyRotation,
        lastUpdated: DateTime.now(),
        error: error,
      );

      _chatStatuses[chatId] = updatedStatus;
      await _saveChatStatuses();
      
      developer.log('Updated encryption status for chat: $chatId', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Failed to update chat encryption status: $e', name: 'EncryptionStatusService');
    }
  }

  /// Get encryption status for a specific chat
  Future<ChatEncryptionStatus?> getChatEncryptionStatus(String chatId) async {
    await _ensureInitialized();
    
    try {
      // Check if we have cached status
      if (_chatStatuses.containsKey(chatId)) {
        return _chatStatuses[chatId];
      }

      // Check actual encryption status
      final e2eStatus = await _e2eService.getEncryptionStatus(chatId);
      
      final status = ChatEncryptionStatus(
        chatId: chatId,
        isEncrypted: e2eStatus.isEncrypted,
        encryptionType: e2eStatus.algorithm,
        lastKeyRotation: e2eStatus.lastKeyRotation,
        lastUpdated: DateTime.now(),
      );

      _chatStatuses[chatId] = status;
      await _saveChatStatuses();
      
      return status;
    } catch (e) {
      developer.log('Error getting chat encryption status: $e', name: 'EncryptionStatusService');
      return null;
    }
  }

  /// Get comprehensive encryption status for the app
  Future<AppEncryptionStatus> getAppEncryptionStatus() async {
    await _ensureInitialized();
    
    try {
      // Get API encryption status
      final apiEncryptionAvailable = await _apiService.isEncryptionAvailable();
      final apiEncryptionEnabled = _apiService.isEncryptionEnabled;

      // Get E2E encryption status
      final e2eTestResult = await _e2eService.testEncryption();

      // Get key management status
      final keyMgmtStatus = await _keyManager.getStatus();

      // Count encrypted chats
      final encryptedChats = _chatStatuses.values
          .where((status) => status.isEncrypted)
          .length;

      return AppEncryptionStatus(
        apiEncryption: ApiEncryptionStatus(
          enabled: apiEncryptionEnabled,
          available: apiEncryptionAvailable,
        ),
        e2eEncryption: E2EEncryptionAppStatus(
          available: e2eTestResult,
          encryptedChats: encryptedChats,
          totalChats: _chatStatuses.length,
        ),
        keyManagement: keyMgmtStatus,
        lastUpdated: DateTime.now(),
      );
    } catch (e) {
      developer.log('Error getting app encryption status: $e', name: 'EncryptionStatusService');
      return AppEncryptionStatus(
        apiEncryption: ApiEncryptionStatus(enabled: false, available: false),
        e2eEncryption: E2EEncryptionAppStatus(
          available: false,
          encryptedChats: 0,
          totalChats: 0,
        ),
        keyManagement: KeyManagementStatus(
          deviceId: 'unknown',
          scheduledRotations: 0,
          hasBackup: false,
          error: e.toString(),
        ),
        lastUpdated: DateTime.now(),
        error: e.toString(),
      );
    }
  }

  /// Get all chat encryption statuses
  Future<Map<String, ChatEncryptionStatus>> getAllChatStatuses() async {
    await _ensureInitialized();
    return Map.from(_chatStatuses);
  }

  /// Remove chat encryption status (when chat is deleted)
  Future<void> removeChatStatus(String chatId) async {
    await _ensureInitialized();
    
    try {
      _chatStatuses.remove(chatId);
      await _saveChatStatuses();
      
      developer.log('Removed encryption status for chat: $chatId', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Failed to remove chat status: $e', name: 'EncryptionStatusService');
    }
  }

  /// Sync encryption status with server
  Future<void> syncWithServer() async {
    await _ensureInitialized();
    
    try {
      // Sync keys first
      await _keyManager.syncKeys();
      
      // Update chat statuses based on current encryption state
      for (final chatId in _chatStatuses.keys.toList()) {
        final e2eStatus = await _e2eService.getEncryptionStatus(chatId);
        await updateChatEncryptionStatus(
          chatId,
          isEncrypted: e2eStatus.isEncrypted,
          encryptionType: e2eStatus.algorithm,
          lastKeyRotation: e2eStatus.lastKeyRotation,
        );
      }
      
      developer.log('Encryption status synced with server', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Failed to sync encryption status: $e', name: 'EncryptionStatusService');
    }
  }

  /// Perform maintenance tasks (key rotation, cleanup, etc.)
  Future<void> performMaintenance() async {
    await _ensureInitialized();
    
    try {
      // Perform scheduled key rotations
      await _keyManager.performScheduledRotations();
      
      // Clean up old chat statuses (older than 30 days with no activity)
      final cutoffDate = DateTime.now().subtract(const Duration(days: 30));
      final toRemove = <String>[];
      
      for (final entry in _chatStatuses.entries) {
        if (entry.value.lastUpdated.isBefore(cutoffDate)) {
          toRemove.add(entry.key);
        }
      }
      
      for (final chatId in toRemove) {
        _chatStatuses.remove(chatId);
      }
      
      if (toRemove.isNotEmpty) {
        await _saveChatStatuses();
        developer.log('Cleaned up ${toRemove.length} old chat statuses', name: 'EncryptionStatusService');
      }
      
      // Create key backup
      await _keyManager.createKeyBackup();
      
      developer.log('Encryption maintenance completed', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Error during encryption maintenance: $e', name: 'EncryptionStatusService');
    }
  }

  /// Clear all encryption status data
  Future<void> clearAllData() async {
    try {
      await _secureStorage.delete(key: _encryptionStatusKey);
      await _secureStorage.delete(key: _chatEncryptionStatusKey);
      
      _chatStatuses.clear();
      _isInitialized = false;
      
      developer.log('All encryption status data cleared', name: 'EncryptionStatusService');
    } catch (e) {
      developer.log('Failed to clear encryption status data: $e', name: 'EncryptionStatusService');
    }
  }

  /// Ensure the service is initialized
  Future<void> _ensureInitialized() async {
    if (!_isInitialized) {
      await initialize();
    }
  }
}

/// Chat-specific encryption status
class ChatEncryptionStatus {
  final String chatId;
  final bool isEncrypted;
  final String? encryptionType;
  final DateTime? lastKeyRotation;
  final DateTime lastUpdated;
  final String? error;

  const ChatEncryptionStatus({
    required this.chatId,
    required this.isEncrypted,
    this.encryptionType,
    this.lastKeyRotation,
    required this.lastUpdated,
    this.error,
  });

  Map<String, dynamic> toJson() => {
    'chatId': chatId,
    'isEncrypted': isEncrypted,
    'encryptionType': encryptionType,
    'lastKeyRotation': lastKeyRotation?.toIso8601String(),
    'lastUpdated': lastUpdated.toIso8601String(),
    'error': error,
  };

  factory ChatEncryptionStatus.fromJson(Map<String, dynamic> json) => ChatEncryptionStatus(
    chatId: json['chatId'],
    isEncrypted: json['isEncrypted'] ?? false,
    encryptionType: json['encryptionType'],
    lastKeyRotation: json['lastKeyRotation'] != null 
        ? DateTime.parse(json['lastKeyRotation']) 
        : null,
    lastUpdated: DateTime.parse(json['lastUpdated']),
    error: json['error'],
  );
}

/// App-wide encryption status
class AppEncryptionStatus {
  final ApiEncryptionStatus apiEncryption;
  final E2EEncryptionAppStatus e2eEncryption;
  final KeyManagementStatus keyManagement;
  final DateTime lastUpdated;
  final String? error;

  const AppEncryptionStatus({
    required this.apiEncryption,
    required this.e2eEncryption,
    required this.keyManagement,
    required this.lastUpdated,
    this.error,
  });

  Map<String, dynamic> toJson() => {
    'apiEncryption': apiEncryption.toJson(),
    'e2eEncryption': e2eEncryption.toJson(),
    'keyManagement': keyManagement.toJson(),
    'lastUpdated': lastUpdated.toIso8601String(),
    'error': error,
  };
}

/// API encryption status
class ApiEncryptionStatus {
  final bool enabled;
  final bool available;

  const ApiEncryptionStatus({
    required this.enabled,
    required this.available,
  });

  Map<String, dynamic> toJson() => {
    'enabled': enabled,
    'available': available,
  };
}

/// E2E encryption app status
class E2EEncryptionAppStatus {
  final bool available;
  final int encryptedChats;
  final int totalChats;

  const E2EEncryptionAppStatus({
    required this.available,
    required this.encryptedChats,
    required this.totalChats,
  });

  Map<String, dynamic> toJson() => {
    'available': available,
    'encryptedChats': encryptedChats,
    'totalChats': totalChats,
  };
}