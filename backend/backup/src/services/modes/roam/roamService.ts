import { RoamProfile } from '../../../models/RoamProfile';
import Match from '../../../models/Match';
import { RoamChat } from '../../../models/RoamChat';
import { IUser } from '../../../models/User';
import { ModeService } from '../modeService';
import { getRecommendedProfilesService, swipeProfileService } from '../../core/matching/matchService';
import mongoose from 'mongoose';
import { createChatRoomService } from '../../core/chat/chatService';

// Roam Service - Social Companion Finding
export class RoamService {

  // Get activity companions for matching using match service
  static async getActivityCompanions(userId: string, page = 1, limit = 10, activityFilter?: string, latitude?: number, longitude?: number) {
    try {
      // Check if user has roam mode enabled and setup completed
      const userModes = await ModeService.getUserModes(userId);
      if (!userModes.modes.roam || !userModes.setupCompleted.roam) {
        throw new Error('Roam mode not enabled or setup not completed');
      }

      // Get current user's roam profile for compatibility calculations
      const currentUserProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });
      if (!currentUserProfile) {
        throw new Error('Roam profile not found');
      }

      // Use match service to get recommended profiles for roam mode
      const matchServiceResult = await getRecommendedProfilesService({
        userId,
        latitude,
        longitude,
        limit,
        page
      }, 'roam');

      // Enhance match service results with roam-specific compatibility data
      const enhancedCompanions = await Promise.all(
        matchServiceResult.users.map(async (user: any) => {
          // Get the user's roam profile for compatibility calculations
          const targetRoamProfile = user.modeProfile;

          if (!targetRoamProfile) {
            // If no roam profile, return basic user data with minimal compatibility
            return {
              _id: user._id,
              user: {
                _id: user._id,
                name: user.name,
                profilePictures: user.profilePictures,
                age: user.age || (user.dateOfBirth ? Math.floor((new Date().getTime() - new Date(user.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : null),
                location: user.location
              },
              userId: user._id,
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
              aiScore: user.aiScore || 0,
              matchReasons: user.matchReasons || [],
              createdAt: new Date()
            };
          }

          // Calculate shared activities between current user and target
          const sharedActivities = currentUserProfile.activityPreferences.filter(activity =>
            targetRoamProfile.activityPreferences?.includes(activity)
          );

          // Calculate comprehensive compatibility score
          const compatibilityResult = this.calculateComprehensiveCompatibilityScore(
            currentUserProfile,
            targetRoamProfile,
            user.distance || 0,
            sharedActivities
          );

          // Calculate availability score boost
          const availabilityScore = targetRoamProfile.currentlyAvailable ? 100 : 0;

          // Check if availability is about to expire
          const availabilityTimeScore = targetRoamProfile.availabilityExpiration
            ? Math.max(0, 100 - ((targetRoamProfile.availabilityExpiration.getTime() - Date.now()) / (1000 * 60 * 60))) // Decrease score as expiration approaches
            : (targetRoamProfile.currentlyAvailable ? 100 : 0);

          // Calculate overall roam compatibility score with availability priority
          const roamCompatibilityScore = Math.round(
            (compatibilityResult.overall * 0.75) +  // 75% weight for comprehensive compatibility
            (availabilityScore * 0.2) +             // 20% weight for current availability
            (availabilityTimeScore * 0.05)          // 5% weight for availability urgency
          );

          return {
            _id: targetRoamProfile._id || user._id,
            user: {
              _id: user._id,
              name: user.name,
              profilePictures: user.profilePictures,
              age: user.age || (user.dateOfBirth ? Math.floor((new Date().getTime() - new Date(user.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : null),
              location: user.location
            },
            userId: user._id,
            activityPreferences: targetRoamProfile.activityPreferences || [],
            availabilityCalendar: targetRoamProfile.availabilityCalendar || {},
            justFriends: targetRoamProfile.justFriends ?? true,
            groupActivities: targetRoamProfile.groupActivities ?? false,
            travelCompanion: targetRoamProfile.travelCompanion ?? false,
            activityRadius: targetRoamProfile.activityRadius || 25,
            socialEnergyLevel: targetRoamProfile.socialEnergyLevel || 'moderate',
            groupSize: targetRoamProfile.groupSize || 'any',
            currentlyAvailable: targetRoamProfile.currentlyAvailable ?? false,
            availabilityStatus: targetRoamProfile.availabilityStatus || '',
            availabilityExpiration: targetRoamProfile.availabilityExpiration,
            availabilityUrgency: targetRoamProfile.availabilityExpiration
              ? Math.max(0, Math.round((targetRoamProfile.availabilityExpiration.getTime() - Date.now()) / (1000 * 60))) // Minutes until expiration
              : null,
            // Enhanced roam-specific data
            sharedActivities,
            compatibilityBreakdown: compatibilityResult.breakdown,
            activityCompatibility: compatibilityResult.breakdown.activityCompatibility,
            scheduleCompatibility: compatibilityResult.breakdown.scheduleCompatibility,
            energyCompatibility: compatibilityResult.breakdown.energyCompatibility,
            locationCompatibility: compatibilityResult.breakdown.locationCompatibility,
            groupSizeCompatibility: compatibilityResult.breakdown.groupSizeCompatibility,
            safetyCompatibility: compatibilityResult.breakdown.safetyCompatibility,
            skillCompatibility: compatibilityResult.breakdown.skillCompatibility,
            skillSynergies: compatibilityResult.breakdown.skillSynergies,
            sharedExpertise: compatibilityResult.breakdown.sharedExpertise,
            availabilityScore,
            availabilityTimeScore,
            roamCompatibilityScore,
            // Match service data
            aiScore: user.aiScore || 0,
            matchReasons: user.matchReasons || [],
            distance: user.distance,
            createdAt: targetRoamProfile.createdAt || new Date()
          };
        })
      );

      // Apply activity filter if provided
      let filteredCompanions = enhancedCompanions;
      if (activityFilter) {
        filteredCompanions = enhancedCompanions.filter(companion =>
          companion.activityPreferences.includes(activityFilter)
        );
      }

      // Enhanced sorting with availability priority and urgency
      filteredCompanions.sort((a, b) => {
        // First priority: currently available users
        if (a.currentlyAvailable !== b.currentlyAvailable) {
          return b.currentlyAvailable ? 1 : -1;
        }

        // Second priority: availability urgency (expiring soon gets higher priority)
        if (a.currentlyAvailable && b.currentlyAvailable) {
          const aUrgency = a.availabilityUrgency || Infinity;
          const bUrgency = b.availabilityUrgency || Infinity;

          // If both have expiration, prioritize the one expiring sooner
          if (aUrgency !== Infinity && bUrgency !== Infinity) {
            if (aUrgency !== bUrgency) {
              return aUrgency - bUrgency; // Lower minutes = higher priority
            }
          }
          // If only one has expiration, prioritize it
          else if (aUrgency !== Infinity) {
            return -1;
          }
          else if (bUrgency !== Infinity) {
            return 1;
          }
        }

        // Third priority: roam compatibility score
        if ((a.roamCompatibilityScore || 0) !== (b.roamCompatibilityScore || 0)) {
          return (b.roamCompatibilityScore || 0) - (a.roamCompatibilityScore || 0);
        }

        // Fourth priority: AI score from match service
        return (b.aiScore || 0) - (a.aiScore || 0);
      });

      return {
        companions: filteredCompanions,
        pagination: {
          page,
          limit,
          hasMore: matchServiceResult.pagination.hasMore,
          total: matchServiceResult.pagination.total
        },
        // Include match service metadata
        modeStats: matchServiceResult.modeStats,
        fatigueStatus: matchServiceResult.fatigueStatus,
        engagementStatus: matchServiceResult.engagementStatus
      };
    } catch (error) {
      console.error('Error getting activity companions:', error);
      throw error;
    }
  }

  // Swipe on activity companion
  static async companionSwipe(userId: string, targetProfileId: string, swipeType: 'like' | 'pass') {
    try {
      // Get target profile and user ID
      const targetProfile = await RoamProfile.findById(targetProfileId);
      if (!targetProfile) {
        throw new Error('Target profile not found');
      }

      const targetUserId = targetProfile.userId.toString();

      // Use match service for swipe processing with roam mode
      const swipeResult = await swipeProfileService(userId, targetUserId, swipeType, 'roam');

      // Get both profiles for roam-specific compatibility calculation
      const [currentProfile, targetRoamProfile] = await Promise.all([
        RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }),
        RoamProfile.findById(targetProfileId)
      ]);

      if (!currentProfile || !targetRoamProfile) {
        throw new Error('Profiles not found');
      }

      // Calculate shared activities and compatibility for roam-specific data
      const sharedActivities = currentProfile.activityPreferences.filter(activity =>
        targetRoamProfile.activityPreferences.includes(activity)
      );

      const activityCompatibility = Math.round(
        (sharedActivities.length / Math.max(currentProfile.activityPreferences.length, 1)) * 100
      );

      // If it's a match, enhance the match record with roam-specific data and create unified chat
      if (swipeResult.isMatch) {
        // Update the match record with roam-specific fields
        await Match.updateMany(
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId), targetUserId: new mongoose.Types.ObjectId(targetUserId) },
              { userId: new mongoose.Types.ObjectId(targetUserId), targetUserId: new mongoose.Types.ObjectId(userId) }
            ],
            mode: 'roam'
          },
          {
            activityMatch: true,
            companionType: 'activity-partner',
            activityType: sharedActivities[0] || 'general'
          }
        );

        // Get the match ID for chat creation
        const roamMatch = await Match.findOne({
          $or: [
            { userId: new mongoose.Types.ObjectId(userId), targetUserId: new mongoose.Types.ObjectId(targetUserId) },
            { userId: new mongoose.Types.ObjectId(targetUserId), targetUserId: new mongoose.Types.ObjectId(userId) }
          ],
          mode: 'roam',
          isMatch: true
        });

        if (roamMatch) {
          // Create unified chat room for roam mode (this will handle roam-specific features)
          await createChatRoomService(roamMatch._id.toString());
        }
      }

      return {
        success: true,
        isMatch: swipeResult.isMatch,
        matchId: swipeResult.isMatch ? (await Match.findOne({
          $or: [
            { userId: new mongoose.Types.ObjectId(userId), targetUserId: new mongoose.Types.ObjectId(targetUserId) },
            { userId: new mongoose.Types.ObjectId(targetUserId), targetUserId: new mongoose.Types.ObjectId(userId) }
          ],
          mode: 'roam',
          isMatch: true
        }))?._id : null,
        sharedActivities: swipeResult.isMatch ? sharedActivities : null,
        activityCompatibility: swipeResult.isMatch ? activityCompatibility : null,
        fatigueTriggered: swipeResult.fatigueTriggered,
        message: swipeResult.isMatch ? 'Activity companion found! Start planning your adventure.' : swipeResult.message
      };
    } catch (error) {
      console.error('Error processing companion swipe:', error);
      throw error;
    }
  }

  // Create activity invite
  static async createActivityInvite(userId: string, activityData: any) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });
      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Validate activity data
      if (!activityData.activity || !activityData.date || !activityData.location) {
        throw new Error('Activity, date, and location are required');
      }

      // Create activity invite (stored as a planned activity in a match)
      const activityInvite = {
        activity: activityData.activity,
        date: new Date(activityData.date),
        location: activityData.location,
        details: activityData.details || '',
        createdBy: new mongoose.Types.ObjectId(userId),
        status: 'open',
        maxParticipants: activityData.maxParticipants || 2,
        currentParticipants: [new mongoose.Types.ObjectId(userId)]
      };

      // Update user's availability status
      userProfile.currentlyAvailable = true;
      userProfile.availabilityStatus = `Looking for ${activityData.activity} buddy`;
      await userProfile.save();

      return {
        success: true,
        activityInvite,
        message: 'Activity invite created successfully'
      };
    } catch (error) {
      console.error('Error creating activity invite:', error);
      throw error;
    }
  }

  // Get available activities
  static async getAvailableActivities(userId: string, activityType?: string) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });
      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Find users with current availability and matching activity preferences
      const matchCriteria: any = {
        currentlyAvailable: true,
        userId: { $ne: new mongoose.Types.ObjectId(userId) }
      };

      if (activityType) {
        matchCriteria.activityPreferences = activityType;
      } else {
        matchCriteria.activityPreferences = {
          $in: userProfile.activityPreferences
        };
      }

      const availableActivities = await RoamProfile.find(matchCriteria)
        .populate('userId', 'name profilePictures age')
        .select('activityPreferences availabilityStatus socialEnergyLevel groupSize userId')
        .limit(20);

      return {
        success: true,
        activities: availableActivities.map(profile => ({
          _id: profile._id,
          user: profile.userId,
          availabilityStatus: profile.availabilityStatus,
          activityPreferences: profile.activityPreferences,
          socialEnergyLevel: profile.socialEnergyLevel,
          groupSize: profile.groupSize
        }))
      };
    } catch (error) {
      console.error('Error getting available activities:', error);
      throw error;
    }
  }

  // Get roam matches
  static async getRoamMatches(userId: string) {
    try {
      const matches = await Match.find({
        $and: [
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId) },
              { targetUserId: new mongoose.Types.ObjectId(userId) }
            ]
          },
          { mode: 'roam' },
          { isMatch: true }
        ]
      })
        .populate('userId', 'name profilePictures age')
        .populate('targetUserId', 'name profilePictures age')
        .sort({ createdAt: -1 });

      const processedMatches = matches.map((match: any) => {
        const isCurrentUser = match.userId._id.toString() === userId;
        const companion = isCurrentUser ? match.targetUserId : match.userId;

        return {
          _id: match._id,
          companion,
          activityType: match.activityType,
          companionType: match.companionType,
          activityMatch: match.activityMatch,
          createdAt: match.createdAt
        };
      });

      return processedMatches;
    } catch (error) {
      console.error('Error getting roam matches:', error);
      throw error;
    }
  }

  // Plan activity with companion
  static async planActivity(userId: string, matchId: string, activityData: any) {
    try {
      const roamMatch = await Match.findById(matchId);
      if (!roamMatch || roamMatch.mode !== 'roam') {
        throw new Error('Roam match not found');
      }

      // Verify user is part of this match
      if (roamMatch.userId.toString() !== userId && roamMatch.targetUserId.toString() !== userId) {
        throw new Error('Not authorized for this match');
      }

      // Update planned activity
      roamMatch.plannedActivity = {
        activity: activityData.activity,
        date: new Date(activityData.date),
        location: activityData.location,
        status: 'suggested'
      };

      await roamMatch.save();

      // Update roam chat with activity suggestion
      const roamChat = await RoamChat.findOne({ matchId: roamMatch._id });
      if (roamChat) {
        roamChat.messages.push({
          senderId: new mongoose.Types.ObjectId(userId),
          content: `Suggested activity: ${activityData.activity} at ${activityData.location}`,
          messageType: 'activity-suggestion',
          timestamp: new Date(),
          status: 'sent',
          activityData: {
            activityType: activityData.activity,
            suggestedDate: new Date(activityData.date),
            location: activityData.location,
            details: activityData.details || ''
          }
        });

        roamChat.plannedActivities.push({
          activity: activityData.activity,
          date: new Date(activityData.date),
          location: activityData.location,
          status: 'suggested',
          confirmedBy: []
        });

        await roamChat.save();
      }

      return {
        success: true,
        plannedActivity: roamMatch.plannedActivity,
        message: 'Activity planned successfully'
      };
    } catch (error) {
      console.error('Error planning activity:', error);
      throw error;
    }
  }

  // Get roam chats
  static async getRoamChats(userId: string) {
    try {
      const chats = await RoamChat.find({
        participants: new mongoose.Types.ObjectId(userId),
        isActive: true
      })
        .populate('participants', 'name profilePictures age')
        .sort({ updatedAt: -1 });

      return chats.map(chat => {
        const companion = chat.participants.find((p: any) => p._id.toString() !== userId);

        return {
          _id: chat._id,
          matchId: chat.matchId,
          companion,
          activityFocus: chat.activityFocus,
          plannedActivities: chat.plannedActivities,
          friendZoneActive: chat.friendZoneActive,
          lastMessage: chat.lastMessage,
          activitiesCompleted: chat.activitiesCompleted,
          updatedAt: chat.updatedAt
        };
      });
    } catch (error) {
      console.error('Error getting roam chats:', error);
      throw error;
    }
  }



  // Update availability status with real-time broadcasting and expiration
  static async updateAvailability(userId: string, availabilityData: any, io?: any) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });
      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Validate availability status
      if (availabilityData.status && availabilityData.status.length > 100) {
        throw new Error('Availability status must be 100 characters or less');
      }

      // Store previous availability for history
      const previousAvailability = {
        status: userProfile.availabilityStatus,
        available: userProfile.currentlyAvailable,
        timestamp: new Date(),
        expiresAt: userProfile.availabilityExpiration
      };

      // Update current availability
      userProfile.currentlyAvailable = availabilityData.available;
      userProfile.availabilityStatus = availabilityData.status || '';

      // Set expiration if provided
      if (availabilityData.expirationMinutes && availabilityData.available) {
        const expirationTime = new Date();
        expirationTime.setMinutes(expirationTime.getMinutes() + availabilityData.expirationMinutes);
        userProfile.availabilityExpiration = expirationTime;
      } else if (!availabilityData.available) {
        // Clear expiration when going offline
        userProfile.availabilityExpiration = undefined;
      }

      // Add to availability history (keep last 50 entries)
      userProfile.availabilityHistory.push(previousAvailability);
      if (userProfile.availabilityHistory.length > 50) {
        userProfile.availabilityHistory = userProfile.availabilityHistory.slice(-50);
      }

      await userProfile.save();

      // Real-time broadcasting to matched companions
      if (io) {
        await this.broadcastAvailabilityUpdate(userId, {
          userId,
          available: userProfile.currentlyAvailable,
          status: userProfile.availabilityStatus,
          expiresAt: userProfile.availabilityExpiration,
          timestamp: new Date()
        }, io);
      }

      // Schedule expiration cleanup if needed
      if (userProfile.availabilityExpiration) {
        this.scheduleAvailabilityExpiration(userId, userProfile.availabilityExpiration);
      }

      return {
        success: true,
        availability: {
          currentlyAvailable: userProfile.currentlyAvailable,
          availabilityStatus: userProfile.availabilityStatus,
          availabilityExpiration: userProfile.availabilityExpiration
        },
        message: 'Availability updated successfully'
      };
    } catch (error) {
      console.error('Error updating availability:', error);
      throw error;
    }
  }

  // Broadcast availability updates to matched companions
  private static async broadcastAvailabilityUpdate(userId: string, availabilityData: any, io: any) {
    try {
      // Find all roam matches for this user
      const matches = await Match.find({
        $and: [
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId) },
              { targetUserId: new mongoose.Types.ObjectId(userId) }
            ]
          },
          { mode: 'roam' },
          { isMatch: true }
        ]
      });

      // Get companion user IDs
      const companionIds = matches.map(match => {
        return match.userId.toString() === userId
          ? match.targetUserId.toString()
          : match.userId.toString();
      });

      // Broadcast to each companion
      companionIds.forEach(companionId => {
        io.to(`user_${companionId}`).emit('roam_availability_update', availabilityData);
      });

      // Also broadcast to roam discovery rooms (users currently browsing companions)
      io.to('roam_discovery').emit('companion_availability_update', availabilityData);

    } catch (error) {
      console.error('Error broadcasting availability update:', error);
    }
  }

  // Schedule availability expiration cleanup
  private static scheduleAvailabilityExpiration(userId: string, expirationTime: Date) {
    const timeUntilExpiration = expirationTime.getTime() - Date.now();

    if (timeUntilExpiration > 0) {
      setTimeout(async () => {
        try {
          const userProfile = await RoamProfile.findOne({
            userId: new mongoose.Types.ObjectId(userId)
          });

          if (userProfile && userProfile.availabilityExpiration &&
            userProfile.availabilityExpiration.getTime() <= Date.now()) {
            // Expire the availability
            userProfile.currentlyAvailable = false;
            userProfile.availabilityStatus = '';
            userProfile.availabilityExpiration = undefined;

            // Add to history
            userProfile.availabilityHistory.push({
              status: 'Availability expired',
              available: false,
              timestamp: new Date(),
              expiresAt: undefined
            });

            await userProfile.save();

            console.log(`Availability expired for user ${userId}`);
          }
        } catch (error) {
          console.error('Error expiring availability:', error);
        }
      }, timeUntilExpiration);
    }
  }

  // Get availability history for a user
  static async getAvailabilityHistory(userId: string, limit = 20) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      }).select('availabilityHistory');

      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Return most recent history entries
      const history = userProfile.availabilityHistory
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, limit);

      return {
        success: true,
        history
      };
    } catch (error) {
      console.error('Error getting availability history:', error);
      throw error;
    }
  }

  // Get real-time availability status for multiple companions
  static async getCompanionsAvailabilityStatus(companionIds: string[]) {
    try {
      const companions = await RoamProfile.find({
        userId: { $in: companionIds.map(id => new mongoose.Types.ObjectId(id)) }
      }).select('userId currentlyAvailable availabilityStatus availabilityExpiration');

      const availabilityMap = companions.reduce((map, companion) => {
        map[companion.userId.toString()] = {
          available: companion.currentlyAvailable,
          status: companion.availabilityStatus,
          expiresAt: companion.availabilityExpiration,
          urgency: companion.availabilityExpiration
            ? Math.max(0, Math.round((companion.availabilityExpiration.getTime() - Date.now()) / (1000 * 60)))
            : null
        };
        return map;
      }, {} as Record<string, any>);

      return {
        success: true,
        availabilityMap
      };
    } catch (error) {
      console.error('Error getting companions availability status:', error);
      throw error;
    }
  }

  // Get nearby available companions for real-time updates
  static async getNearbyAvailableCompanions(
    userId: string,
    location: { latitude: number; longitude: number },
    activityPreferences?: string[]
  ) {
    try {
      // Get current user's roam profile
      const currentUserProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (!currentUserProfile) {
        throw new Error('User roam profile not found');
      }

      // Build query for nearby available companions using $geoWithin
      // This requires a 2dsphere index on the `location` field.
      const baseQuery: any = {
        userId: { $ne: new mongoose.Types.ObjectId(userId) }, // Exclude current user
        currentlyAvailable: true, // Only available companions
        availabilityExpiration: { $gt: new Date() } // Not expired
      };

      const radiusInRadians = 50 / 6371; // 50km radius in radians
      const nearQuery: any = {
        location: {
          $geoWithin: {
            $centerSphere: [[location.longitude, location.latitude], radiusInRadians]
          }
        }
      };

      const query = { ...baseQuery, ...nearQuery };

      // Filter by activity preferences if provided
      if (activityPreferences && activityPreferences.length > 0) {
        query['activityPreferences'] = { $in: activityPreferences };
      }

      const companions = await RoamProfile.find(query)
        .populate('userId', 'name profilePicture age')
        .select('userId currentlyAvailable availabilityStatus location activityPreferences compatibilityScore')
        .limit(20)
        .sort({ lastSeen: -1 });

      // Calculate compatibility scores and format response
      const formattedCompanions = companions.map(companion => ({
        _id: companion._id,
        userId: companion.userId,
        available: companion.currentlyAvailable,
        status: companion.availabilityStatus,
        location: companion.location,
        distance: this.calculateDistance(
          location.latitude,
          location.longitude,
          companion.location.coordinates[1],
          companion.location.coordinates[0]
        ),
        compatibilityScore: companion.compatibilityScore || 0,
        preferences: {
          activities: companion.activityPreferences || []
        }
      }));

      return {
        success: true,
        companions: formattedCompanions
      };
    } catch (error) {
      console.error('Error getting nearby available companions:', error);
      return {
        success: false,
        error: 'Failed to get nearby available companions',
        companions: []
      };
    }
  }

  // Helper method to calculate distance between two points
  private static calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Clean up expired availability statuses (can be called periodically)
  static async cleanupExpiredAvailability() {
    try {
      const expiredProfiles = await RoamProfile.find({
        currentlyAvailable: true,
        availabilityExpiration: { $lte: new Date() }
      });

      const updatePromises = expiredProfiles.map(async (profile) => {
        // Add to history
        profile.availabilityHistory.push({
          status: 'Availability expired',
          available: false,
          timestamp: new Date(),
          expiresAt: undefined
        });

        // Clear current availability
        profile.currentlyAvailable = false;
        profile.availabilityStatus = '';
        profile.availabilityExpiration = undefined;

        return profile.save();
      });

      await Promise.all(updatePromises);

      console.log(`Cleaned up ${expiredProfiles.length} expired availability statuses`);

      return {
        success: true,
        cleanedCount: expiredProfiles.length
      };
    } catch (error) {
      console.error('Error cleaning up expired availability:', error);
      throw error;
    }
  }

  // Enhanced schedule compatibility calculation
  private static calculateScheduleCompatibility(
    currentUserCalendar: any,
    targetUserCalendar: any
  ): number {
    if (!currentUserCalendar || !targetUserCalendar) return 50;

    let compatibleSlots = 0;
    let totalSlots = 0;
    let weightedScore = 0;
    let totalWeight = 0;

    // Define time slots with weights (more important slots get higher weights)
    const timeSlots = [
      { slot: 'weekends', weight: 3 }, // Weekends are most important for activities
      { slot: 'evenings', weight: 2 }, // Evenings are common for activities
      { slot: 'weekdays', weight: 1.5 }, // Weekdays less common but still valuable
      { slot: 'mornings', weight: 1 } // Mornings least common for social activities
    ];

    timeSlots.forEach(({ slot, weight }) => {
      if (currentUserCalendar[slot] !== undefined && targetUserCalendar[slot] !== undefined) {
        totalSlots++;
        totalWeight += weight;

        if (currentUserCalendar[slot] && targetUserCalendar[slot]) {
          compatibleSlots++;
          weightedScore += weight;
        }
      }
    });

    // Calculate both simple and weighted compatibility
    const simpleCompatibility = totalSlots > 0 ? (compatibleSlots / totalSlots) * 100 : 50;
    const weightedCompatibility = totalWeight > 0 ? (weightedScore / totalWeight) * 100 : 50;

    // Combine both scores with preference for weighted score
    return Math.round((weightedCompatibility * 0.7) + (simpleCompatibility * 0.3));
  }

  // Enhanced energy level compatibility calculation
  private static calculateEnergyCompatibility(
    currentUserEnergy: string,
    targetUserEnergy: string
  ): number {
    if (!currentUserEnergy || !targetUserEnergy) return 50;

    const energyLevels = ['low-key', 'moderate', 'high-energy'];
    const currentIndex = energyLevels.indexOf(currentUserEnergy);
    const targetIndex = energyLevels.indexOf(targetUserEnergy);

    if (currentIndex === -1 || targetIndex === -1) return 50;

    // Perfect match gets highest score
    if (currentIndex === targetIndex) return 100;

    // Adjacent levels are quite compatible
    if (Math.abs(currentIndex - targetIndex) === 1) {
      // Moderate is more flexible and compatible with both extremes
      if (currentUserEnergy === 'moderate' || targetUserEnergy === 'moderate') {
        return 85; // Higher compatibility when moderate is involved
      }
      return 75;
    }

    // Opposite ends (low-key vs high-energy) can still work but less ideal
    return 35;
  }

  // Enhanced location compatibility calculation
  private static calculateLocationCompatibility(
    currentUserRadius: number,
    targetUserRadius: number,
    distance: number
  ): number {
    if (!distance) return 100; // No distance data, assume compatible

    const currentRadius = currentUserRadius || 25;
    const targetRadius = targetUserRadius || 25;

    // Use the smaller radius as the limiting factor (both users need to be comfortable)
    const effectiveRadius = Math.min(currentRadius, targetRadius);

    if (distance <= effectiveRadius) {
      // Within comfortable range for both users
      // Score decreases gradually with distance
      const distanceScore = Math.round(100 - (distance / effectiveRadius) * 40);

      // Bonus for very close proximity (within 5 miles)
      if (distance <= 5) {
        return Math.min(100, distanceScore + 10);
      }

      return distanceScore;
    }

    // Check if within the larger radius (one user stretching their comfort zone)
    const maxRadius = Math.max(currentRadius, targetRadius);
    if (distance <= maxRadius) {
      // Possible but one user is stretching - lower score
      return Math.round(30 - (distance - effectiveRadius) / (maxRadius - effectiveRadius) * 20);
    }

    // Outside both users' comfort zones
    return 0;
  }

  // Enhanced comprehensive compatibility score calculation
  private static calculateComprehensiveCompatibilityScore(
    currentUserProfile: any,
    targetUserProfile: any,
    distance: number = 0,
    sharedActivities: string[] = []
  ): {
    overall: number;
    breakdown: {
      activityCompatibility: number;
      scheduleCompatibility: number;
      energyCompatibility: number;
      locationCompatibility: number;
      skillCompatibility: number;
      skillSynergies: Array<{
        teacherSkill: string;
        learnerInterest: string;
        category: string;
        synergyType: 'teach-learn' | 'skill-complement' | 'shared-passion';
      }>;
      sharedExpertise: string[];
      groupSizeCompatibility: number;
      safetyCompatibility: number;
    };
  } {
    // Calculate individual compatibility scores
    const activityCompatibility = currentUserProfile.activityPreferences.length > 0
      ? Math.round((sharedActivities.length / currentUserProfile.activityPreferences.length) * 100)
      : 0;

    const scheduleCompatibility = this.calculateScheduleCompatibility(
      currentUserProfile.availabilityCalendar,
      targetUserProfile.availabilityCalendar
    );

    const energyCompatibility = this.calculateEnergyCompatibility(
      currentUserProfile.socialEnergyLevel,
      targetUserProfile.socialEnergyLevel
    );

    const locationCompatibility = this.calculateLocationCompatibility(
      currentUserProfile.activityRadius,
      targetUserProfile.activityRadius,
      distance
    );

    // Calculate group size compatibility
    const groupSizeCompatibility = this.calculateGroupSizeCompatibility(
      currentUserProfile.groupSize,
      targetUserProfile.groupSize
    );

    // Calculate safety preference compatibility
    const safetyCompatibility = this.calculateSafetyCompatibility(
      currentUserProfile.publicMeetingsOnly,
      targetUserProfile.publicMeetingsOnly
    );

    // Calculate skill synergy compatibility
    const skillSynergy = this.calculateSkillSynergy(currentUserProfile, targetUserProfile);
    const skillCompatibility = skillSynergy.synergyScore;

    // Use learned weights if available, otherwise use defaults
    const learnedWeights = currentUserProfile.compatibilityLearning?.preferenceWeights;
    const weights = {
      activity: learnedWeights?.activityWeight || 0.30,  // Reduced to make room for skills
      schedule: learnedWeights?.scheduleWeight || 0.18,
      energy: learnedWeights?.energyWeight || 0.12,
      location: learnedWeights?.locationWeight || 0.12,
      skills: 0.15,        // New weight for skill synergy
      groupSize: 0.08,     // Moderately important - social preferences
      safety: 0.05         // Important but binary - either compatible or not
    };

    const overall = Math.round(
      (activityCompatibility * weights.activity) +
      (scheduleCompatibility * weights.schedule) +
      (energyCompatibility * weights.energy) +
      (locationCompatibility * weights.location) +
      (skillCompatibility * weights.skills) +
      (groupSizeCompatibility * weights.groupSize) +
      (safetyCompatibility * weights.safety)
    );

    return {
      overall,
      breakdown: {
        activityCompatibility,
        scheduleCompatibility,
        energyCompatibility,
        skillCompatibility,
        skillSynergies: skillSynergy.complementarySkills,
        sharedExpertise: skillSynergy.sharedExpertise,
        locationCompatibility,
        groupSizeCompatibility,
        safetyCompatibility
      }
    };
  }

  // Calculate group size compatibility
  private static calculateGroupSizeCompatibility(
    currentUserGroupSize: string,
    targetUserGroupSize: string
  ): number {
    if (!currentUserGroupSize || !targetUserGroupSize) return 75;

    // If either user is flexible ('any'), high compatibility
    if (currentUserGroupSize === 'any' || targetUserGroupSize === 'any') return 90;

    // Perfect match
    if (currentUserGroupSize === targetUserGroupSize) return 100;

    // Compatibility matrix
    const compatibilityMatrix: Record<string, Record<string, number>> = {
      'one-on-one': {
        'small-group': 60,
        'large-group': 20
      },
      'small-group': {
        'one-on-one': 60,
        'large-group': 75
      },
      'large-group': {
        'one-on-one': 20,
        'small-group': 75
      }
    };

    return compatibilityMatrix[currentUserGroupSize]?.[targetUserGroupSize] || 50;
  }

  // Calculate safety preference compatibility
  private static calculateSafetyCompatibility(
    currentUserPublicOnly: boolean,
    targetUserPublicOnly: boolean
  ): number {
    // If both prefer public meetings, perfect compatibility
    if (currentUserPublicOnly && targetUserPublicOnly) return 100;

    // If one prefers public and other is flexible, good compatibility
    if (currentUserPublicOnly || targetUserPublicOnly) return 80;

    // If both are flexible about meeting locations, good compatibility
    return 90;
  }

  // Track activity completion and update success rates
  static async trackActivityCompletion(
    userId: string,
    activityId: string,
    companionId: string,
    activityType: string,
    rating: number,
    feedback?: string,
    tags: string[] = []
  ) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      const wasSuccessful = rating >= 3; // 3+ stars considered successful

      // Add to activity history
      const activityRecord = {
        activityId: new mongoose.Types.ObjectId(activityId),
        companionId: new mongoose.Types.ObjectId(companionId),
        activityType,
        completedAt: new Date(),
        rating,
        feedback,
        wasSuccessful,
        tags
      };

      userProfile.activityHistory.push(activityRecord);

      // Update activity stats
      userProfile.activityStats.totalActivities += 1;
      if (wasSuccessful) {
        userProfile.activityStats.completedActivities += 1;
      }

      // Recalculate completion rate
      userProfile.activityStats.completionRate = Math.round(
        (userProfile.activityStats.completedActivities / userProfile.activityStats.totalActivities) * 100
      );

      // Recalculate average rating
      const totalRating = userProfile.activityHistory.reduce((sum, activity: any) => sum + activity.rating, 0);
      userProfile.activityStats.averageRating = Math.round((totalRating / userProfile.activityHistory.length) * 10) / 10;

      // Update favorite activities (top 3 most successful)
      const activityTypeStats = userProfile.activityHistory.reduce((stats, activity: any) => {
        if (activity.wasSuccessful) {
          stats[activity.activityType] = (stats[activity.activityType] || 0) + 1;
        }
        return stats;
      }, {} as Record<string, number>);

      userProfile.activityStats.favoriteActivities = Object.entries(activityTypeStats)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([activityType]) => activityType);

      // Calculate companion retention rate
      const companionCounts = userProfile.activityHistory.reduce((counts, activity: any) => {
        const companionIdStr = activity.companionId.toString();
        counts[companionIdStr] = (counts[companionIdStr] || 0) + 1;
        return counts;
      }, {} as Record<string, number>);

      const repeatCompanions = Object.values(companionCounts).filter(count => count > 1).length;
      const totalCompanions = Object.keys(companionCounts).length;
      userProfile.activityStats.companionRetentionRate = totalCompanions > 0
        ? Math.round((repeatCompanions / totalCompanions) * 100)
        : 0;

      await userProfile.save();

      return {
        success: true,
        activityRecord,
        updatedStats: userProfile.activityStats
      };
    } catch (error) {
      console.error('Error tracking activity completion:', error);
      throw error;
    }
  }

  // Update compatibility learning based on activity outcome
  static async updateCompatibilityLearning(
    userId: string,
    companionId: string,
    compatibilityFactors: {
      activityOverlap: number;
      energyMatch: number;
      scheduleMatch: number;
      locationMatch: number;
    },
    outcomeRating: number
  ) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Add successful match data
      userProfile.compatibilityLearning.successfulMatches.push({
        companionId: new mongoose.Types.ObjectId(companionId),
        compatibilityFactors,
        outcomeRating,
        timestamp: new Date()
      });

      // Keep only last 100 matches for learning
      if (userProfile.compatibilityLearning.successfulMatches.length > 100) {
        userProfile.compatibilityLearning.successfulMatches =
          userProfile.compatibilityLearning.successfulMatches.slice(-100);
      }

      // Update preference weights based on successful outcomes
      await this.recalculatePreferenceWeights(userProfile);

      userProfile.compatibilityLearning.lastUpdated = new Date();
      await userProfile.save();

      return {
        success: true,
        updatedWeights: userProfile.compatibilityLearning.preferenceWeights
      };
    } catch (error) {
      console.error('Error updating compatibility learning:', error);
      throw error;
    }
  }

  // Recalculate preference weights based on successful matches
  private static async recalculatePreferenceWeights(userProfile: any) {
    const matches = userProfile.compatibilityLearning.successfulMatches;

    if (matches.length < 5) {
      // Not enough data for learning, keep default weights
      return;
    }

    // Analyze correlation between compatibility factors and outcomes
    const factorCorrelations = {
      activity: 0,
      energy: 0,
      schedule: 0,
      location: 0
    };

    // Calculate correlation between each factor and outcome rating
    matches.forEach((match: any) => {
      const factors = match.compatibilityFactors;
      const outcome = match.outcomeRating;

      // Simple correlation: higher factor scores should correlate with higher outcomes
      factorCorrelations.activity += (factors.activityOverlap / 100) * (outcome / 5);
      factorCorrelations.energy += (factors.energyMatch / 100) * (outcome / 5);
      factorCorrelations.schedule += (factors.scheduleMatch / 100) * (outcome / 5);
      factorCorrelations.location += (factors.locationMatch / 100) * (outcome / 5);
    });

    // Normalize correlations
    const totalCorrelation = Object.values(factorCorrelations).reduce((sum, corr) => sum + corr, 0);

    if (totalCorrelation > 0) {
      // Update weights based on which factors correlate most with success
      const newWeights = {
        activityWeight: Math.max(0.1, Math.min(0.6, factorCorrelations.activity / totalCorrelation)),
        energyWeight: Math.max(0.05, Math.min(0.3, factorCorrelations.energy / totalCorrelation)),
        scheduleWeight: Math.max(0.1, Math.min(0.4, factorCorrelations.schedule / totalCorrelation)),
        locationWeight: Math.max(0.05, Math.min(0.3, factorCorrelations.location / totalCorrelation))
      };

      // Ensure weights sum to approximately 0.85 (leaving 0.15 for other factors)
      const weightSum = Object.values(newWeights).reduce((sum, weight) => sum + weight, 0);
      const scaleFactor = 0.85 / weightSum;

      userProfile.compatibilityLearning.preferenceWeights = {
        activityWeight: Math.round(newWeights.activityWeight * scaleFactor * 100) / 100,
        energyWeight: Math.round(newWeights.energyWeight * scaleFactor * 100) / 100,
        scheduleWeight: Math.round(newWeights.scheduleWeight * scaleFactor * 100) / 100,
        locationWeight: Math.round(newWeights.locationWeight * scaleFactor * 100) / 100
      };
    }
  }

  // Get activity success insights for a user
  static async getActivitySuccessInsights(userId: string) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      }).select('activityHistory activityStats compatibilityLearning');

      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Calculate insights from activity history
      const recentActivities = userProfile.activityHistory
        .filter(activity => activity.completedAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) // Last 30 days
        .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());

      const insights = {
        overallStats: userProfile.activityStats,
        recentPerformance: {
          activitiesLast30Days: recentActivities.length,
          averageRatingLast30Days: recentActivities.length > 0
            ? Math.round((recentActivities.reduce((sum, activity: any) => sum + activity.rating, 0) / recentActivities.length) * 10) / 10
            : 0,
          successRateLast30Days: recentActivities.length > 0
            ? Math.round((recentActivities.filter(activity => activity.wasSuccessful).length / recentActivities.length) * 100)
            : 0
        },
        personalizedWeights: userProfile.compatibilityLearning.preferenceWeights,
        recommendations: this.generateActivityRecommendations(userProfile)
      };

      return {
        success: true,
        insights
      };
    } catch (error) {
      console.error('Error getting activity success insights:', error);
      throw error;
    }
  }

  // Generate personalized activity recommendations
  private static generateActivityRecommendations(userProfile: any): string[] {
    const recommendations: string[] = [];
    const stats = userProfile.activityStats;
    const history = userProfile.activityHistory;

    // Recommend based on completion rate
    if (stats.completionRate < 70) {
      recommendations.push("Try activities closer to home to improve completion rate");
    }

    // Recommend based on favorite activities
    if (stats.favoriteActivities.length > 0) {
      recommendations.push(`You excel at ${stats.favoriteActivities[0]} - consider similar activities`);
    }

    // Recommend based on companion retention
    if (stats.companionRetentionRate < 30) {
      recommendations.push("Focus on building stronger connections with activity partners");
    }

    // Recommend based on recent activity patterns
    const recentActivityTypes = history
      .filter((activity: any) => activity.completedAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
      .map((activity: any) => activity.activityType);

    const uniqueRecentTypes = [...new Set(recentActivityTypes)];
    if (uniqueRecentTypes.length < 3) {
      recommendations.push("Try diversifying your activity types for better experiences");
    }

    return recommendations.slice(0, 3); // Return top 3 recommendations
  }

  // Calculate skill synergy and complementary matching
  private static calculateSkillSynergy(
    currentUserProfile: any,
    targetUserProfile: any
  ): {
    synergyScore: number;
    complementarySkills: Array<{
      teacherSkill: string;
      learnerInterest: string;
      category: string;
      synergyType: 'teach-learn' | 'skill-complement' | 'shared-passion';
    }>;
    sharedExpertise: string[];
  } {
    const currentSkills = currentUserProfile.skills || [];
    const targetSkills = targetUserProfile.skills || [];
    const currentInterests = currentUserProfile.interests || [];
    const targetInterests = targetUserProfile.interests || [];

    let synergyScore = 0;
    const complementarySkills: any[] = [];
    const sharedExpertise: string[] = [];

    // 1. Find teach-learn opportunities (high-level skill + learning interest)
    currentSkills.forEach((skill: any) => {
      if (skill.level === 'advanced' || skill.level === 'expert') {
        const matchingInterest = targetInterests.find((interest: any) =>
          interest.learningGoal &&
          (interest.name.toLowerCase().includes(skill.name.toLowerCase()) ||
            skill.name.toLowerCase().includes(interest.name.toLowerCase()) ||
            interest.category === skill.category)
        );

        if (matchingInterest) {
          complementarySkills.push({
            teacherSkill: skill.name,
            learnerInterest: matchingInterest.name,
            category: skill.category,
            synergyType: 'teach-learn'
          });
          synergyScore += 25; // High value for teach-learn opportunities
        }
      }
    });

    // Reverse direction - target can teach current user
    targetSkills.forEach((skill: any) => {
      if (skill.level === 'advanced' || skill.level === 'expert') {
        const matchingInterest = currentInterests.find((interest: any) =>
          interest.learningGoal &&
          (interest.name.toLowerCase().includes(skill.name.toLowerCase()) ||
            skill.name.toLowerCase().includes(interest.name.toLowerCase()) ||
            interest.category === skill.category)
        );

        if (matchingInterest) {
          complementarySkills.push({
            teacherSkill: skill.name,
            learnerInterest: matchingInterest.name,
            category: skill.category,
            synergyType: 'teach-learn'
          });
          synergyScore += 25;
        }
      }
    });

    // 2. Find complementary skill pairs (different but synergistic skills)
    const skillComplements = this.getSkillComplements();
    currentSkills.forEach((currentSkill: any) => {
      const complementPairs = skillComplements[currentSkill.name] || [];
      targetSkills.forEach((targetSkill: any) => {
        if (complementPairs.includes(targetSkill.name)) {
          complementarySkills.push({
            teacherSkill: currentSkill.name,
            learnerInterest: targetSkill.name,
            category: currentSkill.category,
            synergyType: 'skill-complement'
          });
          synergyScore += 15; // Moderate value for complementary skills
        }
      });
    });

    // 3. Find shared expertise (both have high-level skills in same area)
    currentSkills.forEach((currentSkill: any) => {
      if (currentSkill.level === 'advanced' || currentSkill.level === 'expert') {
        const matchingSkill = targetSkills.find((targetSkill: any) =>
          (targetSkill.level === 'advanced' || targetSkill.level === 'expert') &&
          (targetSkill.name.toLowerCase() === currentSkill.name.toLowerCase() ||
            targetSkill.category === currentSkill.category)
        );

        if (matchingSkill) {
          sharedExpertise.push(currentSkill.name);
          synergyScore += 10; // Lower value but still positive for shared expertise
        }
      }
    });

    // 4. Find passionate interest overlaps
    currentInterests.forEach((currentInterest: any) => {
      if (currentInterest.intensity === 'passionate') {
        const matchingInterest = targetInterests.find((targetInterest: any) =>
          targetInterest.intensity === 'passionate' &&
          (targetInterest.name.toLowerCase() === currentInterest.name.toLowerCase() ||
            targetInterest.category === currentInterest.category)
        );

        if (matchingInterest) {
          complementarySkills.push({
            teacherSkill: currentInterest.name,
            learnerInterest: matchingInterest.name,
            category: currentInterest.category,
            synergyType: 'shared-passion'
          });
          synergyScore += 20; // High value for shared passions
        }
      }
    });

    // Cap the synergy score at 100
    synergyScore = Math.min(100, synergyScore);

    return {
      synergyScore,
      complementarySkills: complementarySkills.slice(0, 5), // Top 5 synergies
      sharedExpertise
    };
  }

  // Define skill complement relationships
  private static getSkillComplements(): Record<string, string[]> {
    return {
      // Photography complements
      'photography': ['modeling', 'makeup', 'fashion', 'travel planning'],
      'modeling': ['photography', 'fashion', 'makeup'],

      // Outdoor complements
      'hiking': ['navigation', 'first aid', 'camping', 'wildlife knowledge'],
      'rock climbing': ['belaying', 'rope work', 'safety equipment'],
      'camping': ['fire building', 'cooking', 'navigation'],

      // Creative complements
      'music production': ['singing', 'instrument playing', 'sound engineering'],
      'singing': ['music production', 'instrument playing', 'performance'],
      'painting': ['art history', 'color theory', 'drawing'],
      'writing': ['editing', 'research', 'storytelling'],

      // Culinary complements
      'cooking': ['wine pairing', 'food photography', 'nutrition', 'gardening'],
      'baking': ['cake decorating', 'food styling', 'pastry arts'],
      'wine tasting': ['cooking', 'food pairing', 'sommelier knowledge'],

      // Fitness complements
      'personal training': ['nutrition', 'injury prevention', 'motivation'],
      'yoga': ['meditation', 'flexibility', 'mindfulness'],
      'martial arts': ['self defense', 'discipline', 'philosophy'],

      // Technical complements
      'web development': ['design', 'user experience', 'project management'],
      'graphic design': ['web development', 'marketing', 'branding'],
      'data analysis': ['statistics', 'visualization', 'business intelligence'],

      // Social complements
      'event planning': ['decoration', 'catering', 'entertainment', 'logistics'],
      'public speaking': ['presentation design', 'storytelling', 'confidence building'],
      'teaching': ['curriculum design', 'mentoring', 'patience']
    };
  }

  // Verify skills through activity completion
  static async verifySkillThroughActivity(
    userId: string,
    skillName: string,
    activityType: string,
    companionFeedback?: string
  ) {
    try {
      const userProfile = await RoamProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId)
      });

      if (!userProfile) {
        throw new Error('Roam profile not found');
      }

      // Find the skill to verify
      const skillIndex = userProfile.skills.findIndex(
        skill => skill.name.toLowerCase() === skillName.toLowerCase()
      );

      if (skillIndex === -1) {
        throw new Error('Skill not found in user profile');
      }

      // Increment verification count
      userProfile.skills[skillIndex].verificationCount += 1;

      // Mark as verified if it has enough verifications
      if (userProfile.skills[skillIndex].verificationCount >= 2) {
        userProfile.skills[skillIndex].verified = true;
      }

      // Potentially upgrade skill level based on verifications and feedback
      if (userProfile.skills[skillIndex].verificationCount >= 5 &&
        companionFeedback && companionFeedback.toLowerCase().includes('expert')) {
        if (userProfile.skills[skillIndex].level === 'advanced') {
          userProfile.skills[skillIndex].level = 'expert';
        } else if (userProfile.skills[skillIndex].level === 'intermediate') {
          userProfile.skills[skillIndex].level = 'advanced';
        }
      }

      await userProfile.save();

      return {
        success: true,
        skill: userProfile.skills[skillIndex],
        message: `Skill ${skillName} verified through ${activityType} activity`
      };
    } catch (error) {
      console.error('Error verifying skill:', error);
      throw error;
    }
  }

  // Get skill-based activity recommendations
  static async getSkillBasedRecommendations(userId: string, targetUserId: string) {
    try {
      const [currentUserProfile, targetUserProfile] = await Promise.all([
        RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) }),
        RoamProfile.findOne({ userId: new mongoose.Types.ObjectId(targetUserId) })
      ]);

      if (!currentUserProfile || !targetUserProfile) {
        throw new Error('User profiles not found');
      }

      const skillSynergy = this.calculateSkillSynergy(currentUserProfile, targetUserProfile);

      // Generate activity recommendations based on skill synergies
      const recommendations = skillSynergy.complementarySkills.map(synergy => {
        return this.generateActivityFromSkillSynergy(synergy);
      }).filter(Boolean);

      return {
        success: true,
        synergyScore: skillSynergy.synergyScore,
        recommendations: recommendations.slice(0, 3), // Top 3 recommendations
        skillSynergies: skillSynergy.complementarySkills,
        sharedExpertise: skillSynergy.sharedExpertise
      };
    } catch (error) {
      console.error('Error getting skill-based recommendations:', error);
      throw error;
    }
  }

  // Generate activity suggestions from skill synergies
  private static generateActivityFromSkillSynergy(synergy: any): any {
    const activitySuggestions: Record<string, any> = {
      'photography': {
        activity: 'Photo Walk & Tutorial',
        description: 'Explore the city while sharing photography techniques',
        category: 'creative'
      },
      'cooking': {
        activity: 'Cooking Class Exchange',
        description: 'Teach each other favorite recipes and techniques',
        category: 'culinary'
      },
      'hiking': {
        activity: 'Guided Nature Hike',
        description: 'Explore trails while sharing outdoor skills and knowledge',
        category: 'outdoor'
      },
      'music': {
        activity: 'Music Collaboration Session',
        description: 'Create music together combining different skills',
        category: 'creative'
      },
      'fitness': {
        activity: 'Workout Partner Session',
        description: 'Train together and share fitness expertise',
        category: 'fitness'
      }
    };

    // Find matching activity suggestion
    const skillKey = Object.keys(activitySuggestions).find(key =>
      synergy.teacherSkill.toLowerCase().includes(key) ||
      synergy.learnerInterest.toLowerCase().includes(key)
    );

    if (skillKey) {
      return {
        ...activitySuggestions[skillKey],
        synergyType: synergy.synergyType,
        skillInvolved: synergy.teacherSkill
      };
    }

    // Generic activity based on category
    const categoryActivities: Record<string, any> = {
      'creative': {
        activity: 'Creative Workshop',
        description: 'Collaborative creative session sharing skills',
        category: 'creative'
      },
      'outdoor': {
        activity: 'Outdoor Adventure',
        description: 'Outdoor activity combining different skill sets',
        category: 'outdoor'
      },
      'technical': {
        activity: 'Skill Sharing Session',
        description: 'Technical knowledge exchange and collaboration',
        category: 'technical'
      }
    };

    return categoryActivities[synergy.category] || null;
  }
}