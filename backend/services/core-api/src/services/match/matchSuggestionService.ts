/**
 * Match Suggestion Service
 * Generates personalized match profile suggestions using user history and AI analysis
 * 
 * Features:
 * - Infers preferences from swipe history
 * - Applies user-defined filters strictly
 * - Uses bio analysis for compatibility scoring
 * - Ranks profiles by relevance
 * - Graceful fallback to default matching
 */

const Logger = require('../../../utils/logger').default;
const logger = new Logger('MatchSuggestionService');

class MatchSuggestionService {
  /**
   * Generate match suggestions for a user
   */
  async generateMatchSuggestions(userId: string, mode: string, page: number = 1, limit: number = 20) {
    try {
      logger.info(`🎯 Generating match suggestions for user: ${userId}`, { mode, page, limit });

      // 1. Get user profile
      const userProfile = await this.getUserProfile(userId);
      if (!userProfile) {
        throw new Error('User profile not found');
      }

      // 2. Get user's filters (if any)
      const userFilters = await this.getUserFilters(userId, mode);
      logger.debug(`🔍 User filters: ${userFilters ? 'Yes' : 'No'}`);

      // 3. Get user's swipe history for inference
      const swipeHistory = await this.getSwipeHistory(userId, mode);
      logger.debug(`📊 Swipe history: ${swipeHistory.likes.length} likes, ${swipeHistory.dislikes.length} dislikes`);

      // 4. Get candidate profiles
      let candidates = await this.getCandidateProfiles(userId, userProfile, mode);
      logger.debug(`👥 Found ${candidates.length} candidate profiles`);

      // 5. Apply filters (if provided)
      if (userFilters) {
        candidates = this.applyFilters(candidates, userFilters);
        logger.debug(`🔎 After filters: ${candidates.length} profiles remain`);
      }

      // 6. Score and rank profiles
      const rankedProfiles = await this.rankProfilesByCompatibility(
        candidates,
        userProfile,
        swipeHistory,
        userFilters
      );

      // 7. Paginate results
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginatedProfiles = rankedProfiles.slice(start, end);

      logger.info(`✅ Generated ${paginatedProfiles.length} match suggestions`, {
        userId,
        page,
        limit,
        total: rankedProfiles.length
      });

      return {
        success: true,
        data: {
          profiles: paginatedProfiles,
          recommendations: {
            matchAlgorithm: userFilters ? 'filtered-intelligent' : 'intelligent',
            averageRelevanceScore: this.calculateAverageScore(paginatedProfiles),
            dataPoints: {
              userHistoryConsidered: swipeHistory.total > 0,
              swipesAnalyzed: swipeHistory.total,
              filtersApplied: !!userFilters
            }
          }
        },
        pagination: {
          page,
          limit,
          total: rankedProfiles.length,
          pages: Math.ceil(rankedProfiles.length / limit),
          hasMore: end < rankedProfiles.length
        }
      };

    } catch (error) {
      logger.error('❌ Match suggestion generation failed', error, { userId, mode });
      
      // Fallback to default matching
      logger.info('⚠️  Falling back to default matching logic', { userId });
      return this.getDefaultMatches(userId, mode, page, limit);
    }
  }

  /**
   * Get user's swipe history to infer preferences
   */
  async getSwipeHistory(userId: string, mode: string) {
    try {
      const Match = require('../../../models/Match').default;
      
      const likes = await Match.find({
        userId,
        mode,
        swipeType: 'like'
      }).limit(100);

      const dislikes = await Match.find({
        userId,
        mode,
        swipeType: 'pass'
      }).limit(100);

      const matches = likes.filter((l: any) => l.isMatch);

      return {
        likes: likes.map((l: any) => l.targetUserId.toString()),
        dislikes: dislikes.map((d: any) => d.targetUserId.toString()),
        matches: matches.map((m: any) => m.targetUserId.toString()),
        total: likes.length + dislikes.length
      };
    } catch (error) {
      logger.warn('⚠️  Could not retrieve swipe history', error);
      return { likes: [], dislikes: [], matches: [], total: 0 };
    }
  }

  /**
   * Get candidate profiles to suggest
   */
  async getCandidateProfiles(userId: string, userProfile: any, mode: string) {
    try {
      const User = require('../../../models/User').default;
      const Match = require('../../../models/Match').default;

      // Find users not yet swiped on in this mode
      const alreadySwiped = await Match.find({
        userId,
        mode
      }).distinct('targetUserId');

      const candidates = await User.find({
        _id: {
          $nin: [...alreadySwiped, userId], // Exclude self and already swiped
        },
        profileStatus: 'completed',
        gender: this.getSearchGender(userProfile.gender)
      })
        .select('name age gender bio interests profilePictures location interests')
        .limit(200);

      return candidates;
    } catch (error) {
      logger.error('❌ Failed to get candidate profiles', error);
      return [];
    }
  }

  /**
   * Apply user-defined filters strictly
   */
  applyFilters(candidates: any[], filters: any) {
    let filtered = candidates;

    // ========== AGE FILTER ==========
    if (filters.ageRange) {
      const { min, max } = filters.ageRange;
      filtered = filtered.filter((p: any) => {
        const age = this.calculateAge(p.dateOfBirth);
        return age && age >= min && age <= max;
      });
    }

    // ========== LOCATION/DISTANCE FILTER ==========
    // Support both nearbyOnly (boolean) and distanceRange/distance (numeric)
    if (filters.nearbyOnly || filters.distance || filters.distanceRange) {
      filtered = filtered.filter((p: any) => {
        // If nearbyOnly is true, require location match
        if (filters.nearbyOnly && !p.location) {
          return false;
        }

        // If no location, cannot apply distance filter
        if (!p.location || !filters.location) {
          return !filters.nearbyOnly; // Pass if not nearbyOnly
        }

        const dist = this.calculateDistance(p.location, filters.location);
        if (!dist) {
          return !filters.nearbyOnly;
        }

        // Check against distance range (in km)
        if (filters.distanceRange) {
          const { min = 0, max = 100 } = filters.distanceRange;
          return dist >= min && dist <= max;
        }

        // Check against simple distance limit
        if (filters.distance) {
          return dist <= filters.distance;
        }

        return true;
      });
    }

    // ========== INTERESTS FILTER ==========
    if (filters.interests && filters.interests.length > 0) {
      filtered = filtered.filter((p: any) => {
        return filters.interests.some((interest: any) => 
          p.interests && p.interests.includes(interest)
        );
      });
    }

    // ========== GENDER FILTER ==========
    if (filters.gender) {
      filtered = filtered.filter((p: any) => p.gender === filters.gender);
    }

    return filtered;
  }

  /**
   * Rank profiles by compatibility
   */
  async rankProfilesByCompatibility(candidates: any[], userProfile: any, swipeHistory: any, filters: any) {
    const scoredProfiles = await Promise.all(
      candidates.map(async (profile: any) => {
        const score = await this.calculateCompatibilityScore(
          profile,
          userProfile,
          swipeHistory,
          filters
        );
        return {
          ...profile.toObject(),
          relevanceScore: score.total,
          scoreBreakdown: score.breakdown,
          matchingReasons: score.reasons
        };
      })
    );

    // Sort by relevance score (descending)
    return scoredProfiles.sort((a: any, b: any) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Calculate compatibility score for a profile
   */
  async calculateCompatibilityScore(candidateProfile: any, userProfile: any, swipeHistory: any, filters: any) {
    let score = 0;
    const breakdown: any = {};
    const reasons: string[] = [];

    // 1. PROFILE SIMILARITY (40% weight) - Enhanced 5-factor comparison
    if (swipeHistory?.likes?.length > 0) {
      const profileSimilarity = this.getProfileSimilarity(
        candidateProfile,
        swipeHistory.likes
      );
      breakdown.profileSimilarity = profileSimilarity * 40;
      score += breakdown.profileSimilarity;

      if (breakdown.profileSimilarity > 30) {
        reasons.push('Matches your profile preferences');
      }
    } else {
      breakdown.profileSimilarity = 0;
    }

    // 2. BIO COMPATIBILITY (30% weight) - Enhanced with matrix-based intent/tone analysis
    const bioScore = await this.analyzeBioCompatibility(
      candidateProfile,
      userProfile
    );
    breakdown.bioCompatibility = bioScore * 30;
    score += breakdown.bioCompatibility;

    if (bioScore > 0.75) {
      reasons.push('Strong bio and intent match');
    } else if (bioScore > 0.6) {
      reasons.push('Good compatibility signals');
    }

    // 3. INTEREST OVERLAP (20% weight) - Jaccard similarity
    const interestOverlap = this.calculateInterestOverlap(
      candidateProfile.interests || [],
      userProfile.interests || []
    );
    breakdown.interestOverlap = interestOverlap * 20;
    score += breakdown.interestOverlap;

    if (interestOverlap > 0.6) {
      reasons.push(`${Math.round(interestOverlap * 100)}% shared interests`);
    }

    // 4. PROFILE COMPLETENESS (10% weight)
    breakdown.profileCompleteness = this.getProfileCompleteness(candidateProfile) * 10;
    score += breakdown.profileCompleteness;

    if (breakdown.profileCompleteness > 8) {
      reasons.push('Complete profile');
    }

    return {
      total: Math.round(score),
      breakdown: {
        historyPreference: Math.round(breakdown.historyPreference),
        bioCompatibility: Math.round(breakdown.bioCompatibility),
        interestOverlap: Math.round(breakdown.interestOverlap),
        profileCompleteness: Math.round(breakdown.profileCompleteness)
      },
      reasons: reasons.length > 0 ? reasons : ['Potential match based on filters']
    };
  }

  /**
   * Analyze bio for compatibility using AI-powered signals
   */
  async analyzeBioCompatibility(candidateProfile: any, userProfile: any) {
    try {
      // Extract comprehensive signals from bios
      const candidateSignals = this.extractBioSignals(candidateProfile.bio || '');
      const userSignals = this.extractBioSignals(userProfile?.bio || '');

      let score = 0;

      // 1. Intent compatibility (highest weight - 0.35)
      // This is the PRIMARY FILTER to prevent mismatches
      if (candidateSignals.intent && userSignals.intent) {
        const intentScore = this.scoreIntentCompatibility(
          candidateSignals.intent,
          userSignals.intent
        );
        score += intentScore * 0.35;
      } else if (candidateSignals.intent === 'undefined' || userSignals.intent === 'undefined') {
        score += 0.25; // Neutral if unclear
      }

      // 2. Tone alignment (0.20)
      // Ensures communication style compatibility
      const toneScore = this.scoreToneAlignment(candidateSignals.tone, userSignals.tone);
      score += toneScore * 0.20;

      // 3. Interest compatibility (0.25)
      // Jaccard similarity for actual shared activities
      const userInterests = userProfile?.interests || [];
      if (candidateSignals.interests.length > 0 && userInterests.length > 0) {
        const interestScore = this.scoreInterestCompatibility(
          candidateSignals.interests,
          userInterests
        );
        score += interestScore * 0.25;
      } else if (candidateSignals.interests.length === 0 || userInterests.length === 0) {
        score += 0.1; // Minimal points if missing data
      }

      // 4. Value alignment (0.10)
      // Life goals and lifestyle values
      const valueScore = this.scoreValueAlignment(candidateSignals, userSignals);
      score += valueScore * 0.10;

      // 5. Personality traits (0.10)
      // Trait overlap indicates personality fit
      const personalityScore = this.scorePersonalityTraits(
        candidateSignals.traits || [], 
        userSignals.traits || []
      );
      score += personalityScore * 0.10;

      return Math.min(Math.max(score, 0), 1.0); // Clamp between 0-1
    } catch (error) {
      logger.warn('⚠️  Bio analysis failed, using default score', error);
      return 0.5;
    }
  }

  /**
   * Score intent compatibility with detailed logic
   */
  scoreIntentCompatibility(intent1: string, intent2: string) {
    if (intent1 === 'undefined' || intent2 === 'undefined') {
      return 0.8; // Flexible - can work with either
    }

    const compatibilityMatrix: any = {
      'relationship': {
        'relationship': 1.0,
        'casual': 0.3,
        'friendship': 0.2,
        'networking': 0.1
      },
      'casual': {
        'relationship': 0.3,
        'casual': 0.95,
        'friendship': 0.6,
        'networking': 0.4
      },
      'friendship': {
        'relationship': 0.2,
        'casual': 0.6,
        'friendship': 1.0,
        'networking': 0.8
      },
      'networking': {
        'relationship': 0.1,
        'casual': 0.4,
        'friendship': 0.8,
        'networking': 1.0
      }
    };

    return compatibilityMatrix[intent1]?.[intent2] || 0.5;
  }

  /**
   * Score tone alignment
   */
  scoreToneAlignment(tone1: string, tone2: string) {
    if (tone1 === tone2) {
      return 1.0; // Perfect match
    }

    // Define tone compatibility
    const toneCompatibility: any = {
      'enthusiastic': {
        'enthusiastic': 1.0,
        'formal': 0.6,
        'neutral': 0.8,
        'serious': 0.5
      },
      'formal': {
        'enthusiastic': 0.6,
        'formal': 1.0,
        'neutral': 0.9,
        'serious': 0.95
      },
      'neutral': {
        'enthusiastic': 0.8,
        'formal': 0.9,
        'neutral': 1.0,
        'serious': 0.8
      },
      'serious': {
        'enthusiastic': 0.5,
        'formal': 0.95,
        'neutral': 0.8,
        'serious': 1.0
      }
    };

    return toneCompatibility[tone1]?.[tone2] || 0.7;
  }

  /**
   * Score interest compatibility
   */
  scoreInterestCompatibility(candidateInterests: any[], userInterests: any[]) {
    if (!candidateInterests || !userInterests || 
        candidateInterests.length === 0 || userInterests.length === 0) {
      return 0.5;
    }

    // Calculate Jaccard similarity (overlap / union)
    const intersection = candidateInterests.filter(i => userInterests.includes(i)).length;
    const union = new Set([...candidateInterests, ...userInterests]).size;
    
    return union > 0 ? intersection / union : 0;
  }

  /**
   * Score value alignment (life goals, attitudes)
   */
  scoreValueAlignment(candidateSignals: any, userSignals: any) {
    let score = 0.5; // Start neutral

    // Check for lifestyle value alignment
    const valueKeywords = {
      'family': ['family', 'kids', 'children', 'parent'],
      'adventure': ['adventure', 'travel', 'explore', 'nomad'],
      'career': ['career', 'ambitious', 'driven', 'work'],
      'health': ['fitness', 'healthy', 'gym', 'yoga', 'wellness'],
      'creativity': ['art', 'creative', 'music', 'design', 'write']
    };

    // Extract values from bio text
    for (const [value, keywords] of Object.entries(valueKeywords)) {
      const candidateHasValue = keywords.some(k => 
        candidateSignals.interests?.includes(k) || 
        (candidateSignals.bioText || '').toLowerCase().includes(k)
      );
      const userHasValue = keywords.some(k =>
        userSignals.interests?.includes(k) ||
        (userSignals.bioText || '').toLowerCase().includes(k)
      );

      if (candidateHasValue && userHasValue) {
        score += 0.1;
      }
    }

    return Math.min(score, 1.0);
  }

  /**
   * Score personality traits alignment
   */
  scorePersonalityTraits(candidateTraits: any[], userTraits: any[]) {
    if (candidateTraits.length === 0 || userTraits.length === 0) {
      return 0.5;
    }

    const matches = candidateTraits.filter(t => userTraits.includes(t)).length;
    return Math.min(matches / Math.max(candidateTraits.length, userTraits.length), 1.0);
  }

  /**
   * Extract signals from bio text with enhanced accuracy
   */
  extractBioSignals(bio: string) {
    if (!bio || typeof bio !== 'string') {
      return { 
        intent: 'undefined', 
        tone: 'neutral', 
        interests: [],
        traits: [],
        values: [],
        bioText: ''
      };
    }

    const bioLower = bio.toLowerCase();
    const bioText = bio;

    // ========== INTENT DETECTION (Enhanced) ==========
    let intent = 'undefined';

    const relationshipKeywords = [
      'relationship', 'serious', 'long-term', 'commitment', 'build',
      'partner', 'soulmate', 'forever', 'steady', 'meaningful'
    ];
    const casualKeywords = [
      'casual', 'fun', 'chill', 'no strings', 'hangout', 'party',
      'vibe', 'spontaneous', 'adventure', 'whatever'
    ];
    const friendshipKeywords = [
      'friends', 'friendship', 'buddy', 'pal', 'platonic', 'not looking'
    ];
    const networkingKeywords = [
      'network', 'connect', 'business', 'professional', 'collab'
    ];

    const relationshipMatches = relationshipKeywords.filter(k => bioLower.includes(k)).length;
    const casualMatches = casualKeywords.filter(k => bioLower.includes(k)).length;
    const friendshipMatches = friendshipKeywords.filter(k => bioLower.includes(k)).length;
    const networkingMatches = networkingKeywords.filter(k => bioLower.includes(k)).length;

    const matches = [
      { intent: 'relationship', count: relationshipMatches },
      { intent: 'casual', count: casualMatches },
      { intent: 'friendship', count: friendshipMatches },
      { intent: 'networking', count: networkingMatches }
    ];

    const topMatch = matches.sort((a, b) => b.count - a.count)[0];
    intent = topMatch.count > 0 ? topMatch.intent : 'undefined';

    // ========== TONE DETECTION (Enhanced) ==========
    let tone = 'neutral';

    const enthusiasticIndicators = (bioLower.match(/[!]/g) || []).length + 
                                   (bioLower.match(/😊|😍|🎉|🌟|❤️/g) || []).length +
                                   (bioLower.match(/love|amazing|awesome|wonderful|fantastic/g) || []).length;

    const formalIndicators = (bioLower.match(/looking for|seeking|interested in|prefer/g) || []).length +
                             (bioLower.match(/professional|career|ambitious/g) || []).length;

    const seriousIndicators = (bioLower.match(/serious|commitment|relationship/g) || []).length +
                              (bioLower.match(/genuine|real/g) || []).length;

    if (enthusiasticIndicators >= 3) {
      tone = 'enthusiastic';
    } else if (seriousIndicators >= 2) {
      tone = 'serious';
    } else if (formalIndicators >= 2) {
      tone = 'formal';
    } else {
      tone = 'neutral';
    }

    // ========== INTERESTS EXTRACTION (Enhanced) ==========
    const interestKeywords = {
      'travel': ['travel', 'adventure', 'explore', 'backpack', 'nomad'],
      'fitness': ['fitness', 'gym', 'workout', 'athletic', 'sports'],
      'music': ['music', 'concert', 'band', 'musician', 'festival'],
      'food': ['food', 'cooking', 'chef', 'foodie', 'restaurant'],
      'books': ['reading', 'books', 'novels', 'author', 'book'],
      'art': ['art', 'painting', 'creative', 'artist', 'design'],
      'tech': ['tech', 'coding', 'engineer', 'startup', 'digital'],
      'outdoors': ['hiking', 'camping', 'nature', 'outdoor', 'climbing'],
      'yoga': ['yoga', 'meditation', 'mindfulness', 'wellness'],
      'coffee': ['coffee', 'cafe', 'caffeine'],
      'wine': ['wine', 'beer', 'cocktail'],
      'photography': ['photography', 'photos', 'camera', 'photographer'],
      'movies': ['movies', 'film', 'series', 'netflix']
    };

    const interests = [];
    for (const [interest, keywords] of Object.entries(interestKeywords)) {
      if (keywords.some(k => bioLower.includes(k))) {
        interests.push(interest);
      }
    }

    // ========== PERSONALITY TRAITS EXTRACTION ==========
    const traitKeywords = {
      'adventurous': ['adventure', 'explore', 'spontaneous', 'travel'],
      'ambitious': ['ambitious', 'driven', 'career', 'success'],
      'creative': ['creative', 'artist', 'art', 'design'],
      'intellectual': ['intelligent', 'intellectual', 'philosophy', 'discuss'],
      'outdoorsy': ['hiking', 'camping', 'nature', 'outdoor'],
      'social': ['social', 'party', 'outgoing', 'friendly'],
      'homebody': ['homebody', 'stay in', 'cozy', 'netflix'],
      'spiritual': ['spiritual', 'god', 'faith', 'meditation'],
      'funny': ['funny', 'humor', 'laugh', 'comedian'],
      'caring': ['caring', 'kind', 'compassion', 'empathy']
    };

    const traits = [];
    for (const [trait, keywords] of Object.entries(traitKeywords)) {
      if (keywords.some(k => bioLower.includes(k))) {
        traits.push(trait);
      }
    }

    // ========== VALUES EXTRACTION ==========
    const valueKeywords = {
      'family': ['family', 'kids', 'children', 'parent', 'siblings'],
      'career': ['career', 'ambitious', 'work', 'professional'],
      'health': ['fitness', 'healthy', 'wellness', 'gym'],
      'education': ['learning', 'educated', 'student', 'university'],
      'spirituality': ['spiritual', 'faith', 'god', 'meditation']
    };

    const values = [];
    for (const [value, keywords] of Object.entries(valueKeywords)) {
      if (keywords.some(k => bioLower.includes(k))) {
        values.push(value);
      }
    }

    return {
      intent,
      tone,
      interests: [...new Set(interests)], // Remove duplicates
      traits: [...new Set(traits)],
      values: [...new Set(values)],
      bioText,
      signalStrength: {
        intentConfidence: topMatch.count > 0 ? Math.min(topMatch.count / 3, 1) : 0.3,
        toneConfidence: Math.min((enthusiasticIndicators + formalIndicators + seriousIndicators) / 5, 1)
      }
    };
  }

  /**
   * Check if intents are compatible
   */
  areIntentsCompatible(intent1: string, intent2: string) {
    if (!intent1 || !intent2 || intent1 === 'undefined' || intent2 === 'undefined') {
      return true; // Assume compatible if unclear
    }
    return intent1 === intent2 || intent1 === 'undefined' || intent2 === 'undefined';
  }

  /**
   * Get similarity to previously liked profiles
   */
  getProfileSimilarity(profile: any, likedUserIds: any[], type?: string) {
    // Compare profile features to liked profiles
    // Returns similarity score (0-1)
    
    if (!likedUserIds || likedUserIds.length === 0) {
      return 0.5; // Default if no history
    }

    let totalSimilarity = 0;
    let comparisons = 0;

    // Compare each liked profile
    for (const likedId of likedUserIds.slice(0, 20)) {
      // Age similarity (prefer similar age)
      const candidateAge = profile.profile?.age || profile.age || 0;
      const likedAge = this.getAgeFromId(likedId);
      const ageDiff = Math.abs(candidateAge - likedAge);
      const ageSimilarity = Math.max(0, 1 - (ageDiff / 20)); // Decay with age difference

      // Interest overlap (how many interests match)
      const interestSimilarity = this.calculateInterestOverlap(
        profile.interests || [],
        this.getInterestsFromId(likedId) || []
      );

      // Education/job level similarity (basic)
      const statusSimilarity = this.getStatusSimilarity(profile, likedId);

      // Location similarity (prefer nearby)
      const locationScore = 0.8; // Assume user filtered by location

      // Weighted average
      const profileScore = 
        (ageSimilarity * 0.25) +
        (interestSimilarity * 0.40) +
        (statusSimilarity * 0.20) +
        (locationScore * 0.15);

      totalSimilarity += profileScore;
      comparisons++;
    }

    return comparisons > 0 ? totalSimilarity / comparisons : 0.5;
  }

  /**
   * Get age from user ID (mock implementation - replace with DB lookup)
   */
  getAgeFromId(userId: any): number {
    // This should be replaced with actual DB lookup
    return 28; // Default age
  }

  /**
   * Get interests from user ID (mock implementation - replace with DB lookup)
   */
  getInterestsFromId(userId: any): string[] {
    // This should be replaced with actual DB lookup
    return [];
  }

  /**
   * Get status similarity between profiles
   */
  getStatusSimilarity(profile: any, userId: any): number {
    // Compare job/status similarity
    return 0.6; // Default similarity
  }

  /**
   * Calculate interest overlap (Jaccard similarity)
   */
  calculateInterestOverlap(interests1: string[], interests2: string[]): number {
    if (!interests1?.length || !interests2?.length) {
      return 0;
    }
    const intersection = interests1.filter(i => interests2.includes(i)).length;
    const union = new Set([...interests1, ...interests2]).size;
    return union > 0 ? intersection / union : 0;
  }

  /**
   * Get profile completeness score
   */
  getProfileCompleteness(profile: any): number {
    let completeness = 0;
    const maxPoints = 10;

    if (profile.name) completeness += 1;
    if (profile.bio && profile.bio.length > 20) completeness += 2;
    if (profile.profilePictures && profile.profilePictures.length >= 3) completeness += 2;
    if (profile.interests && profile.interests.length >= 3) completeness += 2;
    if (profile.age) completeness += 1;
    if (profile.job) completeness += 1;
    if (profile.location) completeness += 1;

    return completeness / maxPoints;
  }

  calculateProfileCompleteness(profile: any): number {
    return this.getProfileCompleteness(profile);
  }

  /**
   * Calculate age from DOB
   */
  calculateAge(dateOfBirth: any): number | null {
    if (!dateOfBirth) return null;
    const today = new Date();
    let age = today.getFullYear() - dateOfBirth.getFullYear();
    const monthDiff = today.getMonth() - dateOfBirth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dateOfBirth.getDate())) {
      age--;
    }
    return age;
  }

  /**
   * Calculate distance between two locations (haversine formula)
   */
  calculateDistance(location1: any, location2: any) {
    if (!location1 || !location2 || !location1.coordinates || !location2.coordinates) {
      return 0;
    }

    const [lon1, lat1] = location1.coordinates;
    const [lon2, lat2] = location2.coordinates;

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
   * Get search gender (opposite of user's gender)
   */
  getSearchGender(userGender: string) {
    const genderMap: any = {
      'male': 'female',
      'female': 'male',
      'M': 'F',
      'F': 'M'
    };
    return genderMap[userGender] || ['male', 'female'];
  }

  /**
   * Get user profile
   */
  async getUserProfile(userId: string) {
    try {
      const User = require('../../../models/User').default;
      return await User.findById(userId);
    } catch (error) {
      logger.error('❌ Failed to get user profile', error);
      return null;
    }
  }

  /**
   * Get user filters
   */
  async getUserFilters(userId: string, mode: string) {
    try {
      const Filter = require('../../../models/Filter').default;
      return await Filter.findOne({ userId, mode });
    } catch (error) {
      logger.warn('⚠️  Could not retrieve user filters', error);
      return null;
    }
  }

  /**
   * Calculate average relevance score
   */
  calculateAverageScore(profiles: any[]) {
    if (profiles.length === 0) return 0;
    const sum = profiles.reduce((acc, p) => acc + (p.relevanceScore || 0), 0);
    return Math.round(sum / profiles.length);
  }

  /**
   * Fallback to default matching
   */
  async getDefaultMatches(userId: string, mode: string, page: number, limit: number) {
    try {
      const User = require('../../../models/User').default;
      const Match = require('../../../models/Match').default;

      const userProfile = await this.getUserProfile(userId);

      const alreadySwiped = await Match.find({
        userId,
        mode
      }).distinct('targetUserId');

      const candidates = await User.find({
        _id: {
          $nin: [...alreadySwiped, userId],
        },
        profileStatus: 'completed'
      })
        .limit((page) * limit)
        .skip((page - 1) * limit)
        .select('name age gender bio interests profilePictures');

      return {
        success: true,
        data: {
          profiles: candidates.map((p: any) => ({
            ...p.toObject(),
            relevanceScore: 50, // Default score
            scoreBreakdown: { default: 50 },
            matchingReasons: ['Potential match']
          })),
          recommendations: {
            matchAlgorithm: 'default',
            averageRelevanceScore: 50,
            dataPoints: {
              userHistoryConsidered: false,
              swipesAnalyzed: 0,
              filtersApplied: false
            }
          }
        },
        pagination: {
          page,
          limit,
          total: await User.countDocuments({ profileStatus: 'completed' }),
          hasMore: page * limit < await User.countDocuments({ profileStatus: 'completed' })
        }
      };
    } catch (error: any) {
      logger.error('❌ Default match fallback failed', error);
      return {
        success: false,
        message: 'Unable to generate match suggestions',
        error: error?.message || 'Unknown error'
      };
    }
  }
}

module.exports = { MatchSuggestionService };
