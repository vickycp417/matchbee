import User from '../../models/User';
import { v2 as cloudinary } from 'cloudinary';
import { getAIServiceClient } from '../clients/aiServiceClient';
import { UserModes } from '../../models/UserModes';
import { BackdoorProfile } from '../../models/BackdoorProfile';
import { NinjaProfile } from '../../models/NinjaProfile';
import { RoamProfile } from '../../models/RoamProfile';
import { createDefaultFiltersForAllModesService } from '../filter/filterService';


type MulterFile = { path: string };

cloudinary.config({
    cloud_name:  'ddyhpyil3',
    api_key: '675693371249638',
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// Validate Cloudinary configuration
if (!process.env.CLOUDINARY_API_SECRET) {
    console.error('❌ CLOUDINARY_API_SECRET is not set in environment variables');
    throw new Error('Cloudinary API secret is required');
}

export async function uploadProfilePicture(filePath: string) {
    try {
        console.log(`📸 Uploading image: ${filePath}`);
        
        const result = await cloudinary.uploader.upload(filePath, { 
            folder: 'profile_pictures',
            resource_type: 'auto',
            quality: 'auto:good',
            fetch_format: 'auto'
        });
        
        console.log(`✅ Upload successful: ${result.secure_url}`);
        return result.secure_url;
    } catch (error: any) {
        console.error(`❌ Cloudinary upload failed for ${filePath}:`, error);
        
        // Provide more specific error messages
        if (error.message?.includes('Invalid Signature')) {
            throw new Error('Cloudinary authentication failed. Please check API credentials.');
        } else if (error.message?.includes('Invalid image file')) {
            throw new Error('Invalid image file format. Please use JPG, PNG, or WebP.');
        } else if (error.message?.includes('File size too large')) {
            throw new Error('Image file is too large. Maximum size is 10MB.');
        }
        
        throw new Error(`Image upload failed: ${error.message}`);
    }
}

function getMode(arr: string[]): string {
    if (!arr.length) return 'Unknown';
    const freq: { [key: string]: number } = {};
    arr.forEach(val => { freq[val] = (freq[val] || 0) + 1; });
    return Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
}

export async function createUserProfileService(
    data: any,
    profilePictures: MulterFile[],
    selfie?: MulterFile,
    userId?: string
) {
    if (!selfie) throw new Error('A selfie picture is required.');
    if (!userId) throw new Error('User ID is required.');

    // Find the existing user
    const existingUser = await User.findById(userId);
    if (!existingUser) throw new Error('User not found');

    // Parse fields
    let interests: string[] = [];
    let lookingFor: String[] = [];
    try { interests = typeof data.interests === "string" ? JSON.parse(data.interests) : data.interests || []; } catch { interests = []; }
    try { lookingFor = typeof data.lookingFor === "string" ? JSON.parse(data.lookingFor) : data.lookingFor || []; } catch { lookingFor = []; }
    const height = data.height ? Number(data.height) : undefined;
    const weight = data.weight ? Number(data.weight) : undefined;
    const latitude = data.latitude ? Number(data.latitude) : undefined;
    const longitude = data.longitude ? Number(data.longitude) : undefined;

    // Upload images in parallel
    const [profilePictureUrls, selfieUrl] = await Promise.all([
        Promise.all(profilePictures.map(f => uploadProfilePicture(f.path))),
        uploadProfilePicture(selfie.path)
    ]);

    // Process all images in parallel (with error handling)
    let processedPics: any[] = [];
    let processedSelfie: any = { url: selfieUrl, faceRatio: null, descriptor: null, features: null };
    let faceMatching = false;
    let faceVerificationResult = null;
    let avgLandmarkFeatures: Record<string, string> = {};

    try {
        console.log('🔍 Starting face analysis...');
        
        // Call AI Service for face analysis
        const aiClient = getAIServiceClient();
        const faceAnalysisResponse = await aiClient.analyzeFaces({
            photoUrls: [...profilePictureUrls, selfieUrl]
        });

        if (faceAnalysisResponse && faceAnalysisResponse.success) {
            // Process results from AI service
            processedPics = faceAnalysisResponse.results.slice(0, profilePictureUrls.length).map(result => ({
                url: result.url,
                faceDetected: result.faceDetected,
                landmarks: result.landmarks,
                descriptor: null, // AI service doesn't return descriptors yet
                features: null
            }));
            
            processedSelfie = {
                url: selfieUrl,
                faceDetected: faceAnalysisResponse.results[faceAnalysisResponse.results.length - 1]?.faceDetected,
                landmarks: faceAnalysisResponse.results[faceAnalysisResponse.results.length - 1]?.landmarks,
                descriptor: null,
                features: null
            };
        } else {
            throw new Error('AI Service face analysis failed');
        }

        console.log('✅ Face analysis completed successfully');
    } catch (faceAnalysisError) {
        console.warn('⚠️ Face analysis failed, continuing without face features:', faceAnalysisError);
        
        // Set default values when face analysis fails
        processedPics = profilePictureUrls.map(url => ({ 
            url, 
            faceRatio: null, 
            descriptor: null, 
            features: null 
        }));
        
        processedSelfie = { 
            url: selfieUrl, 
            faceRatio: null, 
            descriptor: null, 
            features: null 
        };

        // Set default features
        const defaultFeatures = [
            "faceShape", "noseLengthType", "eyeColor", "mouthWidthType",
            "eyebrowDistance", "lipFullness", "eyeOpenness", "foreheadHeight"
        ];
        
        for (const key of defaultFeatures) {
            avgLandmarkFeatures[key] = "Unknown";
        }
    }

    // Update existing user
    const updatedUser = await User.findByIdAndUpdate(
        userId,
        {
            name: data.name,
            dateOfBirth: new Date(data.dateOfBirth),
            gender: data.gender,
            bio: data.bio,
            interests,
            height,
            weight,
            hometown: data.hometown,
            job: data.job,
            education: data.education,
            profilePictures: profilePictureUrls,
            selfie: selfieUrl,
            exercise: data.exercise,
            drinking: data.drinking,
            smoking: data.smoking,
            lookingFor,
            kids: data.kids,
            zodiac: data.zodiac,
            religion: data.religion,
            location: (latitude && longitude) ? { type: "Point", coordinates: [longitude, latitude] } : undefined,
            avgLandmarkFeatures,
            faceMatching,
            profileStatus: 'completed' // Mark profile as completed
        },
        { new: true, runValidators: true }
    );

    if (!updatedUser) throw new Error('Failed to update user');

    // Create default filters for all enabled modes after profile completion
    try {
        console.log(`🔧 Creating default filters for user ${userId}`);
        await createDefaultFiltersForAllModesService(userId);
        console.log(`✅ Default filters created successfully for user ${userId}`);
    } catch (error) {
        console.error(`❌ Failed to create default filters for user ${userId}:`, error);
        // Don't throw error - profile creation should still succeed even if filter creation fails
    }

    return {
        user: updatedUser,
        faceMatching
    };
}

export async function updateUserProfileService(userId: string, updates: any) {
    // Remove fields that shouldn't be updated directly
    const { _id, email, createdAt, updatedAt, ...allowedUpdates } = updates;

    // Parse interests if it's a string
    if (allowedUpdates.interests && typeof allowedUpdates.interests === 'string') {
        try {
            allowedUpdates.interests = JSON.parse(allowedUpdates.interests);
        } catch {
            allowedUpdates.interests = [];
        }
    }

    // Parse lookingfor if it's a string
    if (allowedUpdates.lookingFor && typeof allowedUpdates.lookingFor === 'string') {
        try {
            allowedUpdates.lookingFor = JSON.parse(allowedUpdates.lookingFor);
        } catch {
            allowedUpdates.lookingFor = [];
        }
    }

    // Convert numeric fields
    if (allowedUpdates.height) allowedUpdates.height = Number(allowedUpdates.height);
    if (allowedUpdates.weight) allowedUpdates.weight = Number(allowedUpdates.weight);

    // Handle location updates
    if (allowedUpdates.latitude && allowedUpdates.longitude) {
        allowedUpdates.location = {
            type: "Point",
            coordinates: [Number(allowedUpdates.longitude), Number(allowedUpdates.latitude)]
        };
        delete allowedUpdates.latitude;
        delete allowedUpdates.longitude;
    }

    const updatedUser = await User.findByIdAndUpdate(
        userId,
        allowedUpdates,
        { new: true, runValidators: true }
    );

    if (!updatedUser) {
        throw new Error('User not found');
    }

    // Gamification integration for profile updates
    // TODO: Re-enable when gamification services are fully implemented
    // try {
    //     const { matchIntegrationService } = await import('../gamification/integration/matchIntegrationService');
    //     await matchIntegrationService.initialize();
    //     
    //     // Determine update type and award points accordingly
    //     if (allowedUpdates.bio) {
    //         await matchIntegrationService.handleProfileUpdate(userId, 'bio');
    //     }
    //     
    //     // Check if profile is now completed and award completion bonus
    //     const isProfileCompleted = updatedUser.profilePictures?.length >= 2 && 
    //                              updatedUser.bio && 
    //                              updatedUser.interests?.length > 0 &&
    //                              updatedUser.lookingFor?.length > 0;
    //     
    //     if (isProfileCompleted && updatedUser.profileStatus !== 'completed') {
    //         await User.findByIdAndUpdate(userId, { profileStatus: 'completed' });
    //         await matchIntegrationService.handleProfileUpdate(userId, 'completion');
    //     }
    //     
    // } catch (gamificationError) {
    //     console.warn('Gamification processing failed for profile update:', gamificationError);
    //     // Don't fail the profile update if gamification fails
    // }

    return updatedUser;
}

export async function getUserProfileService(userId: string) {
    const user = await User.findById(userId).select('-__v');
    if (!user) return null;

    // Fetch user modes
    const userModes = await UserModes.findOne({ userId });
    let modeProfile = null;

    if (userModes) {
        console.log(`[getUserProfileService] User ${userId} current mode: ${userModes.currentActiveMode}`);
        console.log(`[getUserProfileService] Profile references:`, userModes.profileReferences);
        
        switch (userModes.currentActiveMode) {
            case 'backdoor':
                console.log(`[getUserProfileService] Fetching BackdoorProfile for userId: ${userId}`);
                if (userModes.profileReferences?.backdoorProfileId) {
                    console.log(`[getUserProfileService] Found backdoorProfileId: ${userModes.profileReferences.backdoorProfileId}`);
                    modeProfile = await BackdoorProfile.findById(userModes.profileReferences.backdoorProfileId).select('-__v');
                } else {
                    // Fallback: search by userId
                    console.log(`[getUserProfileService] No backdoorProfileId found, searching by userId`);
                    modeProfile = await BackdoorProfile.findOne({ userId }).select('-__v');
                }
                console.log(`[getUserProfileService] BackdoorProfile found: ${!!modeProfile}`);
                break;
                
            case 'ninja':
                console.log(`[getUserProfileService] Fetching NinjaProfile for userId: ${userId}`);
                if (userModes.profileReferences?.ninjaProfileId) {
                    console.log(`[getUserProfileService] Found ninjaProfileId: ${userModes.profileReferences.ninjaProfileId}`);
                    modeProfile = await NinjaProfile.findById(userModes.profileReferences.ninjaProfileId).select('-__v');
                } else {
                    // Fallback: search by userId
                    console.log(`[getUserProfileService] No ninjaProfileId found, searching by userId`);
                    modeProfile = await NinjaProfile.findOne({ userId }).select('-__v');
                }
                console.log(`[getUserProfileService] NinjaProfile found: ${!!modeProfile}`);
                break;
                
            case 'roam':
                console.log(`[getUserProfileService] Fetching RoamProfile for userId: ${userId}`);
                if (userModes.profileReferences?.roamProfileId) {
                    console.log(`[getUserProfileService] Found roamProfileId: ${userModes.profileReferences.roamProfileId}`);
                    modeProfile = await RoamProfile.findById(userModes.profileReferences.roamProfileId).select('-__v');
                } else {
                    // Fallback: search by userId
                    console.log(`[getUserProfileService] No roamProfileId found, searching by userId`);
                    modeProfile = await RoamProfile.findOne({ userId }).select('-__v');
                }
                console.log(`[getUserProfileService] RoamProfile found: ${!!modeProfile}`);
                break;
                
            case 'swipeSizzle':
            default:
                console.log(`[getUserProfileService] SwipeSizzle mode - no additional profile needed`);
                // swipeSizzle or default: no extra profile needed
                break;
        }
    } else {
        console.log(`[getUserProfileService] No UserModes found for user ${userId}`);
    }

    // Merge user and mode profile data
    const response: any = {
        user: user.toObject(),
        currentActiveMode: userModes?.currentActiveMode || 'swipeSizzle',
        modeProfile: modeProfile ? modeProfile.toObject() : null,
        modeProfileType: userModes?.currentActiveMode || 'swipeSizzle',
        availableModes: userModes ? {
            swipeSizzle: userModes.modes?.swipeSizzle !== false, // Default to true
            ninja: userModes.modes?.ninja || false,
            backdoor: userModes.modes?.backdoor || false,
            roam: userModes.modes?.roam || false
        } : {
            swipeSizzle: true,
            ninja: false,
            backdoor: false,
            roam: false
        },
        setupCompleted: userModes?.setupCompleted || {
            swipeSizzle: true,
            ninja: false,
            backdoor: false,
            roam: false
        }
    };

    console.log(`[getUserProfileService] Response for user ${userId}:`, {
        currentActiveMode: response.currentActiveMode,
        modeProfileFound: !!response.modeProfile,
        availableModes: response.availableModes
    });

    return response;
}

export async function deleteUserProfileService(userId: string) {
    const deletedUser = await User.findByIdAndDelete(userId);

    if (!deletedUser) {
        throw new Error('User not found');
    }

    // TODO: Clean up associated data (chats, matches, etc.)
    // TODO: Delete profile pictures from Cloudinary

    return deletedUser;
}
