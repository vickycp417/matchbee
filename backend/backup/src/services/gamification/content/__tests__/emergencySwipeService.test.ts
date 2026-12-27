import { EmergencySwipeService } from '../emergencySwipeService';
import { UserGamification } from '../../../../models/UserGamification';

// Mock dependencies
jest.mock('../../../../models/UserGamification');
jest.mock('../../../ads/adService');
jest.mock('../../core/baseService', () => ({
  BaseGamificationService: class {
    protected serviceName: string;
    protected isInitialized: boolean = true;
    
    constructor(name: string) {
      this.serviceName = name;
    }
    
    protected ensureInitialized() {}
    protected validateRequired() {}
    protected log() {}
    protected handleError(error: any, context: string) {
      return new Error(`${context}: ${error.message}`);
    }
  },
  InjectService: () => () => {}
}));

describe('EmergencySwipeService', () => {
  let service: EmergencySwipeService;
  let mockUserGamification: any;

  beforeEach(() => {
    service = new EmergencySwipeService();
    
    // Mock service dependencies
    (service as any).pointsService = {
      getUserBalance: jest.fn(),
      awardPoints: jest.fn(),
      spendPoints: jest.fn()
    };
    
    (service as any).swipeService = {
      addPurchasedSwipes: jest.fn()
    };
    
    (service as any).challengeService = {
      generateDailyCharlenges: jest.fn()
    };

    // Mock UserGamification
    mockUserGamification = {
      userId: 'test-user-id',
      emergencySwipeUsage: {
        ads: { used: 0, lastUsed: new Date('2024-01-01'), cooldownUntil: undefined },
        miniChallenges: { used: 0, lastUsed: new Date('2024-01-01'), cooldownUntil: undefined },
        contentUploads: { used: 0, lastUsed: new Date('2024-01-01'), cooldownUntil: undefined },
        referrals: { used: 0, lastUsed: new Date('2024-01-01'), cooldownUntil: undefined, totalReferrals: 0 }
      }
    };

    (UserGamification.findOne as jest.Mock).mockResolvedValue(mockUserGamification);
    (UserGamification.updateOne as jest.Mock).mockResolvedValue({ acknowledged: true });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('watchAdForSwipes', () => {
    it('should award swipes for watching an ad', async () => {
      const result = await service.watchAdForSwipes('test-user-id', 'test-ad-id');

      expect(result).toEqual({
        userId: 'test-user-id',
        method: 'ad',
        swipesAwarded: 3,
        pointsEquivalent: 30,
        cooldownUntil: expect.any(Date),
        metadata: { adId: 'test-ad-id' }
      });

      expect((service as any).swipeService.addPurchasedSwipes).toHaveBeenCalledWith('test-user-id', 3);
      expect(UserGamification.updateOne).toHaveBeenCalled();
    });

    it('should throw error when user is on cooldown', async () => {
      const futureDate = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now
      mockUserGamification.emergencySwipeUsage.ads.cooldownUntil = futureDate;

      await expect(service.watchAdForSwipes('test-user-id', 'test-ad-id'))
        .rejects.toThrow('Ad cooldown active');
    });
  });

  describe('completeMiniChallenge', () => {
    it('should award swipes for completing a mini-challenge', async () => {
      // Mock the validation method
      (service as any).validateMiniChallenge = jest.fn().mockResolvedValue(true);

      const result = await service.completeMiniChallenge('test-user-id', 'test-challenge-id');

      expect(result).toEqual({
        userId: 'test-user-id',
        method: 'mini_challenge',
        swipesAwarded: 5,
        pointsEquivalent: 50,
        cooldownUntil: expect.any(Date),
        metadata: { challengeId: 'test-challenge-id' }
      });

      expect((service as any).swipeService.addPurchasedSwipes).toHaveBeenCalledWith('test-user-id', 5);
    });

    it('should throw error for invalid challenge', async () => {
      (service as any).validateMiniChallenge = jest.fn().mockResolvedValue(false);

      await expect(service.completeMiniChallenge('test-user-id', 'invalid-challenge'))
        .rejects.toThrow('Invalid or incomplete mini-challenge');
    });
  });

  describe('uploadContentForSwipes', () => {
    it('should award swipes for content upload', async () => {
      (service as any).validateContentUpload = jest.fn().mockResolvedValue(true);

      const result = await service.uploadContentForSwipes('test-user-id', 'test-content-id');

      expect(result).toEqual({
        userId: 'test-user-id',
        method: 'content_upload',
        swipesAwarded: 8,
        pointsEquivalent: 80,
        cooldownUntil: expect.any(Date),
        metadata: { contentId: 'test-content-id' }
      });

      expect((service as any).swipeService.addPurchasedSwipes).toHaveBeenCalledWith('test-user-id', 8);
    });
  });

  describe('referFriendForSwipes', () => {
    it('should award swipes for friend referral', async () => {
      (service as any).validateReferral = jest.fn().mockResolvedValue(true);

      const result = await service.referFriendForSwipes('test-user-id', 'referred-user-id');

      expect(result).toEqual({
        userId: 'test-user-id',
        method: 'friend_referral',
        swipesAwarded: 20,
        pointsEquivalent: 200,
        cooldownUntil: expect.any(Date),
        metadata: { referredUserId: 'referred-user-id' }
      });

      expect((service as any).swipeService.addPurchasedSwipes).toHaveBeenCalledWith('test-user-id', 20);
    });
  });

  describe('getEmergencyOptions', () => {
    it('should return available emergency options', async () => {
      const options = await service.getEmergencyOptions('test-user-id');

      expect(options).toHaveLength(4);
      expect(options[0]).toEqual({
        method: 'ad',
        swipesAwarded: 3,
        pointsEquivalent: 30,
        available: true,
        cooldownRemaining: 0,
        description: 'Watch a 30-second ad to earn 3 swipes',
        requirements: ['Watch full advertisement']
      });
    });
  });

  describe('checkUsageLimits', () => {
    it('should return current usage limits', async () => {
      const limits = await service.checkUsageLimits('test-user-id');

      expect(limits).toEqual({
        ads: {
          used: 0,
          limit: 10,
          remaining: 10,
          resetTime: expect.any(Date)
        },
        miniChallenges: {
          used: 0,
          limit: 5,
          remaining: 5,
          resetTime: expect.any(Date)
        },
        contentUploads: {
          used: 0,
          limit: 3,
          remaining: 3,
          resetTime: expect.any(Date)
        },
        referrals: {
          used: 0,
          limit: 2,
          remaining: 2,
          resetTime: expect.any(Date)
        }
      });
    });
  });
});