import { Request, Response } from "express";
import { BackdoorService } from "../services/modes/backdoor/backdoorService";
import { SecureAuthFlow } from "../utils/secureAuthFlow";
import { EncryptedRequest } from "../middleware/security/apiEncryptionMiddleware";

// Extend Request interface to include user (matching auth middleware)
interface AuthenticatedRequest extends EncryptedRequest {
  user?: {
    id?: string;
    email: string;
    [key: string]: any;
  };
}

// Backdoor Love Controller - Ultra Private Adult Dating
export class BackdoorController {
  // Update privacy settings with secure authentication flow
  static async updatePrivacySettings(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "AUTH_REQUIRED",
          message: "User not authenticated"
        });
        return res.status(401).json(response);
      }

      // Extract secure credentials from encrypted request
      const credentials = SecureAuthFlow.extractSecureCredentials(req);
      const settings = credentials;

      // Validate settings object
      if (!settings || typeof settings !== "object") {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "INVALID_SETTINGS",
          message: "Settings object is required"
        });
        return res.status(400).json(response);
      }

      // Validate individual settings
      if (
        settings.ghostMode !== undefined &&
        typeof settings.ghostMode !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid ghost mode value",
          message: "Ghost mode must be boolean (true/false)",
          code: "INVALID_GHOST_MODE",
        });
      }

      if (
        settings.autoDeleteMessages !== undefined &&
        typeof settings.autoDeleteMessages !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid auto delete value",
          message: "Auto delete messages must be boolean (true/false)",
          code: "INVALID_AUTO_DELETE",
        });
      }

      if (
        settings.screenshotProtection !== undefined &&
        typeof settings.screenshotProtection !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid screenshot protection value",
          message: "Screenshot protection must be boolean (true/false)",
          code: "INVALID_SCREENSHOT_PROTECTION",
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
          message: `Privacy level must be one of: ${validPrivacyLevels.join(
            ", "
          )}`,
          code: "INVALID_PRIVACY_LEVEL",
        });
      }

      const result = await BackdoorService.updatePrivacySettings(
        userId,
        settings
      );

      const response = SecureAuthFlow.createSecureResponse(true, {
        data: result
      });
      res.json(response);
    } catch (error: any) {
      console.error("Error updating privacy settings:", error);
      SecureAuthFlow.handleAuthError(req, res, error, 'backdoor');
    }
  }

  // Get sexual preferences (decrypted) with secure authentication flow
  static async getSexualPreferences(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "AUTH_REQUIRED",
          message: "User not authenticated"
        });
        return res.status(401).json(response);
      }

      // Additional security check for sensitive data
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          error: "Invalid authentication",
          message: "Valid Bearer token required for sensitive data access",
          code: "INVALID_AUTH_HEADER",
        });
      }

      const profile = await BackdoorService.getModeProfile(userId, "backdoor");

      if (!profile) {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "PROFILE_NOT_FOUND",
          message: "Backdoor profile not found"
        });
        return res.status(404).json(response);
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
          message: "Unable to decrypt sexual preferences",
          code: "DECRYPTION_ERROR",
        });
      }

      const response = SecureAuthFlow.createSecureResponse(true, {
        preferences: decryptedPreferences,
        lastUpdated: profile.updatedAt,
      });
      res.json(response);
    } catch (error: any) {
      console.error("Error getting sexual preferences:", error);
      SecureAuthFlow.handleAuthError(req, res, error, 'backdoor');
    }
  }

  // Update sexual preferences (encrypted) with secure authentication flow
  static async updateSexualPreferences(
    req: AuthenticatedRequest,
    res: Response
  ) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "AUTH_REQUIRED",
          message: "User not authenticated"
        });
        return res.status(401).json(response);
      }

      // Extract secure credentials from encrypted request
      const credentials = SecureAuthFlow.extractSecureCredentials(req);
      const { sexualPreferences } = credentials;

      // Validate sexual preferences object
      if (!sexualPreferences) {
        return res.status(400).json({
          success: false,
          error: "Missing required field",
          message: "Sexual preferences object is required",
          code: "MISSING_SEXUAL_PREFERENCES",
        });
      }

      if (
        typeof sexualPreferences !== "object" ||
        Array.isArray(sexualPreferences)
      ) {
        return res.status(400).json({
          success: false,
          error: "Invalid sexual preferences",
          message: "Sexual preferences must be an object",
          code: "INVALID_SEXUAL_PREFERENCES",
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
          message: "Sexual preferences cannot be empty",
          code: "EMPTY_PREFERENCES",
        });
      }

      const invalidFields = providedFields.filter(
        (field) => !allowedFields.includes(field)
      );
      if (invalidFields.length > 0) {
        return res.status(400).json({
          success: false,
          error: "Invalid preference fields",
          message: `Invalid fields: ${invalidFields.join(
            ", "
          )}. Allowed: ${allowedFields.join(", ")}`,
          code: "INVALID_PREFERENCE_FIELDS",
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
            message: `${field} must be an array`,
            code: "INVALID_ARRAY_FIELD",
          });
        }
      }

      // Get backdoor profile
      const profile = await BackdoorService.getModeProfile(userId, "backdoor");

      if (!profile) {
        return res.status(404).json({
          success: false,
          error: "Profile not found",
          message: "Backdoor profile not found",
          code: "PROFILE_NOT_FOUND",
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
          message: "Unable to encrypt sexual preferences",
          code: "ENCRYPTION_ERROR",
        });
      }

      const response = SecureAuthFlow.createSecureResponse(true, {
        message: "Sexual preferences updated and encrypted",
        updated: true,
        timestamp: new Date(),
      });
      res.json(response);
    } catch (error: any) {
      console.error("Error updating sexual preferences:", error);
      SecureAuthFlow.handleAuthError(req, res, error, 'backdoor');
    }
  }

  // Emergency delete - immediately delete all backdoor data with secure authentication flow
  static async emergencyDelete(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        const response = SecureAuthFlow.createSecureResponse(false, null, {
          code: "AUTH_REQUIRED",
          message: "User not authenticated"
        });
        return res.status(401).json(response);
      }

      // Extract secure credentials from encrypted request
      const credentials = SecureAuthFlow.extractSecureCredentials(req);
      const { confirmDelete } = credentials;

      // Validate confirmation
      if (!confirmDelete) {
        return res.status(400).json({
          success: false,
          error: "Confirmation required",
          message: "Confirmation string is required for emergency delete",
          code: "MISSING_CONFIRMATION",
        });
      }

      if (confirmDelete !== "DELETE_ALL_BACKDOOR_DATA") {
        return res.status(400).json({
          success: false,
          error: "Invalid confirmation",
          message: 'Send confirmDelete: "DELETE_ALL_BACKDOOR_DATA" to confirm',
          code: "INVALID_CONFIRMATION",
        });
      }

      // Additional security: Check if user actually has backdoor data
      const profile = await BackdoorService.getModeProfile(userId, "backdoor");
      if (!profile) {
        return res.status(404).json({
          success: false,
          error: "No backdoor data found",
          message: "No backdoor data exists for this user",
          code: "NO_BACKDOOR_DATA",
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
          message: "Some backdoor data could not be deleted",
          code: "PARTIAL_DELETE_FAILURE",
        });
      }

      const response = SecureAuthFlow.createSecureResponse(true, {
        message: "All backdoor data permanently deleted",
        success: true,
        timestamp: new Date(),
        deletedItems: ["profile", "matches", "chats"],
      });
      res.json(response);
    } catch (error: any) {
      console.error("Error in emergency delete:", error);
      SecureAuthFlow.handleAuthError(req, res, error, 'backdoor');
    }
  }
}
