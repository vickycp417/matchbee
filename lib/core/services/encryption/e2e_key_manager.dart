import 'dart:convert';
import 'dart:developer' as developer;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:matchgpt/core/core.dart';
import 'e2e_encryption_service.dart';

/// E2E Key Management Service
/// Handles key storage, synchronization, rotation, and device management
class E2EKeyManager {
  static final E2EKeyManager _instance = E2EKeyManager._internal();
  factory E2EKeyManager() => _instance;
  E2EKeyManager._internal();

  static const String _deviceIdKey = 'e2e_device_id';
  static const String _keyBackupKey = 'e2e_key_backup';
  static const String _syncStatusKey = 'e2e_sync_status';
  static const String _lastSyncKey = 'e2e_last_sync';
  static const String _keyRotationScheduleKey = 'e2e_rotation_schedule';
  
  final FlutterSecureStorage _secureStorage = const FlutterSecureStorage(
    aOptions: AndroidOptions(
      encryptedSharedPreferences: true,
    ),
    iOptions: IOSOptions(
      accessibility: KeychainAccessibility.first_unlock_this_device,
    ),
  );

  final ApiService _apiService = ApiService();
  final E2EEncryptionService _encryptionService = E2EEncryptionService();
  
  String? _deviceId;
  bool _isInitialized = false;

  /// Initialize the key manager
  Future<void> initialize() async {
    if (_isInitialized) return;
    
    try {
      await _loadDeviceId();
      await _encryptionService.initialize();
      _isInitialized = true;
      
      developer.log('E2EKeyManager initialized successfully', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to initialize E2EKeyManager: $e', name: 'E2EKeyManager');
      rethrow;
    }
  }

  /// Load or generate device ID
  Future<void> _loadDeviceId() async {
    try {
      _deviceId = await _secureStorage.read(key: _deviceIdKey);
      
      if (_deviceId == null) {
        _deviceId = _generateDeviceId();
        await _secureStorage.write(key: _deviceIdKey, value: _deviceId!);
        developer.log('Generated new device ID', name: 'E2EKeyManager');
      }
    } catch (e) {
      developer.log('Error loading device ID: $e', name: 'E2EKeyManager');
      rethrow;
    }
  }

  /// Generate a unique device ID
  String _generateDeviceId() {
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final random = DateTime.now().microsecondsSinceEpoch % 1000000;
    return 'device_${timestamp}_$random';
  }

  /// Get current device ID
  Future<String> getDeviceId() async {
    await _ensureInitialized();
    return _deviceId!;
  }

  /// Sync keys with server
  Future<KeySyncResult> syncKeys() async {
    await _ensureInitialized();
    
    try {
      final headers = await _getAuthHeaders();
      final deviceId = await getDeviceId();
      
      // Get local key backup
      final localBackup = await _getLocalKeyBackup();
      
      // Request sync from server
      final response = await _apiService.post('/api/e2e/sync', {
        'deviceId': deviceId,
        'localBackup': localBackup,
        'lastSync': await _getLastSyncTime(),
      }, headers: headers);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data = jsonDecode(response.body);
        final syncResult = KeySyncResult.fromJson(data);
        
        // Apply server changes if any
        if (syncResult.hasUpdates) {
          await _applyServerUpdates(syncResult);
        }
        
        // Update last sync time
        await _updateLastSyncTime();
        
        developer.log('Key sync completed successfully', name: 'E2EKeyManager');
        return syncResult;
      } else {
        throw Exception('Sync failed with status: ${response.statusCode}');
      }
    } catch (e) {
      developer.log('Key sync failed: $e', name: 'E2EKeyManager');
      return KeySyncResult(
        success: false,
        error: e.toString(),
        hasUpdates: false,
        syncedChats: [],
        conflictedChats: [],
      );
    }
  }

  /// Get local key backup
  Future<Map<String, dynamic>?> _getLocalKeyBackup() async {
    try {
      final backupStr = await _secureStorage.read(key: _keyBackupKey);
      if (backupStr != null) {
        return jsonDecode(backupStr);
      }
      return null;
    } catch (e) {
      developer.log('Error getting local key backup: $e', name: 'E2EKeyManager');
      return null;
    }
  }

  /// Create key backup
  Future<void> createKeyBackup() async {
    await _ensureInitialized();
    
    try {
      final allKeys = await _secureStorage.readAll();
      final keyBackup = <String, dynamic>{};
      
      // Backup E2E related keys
      for (final entry in allKeys.entries) {
        if (entry.key.startsWith('e2e_')) {
          keyBackup[entry.key] = entry.value;
        }
      }
      
      keyBackup['timestamp'] = DateTime.now().toIso8601String();
      keyBackup['deviceId'] = _deviceId;
      
      await _secureStorage.write(
        key: _keyBackupKey,
        value: jsonEncode(keyBackup),
      );
      
      developer.log('Key backup created', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to create key backup: $e', name: 'E2EKeyManager');
      rethrow;
    }
  }

  /// Restore keys from backup
  Future<void> restoreFromBackup(Map<String, dynamic> backup) async {
    await _ensureInitialized();
    
    try {
      for (final entry in backup.entries) {
        if (entry.key.startsWith('e2e_') && entry.key != _keyBackupKey) {
          await _secureStorage.write(key: entry.key, value: entry.value.toString());
        }
      }
      
      // Reinitialize encryption service to load restored keys
      await _encryptionService.initialize();
      
      developer.log('Keys restored from backup', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to restore from backup: $e', name: 'E2EKeyManager');
      rethrow;
    }
  }

  /// Apply server updates from sync
  Future<void> _applyServerUpdates(KeySyncResult syncResult) async {
    try {
      for (final chatUpdate in syncResult.syncedChats) {
        if (chatUpdate.action == 'update_key') {
          // Update chat key
          await _secureStorage.write(
            key: 'e2e_chatkey_${chatUpdate.chatId}',
            value: chatUpdate.keyData!,
          );
        } else if (chatUpdate.action == 'remove_key') {
          // Remove chat key
          await _secureStorage.delete(key: 'e2e_chatkey_${chatUpdate.chatId}');
        }
      }
      
      developer.log('Applied ${syncResult.syncedChats.length} server updates', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to apply server updates: $e', name: 'E2EKeyManager');
    }
  }

  /// Get last sync time
  Future<String?> _getLastSyncTime() async {
    return await _secureStorage.read(key: _lastSyncKey);
  }

  /// Update last sync time
  Future<void> _updateLastSyncTime() async {
    await _secureStorage.write(
      key: _lastSyncKey,
      value: DateTime.now().toIso8601String(),
    );
  }

  /// Schedule automatic key rotation
  Future<void> scheduleKeyRotation(String chatId, Duration interval) async {
    await _ensureInitialized();
    
    try {
      final schedule = await _getRotationSchedule();
      schedule[chatId] = {
        'interval': interval.inHours,
        'nextRotation': DateTime.now().add(interval).toIso8601String(),
        'lastRotation': DateTime.now().toIso8601String(),
      };
      
      await _saveRotationSchedule(schedule);
      
      developer.log('Key rotation scheduled for chat: $chatId', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to schedule key rotation: $e', name: 'E2EKeyManager');
    }
  }

  /// Check and perform scheduled key rotations
  Future<void> performScheduledRotations() async {
    await _ensureInitialized();
    
    try {
      final schedule = await _getRotationSchedule();
      final now = DateTime.now();
      
      for (final entry in schedule.entries) {
        final chatId = entry.key;
        final rotationData = entry.value;
        final nextRotation = DateTime.parse(rotationData['nextRotation']);
        
        if (now.isAfter(nextRotation)) {
          try {
            // Perform key rotation
            await _rotateKeyForChat(chatId);
            
            // Update schedule
            final interval = Duration(hours: rotationData['interval']);
            rotationData['nextRotation'] = now.add(interval).toIso8601String();
            rotationData['lastRotation'] = now.toIso8601String();
            
            developer.log('Performed scheduled key rotation for chat: $chatId', name: 'E2EKeyManager');
          } catch (e) {
            developer.log('Failed to rotate key for chat $chatId: $e', name: 'E2EKeyManager');
          }
        }
      }
      
      await _saveRotationSchedule(schedule);
    } catch (e) {
      developer.log('Error performing scheduled rotations: $e', name: 'E2EKeyManager');
    }
  }

  /// Rotate key for a specific chat
  Future<void> _rotateKeyForChat(String chatId) async {
    try {
      // Get other user ID from chat (this would need to be stored or retrieved)
      final otherUserId = await _getOtherUserIdFromChat(chatId);
      
      if (otherUserId != null) {
        // Get other user's public key
        final publicKey = await _getPublicKeyForUser(otherUserId);
        
        if (publicKey != null) {
          await _encryptionService.rotateChatKey(chatId, publicKey);
        }
      }
    } catch (e) {
      developer.log('Failed to rotate key for chat $chatId: $e', name: 'E2EKeyManager');
      rethrow;
    }
  }

  /// Get rotation schedule
  Future<Map<String, dynamic>> _getRotationSchedule() async {
    try {
      final scheduleStr = await _secureStorage.read(key: _keyRotationScheduleKey);
      if (scheduleStr != null) {
        return jsonDecode(scheduleStr);
      }
      return {};
    } catch (e) {
      developer.log('Error getting rotation schedule: $e', name: 'E2EKeyManager');
      return {};
    }
  }

  /// Save rotation schedule
  Future<void> _saveRotationSchedule(Map<String, dynamic> schedule) async {
    try {
      await _secureStorage.write(
        key: _keyRotationScheduleKey,
        value: jsonEncode(schedule),
      );
    } catch (e) {
      developer.log('Error saving rotation schedule: $e', name: 'E2EKeyManager');
    }
  }

  /// Get other user ID from chat (placeholder - would need actual implementation)
  Future<String?> _getOtherUserIdFromChat(String chatId) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/chats/$chatId/participants', headers: headers);
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final participants = data['participants'] as List?;
        
        if (participants != null && participants.length >= 2) {
          // Return the other participant (not current user)
          // This is a simplified implementation
          return participants[1]['userId'];
        }
      }
      
      return null;
    } catch (e) {
      developer.log('Error getting other user ID: $e', name: 'E2EKeyManager');
      return null;
    }
  }

  /// Get public key for a user
  Future<String?> _getPublicKeyForUser(String userId) async {
    try {
      final headers = await _getAuthHeaders();
      final response = await _apiService.get('/api/users/$userId/public-key', headers: headers);
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return data['publicKey'];
      }
      
      return null;
    } catch (e) {
      developer.log('Error getting public key for user: $e', name: 'E2EKeyManager');
      return null;
    }
  }

  /// Get auth headers
  Future<Map<String, String>> _getAuthHeaders() async {
    final token = await TokenManager().getValidToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  /// Get key management status
  Future<KeyManagementStatus> getStatus() async {
    await _ensureInitialized();
    
    try {
      final lastSync = await _getLastSyncTime();
      final schedule = await _getRotationSchedule();
      final backup = await _getLocalKeyBackup();
      
      return KeyManagementStatus(
        deviceId: _deviceId!,
        lastSync: lastSync != null ? DateTime.parse(lastSync) : null,
        scheduledRotations: schedule.length,
        hasBackup: backup != null,
        backupTimestamp: backup?['timestamp'] != null 
            ? DateTime.parse(backup!['timestamp']) 
            : null,
      );
    } catch (e) {
      developer.log('Error getting key management status: $e', name: 'E2EKeyManager');
      return KeyManagementStatus(
        deviceId: _deviceId!,
        lastSync: null,
        scheduledRotations: 0,
        hasBackup: false,
        backupTimestamp: null,
        error: e.toString(),
      );
    }
  }

  /// Clear all key management data
  Future<void> clearAllData() async {
    try {
      await _secureStorage.delete(key: _deviceIdKey);
      await _secureStorage.delete(key: _keyBackupKey);
      await _secureStorage.delete(key: _syncStatusKey);
      await _secureStorage.delete(key: _lastSyncKey);
      await _secureStorage.delete(key: _keyRotationScheduleKey);
      
      _deviceId = null;
      _isInitialized = false;
      
      developer.log('All key management data cleared', name: 'E2EKeyManager');
    } catch (e) {
      developer.log('Failed to clear key management data: $e', name: 'E2EKeyManager');
    }
  }

  /// Ensure the service is initialized
  Future<void> _ensureInitialized() async {
    if (!_isInitialized) {
      await initialize();
    }
  }
}

/// Result of key synchronization
class KeySyncResult {
  final bool success;
  final String? error;
  final bool hasUpdates;
  final List<ChatKeyUpdate> syncedChats;
  final List<ChatKeyConflict> conflictedChats;

  const KeySyncResult({
    required this.success,
    this.error,
    required this.hasUpdates,
    required this.syncedChats,
    required this.conflictedChats,
  });

  factory KeySyncResult.fromJson(Map<String, dynamic> json) => KeySyncResult(
    success: json['success'] ?? false,
    error: json['error'],
    hasUpdates: json['hasUpdates'] ?? false,
    syncedChats: (json['syncedChats'] as List?)
        ?.map((e) => ChatKeyUpdate.fromJson(e))
        .toList() ?? [],
    conflictedChats: (json['conflictedChats'] as List?)
        ?.map((e) => ChatKeyConflict.fromJson(e))
        .toList() ?? [],
  );
}

/// Chat key update information
class ChatKeyUpdate {
  final String chatId;
  final String action; // 'update_key', 'remove_key'
  final String? keyData;
  final DateTime timestamp;

  const ChatKeyUpdate({
    required this.chatId,
    required this.action,
    this.keyData,
    required this.timestamp,
  });

  factory ChatKeyUpdate.fromJson(Map<String, dynamic> json) => ChatKeyUpdate(
    chatId: json['chatId'],
    action: json['action'],
    keyData: json['keyData'],
    timestamp: DateTime.parse(json['timestamp']),
  );
}

/// Chat key conflict information
class ChatKeyConflict {
  final String chatId;
  final String conflictType;
  final String localVersion;
  final String serverVersion;

  const ChatKeyConflict({
    required this.chatId,
    required this.conflictType,
    required this.localVersion,
    required this.serverVersion,
  });

  factory ChatKeyConflict.fromJson(Map<String, dynamic> json) => ChatKeyConflict(
    chatId: json['chatId'],
    conflictType: json['conflictType'],
    localVersion: json['localVersion'],
    serverVersion: json['serverVersion'],
  );
}

/// Key management status
class KeyManagementStatus {
  final String deviceId;
  final DateTime? lastSync;
  final int scheduledRotations;
  final bool hasBackup;
  final DateTime? backupTimestamp;
  final String? error;

  const KeyManagementStatus({
    required this.deviceId,
    this.lastSync,
    required this.scheduledRotations,
    required this.hasBackup,
    this.backupTimestamp,
    this.error,
  });

  Map<String, dynamic> toJson() => {
    'deviceId': deviceId,
    'lastSync': lastSync?.toIso8601String(),
    'scheduledRotations': scheduledRotations,
    'hasBackup': hasBackup,
    'backupTimestamp': backupTimestamp?.toIso8601String(),
    'error': error,
  };
}