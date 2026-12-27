import { Request, Response } from 'express';
import {
    createUserProfileService,
    updateUserProfileService,
    getUserProfileService,
    deleteUserProfileService,
    uploadProfilePicture
} from '../services/user/userService';
import {
    updateUserActivity,
    calculateProfileScore,
    getUserActivityStats
} from '../services/user/userActivityService';
import { sanitizeImageUrls, isValidImageUrl } from '../middleware/imageUrlValidator';
import User from '../models/User';
import { log } from 'console';
import { json } from 'body-parser';

export const createUserProfile = async (req: Request, res: Response) => {
    try {
        log('Received request to create user profile:');
        log('  body:', JSON.stringify(req.body));

        // Get user ID from token
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        let profilePictures: Express.Multer.File[] = [];
        let selfie: Express.Multer.File | undefined;

        if (req.files && !Array.isArray(req.files)) {
            // Multer's .fields() style: req.files is an object
            profilePictures = req.files['profilePictures'] || [];
            selfie = req.files['selfie'] ? req.files['selfie'][0] : undefined;
        }

        const result = await createUserProfileService(req.body, profilePictures, selfie, userId);
        console.log('User profile updated successfully:', result);
        res.status(200).json({ message: 'User profile updated successfully', ...result });
    } catch (error: any) {
        const status = error.message === 'User not found' ? 404 : 500;
        res.status(status).json({ message: error.message });
    }
};

// Update an existing user profile
export const updateUserProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;

        // Handle profile picture updates with validation
        if (req.body.profilePictures !== undefined) {
            const currentUser = await User.findById(userId);
            if (!currentUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            const currentPicCount = currentUser.profilePictures?.length || 0;
            const newPictures = Array.isArray(req.body.profilePictures) ? req.body.profilePictures : [];

            // If user is trying to delete pictures and would have less than 2
            if (newPictures.length < currentPicCount && newPictures.length < 2) {
                const funnyMessages = [
                    "Whoa there! You need at least 2 pictures to keep the mystery alive! 📸✨",
                    "Hold up! Dating with 1 picture is like ordering food without seeing the menu! 🍕👀",
                    "Nope! You need at least 2 pics - one for your good side and one for your REALLY good side! 😄📷",
                    "Sorry! 2 pictures minimum - we're not running a witness protection program here! 🕵️‍♂️📸",
                    "Nice try! But you need at least 2 photos. Upload a new one first, then delete the old ones! 🔄📱"
                ];

                const randomMessage = funnyMessages[Math.floor(Math.random() * funnyMessages.length)];

                return res.status(400).json({
                    message: randomMessage,
                    code: 'MINIMUM_PICTURES_REQUIRED',
                    currentCount: currentPicCount,
                    minimumRequired: 2
                });
            }
        }

        const updatedUser = await updateUserProfileService(userId, req.body);
        res.status(200).json({ message: 'User profile updated successfully', user: updatedUser });
    } catch (error: any) {
        const status = error.message === 'User not found' ? 404 : 500;
        res.status(status).json({ message: error.message });
    }
};

// Get user profile by ID
export const getUserProfile = async (req: Request, res: Response) => {
    try {
        console.log("🔍 Getting user details");
        const { userId } = req.params;
        const user = await getUserProfileService(userId);

        // Sanitize image URLs in response
        if (user?.profilePictures && Array.isArray(user.profilePictures)) {
            const originalCount = user.profilePictures.length;
            user.profilePictures = sanitizeImageUrls(user.profilePictures);
            
            if (user.profilePictures.length < originalCount) {
                console.log(`🧹 Cleaned profile pictures: removed ${originalCount - user.profilePictures.length} invalid URLs`);
            }
        }

        if (user?.selfie && !isValidImageUrl(user.selfie)) {
            console.log(`⚠️ Selfie URL was invalid, removed: ${user.selfie}`);
            user.selfie = undefined;
        }

        res.status(200).json(user);
    } catch (error: any) {
        const status = error.message === 'User not found' ? 404 : 500;
        res.status(status).json({ message: error.message });
    }
};

// Delete user profile
export const deleteUserProfile = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        await deleteUserProfileService(userId);
        res.status(200).json({ message: 'User profile deleted successfully' });
    } catch (error: any) {
        const status = error.message === 'User not found' ? 404 : 500;
        res.status(status).json({ message: error.message });
    }
};

// Block a user
export const blockUser = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const blockedUser = await User.findByIdAndUpdate(userId, { blocked: true }, { new: true });
        if (!blockedUser) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ message: 'User blocked successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error blocking user', error });
    }
};

// Report a user
export const reportUser = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;
        const { reason } = req.body;
        // Add your report logic here
        res.status(200).json({ message: 'User reported successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Error reporting user', error });
    }
};

// Get nearby users
export const getNearbyUsers = async (req: Request, res: Response) => {
    try {
        const { latitude, longitude, maxDistance = 10000 } = req.query;
        const radiusInRadians = (parseInt(maxDistance as string) / 1000) / 6371; // Convert to radians
        const users = await User.find({
            location: {
                $geoWithin: {
                    $centerSphere: [
                        [
                            parseFloat(longitude as string),
                            parseFloat(latitude as string)
                        ],
                        radiusInRadians
                    ]
                }
            }
        });
        res.status(200).json(users);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching nearby users', error });
    }
};

// Update user activity (called on app interactions)
export const updateActivity = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        await updateUserActivity(userId);
        res.status(200).json({ message: 'Activity updated successfully' });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Recalculate user's profile score
export const recalculateProfileScore = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const score = await calculateProfileScore(userId);
        res.status(200).json({
            message: 'Profile score updated successfully',
            profileScore: score
        });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Get user activity statistics
export const getActivityStats = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const stats = await getUserActivityStats(userId);
        res.status(200).json({
            message: 'Activity stats retrieved successfully',
            stats
        });
    } catch (error: any) {
        res.status(500).json({ message: error.message });
    }
};

// Update user location
export const updateUserLocation = async (req: Request, res: Response) => {
    console.log("location", JSON.stringify(req.body));

    try {
        const userId = req.user?.id;
        console.log("User from token:", req.user);
        console.log("User ID:", userId);

        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const { latitude, longitude } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({ message: 'Latitude and longitude are required' });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                location: {
                    type: 'Point',
                    coordinates: [parseFloat(longitude), parseFloat(latitude)]
                },
                lastActive: new Date(),
                isOnline: true
            },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.status(200).json({
            message: 'Location updated successfully',
            location: updatedUser.location
        });
    } catch (error: any) {
        console.error('Location update error:', error);
        res.status(500).json({ message: error.message });
    }
};

// Update profile pictures with file uploads
export const updateProfilePictures = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const currentUser = await User.findById(userId);
        if (!currentUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        let newProfilePictures: Express.Multer.File[] = [];
        if (req.files && !Array.isArray(req.files)) {
            newProfilePictures = req.files['profilePictures'] || [];
        }

        // Get pictures to remove from request body
        const picturesToRemove = req.body.removePictures ?
            (Array.isArray(req.body.removePictures) ? req.body.removePictures : [req.body.removePictures]) : [];

        const currentPicCount = currentUser.profilePictures?.length || 0;
        const newPicCount = newProfilePictures.length;
        const removeCount = picturesToRemove.length;
        const finalCount = currentPicCount + newPicCount - removeCount;

        // Check minimum picture requirement
        if (finalCount < 2) {
            const funnyMessages = [
                "Hold your horses! You need at least 2 pictures to stay in the dating game! 🐎📸",
                "Nah-uh! Upload some new pics first, then you can play picture musical chairs! 🎵📷",
                "Error 404: Enough pictures not found! Add more before removing any! 🤖📱",
                "Nice try, but you're not going incognito that easily! Keep at least 2 pics! 🕵️‍♀️✨",
                "Picture deletion denied! You need backup photos before removing the main squad! 📸👥"
            ];

            const randomMessage = funnyMessages[Math.floor(Math.random() * funnyMessages.length)];

            return res.status(400).json({
                message: randomMessage,
                code: 'MINIMUM_PICTURES_REQUIRED',
                currentCount: currentPicCount,
                newCount: newPicCount,
                removeCount: removeCount,
                finalCount: finalCount,
                minimumRequired: 2
            });
        }

        // Upload new pictures if any
        let newPictureUrls: string[] = [];
        if (newPicCount > 0) {
            const { uploadProfilePicture } = await import('../services/user/userService');
            newPictureUrls = await Promise.all(
                newProfilePictures.map(file => uploadProfilePicture(file.path))
            );
        }

        // Update profile pictures
        let updatedPictures = [...(currentUser.profilePictures || [])];

        // Add new pictures
        updatedPictures = [...updatedPictures, ...newPictureUrls];

        // Remove specified pictures
        if (picturesToRemove.length > 0) {
            updatedPictures = updatedPictures.filter(pic => !picturesToRemove.includes(pic));
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { profilePictures: updatedPictures },
            { new: true }
        );

        // Gamification integration for profile picture updates
        // TODO: Re-enable when gamification services are fully implemented
        let gamificationData = {};
        // if (newPicCount > 0) {
        //     try {
        //         const { contentIntegrationService } = await import('../services/gamification/integration/contentIntegrationService');
        //         await contentIntegrationService.initialize();
        //         
        //         // Award points for each new picture uploaded
        //         for (const pictureUrl of newPictureUrls) {
        //             const isFirstUpload = (currentUser.profilePictures?.length || 0) === 0;
        //             const uploadResult = await contentIntegrationService.handleProfilePictureUpload(
        //                 userId,
        //                 pictureUrl,
        //                 isFirstUpload
        //             );
        //             
        //             if (uploadResult.pointsAwarded > 0) {
        //                 gamificationData = {
        //                     ...gamificationData,
        //                     pointsAwarded: (gamificationData as any).pointsAwarded || 0 + uploadResult.pointsAwarded,
        //                     notifications: [...((gamificationData as any).notifications || []), ...uploadResult.notifications]
        //                 };
        //             }
        //         }
        //     } catch (gamificationError) {
        //         console.warn('Gamification processing failed for profile picture update:', gamificationError);
        //         // Don't fail the profile update if gamification fails
        //     }
        // }

        res.status(200).json({
            message: 'Profile pictures updated successfully',
            user: {
                id: updatedUser?._id,
                profilePictures: updatedUser?.profilePictures,
                pictureCount: updatedUser?.profilePictures?.length || 0
            },
            changes: {
                added: newPicCount,
                removed: removeCount,
                total: updatedUser?.profilePictures?.length || 0
            },
            gamification: gamificationData
        });

    } catch (error: any) {
        console.error('Profile picture update error:', error);
        res.status(500).json({ message: error.message });
    }
};

// Upload multiple pictures (max 5) - Simple upload endpoint
export const uploadPictures = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        // Check if user exists
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Get uploaded files
        let uploadedFiles: Express.Multer.File[] = [];
        if (req.files && !Array.isArray(req.files)) {
            uploadedFiles = req.files['pictures'] || [];
        }

        // Validate file count
        if (uploadedFiles.length === 0) {
            return res.status(400).json({
                message: 'No pictures provided. Please select at least one picture to upload.',
                code: 'NO_FILES'
            });
        }

        if (uploadedFiles.length > 5) {
            return res.status(400).json({
                message: 'Too many pictures! Maximum 5 pictures allowed per upload.',
                code: 'TOO_MANY_FILES',
                provided: uploadedFiles.length,
                maximum: 5
            });
        }

        console.log(`Uploading ${uploadedFiles.length} pictures for user ${userId}`);

        // Upload to Cloudinary
        const { uploadProfilePicture } = await import('../services/user/userService');
        const uploadPromises = uploadedFiles.map(async (file, index) => {
            try {
                console.log(`Uploading picture ${index + 1}/${uploadedFiles.length}: ${file.originalname}`);
                const url = await uploadProfilePicture(file.path);
                return {
                    success: true,
                    url: url,
                    originalName: file.originalname,
                    size: file.size
                };
            } catch (error) {
                console.error(`Failed to upload picture ${index + 1}:`, error);
                return {
                    success: false,
                    error: (error as Error).message,
                    originalName: file.originalname,
                    size: file.size
                };
            }
        });

        const uploadResults = await Promise.all(uploadPromises);

        // Separate successful and failed uploads
        const successfulUploads = uploadResults.filter(result => result.success);
        const failedUploads = uploadResults.filter(result => !result.success);

        // Get URLs of successful uploads
        const uploadedUrls = successfulUploads.map(result => result.url).filter(Boolean) as string[];

        // Add successful uploads to user's profile pictures
        if (uploadedUrls.length > 0) {
            const currentPictures = user.profilePictures || [];
            const updatedPictures = [...currentPictures, ...uploadedUrls];

            // Ensure we don't exceed maximum pictures (let's say 10 total)
            const maxTotalPictures = 10;
            if (updatedPictures.length > maxTotalPictures) {
                return res.status(400).json({
                    message: `Upload would exceed maximum of ${maxTotalPictures} total pictures. You currently have ${currentPictures.length} pictures.`,
                    code: 'EXCEEDS_MAXIMUM',
                    currentCount: currentPictures.length,
                    uploadCount: uploadedUrls.length,
                    maximum: maxTotalPictures
                });
            }

            await User.findByIdAndUpdate(userId, {
                profilePictures: updatedPictures
            });
        }

        // Prepare response
        const response: any = {
            message: `Successfully uploaded ${successfulUploads.length} picture(s)`,
            uploadSummary: {
                total: uploadedFiles.length,
                successful: successfulUploads.length,
                failed: failedUploads.length
            },
            uploadedPictures: successfulUploads.map(result => ({
                url: result.url,
                originalName: result.originalName,
                size: result.size
            }))
        };

        // Include failed uploads if any
        if (failedUploads.length > 0) {
            response.failedUploads = failedUploads.map(result => ({
                originalName: result.originalName,
                error: result.error,
                size: result.size
            }));
            response.message += `. ${failedUploads.length} upload(s) failed.`;
        }

        // Get updated user data
        const updatedUser = await User.findById(userId).select('profilePictures');
        response.user = {
            id: userId,
            totalPictures: updatedUser?.profilePictures?.length || 0,
            profilePictures: updatedUser?.profilePictures || []
        };

        const statusCode = failedUploads.length > 0 ? 207 : 200; // 207 = Multi-Status
        res.status(statusCode).json(response);

    } catch (error: any) {
        console.error('Picture upload error:', error);
        res.status(500).json({
            message: 'Failed to upload pictures',
            error: error.message
        });
    }
};
