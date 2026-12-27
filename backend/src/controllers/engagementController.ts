import { Request, Response } from "express";
import {
  checkUserEngagementStatus,
  getBacklogProfiles,
  markProfileReviewed,
  getEngagementStats,
} from "../services/notifications/engagement/popularUserEngagementService";

/**
 * Get user's current engagement status
 * This tells us if user needs to review backlog before getting new recommendations
 *
 * GET /api/engagement/status
 */
export const getEngagementStatus = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const status = await checkUserEngagementStatus(userId);

    res.status(200).json({
      message: "Engagement status retrieved successfully",
      status,
    });
  } catch (error: any) {
    console.error("Error getting engagement status:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * Get profiles in user's backlog that need review
 * These are people who liked the user but haven't been reviewed yet
 *
 * GET /api/engagement/backlog?limit=10
 */
export const getBacklog = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { limit } = req.query;
    const limitNumber = limit ? parseInt(limit as string) : 10;

    const backlogProfiles = await getBacklogProfiles(userId, limitNumber);

    res.status(200).json({
      message: "Backlog profiles retrieved successfully",
      profiles: backlogProfiles,
      count: backlogProfiles.length,
    });
  } catch (error: any) {
    console.error("Error getting backlog:", error);
    res.status(500).json({ message: error.message });
  }
};
/*
 *
 * Review a profile from backlog
 * User makes decision (like/pass) on someone who liked them
 *
 * POST /api/engagement/review/:likedByUserId
 * Body: { decision: 'like' | 'pass', viewDurationSeconds: number }
 */
export const reviewBacklogProfile = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { likedByUserId } = req.params;
    const { decision, viewDurationSeconds } = req.body;

    // Validate input
    if (!["like", "pass"].includes(decision)) {
      return res.status(400).json({
        message: 'Invalid decision. Must be "like" or "pass"',
      });
    }

    if (!viewDurationSeconds || viewDurationSeconds < 1) {
      return res.status(400).json({
        message: "View duration is required and must be at least 1 second",
      });
    }

    const result = await markProfileReviewed(
      userId,
      likedByUserId,
      viewDurationSeconds,
      decision
    );

    if (!result.success) {
      return res.status(400).json({ message: result.message });
    }

    // Check if this review unlocked new recommendations
    const updatedStatus = await checkUserEngagementStatus(userId);

    res.status(200).json({
      message: result.message,
      isMatch: result.message.includes("match"),
      updatedStatus,
    });
  } catch (error: any) {
    console.error("Error reviewing backlog profile:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * Get user's engagement statistics
 * Shows analytics about their review behavior
 *
 * GET /api/engagement/stats
 */
export const getUserEngagementStats = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const stats = await getEngagementStats(userId);

    res.status(200).json({
      message: "Engagement statistics retrieved successfully",
      stats,
    });
  } catch (error: any) {
    console.error("Error getting engagement stats:", error);
    res.status(500).json({ message: error.message });
  }
};
