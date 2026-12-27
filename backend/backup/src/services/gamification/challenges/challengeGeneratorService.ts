import { IChallengeGeneratorService, Challenge, MegaChallenge, ChallengeTemplate } from './interfaces';
import ChallengeTemplateModel from '../../../models/ChallengeTemplate';
import UserGamificationModel from '../../../models/UserGamification';
import { v4 as uuidv4 } from 'uuid';

export class ChallengeGeneratorService implements IChallengeGeneratorService {
  
  /**
   * Generate daily challenges for a user (3 per day)
   */
  async generateDailyChallenges(userId: string, count: number = 3): Promise<Challenge[]> {
    try {
      const userProfile = await this.getUserProfile(userId);
      const templates = await this.getPersonalizedTemplates(userId);
      const dailyTemplates = templates.filter(t => t.type === 'daily');
      
      if (dailyTemplates.length === 0) {
        throw new Error('No daily challenge templates available');
      }
      
      const selectedTemplates = this.selectTemplatesByWeight(dailyTemplates, count);
      const challenges: Challenge[] = [];
      
      for (const template of selectedTemplates) {
        const challenge = await this.createChallengeFromTemplate(template, userProfile);
        challenges.push(challenge);
      }
      
      return challenges;
    } catch (error) {
      console.error('Error generating daily challenges:', error);
      throw error;
    }
  }
  
  /**
   * Generate weekly mega challenges for a user (1-2 per week)
   */
  async generateWeeklyChallenges(userId: string, count: number = 2): Promise<MegaChallenge[]> {
    try {
      const userProfile = await this.getUserProfile(userId);
      const templates = await this.getPersonalizedTemplates(userId);
      const weeklyTemplates = templates.filter(t => t.type === 'weekly' || t.type === 'mega');
      
      if (weeklyTemplates.length === 0) {
        throw new Error('No weekly challenge templates available');
      }
      
      const selectedTemplates = this.selectTemplatesByWeight(weeklyTemplates, count);
      const challenges: MegaChallenge[] = [];
      
      for (const template of selectedTemplates) {
        const challenge = await this.createMegaChallengeFromTemplate(template, userProfile);
        challenges.push(challenge);
      }
      
      return challenges;
    } catch (error) {
      console.error('Error generating weekly challenges:', error);
      throw error;
    }
  }
  
  /**
   * Get personalized challenge templates for a user
   */
  async getPersonalizedTemplates(userId: string): Promise<ChallengeTemplate[]> {
    try {
      const userProfile = await this.getUserProfile(userId);
      
      // Get all active templates
      const allTemplates = await ChallengeTemplateModel.find({
        isActive: true
      }).lean();
      
      // Filter templates based on user profile and availability
      const personalizedTemplates = allTemplates.filter(template => {
        return this.isTemplateAvailable(template) && 
               this.doesTemplateMatchUser(template, userProfile);
      });
      
      // Convert to interface format
      return personalizedTemplates.map(template => ({
        id: template._id.toString(),
        type: template.type,
        mode: template.mode,
        title: template.title,
        description: template.description,
        requirements: template.requirements,
        baseReward: template.baseReward,
        difficulty: template.difficulty,
        prerequisites: template.prerequisites,
        isActive: template.isActive,
        weight: template.weight
      }));
    } catch (error) {
      console.error('Error getting personalized templates:', error);
      throw error;
    }
  }
  
  /**
   * Validate challenge requirements
   */
  validateChallengeRequirements(challenge: Challenge): boolean {
    try {
      // Check required fields
      if (!challenge.id || !challenge.title || !challenge.description) {
        return false;
      }
      
      // Check requirements array
      if (!challenge.requirements || challenge.requirements.length === 0) {
        return false;
      }
      
      // Validate each requirement
      for (const req of challenge.requirements) {
        if (!req.action || req.target <= 0 || !req.timeframe) {
          return false;
        }
      }
      
      // Check reward is positive
      if (challenge.reward <= 0) {
        return false;
      }
      
      // Check expiration date is in the future
      if (challenge.expiresAt <= new Date()) {
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Error validating challenge requirements:', error);
      return false;
    }
  }
  
  /**
   * Get user profile for personalization
   */
  private async getUserProfile(userId: string): Promise<any> {
    try {
      const userGamification = await UserGamificationModel.findOne({ userId }).lean();
      
      // Return default profile if not found
      if (!userGamification) {
        return {
          preferredModes: ['swipesizzle'],
          difficulty: 'medium',
          interests: [],
          gender: 'unknown',
          ageRange: '18-99'
        };
      }
      
      return {
        preferredModes: userGamification.preferences?.preferredModes || ['swipesizzle'],
        difficulty: userGamification.preferences?.challengeDifficulty || 'medium',
        interests: [],
        gender: 'unknown',
        ageRange: '18-99'
      };
    } catch (error) {
      console.error('Error getting user profile:', error);
      // Return default profile on error
      return {
        preferredModes: ['swipesizzle'],
        difficulty: 'medium',
        interests: [],
        gender: 'unknown',
        ageRange: '18-99'
      };
    }
  }
  
  /**
   * Check if template is currently available
   */
  private isTemplateAvailable(template: any): boolean {
    const now = new Date();
    
    // Check date range
    if (template.availability?.startDate && now < template.availability.startDate) {
      return false;
    }
    if (template.availability?.endDate && now > template.availability.endDate) {
      return false;
    }
    
    // Check day of week
    if (template.availability?.daysOfWeek && template.availability.daysOfWeek.length > 0) {
      const currentDay = now.getDay();
      if (!template.availability.daysOfWeek.includes(currentDay)) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Check if template matches user profile
   */
  private doesTemplateMatchUser(template: any, userProfile: any): boolean {
    // Check difficulty preference
    if (userProfile.difficulty !== 'adaptive' && template.difficulty !== userProfile.difficulty) {
      // Allow some flexibility - easy users can get medium, hard users can get medium
      if (!(
        (userProfile.difficulty === 'easy' && template.difficulty === 'medium') ||
        (userProfile.difficulty === 'hard' && template.difficulty === 'medium')
      )) {
        return false;
      }
    }
    
    // Check mode preference
    if (template.targetAudience?.modes && template.targetAudience.modes.length > 0) {
      const hasMatchingMode = template.targetAudience.modes.some((mode: string) =>
        userProfile.preferredModes.includes(mode)
      );
      if (!hasMatchingMode && template.mode !== 'universal') {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Select templates based on weight for random distribution
   */
  private selectTemplatesByWeight(templates: ChallengeTemplate[], count: number): ChallengeTemplate[] {
    if (templates.length <= count) {
      return templates;
    }
    
    const selected: ChallengeTemplate[] = [];
    const availableTemplates = [...templates];
    
    for (let i = 0; i < count; i++) {
      if (availableTemplates.length === 0) break;
      
      // Calculate total weight
      const totalWeight = availableTemplates.reduce((sum, template) => sum + template.weight, 0);
      
      // Generate random number
      let random = Math.random() * totalWeight;
      
      // Select template based on weight
      let selectedIndex = 0;
      for (let j = 0; j < availableTemplates.length; j++) {
        random -= availableTemplates[j].weight;
        if (random <= 0) {
          selectedIndex = j;
          break;
        }
      }
      
      // Add selected template and remove from available
      selected.push(availableTemplates[selectedIndex]);
      availableTemplates.splice(selectedIndex, 1);
    }
    
    return selected;
  }
  
  /**
   * Create challenge from template
   */
  private async createChallengeFromTemplate(template: ChallengeTemplate, userProfile: any): Promise<Challenge> {
    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setHours(23, 59, 59, 999); // End of day
    
    return {
      id: uuidv4(),
      type: template.type,
      mode: template.mode as 'swipesizzle' | 'ninja' | 'backdoor' | 'room' | 'universal',
      title: template.title,
      description: template.description,
      requirements: template.requirements.map(req => ({
        action: req.action,
        target: req.target,
        timeframe: req.timeframe
      })),
      reward: this.calculateReward(template.baseReward, template.difficulty, userProfile),
      difficulty: template.difficulty,
      expiresAt,
      progress: template.requirements.map(req => ({
        requirement: req.action,
        current: 0,
        target: req.target,
        completed: false
      }))
    };
  }
  
  /**
   * Create mega challenge from template
   */
  private async createMegaChallengeFromTemplate(template: ChallengeTemplate, userProfile: any): Promise<MegaChallenge> {
    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + 7); // One week from now
    expiresAt.setHours(23, 59, 59, 999);
    
    const baseChallenge = await this.createChallengeFromTemplate(template, userProfile);
    
    return {
      ...baseChallenge,
      type: 'mega',
      expiresAt,
      weeklyBonus: Math.floor(template.baseReward * 0.5), // 50% bonus for weekly completion
      championBonus: Math.floor(template.baseReward * 1.0) // 100% bonus for champion status
    };
  }
  
  /**
   * Calculate reward based on difficulty and user profile
   */
  private calculateReward(baseReward: number, difficulty: string, userProfile: any): number {
    let multiplier = 1.0;
    
    // Difficulty multiplier
    switch (difficulty) {
      case 'easy':
        multiplier = 0.8;
        break;
      case 'medium':
        multiplier = 1.0;
        break;
      case 'hard':
        multiplier = 1.3;
        break;
    }
    
    // User preference bonus (encourage trying different difficulties)
    if (userProfile.difficulty !== difficulty) {
      multiplier += 0.1; // 10% bonus for trying different difficulty
    }
    
    return Math.floor(baseReward * multiplier);
  }
}