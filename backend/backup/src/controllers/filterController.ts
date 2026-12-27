import { Request, Response } from "express";
import {
  createOrUpdateFilterService,


  getUserFilterService,
  deleteUserFilterService,
  getFilteredUsersService,
  getAllUserFiltersService,
  createDefaultFiltersForAllModesService,
} from "../services/filtering/legacy/filterService";

// Create or update user filter
export const createOrUpdateFilter = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.query;
    
    // Require explicit mode specification
    if (!mode) {
      return res.status(400).json({
        message: 'Mode parameter is required. Must specify: swipeSizzle, ninja, backdoor, or roam'
      });
    }
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode as string)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    const filter = await createOrUpdateFilterService(userId, req.body, mode as any);
    res.status(200).json({
      message: `Filter saved successfully for ${mode} mode`,
      filter,
      mode
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get user's current filter
export const getUserFilter = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.query;
    
    // Require explicit mode specification
    if (!mode) {
      return res.status(400).json({
        message: 'Mode parameter is required. Must specify: swipeSizzle, ninja, backdoor, or roam'
      });
    }
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode as string)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    const filter = await getUserFilterService(userId, mode as any);
    res.status(200).json({
      ...filter,
      mode
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Delete user filter (reset to defaults)
export const deleteUserFilter = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.query;
    
    // Require explicit mode specification
    if (!mode) {
      return res.status(400).json({
        message: 'Mode parameter is required. Must specify: swipeSizzle, ninja, backdoor, or roam'
      });
    }
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode as string)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    await deleteUserFilterService(userId, mode as any);
    res.status(200).json({ 
      message: `Filter deleted successfully for ${mode} mode`,
      mode
    });
  } catch (error: any) {
    const status = error.message.includes("not found") ? 404 : 500;
    res.status(status).json({ message: error.message });
  }
};

// Get filtered users based on current user's filter preferences
export const getFilteredUsers = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.query;
    
    // Require explicit mode specification
    if (!mode) {
      return res.status(400).json({
        message: 'Mode parameter is required. Must specify: swipeSizzle, ninja, backdoor, or roam'
      });
    }
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode as string)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    // Get current user's location from query params (optional)
    const { latitude, longitude } = req.query;
    let currentUserLocation;

    if (latitude && longitude) {
      currentUserLocation = {
        latitude: parseFloat(latitude as string),
        longitude: parseFloat(longitude as string),
      };
    }

    const filteredUsers = await getFilteredUsersService(
      userId,
      mode as any,
      currentUserLocation
    );
    
    res.status(200).json({
      message: `Filtered users retrieved successfully for ${mode} mode`,
      users: filteredUsers,
      count: filteredUsers.length,
      mode
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// Get filter options (for frontend dropdowns)
export const getFilterOptions = async (req: Request, res: Response) => {
  try {
    const options = {
      genderOptions: [
        "Male",
        "Bearded Guy",
        "Superhero Man",
        "Female",
        "Princess",
        "Superhero Woman",
        "Non-binary",
        "Unicorn",
        "Robot",
        "Alien",
        "Gen Z",
        "It's Complicated",
        "Prefer Not to Say",
        "Custom",
      ],
      exerciseOptions: [
        "I do",
        "Not into it",
        "Rarely",
        "Only if running from a bear",
        "Depends on my mood",
      ],
      drinkingOptions: [
        "Cheers!",
        "Not my thing",
        "Socially",
        "Only on weekends",
        "Only if it's free",
      ],
      smokingOptions: [
        "Nope",
        "Occasionally",
        "Only at parties",
        "Only when my food is on fire",
        "Trying to quit",
      ],
      lookingForOptions: [
        "Life partner",
        "Something casual",
        "Just friends",
        "One night adventure",
        "Intimacy",
        "Partner in crime",
        "Someone to share memes with",
      ],
      kidsOptions: [
        "Yes",
        "No",
        "Maybe someday",
        "Only if they're puppies",
        "I am the kid",
      ],
      zodiacOptions: [
        "Aries",
        "Taurus",
        "Gemini",
        "Cancer",
        "Leo",
        "Virgo",
        "Libra",
        "Scorpio",
        "Sagittarius",
        "Capricorn",
        "Aquarius",
        "Pisces",
      ],
      religionOptions: [
        "Spiritual-ish",
        "Jedi",
        "Believer in good vibes",
        "Pastafarian",
        "Coffee is my religion",
        "Universe enthusiast",
        "Memeology",
        "Looking for answers in pizza",
      ],
      landmarkFeatures: {
        faceShapeOptions: [
          "Oval",
          "Round",
          "Square",
          "Oblong",
          "Heart",
          "Diamond",
        ],
        noseLengthTypeOptions: ["Short", "Average", "Long"],
        eyeColorOptions: ["Brown", "Blue", "Green", "Hazel", "Gray", "Unknown"],
        mouthWidthTypeOptions: ["Narrow", "Average", "Wide"],
        eyebrowDistanceOptions: ["Close", "Average", "Wide"],
        lipFullnessOptions: ["Thin", "Average", "Full"],
        eyeOpennessOptions: ["Small", "Average", "Large"],
        foreheadHeightOptions: ["Low", "Average", "High"],
      },
    };

    res.status(200).json(options);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// NEW: Get all user filters across all modes
export const getAllUserFilters = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const result = await getAllUserFiltersService(userId);
    
    res.status(200).json({
      message: "All user filters retrieved successfully",
      ...result
    });
  } catch (error: any) {
    console.error("Error in getAllUserFilters controller:", error);
    res.status(500).json({ message: error.message });
  }
};

// NEW: Create default filters for all enabled modes
export const createDefaultFiltersForAllModes = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const result = await createDefaultFiltersForAllModesService(userId);
    
    res.status(200).json({
      message: "Default filters creation completed",
      ...result
    });
  } catch (error: any) {
    console.error("Error in createDefaultFiltersForAllModes controller:", error);
    res.status(500).json({ message: error.message });
  }
};

// NEW: Get filter by specific mode (alternative endpoint)
export const getFilterByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.params;
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    const filter = await getUserFilterService(userId, mode as any);
    
    res.status(200).json({
      message: `Filter retrieved successfully for ${mode} mode`,
      filter,
      mode
    });
  } catch (error: any) {
    console.error("Error in getFilterByMode controller:", error);
    res.status(500).json({ message: error.message });
  }
};

// NEW: Update filter for specific mode (alternative endpoint)
export const updateFilterByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.params;
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    const filter = await createOrUpdateFilterService(userId, req.body, mode as any);
    
    res.status(200).json({
      message: `Filter updated successfully for ${mode} mode`,
      filter,
      mode
    });
  } catch (error: any) {
    console.error("Error in updateFilterByMode controller:", error);
    res.status(500).json({ message: error.message });
  }
};

// NEW: Delete filter for specific mode (alternative endpoint)
export const deleteFilterByMode = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ message: "User not authenticated" });
    }

    const { mode } = req.params;
    
    // Validate mode
    if (!['swipeSizzle', 'ninja', 'backdoor', 'roam'].includes(mode)) {
      return res.status(400).json({
        message: 'Invalid mode. Must be swipeSizzle, ninja, backdoor, or roam'
      });
    }

    await deleteUserFilterService(userId, mode as any);
    
    res.status(200).json({ 
      message: `Filter deleted successfully for ${mode} mode`,
      mode
    });
  } catch (error: any) {
    console.error("Error in deleteFilterByMode controller:", error);
    const status = error.message.includes("not found") ? 404 : 500;
    res.status(status).json({ message: error.message });
  }
};
