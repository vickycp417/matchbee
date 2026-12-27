import { Request, Response } from "express";
import mongoose from "mongoose";
import { RoamService } from "../services/modes/roam/roamService";

// Roam Mode Controller - Social Companion Finding
export class RoamController {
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: `Activity ${responseType} submitted successfully`,
        data: {
          activityId,
          responseType,
          timestamp: new Date()
        },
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: "Activity confirmed successfully",
        data: {
          activityId,
          confirmed: true,
          timestamp: new Date()
        },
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: `Activity status updated to ${status}`,
        data: {
          activityId,
          status,
          timestamp: new Date()
        },
      });
    } catch (error) {
      console.error("Error updating activity status:", error);
      res.status(400).json({
        error: "Failed to update activity status",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  // Get user's gamification profile (XP, achievements, etc.)
  static async getGamificationProfile(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      // For now, return a placeholder response
      res.json({
        success: true,
        message: "Gamification profile retrieved successfully",
        data: {
          userId,
          xp: 0,
          level: 1,
          achievements: []
        },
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: "Activity rating submitted successfully",
        data: {
          activityId,
          rating,
          wouldRepeat,
          timestamp: new Date()
        },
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: "Location shared successfully",
        data: {
          recipientId,
          coordinates: [longitude, latitude],
          precision: precision || 'approximate',
          expiresIn: duration || 60,
          timestamp: new Date()
        },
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

      // For now, return a placeholder response
      res.json({
        success: true,
        message: "Safety incident reported successfully. Our team will review this report.",
        data: {
          reportId: `INCIDENT_${Date.now()}`,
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
