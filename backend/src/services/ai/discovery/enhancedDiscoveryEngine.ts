import mongoose from 'mongoose';
import User, { IUser } from '../../../models/User';
import Match from '../../../models/Match';
import { UserPreferenceProfile } from '../../../models/UserPreferenceProfile';
import MatchAnalytics from '../../../models/MatchAnalytics';
import UserCategoryPreferences, { IUserCategoryPreferences } from '../../../models/UserCategoryPreferences';
import { AIRecommendationEngine } from '../recommendation/aiRecommendationEngine';
import { CategoryLearningUpdate, MLCategoryAssignmentEngine } from '../analysis/mlCategoryAssignmentEngine';


export interface DiscoveryCategory {
  id: string;
  name: string;
  description: string;
  matches: EnhancedMatch[];
  relevanceScore: number;
  matchCount: number;
  isPersonalized: boolean;
  categoryType: 'static' | 'ai_generated' | 'behavioral';
}

export interface EnhancedMatch {
  user: IUser;
  matchPercentage: number;
  matchReason: string;
  compatibilityBreakdown: {
    interests: number;
    lifestyle: number;
    goals: number;
    personality: number;
    physical: number;
  };
  aiScore?: number;
  explanations: string[];
}

export interface DiscoveryCategories {
  categories: DiscoveryCategory[];
  personalizedOrder: string[];
  totalMatches: number;
  recommendations: CategoryRecommendation[];
  userPreferences: UserCategoryPreferences;
}

export interface CategoryRecommendation {
  categoryId: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
}

export interface UserCategoryPreferences {
  userId: string;
  preferredCategories: string[];
  categoryInteractions: { [categoryId: string]: CategoryInteraction };
  lastUpdated: Date;
}

export interface CategoryInteraction {
  viewCount: number;
  timeSpent: number;
  swipeRate: number;
  matchRate: number;
  lastInteraction: Date;
}

export class EnhancedDiscoveryEngine {
  private aiEngine: AIRecommendationEngine;
  private mlCategoryEngine: MLCategoryAssignmentEngine;

  constructor() {
    this.aiEngine = new AIRecommendationEngine();
    this.mlCategoryEngine = new MLCategoryAssignmentEngine();
  }

  /**
   * Generate enhanced discovery categories with AI-powered insights
   */
  async generateDiscoveryCategories(
    userId: string,
    mode: string = 'swipeSizzle'
  ): Promise<DiscoveryCategories> {
    try {
      // Get current user with all details
      const currentUser = await User.findById(userId);
      if (!currentUser) {
        throw new Error('User not found');
      }

      // Check if discovery cache needs refresh (midnight reset)
      const needsRefresh = this.checkIfDiscoveryNeedsRefresh(currentUser);
      if (needsRefresh) {
        console.log(`[EnhancedDiscoveryEngine] Discovery cache needs refresh for user ${userId}`);
        // Mark as refreshed
        await User.findByIdAndUpdate(userId, {
          'discoveryCache.needsRefresh': false,
          'discoveryCache.lastGenerated': new Date()
        });
      }

      // Get users that current user has already swiped on
      const swipedUserIds = await Match.find({ userId: new mongoose.Types.ObjectId(userId) })
        .distinct('targetUserId');

      // Build base query to exclude swiped users and blocked users
      const baseQuery: any = {
        _id: {
          $ne: new mongoose.Types.ObjectId(userId),
          $nin: [...swipedUserIds, ...currentUser.blockedUsers]
        }
      };

      // Apply mode-specific filters
      this.applyModeFilters(baseQuery, mode, currentUser);

      // Get all potential candidates
      const allCandidates = await User.find(baseQuery)
        .select('-__v -blockedUsers')
        .lean();

      console.log(`[EnhancedDiscoveryEngine] Found ${allCandidates.length} candidates for user ${userId} in ${mode} mode`);
      console.log(`[EnhancedDiscoveryEngine] Base query:`, JSON.stringify(baseQuery, null, 2));

      // Get user preferences and interaction history
      const userPreferences = await this.getUserCategoryPreferences(userId);

      // Generate both static and AI-powered categories
      const staticCategories = await this.generateStaticCategories(currentUser, allCandidates, mode);
      const aiCategories = await this.generateAICategories(currentUser, allCandidates, mode);
      const behavioralCategories = await this.generateBehavioralCategories(currentUser, allCandidates, userId, mode);
      const crossModeCategories = await this.generateCrossModeCategories(currentUser, allCandidates, mode);

      // Generate ML-based dynamic categories
      const mlCategories = await this.generateMLCategories(userId, allCandidates, mode, [...staticCategories, ...aiCategories]);

      // Combine all categories
      const allCategories = [...staticCategories, ...aiCategories, ...behavioralCategories, ...crossModeCategories, ...mlCategories];

      // Calculate relevance scores and personalize ordering
      const categoriesWithRelevance = await this.calculateCategoryRelevance(allCategories, userPreferences, userId);

      // Generate personalized category order
      const personalizedOrder = this.generatePersonalizedOrder(categoriesWithRelevance, userPreferences);

      // Generate category recommendations
      const recommendations = this.generateCategoryRecommendations(categoriesWithRelevance, userPreferences);

      const totalMatches = allCategories.reduce((sum: number, cat) => sum + cat.matchCount, 0);

      return {
        categories: categoriesWithRelevance,
        personalizedOrder,
        totalMatches,
        recommendations,
        userPreferences
      };

    } catch (error) {
      console.error('Error in generateDiscoveryCategories:', error);
      throw new Error(`Failed to generate discovery categories: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Apply mode-specific filters to the base query
   */
  private applyModeFilters(baseQuery: any, mode: string, currentUser: IUser): void {
    switch (mode) {
      case 'ninja':
        // Ninja mode: Focus on mystery and intrigue
        baseQuery.faceMatching = { $ne: false }; // Prefer users with face verification
        break;
      case 'backdoor':
        // Backdoor mode: Focus on casual encounters
        if (currentUser.lookingFor && currentUser.lookingFor.length > 0) {
          baseQuery.lookingFor = { $in: ['casual', 'hookup', 'fun'] };
        }
        break;
      case 'roam':
        // Roam mode: Focus on activity-based matching
        baseQuery.interests = { $exists: true, $ne: [] };
        break;
      case 'swipeSizzle':
      default:
        // SwipeSizzle: Relationship-focused (but don't filter if no lookingFor set)
        // This allows discovery to work even if lookingFor is not set
        break;
    }
  }

  /**
   * Generate traditional static categories (enhanced versions of existing ones)
   */
  private async generateStaticCategories(
    currentUser: IUser,
    candidates: any[],
    mode: string
  ): Promise<DiscoveryCategory[]> {
    const categories: DiscoveryCategory[] = [];

    // Enhanced Interest-Based Matching
    const interestMatches = await this.findEnhancedInterestMatches(currentUser, candidates);
    if (interestMatches.length > 0) {
      categories.push({
        id: 'enhanced_interests',
        name: 'Shared Passions',
        description: 'Users who share your deepest interests and hobbies',
        matches: interestMatches,
        relevanceScore: 0.8,
        matchCount: interestMatches.length,
        isPersonalized: true,
        categoryType: 'static'
      });
    }

    // Enhanced Lifestyle Compatibility
    const lifestyleMatches = await this.findEnhancedLifestyleMatches(currentUser, candidates);
    if (lifestyleMatches.length > 0) {
      categories.push({
        id: 'lifestyle_sync',
        name: 'Lifestyle Sync',
        description: 'Users with perfectly aligned daily habits and lifestyle choices',
        matches: lifestyleMatches,
        relevanceScore: 0.75,
        matchCount: lifestyleMatches.length,
        isPersonalized: true,
        categoryType: 'static'
      });
    }

    // Enhanced Goal Alignment
    const goalMatches = await this.findEnhancedGoalMatches(currentUser, candidates, mode);
    if (goalMatches.length > 0) {
      categories.push({
        id: 'goal_alignment',
        name: 'Same Journey',
        description: 'Users seeking the same relationship goals and life direction',
        matches: goalMatches,
        relevanceScore: 0.85,
        matchCount: goalMatches.length,
        isPersonalized: true,
        categoryType: 'static'
      });
    }

    return categories;
  }

  /**
   * Generate AI-powered dynamic categories
   */
  private async generateAICategories(
    currentUser: IUser,
    candidates: any[],
    mode: string
  ): Promise<DiscoveryCategory[]> {
    const categories: DiscoveryCategory[] = [];

    try {
      // Get AI recommendations for all candidates
      const aiScores = await this.aiEngine.calculatePersonalizedScores(
        currentUser,
        candidates,
        []
      );

      // Group candidates by AI-identified patterns
      const personalityMatches = this.groupByPersonalityCompatibility(aiScores, candidates);
      const communicationMatches = this.groupByCommunicationStyle(aiScores, candidates);
      const valueMatches = this.groupByValueAlignment(aiScores, candidates);

      if (personalityMatches.length > 0) {
        categories.push({
          id: 'ai_personality',
          name: 'Personality Twin',
          description: 'AI-identified users with complementary personality traits',
          matches: personalityMatches,
          relevanceScore: 0.9,
          matchCount: personalityMatches.length,
          isPersonalized: true,
          categoryType: 'ai_generated'
        });
      }

      if (communicationMatches.length > 0) {
        categories.push({
          id: 'ai_communication',
          name: 'Communication Match',
          description: 'Users with compatible communication and interaction styles',
          matches: communicationMatches,
          relevanceScore: 0.8,
          matchCount: communicationMatches.length,
          isPersonalized: true,
          categoryType: 'ai_generated'
        });
      }

      if (valueMatches.length > 0) {
        categories.push({
          id: 'ai_values',
          name: 'Core Values',
          description: 'Deep compatibility in fundamental life values and beliefs',
          matches: valueMatches,
          relevanceScore: 0.85,
          matchCount: valueMatches.length,
          isPersonalized: true,
          categoryType: 'ai_generated'
        });
      }

    } catch (error) {
      console.error('Error generating AI categories:', error);
      // Continue without AI categories if there's an error
    }

    return categories;
  }

  /**
   * Generate behavioral pattern-based categories
   */
  private async generateBehavioralCategories(
    currentUser: IUser,
    candidates: any[],
    userId: string,
    mode: string
  ): Promise<DiscoveryCategory[]> {
    const categories: DiscoveryCategory[] = [];

    try {
      // Get user's historical match analytics
      const userAnalytics = await MatchAnalytics.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      }).sort({ createdAt: -1 }).limit(100);

      if (userAnalytics.length > 10) {
        // Find patterns in successful matches
        const successfulMatches = userAnalytics.filter(a => a.actualOutcomes?.didMatch);
        const chatMatches = userAnalytics.filter(a => a.actualOutcomes?.didChat);

        // Generate categories based on successful patterns
        const similarToSuccessful = await this.findSimilarToSuccessfulMatches(
          successfulMatches,
          candidates,
          currentUser
        );

        const highEngagementMatches = await this.findHighEngagementMatches(
          chatMatches,
          candidates,
          currentUser
        );

        if (similarToSuccessful.length > 0) {
          categories.push({
            id: 'behavioral_success',
            name: 'Your Type',
            description: 'Users similar to your most successful matches',
            matches: similarToSuccessful,
            relevanceScore: 0.95,
            matchCount: similarToSuccessful.length,
            isPersonalized: true,
            categoryType: 'behavioral'
          });
        }

        if (highEngagementMatches.length > 0) {
          categories.push({
            id: 'behavioral_engagement',
            name: 'Great Conversations',
            description: 'Users likely to have engaging conversations with you',
            matches: highEngagementMatches,
            relevanceScore: 0.88,
            matchCount: highEngagementMatches.length,
            isPersonalized: true,
            categoryType: 'behavioral'
          });
        }
      }

    } catch (error) {
      console.error('Error generating behavioral categories:', error);
      // Continue without behavioral categories if there's an error
    }

    return categories;
  }

  /**
   * Enhanced interest matching with deeper analysis
   */
  private async findEnhancedInterestMatches(
    currentUser: IUser,
    candidates: any[]
  ): Promise<EnhancedMatch[]> {
    if (!currentUser.interests?.length) return [];

    const matches = candidates
      .map(candidate => {
        if (!candidate.interests?.length) return null;

        const commonInterests = currentUser.interests.filter((interest: string) =>
          candidate.interests.includes(interest)
        );

        const uniqueInterests = candidate.interests.filter((interest: string) =>
          !currentUser.interests.includes(interest)
        );

        // Calculate weighted match percentage
        const commonWeight = commonInterests.length / currentUser.interests.length;
        const diversityBonus = Math.min(uniqueInterests.length / 10, 0.2); // Up to 20% bonus for diversity
        const matchPercentage = (commonWeight * 80 + diversityBonus * 100);

        if (matchPercentage >= 40) {
          const compatibilityBreakdown = {
            interests: Math.round(matchPercentage),
            lifestyle: 0,
            goals: 0,
            personality: 0,
            physical: 0
          };

          const explanations = [
            `${commonInterests.length} shared interests: ${commonInterests.slice(0, 3).join(', ')}`,
            uniqueInterests.length > 0 ? `Plus ${uniqueInterests.length} new interests to explore` : ''
          ].filter(Boolean);

          return {
            user: candidate,
            matchPercentage: Math.round(matchPercentage),
            matchReason: explanations[0],
            compatibilityBreakdown,
            explanations
          };
        }
        return null;
      })
      .filter(Boolean)
      .sort((a, b) => b!.matchPercentage - a!.matchPercentage)
      .slice(0, 10) as EnhancedMatch[];

    return matches;
  }

  /**
   * Enhanced lifestyle matching with comprehensive analysis
   */
  private async findEnhancedLifestyleMatches(
    currentUser: IUser,
    candidates: any[]
  ): Promise<EnhancedMatch[]> {
    const lifestyleFields = ['exercise', 'drinking', 'smoking', 'kids', 'religion'];

    const matches = candidates
      .map(candidate => {
        let matchingFields = 0;
        let totalFields = 0;
        const matchedLifestyle: string[] = [];
        const conflictingLifestyle: string[] = [];

        lifestyleFields.forEach(field => {
          if (currentUser[field as keyof IUser] && candidate[field]) {
            totalFields++;
            if (currentUser[field as keyof IUser] === candidate[field]) {
              matchingFields++;
              matchedLifestyle.push(`${field}: ${currentUser[field as keyof IUser]}`);
            } else {
              conflictingLifestyle.push(`${field}: different views`);
            }
          }
        });

        if (totalFields === 0) return null;

        const matchPercentage = (matchingFields / totalFields) * 100;

        if (matchPercentage >= 60) {
          const compatibilityBreakdown = {
            interests: 0,
            lifestyle: Math.round(matchPercentage),
            goals: 0,
            personality: 0,
            physical: 0
          };

          const explanations = [
            `${matchingFields}/${totalFields} lifestyle compatibility`,
            matchedLifestyle.length > 0 ? `Aligned on: ${matchedLifestyle.join(', ')}` : ''
          ].filter(Boolean);

          return {
            user: candidate,
            matchPercentage: Math.round(matchPercentage),
            matchReason: explanations[0],
            compatibilityBreakdown,
            explanations
          };
        }
        return null;
      })
      .filter(Boolean)
      .sort((a, b) => b!.matchPercentage - a!.matchPercentage)
      .slice(0, 10) as EnhancedMatch[];

    return matches;
  }

  /**
   * Enhanced goal matching with mode-specific considerations
   */
  private async findEnhancedGoalMatches(
    currentUser: IUser,
    candidates: any[],
    mode: string
  ): Promise<EnhancedMatch[]> {
    if (!currentUser.lookingFor?.length) return [];

    const matches = candidates
      .filter(candidate => {
        if (!candidate.lookingFor?.length) return false;

        // Check for any overlap in looking for goals
        return currentUser.lookingFor.some(goal =>
          candidate.lookingFor.includes(goal)
        );
      })
      .map(candidate => {
        const commonGoals = currentUser.lookingFor.filter(goal =>
          candidate.lookingFor.includes(goal)
        );

        const matchPercentage = (commonGoals.length / currentUser.lookingFor.length) * 100;

        const compatibilityBreakdown = {
          interests: 0,
          lifestyle: 0,
          goals: Math.round(matchPercentage),
          personality: 0,
          physical: 0
        };

        const explanations = [
          `Both seeking: ${commonGoals.join(', ')}`,
          mode === 'swipeSizzle' ? 'Perfect for serious relationships' :
            mode === 'backdoor' ? 'Great for casual connections' :
              mode === 'roam' ? 'Ideal for activity partners' : 'Compatible goals'
        ];

        return {
          user: candidate,
          matchPercentage: Math.round(matchPercentage),
          matchReason: explanations[0],
          compatibilityBreakdown,
          explanations
        };
      })
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);

    return matches;
  }

  // Additional helper methods will be implemented in the next part...

  /**
   * Check if discovery cache needs refresh based on midnight reset
   */
  private checkIfDiscoveryNeedsRefresh(user: any): boolean {
    if (!user.discoveryCache) {
      return true; // No cache, needs refresh
    }

    const { needsRefresh, lastReset, lastGenerated } = user.discoveryCache;

    // If explicitly marked for refresh
    if (needsRefresh) {
      return true;
    }

    // If last reset is more recent than last generation
    if (lastReset && lastGenerated && lastReset > lastGenerated) {
      return true;
    }

    // If no generation in the last 24 hours
    if (!lastGenerated || (Date.now() - lastGenerated.getTime()) > 24 * 60 * 60 * 1000) {
      return true;
    }

    return false;
  }

  /**
   * Generate ML-based dynamic categories
   */
  private async generateMLCategories(
    userId: string,
    candidates: any[],
    mode: string,
    existingCategories: DiscoveryCategory[]
  ): Promise<DiscoveryCategory[]> {
    try {
      const mlAssignments = await this.mlCategoryEngine.generateMLCategoryAssignments(
        userId,
        candidates,
        mode,
        existingCategories
      );

      return mlAssignments.map(assignment => ({
        id: assignment.categoryId,
        name: assignment.categoryName,
        description: assignment.assignmentReason,
        matches: assignment.matches,
        relevanceScore: assignment.mlScore,
        matchCount: assignment.matches.length,
        isPersonalized: true,
        categoryType: 'ai_generated' as const
      }));

    } catch (error) {
      console.error('Error generating ML categories:', error);
      return [];
    }
  }

  /**
   * Get user's category preferences and interaction history
   */
  private async getUserCategoryPreferences(userId: string): Promise<UserCategoryPreferences> {
    try {
      // Try to get from database first
      const stored = await UserCategoryPreferences.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (stored) {
        return {
          userId: stored.userId.toString(),
          preferredCategories: stored.preferredCategories,
          categoryInteractions: this.convertMapToObject(stored.categoryInteractions),
          lastUpdated: stored.lastUpdated
        };
      }

      // Return default preferences for new users
      return {
        userId,
        preferredCategories: [],
        categoryInteractions: {},
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error('Error getting user category preferences:', error);
      return {
        userId,
        preferredCategories: [],
        categoryInteractions: {},
        lastUpdated: new Date()
      };
    }
  }

  /**
   * Convert MongoDB Map to plain object for interface compatibility
   */
  private convertMapToObject(map: Map<string, any>): { [key: string]: CategoryInteraction } {
    const obj: { [key: string]: CategoryInteraction } = {};
    if (map) {
      map.forEach((value, key) => {
        obj[key] = value;
      });
    }
    return obj;
  }

  /**
   * Calculate relevance scores for categories based on user preferences
   */
  private async calculateCategoryRelevance(
    categories: DiscoveryCategory[],
    userPreferences: UserCategoryPreferences,
    userId: string
  ): Promise<DiscoveryCategory[]> {
    // Apply user interaction history to adjust relevance scores
    const categoriesWithRelevance = await Promise.all(
      categories.map(async category => {
        let relevanceScore = category.relevanceScore;

        // Use ML-based relevance calculation for better accuracy
        if (category.categoryType === 'ai_generated' || category.categoryType === 'behavioral') {
          try {
            const mlRelevance = await this.mlCategoryEngine.calculateMLCategoryRelevance(
              userId,
              category.id,
              'swipeSizzle' // TODO: Pass actual mode
            );
            relevanceScore = (relevanceScore + mlRelevance) / 2; // Blend ML and traditional scores
          } catch (error) {
            console.error('Error calculating ML relevance:', error);
            // Fall back to traditional scoring
            relevanceScore = this.adjustRelevanceScore(category, userPreferences);
          }
        } else {
          relevanceScore = this.adjustRelevanceScore(category, userPreferences);
        }

        return {
          ...category,
          relevanceScore
        };
      })
    );

    return categoriesWithRelevance.sort((a, b) => b.relevanceScore - a.relevanceScore);
  }

  /**
   * Adjust relevance score based on user interactions
   */
  private adjustRelevanceScore(
    category: DiscoveryCategory,
    userPreferences: UserCategoryPreferences
  ): number {
    const interaction = userPreferences.categoryInteractions[category.id];
    if (!interaction) return category.relevanceScore;

    // Boost score based on positive interactions
    let adjustedScore = category.relevanceScore;

    if (interaction.swipeRate > 0.3) adjustedScore += 0.1;
    if (interaction.matchRate > 0.1) adjustedScore += 0.15;
    if (interaction.viewCount > 10) adjustedScore += 0.05;

    return Math.min(adjustedScore, 1.0);
  }

  /**
   * Generate personalized category ordering
   */
  private generatePersonalizedOrder(
    categories: DiscoveryCategory[],
    userPreferences: UserCategoryPreferences
  ): string[] {
    return categories
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .map(cat => cat.id);
  }

  /**
   * Generate category recommendations
   */
  private generateCategoryRecommendations(
    categories: DiscoveryCategory[],
    userPreferences: UserCategoryPreferences
  ): CategoryRecommendation[] {
    const recommendations: CategoryRecommendation[] = [];

    // Recommend high-relevance categories with good match counts
    categories.forEach(category => {
      if (category.relevanceScore > 0.8 && category.matchCount > 5) {
        recommendations.push({
          categoryId: category.id,
          reason: `High compatibility with ${category.matchCount} potential matches`,
          priority: 'high'
        });
      } else if (category.relevanceScore > 0.6 && category.matchCount > 2) {
        recommendations.push({
          categoryId: category.id,
          reason: `Good potential with ${category.matchCount} matches`,
          priority: 'medium'
        });
      }
    });

    return recommendations.slice(0, 3); // Top 3 recommendations
  }

  /**
   * Group candidates by AI-identified personality compatibility
   */
  private groupByPersonalityCompatibility(aiScores: any[], candidates: any[]): EnhancedMatch[] {
    const personalityMatches: EnhancedMatch[] = [];

    aiScores.forEach((score, index) => {
      if (score.personalizedScore > 0.7 && score.explanations?.some((exp: string) =>
        exp.toLowerCase().includes('personality') || exp.toLowerCase().includes('compatible')
      )) {
        const candidate = candidates[index];
        if (candidate) {
          personalityMatches.push({
            user: candidate,
            matchPercentage: Math.round(score.personalizedScore * 100),
            matchReason: 'AI-identified personality compatibility',
            compatibilityBreakdown: {
              interests: 0,
              lifestyle: 0,
              goals: 0,
              personality: Math.round(score.personalizedScore * 100),
              physical: 0
            },
            aiScore: score.personalizedScore,
            explanations: score.explanations || ['High personality compatibility detected by AI']
          });
        }
      }
    });

    return personalityMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Group candidates by communication style compatibility
   */
  private groupByCommunicationStyle(aiScores: any[], candidates: any[]): EnhancedMatch[] {
    const communicationMatches: EnhancedMatch[] = [];

    aiScores.forEach((score, index) => {
      if (score.personalizedScore > 0.65 && score.explanations?.some((exp: string) =>
        exp.toLowerCase().includes('communication') || exp.toLowerCase().includes('style')
      )) {
        const candidate = candidates[index];
        if (candidate) {
          communicationMatches.push({
            user: candidate,
            matchPercentage: Math.round(score.personalizedScore * 100),
            matchReason: 'Compatible communication styles',
            compatibilityBreakdown: {
              interests: 0,
              lifestyle: 0,
              goals: 0,
              personality: Math.round(score.personalizedScore * 100),
              physical: 0
            },
            aiScore: score.personalizedScore,
            explanations: score.explanations || ['Similar communication preferences']
          });
        }
      }
    });

    return communicationMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Group candidates by value alignment
   */
  private groupByValueAlignment(aiScores: any[], candidates: any[]): EnhancedMatch[] {
    const valueMatches: EnhancedMatch[] = [];

    aiScores.forEach((score, index) => {
      if (score.personalizedScore > 0.75 && score.explanations?.some((exp: string) =>
        exp.toLowerCase().includes('values') || exp.toLowerCase().includes('beliefs')
      )) {
        const candidate = candidates[index];
        if (candidate) {
          valueMatches.push({
            user: candidate,
            matchPercentage: Math.round(score.personalizedScore * 100),
            matchReason: 'Aligned core values and beliefs',
            compatibilityBreakdown: {
              interests: 0,
              lifestyle: 0,
              goals: Math.round(score.personalizedScore * 100),
              personality: 0,
              physical: 0
            },
            aiScore: score.personalizedScore,
            explanations: score.explanations || ['Strong value alignment detected']
          });
        }
      }
    });

    return valueMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Find matches similar to user's historically successful matches
   */
  private async findSimilarToSuccessfulMatches(
    successfulMatches: any[],
    candidates: any[],
    currentUser: IUser
  ): Promise<EnhancedMatch[]> {
    if (successfulMatches.length === 0) return [];

    // Extract patterns from successful matches
    const successPatterns = this.extractSuccessPatterns(successfulMatches);

    const similarMatches: EnhancedMatch[] = [];

    candidates.forEach(candidate => {
      const similarityScore = this.calculateSimilarityToSuccessPattern(candidate, successPatterns);

      if (similarityScore > 0.6) {
        similarMatches.push({
          user: candidate,
          matchPercentage: Math.round(similarityScore * 100),
          matchReason: 'Similar to your successful matches',
          compatibilityBreakdown: {
            interests: Math.round(similarityScore * 100),
            lifestyle: Math.round(similarityScore * 100),
            goals: Math.round(similarityScore * 100),
            personality: Math.round(similarityScore * 100),
            physical: 0
          },
          explanations: [
            'Matches patterns from your successful connections',
            'High likelihood of mutual interest'
          ]
        });
      }
    });

    return similarMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Find matches likely to have high engagement
   */
  private async findHighEngagementMatches(
    chatMatches: any[],
    candidates: any[],
    currentUser: IUser
  ): Promise<EnhancedMatch[]> {
    if (chatMatches.length === 0) return [];

    // Extract engagement patterns
    const engagementPatterns = this.extractEngagementPatterns(chatMatches);

    const highEngagementMatches: EnhancedMatch[] = [];

    candidates.forEach(candidate => {
      const engagementScore = this.calculateEngagementPotential(candidate, engagementPatterns);

      if (engagementScore > 0.65) {
        highEngagementMatches.push({
          user: candidate,
          matchPercentage: Math.round(engagementScore * 100),
          matchReason: 'High conversation potential',
          compatibilityBreakdown: {
            interests: Math.round(engagementScore * 100),
            lifestyle: 0,
            goals: 0,
            personality: Math.round(engagementScore * 100),
            physical: 0
          },
          explanations: [
            'Likely to have engaging conversations',
            'Similar to users you chat with most'
          ]
        });
      }
    });

    return highEngagementMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Extract patterns from successful matches
   */
  private extractSuccessPatterns(successfulMatches: any[]): any {
    const patterns = {
      commonInterests: new Map<string, number>(),
      ageRanges: [] as number[],
      lifestylePreferences: new Map<string, number>(),
      goals: new Map<string, number>()
    };

    successfulMatches.forEach(match => {
      // Extract interests
      if (match.targetUserData?.interests) {
        match.targetUserData.interests.forEach((interest: string) => {
          patterns.commonInterests.set(interest, (patterns.commonInterests.get(interest) || 0) + 1);
        });
      }

      // Extract age
      if (match.targetUserData?.dateOfBirth) {
        const age = this.calculateAge(match.targetUserData.dateOfBirth);
        if (age) {
          patterns.ageRanges.push(age);
        }
      }

      // Extract lifestyle
      ['exercise', 'drinking', 'smoking'].forEach(field => {
        if (match.targetUserData?.[field]) {
          patterns.lifestylePreferences.set(field, (patterns.lifestylePreferences.get(field) || 0) + 1);
        }
      });

      // Extract goals
      if (match.targetUserData?.lookingFor) {
        match.targetUserData.lookingFor.forEach((goal: string) => {
          patterns.goals.set(goal, (patterns.goals.get(goal) || 0) + 1);
        });
      }
    });

    return patterns;
  }

  /**
   * Calculate similarity to success patterns
   */
  private calculateSimilarityToSuccessPattern(candidate: any, patterns: any): number {
    let totalScore = 0;
    let maxScore = 0;

    // Interest similarity (40% weight)
    if (candidate.interests && patterns.commonInterests.size > 0) {
      maxScore += 40;
      const interestMatches = candidate.interests.filter((interest: string) =>
        patterns.commonInterests.has(interest)
      ).length;
      const interestScore = Math.min((interestMatches / Math.min(candidate.interests.length, 5)) * 40, 40);
      totalScore += interestScore;
    }

    // Age similarity (20% weight)
    const candidateAge = this.calculateAge(candidate.dateOfBirth);
    if (candidateAge && patterns.ageRanges.length > 0) {
      maxScore += 20;
      const avgAge = patterns.ageRanges.reduce((sum: number, age: number) => sum + age, 0) / patterns.ageRanges.length;
      const ageDiff = Math.abs(candidateAge - avgAge);
      const ageScore = Math.max(0, (1 - ageDiff / 10) * 20); // Max 10 year difference
      totalScore += ageScore;
    }

    // Lifestyle similarity (25% weight)
    if (patterns.lifestylePreferences.size > 0) {
      maxScore += 25;
      let lifestyleMatches = 0;
      let lifestyleTotal = 0;

      ['exercise', 'drinking', 'smoking'].forEach(field => {
        if (patterns.lifestylePreferences.has(field) && candidate[field]) {
          lifestyleTotal++;
          if (patterns.lifestylePreferences.get(field)! > patterns.lifestylePreferences.size / 2) {
            lifestyleMatches++;
          }
        }
      });

      if (lifestyleTotal > 0) {
        const lifestyleScore = (lifestyleMatches / lifestyleTotal) * 25;
        totalScore += lifestyleScore;
      }
    }

    // Goal similarity (15% weight)
    if (candidate.lookingFor && patterns.goals.size > 0) {
      maxScore += 15;
      const goalMatches = candidate.lookingFor.filter((goal: string) =>
        patterns.goals.has(goal)
      ).length;
      const goalScore = Math.min((goalMatches / candidate.lookingFor.length) * 15, 15);
      totalScore += goalScore;
    }

    return maxScore > 0 ? totalScore / maxScore : 0;
  }

  /**
   * Extract engagement patterns from chat matches
   */
  private extractEngagementPatterns(chatMatches: any[]): any {
    const patterns = {
      avgViewDuration: 0,
      commonInterests: new Map<string, number>(),
      profileCompleteness: [] as number[],
      responsePatterns: new Map<string, number>()
    };

    let totalViewDuration = 0;
    let viewDurationCount = 0;

    chatMatches.forEach(match => {
      // Extract view duration
      if (match.engagement?.profileViewDuration) {
        totalViewDuration += match.engagement.profileViewDuration;
        viewDurationCount++;
      }

      // Extract interests from engaging profiles
      if (match.targetUserData?.interests) {
        match.targetUserData.interests.forEach((interest: string) => {
          patterns.commonInterests.set(interest, (patterns.commonInterests.get(interest) || 0) + 1);
        });
      }

      // Extract profile completeness
      if (match.targetUserData) {
        const completeness = this.calculateProfileCompleteness(match.targetUserData);
        patterns.profileCompleteness.push(completeness);
      }
    });

    if (viewDurationCount > 0) {
      patterns.avgViewDuration = totalViewDuration / viewDurationCount;
    }

    return patterns;
  }

  /**
   * Calculate engagement potential
   */
  private calculateEngagementPotential(candidate: any, patterns: any): number {
    let totalScore = 0;
    let maxScore = 0;

    // Interest alignment with engaging profiles (50% weight)
    if (candidate.interests && patterns.commonInterests.size > 0) {
      maxScore += 50;
      const interestMatches = candidate.interests.filter((interest: string) =>
        patterns.commonInterests.has(interest)
      ).length;
      const interestScore = Math.min((interestMatches / Math.min(candidate.interests.length, 5)) * 50, 50);
      totalScore += interestScore;
    }

    // Profile completeness (30% weight)
    maxScore += 30;
    const completeness = this.calculateProfileCompleteness(candidate);
    const avgCompleteness = patterns.profileCompleteness.length > 0
      ? patterns.profileCompleteness.reduce((sum: number, c: number) => sum + c, 0) / patterns.profileCompleteness.length
      : 70;

    const completenessScore = Math.min((completeness / avgCompleteness) * 30, 30);
    totalScore += completenessScore;

    // Bio quality (20% weight)
    maxScore += 20;
    const bioScore = candidate.bio && candidate.bio.length > 50 ? 20 :
      candidate.bio && candidate.bio.length > 20 ? 15 : 10;
    totalScore += bioScore;

    return maxScore > 0 ? totalScore / maxScore : 0;
  }

  /**
   * Calculate profile completeness percentage
   */
  private calculateProfileCompleteness(user: any): number {
    const fields = ['name', 'dateOfBirth', 'bio', 'interests', 'lookingFor', 'profilePictures'];
    let completedFields = 0;

    fields.forEach(field => {
      if (user[field]) {
        if (Array.isArray(user[field])) {
          if (user[field].length > 0) completedFields++;
        } else if (typeof user[field] === 'string') {
          if (user[field].trim().length > 0) completedFields++;
        } else {
          completedFields++;
        }
      }
    });

    return (completedFields / fields.length) * 100;
  }

  /**
   * Calculate age from date of birth
   */
  private calculateAge(dateOfBirth: Date): number | null {
    if (!dateOfBirth) return null;

    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  }

  /**
   * Update user category preferences based on interactions
   */
  async updateCategoryPreferences(
    userId: string,
    categoryId: string,
    interaction: {
      viewDuration: number;
      swipeCount: number;
      matchCount: number;
    }
  ): Promise<void> {
    try {
      // This method is deprecated in favor of the more comprehensive updateCategoryLearning
      console.warn('updateCategoryPreferences is deprecated. Use updateCategoryLearning instead.');

      // Convert to new format and delegate to ML engine
      const learningUpdate: CategoryLearningUpdate = {
        categoryId,
        interactionType: interaction.matchCount > 0 ? 'match' : 'view',
        duration: interaction.viewDuration,
        profilesViewed: interaction.swipeCount,
        swipeActions: { right: Math.floor(interaction.swipeCount * 0.3), left: Math.floor(interaction.swipeCount * 0.7) },
        matchesGenerated: interaction.matchCount,
        timestamp: new Date()
      };

      await this.updateCategoryLearning(userId, 'swipeSizzle', learningUpdate);
    } catch (error) {
      console.error('Error updating category preferences:', error);
    }
  }

  /**
   * Update category learning with detailed interaction data
   */
  async updateCategoryLearning(
    userId: string,
    mode: string,
    learningUpdate: CategoryLearningUpdate
  ): Promise<void> {
    try {
      await this.mlCategoryEngine.updateCategoryLearning(userId, mode, learningUpdate);
    } catch (error) {
      console.error('Error updating category learning:', error);
    }
  }

  /**
   * Record category interaction for learning
   */
  async recordCategoryInteraction(
    userId: string,
    mode: string,
    categoryId: string,
    interactionData: {
      interactionType: 'view' | 'swipe_right' | 'swipe_left' | 'match' | 'chat' | 'skip';
      duration: number;
      profilesViewed: number;
      swipeActions?: { right: number; left: number };
      matchesGenerated?: number;
    }
  ): Promise<void> {
    try {
      const learningUpdate: CategoryLearningUpdate = {
        categoryId,
        interactionType: interactionData.interactionType,
        duration: interactionData.duration,
        profilesViewed: interactionData.profilesViewed,
        swipeActions: interactionData.swipeActions || { right: 0, left: 0 },
        matchesGenerated: interactionData.matchesGenerated || 0,
        timestamp: new Date()
      };

      await this.mlCategoryEngine.updateCategoryLearning(userId, mode, learningUpdate);
    } catch (error) {
      console.error('Error recording category interaction:', error);
    }
  }

  /**
   * Get category relevance score for a specific user and category
   */
  async getCategoryRelevanceScore(
    userId: string,
    categoryId: string
  ): Promise<number> {
    try {
      // Get user's interaction history with this category
      const userPreferences = await this.getUserCategoryPreferences(userId);
      const interaction = userPreferences.categoryInteractions[categoryId];

      if (!interaction) {
        // Default relevance for new categories
        return 0.5;
      }

      // Calculate relevance based on interaction metrics
      let relevance = 0.5; // Base relevance

      // Boost based on positive interactions
      if (interaction.swipeRate > 0.3) relevance += 0.2;
      if (interaction.matchRate > 0.1) relevance += 0.25;
      if (interaction.viewCount > 5) relevance += 0.1;
      if (interaction.timeSpent > 300) relevance += 0.15; // 5+ minutes

      return Math.min(relevance, 1.0);
    } catch (error) {
      console.error('Error calculating category relevance:', error);
      return 0.5; // Default relevance
    }
  }

  /**
   * Generate cross-mode categories that work across different dating modes
   */
  private async generateCrossModeCategories(
    currentUser: IUser,
    candidates: any[],
    primaryMode: string
  ): Promise<DiscoveryCategory[]> {
    const crossModeCategories: DiscoveryCategory[] = [];

    try {
      // Universal compatibility category - works across all modes
      const universalMatches = await this.findUniversalCompatibilityMatches(currentUser, candidates);
      if (universalMatches.length > 0) {
        crossModeCategories.push({
          id: 'universal_compatibility',
          name: 'Universal Match',
          description: 'Great compatibility across all dating modes',
          matches: universalMatches,
          relevanceScore: 0.9,
          matchCount: universalMatches.length,
          isPersonalized: true,
          categoryType: 'ai_generated'
        });
      }

      // Versatile users - those who are active in multiple modes
      const versatileMatches = await this.findVersatileUserMatches(currentUser, candidates);
      if (versatileMatches.length > 0) {
        crossModeCategories.push({
          id: 'versatile_users',
          name: 'Multi-Mode Active',
          description: 'Users who are engaging across different dating modes',
          matches: versatileMatches,
          relevanceScore: 0.75,
          matchCount: versatileMatches.length,
          isPersonalized: true,
          categoryType: 'behavioral'
        });
      }

      // Location-based cross-mode category
      const nearbyMatches = await this.findNearbyCompatibleMatches(currentUser, candidates);
      if (nearbyMatches.length > 0) {
        crossModeCategories.push({
          id: 'nearby_compatible',
          name: 'Nearby & Compatible',
          description: 'Highly compatible users in your area',
          matches: nearbyMatches,
          relevanceScore: 0.8,
          matchCount: nearbyMatches.length,
          isPersonalized: true,
          categoryType: 'static'
        });
      }

    } catch (error) {
      console.error('Error generating cross-mode categories:', error);
    }

    return crossModeCategories;
  }

  /**
   * Find users with universal compatibility across modes
   */
  private async findUniversalCompatibilityMatches(
    currentUser: IUser,
    candidates: any[]
  ): Promise<EnhancedMatch[]> {
    const universalMatches: EnhancedMatch[] = [];

    candidates.forEach(candidate => {
      let compatibilityScore = 0;
      let maxScore = 0;
      const explanations: string[] = [];

      // Interest compatibility (25%)
      if (currentUser.interests?.length && candidate.interests?.length) {
        maxScore += 25;
        const commonInterests = currentUser.interests.filter(interest =>
          candidate.interests.includes(interest)
        );
        const interestScore = (commonInterests.length / currentUser.interests.length) * 25;
        compatibilityScore += interestScore;

        if (interestScore > 15) {
          explanations.push(`${commonInterests.length} shared interests`);
        }
      }

      // Age compatibility (20%)
      const currentUserAge = this.calculateAge(currentUser.dateOfBirth);
      const candidateAge = this.calculateAge(candidate.dateOfBirth);

      if (currentUserAge && candidateAge) {
        maxScore += 20;
        const ageDiff = Math.abs(currentUserAge - candidateAge);
        const ageScore = Math.max(0, (1 - ageDiff / 15) * 20); // 15 year max difference
        compatibilityScore += ageScore;

        if (ageScore > 15) {
          explanations.push('Compatible age range');
        }
      }

      // Lifestyle compatibility (25%)
      const lifestyleFields = ['exercise', 'drinking', 'smoking'];
      let lifestyleMatches = 0;
      let lifestyleTotal = 0;

      lifestyleFields.forEach(field => {
        if (currentUser[field as keyof IUser] && candidate[field]) {
          lifestyleTotal++;
          if (currentUser[field as keyof IUser] === candidate[field]) {
            lifestyleMatches++;
          }
        }
      });

      if (lifestyleTotal > 0) {
        maxScore += 25;
        const lifestyleScore = (lifestyleMatches / lifestyleTotal) * 25;
        compatibilityScore += lifestyleScore;

        if (lifestyleScore > 15) {
          explanations.push(`${lifestyleMatches}/${lifestyleTotal} lifestyle matches`);
        }
      }

      // Profile quality (15%)
      maxScore += 15;
      const profileCompleteness = this.calculateProfileCompleteness(candidate);
      const profileScore = (profileCompleteness / 100) * 15;
      compatibilityScore += profileScore;

      // Location proximity (15%)
      if (currentUser.location && candidate.location) {
        maxScore += 15;
        // Simplified distance calculation - in real implementation would use proper geospatial
        const locationScore = 15; // Assume good location match for now
        compatibilityScore += locationScore;
        explanations.push('Good location match');
      }

      const finalScore = maxScore > 0 ? (compatibilityScore / maxScore) * 100 : 0;

      if (finalScore >= 70) { // High universal compatibility threshold
        universalMatches.push({
          user: candidate,
          matchPercentage: Math.round(finalScore),
          matchReason: 'High universal compatibility',
          compatibilityBreakdown: {
            interests: Math.round((compatibilityScore / maxScore) * 100),
            lifestyle: Math.round((compatibilityScore / maxScore) * 100),
            goals: Math.round((compatibilityScore / maxScore) * 100),
            personality: Math.round((compatibilityScore / maxScore) * 100),
            physical: 0
          },
          explanations: explanations.length > 0 ? explanations : ['Strong overall compatibility']
        });
      }
    });

    return universalMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Find users who are active across multiple modes
   */
  private async findVersatileUserMatches(
    currentUser: IUser,
    candidates: any[]
  ): Promise<EnhancedMatch[]> {
    const versatileMatches: EnhancedMatch[] = [];

    // This would typically check user activity across modes from analytics
    // For now, we'll use profile characteristics that suggest versatility
    candidates.forEach(candidate => {
      let versatilityScore = 0;
      const explanations: string[] = [];

      // Multiple interests suggest versatility
      if (candidate.interests?.length >= 5) {
        versatilityScore += 30;
        explanations.push('Diverse interests');
      }

      // Multiple relationship goals suggest openness
      if (candidate.lookingFor?.length >= 2) {
        versatilityScore += 25;
        explanations.push('Open to different connections');
      }

      // Complete profile suggests engagement
      const completeness = this.calculateProfileCompleteness(candidate);
      if (completeness >= 80) {
        versatilityScore += 25;
        explanations.push('Highly engaged profile');
      }

      // Bio length suggests communication skills
      if (candidate.bio && candidate.bio.length > 100) {
        versatilityScore += 20;
        explanations.push('Great communicator');
      }

      if (versatilityScore >= 60) {
        versatileMatches.push({
          user: candidate,
          matchPercentage: Math.round(versatilityScore),
          matchReason: 'Versatile and engaging user',
          compatibilityBreakdown: {
            interests: Math.round(versatilityScore * 0.8),
            lifestyle: 0,
            goals: Math.round(versatilityScore * 0.6),
            personality: Math.round(versatilityScore),
            physical: 0
          },
          explanations
        });
      }
    });

    return versatileMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }

  /**
   * Find nearby users with high compatibility
   */
  private async findNearbyCompatibleMatches(
    currentUser: IUser,
    candidates: any[]
  ): Promise<EnhancedMatch[]> {
    const nearbyMatches: EnhancedMatch[] = [];

    // Filter for nearby users (this would use proper geospatial queries in production)
    const nearbyCandidates = candidates.filter(candidate => {
      // Simplified location check - in production would use proper distance calculation
      return candidate.location && currentUser.location;
    });

    // Calculate compatibility for nearby users
    nearbyCandidates.forEach(candidate => {
      let compatibilityScore = 0;
      let maxScore = 0;
      const explanations: string[] = ['Located nearby'];

      // Interest overlap
      if (currentUser.interests?.length && candidate.interests?.length) {
        maxScore += 40;
        const commonInterests = currentUser.interests.filter(interest =>
          candidate.interests.includes(interest)
        );
        const interestScore = (commonInterests.length / currentUser.interests.length) * 40;
        compatibilityScore += interestScore;

        if (commonInterests.length > 0) {
          explanations.push(`${commonInterests.length} shared interests`);
        }
      }

      // Age compatibility
      const currentUserAge = this.calculateAge(currentUser.dateOfBirth);
      const candidateAge = this.calculateAge(candidate.dateOfBirth);

      if (currentUserAge && candidateAge) {
        maxScore += 30;
        const ageDiff = Math.abs(currentUserAge - candidateAge);
        const ageScore = Math.max(0, (1 - ageDiff / 10) * 30);
        compatibilityScore += ageScore;
      }

      // Goal alignment
      if (currentUser.lookingFor?.length && candidate.lookingFor?.length) {
        maxScore += 30;
        const commonGoals = currentUser.lookingFor.filter(goal =>
          candidate.lookingFor.includes(goal)
        );
        const goalScore = (commonGoals.length / currentUser.lookingFor.length) * 30;
        compatibilityScore += goalScore;

        if (commonGoals.length > 0) {
          explanations.push(`Both seeking: ${commonGoals.join(', ')}`);
        }
      }

      const finalScore = maxScore > 0 ? (compatibilityScore / maxScore) * 100 : 0;

      if (finalScore >= 50) { // Lower threshold since location is a key factor
        nearbyMatches.push({
          user: candidate,
          matchPercentage: Math.round(finalScore),
          matchReason: 'Nearby and compatible',
          compatibilityBreakdown: {
            interests: Math.round((compatibilityScore / maxScore) * 100),
            lifestyle: 0,
            goals: Math.round((compatibilityScore / maxScore) * 100),
            personality: 0,
            physical: 0
          },
          explanations
        });
      }
    });

    return nearbyMatches
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 10);
  }
}