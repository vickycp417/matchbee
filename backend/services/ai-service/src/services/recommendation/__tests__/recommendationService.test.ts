import mongoose from 'mongoose';
import User from '../../../models/User';
import Match from '../../../models/Match';
import CacheService from '../cacheService';
import RecommendationEngine from '../recommendationEngine';
import RecommendationService from '../recommendationService';

const request = (userId: string) => ({
  userId,
  latitude: 40.7,
  longitude: -74,
  mode: 'swipesizzle',
  limit: 10,
});

describe('RecommendationService', () => {
  beforeEach(async () => {
    await CacheService.clear();
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns a client error for an invalid user id', async () => {
    await expect(RecommendationService.getRecommendations(request('not-an-object-id')))
      .rejects.toMatchObject({ statusCode: 400, code: 'INVALID_USER_ID' });
  });

  it('filters swiped users and returns ranked recommendations', async () => {
    const userId = new mongoose.Types.ObjectId();
    const candidateId = new mongoose.Types.ObjectId();
    const currentUser = { _id: userId, gender: 'female', sexualPreferences: { interestedIn: ['male'] } };
    const candidate = { _id: candidateId, name: 'Candidate' };

    jest.spyOn(User, 'findById').mockReturnValue({ lean: async () => currentUser } as any);
    jest.spyOn(Match, 'distinct').mockResolvedValue([] as any);
    jest.spyOn(User, 'find').mockReturnValue({
      select: () => ({ limit: () => ({ lean: async () => [candidate] }) }),
    } as any);
    jest.spyOn(Match, 'find').mockReturnValue({
      sort: () => ({ limit: () => ({ lean: async () => [] }) }),
    } as any);
    const scoreSpy = jest.spyOn(RecommendationEngine, 'calculatePersonalizedScores').mockResolvedValue([{
      userId: candidateId.toString(),
      score: 82,
      reasons: ['Shared interests'],
      personalizedScore: 82,
      historicalPatternScore: 0,
      facialCompatibilityScore: 0,
      behavioralCompatibilityScore: 70,
    }]);

    const result = await RecommendationService.getRecommendations(request(userId.toString()));
    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({ userId: candidateId.toString(), score: 0.82 });
    expect(scoreSpy).toHaveBeenCalledWith(currentUser, [candidate], [], 'swipesizzle');
  });

  it('returns an empty list without scoring when no candidate matches', async () => {
    const userId = new mongoose.Types.ObjectId();
    jest.spyOn(User, 'findById').mockReturnValue({
      lean: async () => ({ _id: userId, gender: 'female' }),
    } as any);
    jest.spyOn(Match, 'distinct').mockResolvedValue([] as any);
    jest.spyOn(User, 'find').mockReturnValue({
      select: () => ({ limit: () => ({ lean: async () => [] }) }),
    } as any);
    const scoreSpy = jest.spyOn(RecommendationEngine, 'calculatePersonalizedScores');

    const result = await RecommendationService.getRecommendations(request(userId.toString()));
    expect(result.results).toEqual([]);
    expect(scoreSpy).not.toHaveBeenCalled();
  });
});
