# Import Update Guide

## Common Import Replacements

Use find and replace in your IDE to update these imports:

### Theme Imports
```dart
// Replace
import 'presentation/theme/theme_manager.dart';
// With
import 'core/theme/theme_manager.dart';

// Replace
import 'presentation/theme/app_themes.dart';
// With
import 'core/theme/app_themes.dart';
```

### Service Imports
```dart
// Replace
import 'services/api_service.dart';
// With
import 'core/services/api_service.dart';

// Replace
import 'services/auth_api_service.dart';
// With
import 'features/auth/data/services/auth_api_service.dart';

// Replace
import 'services/matching_api_service.dart';
// With
import 'features/matching/data/services/matching_api_service.dart';

// Replace
import 'services/likes_api_service.dart';
// With
import 'features/matching/data/services/likes_api_service.dart';

// Replace
import 'services/chat_api_service.dart';
// With
import 'features/chat/data/services/chat_api_service.dart';

// Replace
import 'services/notification_api_service.dart';
// With
import 'features/notifications/data/services/notification_api_service.dart';

// Replace
import 'services/user_api_service.dart';
// With
import 'features/profile/data/services/user_api_service.dart';

// Replace
import 'services/filter_api_service.dart';
// With
import 'features/home/data/services/filter_api_service.dart';

// Replace
import 'services/location_service.dart';
// With
import 'core/services/location_service.dart';

// Replace
import 'services/token_manager.dart';
// With
import 'core/services/token_manager.dart';
```

### Model Imports
```dart
// Replace
import 'models/user_model.dart';
// With
import 'shared/models/user_model.dart';

// Replace
import 'models/match_model.dart';
// With
import 'shared/models/match_model.dart';

// Replace
import 'models/like_model.dart';
// With
import 'shared/models/like_model.dart';

// Replace
import 'models/chat_model.dart';
// With
import 'shared/models/chat_model.dart';

// Replace
import 'models/notification_model.dart';
// With
import 'shared/models/notification_model.dart';

// Replace
import 'models/filter_model.dart';
// With
import 'shared/models/filter_model.dart';

// Replace
import 'models/otp_verification_response.dart';
// With
import 'shared/models/otp_verification_response.dart';
```

### Screen Imports
```dart
// Replace
import 'presentation/screens/home/home_screen.dart';
// With
import 'features/home/presentation/screens/home_screen.dart';

// Replace
import 'presentation/screens/profile/profile_screen.dart';
// With
import 'features/profile/presentation/screens/profile_screen.dart';

// Replace
import 'presentation/screens/matches/matches_screen.dart';
// With
import 'features/matching/presentation/screens/matches_screen.dart';

// Replace
import 'presentation/screens/likes/who_likes_you_screen.dart';
// With
import 'features/matching/presentation/screens/likes/who_likes_you_screen.dart';

// Replace
import 'presentation/screens/notifications/notifications_screen.dart';
// With
import 'features/notifications/presentation/screens/notifications_screen.dart';

// Replace
import 'presentation/screens/chat/chat_screen.dart';
// With
import 'features/chat/presentation/screens/chat_screen.dart';

// Replace
import 'presentation/screens/auth/
// With
import 'features/auth/presentation/screens/
```

### Widget Imports
```dart
// Replace
import 'presentation/components/common/
// With
import 'shared/widgets/

// Replace
import 'presentation/components/cards/
// With
import 'shared/widgets/cards/

// Replace
import 'presentation/components/home/
// With
import 'features/home/presentation/widgets/

// Replace
import 'presentation/components/likes/
// With
import 'features/matching/presentation/widgets/

// Replace
import 'presentation/components/notifications/
// With
import 'features/notifications/presentation/widgets/
```

### Config Imports
```dart
// Replace
import 'config/apiConfig.dart';
// With
import 'core/config/api_config.dart';
```

## Using Barrel Exports (Recommended)

Instead of individual imports, use barrel exports:

```dart
// Instead of multiple imports
import 'shared/models/user_model.dart';
import 'shared/models/match_model.dart';
import 'shared/models/like_model.dart';

// Use barrel export
import 'shared/models/models.dart';
```

```dart
// Instead of multiple core imports
import 'core/services/api_service.dart';
import 'core/theme/theme_manager.dart';
import 'core/constants/app_constants.dart';

// Use barrel export
import 'core/core.dart';
```