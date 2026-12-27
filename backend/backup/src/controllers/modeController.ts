import { ModeService } from '../services/modes/modeService';
import { Request, Response } from 'express';

// Mode Management Controller
export class ModeController {
  
  // Get user's current modes and settings
  static async getUserModes(req: Request, res: Response) {
    console.log(`[ModeController] getUserModes called by user: ${req.user?.id}`);
    try {
      const userId = req.user?.id;
      if (!userId) {
        console.warn(`[ModeController] getUserModes failed: User not authenticated`);
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const userModes = await ModeService.getUserModes(userId);

      console.log(`[ModeController] getUserModes success for user: ${userId}`);
      res.json({
        success: true,
        data: {
          modes: userModes.modes,
          currentActiveMode: userModes.currentActiveMode,
          setupCompleted: userModes.setupCompleted,
          lastModeSwitch: userModes.lastModeSwitch,
          modeUsageStats: userModes.modeUsageStats
        }
      });
    } catch (error) {
      console.error('[ModeController] Error getting user modes:', error);
      res.status(500).json({ 
        error: 'Failed to get user modes',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Toggle specific mode on/off
  static async toggleMode(req: Request, res: Response) {
    console.log(`[ModeController] toggleMode called by user: ${req.user?.id}, mode: ${req.body.mode}, enable: ${req.body.enable}`);
    try {
      const userId = req.user?.id;
      if (!userId) {
        console.warn(`[ModeController] toggleMode failed: User not authenticated`);
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { mode, enable } = req.body;
      
      // Validate mode
      if (!['ninja', 'backdoor', 'roam'].includes(mode)) {
        console.warn(`[ModeController] toggleMode failed: Invalid mode specified`);
        return res.status(400).json({ error: 'Invalid mode specified' });
      }
      
      // Validate enable parameter
      if (typeof enable !== 'boolean') {
        console.warn(`[ModeController] toggleMode failed: Enable parameter must be boolean`);
        return res.status(400).json({ error: 'Enable parameter must be boolean' });
      }

      const result = await ModeService.toggleMode(userId, mode, enable);

      console.log(`[ModeController] toggleMode success for user: ${userId}, mode: ${mode}, enable: ${enable}`);
      res.json({
        success: true,
        message: `${mode} mode ${enable ? 'enabled' : 'disabled'}`,
        data: result
      });
    } catch (error) {
      console.error('[ModeController] Error toggling mode:', error);
      res.status(500).json({ 
        error: 'Failed to toggle mode',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Switch active mode
  static async switchActiveMode(req: Request, res: Response) {
    console.log(`[ModeController] switchActiveMode called by user: ${req.user?.id}, mode: ${req.body.mode}`);
    try {
      const userId = req.user?.id;
      if (!userId) {
        console.warn(`[ModeController] switchActiveMode failed: User not authenticated`);
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { mode } = req.body;
      
      // Validate mode
      if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
        console.warn(`[ModeController] switchActiveMode failed: Invalid mode specified`);
        return res.status(400).json({ error: 'Invalid mode specified' });
      }

      const result = await ModeService.switchActiveMode(userId, mode);

      console.log(`[ModeController] switchActiveMode success for user: ${userId}, mode: ${mode}`);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('[ModeController] Error switching active mode:', error);
      res.status(400).json({ 
        error: 'Failed to switch mode',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Complete setup for specific mode
  static async completeSetup(req: Request, res: Response) {
    console.log(`[ModeController] completeSetup called by user: ${req.user?.id}, mode: ${req.params.mode}, setupData: ${JSON.stringify(req.body)}`);
    try {
      const userId = req.user?.id;
      if (!userId) {
        console.warn(`[ModeController] completeSetup failed: User not authenticated`);
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { mode } = req.params;
      const setupData = req.body;
      
      // Validate mode
      if (!['ninja', 'backdoor', 'roam'].includes(mode)) {
        console.warn(`[ModeController] completeSetup failed: Invalid mode specified`);
        return res.status(400).json({ error: 'Invalid mode specified' });
      }

      // Validate setup data based on mode
      const validationError = ModeController.validateSetupData(mode, setupData);
      if (validationError) {
        console.warn(`[ModeController] completeSetup failed: ${validationError}`);
        return res.status(400).json({ error: validationError });
      }

      const result = await ModeService.completeSetup(userId, mode as any, setupData);

      console.log(`[ModeController] completeSetup success for user: ${userId}, mode: ${mode}`);
      res.json({
        success: true,
        message: `${mode} mode setup completed successfully`,
        data: result
      });
    } catch (error) {
      console.error('[ModeController] Error completing setup:', error);
      res.status(500).json({ 
        error: 'Failed to complete setup',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Get mode-specific profile
  static async getModeProfile(req: Request, res: Response) {
    console.log(`[ModeController] getModeProfile called by user: ${req.user?.id}, mode: ${req.params.mode}`);
    try {
      const userId = req.user?.id;
      if (!userId) {
        console.warn(`[ModeController] getModeProfile failed: User not authenticated`);
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const { mode } = req.params;
      
      // Validate mode
      if (!['ninja', 'backdoor', 'roam'].includes(mode)) {
        console.warn(`[ModeController] getModeProfile failed: Invalid mode specified`);
        return res.status(400).json({ error: 'Invalid mode specified' });
      }

      const profile = await ModeService.getModeProfile(userId, mode as any);

      if (!profile) {
        console.warn(`[ModeController] getModeProfile failed: ${mode} profile not found for user: ${userId}`);
        return res.status(404).json({ error: `${mode} profile not found` });
      }

      // For backdoor mode, decrypt preferences before sending
      let responseData = profile.toObject();
      if (mode === 'backdoor') {
        // Type guard to check if this is a backdoor profile with decryptPreferences method
        if ('decryptPreferences' in profile && typeof profile.decryptPreferences === 'function') {
          responseData.sexualPreferences = profile.decryptPreferences();
          delete responseData.encryptedPreferences; // Don't send encrypted data
        }
      }

      console.log(`[ModeController] getModeProfile success for user: ${userId}, mode: ${mode}`);
      res.json({
        success: true,
        data: responseData
      });
    } catch (error) {
      console.error('[ModeController] Error getting mode profile:', error);
      res.status(500).json({ 
        error: 'Failed to get mode profile',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Validate setup data based on mode
  private static validateSetupData(mode: string, data: any): string | null {
    switch (mode) {
      case 'ninja':
        if (data.shortIntro && data.shortIntro.length > 50) {
          return 'Short intro must be 50 characters or less';
        }
        if (data.anonymousName && data.anonymousName.length > 20) {
          return 'Anonymous name must be 20 characters or less';
        }
        break;
        
      case 'backdoor':
        const validRelationshipStatuses = [
          'single', 'married', 'open-relationship', 'divorced', 'complicated', 'separated', 'polyamorous', 'curious'
        ];
        if (!data.relationshipStatus || !validRelationshipStatuses.includes(data.relationshipStatus)) {
          return 'Valid relationship status is required';
        }
        
        const validExperienceLevels = ['beginner', 'intermediate', 'experienced', 'expert'];
        if (!data.experienceLevel || !validExperienceLevels.includes(data.experienceLevel)) {
          return 'Valid experience level is required';
        }

        const validEncounterTypes = [
          'one-time', 'ongoing', 'casual', 'regular', 'friends-plus', 'see-what-happens'
        ];
        if (!data.encounterType || !validEncounterTypes.includes(data.encounterType)) {
          return 'Valid encounter type is required';
        }

        const validPrivacyLevels = [
          'ultra-private', 'very-private', 'private', 'discreet', 'somewhat-discreet', 'moderately-open', 'dont-care'
        ];
        if (!data.privacyLevel || !validPrivacyLevels.includes(data.privacyLevel)) {
          return 'Valid privacy level is required';
        }

        const validPreferredDistances = [
          'nearby', 'within-city', 'flexible', 'anywhere', 'same-city', 'regional'
        ];
        if (!data.preferredDistance || !validPreferredDistances.includes(data.preferredDistance)) {
          return 'Valid preferred distance is required';
        }

        const validIntentTags = [
          'discreet', 'spice-up', 'adventure', 'exploration', 'no-strings', 'chemistry', 'emotional', 'physical', 'confidence', 'experiment'
        ];
        if (data.intentTags && Array.isArray(data.intentTags)) {
          for (const tag of data.intentTags) {
            if (!validIntentTags.includes(tag)) {
              return `Invalid intent tag: ${tag}`;
            }
          }
        }

        const validInterests = [
          'adventurous', 'open-to-explore', 'passionate', 'spontaneous', 'intimate', 'experimental', 'traditional', 'kinky'
        ];
        if (data.interests && Array.isArray(data.interests)) {
          for (const interest of data.interests) {
            if (!validInterests.includes(interest)) {
              return `Invalid interest: ${interest}`;
            }
          }
        }

        // Sexual Preferences Subfields
        if (data.sexualPreferences) {
          const validKinks = [
            'adventure', 'roleplay', 'outdoor', 'romantic', 'spontaneous'
          ];
          if (data.sexualPreferences.kinks && Array.isArray(data.sexualPreferences.kinks)) {
            for (const kink of data.sexualPreferences.kinks) {
              if (!validKinks.includes(kink)) {
                return `Invalid kink: ${kink}`;
              }
            }
          }

          const validBoundaries = [
            'patience', 'safety', 'respect', 'communication', 'consent'
          ];
          if (data.sexualPreferences.boundaries && Array.isArray(data.sexualPreferences.boundaries)) {
            for (const boundary of data.sexualPreferences.boundaries) {
              if (!validBoundaries.includes(boundary)) {
                return `Invalid boundary: ${boundary}`;
              }
            }
          }

          const validSexualInterests = [
            'discovery', 'intimacy', 'passion', 'connection', 'adventure'
          ];
          if (data.sexualPreferences.interests && Array.isArray(data.sexualPreferences.interests)) {
            for (const interest of data.sexualPreferences.interests) {
              if (!validSexualInterests.includes(interest)) {
                return `Invalid sexual interest: ${interest}`;
              }
            }
          }

          const validLimits = [
            'pressure', 'rushing', 'disrespect', 'unsafe'
          ];
          if (data.sexualPreferences.limits && Array.isArray(data.sexualPreferences.limits)) {
            for (const limit of data.sexualPreferences.limits) {
              if (!validLimits.includes(limit)) {
                return `Invalid limit: ${limit}`;
              }
            }
          }

          const validDesires = [
            'adventure', 'connection', 'passion', 'intimacy', 'exploration'
          ];
          if (data.sexualPreferences.desires && Array.isArray(data.sexualPreferences.desires)) {
            for (const desire of data.sexualPreferences.desires) {
              if (!validDesires.includes(desire)) {
                return `Invalid desire: ${desire}`;
              }
            }
          }
        }
        break;
        
      case 'roam':
        if (!data.activityPreferences || !Array.isArray(data.activityPreferences) || data.activityPreferences.length === 0) {
          return 'At least one activity preference is required';
        }
        
        if (data.activityRadius && (data.activityRadius < 5 || data.activityRadius > 100)) {
          return 'Activity radius must be between 5 and 100 miles';
        }
        break;
    }
    
    return null;
  }

  static async generatePillowTalkLetter(
    req: Request,
    res: Response
  ): Promise<void> {
    // use the ModeService to generate the sentence
    const { pillowTalkLetter } = req.body;
    const generatedResponse = await ModeService.generatePillowTalkLetter(pillowTalkLetter);
    if (generatedResponse.success) {
      res.status(200).json(generatedResponse);
    } else {
      res.status(500).json(generatedResponse);
    }
  } 


}