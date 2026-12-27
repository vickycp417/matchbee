import { NinjaProfile } from '../../models/NinjaProfile';
import UserProfileReveal from '../../models/UserProfileReveal';
import mongoose from 'mongoose';

/**
 * Helper services for mode-specific data transformations
 * These are used to enhance unified endpoints with mode-specific features
 * without changing the core matching logic
 */

export class NinjaProfileTransformer {
  /**
   * Transform user data to anonymous ninja format
   * Extracts the unique ninja features from ninjaService.getAnonymousProfiles
   */
  static anonymizeProfile(user: any, ninjaProfile: any) {
    if (!ninjaProfile) {
      // Return minimal anonymous data if no ninja profile exists
      return {
        _id: user._id,
        userId: user._id,
        anonymousName: `Anonymous ${user._id.toString().slice(-4)}`,
        ageRange: user.dateOfBirth ? this.getAgeRange(user.dateOfBirth) : 'Unknown',
        cityOnly: user.location?.city || 'Unknown',
        shortIntro: 'No introduction available',
        voiceMessage: null,
        allowSecretMessage: false,
        createdAt: user.createdAt || new Date()
      };
    }

    return {
      _id: user._id,
      userId: user._id,
      anonymousName: ninjaProfile.anonymousName || `Anonymous ${user._id.toString().slice(-4)}`,
      ageRange: ninjaProfile.ageRange || (user.dateOfBirth ? this.getAgeRange(user.dateOfBirth) : 'Unknown'),
      cityOnly: ninjaProfile.cityOnly || user.location?.city || 'Unknown',
      shortIntro: ninjaProfile.shortIntro || 'No introduction available',
      voiceMessage: ninjaProfile.voiceMessage || null,
      allowSecretMessage: ninjaProfile.allowSecretMessage || false,
      createdAt: ninjaProfile.createdAt || user.createdAt || new Date(),
      // Include AI score and match reasons from unified service
      aiScore: user.aiScore || 0,
      matchReasons: user.matchReasons || []
    };
  }

  /**
   * Transform ninja matches with reveal status
   * Extracts the unique ninja features from ninjaService.getNinjaMatches
   */
  static transformNinjaMatch(match: any, currentUserId: string) {
    const isCurrentUser = match.userId._id.toString() === currentUserId;
    const otherUser = isCurrentUser ? match.targetUserId : match.userId;
    const isRevealed = match.revealStatus === 'revealed';

    return {
      _id: match._id,
      isRevealed,
      revealDeadline: match.revealDeadline,
      revealStatus: match.revealStatus,
      createdAt: match.createdAt,
      // Show real profile only if revealed
      otherUser: isRevealed ? otherUser : null,
      // Show anonymous data if not revealed
      anonymousData: !isRevealed ? {
        anonymousName: 'Mystery Match',
        message: 'Waiting for reveal decision...'
      } : null
    };
  }

  /**
   * Transform ninja chat with reveal status
   * Extracts the unique ninja features from ninjaService.getNinjaChats
   */
  static async transformNinjaChat(chat: any, currentUserId: string) {
    const otherParticipant = chat.participants.find((p: any) => p._id.toString() !== currentUserId);
    const otherUserId = otherParticipant?._id.toString();

    // Check if profiles are revealed between these users
    try {
      const UserProfileReveal = (await import('../../models/UserProfileReveal')).default;
      const { NinjaProfile } = await import('../../models/NinjaProfile');

      const reveal = await UserProfileReveal.findBetweenUsers(currentUserId, otherUserId || '', 'ninja');
      const isRevealed = !!(reveal && reveal.revealStatus === 'revealed');

      let participantInfo;
      if (isRevealed) {
        // Show real participant info
        participantInfo = otherParticipant;
      } else {
        // Show anonymous info
        const otherNinjaProfile = await NinjaProfile.findOne({
          userId: otherUserId,
          isActive: true
        });
        participantInfo = {
          _id: otherUserId,
          name: otherNinjaProfile?.anonymousName || 'Mystery Match',
          profilePictures: [] // No pictures until revealed
        };
      }

      return {
        _id: chat._id,
        matchId: chat.matchId,
        isRevealed: isRevealed,
        anonymousChat: chat.anonymousChat,
        revealedChat: chat.revealedChat,
        participant: participantInfo,
        lastMessage: chat.lastMessage,
        updatedAt: chat.updatedAt
      };
    } catch (error) {
      console.warn('Failed to transform ninja chat, using basic format:', error);
      return {
        _id: chat._id,
        matchId: chat.matchId,
        isRevealed: false,
        participant: {
          _id: otherUserId,
          name: 'Mystery Match',
          profilePictures: []
        },
        lastMessage: chat.lastMessage,
        updatedAt: chat.updatedAt
      };
    }
  }

  /**
   * Convert exact age to age range for privacy
   */
  private static getAgeRange(dateOfBirth: Date): string {
    const age = Math.floor((new Date().getTime() - new Date(dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000));

    if (age < 25) return '18-24';
    if (age < 30) return '25-29';
    if (age < 35) return '30-34';
    if (age < 40) return '35-39';
    if (age < 45) return '40-44';
    if (age < 50) return '45-49';
    return '50+';
  }
}

export class RoamCompatibilityCalculator {
  /**
   * Calculate activity compatibility and shared activities
   * Extracts the unique roam features from roamService.getActivityCompanions
   */
  static enhanceWithActivityData(user: any, roamProfile: any, currentUserRoamProfile: any) {
    if (!roamProfile) {
      // Return basic activity data if no roam profile exists
      return {
        ...user,
        activityPreferences: [],
        availabilityCalendar: {},
        justFriends: true,
        groupActivities: false,
        travelCompanion: false,
        activityRadius: 25,
        socialEnergyLevel: 'moderate',
        groupSize: 'any',
        currentlyAvailable: false,
        availabilityStatus: '',
        sharedActivities: [],
        activityCompatibility: 0,
        compatibilityBreakdown: {
          activityCompatibility: 0,
          scheduleCompatibility: 0,
          energyCompatibility: 0,
          locationCompatibility: 0
        }
      };
    }

    // Calculate shared activities
    const currentUserActivities = currentUserRoamProfile?.activityPreferences || [];
    const targetUserActivities = roamProfile.activityPreferences || [];
    const sharedActivities = currentUserActivities.filter((activity: string) =>
      targetUserActivities.includes(activity)
    );

    // Calculate activity compatibility percentage
    const activityCompatibility = currentUserActivities.length > 0
      ? Math.round((sharedActivities.length / currentUserActivities.length) * 100)
      : 0;

    // Calculate comprehensive compatibility
    const compatibilityBreakdown = this.calculateDetailedCompatibility(
      currentUserRoamProfile,
      roamProfile,
      user.distance || 0,
      sharedActivities
    );

    return {
      ...user,
      // Roam profile data
      activityPreferences: roamProfile.activityPreferences || [],
      availabilityCalendar: roamProfile.availabilityCalendar || {},
      justFriends: roamProfile.justFriends ?? true,
      groupActivities: roamProfile.groupActivities ?? false,
      travelCompanion: roamProfile.travelCompanion ?? false,
      activityRadius: roamProfile.activityRadius || 25,
      socialEnergyLevel: roamProfile.socialEnergyLevel || 'moderate',
      groupSize: roamProfile.groupSize || 'any',
      currentlyAvailable: roamProfile.currentlyAvailable ?? false,
      availabilityStatus: roamProfile.availabilityStatus || '',

      // Enhanced compatibility data
      sharedActivities,
      activityCompatibility,
      compatibilityBreakdown,
      scheduleCompatibility: compatibilityBreakdown.scheduleCompatibility,
      energyCompatibility: compatibilityBreakdown.energyCompatibility,
      locationCompatibility: compatibilityBreakdown.locationCompatibility
    };
  }

  /**
   * Calculate detailed compatibility breakdown
   * Replicates the logic from roamService.calculateRoamCompatibility
   */
  private static calculateDetailedCompatibility(
    currentUserProfile: any,
    targetUserProfile: any,
    distance: number = 0,
    sharedActivities: string[] = []
  ) {
    // Activity compatibility
    const activityCompatibility = currentUserProfile?.activityPreferences?.length > 0
      ? Math.round((sharedActivities.length / currentUserProfile.activityPreferences.length) * 100)
      : 0;

    // Schedule compatibility (simplified)
    let scheduleCompatibility = 50; // Default moderate compatibility
    if (currentUserProfile?.availabilityCalendar && targetUserProfile?.availabilityCalendar) {
      // This would need more complex logic to compare actual schedules
      scheduleCompatibility = 75; // Assume good compatibility if both have calendars
    }

    // Energy level compatibility
    let energyCompatibility = 50;
    if (currentUserProfile?.socialEnergyLevel && targetUserProfile?.socialEnergyLevel) {
      const energyLevels = ['low', 'moderate', 'high'];
      const currentIndex = energyLevels.indexOf(currentUserProfile.socialEnergyLevel);
      const targetIndex = energyLevels.indexOf(targetUserProfile.socialEnergyLevel);
      const difference = Math.abs(currentIndex - targetIndex);
      energyCompatibility = Math.max(0, 100 - (difference * 25));
    }

    // Location compatibility based on distance
    let locationCompatibility = 100;
    if (distance > 0) {
      if (distance <= 5) locationCompatibility = 100;
      else if (distance <= 15) locationCompatibility = 80;
      else if (distance <= 30) locationCompatibility = 60;
      else if (distance <= 50) locationCompatibility = 40;
      else locationCompatibility = 20;
    }

    // Calculate overall score with weights
    const weights = {
      activity: 0.4,
      schedule: 0.2,
      energy: 0.2,
      location: 0.2
    };

    const overall = Math.round(
      (activityCompatibility * weights.activity) +
      (scheduleCompatibility * weights.schedule) +
      (energyCompatibility * weights.energy) +
      (locationCompatibility * weights.location)
    );

    return {
      overall,
      activityCompatibility,
      scheduleCompatibility,
      energyCompatibility,
      locationCompatibility
    };
  }

  /**
   * Calculate shared activities for swipe response
   */
  static calculateSwipeActivityData(currentUserRoamProfile: any, targetRoamProfile: any) {
    if (!currentUserRoamProfile || !targetRoamProfile) {
      return {
        sharedActivities: [],
        activityCompatibility: 0
      };
    }

    const currentUserActivities = currentUserRoamProfile.activityPreferences || [];
    const targetUserActivities = targetRoamProfile.activityPreferences || [];

    const sharedActivities = currentUserActivities.filter((activity: string) =>
      targetUserActivities.includes(activity)
    );

    const activityCompatibility = currentUserActivities.length > 0
      ? Math.round((sharedActivities.length / currentUserActivities.length) * 100)
      : 0;

    return {
      sharedActivities,
      activityCompatibility
    };
  }
}