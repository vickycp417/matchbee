import { NotificationService } from '../notifications/core/notificationService';
import { NotificationPriorityService } from '../notifications/notificationPriorityService';
import photoScoringML from './photoScoringML';
import photoAnalyticsService from '../photoAnalyticsService';
import { extractAdvancedFacialFeatures, calculateEnhancedFacialCompatibility } from './analysis/advancedFaceAnalysisService';
import User from '../../models/User';
import { PhotoCompliment, PhotoStats } from '../../models/PhotoAnalytics';
import mongoose from 'mongoose';

export interface SmartNotificationContext {
  userId: string;
  triggerType: 'photo_upload' | 'compliment_received' | 'performance_milestone' | 'recommendation_available' | 'compatibility_match';
  photoUrl?: string;
  targetUserId?: string;
  metadata?: any;
}

export interface AIComplimentSuggestion {
  message: string;
  confidence: number;
  personalityMatch: number;
  facialFeatureBased: boolean;
  category: 'appearance' | 'style' | 'expression' | 'overall';
}

export interface PhotoRecommendationNotification {
  type: 'main_photo_change' | 'photo_order_optimization' | 'photo_replacement' | 'new_photo_suggestion';
  priority: 'high' | 'medium' | 'low';
  message: string;
  actionable: boolean;
  expectedImprovement: number;
  confidence: number;
}

class SmartNotificationService {
  
  /**
   * Process AI-powered notifications based on context
   */
  async processSmartNotification(context: SmartNotificationContext): Promise<void> {
    try {
      switch (context.triggerType) {
        case 'photo_upload':
          await this.handlePhotoUploadNotifications(context);
          break;
        case 'compliment_received':
          await this.handleComplimentNotifications(context);
          break;
        case 'performance_milestone':
          await this.handlePerformanceMilestones(context);
          break;
        case 'recommendation_available':
          await this.handleRecommendationNotifications(context);
          break;
        case 'compatibility_match':
          await this.handleCompatibilityNotifications(context);
          break;
      }
    } catch (error) {
      console.error('Error processing smart notification:', error);
    }
  }

  /**
   * Generate AI-powered compliment suggestions based on facial analysis
   */
  async generateAIComplimentSuggestions(
    photoUrl: string, 
    senderUserId: string, 
    receiverUserId: string
  ): Promise<AIComplimentSuggestion[]> {
    try {
      const [senderFeatures, receiverFeatures, receiverUser] = await Promise.all([
        this.getUserMainPhotoFeatures(senderUserId),
        extractAdvancedFacialFeatures(photoUrl),
        User.findById(receiverUserId)
      ]);

      if (!receiverFeatures) {
        return this.getGenericCompliments();
      }

      const suggestions: AIComplimentSuggestion[] = [];

      // Facial feature-based compliments
      if (receiverFeatures.attractivenessScore > 75) {
        suggestions.push({
          message: this.generateAttractivenessCompliment(receiverFeatures),
          confidence: 0.9,
          personalityMatch: 0.8,
          facialFeatureBased: true,
          category: 'appearance'
        });
      }

      // Symmetry-based compliments
      if (receiverFeatures.symmetryScore > 80) {
        suggestions.push({
          message: "Your features are perfectly balanced - absolutely stunning! ✨",
          confidence: 0.85,
          personalityMatch: 0.7,
          facialFeatureBased: true,
          category: 'appearance'
        });
      }

      // Eye-specific compliments
      if (receiverFeatures.eyeColor !== 'Unknown') {
        suggestions.push({
          message: `Your ${receiverFeatures.eyeColor.toLowerCase()} eyes are captivating! 👁️`,
          confidence: 0.8,
          personalityMatch: 0.75,
          facialFeatureBased: true,
          category: 'appearance'
        });
      }

      // Smile/expression compliments
      if (receiverFeatures.lipFullness === 'Full' || receiverFeatures.mouthWidthType === 'Wide') {
        suggestions.push({
          message: "That smile could light up any room! 😊",
          confidence: 0.85,
          personalityMatch: 0.8,
          facialFeatureBased: true,
          category: 'expression'
        });
      }

      // Compatibility-based compliments
      if (senderFeatures && receiverFeatures) {
        const compatibility = await calculateEnhancedFacialCompatibility(senderFeatures, receiverFeatures);
        if (compatibility.compatibilityScore > 70) {
          suggestions.push({
            message: "We'd make a beautiful pair! There's something special about your look 💕",
            confidence: compatibility.confidenceScore / 100,
            personalityMatch: 0.9,
            facialFeatureBased: true,
            category: 'overall'
          });
        }
      }

      // Style and overall compliments
      suggestions.push({
        message: this.generateStyleCompliment(receiverFeatures, receiverUser),
        confidence: 0.7,
        personalityMatch: 0.6,
        facialFeatureBased: false,
        category: 'style'
      });

      return suggestions.sort((a, b) => (b.confidence * b.personalityMatch) - (a.confidence * a.personalityMatch));

    } catch (error) {
      console.error('Error generating AI compliment suggestions:', error);
      return this.getGenericCompliments();
    }
  }

  /**
   * Send personalized photo recommendation notifications
   */
  async sendPhotoRecommendationNotification(userId: string): Promise<void> {
    try {
      const [optimalOrder, mainPhotoRec, mlScores] = await Promise.all([
        photoScoringML.getOptimalPhotoOrder(userId),
        photoAnalyticsService.getMainPhotoRecommendation(userId),
        photoScoringML.scoreAllUserPhotos(userId)
      ]);

      const recommendations: PhotoRecommendationNotification[] = [];

      // Main photo change recommendation
      if (mainPhotoRec && mainPhotoRec.confidence > 30) {
        recommendations.push({
          type: 'main_photo_change',
          priority: mainPhotoRec.confidence > 60 ? 'high' : 'medium',
          message: `Switch to your best performing photo for ${mainPhotoRec.confidence}% more views! 📸`,
          actionable: true,
          expectedImprovement: mainPhotoRec.confidence,
          confidence: mainPhotoRec.confidence / 100
        });
      }

      // Photo order optimization
      if (optimalOrder.improvementPotential > 15) {
        recommendations.push({
          type: 'photo_order_optimization',
          priority: optimalOrder.improvementPotential > 30 ? 'high' : 'medium',
          message: `Reorder your photos for ${optimalOrder.improvementPotential}% better performance! 🔄`,
          actionable: true,
          expectedImprovement: optimalOrder.improvementPotential,
          confidence: 0.8
        });
      }

      // Low performing photo replacement
      const lowPerformers = mlScores.filter(s => s.score.overallScore < 30);
      if (lowPerformers.length > 0) {
        recommendations.push({
          type: 'photo_replacement',
          priority: 'medium',
          message: `${lowPerformers.length} photos could be improved. Upload better shots! 📷`,
          actionable: true,
          expectedImprovement: 25,
          confidence: 0.7
        });
      }

      // Send notifications based on priority
      for (const rec of recommendations) {
        await NotificationPriorityService.sendPriorityNotification({
          userId,
          type: 'photo_recommendation',
          title: 'Photo Optimization Available! ✨',
          body: rec.message,
          data: {
            recommendationType: rec.type,
            expectedImprovement: rec.expectedImprovement,
            actionable: rec.actionable,
            confidence: rec.confidence
          },
          priority: this.mapPriorityToScore(rec.priority),
          quietHoursOverride: rec.priority === 'high'
        });
      }

    } catch (error) {
      console.error('Error sending photo recommendation notification:', error);
    }
  }

  /**
   * Handle compliment notifications with AI enhancement
   */
  async handleComplimentNotifications(context: SmartNotificationContext): Promise<void> {
    if (!context.photoUrl || !context.targetUserId) return;

    try {
      // Get AI-powered compliment suggestions
      const suggestions = await this.generateAIComplimentSuggestions(
        context.photoUrl,
        context.userId,
        context.targetUserId
      );

      const bestSuggestion = suggestions[0];
      
      if (bestSuggestion && bestSuggestion.confidence > 0.7) {
        await NotificationService.sendToUser({
          userId: context.targetUserId,
          type: 'ai_compliment_suggestion',
          title: 'Someone wants to compliment you! 💕',
          body: bestSuggestion.message,
          data: {
            photoUrl: context.photoUrl,
            senderId: context.userId,
            aiGenerated: true,
            confidence: bestSuggestion.confidence,
            category: bestSuggestion.category
          }
        });
      }

    } catch (error) {
      console.error('Error handling compliment notifications:', error);
    }
  }

  /**
   * Handle photo upload notifications with immediate AI analysis
   */
  async handlePhotoUploadNotifications(context: SmartNotificationContext): Promise<void> {
    if (!context.photoUrl) return;

    try {
      // Analyze the uploaded photo
      const [mlScore, faceFeatures] = await Promise.all([
        photoScoringML.calculateMLPhotoScore(context.userId, context.photoUrl),
        extractAdvancedFacialFeatures(context.photoUrl)
      ]);

      // Immediate feedback on photo quality
      if (mlScore.overallScore > 70) {
        await NotificationService.sendToUser({
          userId: context.userId,
          type: 'photo_upload_success',
          title: 'Great photo! 🌟',
          body: `Your new photo scored ${mlScore.overallScore}/100. It's performing well!`,
          data: {
            photoUrl: context.photoUrl,
            score: mlScore.overallScore,
            recommendations: mlScore.recommendations
          }
        });
      } else if (mlScore.overallScore < 40) {
        await NotificationService.sendToUser({
          userId: context.userId,
          type: 'photo_improvement_needed',
          title: 'Photo could be improved 📸',
          body: 'Try better lighting or a clearer shot for more engagement!',
          data: {
            photoUrl: context.photoUrl,
            score: mlScore.overallScore,
            suggestions: mlScore.recommendations
          }
        });
      }

      // Check if this should be the new main photo
      const optimalOrder = await photoScoringML.getOptimalPhotoOrder(context.userId);
      if (optimalOrder.recommendedOrder[0] === context.photoUrl) {
        await NotificationService.sendToUser({
          userId: context.userId,
          type: 'main_photo_suggestion',
          title: 'Make this your main photo! ⭐',
          body: 'This photo could boost your profile performance significantly!',
          data: {
            photoUrl: context.photoUrl,
            improvementPotential: optimalOrder.improvementPotential
          }
        });
      }

    } catch (error) {
      console.error('Error handling photo upload notifications:', error);
    }
  }

  /**
   * Handle performance milestone notifications
   */
  async handlePerformanceMilestones(context: SmartNotificationContext): Promise<void> {
    try {
      const analytics = await photoAnalyticsService.getUserPhotoAnalytics(context.userId);
      const totalViews = analytics.reduce((sum, a) => sum + a.totalViews, 0);
      const totalCompliments = analytics.reduce((sum, a) => sum + a.complimentsReceived, 0);

      // Milestone notifications
      const milestones = [
        { views: 100, message: "100 photo views! You're getting noticed! 👀" },
        { views: 500, message: "500 views milestone! Your photos are popular! 🔥" },
        { views: 1000, message: "1K views! You're a photo star! ⭐" },
        { compliments: 10, message: "10 compliments received! People love your photos! 💕" },
        { compliments: 50, message: "50 compliments! You're absolutely charming! 😍" }
      ];

      for (const milestone of milestones) {
        if (milestone.views && totalViews >= milestone.views) {
          await this.sendMilestoneNotification(context.userId, milestone.message, 'views', milestone.views);
        }
        if (milestone.compliments && totalCompliments >= milestone.compliments) {
          await this.sendMilestoneNotification(context.userId, milestone.message, 'compliments', milestone.compliments);
        }
      }

    } catch (error) {
      console.error('Error handling performance milestones:', error);
    }
  }

  /**
   * Handle compatibility-based notifications
   */
  async handleCompatibilityNotifications(context: SmartNotificationContext): Promise<void> {
    if (!context.targetUserId) return;

    try {
      const [userFeatures, targetFeatures] = await Promise.all([
        this.getUserMainPhotoFeatures(context.userId),
        this.getUserMainPhotoFeatures(context.targetUserId)
      ]);

      if (userFeatures && targetFeatures) {
        const compatibility = await calculateEnhancedFacialCompatibility(userFeatures, targetFeatures);
        
        if (compatibility.compatibilityScore > 80) {
          await NotificationService.sendToUser({
            userId: context.userId,
            type: 'high_compatibility_match',
            title: 'Perfect Match Alert! 💖',
            body: `${compatibility.compatibilityScore}% facial compatibility detected!`,
            data: {
              targetUserId: context.targetUserId,
              compatibilityScore: compatibility.compatibilityScore,
              explanation: compatibility.explanation
            }
          });
        }
      }

    } catch (error) {
      console.error('Error handling compatibility notifications:', error);
    }
  }

  // Private helper methods

  private async getUserMainPhotoFeatures(userId: string) {
    try {
      const user = await User.findById(userId);
      if (!user?.profilePictures?.[0]) return null;
      
      return await extractAdvancedFacialFeatures(user.profilePictures[0]);
    } catch (error) {
      console.error('Error getting user main photo features:', error);
      return null;
    }
  }

  private generateAttractivenessCompliment(features: any): string {
    const compliments = [
      "Your natural beauty is absolutely captivating! ✨",
      "Stunning features that could stop traffic! 😍",
      "You have such beautiful, harmonious features! 🌟",
      "Absolutely gorgeous - your beauty is mesmerizing! 💫"
    ];
    
    // Customize based on specific features
    if (features.symmetryScore > 85) {
      compliments.push("Your perfectly balanced features are breathtaking! 💕");
    }
    
    if (features.goldenRatioScore > 80) {
      compliments.push("You have classically beautiful proportions! 🎨");
    }

    return compliments[Math.floor(Math.random() * compliments.length)];
  }

  private generateStyleCompliment(features: any, user: any): string {
    const styleCompliments = [
      "Your style is absolutely on point! 👌",
      "Such great taste in everything! ✨",
      "You have an amazing sense of style! 🌟",
      "Everything about your look is perfect! 💯"
    ];

    return styleCompliments[Math.floor(Math.random() * styleCompliments.length)];
  }

  private getGenericCompliments(): AIComplimentSuggestion[] {
    return [
      {
        message: "You look absolutely amazing! 😍",
        confidence: 0.6,
        personalityMatch: 0.5,
        facialFeatureBased: false,
        category: 'overall'
      },
      {
        message: "Such a beautiful smile! 😊",
        confidence: 0.7,
        personalityMatch: 0.6,
        facialFeatureBased: false,
        category: 'expression'
      },
      {
        message: "You're absolutely stunning! ✨",
        confidence: 0.65,
        personalityMatch: 0.55,
        facialFeatureBased: false,
        category: 'appearance'
      }
    ];
  }

  private mapPriorityToScore(priority: string): number {
    switch (priority) {
      case 'high': return 90;
      case 'medium': return 70;
      case 'low': return 50;
      default: return 60;
    }
  }

  private async sendMilestoneNotification(userId: string, message: string, type: string, value: number): Promise<void> {
    // Check if we already sent this milestone notification
    const recentNotification = await NotificationService.getUserNotifications(userId, 1);
    const alreadySent = recentNotification.some(n => 
      n.data?.milestoneType === type && n.data?.milestoneValue === value
    );

    if (!alreadySent) {
      await NotificationService.sendToUser({
        userId,
        type: 'milestone_achievement',
        title: 'Milestone Achieved! 🎉',
        body: message,
        data: {
          milestoneType: type,
          milestoneValue: value,
          timestamp: new Date().toISOString()
        }
      });
    }
  }
}

export default new SmartNotificationService();