import { Request, Response } from 'express';
import {
    createDatingPostService,
    approveDatingPostService,
    getDatingPostsFeedService,
    togglePostLikeService,
    addCommentToPostService,
    getUserDatingPostsService,
    getMatchedPartnersService,
    getPendingApprovalsService
} from '../services/core/activity/datingPostService';

// Create Dating Post
export const createDatingPost = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const {
            partnerId,
            caption,
            dateType,
            experienceRating,
            hashtags,
            location,
            dateOfExperience,
            visibility
        } = req.body;

        // Validate required fields
        if (!partnerId || !caption || !dateType || !experienceRating) {
            return res.status(400).json({ 
                message: "Missing required fields: partnerId, caption, dateType, experienceRating" 
            });
        }

        // Validate media files
        const mediaFiles = req.files as Express.Multer.File[];
        if (!mediaFiles || mediaFiles.length === 0) {
            return res.status(400).json({ 
                message: "At least one media file (image/video) is required" 
            });
        }

        // Validate experience rating
        if (experienceRating < 1 || experienceRating > 5) {
            return res.status(400).json({ 
                message: "Experience rating must be between 1 and 5" 
            });
        }

        const result = await createDatingPostService(userId, partnerId, {
            caption,
            mediaFiles,
            dateType,
            experienceRating: parseInt(experienceRating),
            hashtags: hashtags ? hashtags.split(',').map((tag: string) => tag.trim()) : [],
            location: location ? JSON.parse(location) : undefined,
            dateOfExperience: dateOfExperience ? new Date(dateOfExperience) : new Date(),
            visibility: visibility || 'public'
        });

        res.status(201).json({
            message: result.message,
            post: result.post
        });

    } catch (error: any) {
        console.error('Error creating dating post:', error);
        const status = error.message.includes('not found') ? 404 : 
                      error.message.includes('No match') ? 403 : 500;
        res.status(status).json({ 
            message: error.message || 'Failed to create dating post' 
        });
    }
};

// Approve Dating Post
export const approveDatingPost = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const { postId } = req.params;

        const result = await approveDatingPostService(postId, userId);

        res.status(200).json({
            message: result.message,
            post: result.post,
            rewardPoints: result.rewardPoints
        });

    } catch (error: any) {
        console.error('Error approving dating post:', error);
        const status = error.message.includes('not found') ? 404 :
                      error.message.includes('Not authorized') ? 403 :
                      error.message.includes('already approved') ? 409 : 500;
        res.status(status).json({ 
            message: error.message || 'Failed to approve dating post' 
        });
    }
};

// Get Dating Posts Feed
export const getDatingPostsFeed = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const {
            dateType,
            hashtag,
            location,
            minRating,
            page = 1,
            limit = 20
        } = req.query;

        const filters: any = {};
        if (dateType) filters.dateType = dateType;
        if (hashtag) filters.hashtag = hashtag;
        if (location) filters.location = location;
        if (minRating) filters.minRating = parseInt(minRating as string);

        const result = await getDatingPostsFeedService(
            userId,
            filters,
            parseInt(page as string),
            parseInt(limit as string)
        );

        // Add ads to the feed
        const AdService = (await import('../services/ads/adService')).default;
        const ads = await AdService.getAdsForFeed(userId, parseInt(page as string));

        res.status(200).json({
            message: "Dating posts feed retrieved successfully",
            ...result,
            ads: ads // Include ads in the response
        });

    } catch (error: any) {
        console.error('Error getting dating posts feed:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get dating posts feed' 
        });
    }
};

// Like/Unlike Dating Post
export const togglePostLike = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const { postId } = req.params;

        const result = await togglePostLikeService(postId, userId);

        res.status(200).json({
            message: result.isLiked ? "Post liked" : "Post unliked",
            isLiked: result.isLiked,
            likesCount: result.likesCount
        });

    } catch (error: any) {
        console.error('Error toggling post like:', error);
        const status = error.message.includes('not found') ? 404 : 500;
        res.status(status).json({ 
            message: error.message || 'Failed to toggle post like' 
        });
    }
};

// Add Comment to Dating Post
export const addCommentToPost = async (req: Request, res: Response) => {
    try {
        console.log(`[addCommentToPost] Starting comment addition request`);
        
        const userId = (req as any).user?.id;
        if (!userId) {
            console.warn(`[addCommentToPost] ❌ Unauthorized request - no user ID found`);
            return res.status(401).json({ message: "User not authenticated" });
        }

        const { postId } = req.params;
        const { content } = req.body;
        
        console.log(`[addCommentToPost] Request details:`);
        console.log(`[addCommentToPost] - User ID: ${userId}`);
        console.log(`[addCommentToPost] - Post ID: ${postId}`);
        console.log(`[addCommentToPost] - Comment content length: ${content?.length || 0} characters`);
        console.log(`[addCommentToPost] - Content preview: "${content?.substring(0, 50)}${content?.length > 50 ? '...' : ''}"`);

        if (!content || content.trim().length === 0) {
            console.warn(`[addCommentToPost] ❌ Validation failed - empty comment content`);
            return res.status(400).json({ message: "Comment content is required" });
        }

        if (content.length > 500) {
            console.warn(`[addCommentToPost] ❌ Validation failed - comment too long (${content.length} chars, max 500)`);
            return res.status(400).json({ message: "Comment too long (max 500 characters)" });
        }

        console.log(`[addCommentToPost] ✅ Validation passed, calling service layer...`);
        const result = await addCommentToPostService(postId, userId, content.trim());

        console.log(`[addCommentToPost] ✅ Comment added successfully!`);
        console.log(`[addCommentToPost] Response details:`);
        console.log(`[addCommentToPost] - Comment ID: ${result.comment._id}`);
        console.log(`[addCommentToPost] - Total comments on post: ${result.commentsCount}`);
        // console.log(`[addCommentToPost] - Comment author: ${result.comment.userId?.name || 'Unknown'}`);
        console.log(`[addCommentToPost] - Comment timestamp: ${result.comment.timestamp}`);

        res.status(201).json({
            message: "Comment added successfully",
            comment: result.comment,
            commentsCount: result.commentsCount
        });

    } catch (error: any) {
        console.error(`[addCommentToPost] ❌ Error occurred:`, error);
        console.error(`[addCommentToPost] Error details:`);
        console.error(`[addCommentToPost] - Message: ${error?.message || 'Unknown error'}`);
        console.error(`[addCommentToPost] - Stack: ${error?.stack || 'No stack trace'}`);
        
        const status = error.message.includes('not found') ? 404 : 500;
        console.error(`[addCommentToPost] - HTTP Status: ${status}`);
        
        res.status(status).json({ 
            message: error.message || 'Failed to add comment' 
        });
    }
};

// Get User's Dating Posts
export const getUserDatingPosts = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const {
            targetUserId,
            page = 1,
            limit = 10
        } = req.query;

        const userIdToQuery = targetUserId ? targetUserId as string : userId;

        const result = await getUserDatingPostsService(
            userIdToQuery,
            parseInt(page as string),
            parseInt(limit as string)
        );

        res.status(200).json({
            message: "User dating posts retrieved successfully",
            ...result
        });

    } catch (error: any) {
        console.error('Error getting user dating posts:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get user dating posts' 
        });
    }
};

// Get Matched Partners for Dating Post Selection
export const getMatchedPartners = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const result = await getMatchedPartnersService(userId);

        res.status(200).json({
            message: "Matched partners retrieved successfully",
            partners: result.partners,
            totalMatches: result.totalMatches
        });

    } catch (error: any) {
        console.error('Error getting matched partners:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get matched partners' 
        });
    }
};

// Get Pending Approval Requests
export const getPendingApprovals = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;

        // Validate pagination
        if (page < 1 || limit < 1 || limit > 50) {
            return res.status(400).json({ 
                message: "Invalid pagination parameters. Page must be >= 1, limit between 1-50" 
            });
        }

        const result = await getPendingApprovalsService(userId, page, limit);

        res.status(200).json({
            message: "Pending approval requests retrieved successfully",
            pendingPosts: result.pendingPosts,
            pagination: result.pagination,
            summary: result.summary
        });

    } catch (error: any) {
        console.error('Error getting pending approvals:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get pending approval requests' 
        });
    }
};