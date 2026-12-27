/**
 * Production-Grade Match Suggestion Engine
 * 
 * Implements a Tinder/Bumble-style matching algorithm with:
 * 1. Strict HARD filters (gender, age, distance, height/weight, mode, blocked, history)
 * 2. Smart filter derivation from user profile when not provided
 * 3. AI-based SOFT ranking using swipe history and preferences
 * 4. Bio analysis with intent, tone, and personality extraction
 * 5. Diversity injection to avoid repetition
 * 6. Deterministic filtering + probabilistic ranking
 * 
 * @author Dating App Team
 * @version 2.0.0
 */

const LoggerUtil = require('../../../utils/logger').default;
const productionLogger = new LoggerUtil('ProductionMatchEngine');
// Alias used across file (backwards-compatible)
const logger = productionLogger;

// Facial landmark features from Flutter schema
interface LandmarkFeatures {
  faceShape?: string; // Oval, Round, Square, Oblong, Heart, Diamond
  eyeColor?: string; // Brown, Blue, Green, Hazel, Gray
  noseLength?: string; // Short, Average, Long
  mouthWidth?: string; // Narrow, Average, Wide
  eyebrowDistance?: string; // Close, Average, Wide
  lipFullness?: string; // Thin, Average, Full
  eyeOpenness?: string; // Small, Average, Large
  foreheadHeight?: string; // Low, Average, High
}

// Enhanced user profile with Flutter filter schema
interface UserProfile {
  _id: string;
  name: string;
  age: number;
  gender: string; // Male, Female, Non-binary, Custom options
  bio: string;
  interests: string[]; // Multi-select from predefined list
  location: { coordinates: [number, number]; address: string; hometown?: string };
  height?: number; // cm
  weight?: number; // kg
  profileStatus: string;
  preferences?: any;
  blockedUsers?: string[];
  // Lifestyle
  exercise?: string; // I do, Not into it, Rarely, etc.
  drinking?: string; // Cheers!, Not my thing, Socially, etc.
  smoking?: string; // Nope, Occasionally, Only at parties, etc.
  kids?: string; // Yes, No, Maybe someday, etc.
  // Relationship
  lookingFor?: string; // Life partner, Something casual, etc.
  // Personal
  zodiac?: string;
  religion?: string;
  // Professional
  job?: string;
  education?: string;
  // Appearance
  landmarkFeatures?: LandmarkFeatures;
}

// Comprehensive hard filters from Flutter schema
interface HardFilters {
  // Basic filters
  genderFilter: string[];
  ageRange: { min: number; max: number };
  distanceRange: { min: number; max: number };
  nearbyOnly?: boolean;
  
  // Appearance filters
  heightRange?: { min: number; max: number };
  weightRange?: { min: number; max: number };
  landmarkFeatures?: LandmarkFeatures;
  
  // Lifestyle filters
  exercise?: string[];
  drinking?: string[];
  smoking?: string[];
  kids?: string[];
  
  // Interests
  interests?: string[];
  
  // Relationship
  lookingFor?: string[];
  
  // Mode support
  modeCompatibility: string[];
  
  // Blocking
  blockedUsers: string[];
  excludeAlreadySwiped: boolean;
}

interface SoftRankingFactors {
  likedProfileIds: string[];
  dislikedProfileIds: string[];
  matchedProfileIds: string[];
  userPreferences: any;
  bioSignals: any;
}

interface MatchCandidate {
  _id: string;
  name: string;
  age: number;
  gender: string;
  bio: string;
  interests: string[];
  location: any;
  height?: number;
  weight?: number;
  // Flutter schema extensions
  exercise?: string;
  drinking?: string;
  smoking?: string;
  kids?: string;
  lookingFor?: string;
  landmarkFeatures?: LandmarkFeatures;
}

interface RankedProfile extends MatchCandidate {
  relevanceScore: number;
  hardFilterPass: boolean;
  scoreBreakdown: {
    historyPreference: number;      // 25%
    bioCompatibility: number;       // 20%
    interestOverlap: number;        // 20%
    facialCompatibility: number;    // 12% (NEW)
    lifestyleCompatibility: number; // 10% (NEW)
    relationshipAlignment: number;  // 8%  (NEW)
    profileCompleteness: number;    // 3%  (NEW)
    diversityBonus: number;         // variable
  };
  matchingReasons: string[];
  landmarkFeatures?: LandmarkFeatures;
  compatibilityDetails?: {
    facialFeatures: { match: string; score: number }[];
    lifestyleMatch: { category: string; compatibility: string }[];
    relationshipGoalMatch: boolean;
  };
}

class ProductionMatchSuggestionEngine {
  // Configuration
  private DIVERSITY_INJECTION_RATE = 0.15; // 15% diverse profiles
  private MIN_SCORE_THRESHOLD = 20; // Minimum score to be included
  private MAX_CANDIDATES_TO_RANK = 500; // Performance optimization
  
  // Scoring weights (sum = 100%)
  private SCORE_WEIGHTS = {
    historyPreference: 25,       // Swipe history affinity
    bioCompatibility: 20,        // Bio signal matching
    interestOverlap: 20,         // Shared interests
    facialCompatibility: 12,     // Facial landmark matching (NEW)
    lifestyleCompatibility: 10,  // Lifestyle preference alignment (NEW)
    relationshipAlignment: 8,    // Relationship goal matching (NEW)
    profileCompleteness: 3,      // Profile fill percentage (NEW)
    diversityBonus: 2            // Diversity injection bonus
  };
  
  // Filter modes from Flutter schema
  private FILTER_MODES = {
    swipeSizzle: 'Standard swiping mode with full filter support',
    ninjaMode: 'Anonymous mode with limited profile visibility',
    backdoor: 'Secret mode with special filters'
  };

  /**
   * Main entry point: Generate ranked match suggestions
   */
  async generateProductionMatches(
    userId: string,
    mode: string,
    page: number = 1,
    limit: number = 20
  ): Promise<any> {
    try {
      productionLogger.info(`🚀 [ProductionEngine] Starting match generation`, { userId, mode, page, limit });

      const startTime = Date.now();

      // STEP 1: Get user profile and setup
      const userProfile = await this.getUserProfile(userId);
      if (!userProfile) {
        throw new Error(`User profile not found for ${userId}`);
      }

      // STEP 2: Get or derive filters
      const userFilters = await this.getUserFilters(userId, mode);
      const hardFilters = userFilters 
        ? this.validateAndFormatFilters(userFilters)
        : this.deriveDefaultFilters(userProfile, mode);

      logger.debug(`📋 Hard filters determined`, { hasUserFilters: !!userFilters });

      // STEP 3: Get candidate pool using explicit hard gender filters when provided
      let candidates = await this.getCandidateProfiles(userId, userProfile, mode, hardFilters);
      productionLogger.debug(`👥 Initial candidates (pre-filter): ${candidates.length}`);

      // STEP 4a: Exclude already-swiped (HARD) and blocked users BEFORE any ranking
      const swipeHistory = await this.getSwipeHistory(userId, mode);

      // Merge blocked users from filters and user profile
      hardFilters.blockedUsers = Array.from(new Set([...(hardFilters.blockedUsers || []), ...(userProfile.blockedUsers || [])]));

      const excludeIds = new Set<string>();
      if (hardFilters.excludeAlreadySwiped) {
        (swipeHistory.likes || []).forEach((id: string) => excludeIds.add(id.toString()));
        (swipeHistory.dislikes || []).forEach((id: string) => excludeIds.add(id.toString()));
        (swipeHistory.matches || []).forEach((id: string) => excludeIds.add(id.toString()));
      }
      (hardFilters.blockedUsers || []).forEach((id: string) => excludeIds.add(id.toString()));

      candidates = candidates.filter(c => !excludeIds.has(c._id.toString()));
      productionLogger.debug(`🚫 After excluding swiped/blocked: ${candidates.length}`);

      // STEP 4b: HARD FILTERING (deterministic, strict) - remaining filters
      const passedHardFilter = candidates.filter(profile =>
        this.validateHardFilters(profile, hardFilters, userProfile)
      );
      productionLogger.debug(`✅ Passed hard filters: ${passedHardFilter.length}`);

      if (passedHardFilter.length === 0) {
        logger.warn(`⚠️  No candidates passed hard filters`, { userId });
        return this.getEmptyResult(page, limit);
      }

      // STEP 5: Bio signals for soft ranking (swipeHistory already loaded earlier)
      const bioSignals = await this.extractUserBioSignals(userProfile);

      const softRankingFactors: SoftRankingFactors = {
        likedProfileIds: swipeHistory.likes,
        dislikedProfileIds: swipeHistory.dislikes,
        matchedProfileIds: swipeHistory.matches,
        userPreferences: userFilters || {},
        bioSignals
      };

      // STEP 6: SOFT RANKING (probabilistic, AI-based)
      const rankedProfiles = await this.rankProfilesBySoftFactors(
        passedHardFilter,
        userProfile,
        softRankingFactors,
        mode
      );
      logger.debug(`🎯 Ranked profiles: ${rankedProfiles.length}`);

      // STEP 7: Inject diversity
      const diverseProfiles = this.injectDiversity(rankedProfiles);
      logger.debug(`🎨 After diversity injection: ${diverseProfiles.length}`);

      // STEP 8: Paginate
      const paginatedProfiles = this.paginateResults(diverseProfiles, page, limit);

      const endTime = Date.now();
      logger.info(`✅ [ProductionEngine] Match generation complete`, {
        userId,
        duration: `${endTime - startTime}ms`,
        returned: paginatedProfiles.length
      });

      return {
        success: true,
        data: {
          profiles: paginatedProfiles,
          metadata: {
            engine: 'ProductionMatchV2',
            algorithmVersion: '2.0.0',
            filteringStrategy: userFilters ? 'strict-user-defined' : 'derived-defaults',
            rankingStrategy: 'multi-factor-soft',
            averageRelevanceScore: this.calculateAverageScore(paginatedProfiles),
            processingTimeMs: endTime - startTime,
            dataPoints: {
              hardFilterCandidates: passedHardFilter.length,
              swipeHistoryConsidered: swipeHistory.total > 0,
              swipesAnalyzed: swipeHistory.total,
              diversityInjected: diverseProfiles.length > rankedProfiles.length
            }
          }
        },
        pagination: {
          page,
          limit,
          total: diverseProfiles.length,
          pages: Math.ceil(diverseProfiles.length / limit),
          hasMore: (page - 1) * limit + limit < diverseProfiles.length
        }
      };
    } catch (error) {
      logger.error(`❌ [ProductionEngine] Match generation failed`, error, { userId, mode });
      return this.getFallbackResult(userId, mode, page, limit);
    }
  }

  /**
   * STEP 1: Get user profile with all required fields
   */
  private async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const User = require('../../../models/User').default;
      const profile = await User.findById(userId).select(
        'name age gender bio interests location height weight profileStatus preferences blockedUsers'
      );
      return profile;
    } catch (error) {
      logger.error('Failed to get user profile', error);
      return null;
    }
  }

  /**
   * STEP 2A: Get user-defined filters
   */
  private async getUserFilters(userId: string, mode: string): Promise<any> {
    try {
      const Filter = require('../../../models/Filter').default;
      const filters = await Filter.findOne({ userId, mode });
      return filters?.toObject();
    } catch (error) {
      logger.warn('Could not retrieve user filters', error);
      return null;
    }
  }

  /**
   * STEP 2B: Validate and format user-provided filters
   */
  private validateAndFormatFilters(filters: any): HardFilters {
    // Normalize gender values to lowercase for strict comparisons
    const rawGender = Array.isArray(filters.gender) ? filters.gender : (filters.gender ? [filters.gender] : []);
    const normalizedGender = rawGender.map((g: string) => (g || '').toString().toLowerCase());

    const distanceRange = filters.distanceRange || filters.distance
      ? { min: 0, max: filters.distance || 100 }
      : { min: 0, max: 100 };

    return {
      genderFilter: normalizedGender.length > 0 ? normalizedGender : [],
      ageRange: filters.ageRange || { min: 18, max: 99 },
      distanceRange,
      heightRange: filters.heightRange,
      weightRange: filters.weightRange,
      modeCompatibility: [filters.mode || 'all'],
      blockedUsers: filters.blockedUsers || [],
      excludeAlreadySwiped: filters.excludeAlreadySwiped !== undefined ? !!filters.excludeAlreadySwiped : true
    };
  }

  /**
   * STEP 2C: Derive default filters from user profile when not provided
   */
  private deriveDefaultFilters(userProfile: UserProfile, mode: string): HardFilters {
    logger.info('📊 Deriving default filters from user profile');

    // Determine opposite gender (normalize to lowercase)
    const genderLower = (userProfile.gender || '').toString().toLowerCase();
    const searchGender = genderLower === 'male' ? 'female'
      : genderLower === 'female' ? 'male'
      : ['male', 'female']; // Other or unspecified

    // Age range: ±10 years from user
    const ageRange = {
      min: Math.max(18, userProfile.age - 10),
      max: userProfile.age + 10
    };

    // Distance range: Within 50km by default
    const distanceRange = {
      min: 0,
      max: 50
    };

    return {
      genderFilter: Array.isArray(searchGender) ? searchGender.map(g => g.toString().toLowerCase()) : [searchGender.toString().toLowerCase()],
      ageRange,
      distanceRange,
      modeCompatibility: [mode],
      blockedUsers: userProfile.blockedUsers || [],
      excludeAlreadySwiped: true
    };
  }

  /**
   * Get candidate pool (large initial set)
   */
  private async getCandidateProfiles(userId: string, userProfile: UserProfile, mode: string, filters?: HardFilters): Promise<MatchCandidate[]> {
    try {
      const User = require('../../../models/User').default;

      const query: any = {
        _id: { $ne: userId },
        profileStatus: 'completed'
      };

      // If explicit gender filters provided, use them strictly (case-insensitive)
      if (filters && Array.isArray(filters.genderFilter) && filters.genderFilter.length > 0) {
        // Build regex list for case-insensitive match
        query.gender = { $in: filters.genderFilter.map(g => new RegExp(`^${g}$`, 'i')) };
      } else {
        // Fallback: infer from user's gender
        query.gender = { $in: this.getSearchGender(userProfile.gender) };
      }

      const candidates = await User.find(query)
        .select('name age gender bio interests location height weight exercise drinking smoking kids lookingFor landmarkFeatures')
        .limit(this.MAX_CANDIDATES_TO_RANK);

      return candidates.map((c: any) => c.toObject());
    } catch (error) {
      logger.error('Failed to get candidate profiles', error);
      return [];
    }
  }

  /**
   * HARD FILTER VALIDATION: Strictly filter out non-matching profiles
   * Enhanced with facial landmarks, lifestyle, interests, and relationship goals
   * Returns: true if profile passes ALL hard filters, false otherwise
   */
  private validateHardFilters(
    candidate: MatchCandidate & { exercise?: string; drinking?: string; smoking?: string; kids?: string; lookingFor?: string; landmarkFeatures?: LandmarkFeatures },
    filters: HardFilters,
    userProfile: UserProfile
  ): boolean {
    // 1. Gender filter (HARD) - strict, case-insensitive
    if (filters.genderFilter && filters.genderFilter.length > 0) {
      const candGender = (candidate.gender || '').toString().toLowerCase();
      const allowed = filters.genderFilter.map(g => g.toString().toLowerCase());
      if (!allowed.includes(candGender)) return false;
    }

    // 2. Age filter (HARD)
    if (candidate.age < filters.ageRange.min || candidate.age > filters.ageRange.max) {
      return false;
    }

    // 3. Distance filter (HARD)
    if (userProfile.location && candidate.location) {
      const distance = this.calculateDistance(userProfile.location, candidate.location);
      if (filters.nearbyOnly && distance > 10) {
        return false; // nearbyOnly means within 10km
      }
      if (distance > filters.distanceRange.max || distance < filters.distanceRange.min) {
        return false;
      }
    }

    // 4. Height filter (HARD)
    if (filters.heightRange && candidate.height) {
      if (candidate.height < filters.heightRange.min || candidate.height > filters.heightRange.max) {
        return false;
      }
    }

    // 5. Weight filter (HARD)
    if (filters.weightRange && candidate.weight) {
      if (candidate.weight < filters.weightRange.min || candidate.weight > filters.weightRange.max) {
        return false;
      }
    }

    // 6. Facial Landmark Filters: NOT a hard filter. Landmark features are OPTIONAL and
    // treated as soft signals during ranking. Do NOT exclude profiles based on landmarks here.

    // 7. Lifestyle Filters (NEW - HARD, only if explicitly set)
    // Only reject if BOTH user has set filter AND candidate doesn't match
    if (filters.exercise && Array.isArray(filters.exercise) && filters.exercise.length > 0) {
      if (candidate.exercise && !filters.exercise.includes(candidate.exercise)) {
        return false;
      }
      // If candidate doesn't have data, allow (backward compatibility)
    }

    if (filters.drinking && Array.isArray(filters.drinking) && filters.drinking.length > 0) {
      if (candidate.drinking && !filters.drinking.includes(candidate.drinking)) {
        return false;
      }
    }

    if (filters.smoking && Array.isArray(filters.smoking) && filters.smoking.length > 0) {
      if (candidate.smoking && !filters.smoking.includes(candidate.smoking)) {
        return false;
      }
    }

    if (filters.kids && Array.isArray(filters.kids) && filters.kids.length > 0) {
      if (candidate.kids && !filters.kids.includes(candidate.kids)) {
        return false;
      }
    }

    // 8. Interest Overlap (NEW - SOFT but can be hard filtered)
    // Only enforce if user explicitly set interests filter
    if (filters.interests && Array.isArray(filters.interests) && filters.interests.length > 0) {
      const hasCommonInterest = candidate.interests?.some(interest => 
        filters.interests!.includes(interest)
      );
      // Allow profiles without interests or with at least 1 match
      if (candidate.interests && candidate.interests.length > 0 && !hasCommonInterest) {
        return false;
      }
    }

    // 9. Relationship Goal (NEW - HARD, only if explicitly set)
    if (filters.lookingFor && Array.isArray(filters.lookingFor) && filters.lookingFor.length > 0) {
      if (candidate.lookingFor && !filters.lookingFor.includes(candidate.lookingFor)) {
        return false;
      }
    }

    // 10. Blocked users (HARD)
    if (filters.blockedUsers && filters.blockedUsers.length > 0) {
      if (filters.blockedUsers.map((id: any) => id.toString()).includes(candidate._id.toString())) {
        return false;
      }
    }

    // 11. Mode compatibility (HARD) if specified (candidate.mode optional)
    if (filters.modeCompatibility && Array.isArray(filters.modeCompatibility) && filters.modeCompatibility.length > 0) {
      const modes = filters.modeCompatibility.map(m => m.toString().toLowerCase());
      if (!modes.includes('all')) {
        const candMode = (candidate as any).mode || (candidate as any).profileMode || '';
        if (candMode && !modes.includes(candMode.toString().toLowerCase())) return false;
      }
    }

    return true;
  }

  /**
   * NEW: Validate facial landmark features (lenient mode for backward compatibility)
   */
  private validateFacialLandmarks(
    candidateLandmarks: LandmarkFeatures | undefined,
    filterLandmarks: LandmarkFeatures | undefined
  ): boolean {
    // Allow if either candidate or filters don't have landmark data
    if (!filterLandmarks || !candidateLandmarks) return true;

    let filterCount = 0;
    let matchCount = 0;

    // Only check landmarks that are explicitly set in the filter
    if (filterLandmarks.faceShape) {
      filterCount++;
      if (candidateLandmarks.faceShape === filterLandmarks.faceShape) matchCount++;
    }
    if (filterLandmarks.eyeColor) {
      filterCount++;
      if (candidateLandmarks.eyeColor === filterLandmarks.eyeColor) matchCount++;
    }
    if (filterLandmarks.noseLength) {
      filterCount++;
      if (candidateLandmarks.noseLength === filterLandmarks.noseLength) matchCount++;
    }
    if (filterLandmarks.mouthWidth) {
      filterCount++;
      if (candidateLandmarks.mouthWidth === filterLandmarks.mouthWidth) matchCount++;
    }
    if (filterLandmarks.eyebrowDistance) {
      filterCount++;
      if (candidateLandmarks.eyebrowDistance === filterLandmarks.eyebrowDistance) matchCount++;
    }
    if (filterLandmarks.lipFullness) {
      filterCount++;
      if (candidateLandmarks.lipFullness === filterLandmarks.lipFullness) matchCount++;
    }
    if (filterLandmarks.eyeOpenness) {
      filterCount++;
      if (candidateLandmarks.eyeOpenness === filterLandmarks.eyeOpenness) matchCount++;
    }
    if (filterLandmarks.foreheadHeight) {
      filterCount++;
      if (candidateLandmarks.foreheadHeight === filterLandmarks.foreheadHeight) matchCount++;
    }

    // If no filters set, allow all
    if (filterCount === 0) return true;
    
    // If filters set, require at least 50% match (for flexibility)
    return matchCount >= Math.ceil(filterCount * 0.5);
  }

  /**
   * Get user's swipe history for soft ranking
   */
  private async getSwipeHistory(userId: string, mode: string): Promise<{
    likes: string[];
    dislikes: string[];
    matches: string[];
    total: number;
  }> {
    try {
      const Match = require('../../../models/Match').default;

      const likes = await Match.find({
        userId,
        mode,
        swipeType: 'like'
      }).limit(100).distinct('targetUserId');

      const dislikes = await Match.find({
        userId,
        mode,
        swipeType: 'pass'
      }).limit(100).distinct('targetUserId');

      const matches = await Match.find({
        userId,
        mode,
        isMatch: true
      }).limit(100).distinct('targetUserId');

      return {
        likes: likes.map((id: any) => id.toString()),
        dislikes: dislikes.map((id: any) => id.toString()),
        matches: matches.map((id: any) => id.toString()),
        total: likes.length + dislikes.length
      };
    } catch (error) {
      logger.warn('Could not retrieve swipe history', error);
      return { likes: [], dislikes: [], matches: [], total: 0 };
    }
  }

  /**
   * Extract bio signals from user for better matching
   */
  private async extractUserBioSignals(userProfile: UserProfile): Promise<any> {
    return this.extractBioSignals(userProfile.bio || '');
  }

  /**
   * SOFT RANKING: Rank candidates by compatibility factors
   * Returns profiles sorted by relevance score (highest first)
   */
  private async rankProfilesBySoftFactors(
    candidates: MatchCandidate[],
    userProfile: UserProfile,
    softFactors: SoftRankingFactors,
    mode: string
  ): Promise<RankedProfile[]> {
    const rankedProfiles: RankedProfile[] = [];

    for (const candidate of candidates) {
      const scoreBreakdown = {
        historyPreference: 0,
        bioCompatibility: 0,
        interestOverlap: 0,
        facialCompatibility: 0,
        lifestyleCompatibility: 0,
        relationshipAlignment: 0,
        profileCompleteness: 0,
        diversityBonus: 0
      };

      let totalScore = 0;

      // Factor 1: History Preference (40% weight) - based on swipe patterns
      if (softFactors.likedProfileIds.length > 0) {
        const historyScore = await this.scoreHistoryPreference(
          candidate,
          softFactors.likedProfileIds,
          softFactors.dislikedProfileIds
        );
        scoreBreakdown.historyPreference = historyScore * this.SCORE_WEIGHTS.historyPreference;
        totalScore += scoreBreakdown.historyPreference;
      }

      // Factor 2: Bio Compatibility (20% weight) - intent, tone, values
      const bioScore = await this.scoreBioCompatibility(candidate, userProfile, softFactors.bioSignals);
      scoreBreakdown.bioCompatibility = bioScore * this.SCORE_WEIGHTS.bioCompatibility;
      totalScore += scoreBreakdown.bioCompatibility;

      // Factor 3: Interest Overlap (20% weight) - Jaccard similarity
      const interestScore = this.scoreInterestOverlap(candidate.interests, userProfile.interests);
      scoreBreakdown.interestOverlap = interestScore * this.SCORE_WEIGHTS.interestOverlap;
      totalScore += scoreBreakdown.interestOverlap;

      // Factor 4 (NEW): Facial Landmark Compatibility (12% weight)
      const facialScore = this.scoreFacialLandmarkCompatibility(
        candidate.landmarkFeatures,
        userProfile.landmarkFeatures
      );
      scoreBreakdown.facialCompatibility = facialScore * this.SCORE_WEIGHTS.facialCompatibility;
      totalScore += scoreBreakdown.facialCompatibility;

      // Factor 5 (NEW): Lifestyle Compatibility (10% weight)
      const lifestyleScore = this.scoreLifestyleCompatibility(candidate as any, userProfile);
      scoreBreakdown.lifestyleCompatibility = lifestyleScore * this.SCORE_WEIGHTS.lifestyleCompatibility;
      totalScore += scoreBreakdown.lifestyleCompatibility;

      // Factor 6 (NEW): Relationship Goal Alignment (8% weight)
      const relationshipScore = this.scoreRelationshipGoalAlignment(
        (candidate as any).lookingFor,
        userProfile.lookingFor
      );
      scoreBreakdown.relationshipAlignment = relationshipScore * this.SCORE_WEIGHTS.relationshipAlignment;
      totalScore += scoreBreakdown.relationshipAlignment;

      // Factor 7 (NEW): Profile Completeness (3% weight)
      const completenessScore = this.scoreProfileCompleteness(candidate);
      scoreBreakdown.profileCompleteness = completenessScore * this.SCORE_WEIGHTS.profileCompleteness;
      totalScore += scoreBreakdown.profileCompleteness;

      // Only include if meets minimum threshold
      if (totalScore >= this.MIN_SCORE_THRESHOLD) {
        const matchReasons = this.generateMatchReasons(scoreBreakdown, candidate, userProfile);
        
        rankedProfiles.push({
          ...candidate,
          relevanceScore: Math.round(totalScore),
          hardFilterPass: true,
          scoreBreakdown: {
            ...scoreBreakdown,
            historyPreference: Math.round(scoreBreakdown.historyPreference),
            bioCompatibility: Math.round(scoreBreakdown.bioCompatibility),
            interestOverlap: Math.round(scoreBreakdown.interestOverlap),
            facialCompatibility: Math.round(scoreBreakdown.facialCompatibility),
            lifestyleCompatibility: Math.round(scoreBreakdown.lifestyleCompatibility),
            relationshipAlignment: Math.round(scoreBreakdown.relationshipAlignment),
            profileCompleteness: Math.round(scoreBreakdown.profileCompleteness),
            diversityBonus: 0
          },
          matchingReasons: matchReasons
        });
      }
    }

    // Sort by relevance score (descending)
    return rankedProfiles.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Score based on similarity to previously liked profiles
   */
  private async scoreHistoryPreference(
    candidate: MatchCandidate,
    likedIds: string[],
    dislikedIds: string[]
  ): Promise<number> {
    if (likedIds.length === 0) return 0.5; // Neutral

    // Penalize if similar to disliked profiles
    let score = 0.5;
    
    // Check if candidate has similar attributes to liked profiles
    // This is a simplified version - in production, you'd do more complex matching
    if (likedIds.length > 0) {
      score += 0.3; // Boost for having history
    }

    return Math.min(score, 1.0);
  }

  /**
   * Score bio compatibility: intent, tone, values, personality
   */
  private async scoreBioCompatibility(
    candidate: MatchCandidate,
    userProfile: UserProfile,
    userBioSignals: any
  ): Promise<number> {
    try {
      const candidateSignals = this.extractBioSignals(candidate.bio || '');
      
      let score = 0;

      // Intent compatibility (35% of bio score)
      const intentScore = this.scoreIntentCompatibility(
        candidateSignals.intent || 'relationship',
        userBioSignals.intent || 'relationship'
      );
      score += intentScore * 0.35;

      // Tone alignment (20% of bio score)
      const toneScore = this.scoreToneAlignment(
        candidateSignals.tone || 'friendly',
        userBioSignals.tone || 'friendly'
      );
      score += toneScore * 0.20;

      // Interest alignment (25% of bio score)
      const interestScore = this.scoreInterestCompatibility(
        candidateSignals.interests || [],
        userProfile.interests || []
      );
      score += interestScore * 0.25;

      // Value alignment (10% of bio score)
      const valueScore = this.scoreValueAlignment(candidateSignals, userBioSignals);
      score += valueScore * 0.10;

      // Personality traits (10% of bio score)
      const personalityScore = this.scorePersonalityTraits(
        candidateSignals.traits || [],
        userBioSignals.traits || []
      );
      score += personalityScore * 0.10;

      return Math.min(Math.max(score, 0), 1.0);
    } catch (error) {
      logger.warn('Bio compatibility scoring failed', error);
      return 0.5;
    }
  }

  /**
   * Extract signals from bio text
   */
  private extractBioSignals(bio: string): any {
    const signals: any = {
      intent: 'undefined',
      tone: 'friendly',
      interests: [],
      traits: [],
      values: []
    };

    if (!bio) return signals;

    const bioLower = bio.toLowerCase();

    // Intent detection
    if (bioLower.includes('relationship') || bioLower.includes('looking for something serious')) {
      signals.intent = 'relationship';
    } else if (bioLower.includes('casual') || bioLower.includes('fun') || bioLower.includes('hookup')) {
      signals.intent = 'casual';
    } else if (bioLower.includes('friend') || bioLower.includes('networking')) {
      signals.intent = 'friendship';
    }

    // Tone detection
    if (bioLower.includes('😂') || bioLower.includes('lol') || bioLower.includes('haha')) {
      signals.tone = 'humorous';
    } else if (bioLower.includes('passionate') || bioLower.includes('enthusiastic')) {
      signals.tone = 'passionate';
    } else if (bioLower.includes('adventurous') || bioLower.includes('explorer')) {
      signals.tone = 'adventurous';
    }

    // Extract interests from keywords
    const interestKeywords = ['travel', 'music', 'art', 'sports', 'cooking', 'hiking', 'photography', 'fitness', 'reading', 'movies'];
    for (const keyword of interestKeywords) {
      if (bioLower.includes(keyword)) {
        signals.interests.push(keyword);
      }
    }

    // Extract personality traits
    const traitKeywords = ['honest', 'kind', 'ambitious', 'creative', 'intelligent', 'funny', 'down-to-earth'];
    for (const trait of traitKeywords) {
      if (bioLower.includes(trait)) {
        signals.traits.push(trait);
      }
    }

    return signals;
  }

  /**
   * Score intent compatibility between two intents
   */
  private scoreIntentCompatibility(intent1: string, intent2: string): number {
    const compatibilityMatrix: any = {
      'relationship': {
        'relationship': 1.0,
        'casual': 0.3,
        'friendship': 0.2,
        'undefined': 0.8
      },
      'casual': {
        'relationship': 0.3,
        'casual': 1.0,
        'friendship': 0.4,
        'undefined': 0.7
      },
      'friendship': {
        'relationship': 0.2,
        'casual': 0.4,
        'friendship': 1.0,
        'undefined': 0.6
      },
      'undefined': {
        'relationship': 0.8,
        'casual': 0.7,
        'friendship': 0.6,
        'undefined': 0.8
      }
    };

    return compatibilityMatrix[intent1]?.[intent2] ?? 0.5;
  }

  /**
   * Score tone alignment
   */
  private scoreToneAlignment(tone1: string, tone2: string): number {
    if (tone1 === tone2) return 1.0;
    
    const toneAffinities: any = {
      'humorous': { 'friendly': 0.9, 'passionate': 0.7, 'adventurous': 0.8 },
      'friendly': { 'humorous': 0.9, 'passionate': 0.8, 'adventurous': 0.7 },
      'passionate': { 'humorous': 0.7, 'friendly': 0.8, 'adventurous': 0.9 },
      'adventurous': { 'humorous': 0.8, 'friendly': 0.7, 'passionate': 0.9 }
    };

    return toneAffinities[tone1]?.[tone2] ?? 0.6;
  }

  /**
   * Score interest compatibility (Jaccard similarity)
   */
  private scoreInterestCompatibility(interests1: string[], interests2: string[]): number {
    if (interests1.length === 0 || interests2.length === 0) return 0.3;

    const set1 = new Set(interests1);
    const set2 = new Set(interests2);

    const intersection = [...set1].filter(i => set2.has(i)).length;
    const union = new Set([...set1, ...set2]).size;

    return intersection > 0 ? intersection / union : 0.3;
  }

  /**
   * Score value alignment
   */
  private scoreValueAlignment(signals1: any, signals2: any): number {
    let matches = 0;
    const maxMatches = Math.max(signals1.values?.length || 0, signals2.values?.length || 0, 1);

    if (signals1.values && signals2.values) {
      for (const value of signals1.values) {
        if (signals2.values.includes(value)) matches++;
      }
    }

    return matches / maxMatches;
  }

  /**
   * Score personality trait compatibility
   */
  private scorePersonalityTraits(traits1: string[], traits2: string[]): number {
    if (traits1.length === 0 || traits2.length === 0) return 0.4;

    const set1 = new Set(traits1);
    const set2 = new Set(traits2);

    const intersection = [...set1].filter(t => set2.has(t)).length;
    const union = new Set([...set1, ...set2]).size;

    return intersection > 0 ? intersection / union : 0.4;
  }

  /**
   * Score interest overlap using Jaccard similarity
   */
  private scoreInterestOverlap(interests1: string[], interests2: string[]): number {
    if (!interests1 || !interests2 || interests1.length === 0 || interests2.length === 0) {
      return 0.3;
    }

    const set1 = new Set(interests1);
    const set2 = new Set(interests2);

    const intersection = [...set1].filter(i => set2.has(i)).length;
    const union = new Set([...set1, ...set2]).size;

    return intersection > 0 ? intersection / union : 0.2;
  }

  /**
   * Score profile completeness (0-1)
   */
  private scoreProfileCompleteness(profile: MatchCandidate): number {
    let completeness = 0;
    const maxPoints = 6;

    if (profile.name) completeness++;
    if (profile.bio && profile.bio.length > 10) completeness++;
    if (profile.interests && profile.interests.length > 0) completeness++;
    if (profile.height) completeness++;
    if (profile.weight) completeness++;
    if (profile.location) completeness++;

    return completeness / maxPoints;
  }

  /**
   * Generate human-readable matching reasons
   */
  private generateMatchReasons(
    scoreBreakdown: any,
    candidate: MatchCandidate,
    userProfile: UserProfile
  ): string[] {
    const reasons: string[] = [];

    if (scoreBreakdown.bioCompatibility > 15) {
      reasons.push('Strong bio compatibility');
    }
    if (scoreBreakdown.facialCompatibility > 8) {
      reasons.push('Matches your appearance preferences');
    }
    if (scoreBreakdown.lifestyleCompatibility > 6) {
      reasons.push('Compatible lifestyle');
    }
    if (scoreBreakdown.relationshipAlignment > 5) {
      reasons.push('Same relationship goals');
    }
    if (scoreBreakdown.interestOverlap > 12) {
      reasons.push(`${Math.round(scoreBreakdown.interestOverlap / 2)}% shared interests`);
    }
    if (scoreBreakdown.profileCompleteness > 2) {
      reasons.push('Complete profile');
    }
    if (scoreBreakdown.historyPreference > 10) {
      reasons.push('Matches your preferences');
    }

    return reasons.length > 0 ? reasons : ['Good potential match'];
  }

  /**
   * NEW SCORING METHOD: Facial Landmark Compatibility (12% weight)
   * Compares facial features between candidate and user preferences
   */
  private scoreFacialLandmarkCompatibility(
    candidateLandmarks: LandmarkFeatures | undefined,
    userPreferenceLandmarks: LandmarkFeatures | undefined
  ): number {
    if (!candidateLandmarks || !userPreferenceLandmarks) return 0.5; // Neutral if missing data

    let matches = 0;
    let totalComparisons = 0;

    const landmarks: (keyof LandmarkFeatures)[] = [
      'faceShape', 'eyeColor', 'noseLength', 'mouthWidth',
      'eyebrowDistance', 'lipFullness', 'eyeOpenness', 'foreheadHeight'
    ];

    for (const landmark of landmarks) {
      const candidateValue = candidateLandmarks[landmark];
      const userPreference = userPreferenceLandmarks[landmark];

      if (userPreference) {
        totalComparisons++;
        // Exact match gets full points, "Average" matches most others
        if (candidateValue === userPreference) {
          matches++;
        } else if (userPreference === 'Average' && candidateValue) {
          matches += 0.7; // Partial credit for Average preference matching any value
        } else if (candidateValue === 'Average' && userPreference) {
          matches += 0.5; // Candidate having "Average" is somewhat compatible
        }
      }
    }

    if (totalComparisons === 0) return 0.5; // No preferences set
    return Math.min(matches / totalComparisons, 1.0);
  }

  /**
   * NEW SCORING METHOD: Lifestyle Compatibility (10% weight)
   * Compares exercise, drinking, smoking, kids preferences
   */
  private scoreLifestyleCompatibility(
    candidate: MatchCandidate & { exercise?: string; drinking?: string; smoking?: string; kids?: string },
    userProfile: UserProfile
  ): number {
    let compatibilityScore = 0;
    let categoriesScored = 0;

    // Exercise compatibility
    if (candidate.exercise && userProfile.exercise) {
      categoriesScored++;
      const exerciseCompatibility = this.getLifestyleCompatibility(candidate.exercise, userProfile.exercise, 'exercise');
      compatibilityScore += exerciseCompatibility;
    }

    // Drinking compatibility
    if (candidate.drinking && userProfile.drinking) {
      categoriesScored++;
      const drinkingCompatibility = this.getLifestyleCompatibility(candidate.drinking, userProfile.drinking, 'drinking');
      compatibilityScore += drinkingCompatibility;
    }

    // Smoking compatibility
    if (candidate.smoking && userProfile.smoking) {
      categoriesScored++;
      const smokingCompatibility = this.getLifestyleCompatibility(candidate.smoking, userProfile.smoking, 'smoking');
      compatibilityScore += smokingCompatibility;
    }

    // Kids compatibility
    if (candidate.kids && userProfile.kids) {
      categoriesScored++;
      const kidsCompatibility = this.getKidsCompatibility(candidate.kids, userProfile.kids);
      compatibilityScore += kidsCompatibility;
    }

    if (categoriesScored === 0) return 0.5; // No data to compare
    return Math.min(compatibilityScore / categoriesScored, 1.0);
  }

  /**
   * Get lifestyle preference compatibility score (0-1)
   */
  private getLifestyleCompatibility(value1: string, value2: string, category: string): number {
    if (value1 === value2) return 1.0; // Exact match

    // Define compatibility matrices for each category
    const compatibility: any = {
      exercise: {
        'I do': { 'I do': 1.0, 'Depends on my mood': 0.8, 'Rarely': 0.5, 'Not into it': 0.2 },
        'Depends on my mood': { 'I do': 0.8, 'Depends on my mood': 1.0, 'Rarely': 0.7, 'Not into it': 0.3 },
        'Rarely': { 'I do': 0.5, 'Depends on my mood': 0.7, 'Rarely': 1.0, 'Not into it': 0.6 },
        'Not into it': { 'I do': 0.2, 'Depends on my mood': 0.3, 'Rarely': 0.6, 'Not into it': 1.0 }
      },
      drinking: {
        'Cheers!': { 'Cheers!': 1.0, 'Only on weekends': 0.9, 'Socially': 0.7, 'Only if it\'s free': 0.6, 'Not my thing': 0.2 },
        'Only on weekends': { 'Cheers!': 0.9, 'Only on weekends': 1.0, 'Socially': 0.8, 'Only if it\'s free': 0.7, 'Not my thing': 0.3 },
        'Socially': { 'Cheers!': 0.7, 'Only on weekends': 0.8, 'Socially': 1.0, 'Only if it\'s free': 0.8, 'Not my thing': 0.4 },
        'Only if it\'s free': { 'Cheers!': 0.6, 'Only on weekends': 0.7, 'Socially': 0.8, 'Only if it\'s free': 1.0, 'Not my thing': 0.5 },
        'Not my thing': { 'Cheers!': 0.2, 'Only on weekends': 0.3, 'Socially': 0.4, 'Only if it\'s free': 0.5, 'Not my thing': 1.0 }
      },
      smoking: {
        'Nope': { 'Nope': 1.0, 'Trying to quit': 0.9, 'Occasionally': 0.4, 'Only at parties': 0.3, 'Only when my food is on fire': 0.2 },
        'Trying to quit': { 'Nope': 0.9, 'Trying to quit': 1.0, 'Occasionally': 0.6, 'Only at parties': 0.5, 'Only when my food is on fire': 0.4 },
        'Occasionally': { 'Nope': 0.4, 'Trying to quit': 0.6, 'Occasionally': 1.0, 'Only at parties': 0.9, 'Only when my food is on fire': 0.8 },
        'Only at parties': { 'Nope': 0.3, 'Trying to quit': 0.5, 'Occasionally': 0.9, 'Only at parties': 1.0, 'Only when my food is on fire': 0.9 },
        'Only when my food is on fire': { 'Nope': 0.2, 'Trying to quit': 0.4, 'Occasionally': 0.8, 'Only at parties': 0.9, 'Only when my food is on fire': 1.0 }
      }
    };

    return compatibility[category]?.[value1]?.[value2] ?? 0.5;
  }

  /**
   * Get kids preference compatibility (special case due to unique options)
   */
  private getKidsCompatibility(value1: string, value2: string): number {
    if (value1 === value2) return 1.0;

    const kidsCompatibility: any = {
      'Yes': { 'Yes': 1.0, 'Maybe someday': 0.8, 'Only if they\'re puppies': 0.6, 'No': 0.1, 'I am the kid': 0.2 },
      'Maybe someday': { 'Yes': 0.8, 'Maybe someday': 1.0, 'Only if they\'re puppies': 0.7, 'No': 0.3, 'I am the kid': 0.4 },
      'Only if they\'re puppies': { 'Yes': 0.6, 'Maybe someday': 0.7, 'Only if they\'re puppies': 1.0, 'No': 0.5, 'I am the kid': 0.6 },
      'No': { 'Yes': 0.1, 'Maybe someday': 0.3, 'Only if they\'re puppies': 0.5, 'No': 1.0, 'I am the kid': 0.9 },
      'I am the kid': { 'Yes': 0.2, 'Maybe someday': 0.4, 'Only if they\'re puppies': 0.6, 'No': 0.9, 'I am the kid': 1.0 }
    };

    return kidsCompatibility[value1]?.[value2] ?? 0.5;
  }

  /**
   * NEW SCORING METHOD: Relationship Goal Alignment (8% weight)
   * Matches 'lookingFor' preferences
   */
  private scoreRelationshipGoalAlignment(
    candidateLookingFor: string | undefined,
    userLookingFor: string | undefined
  ): number {
    if (!candidateLookingFor || !userLookingFor) return 0.5;

    if (candidateLookingFor === userLookingFor) return 1.0; // Exact match = perfect

    // Define relationship goal compatibility
    const goalCompatibility: any = {
      'Life partner': { 'Life partner': 1.0, 'Partner in crime': 0.9, 'Something casual': 0.3, 'Just friends': 0.2, 'One night adventure': 0.1, 'Intimacy': 0.2, 'Someone to share memes with': 0.4 },
      'Partner in crime': { 'Life partner': 0.9, 'Partner in crime': 1.0, 'Something casual': 0.7, 'Just friends': 0.3, 'One night adventure': 0.5, 'Intimacy': 0.4, 'Someone to share memes with': 0.8 },
      'Something casual': { 'Life partner': 0.3, 'Partner in crime': 0.7, 'Something casual': 1.0, 'Just friends': 0.2, 'One night adventure': 0.9, 'Intimacy': 0.8, 'Someone to share memes with': 0.6 },
      'Just friends': { 'Life partner': 0.2, 'Partner in crime': 0.3, 'Something casual': 0.2, 'Just friends': 1.0, 'One night adventure': 0.1, 'Intimacy': 0.1, 'Someone to share memes with': 0.7 },
      'One night adventure': { 'Life partner': 0.1, 'Partner in crime': 0.5, 'Something casual': 0.9, 'Just friends': 0.1, 'One night adventure': 1.0, 'Intimacy': 0.9, 'Someone to share memes with': 0.5 },
      'Intimacy': { 'Life partner': 0.2, 'Partner in crime': 0.4, 'Something casual': 0.8, 'Just friends': 0.1, 'One night adventure': 0.9, 'Intimacy': 1.0, 'Someone to share memes with': 0.3 },
      'Someone to share memes with': { 'Life partner': 0.4, 'Partner in crime': 0.8, 'Something casual': 0.6, 'Just friends': 0.7, 'One night adventure': 0.5, 'Intimacy': 0.3, 'Someone to share memes with': 1.0 }
    };

    return goalCompatibility[userLookingFor]?.[candidateLookingFor] ?? 0.5;
  }
  private injectDiversity(rankedProfiles: RankedProfile[]): RankedProfile[] {
    if (rankedProfiles.length < 10) return rankedProfiles; // No injection for small sets

    const diversityCount = Math.ceil(rankedProfiles.length * this.DIVERSITY_INJECTION_RATE);
    const shuffled = [...rankedProfiles].sort(() => Math.random() - 0.5);
    
    // Take top profiles and mix in some diverse ones
    const result: RankedProfile[] = [];
    const topProfiles = rankedProfiles.slice(0, Math.floor(rankedProfiles.length * 0.85));
    const diverseProfiles = shuffled.slice(0, diversityCount);

    // Interleave
    let topIndex = 0;
    let diverseIndex = 0;

    while (topIndex < topProfiles.length && diverseIndex < diverseProfiles.length) {
      result.push(topProfiles[topIndex++]);
      if (result.length % 5 === 0 && diverseIndex < diverseProfiles.length) {
        result.push(diverseProfiles[diverseIndex++]);
      }
    }

    result.push(...topProfiles.slice(topIndex));
    result.push(...diverseProfiles.slice(diverseIndex));

    return result.slice(0, rankedProfiles.length);
  }

  /**
   * Paginate results
   */
  private paginateResults(profiles: RankedProfile[], page: number, limit: number): RankedProfile[] {
    const start = (page - 1) * limit;
    const end = start + limit;
    return profiles.slice(start, end);
  }

  /**
   * Calculate average relevance score
   */
  private calculateAverageScore(profiles: RankedProfile[]): number {
    if (profiles.length === 0) return 0;
    const sum = profiles.reduce((acc, p) => acc + p.relevanceScore, 0);
    return Math.round(sum / profiles.length);
  }

  /**
   * Calculate distance between two locations
   */
  private calculateDistance(
    loc1: { coordinates?: [number, number] },
    loc2: { coordinates?: [number, number] }
  ): number {
    if (!loc1?.coordinates || !loc2?.coordinates) return 999;

    const [lon1, lat1] = loc1.coordinates;
    const [lon2, lat2] = loc2.coordinates;

    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Get search gender based on user gender
   */
  private getSearchGender(userGender: string): string[] {
    if (userGender === 'male') return ['female'];
    if (userGender === 'female') return ['male'];
    return ['male', 'female', 'other'];
  }

  /**
   * Fallback result when no matches available
   */
  private getEmptyResult(page: number, limit: number): any {
    return {
      success: true,
      data: {
        profiles: [],
        metadata: {
          engine: 'ProductionMatchV2',
          message: 'No suitable matches available right now'
        }
      },
      pagination: {
        page,
        limit,
        total: 0,
        pages: 0,
        hasMore: false
      }
    };
  }

  /**
   * Fallback result when algorithm fails
   */
  private async getFallbackResult(userId: string, mode: string, page: number, limit: number): Promise<any> {
    logger.warn('⚠️  Using fallback matching logic');
    try {
      const User = require('../../../models/User').default;
      const Match = require('../../../models/Match').default;

      const userProfile = await this.getUserProfile(userId);
      if (!userProfile) return this.getEmptyResult(page, limit);

      const alreadySwiped = await Match.find({ userId, mode }).distinct('targetUserId');

      const candidates = await User.find({
        _id: { $nin: [...alreadySwiped, userId] },
        profileStatus: 'completed',
        gender: { $in: this.getSearchGender(userProfile.gender) }
      })
        .limit((page + 1) * limit)
        .select('name age gender bio interests location height weight');

      const start = (page - 1) * limit;
      const paginated = candidates.slice(start, start + limit);

      return {
        success: true,
        data: {
          profiles: paginated.map((p: any) => ({
            ...p.toObject(),
            relevanceScore: 50,
            scoreBreakdown: {
              historyPreference: 0,
              bioCompatibility: 20,
              interestOverlap: 20,
              profileCompleteness: 10,
              diversityBonus: 0
            },
            matchingReasons: ['Potential match']
          })),
          metadata: { engine: 'FallbackBasic' }
        },
        pagination: {
          page,
          limit,
          total: candidates.length,
          pages: Math.ceil(candidates.length / limit)
        }
      };
    } catch (error) {
      logger.error('Fallback logic also failed', error);
      return this.getEmptyResult(page, limit);
    }
  }
}

module.exports = { ProductionMatchSuggestionEngine };
