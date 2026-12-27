import mongoose from 'mongoose';
import User from '../../../models/User';
import { NotificationPriorityService } from '../notificationPriorityService';

export interface UserEngagementProfile {
  userId: string;
  lastActive: Date;
  averageSessionDuration: number;
  preferredNotificationTimes: number[]; // Hours of day (0-23)
  preferredNotificationTypes?: string[];
  engagementScore: number; // 0-100
  responseRate: number; // 0-100
  inactivityStreak?: number; // Days inactive
  lastReEngagementSent?: Date;
  reEngagementHistory?: ReEngagementAttempt[];
  totalReEngagementsSent: number;
  successfulReEngagements: number;
  lastSuccessfulReEngagement?: Date;
}

export interface ReEngagementAttempt {
  sentAt: Date;
  type: string;
  message: string;
  wasSuccessful: boolean;
  userReturnedAt?: Date;
  responseTime?: number; // Hours until user returned
}

export interface ReEngagementCampaign {
  name: string;
  targetAudience: {
    inactivityDays: { min: number; max: number };
    engagementScore: { min: number; max: number };
    lastCampaignDays?: number; // Days since last campaign
  };
  messages: ReEngagementMessage[];
  schedule: {
    intervals: number[]; // Days after inactivity to send each message
    maxAttempts: number;
    respectQuietHours: boolean;
  };
  abTestVariants?: ABTestVariant[];
}

export interface ReEngagementMessage {
  title: string;
  body: string;
  data?: any;
  priority: 'low' | 'medium' | 'high';
  personalizable: boolean;
  triggers: string[]; // What user data to use for personalization
}

export interface ABTestVariant {
  name: string;
  weight: number; // 0-100, percentage of users to receive this variant
  message: ReEngagementMessage;
}

export class ReEngagementNotificationService {
  private static readonly DEFAULT_INACTIVITY_THRESHOLD = 3; // Days
  private static readonly MAX_REENGAGEMENT_ATTEMPTS = 5;
  private static readonly MIN_INTERVAL_BETWEEN_CAMPAIGNS = 7; // Days

  // Pre-defined re-engagement campaigns
  private static readonly CAMPAIGNS: ReEngagementCampaign[] = [
    {
      name: 'early_inactivity',
      targetAudience: {
        inactivityDays: { min: 3, max: 7 },
        engagementScore: { min: 50, max: 100 }
      },
      messages: [
        {
          title: "We miss you! 💕",
          body: "Your matches are waiting for you",
          priority: 'medium',
          personalizable: true,
          triggers: ['unreadMessages', 'newMatches']
        }
      ],
      schedule: {
        intervals: [3],
        maxAttempts: 1,
        respectQuietHours: true
      },
      abTestVariants: [
        {
          name: 'casual_tone',
          weight: 50,
          message: {
            title: "Hey there! 👋",
            body: "Someone special might be waiting for you",
            priority: 'medium',
            personalizable: true,
            triggers: ['newMatches']
          }
        },
        {
          name: 'urgent_tone',
          weight: 50,
          message: {
            title: "Don't miss out! ⏰",
            body: "Your perfect match could be one swipe away",
            priority: 'high',
            personalizable: true,
            triggers: ['compatibleMatches']
          }
        }
      ]
    },
    {
      name: 'moderate_inactivity',
      targetAudience: {
        inactivityDays: { min: 7, max: 14 },
        engagementScore: { min: 30, max: 100 },
        lastCampaignDays: 7
      },
      messages: [
        {
          title: "New people nearby! 🌟",
          body: "5 new profiles match your preferences",
          priority: 'medium',
          personalizable: true,
          triggers: ['newProfiles', 'location']
        }
      ],
      schedule: {
        intervals: [7, 10],
        maxAttempts: 2,
        respectQuietHours: true
      }
    },
    {
      name: 'long_term_inactive',
      targetAudience: {
        inactivityDays: { min: 14, max: 30 },
        engagementScore: { min: 0, max: 100 },
        lastCampaignDays: 14
      },
      messages: [
        {
          title: "Come back for a special surprise! 🎁",
          body: "We've improved the app just for you",
          priority: 'high',
          personalizable: true,
          triggers: ['improvements', 'specialOffer']
        }
      ],
      schedule: {
        intervals: [14, 21, 28],
        maxAttempts: 3,
        respectQuietHours: true
      }
    },
    {
      name: 'win_back',
      targetAudience: {
        inactivityDays: { min: 30, max: 90 },
        engagementScore: { min: 0, max: 50 },
        lastCampaignDays: 30
      },
      messages: [
        {
          title: "We want you back! 💔",
          body: "Here's what you've been missing...",
          priority: 'high',
          personalizable: true,
          triggers: ['missedConnections', 'appUpdates']
        }
      ],
      schedule: {
        intervals: [30, 45, 60],
        maxAttempts: 3,
        respectQuietHours: false
      }
    }
  ];

  /**
   * Initialize re-engagement system and schedule periodic checks
   */
  static initialize() {
    console.log('Initializing re-engagement notification service...');

    // Run re-engagement analysis every 6 hours
    setInterval(async () => {
      try {
        await this.processReEngagementCampaigns();
      } catch (error) {
        console.error('Error processing re-engagement campaigns:', error);
      }
    }, 6 * 60 * 60 * 1000); // 6 hours

    // Run daily cleanup
    setInterval(async () => {
      try {
        await this.cleanupOldEngagementData();
      } catch (error) {
        console.error('Error cleaning up engagement data:', error);
      }
    }, 24 * 60 * 60 * 1000); // 24 hours

    console.log('Re-engagement notification service initialized');
  }

  /**
   * Process all re-engagement campaigns
   */
  static async processReEngagementCampaigns() {
    console.log('Processing re-engagement campaigns...');

    for (const campaign of this.CAMPAIGNS) {
      try {
        await this.processCampaign(campaign);
      } catch (error) {
        console.error(`Error processing campaign ${campaign.name}:`, error);
      }
    }

    console.log('Re-engagement campaigns processing completed');
  }

  /**
   * Process a specific re-engagement campaign
   */
  private static async processCampaign(campaign: ReEngagementCampaign) {
    try {
      // Find users matching the campaign criteria
      const targetUsers = await this.findTargetUsers(campaign.targetAudience);

      console.log(`Campaign ${campaign.name}: Found ${targetUsers.length} target users`);

      for (const user of targetUsers) {
        try {
          const engagementProfile = await this.getUserEngagementProfile(user._id.toString());

          // Check if user should receive a message based on campaign schedule
          const shouldSend = this.shouldSendReEngagementMessage(engagementProfile, campaign);

          if (shouldSend) {
            await this.sendReEngagementMessage(user, campaign, engagementProfile);
          }
        } catch (error) {
          console.error(`Error processing user ${user._id} for campaign ${campaign.name}:`, error);
        }
      }
    } catch (error) {
      console.error(`Error in campaign ${campaign.name}:`, error);
    }
  }

  /**
   * Find users matching campaign target audience criteria
   */
  private static async findTargetUsers(criteria: ReEngagementCampaign['targetAudience']) {
    try {
      // Check if MongoDB is connected
      if (mongoose.connection.readyState !== 1) {
        console.log('MongoDB not connected, skipping user query');
        return [];
      }

      // User model is already imported at the top

      const minInactiveDate = new Date();
      minInactiveDate.setDate(minInactiveDate.getDate() - criteria.inactivityDays.max);

      const maxInactiveDate = new Date();
      maxInactiveDate.setDate(maxInactiveDate.getDate() - criteria.inactivityDays.min);

      const query: any = {
        isActive: true,
        lastActive: {
          $gte: minInactiveDate,
          $lte: maxInactiveDate
        }
      };

      // Add last campaign filter if specified
      if (criteria.lastCampaignDays) {
        const lastCampaignDate = new Date();
        lastCampaignDate.setDate(lastCampaignDate.getDate() - criteria.lastCampaignDays);

        query.$or = [
          { 'engagementProfile.lastReEngagementSent': { $exists: false } },
          { 'engagementProfile.lastReEngagementSent': { $lt: lastCampaignDate } }
        ];
      }

      return await User.find(query)
        .select('_id name lastActive engagementProfile')
        .limit(1000) // Process in batches
        .maxTimeMS(10000); // 10 second query timeout
    } catch (error) {
      console.error('Error finding target users:', error);
      
      // If it's a connection error, log more details
      if (error instanceof Error && error.name === 'MongoServerSelectionError') {
        console.error('MongoDB server selection failed. Check your connection and cluster status.');
      }
      
      return [];
    }
  }

  /**
   * Get or create user engagement profile
   */
  static async getUserEngagementProfile(userId: string): Promise<UserEngagementProfile> {
    try {
      const user = await User.findById(userId);

      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // If engagement profile exists, return it
      if (user?.engagementProfile) {
        return user.engagementProfile;
      }

      // Create new engagement profile
      const profile = await this.createEngagementProfile(userId);

      // Save to user document
      await User.findByIdAndUpdate(userId, {
        engagementProfile: profile
      });

      return profile;
    } catch (error) {
      console.error('Error getting user engagement profile:', error);
      throw error;
    }
  }

  /**
   * Create engagement profile for a user
   */
  private static async createEngagementProfile(userId: string): Promise<UserEngagementProfile> {
    try {
      const Match = mongoose.model('Match');
      const Chat = mongoose.model('Chat');

      const user = await User.findById(userId);
      if (!user) {
        throw new Error(`User ${userId} not found`);
      }

      // Calculate engagement metrics
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Get user activity data
      const recentMatches = await Match.find({
        $or: [{ userId }, { targetUserId: userId }],
        createdAt: { $gte: thirtyDaysAgo }
      });

      const recentChats = await Chat.find({
        participants: userId,
        updatedAt: { $gte: thirtyDaysAgo }
      });

      // Calculate metrics
      const daysSinceLastActive = Math.floor(
        (Date.now() - (user.lastActive?.getTime() || Date.now())) / (24 * 60 * 60 * 1000)
      );

      const engagementScore = Math.max(0, 100 - (daysSinceLastActive * 5));
      const responseRate = recentChats.length > 0 ?
        (recentChats.filter(chat => chat.messages?.length > 0).length / recentChats.length) * 100 : 50;

      // Determine preferred notification times based on activity patterns
      const preferredTimes = this.calculatePreferredNotificationTimes(user);

      const profile: UserEngagementProfile = {
        userId,
        lastActive: user.lastActive || new Date(),
        averageSessionDuration: 15, // Default 15 minutes
        preferredNotificationTimes: preferredTimes,
        engagementScore,
        responseRate,
        preferredNotificationTypes: ['new_match', 'someone_liked_you', 'new_message'],
        inactivityStreak: daysSinceLastActive,
        lastReEngagementSent: new Date(0), // Never sent
        reEngagementHistory: [],
        totalReEngagementsSent: 0,
        successfulReEngagements: 0
      };

      return profile;
    } catch (error) {
      console.error('Error creating engagement profile:', error);
      throw error;
    }
  }

  /**
   * Calculate preferred notification times based on user activity
   */
  private static calculatePreferredNotificationTimes(user: any): number[] {
    // Default to common engagement times if no data
    const defaultTimes = [9, 12, 18, 20]; // 9 AM, 12 PM, 6 PM, 8 PM

    // In a real implementation, this would analyze user's historical activity
    // For now, return default times
    return defaultTimes;
  }

  /**
   * Check if user should receive a re-engagement message
   */
  private static shouldSendReEngagementMessage(
    profile: UserEngagementProfile,
    campaign: ReEngagementCampaign
  ): boolean {
    // Check if user has exceeded max attempts for this campaign
    const campaignAttempts = (profile.reEngagementHistory || []).filter(
      attempt => attempt.type.startsWith(campaign.name)
    ).length;

    if (campaignAttempts >= campaign.schedule.maxAttempts) {
      return false;
    }

    // Check if enough time has passed since last re-engagement
    const daysSinceLastReEngagement = Math.floor(
      (Date.now() - (profile.lastReEngagementSent?.getTime() || 0)) / (24 * 60 * 60 * 1000)
    );

    const requiredInterval = campaign.schedule.intervals[campaignAttempts] ||
      campaign.schedule.intervals[campaign.schedule.intervals.length - 1];

    return daysSinceLastReEngagement >= requiredInterval;
  }

  /**
   * Send re-engagement message to user
   */
  private static async sendReEngagementMessage(
    user: any,
    campaign: ReEngagementCampaign,
    profile: UserEngagementProfile
  ) {
    try {
      // Select message variant (A/B testing)
      const message = this.selectMessageVariant(campaign);

      // Personalize the message
      const personalizedMessage = await this.personalizeMessage(message, user, profile);

      // Check if it's a good time to send (preferred hours)
      const currentHour = new Date().getHours();
      const isPreferredTime = profile.preferredNotificationTimes.includes(currentHour);

      // Send with priority service
      const result = await NotificationPriorityService.sendPriorityNotification({
        type: `reengagement_${campaign.name}`,
        title: personalizedMessage.title,
        body: personalizedMessage.body,
        data: {
          ...personalizedMessage.data,
          campaignName: campaign.name,
          isReEngagement: true,
          userId: user._id.toString()
        },
        priority: message.priority,
        userId: user._id.toString(),
        urgencyLevel: 'medium',
        compatibilityScore: profile.engagementScore,
        batchable: false,
        quietHoursOverride: !campaign.schedule.respectQuietHours
      }, {
        respectQuietHours: campaign.schedule.respectQuietHours && !isPreferredTime,
        batchSimilar: false
      });

      // Record the attempt
      const attempt: ReEngagementAttempt = {
        sentAt: new Date(),
        type: `${campaign.name}_${(profile.reEngagementHistory || []).length + 1}`,
        message: personalizedMessage.title,
        wasSuccessful: result.success > 0
      };

      // Update user engagement profile
      if (!profile.reEngagementHistory) {
        profile.reEngagementHistory = [];
      }
      profile.reEngagementHistory.push(attempt);
      profile.lastReEngagementSent = new Date();

      await User.findByIdAndUpdate(user._id, {
        engagementProfile: profile
      });

      console.log(`Re-engagement message sent to user ${user._id}: ${personalizedMessage.title}`);

      return result;
    } catch (error) {
      console.error(`Error sending re-engagement message to user ${user._id}:`, error);
      throw error;
    }
  }

  /**
   * Select message variant for A/B testing
   */
  private static selectMessageVariant(campaign: ReEngagementCampaign): ReEngagementMessage {
    if (!campaign.abTestVariants || campaign.abTestVariants.length === 0) {
      return campaign.messages[0];
    }

    // Simple random selection based on weights
    const random = Math.random() * 100;
    let cumulativeWeight = 0;

    for (const variant of campaign.abTestVariants) {
      cumulativeWeight += variant.weight;
      if (random <= cumulativeWeight) {
        return variant.message;
      }
    }

    // Fallback to first variant
    return campaign.abTestVariants[0].message;
  }

  /**
   * Personalize message based on user data and triggers
   */
  private static async personalizeMessage(
    message: ReEngagementMessage,
    user: any,
    profile: UserEngagementProfile
  ) {
    try {
      if (!message.personalizable) {
        return {
          title: message.title,
          body: message.body,
          data: message.data || {}
        };
      }

      let personalizedTitle = message.title;
      let personalizedBody = message.body;
      const personalizedData = { ...(message.data || {}) };

      // Get personalization data based on triggers
      const personalizationData = await this.getPersonalizationData(user._id.toString(), message.triggers);

      // Replace placeholders in title and body
      for (const [key, value] of Object.entries(personalizationData)) {
        const placeholder = `{${key}}`;
        personalizedTitle = personalizedTitle.replace(placeholder, value as string);
        personalizedBody = personalizedBody.replace(placeholder, value as string);
      }

      // Add personalization data to notification data
      personalizedData.personalization = personalizationData;

      return {
        title: personalizedTitle,
        body: personalizedBody,
        data: personalizedData
      };
    } catch (error) {
      console.error('Error personalizing message:', error);
      // Return original message if personalization fails
      return {
        title: message.title,
        body: message.body,
        data: message.data || {}
      };
    }
  }

  /**
   * Get personalization data based on triggers
   */
  private static async getPersonalizationData(userId: string, triggers: string[]) {
    try {
      const data: { [key: string]: any } = {};
      const Match = mongoose.model('Match');
      const Chat = mongoose.model('Chat');

      for (const trigger of triggers) {
        switch (trigger) {
          case 'unreadMessages':
            const unreadChats = await Chat.find({
              participants: userId,
              'messages.status': { $ne: 'seen' }
            });
            data.unreadCount = unreadChats.length;
            break;

          case 'newMatches':
            const recentMatches = await Match.find({
              $or: [{ userId }, { targetUserId: userId }],
              isMatch: true,
              createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
            });
            data.newMatchCount = recentMatches.length;
            break;

          case 'newProfiles':
            // Simulate new profiles count
            data.newProfileCount = Math.floor(Math.random() * 10) + 1;
            break;

          case 'location':
            const user = await User.findById(userId).select('location');
            data.location = 'your area'; // Location city not available in current schema
            break;

          case 'compatibleMatches':
            // Simulate compatible matches
            data.compatibleCount = Math.floor(Math.random() * 5) + 1;
            break;

          case 'improvements':
            data.improvements = 'Better matching algorithm and new features';
            break;

          case 'specialOffer':
            data.offer = 'Free premium features for 7 days';
            break;

          case 'missedConnections':
            data.missedCount = Math.floor(Math.random() * 3) + 1;
            break;

          case 'appUpdates':
            data.updates = 'New chat features and improved recommendations';
            break;
        }
      }

      return data;
    } catch (error) {
      console.error('Error getting personalization data:', error);
      return {};
    }
  }

  /**
   * Track user return after re-engagement message
   */
  static async trackUserReturn(userId: string) {
    try {
      const user = await User.findById(userId);

      if (!user?.engagementProfile) {
        return;
      }

      const profile = user.engagementProfile!;
      const now = new Date();

      // Find the most recent re-engagement attempt
      const recentAttempt = (profile.reEngagementHistory || [])
        .filter((attempt) => !attempt.wasSuccessful)
        .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())[0];

      if (recentAttempt) {
        // Calculate response time
        const responseTime = (now.getTime() - recentAttempt.sentAt.getTime()) / (60 * 60 * 1000); // Hours

        // Update the attempt as successful
        recentAttempt.wasSuccessful = true;
        recentAttempt.userReturnedAt = now;
        recentAttempt.responseTime = responseTime;

        // Update engagement score
        profile.engagementScore = Math.min(100, profile.engagementScore + 10);
        profile.inactivityStreak = 0;

        await User.findByIdAndUpdate(userId, {
          engagementProfile: profile
        });

        console.log(`User ${userId} returned after re-engagement message (${responseTime.toFixed(1)} hours)`);
      }
    } catch (error) {
      console.error('Error tracking user return:', error);
    }
  }

  /**
   * Get re-engagement campaign performance analytics
   */
  static async getCampaignAnalytics(campaignName?: string, days: number = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const matchQuery: any = {
        'engagementProfile.reEngagementHistory': { $exists: true, $ne: [] }
      };

      const users = await User.find(matchQuery).select('engagementProfile');

      const analytics = {
        totalCampaigns: 0,
        totalSent: 0,
        totalSuccessful: 0,
        averageResponseTime: 0,
        campaignBreakdown: {} as { [key: string]: any }
      };

      let totalResponseTime = 0;
      let successfulWithResponseTime = 0;

      for (const user of users) {
        const history = user.engagementProfile?.reEngagementHistory || [];

        for (const attempt of history) {
          if (attempt.sentAt >= startDate) {
            const campaignType = attempt.type?.split('_')[0] || 'unknown';

            if (!campaignName || campaignType === campaignName) {
              analytics.totalSent++;

              if (!analytics.campaignBreakdown[campaignType]) {
                analytics.campaignBreakdown[campaignType] = {
                  sent: 0,
                  successful: 0,
                  averageResponseTime: 0
                };
              }

              analytics.campaignBreakdown[campaignType].sent++;

              if (attempt.wasSuccessful) {
                analytics.totalSuccessful++;
                analytics.campaignBreakdown[campaignType].successful++;

                if (attempt.responseTime) {
                  totalResponseTime += attempt.responseTime;
                  successfulWithResponseTime++;
                }
              }
            }
          }
        }
      }

      analytics.averageResponseTime = successfulWithResponseTime > 0
        ? totalResponseTime / successfulWithResponseTime
        : 0;

      // Calculate campaign-specific averages
      for (const campaign of Object.values(analytics.campaignBreakdown)) {
        const campaignData = campaign as any;
        campaignData.successRate = campaignData.sent > 0
          ? (campaignData.successful / campaignData.sent) * 100
          : 0;
      }

      return {
        ...analytics,
        successRate: analytics.totalSent > 0
          ? (analytics.totalSuccessful / analytics.totalSent) * 100
          : 0,
        period: { startDate, endDate: new Date(), days }
      };
    } catch (error) {
      console.error('Error getting campaign analytics:', error);
      throw error;
    }
  }

  /**
   * Clean up old engagement data
   */
  private static async cleanupOldEngagementData() {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 90); // Keep 90 days of history

      const result = await User.updateMany(
        { 'engagementProfile.reEngagementHistory': { $exists: true } },
        {
          $pull: {
            'engagementProfile.reEngagementHistory': {
              sentAt: { $lt: cutoffDate }
            }
          }
        }
      );

      console.log(`Cleaned up old engagement data for ${result.modifiedCount} users`);
    } catch (error) {
      console.error('Error cleaning up old engagement data:', error);
    }
  }

  /**
   * Manual trigger for testing campaigns
   */
  static async triggerCampaign(campaignName: string, userId?: string) {
    try {
      const campaign = this.CAMPAIGNS.find(c => c.name === campaignName);
      if (!campaign) {
        throw new Error(`Campaign ${campaignName} not found`);
      }

      if (userId) {
        // Send to specific user
        const user = await User.findById(userId);
        if (!user) {
          throw new Error(`User ${userId} not found`);
        }

        const profile = await this.getUserEngagementProfile(userId);
        return await this.sendReEngagementMessage(user, campaign, profile);
      } else {
        // Process entire campaign
        return await this.processCampaign(campaign);
      }
    } catch (error) {
      console.error('Error triggering campaign:', error);
      throw error;
    }
  }
}