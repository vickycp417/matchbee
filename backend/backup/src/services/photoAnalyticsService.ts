import { PhotoView, PhotoCompliment, PhotoStats, IPhotoView, IPhotoCompliment, IPhotoStats } from '../models/PhotoAnalytics';
import User from '../models/User';
import mongoose from 'mongoose';

export interface PhotoViewData {
  photoOwnerId: string;
  photoUrl: string;
  viewerId: string;
  viewDuration?: number;
  mode: 'ninja' | 'roam' | 'backdoor';
  source?: 'profile' | 'recommendation' | 'match' | 'chat';
}

export interface ComplimentData {
  photoOwnerId: string;
  photoUrl: string;
  senderId: string;
  complimentText: string;
  complimentType: 'cute' | 'beautiful' | 'handsome' | 'amazing' | 'stunning' | 'custom';
  mode: 'ninja' | 'roam' | 'backdoor';
}

export interface PhotoAnalytics {
  photoUrl: string;
  totalViews: number;
  uniqueViews: number;
  averageViewDuration: number;
  complimentsReceived: number;
  complimentsAccepted: number;
  matchesFromPhoto: number;
  isMainPhoto: boolean;
  recommendedAsMain: boolean;
  lastViewedAt?: Date;
  viewsLast7Days: number;
  viewsLast30Days: number;
}

export interface MainPhotoRecommendation {
  recommendedPhotoUrl: string;
  currentMainPhoto?: string;
  reason: string;
  confidence: number;
  analytics: {
    totalViews: number;
    uniqueViews: number;
    compliments: number;
    recentTrend: 'increasing' | 'stable' | 'decreasing';
  };
}

class PhotoAnalyticsService {
  
  /**
   * Track a photo view
   */
  async trackPhotoView(viewData: PhotoViewData): Promise<void> {
    try {
      // Prevent self-views
      if (viewData.photoOwnerId === viewData.viewerId) {
        return;
      }

      // Check if this user already viewed this photo recently (within 1 hour)
      const recentView = await PhotoView.findOne({
        photoOwnerId: viewData.photoOwnerId,
        photoUrl: viewData.photoUrl,
        viewerId: viewData.viewerId,
        viewedAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) }
      });

      if (recentView) {
        // Update view duration if provided
        if (viewData.viewDuration && viewData.viewDuration > (recentView.viewDuration || 0)) {
          recentView.viewDuration = viewData.viewDuration;
          await recentView.save();
        }
        return;
      }

      // Create new view record
      await PhotoView.create(viewData);

      // Update photo stats
      await this.updatePhotoStats(viewData.photoOwnerId, viewData.photoUrl);

    } catch (error) {
      console.error('Error tracking photo view:', error);
    }
  }

  /**
   * Send compliment on photo
   */
  async sendPhotoCompliment(complimentData: ComplimentData): Promise<{ success: boolean; complimentId?: string; message: string }> {
    try {
      // Prevent self-compliments
      if (complimentData.photoOwnerId === complimentData.senderId) {
        return { success: false, message: 'Cannot compliment your own photo' };
      }

      // Check if already sent compliment on this photo
      const existingCompliment = await PhotoCompliment.findOne({
        photoOwnerId: complimentData.photoOwnerId,
        photoUrl: complimentData.photoUrl,
        senderId: complimentData.senderId
      });

      if (existingCompliment) {
        return { success: false, message: 'You already complimented this photo' };
      }

      // Create compliment
      const compliment = await PhotoCompliment.create(complimentData);

      // Update photo stats
      await this.updatePhotoStats(complimentData.photoOwnerId, complimentData.photoUrl);

      return { 
        success: true, 
        complimentId: compliment._id.toString(),
        message: 'Compliment sent successfully' 
      };

    } catch (error) {
      console.error('Error sending photo compliment:', error);
      return { success: false, message: 'Failed to send compliment' };
    }
  }

  /**
   * Respond to photo compliment
   */
  async respondToCompliment(
    complimentId: string, 
    userId: string, 
    response: 'accepted' | 'declined'
  ): Promise<{ success: boolean; matchCreated?: boolean; message: string }> {
    try {
      const compliment = await PhotoCompliment.findById(complimentId);
      
      if (!compliment) {
        return { success: false, message: 'Compliment not found' };
      }

      if (compliment.photoOwnerId.toString() !== userId) {
        return { success: false, message: 'Not authorized to respond to this compliment' };
      }

      if (compliment.status !== 'sent') {
        return { success: false, message: 'Compliment already responded to' };
      }

      // Update compliment status
      compliment.status = response;
      compliment.respondedAt = new Date();

      let matchCreated = false;

      // If accepted, create match
      if (response === 'accepted') {
        matchCreated = await this.createMatchFromCompliment(compliment);
        compliment.matchCreated = matchCreated;
      }

      await compliment.save();

      // Update photo stats
      await this.updatePhotoStats(userId, compliment.photoUrl);

      return { 
        success: true, 
        matchCreated,
        message: response === 'accepted' ? 'Compliment accepted!' : 'Compliment declined' 
      };

    } catch (error) {
      console.error('Error responding to compliment:', error);
      return { success: false, message: 'Failed to respond to compliment' };
    }
  }

  /**
   * Get photo analytics for user
   */
  async getUserPhotoAnalytics(userId: string): Promise<PhotoAnalytics[]> {
    try {
      const user = await User.findById(userId);
      if (!user || !user.profilePictures) {
        return [];
      }

      const analytics: PhotoAnalytics[] = [];

      for (const photoUrl of user.profilePictures) {
        const stats = await this.getPhotoStats(userId, photoUrl);
        analytics.push(stats);
      }

      return analytics.sort((a, b) => b.totalViews - a.totalViews);

    } catch (error) {
      console.error('Error getting user photo analytics:', error);
      return [];
    }
  }

  /**
   * Get main photo recommendation
   */
  async getMainPhotoRecommendation(userId: string): Promise<MainPhotoRecommendation | null> {
    try {
      const analytics = await this.getUserPhotoAnalytics(userId);
      
      if (analytics.length === 0) {
        return null;
      }

      const user = await User.findById(userId);
      const currentMainPhoto = user?.profilePictures?.[0];

      // Find best performing photo
      const bestPhoto = analytics.reduce((best, current) => {
        const bestScore = this.calculatePhotoScore(best);
        const currentScore = this.calculatePhotoScore(current);
        return currentScore > bestScore ? current : best;
      });

      // Don't recommend if current main photo is already the best
      if (currentMainPhoto === bestPhoto.photoUrl) {
        return null;
      }

      // Calculate confidence based on performance difference
      const currentMainStats = analytics.find(a => a.photoUrl === currentMainPhoto);
      const currentScore = currentMainStats ? this.calculatePhotoScore(currentMainStats) : 0;
      const bestScore = this.calculatePhotoScore(bestPhoto);
      
      const confidence = Math.min(100, Math.round(((bestScore - currentScore) / bestScore) * 100));

      // Only recommend if there's significant improvement (>20% better)
      if (confidence < 20) {
        return null;
      }

      return {
        recommendedPhotoUrl: bestPhoto.photoUrl,
        currentMainPhoto,
        reason: this.generateRecommendationReason(bestPhoto, currentMainStats),
        confidence,
        analytics: {
          totalViews: bestPhoto.totalViews,
          uniqueViews: bestPhoto.uniqueViews,
          compliments: bestPhoto.complimentsReceived,
          recentTrend: this.calculateTrend(bestPhoto)
        }
      };

    } catch (error) {
      console.error('Error getting main photo recommendation:', error);
      return null;
    }
  }

  /**
   * Set main photo based on recommendation
   */
  async setMainPhoto(userId: string, photoUrl: string): Promise<{ success: boolean; message: string }> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return { success: false, message: 'User not found' };
      }

      if (!user.profilePictures?.includes(photoUrl)) {
        return { success: false, message: 'Photo not found in user profile' };
      }

      // Reorder photos to make selected photo first
      const photos = user.profilePictures.filter(p => p !== photoUrl);
      user.profilePictures = [photoUrl, ...photos];

      await user.save();

      // Update photo stats
      await PhotoStats.updateMany(
        { userId },
        { isMainPhoto: false }
      );

      await PhotoStats.updateOne(
        { userId, photoUrl },
        { isMainPhoto: true, recommendedAsMain: true }
      );

      return { success: true, message: 'Main photo updated successfully' };

    } catch (error) {
      console.error('Error setting main photo:', error);
      return { success: false, message: 'Failed to update main photo' };
    }
  }

  // Private helper methods

  private async updatePhotoStats(userId: string, photoUrl: string): Promise<void> {
    try {
      const now = new Date();
      const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      // Get view counts
      const totalViews = await PhotoView.countDocuments({ photoOwnerId: userId, photoUrl });
      const uniqueViews = await PhotoView.distinct('viewerId', { photoOwnerId: userId, photoUrl }).then(viewers => viewers.length);
      const viewsLast7Days = await PhotoView.countDocuments({ 
        photoOwnerId: userId, 
        photoUrl, 
        viewedAt: { $gte: last7Days } 
      });

      // Get average view duration
      const viewDurations = await PhotoView.find({ 
        photoOwnerId: userId, 
        photoUrl, 
        viewDuration: { $exists: true, $gt: 0 } 
      }).select('viewDuration');
      
      const averageViewDuration = viewDurations.length > 0 
        ? viewDurations.reduce((sum, v) => sum + (v.viewDuration || 0), 0) / viewDurations.length 
        : 0;

      // Get compliment counts
      const complimentsReceived = await PhotoCompliment.countDocuments({ photoOwnerId: userId, photoUrl });
      const complimentsAccepted = await PhotoCompliment.countDocuments({ 
        photoOwnerId: userId, 
        photoUrl, 
        status: 'accepted' 
      });

      // Get matches from photo
      const matchesFromPhoto = await PhotoCompliment.countDocuments({ 
        photoOwnerId: userId, 
        photoUrl, 
        matchCreated: true 
      });

      // Get last viewed date
      const lastView = await PhotoView.findOne({ 
        photoOwnerId: userId, 
        photoUrl 
      }).sort({ viewedAt: -1 });

      // Update or create stats
      await PhotoStats.updateOne(
        { userId, photoUrl },
        {
          $set: {
            totalViews,
            uniqueViews,
            averageViewDuration,
            complimentsReceived,
            complimentsAccepted,
            matchesFromPhoto,
            lastViewedAt: lastView?.viewedAt
          }
        },
        { upsert: true }
      );

    } catch (error) {
      console.error('Error updating photo stats:', error);
    }
  }

  private async getPhotoStats(userId: string, photoUrl: string): Promise<PhotoAnalytics> {
    const stats = await PhotoStats.findOne({ userId, photoUrl });
    
    if (!stats) {
      // Create initial stats if not exists
      await this.updatePhotoStats(userId, photoUrl);
      return this.getPhotoStats(userId, photoUrl);
    }

    // Get recent view counts
    const now = new Date();
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const viewsLast7Days = await PhotoView.countDocuments({ 
      photoOwnerId: userId, 
      photoUrl, 
      viewedAt: { $gte: last7Days } 
    });

    const viewsLast30Days = await PhotoView.countDocuments({ 
      photoOwnerId: userId, 
      photoUrl, 
      viewedAt: { $gte: last30Days } 
    });

    return {
      photoUrl: stats.photoUrl,
      totalViews: stats.totalViews,
      uniqueViews: stats.uniqueViews,
      averageViewDuration: stats.averageViewDuration,
      complimentsReceived: stats.complimentsReceived,
      complimentsAccepted: stats.complimentsAccepted,
      matchesFromPhoto: stats.matchesFromPhoto,
      isMainPhoto: stats.isMainPhoto,
      recommendedAsMain: stats.recommendedAsMain,
      lastViewedAt: stats.lastViewedAt,
      viewsLast7Days,
      viewsLast30Days
    };
  }

  private calculatePhotoScore(analytics: PhotoAnalytics): number {
    // Weighted scoring algorithm
    const viewScore = analytics.uniqueViews * 1.0;
    const durationScore = analytics.averageViewDuration * 0.5;
    const complimentScore = analytics.complimentsReceived * 3.0;
    const matchScore = analytics.matchesFromPhoto * 10.0;
    const recentScore = analytics.viewsLast7Days * 2.0;

    return viewScore + durationScore + complimentScore + matchScore + recentScore;
  }

  private generateRecommendationReason(bestPhoto: PhotoAnalytics, currentPhoto?: PhotoAnalytics): string {
    const reasons = [];

    if (bestPhoto.uniqueViews > (currentPhoto?.uniqueViews || 0)) {
      reasons.push(`${bestPhoto.uniqueViews} unique views`);
    }

    if (bestPhoto.complimentsReceived > (currentPhoto?.complimentsReceived || 0)) {
      reasons.push(`${bestPhoto.complimentsReceived} compliments`);
    }

    if (bestPhoto.matchesFromPhoto > (currentPhoto?.matchesFromPhoto || 0)) {
      reasons.push(`${bestPhoto.matchesFromPhoto} matches created`);
    }

    if (bestPhoto.viewsLast7Days > (currentPhoto?.viewsLast7Days || 0)) {
      reasons.push('trending this week');
    }

    return reasons.length > 0 
      ? `This photo performs better with ${reasons.join(', ')}`
      : 'This photo has better overall engagement';
  }

  private calculateTrend(analytics: PhotoAnalytics): 'increasing' | 'stable' | 'decreasing' {
    const recentViews = analytics.viewsLast7Days;
    const olderViews = analytics.viewsLast30Days - analytics.viewsLast7Days;
    const weeklyAverage = olderViews / 3; // 3 weeks of older data

    if (recentViews > weeklyAverage * 1.2) return 'increasing';
    if (recentViews < weeklyAverage * 0.8) return 'decreasing';
    return 'stable';
  }

  private async createMatchFromCompliment(compliment: IPhotoCompliment): Promise<boolean> {
    try {
      // Import Match model dynamically to avoid circular dependencies
      const Match = mongoose.model('Match');
      
      // Check if match already exists
      const existingMatch = await Match.findOne({
        $or: [
          { user1: compliment.senderId, user2: compliment.photoOwnerId },
          { user1: compliment.photoOwnerId, user2: compliment.senderId }
        ]
      });

      if (existingMatch) {
        return false; // Match already exists
      }

      // Create new match
      await Match.create({
        user1: compliment.senderId,
        user2: compliment.photoOwnerId,
        matchedAt: new Date(),
        source: 'photo_compliment',
        mode: compliment.mode
      });

      return true;

    } catch (error) {
      console.error('Error creating match from compliment:', error);
      return false;
    }
  }
}

export default new PhotoAnalyticsService();