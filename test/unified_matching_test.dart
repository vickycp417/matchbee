import 'package:flutter_test/flutter_test.dart';
import 'package:matchgpt/core/services/unified_matching_service.dart';
import 'package:matchgpt/shared/models/unified_match_models.dart';

void main() {
  group('Unified Matching System Tests', () {
    late UnifiedMatchingService service;

    setUp(() {
      service = UnifiedMatchingService();
    });

    test('should create service instance', () {
      expect(service, isNotNull);
      expect(service, isA<UnifiedMatchingService>());
    });

    test('UnifiedUserProfile should convert to UserModel', () {
      final profile = UnifiedUserProfile(
        id: 'test123',
        name: 'Test User',
        age: 25,
        bio: 'Test bio',
        profilePictures: ['image1.jpg', 'image2.jpg'],
        interests: ['hiking', 'reading'],
        compatibilityScore: 85,
        isVerified: true,
        isOnline: false,
      );

      final userModel = profile.toUserModel();
      
      expect(userModel.id, equals('test123'));
      expect(userModel.name, equals('Test User'));
      expect(userModel.bio, equals('Test bio'));
      expect(userModel.interests, equals(['hiking', 'reading']));
      expect(userModel.profilePictures, equals(['image1.jpg', 'image2.jpg']));
    });

    test('UnifiedMatchResponse should parse from JSON', () {
      final json = {
        'message': 'Profiles loaded successfully',
        'users': [
          {
            '_id': 'user1',
            'name': 'Alice',
            'age': 28,
            'bio': 'Love hiking',
            'profilePictures': ['alice.jpg'],
            'compatibilityScore': 92,
            'isVerified': true,
            'isOnline': true,
          }
        ],
        'pagination': {
          'currentPage': 1,
          'totalPages': 5,
          'totalUsers': 47,
          'hasMore': true,
          'limit': 10,
        },
        'fatigueStatus': {
          'isFatigued': false,
          'swipesLeft': 35,
          'warningMessage': null,
        },
        'mode': 'ninja'
      };

      final response = UnifiedMatchResponse.fromJson(json);
      
      expect(response.message, equals('Profiles loaded successfully'));
      expect(response.users, hasLength(1));
      expect(response.users.first.name, equals('Alice'));
      expect(response.users.first.age, equals(28));
      expect(response.users.first.compatibilityScore, equals(92));
      expect(response.pagination?.currentPage, equals(1));
      expect(response.pagination?.totalUsers, equals(47));
      expect(response.fatigueStatus?.isFatigued, isFalse);
      expect(response.fatigueStatus?.swipesLeft, equals(35));
      expect(response.mode, equals('ninja'));
    });

    test('UnifiedSwipeResponse should parse match response', () {
      final json = {
        'success': true,
        'swipeType': 'like',
        'isMatch': true,
        'message': 'It\'s a match! 🎉',
        'matchId': 'match123',
        'targetUser': {
          '_id': 'user2',
          'name': 'Bob',
          'age': 30,
          'profilePictures': ['bob.jpg'],
        },
        'matchedAt': '2024-01-15T14:30:00Z',
      };

      final response = UnifiedSwipeResponse.fromJson(json);
      
      expect(response.success, isTrue);
      expect(response.swipeType, equals('like'));
      expect(response.isMatch, isTrue);
      expect(response.message, equals('It\'s a match! 🎉'));
      expect(response.matchId, equals('match123'));
      expect(response.targetUser?.name, equals('Bob'));
      expect(response.matchedAt, isNotNull);
    });

    test('FatigueStatusModel should handle fatigue state', () {
      final fatigued = FatigueStatusModel(
        isFatigued: true,
        swipesLeft: 0,
        warningMessage: 'Daily limit reached',
        cooldownEndsAt: DateTime.parse('2024-01-16T00:00:00Z'),
      );
      
      expect(fatigued.isFatigued, isTrue);
      expect(fatigued.swipesLeft, equals(0));
      expect(fatigued.warningMessage, equals('Daily limit reached'));
      expect(fatigued.cooldownEndsAt, isNotNull);

      final notFatigued = FatigueStatusModel(
        isFatigued: false,
        swipesLeft: 25,
      );
      
      expect(notFatigued.isFatigued, isFalse);
      expect(notFatigued.swipesLeft, equals(25));
      expect(notFatigued.warningMessage, isNull);
    });

    test('UnifiedMatch should parse with mode information', () {
      final json = {
        '_id': 'match456',
        'user': {
          '_id': 'user3',
          'name': 'Charlie',
          'age': 26,
          'profilePictures': ['charlie.jpg'],
          'bio': 'Adventure lover',
        },
        'matchedAt': '2024-01-15T12:00:00Z',
        'mode': 'backdoor',
        'hasUnreadMessages': true,
        'lastMessageAt': '2024-01-15T18:30:00Z',
        'lastMessage': {
          'content': 'Hey there!',
          'senderId': 'user3',
          'timestamp': '2024-01-15T18:30:00Z',
          'isEncrypted': true,
        }
      };

      final match = UnifiedMatch.fromJson(json);
      
      expect(match.id, equals('match456'));
      expect(match.user.name, equals('Charlie'));
      expect(match.mode, equals('backdoor'));
      expect(match.hasUnreadMessages, isTrue);
      expect(match.lastMessage?.content, equals('Hey there!'));
      expect(match.lastMessage?.isEncrypted, isTrue);
    });

    test('mode-specific fields should be parsed correctly', () {
      // Ninja mode profile
      final ninjaJson = {
        '_id': 'ninja1',
        'name': 'Anonymous User',
        'age': 24,
        'isAnonymous': true,
        'isRevealed': false,
      };
      
      final ninjaProfile = UnifiedUserProfile.fromJson(ninjaJson);
      expect(ninjaProfile.isAnonymous, isTrue);
      expect(ninjaProfile.isRevealed, isFalse);

      // Backdoor mode profile
      final backdoorJson = {
        '_id': 'backdoor1',
        'name': 'Private User',
        'age': 29,
        'faceMatching': true,
        'compatibilityScore': 88,
        'compatibilityReasons': ['Similar interests', 'Nearby location'],
      };
      
      final backdoorProfile = UnifiedUserProfile.fromJson(backdoorJson);
      expect(backdoorProfile.faceMatching, isTrue);
      expect(backdoorProfile.compatibilityScore, equals(88));
      expect(backdoorProfile.compatibilityReasons, hasLength(2));
      expect(backdoorProfile.compatibilityReasons?.first, equals('Similar interests'));
    });
  });
}