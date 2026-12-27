import { BackdoorProfile } from "../../../models/BackdoorProfile";
import Match from "../../../models/Match";
import { BackdoorChat } from "../../../models/BackdoorChat";
import { IUser } from "../../../models/User";
import { ModeService } from "../modeService";
import mongoose from "mongoose";
import winston from "winston";
import { Request, Response } from "express";
import { ParamsDictionary } from "express-serve-static-core";
import { ParsedQs } from "qs";
import { generateWingmanSuggestions } from "../../ai/wingman/aiWingmanService";

// Configure logger for BackdoorService
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
    winston.format.prettyPrint()
  ),
  defaultMeta: {
    service: "backdoor-service",
    component: "BackdoorService",
  },
  transports: [
    new winston.transports.File({
      filename: "logs/backdoor-error.log",
      level: "error",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: "logs/backdoor-combined.log",
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Add console transport for non-production environments
if (process.env.NODE_ENV !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    })
  );
}

export class BackdoorService {
  // Get discreet profiles for swiping
  static async getDiscreetProfiles(userId: string, page = 1, limit = 10) {
    const methodName = "getDiscreetProfiles";
    logger.info(`${methodName} called`, { userId, page, limit });

    try {
      // Check if user has backdoor mode enabled and setup completed
      const userModes = await ModeService.getUserModes(userId);
      if (!userModes.modes.backdoor || !userModes.setupCompleted.backdoor) {
        logger.warn(
          `${methodName} - Backdoor mode not enabled or setup not completed`,
          { userId }
        );
        throw new Error("Backdoor mode not enabled or setup not completed");
      }

      // Get current user's backdoor profile for compatibility matching
      const currentUserProfile = await BackdoorProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId),
      });
      if (!currentUserProfile) {
        logger.error(`${methodName} - Backdoor profile not found`, { userId });
        throw new Error("Backdoor profile not found");
      }

      // Get users already swiped on
      const swipedUserIds = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: 'backdoor'
      }).distinct("targetUserId");

      // Add current user to exclusion list
      swipedUserIds.push(new mongoose.Types.ObjectId(userId));

      logger.debug(`${methodName} - Excluding users`, {
        userId,
        excludedCount: swipedUserIds.length,
      });

      // Get compatible backdoor profiles
      const profiles = await BackdoorProfile.aggregate([
        {
          $match: {
            isActive: true,
            userId: { $nin: swipedUserIds },
            setupCompleted: true,
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            as: "user",
          },
        },
        {
          $unwind: "$user",
        },
        {
          $match: {
            "user.isActive": true,
          },
        },
        {
          $project: {
            // Discreet profile data
            relationshipStatus: 1,
            intentTags: 1,
            experienceLevel: 1,
            interests: 1,
            encounterType: 1,
            privacyLevel: 1,
            pillowTalkLetter: 1,
            lastActiveBackdoor: 1,
            createdAt: 1,
            userId: 1,
            // Basic user info (limited for privacy)
            "user.age": 1,
            "user.location": 1,
          },
        },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]);

      // Calculate compatibility scores
      const profilesWithScores = profiles.map((profile) => ({
        ...profile,
        compatibilityScore: this.calculateBackdoorCompatibility(
          currentUserProfile,
          profile
        ),
      }));

      // Sort by compatibility
      profilesWithScores.sort(
        (a, b) => b.compatibilityScore - a.compatibilityScore
      );

      logger.info(`${methodName} successful`, {
        userId,
        profilesFound: profiles.length,
        hasMore: profiles.length === limit,
      });

      return {
        profiles: profilesWithScores,
        pagination: {
          page,
          limit,
          hasMore: profiles.length === limit,
        },
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Discreet swipe (like/pass)
  static async discreetSwipe(
    userId: string,
    targetProfileId: string,
    swipeType: "like" | "pass"
  ) {
    const methodName = "discreetSwipe";
    logger.info(`${methodName} called`, { userId, targetProfileId, swipeType });

    try {
      // Get target profile and user ID
      const targetProfile = await BackdoorProfile.findById(targetProfileId);
      if (!targetProfile) {
        logger.warn(`${methodName} - Target profile not found`, {
          userId,
          targetProfileId,
        });
        throw new Error("Target profile not found");
      }

      const targetUserId = targetProfile.userId;

      // Check if already swiped
      const existingMatch = await Match.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: targetUserId,
        mode: 'backdoor'
      });

      if (existingMatch) {
        logger.warn(`${methodName} - Already swiped on user`, {
          userId,
          targetUserId,
        });
        throw new Error("Already swiped on this user");
      }

      // Get both profiles for compatibility calculation
      const [currentProfile, targetProfileFull] = await Promise.all([
        BackdoorProfile.findOne({
          userId: new mongoose.Types.ObjectId(userId),
        }),
        BackdoorProfile.findById(targetProfileId),
      ]);

      if (!currentProfile || !targetProfileFull) {
        logger.error(`${methodName} - Profiles not found`, {
          userId,
          targetProfileId,
        });
        throw new Error("Profiles not found");
      }

      // Create backdoor match record
      const backdoorMatch = new Match({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: targetUserId,
        swipeType: swipeType,
        mode: 'backdoor',
        encryptedMatch: 'encrypted_data',
        ghostMode: currentProfile.ghostMode || targetProfileFull.ghostMode,
        sexualCompatibility: this.calculateSexualCompatibility(
          currentProfile,
          targetProfileFull
        ),
        discretionCompatibility: this.calculateDiscretionCompatibility(
          currentProfile,
          targetProfileFull
        ),
        intentCompatibility: this.calculateIntentCompatibility(
          currentProfile,
          targetProfileFull
        ),
      });

      // Check if target user already swiped on current user
      const reverseMatch = await Match.findOne({
        userId: targetUserId,
        targetUserId: new mongoose.Types.ObjectId(userId),
        mode: 'backdoor'
      });

      let isMatch = false;
      if (
        reverseMatch &&
        reverseMatch.swipeType === "like" &&
        swipeType === "like"
      ) {
        // It's a mutual match!
        isMatch = true;
        backdoorMatch.isMatch = true;
        backdoorMatch.matchedAt = new Date();

        // Update reverse match
        reverseMatch.isMatch = true;
        reverseMatch.matchedAt = new Date();
        await reverseMatch.save();

        // Create encrypted chat room
        await this.createBackdoorChat(backdoorMatch._id);

        logger.info(`${methodName} - Mutual match created`, {
          userId,
          targetUserId,
          matchId: backdoorMatch._id,
        });
      }

      await backdoorMatch.save();

      logger.info(`${methodName} successful`, {
        userId,
        targetUserId,
        swipeType,
        isMatch,
        matchId: isMatch ? backdoorMatch._id : null,
      });

      return {
        success: true,
        isMatch,
        matchId: isMatch ? backdoorMatch._id : null,
        compatibilityScore: {
          sexual: backdoorMatch.sexualCompatibility,
          discretion: backdoorMatch.discretionCompatibility,
          intent: backdoorMatch.intentCompatibility,
        },
        message: isMatch ? "Discreet match found!" : "Swipe recorded privately",
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        targetProfileId,
        swipeType,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Get backdoor matches
  static async getBackdoorMatches(userId: string) {
    const methodName = "getBackdoorMatches";
    logger.info(`${methodName} called`, { userId });

    try {
      const matches = await Match.find({
        $and: [
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId) },
              { targetUserId: new mongoose.Types.ObjectId(userId) },
            ]
          },
          { mode: 'backdoor' },
          { isMatch: true },
          {
            $or: [
              { autoExpire: { $gt: new Date() } }, // Not expired
              { autoExpire: { $exists: false } } // No expiry set
            ]
          }
        ]
      })
        .populate("userId", "age")
        .populate("targetUserId", "age")
        .sort({ createdAt: -1 });

      const processedMatches = matches.map((match) => {
        const isCurrentUser = match.userId._id.toString() === userId;
        const otherUserId = isCurrentUser
          ? match.targetUserId._id
          : match.userId._id;

        return {
          _id: match._id,
          encryptedMatch: match.encryptedMatch,
          ghostMode: match.ghostMode,
          compatibilityScores: {
            sexual: match.sexualCompatibility,
            discretion: match.discretionCompatibility,
            intent: match.intentCompatibility,
          },
          autoExpire: match.autoExpire,
          lastInteraction: match.updatedAt,
          createdAt: match.createdAt,
          // Limited info for privacy
          otherUser: {
            id: otherUserId,
            age: isCurrentUser
              ? (match.targetUserId as any).age
              : (match.userId as any).age,
          },
        };
      });

      logger.info(`${methodName} successful`, {
        userId,
        matchesFound: matches.length,
      });

      return processedMatches;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Get backdoor chats
  static async getBackdoorChats(userId: string) {
    const methodName = "getBackdoorChats";
    logger.info(`${methodName} called`, { userId });

    try {
      const chats = await BackdoorChat.find({
        participants: new mongoose.Types.ObjectId(userId),
        isActive: true,
      })
        .populate("participants", "age")
        .sort({ updatedAt: -1 });

      const chatResults = chats.map((chat) => {
        const otherParticipant = chat.participants.find(
          (p: any) => p._id.toString() !== userId
        );

        // Update access tracking
        chat.lastAccessed = new Date();
        chat.accessCount += 1;
        chat.save();

        return {
          _id: chat._id,
          matchId: chat.matchId,
          encryptionEnabled: true,
          screenshotProtection: chat.screenshotProtection,
          autoDeleteMessages: chat.autoDeleteMessages,
          messageRetentionDays: chat.messageRetentionDays,
          ghostMode: chat.ghostMode,
          // Limited participant info for privacy
          participant: otherParticipant
            ? {
                id: otherParticipant._id,
                age: (otherParticipant as any).age,
              }
            : null,
          lastMessage: chat.lastMessage
            ? {
                timestamp: chat.lastMessage.timestamp,
                hasContent: true, // Don't show actual content in list
              }
            : null,
          updatedAt: chat.updatedAt,
        };
      });

      logger.info(`${methodName} successful`, {
        userId,
        chatsFound: chats.length,
      });

      return chatResults;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Update privacy settings
  static async updatePrivacySettings(userId: string, settings: any) {
    const methodName = "updatePrivacySettings";
    logger.info(`${methodName} called`, { userId, settings });

    try {
      const backdoorProfile = await BackdoorProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId),
      });

      if (!backdoorProfile) {
        logger.warn(`${methodName} - Backdoor profile not found`, { userId });
        throw new Error("Backdoor profile not found");
      }

      // Update privacy settings
      if (settings.ghostMode !== undefined)
        backdoorProfile.ghostMode = settings.ghostMode;
      if (settings.autoDeleteMessages !== undefined)
        backdoorProfile.autoDeleteMessages = settings.autoDeleteMessages;
      if (settings.screenshotProtection !== undefined)
        backdoorProfile.screenshotProtection = settings.screenshotProtection;
      if (settings.privacyLevel)
        backdoorProfile.privacyLevel = settings.privacyLevel;

      await backdoorProfile.save();

      logger.info(`${methodName} successful`, {
        userId,
        updatedSettings: {
          ghostMode: backdoorProfile.ghostMode,
          autoDeleteMessages: backdoorProfile.autoDeleteMessages,
          screenshotProtection: backdoorProfile.screenshotProtection,
          privacyLevel: backdoorProfile.privacyLevel,
        },
      });

      return {
        success: true,
        message: "Privacy settings updated",
        settings: {
          ghostMode: backdoorProfile.ghostMode,
          autoDeleteMessages: backdoorProfile.autoDeleteMessages,
          screenshotProtection: backdoorProfile.screenshotProtection,
          privacyLevel: backdoorProfile.privacyLevel,
        },
      };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        settings,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Calculate backdoor compatibility
  private static calculateBackdoorCompatibility(
    profile1: any,
    profile2: any
  ): number {
    const methodName = "calculateBackdoorCompatibility";
    logger.debug(`${methodName} called`, {
      profile1Id: profile1._id,
      profile2Id: profile2._id,
    });

    let score = 0;

    // Relationship status compatibility (30%)
    if (profile1.relationshipStatus === profile2.relationshipStatus) {
      score += 30;
    } else if (
      this.isCompatibleRelationshipStatus(
        profile1.relationshipStatus,
        profile2.relationshipStatus
      )
    ) {
      score += 20;
    }

    // Intent compatibility (25%)
    const commonIntents = profile1.intentTags.filter((intent: string) =>
      profile2.intentTags.includes(intent)
    );
    score += Math.min(25, commonIntents.length * 8);

    // Experience level compatibility (20%)
    const experienceLevels = ["beginner", "intermediate", "experienced"];
    const exp1Index = experienceLevels.indexOf(profile1.experienceLevel);
    const exp2Index = experienceLevels.indexOf(profile2.experienceLevel);
    const expDiff = Math.abs(exp1Index - exp2Index);
    score += Math.max(0, 20 - expDiff * 10);

    // Interest compatibility (15%)
    const commonInterests = profile1.interests.filter((interest: string) =>
      profile2.interests.includes(interest)
    );
    score += Math.min(15, commonInterests.length * 5);

    // Privacy level compatibility (10%)
    if (profile1.privacyLevel === profile2.privacyLevel) {
      score += 10;
    } else if (
      this.isCompatiblePrivacyLevel(
        profile1.privacyLevel,
        profile2.privacyLevel
      )
    ) {
      score += 5;
    }

    const finalScore = Math.min(100, score);

    logger.debug(`${methodName} calculated`, {
      profile1Id: profile1._id,
      profile2Id: profile2._id,
      compatibilityScore: finalScore,
      breakdown: {
        commonIntents: commonIntents.length,
        commonInterests: commonInterests.length,
        experienceDifference: expDiff,
      },
    });

    return finalScore;
  }

  // Calculate sexual compatibility
  private static calculateSexualCompatibility(
    profile1: any,
    profile2: any
  ): number {
    // This would involve decrypting preferences and comparing
    // For now, return a base score
    const score = Math.floor(Math.random() * 40) + 60; // 60-100 range
    logger.debug("calculateSexualCompatibility", {
      profile1Id: profile1._id,
      profile2Id: profile2._id,
      sexualCompatibility: score,
    });
    return score;
  }

  // Calculate discretion compatibility
  private static calculateDiscretionCompatibility(
    profile1: any,
    profile2: any
  ): number {
    let score = 50;

    if (profile1.privacyLevel === profile2.privacyLevel) score += 30;
    if (profile1.ghostMode === profile2.ghostMode) score += 20;

    const finalScore = Math.min(100, score);
    logger.debug("calculateDiscretionCompatibility", {
      profile1Id: profile1._id,
      profile2Id: profile2._id,
      discretionCompatibility: finalScore,
    });

    return finalScore;
  }

  // Calculate intent compatibility
  private static calculateIntentCompatibility(
    profile1: any,
    profile2: any
  ): number {
    const commonIntents = profile1.intentTags.filter((intent: string) =>
      profile2.intentTags.includes(intent)
    );
    const score = Math.min(100, commonIntents.length * 25);

    logger.debug("calculateIntentCompatibility", {
      profile1Id: profile1._id,
      profile2Id: profile2._id,
      commonIntents: commonIntents.length,
      intentCompatibility: score,
    });

    return score;
  }

  // Check compatible relationship statuses
  private static isCompatibleRelationshipStatus(
    status1: string,
    status2: string
  ): boolean {
    const compatiblePairs = [
      ["married", "open-relationship"],
      ["divorced", "separated"],
      ["curious", "open-relationship"],
      ["polyamorous", "open-relationship"],
    ];

    return compatiblePairs.some(
      (pair) => pair.includes(status1) && pair.includes(status2)
    );
  }

  // Check compatible privacy levels
  private static isCompatiblePrivacyLevel(
    level1: string,
    level2: string
  ): boolean {
    const privacyLevels = [
      "dont-care",
      "moderately-open",
      "somewhat-discreet",
      "ultra-private",
    ];
    const index1 = privacyLevels.indexOf(level1);
    const index2 = privacyLevels.indexOf(level2);

    return Math.abs(index1 - index2) <= 1;
  }

  // Create backdoor chat room
  private static async createBackdoorChat(matchId: mongoose.Types.ObjectId) {
    const methodName = "createBackdoorChat";
    logger.info(`${methodName} called`, { matchId });

    try {
      const backdoorMatch = await Match.findById(matchId);
      if (!backdoorMatch || backdoorMatch.mode !== 'backdoor') {
        logger.error(`${methodName} - Backdoor match not found`, { matchId });
        throw new Error("Backdoor match not found");
      }

      const backdoorChat = new BackdoorChat({
        matchId: matchId,
        participants: [backdoorMatch.userId, backdoorMatch.targetUserId],
        messages: [],
        screenshotProtection: true,
        autoDeleteMessages: true,
        messageRetentionDays: 7,
        ghostMode: backdoorMatch.ghostMode,
        invisibleToOthers: true,
      });

      await backdoorChat.save();

      logger.info(`${methodName} successful`, {
        matchId,
        chatId: backdoorChat._id,
        participants: [backdoorMatch.userId, backdoorMatch.targetUserId],
      });

      return backdoorChat;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        matchId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Get mode profile (for controller use)
  static async getModeProfile(userId: string, mode: string) {
    const methodName = "getModeProfile";
    logger.info(`${methodName} called`, { userId, mode });

    try {
      const profile = await BackdoorProfile.findOne({
        userId: new mongoose.Types.ObjectId(userId),
      });

      logger.info(`${methodName} successful`, {
        userId,
        mode,
        profileFound: !!profile,
      });

      return profile;
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        mode,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Delete backdoor profile
  static async deleteBackdoorProfile(userId: string) {
    const methodName = "deleteBackdoorProfile";
    logger.info(`${methodName} called`, { userId });

    try {
      await BackdoorProfile.deleteOne({
        userId: new mongoose.Types.ObjectId(userId),
      });

      logger.info(`${methodName} successful`, { userId });
      return { success: true };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Delete backdoor matches
  static async deleteBackdoorMatches(userId: string) {
    const methodName = "deleteBackdoorMatches";
    logger.info(`${methodName} called`, { userId });

    try {
      const result = await Match.deleteMany({
        $or: [
          { userId: new mongoose.Types.ObjectId(userId) },
          { targetUserId: new mongoose.Types.ObjectId(userId) },
        ],
        mode: 'backdoor'
      });

      logger.info(`${methodName} successful`, {
        userId,
        deletedCount: result.deletedCount,
      });

      return { success: true };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }

  // Delete backdoor chats
  static async deleteBackdoorChats(userId: string) {
    const methodName = "deleteBackdoorChats";
    logger.info(`${methodName} called`, { userId });

    try {
      const result = await BackdoorChat.deleteMany({
        participants: new mongoose.Types.ObjectId(userId),
      });

      logger.info(`${methodName} successful`, {
        userId,
        deletedCount: result.deletedCount,
      });

      return { success: true };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error(`${methodName} failed`, {
        userId,
        error: errorMessage,
        stack: errorStack,
      });
      throw error;
    }
  }
}
