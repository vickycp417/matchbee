# Multi-Mode Dating Platform Design

## Overview

This design document outlines the technical architecture for transforming the existing single-mode dating app (Swipe Sizzle) into a revolutionary multi-mode platform supporting four distinct dating experiences: Swipe Sizzle (traditional), Ninja Match (anonymous), Let's Roam (activity companions), and Backdoor Love (ultra-private adult).

The design leverages the existing Flutter architecture while introducing new layers for mode management, data separation, and enhanced security features.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    UI[UI Layer - Flutter Widgets]
    MODE[Mode Management Layer]
    SERVICE[Service Layer]
    API[API Layer]
    BACKEND[Backend Services]
    
    UI --> MODE
    MODE --> SERVICE
    SERVICE --> API
    API --> BACKEND
    
    subgraph "Mode-Specific Services"
        SWIPE[Swipe Sizzle Service]
        NINJA[Ninja Match Service]
        ROAM[Let's Roam Service]
        BACKDOOR[Backdoor Love Service]
    end
    
    SERVICE --> SWIPE
    SERVICE --> NINJA
    SERVICE --> ROAM
    SERVICE --> BACKDOOR
```

### Core Components

1. **Mode Management System**: Central orchestrator for mode switching and state management
2. **Mode-Specific Services**: Isolated services for each dating mode
3. **Security Layer**: Enhanced encryption and privacy features
4. **UI Adaptation Layer**: Dynamic UI components based on active mode
5. **Data Separation Layer**: Isolated data storage and retrieval per mode

## Components and Interfaces

### 1. Mode Management System

#### ModeManager Class
```dart
class ModeManager extends ChangeNotifier {
  DatingMode _currentMode = DatingMode.swipeSizzle;
  Map<DatingMode, bool> _enabledModes = {};
  Map<DatingMode, bool> _setupCompleted = {};
  
  // Core methods
  Future<void> switchMode(DatingMode mode);
  Future<void> toggleMode(DatingMode mode, bool enabled);
  Future<void> completeSetup(DatingMode mode, Map<String, dynamic> setupData);
  bool isModeEnabled(DatingMode mode);
  bool isSetupCompleted(DatingMode mode);
}
```

#### DatingMode Enum
```dart
enum DatingMode {
  swipeSizzle,
  ninja,
  roam,
  backdoor
}
```

#### Mode Configuration
```dart
class ModeConfig {
  final DatingMode mode;
  final String displayName;
  final IconData icon;
  final Color primaryColor;
  final Color secondaryColor;
  final List<String> requiredPermissions;
  final bool requiresSetup;
  
  const ModeConfig({
    required this.mode,
    required this.displayName,
    required this.icon,
    required this.primaryColor,
    required this.secondaryColor,
    required this.requiredPermissions,
    required this.requiresSetup,
  });
}
```

### 2. Mode-Specific API Services

#### Base Mode Service
```dart
abstract class BaseModeService {
  final ApiService _apiService;
  final String basePath;
  
  BaseModeService(this._apiService, this.basePath);
  
  Future<Map<String, dynamic>> getProfiles({int page = 1, int limit = 10});
  Future<Map<String, dynamic>> swipeProfile(String profileId, String action);
  Future<List<Map<String, dynamic>>> getMatches();
  Future<List<Map<String, dynamic>>> getChats();
}
```

#### Ninja Match Service
```dart
class NinjaMatchService extends BaseModeService {
  NinjaMatchService(ApiService apiService) : super(apiService, '/api/ninja');
  
  Future<Map<String, dynamic>> sendSecretMessage(String matchId, String message);
  Future<Map<String, dynamic>> makeRevealDecision(String matchId, String decision);
  Future<Map<String, dynamic>> setupNinjaProfile(NinjaSetupData data);
}
```

#### Let's Roam Service
```dart
class RoamService extends BaseModeService {
  RoamService(ApiService apiService) : super(apiService, '/api/roam');
  
  Future<Map<String, dynamic>> createActivityInvite(ActivityInviteData data);
  Future<Map<String, dynamic>> planActivity(String matchId, ActivityPlanData data);
  Future<Map<String, dynamic>> updateAvailability(AvailabilityData data);
  Future<List<Map<String, dynamic>>> getAvailableActivities();
  Future<Map<String, dynamic>> setupRoamProfile(RoamSetupData data);
}
```

#### Backdoor Love Service
```dart
class BackdoorService extends BaseModeService {
  BackdoorService(ApiService apiService) : super(apiService, '/api/backdoor');
  
  Future<Map<String, dynamic>> updatePrivacySettings(PrivacySettings settings);
  Future<Map<String, dynamic>> updateSexualPreferences(Map<String, dynamic> preferences);
  Future<Map<String, dynamic>> getSexualPreferences();
  Future<void> emergencyDelete();
  Future<Map<String, dynamic>> setupBackdoorProfile(BackdoorSetupData data);
}
```

### 3. Security and Encryption Layer

#### EncryptionService
```dart
class EncryptionService {
  static const String _algorithm = 'AES-256-GCM';
  
  Future<String> encrypt(String data, String key);
  Future<String> decrypt(String encryptedData, String key);
  Future<String> generateSecureKey();
  Future<bool> secureDelete(String filePath);
}
```

#### PrivacyManager
```dart
class PrivacyManager {
  Future<void> enableScreenshotProtection();
  Future<void> disableScreenshotProtection();
  Future<void> blurAppOnBackground();
  Future<void> clearSensitiveData();
  Future<void> scheduleAutoDelete(String chatId, Duration retention);
}
```

### 4. UI Adaptation System

#### ModeThemeManager
```dart
class ModeThemeManager extends ChangeNotifier {
  ThemeData getModeTheme(DatingMode mode);
  Color getPrimaryColor(DatingMode mode);
  Color getSecondaryColor(DatingMode mode);
  TextStyle getModeTextStyle(DatingMode mode);
  BoxDecoration getModeCardDecoration(DatingMode mode);
}
```

#### Adaptive UI Components
```dart
class AdaptiveProfileCard extends StatelessWidget {
  final UserModel user;
  final DatingMode mode;
  
  @override
  Widget build(BuildContext context) {
    switch (mode) {
      case DatingMode.ninja:
        return NinjaProfileCard(user: user);
      case DatingMode.roam:
        return RoamProfileCard(user: user);
      case DatingMode.backdoor:
        return BackdoorProfileCard(user: user);
      default:
        return StandardProfileCard(user: user);
    }
  }
}
```

## Data Models

### 1. Mode Management Models

#### UserModeSettings
```dart
class UserModeSettings {
  final Map<DatingMode, bool> enabledModes;
  final Map<DatingMode, bool> setupCompleted;
  final DatingMode currentActiveMode;
  final DateTime lastModeSwitch;
  final Map<DatingMode, ModeUsageStats> usageStats;
  
  UserModeSettings({
    required this.enabledModes,
    required this.setupCompleted,
    required this.currentActiveMode,
    required this.lastModeSwitch,
    required this.usageStats,
  });
}
```

### 2. Mode-Specific Profile Models

#### NinjaProfile
```dart
class NinjaProfile {
  final String anonymousName;
  final String ageRange;
  final String cityOnly;
  final String shortIntro;
  final String? voiceMessage;
  final bool allowSecretMessage;
  final bool revealAfterMatch;
  
  NinjaProfile({
    required this.anonymousName,
    required this.ageRange,
    required this.cityOnly,
    required this.shortIntro,
    this.voiceMessage,
    required this.allowSecretMessage,
    required this.revealAfterMatch,
  });
}
```

#### RoamProfile
```dart
class RoamProfile {
  final List<String> activityPreferences;
  final AvailabilityCalendar availabilityCalendar;
  final bool justFriends;
  final bool groupActivities;
  final bool travelCompanion;
  final int activityRadius;
  final String socialEnergyLevel;
  final String groupSize;
  
  RoamProfile({
    required this.activityPreferences,
    required this.availabilityCalendar,
    required this.justFriends,
    required this.groupActivities,
    required this.travelCompanion,
    required this.activityRadius,
    required this.socialEnergyLevel,
    required this.groupSize,
  });
}
```

#### BackdoorProfile
```dart
class BackdoorProfile {
  final String relationshipStatus;
  final List<String> intentTags;
  final String experienceLevel;
  final List<String> interests;
  final String encounterType;
  final String privacyLevel;
  final String preferredDistance;
  final String pillowTalkLetter;
  final EncryptedSexualPreferences sexualPreferences;
  
  BackdoorProfile({
    required this.relationshipStatus,
    required this.intentTags,
    required this.experienceLevel,
    required this.interests,
    required this.encounterType,
    required this.privacyLevel,
    required this.preferredDistance,
    required this.pillowTalkLetter,
    required this.sexualPreferences,
  });
}
```

### 3. Match and Chat Models

#### NinjaMatch
```dart
class NinjaMatch {
  final String id;
  final String matchId;
  final bool isRevealed;
  final DateTime? revealTimer;
  final String? secretMessage;
  final String? secretMessageSender;
  final UserModel? revealedUser;
  final NinjaProfile? anonymousData;
  final DateTime createdAt;
  
  NinjaMatch({
    required this.id,
    required this.matchId,
    required this.isRevealed,
    this.revealTimer,
    this.secretMessage,
    this.secretMessageSender,
    this.revealedUser,
    this.anonymousData,
    required this.createdAt,
  });
}
```

#### RoamMatch
```dart
class RoamMatch {
  final String id;
  final UserModel companion;
  final List<String> sharedActivities;
  final int activityCompatibility;
  final String companionType;
  final PlannedActivity? plannedActivity;
  final bool friendZoneConfirmed;
  final DateTime createdAt;
  
  RoamMatch({
    required this.id,
    required this.companion,
    required this.sharedActivities,
    required this.activityCompatibility,
    required this.companionType,
    this.plannedActivity,
    required this.friendZoneConfirmed,
    required this.createdAt,
  });
}
```

## Error Handling

### Mode-Specific Error Types
```dart
enum ModeError {
  modeNotEnabled,
  setupNotCompleted,
  invalidModeTransition,
  encryptionFailed,
  privacyViolation,
  emergencyDeleteFailed,
}

class ModeException implements Exception {
  final ModeError error;
  final String message;
  final DatingMode? mode;
  
  ModeException(this.error, this.message, [this.mode]);
}
```

### Error Handling Strategy
1. **Graceful Degradation**: If a mode fails, fall back to Swipe Sizzle
2. **User Notification**: Clear error messages with recovery options
3. **Logging**: Comprehensive logging for debugging without exposing sensitive data
4. **Retry Mechanisms**: Automatic retry for transient failures

## Testing Strategy

### Unit Testing
- Mode management logic
- Encryption/decryption functions
- Data model serialization
- API service methods

### Integration Testing
- Mode switching workflows
- Setup completion flows
- Cross-mode data isolation
- Security feature validation

### UI Testing
- Mode-specific UI components
- Navigation between modes
- Setup wizard flows
- Error state handling

### Security Testing
- Encryption strength validation
- Data isolation verification
- Privacy feature effectiveness
- Emergency delete completeness

## Implementation Phases

### Phase 1: Core Infrastructure
1. Implement ModeManager and base services
2. Create mode-specific API services
3. Set up data models and serialization
4. Implement basic UI adaptation

### Phase 2: Mode-Specific Features
1. Implement Ninja Match functionality
2. Implement Let's Roam functionality
3. Implement Backdoor Love functionality
4. Add mode-specific UI components

### Phase 3: Security and Privacy
1. Implement encryption services
2. Add privacy management features
3. Implement emergency delete functionality
4. Add screenshot protection

### Phase 4: Polish and Optimization
1. Performance optimization
2. UI/UX refinements
3. Comprehensive testing
4. Documentation and deployment

## Security Considerations

### Data Encryption
- AES-256 encryption for sensitive data
- Separate encryption keys per mode
- Secure key storage using platform keychain

### Privacy Protection
- Screenshot prevention for sensitive modes
- App backgrounding blur for privacy
- Automatic data cleanup on mode disable

### Emergency Features
- Complete data wipeout capability
- Secure deletion with multiple overwrites
- Immediate logout and session termination

## Performance Considerations

### Memory Management
- Lazy loading of mode-specific data
- Efficient caching strategies
- Proper disposal of resources

### Network Optimization
- Request batching for efficiency
- Intelligent prefetching
- Offline capability where appropriate

### UI Performance
- Smooth mode transitions
- Efficient widget rebuilding
- Optimized image loading and caching

This design provides a comprehensive foundation for implementing the multi-mode dating platform while maintaining security, performance, and user experience standards.