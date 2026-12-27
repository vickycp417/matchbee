import { Request, Response } from "express";
import mongoose from "mongoose";
import { RoamService } from "../services/modes/roam/roamService";
import { ActivityPlanningService } from "../services/core/activity/activityPlanningService";
import { RoamGamificationService } from "../services/modes/roam/roamGamificationService";
import locationSharingService from "../services/infrastructure/storage/locationSharingService";

// Roam Mode Controller - Social Companion Finding
export class RoamController {
  // Get activity companions using match service
  static async getActivityCompanions(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      // Extract query parameters
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const activityFilter = req.query.activity as string;
      const latitude = req.query.latitude ? parseFloat(req.query.latitude as string) : undefined;
      const longitude = req.query.longitude ? parseFloat(req.query.longitude as string) : undefined;

      // Validate pagination parameters
      if (page < 1) {
        return res.status(400).json({ error: "Page must be greater than 0" });
      }

      if (limit < 1 || limit > 50) {
        return res.status(400).json({ error: "Limit must be between 1 and 50" });
      }

      // Validate location parameters (both must be provided if either is provided)
      if ((latitude && !longitude) || (!latitude && longitude)) {
        return res.status(400).json({ 
          error: "Both latitude and longitude must be provided for location-based search" 
        });
      }

      const result = await RoamService.getActivityCompanions(
        userId,
        page,
        limit,
        activityFilter,
        latitude,
        longitude
      );

      res.json({
        success: true,
        message: "Activity companions retrieved successfully",
        data: result,
      });
    } catch (error) {
      console.error("Error getting activity companions:", error);
      res.status(500).json({
        error: "Failed to get activity companions",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
  // Create activity invite
  static async createActivityInvite(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const activityData = req.body;

      // Validate required fields
      if (!activityData.activity) {
        return res.status(400).json({ error: "Activity type is required" });
      }

      if (!activityData.date) {
        return res.status(400).json({ error: "Activity date is required" });
      }

      if (!activityData.location) {
        return res.status(400).json({ error: "Activity location is required" });
      }

      // Validate date is in the future
      const activityDate = new Date(activityData.date);
      if (activityDate <= new Date()) {
        return res
          .status(400)
          .json({ error: "Activity date must be in the future" });
      }

      const result = await RoamService.createActivityInvite(
        userId,
        activityData
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Error creating activity invite:", error);
      res.status(400).json({
        error: "Failed to create activity invite",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Get available activities
  static async getAvailableActivities(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const activityType = req.query.type as string;

      const result = await RoamService.getAvailableActivities(
        userId,
        activityType
      );

      res.json({
        success: true,
        message: "Available activities retrieved",
        data: result,
      });
    } catch (error) {
      console.error("Error getting available activities:", error);
      res.status(500).json({
        error: "Failed to get available activities",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Plan activity with companion
  static async planActivity(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { matchId } = req.params;
      const activityData = req.body;

      // Validate input
      if (!matchId) {
        return res.status(400).json({ error: "Match ID is required" });
      }

      if (!activityData.activity) {
        return res.status(400).json({ error: "Activity type is required" });
      }

      if (!activityData.date) {
        return res.status(400).json({ error: "Activity date is required" });
      }

      if (!activityData.location) {
        return res.status(400).json({ error: "Activity location is required" });
      }

      // Validate date is in the future
      const activityDate = new Date(activityData.date);
      if (activityDate <= new Date()) {
        return res
          .status(400)
          .json({ error: "Activity date must be in the future" });
      }

      const result = await RoamService.planActivity(
        userId,
        matchId,
        activityData
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Error planning activity:", error);
      res.status(400).json({
        error: "Failed to plan activity",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Swipe on activity companion
  static async companionSwipe(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { targetProfileId } = req.params;
      const { swipeType } = req.body;

      // Validate input
      if (!targetProfileId) {
        return res.status(400).json({ error: "Target profile ID is required" });
      }

      if (!swipeType || !['like', 'pass'].includes(swipeType)) {
        return res.status(400).json({ 
          error: "Swipe type must be 'like' or 'pass'" 
        });
      }

      const result = await RoamService.companionSwipe(
        userId,
        targetProfileId,
        swipeType
      );

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Error processing companion swipe:", error);
      res.status(400).json({
        error: "Failed to process companion swipe",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Update availability status
  static async updateAvailability(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { available, status } = req.body;

      // Validate input
      if (typeof available !== "boolean") {
        return res
          .status(400)
          .json({ error: "Available status must be boolean" });
      }

      if (available && (!status || typeof status !== "string")) {
        return res
          .status(400)
          .json({ error: "Status message is required when available" });
      }

      const result = await RoamService.updateAvailability(userId, {
        available,
        status,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Error updating availability:", error);
      res.status(400).json({
        error: "Failed to update availability",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Enhanced companion discovery endpoints using match service

  // Get nearby companions for location-based discovery
  static async getNearbyCompanions(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const latitude = req.query.latitude ? parseFloat(req.query.latitude as string) : undefined;
      const longitude = req.query.longitude ? parseFloat(req.query.longitude as string) : undefined;
      const radius = req.query.radius ? parseInt(req.query.radius as string) : 25;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      // Validate required location parameters
      if (!latitude || !longitude) {
        return res.status(400).json({ 
          error: "Both latitude and longitude are required for nearby companion search" 
        });
      }

      // Validate radius
      if (radius < 1 || radius > 100) {
        return res.status(400).json({ 
          error: "Radius must be between 1 and 100 kilometers" 
        });
      }

      const result = await RoamService.getActivityCompanions(
        userId,
        page,
        limit,
        undefined, // no activity filter
        latitude,
        longitude
      );

      // Filter results to only include companions within specified radius
      const nearbyCompanions = result.companions.filter(companion => 
        !companion.distance || companion.distance <= radius
      );

      res.json({
        success: true,
        message: "Nearby companions retrieved successfully",
        data: {
          companions: nearbyCompanions,
          pagination: {
            ...result.pagination,
            total: nearbyCompanions.length
          },
          searchRadius: radius,
          location: { latitude, longitude }
        },
      });
    } catch (error) {
      console.error("Error getting nearby companions:", error);
      res.status(500).json({
        error: "Failed to get nearby companions",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Get compatibility scoring details for a specific companion
  static async getCompanionCompatibility(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { companionId } = req.params;
      if (!companionId) {
        return res.status(400).json({ error: "Companion ID is required" });
      }

      // Get detailed compatibility by fetching the companion from activity companions
      const result = await RoamService.getActivityCompanions(userId, 1, 50);
      const companion = result.companions.find(c => 
        c.userId.toString() === companionId || c._id.toString() === companionId
      );

      if (!companion) {
        return res.status(404).json({ error: "Companion not found or not available" });
      }

      res.json({
        success: true,
        message: "Companion compatibility details retrieved successfully",
        data: {
          companionId: companion.userId,
          compatibilityScore: companion.roamCompatibilityScore || 0,
          breakdown: companion.compatibilityBreakdown || {},
          sharedActivities: companion.sharedActivities || [],
          skillSynergies: companion.compatibilityBreakdown?.skillSynergies || [],
          availabilityMatch: {
            currentlyAvailable: companion.currentlyAvailable,
            availabilityScore: companion.availabilityScore || 0,
            urgency: companion.availabilityUrgency
          },
          matchReasons: companion.matchReasons || [],
          distance: companion.distance
        },
      });
    } catch (error) {
      console.error("Error getting companion compatibility:", error);
      res.status(500).json({
        error: "Failed to get companion compatibility",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Enhanced swipe endpoint using match service (replaces existing companionSwipe)
  static async swipeCompanion(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { companionId } = req.params;
      const { swipeType, activityPreference } = req.body;

      // Validate input
      if (!companionId) {
        return res.status(400).json({ error: "Companion ID is required" });
      }

      if (!swipeType || !['like', 'pass'].includes(swipeType)) {
        return res.status(400).json({ 
          error: "Swipe type must be 'like' or 'pass'" 
        });
      }

      const result = await RoamService.companionSwipe(
        userId,
        companionId,
        swipeType
      );

      res.json({
        success: true,
        message: result.message,
        data: {
          isMatch: result.isMatch,
          matchId: result.matchId,
          sharedActivities: result.sharedActivities,
          activityCompatibility: result.activityCompatibility,
          fatigueTriggered: result.fatigueTriggered,
          activityPreference: activityPreference // Include for activity-specific matching
        },
      });
    } catch (error) {
      console.error("Error processing companion swipe:", error);
      res.status(400).json({
        error: "Failed to process companion swipe",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Activity planning endpoints

  // Respond to activity suggestion (accept/decline/counter-propose)
  static async respondToActivity(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { activityId } = req.params;
      const { responseType, responseMessage, counterProposal } = req.body;

      // Validate input
      if (!activityId) {
        return res.status(400).json({ error: "Activity ID is required" });
      }

      if (!responseType || !['accept', 'decline', 'counter-propose'].includes(responseType)) {
        return res.status(400).json({ 
          error: "Response type must be 'accept', 'decline', or 'counter-propose'" 
        });
      }

      if (responseType === 'counter-propose' && !counterProposal) {
        return res.status(400).json({ 
          error: "Counter proposal details are required when counter-proposing" 
        });
      }

      const result = await ActivityPlanningService.respondToActivity(
        activityId,
        userId,
        {
          responseType,
          responseMessage,
          counterProposal
        }
      );

      res.json({
        success: true,
        message: `Activity ${responseType} submitted successfully`,
        data: result,
      });
    } catch (error) {
      console.error("Error responding to activity:", error);
      res.status(400).json({
        error: "Failed to respond to activity",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Confirm activity plan
  static async confirmActivity(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { activityId } = req.params;
      const { meetupDetails, safetyPreferences } = req.body;

      // Validate input
      if (!activityId) {
        return res.status(400).json({ error: "Activity ID is required" });
      }

      const result = await ActivityPlanningService.confirmActivity(
        activityId,
        userId,
        {
          meetupDetails,
          safetyPreferences
        }
      );

      res.json({
        success: true,
        message: "Activity confirmed successfully",
        data: result,
      });
    } catch (error) {
      console.error("Error confirming activity:", error);
      res.status(400).json({
        error: "Failed to confirm activity",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Update activity status for lifecycle management
  static async updateActivityStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { activityId } = req.params;
      const { status, reason } = req.body;

      // Validate input
      if (!activityId) {
        return res.status(400).json({ error: "Activity ID is required" });
      }

      const validStatuses = ['suggested', 'counter-proposed', 'confirmed', 'in-progress', 'completed', 'cancelled'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ 
          error: `Status must be one of: ${validStatuses.join(', ')}` 
        });
      }

      const result = await ActivityPlanningService.updateActivityStatus(
        activityId,
        status,
        userId,
        reason
      );

      res.json({
        success: true,
        message: `Activity status updated to ${status}`,
        data: result,
      });
    } catch (error) {
      console.error("Error updating activity status:", error);
      res.status(400).json({
        error: "Failed to update activity status",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Gamification and safety endpoints

  // Get user's gamification profile (XP, achievements, etc.)
  static async getGamificationProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const result = await RoamGamificationService.getGamificationStatus(userId);

      res.json({
        success: true,
        message: "Gamification profile retrieved successfully",
        data: result.gamification,
      });
    } catch (error) {
      console.error("Error getting gamification profile:", error);
      res.status(500).json({
        error: "Failed to get gamification profile",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Rate activity for post-activity feedback
  static async rateActivity(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { activityId } = req.params;
      const { rating, feedback, photos, wouldRepeat } = req.body;

      // Validate input
      if (!activityId) {
        return res.status(400).json({ error: "Activity ID is required" });
      }

      if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ 
          error: "Rating must be between 1 and 5 stars" 
        });
      }

      if (typeof wouldRepeat !== 'boolean') {
        return res.status(400).json({ 
          error: "wouldRepeat must be a boolean value" 
        });
      }

      const result = await ActivityPlanningService.submitActivityFeedback(
        activityId,
        userId,
        {
          rating,
          feedback,
          photos: photos || [],
          wouldRepeat
        }
      );

      res.json({
        success: true,
        message: "Activity rating submitted successfully",
        data: result,
      });
    } catch (error) {
      console.error("Error rating activity:", error);
      res.status(400).json({
        error: "Failed to rate activity",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Share location securely for meetups
  static async shareLocation(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { 
        recipientId, 
        latitude, 
        longitude, 
        precision, 
        duration, 
        activityId 
      } = req.body;

      // Validate input
      if (!recipientId) {
        return res.status(400).json({ error: "Recipient ID is required" });
      }

      if (!latitude || !longitude) {
        return res.status(400).json({ 
          error: "Both latitude and longitude are required" 
        });
      }

      if (latitude < -90 || latitude > 90) {
        return res.status(400).json({ 
          error: "Latitude must be between -90 and 90" 
        });
      }

      if (longitude < -180 || longitude > 180) {
        return res.status(400).json({ 
          error: "Longitude must be between -180 and 180" 
        });
      }

      const validPrecisions = ['exact', 'approximate', 'general'];
      if (precision && !validPrecisions.includes(precision)) {
        return res.status(400).json({ 
          error: `Precision must be one of: ${validPrecisions.join(', ')}` 
        });
      }

      const result = await locationSharingService.shareLocation({
        chatId: new mongoose.Types.ObjectId(recipientId), // Assuming recipientId is chatId
        senderId: new mongoose.Types.ObjectId(userId),
        coordinates: [longitude, latitude],
        accuracy: 10, // Default accuracy
        precision: precision || 'approximate',
        shareType: 'meetup',
        expirationMinutes: duration || 60,
        meetupContext: activityId ? {
          activityId: new mongoose.Types.ObjectId(activityId)
        } : undefined
      });

      res.json({
        success: true,
        message: "Location shared successfully",
        data: result,
      });
    } catch (error) {
      console.error("Error sharing location:", error);
      res.status(400).json({
        error: "Failed to share location",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Report safety incident
  static async reportSafetyIncident(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { 
        incidentType, 
        description, 
        reportedUserId, 
        activityId, 
        severity, 
        location 
      } = req.body;

      // Validate input
      if (!incidentType) {
        return res.status(400).json({ error: "Incident type is required" });
      }

      if (!description || description.trim().length < 10) {
        return res.status(400).json({ 
          error: "Description must be at least 10 characters long" 
        });
      }

      const validIncidentTypes = [
        'harassment', 
        'inappropriate-behavior', 
        'safety-concern', 
        'no-show', 
        'fake-profile', 
        'other'
      ];
      
      if (!validIncidentTypes.includes(incidentType)) {
        return res.status(400).json({ 
          error: `Incident type must be one of: ${validIncidentTypes.join(', ')}` 
        });
      }

      const validSeverities = ['low', 'medium', 'high', 'critical'];
      if (severity && !validSeverities.includes(severity)) {
        return res.status(400).json({ 
          error: `Severity must be one of: ${validSeverities.join(', ')}` 
        });
      }

      // Create safety incident report (this would typically go to a safety service)
      const incidentReport = {
        reporterId: userId,
        reportedUserId,
        activityId,
        incidentType,
        description: description.trim(),
        severity: severity || 'medium',
        location,
        timestamp: new Date(),
        status: 'pending-review'
      };

      // For now, we'll log the incident and return success
      // In a real implementation, this would be stored in a safety incidents collection
      console.log('Safety incident reported:', incidentReport);

      res.json({
        success: true,
        message: "Safety incident reported successfully. Our team will review this report.",
        data: {
          reportId: `INCIDENT_${Date.now()}`, // Generate a temporary report ID
          status: 'submitted',
          reviewTimeframe: '24-48 hours'
        },
      });
    } catch (error) {
      console.error("Error reporting safety incident:", error);
      res.status(500).json({
        error: "Failed to report safety incident",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}
