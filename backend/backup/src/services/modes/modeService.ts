import { UserModes } from '../../models/UserModes';
import { NinjaProfile } from '../../models/NinjaProfile';
import { BackdoorProfile } from '../../models/BackdoorProfile';
import { RoamProfile } from '../../models/RoamProfile';
import mongoose from 'mongoose';
import { log } from 'console';
import axios from 'axios';

// Mode Management Service
export class ModeService {
  
  // Get user's current modes
  static async getUserModes(userId: string) {
    try {
      let userModes = await UserModes.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      
      // Create default modes if doesn't exist
      if (!userModes) {
        userModes = new UserModes({
          userId: new mongoose.Types.ObjectId(userId),
          modes: {
            swipeSizzle: true,
            ninja: false,
            backdoor: false,
            roam: false
          },
          currentActiveMode: 'swipeSizzle',
          setupCompleted: {
            swipeSizzle: true,
            ninja: false,
            backdoor: false,
            roam: false
          }
        });
        await userModes.save();
      }
      
      return userModes;
    } catch (error) {
      console.error('Error getting user modes:', error);
      throw error;
    }
  }

  // Toggle specific mode on/off
  static async toggleMode(userId: string, mode: 'ninja' | 'backdoor' | 'roam', enable: boolean) {
    try {
      const userModes = await this.getUserModes(userId);
      
      // Update mode status
      userModes.modes[mode] = enable;
      userModes.lastModeSwitch = new Date();
      
      // If enabling mode for first time, mark setup as needed
      if (enable && !userModes.setupCompleted[mode]) {
        userModes.setupCompleted[mode] = false;
      }
      
      // If disabling current active mode, switch to swipeSizzle
      if (!enable && userModes.currentActiveMode === mode) {
        userModes.currentActiveMode = 'swipeSizzle';
      }
      
      await userModes.save();
      
      return {
        success: true,
        modes: userModes.modes,
        needsSetup: enable && !userModes.setupCompleted[mode],
        currentActiveMode: userModes.currentActiveMode
      };
    } catch (error) {
      console.error('Error toggling mode:', error);
      throw error;
    }
  }

  // Switch active mode
  static async switchActiveMode(userId: string, mode: 'swipeSizzle' | 'ninja' | 'backdoor' | 'roam') {
    try {
      const userModes = await this.getUserModes(userId);
      
      // Check if mode is enabled
      if (mode !== 'swipeSizzle' && !userModes.modes[mode]) {
        throw new Error(`${mode} mode is not enabled`);
      }
      
      // Check if setup is completed for the mode
      if (!userModes.setupCompleted[mode]) {
        throw new Error(`${mode} mode setup not completed`);
      }
      
      // Update active mode and usage stats
      userModes.currentActiveMode = mode;
      userModes.lastModeSwitch = new Date();
      userModes.modeUsageStats[mode].lastUsed = new Date();
      
      await userModes.save();
      
      return {
        success: true,
        currentActiveMode: mode,
        message: `Switched to ${mode} mode`
      };
    } catch (error) {
      console.error('Error switching active mode:', error);
      throw error;
    }
  }

  // Complete setup for specific mode
  static async completeSetup(userId: string, mode: 'ninja' | 'backdoor' | 'roam', setupData: any) {
    try {
      const userModes = await this.getUserModes(userId);
      
      // Check if mode is enabled
      if (!userModes.modes[mode]) {
        throw new Error(`${mode} mode is not enabled`);
      }
      
      let profileId;
      
      // Create mode-specific profile
      switch (mode) {
        case 'ninja':
          profileId = await this.setupNinjaProfile(userId, setupData);
          break;
        case 'backdoor':
          profileId = await this.setupBackdoorProfile(userId, setupData);
          break;
        case 'roam':
          profileId = await this.setupRoamProfile(userId, setupData);
          break;
      }
      
      // Update setup completion and profile reference
      userModes.setupCompleted[mode] = true;
      userModes.profileReferences[`${mode}ProfileId`] = profileId;
      
      await userModes.save();
      
      return {
        success: true,
        message: `${mode} mode setup completed`,
        profileId,
        canSwitchToMode: true
      };
    } catch (error) {
      console.error('Error completing setup:', error);
      throw error;
    }
  }

  // Setup Ninja Profile
  private static async setupNinjaProfile(userId: string, setupData: any) {
    const ninjaProfile = new NinjaProfile({
      userId: new mongoose.Types.ObjectId(userId),
      anonymousName: setupData.anonymousName || this.generateAnonymousName(),
      ageRange: setupData.ageRange || '25-30',
      cityOnly: setupData.cityOnly || 'Unknown',
      shortIntro: setupData.shortIntro || 'Mystery awaits...',
      voiceMessage: setupData.voiceMessage || null,
      allowSecretMessage: setupData.allowSecretMessage !== false,
      revealAfterMatch: setupData.revealAfterMatch !== false
    });
    
    await ninjaProfile.save();
    return ninjaProfile._id;
  }

  // Setup Backdoor Profile
  private static async setupBackdoorProfile(userId: string, setupData: any) {
    const profileData: any = {
      userId: new mongoose.Types.ObjectId(userId),
      relationshipStatus: setupData.relationshipStatus,
      intentTags: setupData.intentTags,
      experienceLevel: setupData.experienceLevel,
      interests: setupData.interests,
      encounterType: setupData.encounterType,
      privacyLevel: setupData.privacyLevel,
      preferredDistance: setupData.preferredDistance,
      pillowTalkLetter: setupData.pillowTalkLetter,
      isActive: true,
      setupCompleted: true,
      ghostMode: setupData.ghostMode ?? true,
      autoDeleteMessages: setupData.autoDeleteMessages ?? true,
      screenshotProtection: setupData.screenshotProtection ?? true,
      lastActiveBackdoor: new Date(),
    };

    // Save sexual preferences subfields
    if (setupData.sexualPreferences) {
      profileData.kinks = setupData.sexualPreferences.kinks || [];
      profileData.boundaries = setupData.sexualPreferences.boundaries || [];
      profileData.sexualInterests = setupData.sexualPreferences.interests || [];
      profileData.limits = setupData.sexualPreferences.limits || [];
      profileData.desires = setupData.sexualPreferences.desires || [];

      // Encrypt and save the whole object as a string
      const tempProfile = new BackdoorProfile(profileData);
      tempProfile.encryptPreferences(setupData.sexualPreferences);
      profileData.encryptedPreferences = tempProfile.encryptedPreferences; // This is a string!
    }

    await BackdoorProfile.findOneAndUpdate(
      { userId: new mongoose.Types.ObjectId(userId) },
      profileData,
      { upsert: true, new: true, runValidators: true }
    );
  }

  // Setup Roam Profile
  private static async setupRoamProfile(userId: string, setupData: any) {
    const roamProfile = new RoamProfile({
      userId: new mongoose.Types.ObjectId(userId),
      activityPreferences: setupData.activityPreferences || [],
      availabilityCalendar: setupData.availabilityCalendar || {
        weekdays: true,
        weekends: true,
        evenings: true,
        mornings: false
      },
      justFriends: setupData.justFriends !== false,
      groupActivities: setupData.groupActivities !== false,
      travelCompanion: setupData.travelCompanion || false,
      activityRadius: setupData.activityRadius || 25,
      socialEnergyLevel: setupData.socialEnergyLevel || 'moderate',
      groupSize: setupData.groupSize || 'any'
    });
    
    await roamProfile.save();
    return roamProfile._id;
  }

  // Generate random anonymous name
  private static generateAnonymousName(): string {
    const adjectives = ['Mysterious', 'Curious', 'Adventurous', 'Charming', 'Enigmatic', 'Playful'];
    const nouns = ['Soul', 'Heart', 'Spirit', 'Dreamer', 'Explorer', 'Wanderer'];
    
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 99) + 1;
    
    return `${adj}${noun}${num}`;
  }

  // Get mode-specific profile
  static async getModeProfile(userId: string, mode: 'ninja' | 'backdoor' | 'roam') {
    try {
      const userModes = await this.getUserModes(userId);
      const profileId = userModes.profileReferences[`${mode}ProfileId`];
      
      if (!profileId) {
        return null;
      }
      
      let profile;
      switch (mode) {
        case 'ninja':
          profile = await NinjaProfile.findById(profileId);
          break;
        case 'backdoor':
          profile = await BackdoorProfile.findById(profileId);
          break;
        case 'roam':
          profile = await RoamProfile.findById(profileId);
          break;
      }
      
      return profile;
    } catch (error) {
      console.error('Error getting mode profile:', error);
      throw error;
    }
  }


  static async generatePillowTalkLetter(pillowTalkLetter: string) {
      const GROQ_API_KEY = process.env.GROQ_API_KEY;
      const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
      // use gorq to generate pillow talk letter using generateWingmanSuggestions
      const systemPrompt = `You are an AI assistant for a dating app. Generate a list of 10 unique bios based on the provided pillowTalkLetter. Respond with only the JSON array, no extra text.`;
      const prompt = 'pillowTalkLetter: ' + pillowTalkLetter;
  
      const response = await axios.post(
        GROQ_API_URL,
        {
          model: "meta-llama/llama-4-scout-17b-16e-instruct",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        },
        {
          headers: {
            Authorization: `Bearer ${GROQ_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );
      const data = response.data as {
        choices: { message: { content: string } }[];
      };
      let text = data.choices[0].message.content;
      console.log("Raw AI response:", text);
  
      // Remove code fences and trim
      text = text.replace(/```json|```/g, "").trim();
  
      try {
        return { success: true, bios: JSON.parse(text) };
      } catch (error: any) {
        console.error("generatePillowTalkLetter error", { error });
        return {
          success: false,
          error: error.message || "Failed to generate letter",
        };
      }
    }


}