import { Request, Response } from "express";
import { BackdoorService } from "../services/modes/backdoor/backdoorService";

// Backdoor Love Controller - Ultra Private Adult Dating
export class BackdoorController {
  // Update privacy settings
  static async updatePrivacySettings(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const settings = req.body;

      // Validate settings object
      if (!settings || typeof settings !== "object") {
        return res.status(400).json({
          success: false,
          error: "Settings object is required"
        });
      }

      // Validate individual settings
      if (
        settings.ghostMode !== undefined &&
        typeof settings.ghostMode !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid ghost mode value",
          message: "Ghost mode must be boolean (true/false)"
        });
      }

      if (
        settings.autoDeleteMessages !== undefined &&
        typeof settings.autoDeleteMessages !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid auto delete value",
          message: "Auto delete messages must be boolean (true/false)"
        });
      }

      if (
        settings.screenshotProtection !== undefined &&
        typeof settings.screenshotProtection !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid screenshot protection value",
          message: "Screenshot protection must be boolean (true/false)"
        });
      }

      const validPrivacyLevels = [
        "ultra-private",
        "somewhat-discreet",
        "moderately-open",
        "dont-care",
      ];
      if (
        settings.privacyLevel &&
        !validPrivacyLevels.includes(settings.privacyLevel)
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid privacy level",
          message: `Privacy level must be one of: ${validPrivacyLevels.join(", ")}`
        });
      }

      const result = await BackdoorService.updatePrivacySettings(
        userId,
        settings
      );

      res.json({
        success: true,
        data: result
      });
    } catch (error: any) {
      console.error("Error updating privacy settings:", error);
      res.status(500).json({
        success: false,
        error: 'Failed to update privacy settings',
        details: error.message
      });
    }
  }

  // Get sexual preferences (decrypted)
  static async getSexualPreferences(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      // Additional security check for sensitive data
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          error: "Invalid authentication",
          message: "Valid Bearer token required for sensitive data access"
        });
      }

      const profile = await BackdoorService.getModeProfile(userId, "backdoor");

      if (!profile) {
        return res.status(404).json({
          success: false,
          error: "Backdoor profile not found"
        });
      }

      let decryptedPreferences = {};
      try {
        decryptedPreferences = (profile as any).decryptPreferences
          ? (profile as any).decryptPreferences()
          : {};
      } catch (decryptError) {
        console.error("Decryption error:", decryptError);
        return res.status(500).json({
          success: false,
          error: "Decryption failed",
          message: "Unable to decrypt sexual preferences"
        });
      }

      res.json({
        success: true,
        data: {
          preferences: decryptedPreferences,
          lastUpdated: profile.updatedAt
        }
      });
    } catch (error: any) {
      console.error("Error getting sexual preferences:", error);
      res.status(500).json({
        success: false,
        error: 'Failed to get sexual preferences',
        details: error.message
      });
    }
  }

  // Update sexual preferences (encrypted)
  static async updateSexualPreferences(
    req: Request,
    res: Response
  ) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { sexualPreferences } = req.body;

      // Validate sexual preferences object
      if (!sexualPreferences) {
        return res.status(400).json({
          success: false,
          error: "Missing required field",
          message: "Sexual preferences object is required"
        });
      }

      if (
        typeof sexualPreferences !== "object" ||
        Array.isArray(sexualPreferences)
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid sexual preferences",
          message: "Sexual preferences must be an object"
        });
      }

      // Validate preferences structure
      const allowedFields = [
        "kinks",
        "boundaries",
        "experience",
        "interests",
        "limits",
        "desires",
      ];
      const providedFields = Object.keys(sexualPreferences);

      if (providedFields.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Empty preferences",
          message: "Sexual preferences cannot be empty"
        });
      }

      const invalidFields = providedFields.filter(
        (field) => !allowedFields.includes(field)
      );
      if (invalidFields.length > 0) {
        return res.status(400).json({
          success: false,
          error: "Invalid preference fields",
          message: `Invalid fields: ${invalidFields.join(", ")}. Allowed: ${allowedFields.join(", ")}`
        });
      }

      // Validate array fields
      const arrayFields = [
        "kinks",
        "boundaries",
        "interests",
        "limits",
        "desires",
      ];
      for (const field of arrayFields) {
        if (
          sexualPreferences[field] &&
          !Array.isArray(sexualPreferences[field])
        ) {
          return res.status(400).json({
            success: false,
            error: `Invalid ${field} format`,
            message: `${field} must be an array`
          });
        }
      }

      // Get backdoor profile
      const profile = await BackdoorService.getModeProfile(userId, "backdoor");

      if (!profile) {
        return res.status(404).json({
          success: false,
          error: "Profile not found",
          message: "Backdoor profile not found"
        });
      }

      // Encrypt and save preferences
      try {
        (profile as any).encryptPreferences(sexualPreferences);
        await profile.save();
      } catch (encryptError) {
        console.error("Encryption error:", encryptError);
        return res.status(500).json({
          success: false,
          error: "Encryption failed",
          message: "Unable to encrypt sexual preferences"
        });
      }

      res.json({
        success: true,
        data: {
          message: "Sexual preferences updated and encrypted",
          updated: true,
          timestamp: new Date()
        }
      });
    } catch (error: any) {
      console.error("Error updating sexual preferences:", error);
      res.status(500).json({
        success: false,
        error: 'Failed to update sexual preferences',
        details: error.message
      });
    }
  }

  // Emergency delete - immediately delete all backdoor data
  static async emergencyDelete(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'User not authenticated'
        });
      }

      const { confirmDelete } = req.body;

      // Validate confirmation
      if (!confirmDelete) {
        return res.status(400).json({
          success: false,
          error: "Confirmation required",
          message: "Confirmation string is required for emergency delete"
        });
      }

      if (confirmDelete !== "DELETE_ALL_BACKDOOR_DATA") {
        return res.status(400).json({
          success: false,
          error: "Invalid confirmation",
          message: 'Send confirmDelete: "DELETE_ALL_BACKDOOR_DATA" to confirm'
        });
      }

      // Additional security: Check if user actually has backdoor data
      const profile = await BackdoorService.getModeProfile(userId, "backdoor");
      if (!profile) {
        return res.status(404).json({
          success: false,
          error: "No backdoor data found",
          message: "No backdoor data exists for this user"
        });
      }

      // Delete all backdoor data for user
      const deletionResults = await Promise.allSettled([
        BackdoorService.deleteBackdoorProfile(userId),
        BackdoorService.deleteBackdoorMatches(userId),
        BackdoorService.deleteBackdoorChats(userId),
      ]);

      // Check if any deletions failed
      const failedDeletions = deletionResults.filter(
        (result) => result.status === "rejected"
      );
      if (failedDeletions.length > 0) {
        console.error("Some deletions failed:", failedDeletions);
        return res.status(500).json({
          success: false,
          error: "Partial deletion failure",
          message: "Some backdoor data could not be deleted"
        });
      }

      res.json({
        success: true,
        data: {
          message: "All backdoor data permanently deleted",
          success: true,
          timestamp: new Date(),
          deletedItems: ["profile", "matches", "chats"]
        }
      });
    } catch (error: any) {
      console.error("Error in emergency delete:", error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete backdoor data',
        details: error.message
      });
    }
  }
}
