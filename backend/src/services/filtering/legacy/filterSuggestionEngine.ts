import mongoose from 'mongoose';
import Filter, { IFilter } from '../../../models/Filter';
import User from '../../../models/User';
import { cacheService } from '../../infrastructure/cache/cacheService';
import { advancedFilterEngine } from './advancedFilterEngine';
import { logger } from '../../../utils/logger';

export interface FilterSuggestion {
  type: 'relax' | 'expand' | 'alternative' | 'popular';
  field: string;
  currentValue: any;
  suggestedValue: any;
  reason: string;
  expectedIncrease: number; // Percentage increase in potential matches
}

export interface FilterEffectiveness {
  field: string;
  restrictiveness: number; // 0-100, higher = more restrictive
  popularity: number; // 0-100, how often this filter is used
  successRate: number; // 0-100, how often this filter leads to matches
}

export interface ModeSpecificSuggestions {
  mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam';
  suggestions: FilterSuggestion[];
  modeOptimizations: string[];
}

/**
 * Filter Suggestion Engine for recommending filter optimizations
 */
export class FilterSuggestionEngine {
  private static instance: FilterSuggestionEngine;

  public static getInstance(): FilterSuggestionEngine {
    if (!FilterSuggestionEngine.instance) {
      FilterSuggestionEngine.instance = new FilterSuggestionEngine();
    }
    return FilterSuggestionEngine.instance;
  }

  /**
   * Generate filter suggestions when no results are found
   */
  public async generateSuggestions(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    currentResultCount: number = 0
  ): Promise<FilterSuggestion[]> {
    try {
      const userFilters = await Filter.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });

      if (!userFilters) {
        return [];
      }

      const suggestions: FilterSuggestion[] = [];

      // If no results, suggest relaxing filters
      if (currentResultCount === 0) {
        suggestions.push(...await this.generateRelaxationSuggestions(userFilters));
      }
      // If very few results, suggest expanding filters
      else if (currentResultCount < 5) {
        suggestions.push(...await this.generateExpansionSuggestions(userFilters));
      }

      // Add popular filter suggestions
      suggestions.push(...await this.generatePopularFilterSuggestions(userFilters, mode));

      // Add mode-specific suggestions
      suggestions.push(...await this.generateModeSpecificSuggestions(userFilters, mode));

      // Sort by expected increase in matches
      return suggestions.sort((a, b) => b.expectedIncrease - a.expectedIncrease);

    } catch (error) {
      logger.error('Error generating filter suggestions:', error);
      return [];
    }
  }

  /**
   * Analyze filter effectiveness across all users
   */
  public async analyzeFilterEffectiveness(
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<FilterEffectiveness[]> {
    try {
      const cacheKey = `filter_effectiveness_${mode}`;
      
      // Check cache first
      const cached = cacheService.get<FilterEffectiveness[]>('filterResults', cacheKey);
      if (cached) {
        return cached;
      }

      const allFilters = await Filter.find({ mode }).lean();
      const totalUsers = allFilters.length;

      if (totalUsers === 0) {
        return [];
      }

      const effectiveness: FilterEffectiveness[] = [];

      // Analyze each filter field
      const fieldsToAnalyze = [
        'gender', 'ageRange', 'distanceRange', 'heightRange', 'weightRange',
        'interests', 'exercise', 'drinking', 'smoking', 'lookingFor', 'kids',
        'zodiac', 'religion', 'landmarkFeatures'
      ];

      for (const field of fieldsToAnalyze) {
        const fieldEffectiveness = await this.analyzeFieldEffectiveness(field, allFilters, mode);
        if (fieldEffectiveness) {
          effectiveness.push(fieldEffectiveness);
        }
      }

      // Cache for 1 hour
      cacheService.set('filterResults', cacheKey, effectiveness, 3600);

      return effectiveness;
    } catch (error) {
      logger.error('Error analyzing filter effectiveness:', error);
      return [];
    }
  }

  /**
   * Get mode-specific filter optimizations
   */
  public async getModeSpecificOptimizations(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<ModeSpecificSuggestions> {
    try {
      const userFilters = await Filter.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });

      if (!userFilters) {
        return {
          mode,
          suggestions: [],
          modeOptimizations: []
        };
      }

      const suggestions = await this.generateSuggestions(userId, mode);
      const modeOptimizations = this.getModeOptimizationTips(mode, userFilters);

      return {
        mode,
        suggestions,
        modeOptimizations
      };
    } catch (error) {
      logger.error('Error getting mode-specific optimizations:', error);
      return {
        mode,
        suggestions: [],
        modeOptimizations: []
      };
    }
  }

  /**
   * Predict match count with suggested filters
   */
  public async predictMatchCount(
    userId: string,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam',
    suggestedFilters: Partial<IFilter>
  ): Promise<number> {
    try {
      // Create a temporary filter object
      const currentFilters = await Filter.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        mode: mode
      });

      if (!currentFilters) {
        return 0;
      }

      const testFilters = { ...currentFilters.toObject(), ...suggestedFilters };

      // Use the advanced filter engine to estimate results
      const optimizedQuery = await advancedFilterEngine.buildOptimizedQuery(
        testFilters as IFilter,
        { _id: { $ne: new mongoose.Types.ObjectId(userId) } },
        mode
      );

      return optimizedQuery.estimatedResultCount || 0;
    } catch (error) {
      logger.error('Error predicting match count:', error);
      return 0;
    }
  }

  // Private helper methods

  private async generateRelaxationSuggestions(filters: IFilter): Promise<FilterSuggestion[]> {
    const suggestions: FilterSuggestion[] = [];

    // Relax age range
    if (filters.ageRange) {
      const currentRange = filters.ageRange.max - filters.ageRange.min;
      if (currentRange < 15) {
        suggestions.push({
          type: 'relax',
          field: 'ageRange',
          currentValue: filters.ageRange,
          suggestedValue: {
            min: Math.max(18, filters.ageRange.min - 3),
            max: Math.min(65, filters.ageRange.max + 3)
          },
          reason: 'Expand age range to find more compatible matches',
          expectedIncrease: 25
        });
      }
    }

    // Relax distance range
    if (filters.distanceRange && filters.distanceRange.max < 50) {
      suggestions.push({
        type: 'relax',
        field: 'distanceRange',
        currentValue: filters.distanceRange,
        suggestedValue: {
          min: filters.distanceRange.min,
          max: Math.min(100, filters.distanceRange.max * 1.5)
        },
        reason: 'Increase search radius to find more nearby matches',
        expectedIncrease: 40
      });
    }

    // Relax height requirements
    if (filters.heightRange) {
      const currentRange = filters.heightRange.max - filters.heightRange.min;
      if (currentRange < 30) {
        suggestions.push({
          type: 'relax',
          field: 'heightRange',
          currentValue: filters.heightRange,
          suggestedValue: {
            min: Math.max(140, filters.heightRange.min - 10),
            max: Math.min(210, filters.heightRange.max + 10)
          },
          reason: 'Relax height preferences for more options',
          expectedIncrease: 20
        });
      }
    }

    // Remove some interests if too many
    if (filters.interests && filters.interests.length > 5) {
      suggestions.push({
        type: 'relax',
        field: 'interests',
        currentValue: filters.interests,
        suggestedValue: filters.interests.slice(0, 3),
        reason: 'Focus on top 3 interests for broader compatibility',
        expectedIncrease: 30
      });
    }

    // Remove facial feature filters
    if (filters.landmarkFeatures && Object.keys(filters.landmarkFeatures).length > 0) {
      suggestions.push({
        type: 'relax',
        field: 'landmarkFeatures',
        currentValue: filters.landmarkFeatures,
        suggestedValue: {},
        reason: 'Remove physical appearance filters to focus on personality',
        expectedIncrease: 50
      });
    }

    return suggestions;
  }

  private async generateExpansionSuggestions(filters: IFilter): Promise<FilterSuggestion[]> {
    const suggestions: FilterSuggestion[] = [];

    // Suggest removing optional lifestyle filters
    const optionalFilters = ['exercise', 'drinking', 'smoking', 'zodiac', 'religion'];
    
    for (const field of optionalFilters) {
      if ((filters as any)[field]) {
        suggestions.push({
          type: 'expand',
          field: field,
          currentValue: (filters as any)[field],
          suggestedValue: null,
          reason: `Remove ${field} filter to expand your options`,
          expectedIncrease: 15
        });
      }
    }

    return suggestions;
  }

  private async generatePopularFilterSuggestions(
    filters: IFilter,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<FilterSuggestion[]> {
    const suggestions: FilterSuggestion[] = [];

    try {
      // Get popular filter values for this mode
      const popularFilters = await this.getPopularFilterValues(mode);

      // Suggest popular age ranges if current is too narrow
      if (filters.ageRange && popularFilters.ageRange) {
        const currentRange = filters.ageRange.max - filters.ageRange.min;
        const popularRange = popularFilters.ageRange.max - popularFilters.ageRange.min;
        
        if (currentRange < popularRange * 0.7) {
          suggestions.push({
            type: 'popular',
            field: 'ageRange',
            currentValue: filters.ageRange,
            suggestedValue: popularFilters.ageRange,
            reason: 'Use the most popular age range among successful users',
            expectedIncrease: 35
          });
        }
      }

      // Suggest popular interests if user has none
      if ((!filters.interests || filters.interests.length === 0) && popularFilters.interests) {
        suggestions.push({
          type: 'popular',
          field: 'interests',
          currentValue: filters.interests || [],
          suggestedValue: popularFilters.interests.slice(0, 3),
          reason: 'Add popular interests to improve match compatibility',
          expectedIncrease: 45
        });
      }

    } catch (error) {
      logger.error('Error generating popular filter suggestions:', error);
    }

    return suggestions;
  }

  private async generateModeSpecificSuggestions(
    filters: IFilter,
    mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam'
  ): Promise<FilterSuggestion[]> {
    const suggestions: FilterSuggestion[] = [];

    switch (mode) {
      case 'swipeSizzle':
        // Suggest relationship-focused filters
        if (!filters.lookingFor) {
          suggestions.push({
            type: 'alternative',
            field: 'lookingFor',
            currentValue: null,
            suggestedValue: 'Life partner',
            reason: 'Specify relationship goals for better matches in SwipeSizzle',
            expectedIncrease: 25
          });
        }
        break;

      case 'backdoor':
        // Suggest discretion level if not set
        if (!filters.discretionLevel) {
          suggestions.push({
            type: 'alternative',
            field: 'discretionLevel',
            currentValue: null,
            suggestedValue: 'medium',
            reason: 'Set discretion level for better Backdoor matches',
            expectedIncrease: 30
          });
        }
        break;

      case 'ninja':
        // Suggest anonymity preferences
        if (!filters.anonymityLevel) {
          suggestions.push({
            type: 'alternative',
            field: 'anonymityLevel',
            currentValue: null,
            suggestedValue: 'partial',
            reason: 'Set anonymity level for Ninja mode matching',
            expectedIncrease: 35
          });
        }
        break;

      case 'roam':
        // Suggest activity types
        if (!filters.activityTypes || filters.activityTypes.length === 0) {
          suggestions.push({
            type: 'alternative',
            field: 'activityTypes',
            currentValue: filters.activityTypes || [],
            suggestedValue: ['Outdoor Activities', 'Social Events', 'Sports'],
            reason: 'Add activity preferences for better Roam companions',
            expectedIncrease: 40
          });
        }
        break;
    }

    return suggestions;
  }

  private async analyzeFieldEffectiveness(
    field: string,
    allFilters: any[],
    mode: string
  ): Promise<FilterEffectiveness | null> {
    try {
      const filtersWithField = allFilters.filter(f => f[field] !== undefined && f[field] !== null);
      const popularity = (filtersWithField.length / allFilters.length) * 100;

      if (popularity === 0) {
        return null;
      }

      // Calculate restrictiveness based on field type
      let restrictiveness = 50; // Default
      
      if (field === 'ageRange') {
        const avgRange = filtersWithField.reduce((sum, f) => 
          sum + (f.ageRange.max - f.ageRange.min), 0) / filtersWithField.length;
        restrictiveness = Math.max(0, 100 - (avgRange * 2)); // Smaller range = more restrictive
      } else if (field === 'interests') {
        const avgInterests = filtersWithField.reduce((sum, f) => 
          sum + (f.interests?.length || 0), 0) / filtersWithField.length;
        restrictiveness = Math.min(100, avgInterests * 10); // More interests = more restrictive
      } else if (field === 'distanceRange') {
        const avgMaxDistance = filtersWithField.reduce((sum, f) => 
          sum + f.distanceRange.max, 0) / filtersWithField.length;
        restrictiveness = Math.max(0, 100 - avgMaxDistance); // Smaller distance = more restrictive
      }

      // Success rate would need to be calculated from actual match data
      // For now, use a placeholder based on popularity and restrictiveness
      const successRate = Math.max(10, 100 - restrictiveness + (popularity / 2));

      return {
        field,
        restrictiveness: Math.round(restrictiveness),
        popularity: Math.round(popularity),
        successRate: Math.round(successRate)
      };
    } catch (error) {
      logger.error(`Error analyzing field effectiveness for ${field}:`, error);
      return null;
    }
  }

  private async getPopularFilterValues(mode: string): Promise<any> {
    try {
      const cacheKey = `popular_filters_${mode}`;
      
      // Check cache
      const cached = cacheService.get<any>('filterResults', cacheKey);
      if (cached) {
        return cached;
      }

      const filters = await Filter.find({ mode }).lean();
      
      if (filters.length === 0) {
        return {};
      }

      // Calculate most popular age range
      const ageRanges = filters.filter(f => f.ageRange).map(f => f.ageRange);
      const avgAgeMin = ageRanges.reduce((sum, r) => sum + r.min, 0) / ageRanges.length;
      const avgAgeMax = ageRanges.reduce((sum, r) => sum + r.max, 0) / ageRanges.length;

      // Get most popular interests
      const allInterests = filters.flatMap(f => f.interests || []);
      const interestCounts = allInterests.reduce((acc, interest) => {
        acc[interest] = (acc[interest] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number });

      const popularInterests = Object.entries(interestCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([interest]) => interest);

      const popularFilters = {
        ageRange: {
          min: Math.round(avgAgeMin),
          max: Math.round(avgAgeMax)
        },
        interests: popularInterests
      };

      // Cache for 2 hours
      cacheService.set('filterResults', cacheKey, popularFilters, 7200);

      return popularFilters;
    } catch (error) {
      logger.error('Error getting popular filter values:', error);
      return {};
    }
  }

  private getModeOptimizationTips(mode: string, filters: IFilter): string[] {
    const tips: string[] = [];

    switch (mode) {
      case 'swipeSizzle':
        tips.push('Focus on long-term compatibility over physical preferences');
        tips.push('Consider expanding your age range for more mature connections');
        if (!filters.lookingFor) {
          tips.push('Specify what type of relationship you\'re seeking');
        }
        break;

      case 'backdoor':
        tips.push('Be clear about your discretion level preferences');
        tips.push('Consider your relationship intent to find compatible partners');
        if (filters.distanceRange && filters.distanceRange.max > 25) {
          tips.push('Consider reducing distance for more discreet local connections');
        }
        break;

      case 'ninja':
        tips.push('Balance anonymity with enough information for matching');
        tips.push('Set clear reveal triggers for meaningful connections');
        if (!filters.revealTriggers || filters.revealTriggers.length === 0) {
          tips.push('Add reveal triggers to create intrigue and connection opportunities');
        }
        break;

      case 'roam':
        tips.push('Focus on shared activities and interests');
        tips.push('Consider expanding your activity types for more companions');
        if (!filters.activityTypes || filters.activityTypes.length < 3) {
          tips.push('Add more activity preferences to find diverse companions');
        }
        break;
    }

    return tips;
  }
}

// Export singleton instance
export const filterSuggestionEngine = FilterSuggestionEngine.getInstance();