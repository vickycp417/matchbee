import { DatingPost, type IDatingPost } from '../../../models/DatingPost';
import { UserRewards, type IUserRewards } from '../../../models/UserReward';
import User from '../../../models/User';
import Match from '../../../models/Match';
import mongoose from 'mongoose';
import { uploadImageToCloudinary,uploadVoiceToCloudinary } from '../../../services/infrastructure/storage/fileUploadService';
import { NotificationService } from '../../../services/notifications/core/notificationService';

// Create Dating Post Service
export async function createDatingPostService(
    authorId: string,
    partnerId: string,
    postData: {
        caption: string;
        mediaFiles: Express.Multer.File[];
        dateType: string;
        experienceRating: number;
        hashtags: string[];
        location?: {
            name: string;
            coordinates: { latitude: number; longitude: number; };
        };
        dateOfExperience: Date;
        visibility: 'public' | 'friends' | 'private';
    }
) {
    try {
        console.log(`[createDatingPostService] Starting post creation process`);
        console.log(`[createDatingPostService] Author ID: ${authorId}`);
        console.log(`[createDatingPostService] Partner ID: ${partnerId}`);
        console.log(`[createDatingPostService] Date Type: ${postData.dateType}`);
        console.log(`[createDatingPostService] Experience Rating: ${postData.experienceRating}`);
        console.log(`[createDatingPostService] Media Files Count: ${postData.mediaFiles?.length || 0}`);
        console.log(`[createDatingPostService] Hashtags: ${JSON.stringify(postData.hashtags)}`);
        console.log(`[createDatingPostService] Location: ${postData.location ? JSON.stringify(postData.location) : 'None'}`);
        console.log(`[createDatingPostService] Visibility: ${postData.visibility}`);
        
        // Verify match exists between users
        console.log(`[createDatingPostService] Checking for match between users...`);
        const match = await Match.findOne({
            $or: [
                { userId: authorId, targetUserId: partnerId, isMatch: true },
                { userId: partnerId, targetUserId: authorId, isMatch: true }
            ]
        });
        
        if (!match) {
            console.error(`[createDatingPostService] No match found between ${authorId} and ${partnerId}`);
            throw new Error('No match found between users');
        }
        
        console.log(`[createDatingPostService] Match found - ID: ${match._id}, Mode: ${match.mode}`);
        
        // Upload media files to Cloudinary
        console.log(`[createDatingPostService] Starting media upload process...`);
        const mediaUrls: string[] = [];
        const mediaTypes: ('image' | 'video')[] = [];
        
        for (let i = 0; i < postData.mediaFiles.length; i++) {
            const file = postData.mediaFiles[i];
            console.log(`[createDatingPostService] Processing media file ${i + 1}/${postData.mediaFiles.length}`);
            console.log(`[createDatingPostService] File details - Name: ${file.originalname}, Type: ${file.mimetype}, Size: ${file.size} bytes`);
            
            try {
                if (file.mimetype.startsWith('image/')) {
                    console.log(`[createDatingPostService] Uploading image to Cloudinary...`);
                    const uploadResult = await uploadImageToCloudinary(
                        file.buffer,
                        file.originalname,
                        'dating-posts'
                    );
                    console.log(`[createDatingPostService] Image uploaded successfully - URL: ${uploadResult.url}`);
                    mediaUrls.push(uploadResult.url);
                    mediaTypes.push('image');
                } else if (file.mimetype.startsWith('video/')) {
                    console.log(`[createDatingPostService] Uploading video to Cloudinary...`);
                    const uploadResult = await uploadVoiceToCloudinary( // Reusing for video
                        file.buffer,
                        file.originalname,
                        'dating-posts/videos'
                    );
                    console.log(`[createDatingPostService] Video uploaded successfully - URL: ${uploadResult.url}`);
                    mediaUrls.push(uploadResult.url);
                    mediaTypes.push('video');
                } else {
                    console.warn(`[createDatingPostService] Unsupported file type: ${file.mimetype}`);
                }
            } catch (uploadError: any) {
                console.error(`[createDatingPostService] Failed to upload file ${file.originalname}:`, uploadError);
                throw new Error(`Media upload failed: ${uploadError.message}`);
            }
        }
        
        console.log(`[createDatingPostService] Media upload completed - ${mediaUrls.length} files uploaded`);
        
        // Process hashtags
        console.log(`[createDatingPostService] Processing hashtags...`);
        const processedHashtags = postData.hashtags
            .map(tag => tag.replace('#', '').toLowerCase().trim())
            .filter(tag => tag.length > 0);
        console.log(`[createDatingPostService] Processed hashtags: ${JSON.stringify(processedHashtags)}`);
        
        // Create dating post
        console.log(`[createDatingPostService] Creating dating post document...`);
        const datingPost = new DatingPost({
            authorId: new mongoose.Types.ObjectId(authorId),
            partnerId: new mongoose.Types.ObjectId(partnerId),
            matchId: match._id,
            caption: postData.caption,
            mediaUrls,
            mediaTypes,
            location: postData.location,
            dateType: postData.dateType,
            experienceRating: postData.experienceRating,
            hashtags: processedHashtags,
            visibility: postData.visibility,
            dateOfExperience: postData.dateOfExperience,
            status: 'pending', // Waiting for partner approval
            partnerApproved: false
        });
        
        console.log(`[createDatingPostService] Saving dating post to database...`);
        await datingPost.save();
        
        console.log(`[createDatingPostService] ✅ Dating post created successfully!`);
        console.log(`[createDatingPostService] Post ID: ${datingPost._id}`);
        console.log(`[createDatingPostService] Status: ${datingPost.status}`);
        console.log(`[createDatingPostService] Media URLs: ${JSON.stringify(mediaUrls)}`);
        
        // Send notification to partner for approval
        console.log(`[createDatingPostService] Sending approval notification to partner ${partnerId}`);
        try {
            const authorUser = await User.findById(authorId).select('name');
            const notificationResult = await NotificationService.sendToUser({
                userId: partnerId,
                type: 'dating_post_approval_request',
                title: 'Dating Post Approval Required',
                body: `${authorUser?.name || 'Someone'} wants to share your dating experience. Please review and approve the post.`,
                data: {
                    postId: datingPost._id.toString(),
                    authorId: authorId,
                    authorName: authorUser?.name || 'Unknown',
                    dateType: postData.dateType,
                    action: 'approve_dating_post'
                },
                priority: 'high'
            });
            console.log(`[createDatingPostService] Notification sent successfully:`, notificationResult);
        } catch (notificationError: any) {
            console.error(`[createDatingPostService] Failed to send notification:`, notificationError?.message);
            // Don't fail the post creation if notification fails
        }
        
        return {
            post: datingPost,
            message: 'Dating post created successfully. Waiting for partner approval.'
        };
        
    } catch (error: any) {
        console.error('[createDatingPostService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

// Approve Dating Post Service
export async function approveDatingPostService(postId: string, partnerId: string) {
    try {
        console.log(`[approveDatingPostService] Starting approval process`);
        console.log(`[approveDatingPostService] Partner ID: ${partnerId}`);
        console.log(`[approveDatingPostService] Post ID: ${postId}`);
        
        console.log(`[approveDatingPostService] Fetching dating post from database...`);
        const post = await DatingPost.findById(postId);
        if (!post) {
            console.error(`[approveDatingPostService] Dating post not found: ${postId}`);
            throw new Error('Dating post not found');
        }
        
        console.log(`[approveDatingPostService] Post found - Author: ${post.authorId}, Partner: ${post.partnerId}`);
        console.log(`[approveDatingPostService] Current status: ${post.status}, Approved: ${post.partnerApproved}`);
        
        if (post.partnerId.toString() !== partnerId) {
            console.error(`[approveDatingPostService] Authorization failed - Expected partner: ${post.partnerId}, Actual: ${partnerId}`);
            throw new Error('Not authorized to approve this post');
        }
        
        if (post.partnerApproved) {
            console.warn(`[approveDatingPostService] Post already approved`);
            throw new Error('Post already approved');
        }
        
        // Update post status
        console.log(`[approveDatingPostService] Updating post status to approved...`);
        post.partnerApproved = true;
        post.status = 'approved';
        
        // Calculate reward points
        console.log(`[approveDatingPostService] Calculating reward points...`);
        const rewardPoints = calculateRewardPoints(post);
        post.rewardPoints = rewardPoints;
        console.log(`[approveDatingPostService] Calculated reward points: ${rewardPoints}`);
        
        console.log(`[approveDatingPostService] Saving updated post...`);
        await post.save();
        
        // Award points to both users
        console.log(`[approveDatingPostService] Awarding points to both users...`);
        await awardPointsToUsers(post.authorId.toString(), partnerId, rewardPoints, post._id);
        
        // Send notification to author about approval
        console.log(`[approveDatingPostService] Sending approval confirmation to author ${post.authorId}`);
        try {
            const partnerUser = await User.findById(partnerId).select('name');
            const notificationResult = await NotificationService.sendToUser({
                userId: post.authorId.toString(),
                type: 'dating_post_approved',
                title: 'Dating Post Approved! 🎉',
                body: `${partnerUser?.name || 'Your partner'} approved your dating post! You both earned ${rewardPoints} points.`,
                data: {
                    postId: post._id.toString(),
                    partnerId: partnerId,
                    partnerName: partnerUser?.name || 'Unknown',
                    rewardPoints: rewardPoints,
                    action: 'view_approved_post'
                },
                priority: 'medium'
            });
            console.log(`[approveDatingPostService] Approval notification sent successfully:`, notificationResult);
        } catch (notificationError: any) {
            console.error(`[approveDatingPostService] Failed to send approval notification:`, notificationError?.message);
            // Don't fail the approval if notification fails
        }
        
        console.log(`[approveDatingPostService] ✅ Post approval completed successfully!`);
        console.log(`[approveDatingPostService] Reward points awarded: ${rewardPoints}`);
        
        return {
            post: post,
            rewardPoints,
            message: 'Dating post approved successfully!'
        };
        
    } catch (error: any) {
        console.error('[approveDatingPostService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

// Get Dating Posts Feed Service
export async function getDatingPostsFeedService(
    userId: string,
    filters: {
        dateType?: string;
        hashtag?: string;
        location?: string;
        minRating?: number;
    } = {},
    page = 1,
    limit = 20
) {
    try {
        console.log(`[getDatingPostsFeedService] Starting feed generation`);
        console.log(`[getDatingPostsFeedService] User ID: ${userId}`);
        console.log(`[getDatingPostsFeedService] Page: ${page}, Limit: ${limit}`);
        console.log(`[getDatingPostsFeedService] Filters: ${JSON.stringify(filters)}`);
        
        const query: any = {
            status: 'approved',
            visibility: { $in: ['public', 'friends'] } // Add friend logic later
        };
        
        console.log(`[getDatingPostsFeedService] Base query: ${JSON.stringify(query)}`);
        
        // Apply filters
        if (filters.dateType) {
            query.dateType = filters.dateType;
            console.log(`[getDatingPostsFeedService] Applied dateType filter: ${filters.dateType}`);
        }
        
        if (filters.hashtag) {
            query.hashtags = filters.hashtag.toLowerCase();
            console.log(`[getDatingPostsFeedService] Applied hashtag filter: ${filters.hashtag}`);
        }
        
        if (filters.minRating) {
            query.experienceRating = { $gte: filters.minRating };
            console.log(`[getDatingPostsFeedService] Applied rating filter: >= ${filters.minRating}`);
        }
        
        if (filters.location) {
            query['location.name'] = new RegExp(filters.location, 'i');
            console.log(`[getDatingPostsFeedService] Applied location filter: ${filters.location}`);
        }
        
        const skip = (page - 1) * limit;
        console.log(`[getDatingPostsFeedService] Query pagination - Skip: ${skip}, Limit: ${limit}`);
        
        console.log(`[getDatingPostsFeedService] Executing database query...`);
        console.log(`[getDatingPostsFeedService] Final query: ${JSON.stringify(query)}`);
        
        const posts = await DatingPost.find(query)
            .populate('authorId', 'name profilePictures')
            .populate('partnerId', 'name profilePictures')
            .populate('comments.userId', 'name profilePictures')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        console.log(`[getDatingPostsFeedService] Found ${posts.length} posts`);
        
        console.log(`[getDatingPostsFeedService] Getting total count...`);
        const totalPosts = await DatingPost.countDocuments(query);
        console.log(`[getDatingPostsFeedService] Total posts matching criteria: ${totalPosts}`);
        
        // Add user interaction info (likes, etc.)
        console.log(`[getDatingPostsFeedService] Processing posts with user interactions...`);
        const postsWithInteractions = posts.map((post: IDatingPost, index: number) => {
            const postObj = post.toObject();
            const isLiked = post.likes.includes(new mongoose.Types.ObjectId(userId));
            console.log(`[getDatingPostsFeedService] Post ${index + 1}: ID=${post._id}, Likes=${post.likes.length}, Comments=${post.comments.length}, UserLiked=${isLiked}`);
            return {
                ...postObj,
                isLiked,
                likesCount: post.likes.length,
                commentsCount: post.comments.length
            };
        });
        
        const pagination = {
            page,
            limit,
            total: totalPosts,
            pages: Math.ceil(totalPosts / limit)
        };
        
        console.log(`[getDatingPostsFeedService] ✅ Feed generation completed`);
        console.log(`[getDatingPostsFeedService] Returning ${postsWithInteractions.length} posts`);
        console.log(`[getDatingPostsFeedService] Pagination: ${JSON.stringify(pagination)}`);
        
        return {
            posts: postsWithInteractions,
            pagination
        };
        
    } catch (error: any) {
        console.error('[getDatingPostsFeedService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

// Like/Unlike Dating Post Service
export async function togglePostLikeService(postId: string, userId: string) {
    try {
        console.log(`[togglePostLikeService] Starting like toggle process`);
        console.log(`[togglePostLikeService] Post ID: ${postId}`);
        console.log(`[togglePostLikeService] User ID: ${userId}`);
        
        console.log(`[togglePostLikeService] Fetching post from database...`);
        const post = await DatingPost.findById(postId);
        if (!post) {
            console.error(`[togglePostLikeService] Post not found: ${postId}`);
            throw new Error('Dating post not found');
        }
        
        const userObjectId = new mongoose.Types.ObjectId(userId);
        const isLiked = post.likes.includes(userObjectId);
        const currentLikesCount = post.likes.length;
        
        console.log(`[togglePostLikeService] Current state - Liked: ${isLiked}, Total likes: ${currentLikesCount}`);
        
        if (isLiked) {
            // Remove like
            console.log(`[togglePostLikeService] Removing like...`);
            post.likes = post.likes.filter((id: mongoose.Types.ObjectId) => !id.equals(userObjectId));
        } else {
            // Add like
            console.log(`[togglePostLikeService] Adding like...`);
            post.likes.push(userObjectId);
        }
        
        console.log(`[togglePostLikeService] Saving updated post...`);
        await post.save();
        
        const newLikesCount = post.likes.length;
        const newIsLiked = !isLiked;
        
        console.log(`[togglePostLikeService] ✅ Like toggle completed`);
        console.log(`[togglePostLikeService] New state - Liked: ${newIsLiked}, Total likes: ${newLikesCount}`);
        
        return {
            isLiked: newIsLiked,
            likesCount: newLikesCount
        };
        
    } catch (error: any) {
        console.error('[togglePostLikeService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

// Add Comment to Dating Post Service
export async function addCommentToPostService(
    postId: string,
    userId: string,
    content: string
) {
    try {
        console.log(`[addCommentToPostService] ========================================`);
        console.log(`[addCommentToPostService] Starting comment addition process`);
        console.log(`[addCommentToPostService] Post ID: ${postId}`);
        console.log(`[addCommentToPostService] User ID: ${userId}`);
        console.log(`[addCommentToPostService] Comment content length: ${content.length} chars`);
        console.log(`[addCommentToPostService] Comment preview: "${content.substring(0, 100)}${content.length > 100 ? '...' : ''}"`);
        console.log(`[addCommentToPostService] Timestamp: ${new Date().toISOString()}`);
        
        // Fetch user info for better logging
        console.log(`[addCommentToPostService] Fetching commenter user data...`);
        const commenterUser = await User.findById(userId).select('name profilePictures');
        if (commenterUser) {
            console.log(`[addCommentToPostService] Commenter: ${commenterUser.name} (${userId})`);
        } else {
            console.warn(`[addCommentToPostService] ⚠️ Commenter user not found: ${userId}`);
        }
        
        console.log(`[addCommentToPostService] Fetching post from database...`);
        const post = await DatingPost.findById(postId)
            .populate('authorId', 'name profilePictures')
            .populate('partnerId', 'name profilePictures');
            
        if (!post) {
            console.error(`[addCommentToPostService] ❌ Post not found: ${postId}`);
            throw new Error('Dating post not found');
        }
        
        console.log(`[addCommentToPostService] ✅ Post found successfully`);
        console.log(`[addCommentToPostService] Post details:`);
        console.log(`[addCommentToPostService] - Author: ${(post.authorId as any)?.name || 'Unknown'} (${post.authorId})`);
        console.log(`[addCommentToPostService] - Partner: ${(post.partnerId as any)?.name || 'Unknown'} (${post.partnerId})`);
        console.log(`[addCommentToPostService] - Date Type: ${post.dateType}`);
        console.log(`[addCommentToPostService] - Status: ${post.status}`);
        console.log(`[addCommentToPostService] - Visibility: ${post.visibility}`);
        console.log(`[addCommentToPostService] - Experience Rating: ${post.experienceRating}/5`);
        console.log(`[addCommentToPostService] - Total Likes: ${post.likes.length}`);
        
        const currentCommentsCount = post.comments.length;
        console.log(`[addCommentToPostService] Current comments count: ${currentCommentsCount}`);
        
        // Log existing comments summary
        if (currentCommentsCount > 0) {
            console.log(`[addCommentToPostService] Recent comments preview:`);
            const recentComments = post.comments.slice(-3); // Last 3 comments
            recentComments.forEach((comment: any, index: number) => {
                console.log(`[addCommentToPostService] - Comment ${currentCommentsCount - recentComments.length + index + 1}: "${comment.content.substring(0, 50)}${comment.content.length > 50 ? '...' : ''}" by ${comment.userId}`);
            });
        } else {
            console.log(`[addCommentToPostService] 📝 This will be the first comment on this post!`);
        }
        
        const comment = {
            userId: new mongoose.Types.ObjectId(userId),
            content,
            timestamp: new Date(),
            likes: []
        };
        
        console.log(`[addCommentToPostService] Creating comment object...`);
        console.log(`[addCommentToPostService] Comment structure:`);
        console.log(`[addCommentToPostService] - User ID: ${comment.userId}`);
        console.log(`[addCommentToPostService] - Content: "${comment.content}"`);
        console.log(`[addCommentToPostService] - Timestamp: ${comment.timestamp.toISOString()}`);
        console.log(`[addCommentToPostService] - Initial likes: ${comment.likes.length}`);
        
        console.log(`[addCommentToPostService] Adding comment to post...`);
        post.comments.push(comment);
        
        console.log(`[addCommentToPostService] Saving updated post to database...`);
        const startTime = Date.now();
        await post.save();
        const saveTime = Date.now() - startTime;
        console.log(`[addCommentToPostService] ✅ Post saved successfully (took ${saveTime}ms)`);
        
        // Populate the new comment
        console.log(`[addCommentToPostService] Populating comment user data...`);
        const populateStartTime = Date.now();
        await post.populate('comments.userId', 'name profilePictures');
        const populateTime = Date.now() - populateStartTime;
        console.log(`[addCommentToPostService] ✅ User data populated (took ${populateTime}ms)`);
        
        const newComment = post.comments[post.comments.length - 1];
        const newCommentsCount = post.comments.length;
        
        console.log(`[addCommentToPostService] ========================================`);
        console.log(`[addCommentToPostService] ✅ Comment added successfully!`);
        console.log(`[addCommentToPostService] Final results:`);
        console.log(`[addCommentToPostService] - Comment ID: ${newComment._id}`);
        console.log(`[addCommentToPostService] - New comments count: ${newCommentsCount}`);
        console.log(`[addCommentToPostService] - Comment author: ${(newComment.userId as any)?.name || 'Unknown'}`);
        console.log(`[addCommentToPostService] - Comment timestamp: ${newComment.timestamp.toISOString()}`);
        console.log(`[addCommentToPostService] - Post total engagement: ${post.likes.length} likes, ${newCommentsCount} comments`);
        console.log(`[addCommentToPostService] ========================================`);
        
        return {
            comment: newComment,
            commentsCount: newCommentsCount
        };
        
    } catch (error: any) {
        console.error(`[addCommentToPostService] ========================================`);
        console.error(`[addCommentToPostService] ❌ Error occurred during comment addition`);
        console.error(`[addCommentToPostService] Error details:`);
        console.error(`[addCommentToPostService] - Message: ${error?.message || 'Unknown error'}`);
        console.error(`[addCommentToPostService] - Type: ${error?.name || 'Unknown'}`);
        console.error(`[addCommentToPostService] - Stack trace: ${error?.stack || 'No stack available'}`);
        console.error(`[addCommentToPostService] Context:`);
        console.error(`[addCommentToPostService] - Post ID: ${postId}`);
        console.error(`[addCommentToPostService] - User ID: ${userId}`);
        console.error(`[addCommentToPostService] - Content length: ${content?.length || 0}`);
        console.error(`[addCommentToPostService] ========================================`);
        throw error;
    }
}

// Get User's Dating Posts Service
export async function getUserDatingPostsService(userId: string, page = 1, limit = 10) {
    try {
        console.log(`[getUserDatingPostsService] Starting user posts retrieval`);
        console.log(`[getUserDatingPostsService] User ID: ${userId}`);
        console.log(`[getUserDatingPostsService] Page: ${page}, Limit: ${limit}`);
        
        const skip = (page - 1) * limit;
        console.log(`[getUserDatingPostsService] Skip: ${skip}`);
        
        const query = {
            $or: [
                { authorId: userId },
                { partnerId: userId }
            ]
        };
        
        console.log(`[getUserDatingPostsService] Executing posts query...`);
        const posts = await DatingPost.find(query)
            .populate('authorId', 'name profilePictures')
            .populate('partnerId', 'name profilePictures')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        console.log(`[getUserDatingPostsService] Found ${posts.length} posts`);
        
        console.log(`[getUserDatingPostsService] Getting total count...`);
        const totalPosts = await DatingPost.countDocuments(query);
        console.log(`[getUserDatingPostsService] Total posts for user: ${totalPosts}`);
        
        const pagination = {
            page,
            limit,
            total: totalPosts,
            pages: Math.ceil(totalPosts / limit)
        };
        
        console.log(`[getUserDatingPostsService] ✅ User posts retrieval completed`);
        console.log(`[getUserDatingPostsService] Pagination: ${JSON.stringify(pagination)}`);
        
        // Log post details
        posts.forEach((post: IDatingPost, index: number) => {
            console.log(`[getUserDatingPostsService] Post ${index + 1}: ID=${post._id}, Status=${post.status}, Rating=${post.experienceRating}`);
        });
        
        return {
            posts,
            pagination
        };
        
    } catch (error: any) {
        console.error('[getUserDatingPostsService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

// Helper Functions

function calculateRewardPoints(post: IDatingPost): number {
    console.log(`[calculateRewardPoints] Starting points calculation for post ${post._id}`);
    
    let points = 50; // Base points for approved post
    console.log(`[calculateRewardPoints] Base points: 50`);
    
    // Bonus for high ratings
    if (post.experienceRating >= 4) {
        points += 20;
        console.log(`[calculateRewardPoints] High rating bonus (+20): Rating ${post.experienceRating}`);
    }
    if (post.experienceRating === 5) {
        points += 30;
        console.log(`[calculateRewardPoints] Perfect rating bonus (+30): Rating 5`);
    }
    
    // Bonus for hashtags (engagement)
    const hashtagBonus = Math.min(post.hashtags.length * 5, 25);
    points += hashtagBonus;
    console.log(`[calculateRewardPoints] Hashtag bonus (+${hashtagBonus}): ${post.hashtags.length} hashtags`);
    
    // Bonus for location sharing
    if (post.location) {
        points += 15;
        console.log(`[calculateRewardPoints] Location bonus (+15): ${post.location.name}`);
    }
    
    // Bonus for multiple media
    if (post.mediaUrls.length > 1) {
        points += 10;
        console.log(`[calculateRewardPoints] Multiple media bonus (+10): ${post.mediaUrls.length} media files`);
    }
    
    console.log(`[calculateRewardPoints] ✅ Total points calculated: ${points}`);
    return points;
}

async function awardPointsToUsers(
    authorId: string,
    partnerId: string,
    points: number,
    postId: mongoose.Types.ObjectId
) {
    try {
        console.log(`[awardPointsToUsers] Starting points award process`);
        console.log(`[awardPointsToUsers] Author ID: ${authorId}`);
        console.log(`[awardPointsToUsers] Partner ID: ${partnerId}`);
        console.log(`[awardPointsToUsers] Points to award: ${points}`);
        console.log(`[awardPointsToUsers] Post ID: ${postId}`);
        
        // Award points to both users
        for (const userId of [authorId, partnerId]) {
            console.log(`[awardPointsToUsers] Processing rewards for user: ${userId}`);
            
            let userRewards = await UserRewards.findOne({ userId });
            
            if (!userRewards) {
                console.log(`[awardPointsToUsers] Creating new rewards profile for user ${userId}`);
                userRewards = new UserRewards({ userId });
            } else {
                console.log(`[awardPointsToUsers] Found existing rewards profile for user ${userId}`);
                console.log(`[awardPointsToUsers] Current total points: ${userRewards.totalPoints}`);
            }
            
            // Update points
            const oldTotalPoints = userRewards.totalPoints || 0;
            userRewards.totalPoints += points;
            userRewards.availablePoints += points;
            userRewards.lifetimePoints += points;
            console.log(`[awardPointsToUsers] Points updated: ${oldTotalPoints} -> ${userRewards.totalPoints}`);
            
            // Update dating stats
            const oldTotalDates = userRewards.totalDates || 0;
            const oldSuccessfulDates = userRewards.successfulDates || 0;
            userRewards.totalDates += 1;
            userRewards.successfulDates += 1;
            console.log(`[awardPointsToUsers] Dating stats updated - Total: ${oldTotalDates} -> ${userRewards.totalDates}, Successful: ${oldSuccessfulDates} -> ${userRewards.successfulDates}`);
            
            // Update streak
            const today = new Date();
            const lastPosted = userRewards.lastDatePosted;
            const oldStreak = userRewards.currentDateStreak || 0;
            
            console.log(`[awardPointsToUsers] Calculating dating streak...`);
            console.log(`[awardPointsToUsers] Last posted: ${lastPosted ? lastPosted.toISOString() : 'Never'}`);
            console.log(`[awardPointsToUsers] Today: ${today.toISOString()}`);
            
            if (lastPosted) {
                const daysDiff = Math.floor((today.getTime() - lastPosted.getTime()) / (1000 * 60 * 60 * 24));
                console.log(`[awardPointsToUsers] Days difference: ${daysDiff}`);
                
                if (daysDiff === 1) {
                    userRewards.currentDateStreak += 1;
                    console.log(`[awardPointsToUsers] Streak continued: ${oldStreak} -> ${userRewards.currentDateStreak}`);
                } else if (daysDiff > 1) {
                    userRewards.currentDateStreak = 1;
                    console.log(`[awardPointsToUsers] Streak reset: ${oldStreak} -> 1 (gap of ${daysDiff} days)`);
                } else {
                    console.log(`[awardPointsToUsers] Same day post, streak unchanged: ${userRewards.currentDateStreak}`);
                }
            } else {
                userRewards.currentDateStreak = 1;
                console.log(`[awardPointsToUsers] First post, streak started: 1`);
            }
            
            if (userRewards.currentDateStreak > (userRewards.longestDateStreak || 0)) {
                const oldLongest = userRewards.longestDateStreak || 0;
                userRewards.longestDateStreak = userRewards.currentDateStreak;
                console.log(`[awardPointsToUsers] New longest streak record! ${oldLongest} -> ${userRewards.longestDateStreak}`);
            }
            
            userRewards.lastDatePosted = today;
            
            // Add transaction record
            console.log(`[awardPointsToUsers] Adding reward transaction record...`);
            userRewards.rewardHistory.push({
                type: 'earned',
                points,
                reason: 'Successful dating post approved',
                postId,
                timestamp: new Date()
            });
            console.log(`[awardPointsToUsers] Transaction added to history`);
            
            // Check for badges (implement badge logic)
            console.log(`[awardPointsToUsers] Checking for new badges...`);
            await checkAndAwardBadges(userRewards);
            
            console.log(`[awardPointsToUsers] Saving user rewards...`);
            await userRewards.save();
            console.log(`[awardPointsToUsers] ✅ Rewards saved for user ${userId}`);
        }
        
        console.log(`[awardPointsToUsers] ✅ Points award process completed for both users`);
        
    } catch (error: any) {
        console.error('[awardPointsToUsers] Error:', error?.message || 'Unknown error');
        throw error;
    }
}

async function checkAndAwardBadges(userRewards: any) {
    console.log(`[checkAndAwardBadges] Starting badge evaluation`);
    console.log(`[checkAndAwardBadges] User stats - Total dates: ${userRewards.totalDates}, Current streak: ${userRewards.currentDateStreak}, Lifetime points: ${userRewards.lifetimePoints}`);
    
    const badges = [];
    
    // First Date Badge
    if (userRewards.totalDates === 1) {
        console.log(`[checkAndAwardBadges] Qualifying for 'First Steps' badge`);
        badges.push({
            name: 'First Steps',
            description: 'Posted your first dating experience!',
            rarity: 'common'
        });
    }
    
    // Dating Streak Badges
    if (userRewards.currentDateStreak === 5) {
        console.log(`[checkAndAwardBadges] Qualifying for 'Social Butterfly' badge (5-day streak)`);
        badges.push({
            name: 'Social Butterfly',
            description: '5 dates in a row!',
            rarity: 'rare'
        });
    }
    
    if (userRewards.currentDateStreak === 10) {
        console.log(`[checkAndAwardBadges] Qualifying for 'Dating Master' badge (10-day streak)`);
        badges.push({
            name: 'Dating Master',
            description: '10 dates in a row!',
            rarity: 'epic'
        });
    }
    
    // Points Milestones
    if (userRewards.lifetimePoints >= 1000) {
        console.log(`[checkAndAwardBadges] Qualifying for 'Point Collector' badge (1000+ points)`);
        badges.push({
            name: 'Point Collector',
            description: 'Earned 1000+ lifetime points!',
            rarity: 'rare'
        });
    }
    
    console.log(`[checkAndAwardBadges] Found ${badges.length} potential new badges`);
    
    // Add new badges to user
    let newBadgesCount = 0;
    for (const badgeData of badges) {
        const existingBadge = userRewards.badges.find((b: any) => b.name === badgeData.name);
        if (!existingBadge) {
            console.log(`[checkAndAwardBadges] Awarding new badge: ${badgeData.name} (${badgeData.rarity})`);
            userRewards.badges.push({
                ...badgeData,
                earnedAt: new Date()
            });
            newBadgesCount++;
        } else {
            console.log(`[checkAndAwardBadges] Badge already exists: ${badgeData.name}`);
        }
    }
    
    // Update level based on total points
    const oldLevel = userRewards.level || 1;
    const newLevel = Math.floor(userRewards.lifetimePoints / 500) + 1;
    if (newLevel > oldLevel) {
        userRewards.level = newLevel;
        console.log(`[checkAndAwardBadges] ⬆️ Level up! ${oldLevel} -> ${newLevel}`);
        // Could add level-up rewards here
    }
    
    console.log(`[checkAndAwardBadges] ✅ Badge evaluation completed`);
    console.log(`[checkAndAwardBadges] New badges awarded: ${newBadgesCount}`);
    console.log(`[checkAndAwardBadges] Current level: ${userRewards.level}`);
    console.log(`[checkAndAwardBadges] Total badges: ${userRewards.badges.length}`);
}

// Get Matched Partners Service
export async function getMatchedPartnersService(userId: string) {
    try {
        console.log(`[getMatchedPartnersService] Starting matched partners retrieval`);
        console.log(`[getMatchedPartnersService] User ID: ${userId}`);
        
        // Find all mutual matches for the user across all modes
        console.log(`[getMatchedPartnersService] Querying database for mutual matches...`);
        const matches = await Match.find({
            $or: [
                { userId: userId, isMatch: true },
                { targetUserId: userId, isMatch: true }
            ]
        }).populate({
            path: 'userId targetUserId',
            select: 'name profilePictures _id',
            options: { strictPopulate: false } // Don't fail if user doesn't exist
        });
        
        console.log(`[getMatchedPartnersService] Database query completed`);
        console.log(`[getMatchedPartnersService] Found ${matches.length} total match records`);
        
        // Extract unique partner user IDs
        const partnerIds = new Set<string>();
        const partnerMap = new Map<string, any>();
        
        console.log(`[getMatchedPartnersService] Processing match records...`);
        matches.forEach((match, index) => {
            console.log(`[getMatchedPartnersService] Processing match ${index + 1}/${matches.length}`);
            console.log(`[getMatchedPartnersService] Match details - ID: ${match._id}, Mode: ${match.mode}`);
            
            // Check if user data is populated
            if (!match.userId || !match.targetUserId) {
                console.warn(`[getMatchedPartnersService] Skipping match ${match._id} - missing user data`);
                return;
            }
            
            console.log(`[getMatchedPartnersService] UserId: ${match.userId._id}, TargetUserId: ${match.targetUserId._id}`);
            
            let partnerId: string;
            let partnerData: any;
            
            if (match.userId._id.toString() === userId) {
                // Current user is the one who initiated, partner is target
                partnerId = match.targetUserId._id.toString();
                partnerData = match.targetUserId;
                console.log(`[getMatchedPartnersService] User initiated match, partner: ${partnerData.name} (${partnerId})`);
            } else {
                // Current user is the target, partner is the initiator
                partnerId = match.userId._id.toString();
                partnerData = match.userId;
                console.log(`[getMatchedPartnersService] Partner initiated match, partner: ${partnerData.name} (${partnerId})`);
            }
            
            if (!partnerIds.has(partnerId)) {
                console.log(`[getMatchedPartnersService] Adding new partner: ${partnerData.name}`);
                partnerIds.add(partnerId);
                partnerMap.set(partnerId, {
                    id: partnerId,
                    name: partnerData.name,
                    profileUrl: partnerData.profilePictures && partnerData.profilePictures.length > 0 
                        ? partnerData.profilePictures[0] 
                        : null,
                    matchedAt: match.matchedAt || match.createdAt,
                    mode: match.mode || 'swipeSizzle'
                });
                console.log(`[getMatchedPartnersService] Partner added - Profile URL: ${partnerData.profilePictures?.[0] || 'None'}`);
            } else {
                console.log(`[getMatchedPartnersService] Partner already exists in map: ${partnerData.name}`);
            }
        });
        
        // Convert to array and sort by most recent matches first
        console.log(`[getMatchedPartnersService] Converting to array and sorting...`);
        const partners = Array.from(partnerMap.values()).sort((a, b) => 
            new Date(b.matchedAt).getTime() - new Date(a.matchedAt).getTime()
        );
        
        console.log(`[getMatchedPartnersService] ✅ Matched partners retrieval completed`);
        console.log(`[getMatchedPartnersService] Unique partners found: ${partners.length}`);
        console.log(`[getMatchedPartnersService] Partner summary:`);
        partners.forEach((partner, index) => {
            console.log(`[getMatchedPartnersService] ${index + 1}. ${partner.name} (${partner.mode}) - Matched: ${new Date(partner.matchedAt).toLocaleDateString()}`);
        });
        
        return {
            partners,
            totalMatches: partners.length
        };
        
    } catch (error: any) {
        console.error('[getMatchedPartnersService] Error:', error);
        throw new Error(`Failed to get matched partners: ${error.message}`);
    }
}

// Get Pending Approval Requests Service
export async function getPendingApprovalsService(userId: string, page = 1, limit = 10) {
    try {
        console.log(`[getPendingApprovalsService] Starting pending approvals retrieval`);
        console.log(`[getPendingApprovalsService] User ID: ${userId}`);
        console.log(`[getPendingApprovalsService] Page: ${page}, Limit: ${limit}`);
        
        const skip = (page - 1) * limit;
        console.log(`[getPendingApprovalsService] Skip: ${skip}`);
        
        // Find posts where the user is the partner and approval is pending
        const query = {
            partnerId: userId,
            status: 'pending',
            partnerApproved: false
        };
        
        console.log(`[getPendingApprovalsService] Executing pending approvals query...`);
        console.log(`[getPendingApprovalsService] Query: ${JSON.stringify(query)}`);
        
        const pendingPosts = await DatingPost.find(query)
            .populate('authorId', 'name profilePictures')
            .populate('partnerId', 'name profilePictures')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);
        
        console.log(`[getPendingApprovalsService] Found ${pendingPosts.length} pending approval requests`);
        
        console.log(`[getPendingApprovalsService] Getting total count...`);
        const totalPending = await DatingPost.countDocuments(query);
        console.log(`[getPendingApprovalsService] Total pending approvals: ${totalPending}`);
        
        // Process posts with additional information
        const postsWithDetails = pendingPosts.map((post: IDatingPost, index: number) => {
            const postObj = post.toObject();
            const timeAgo = new Date().getTime() - new Date(post.createdAt).getTime();
            const hoursAgo = Math.floor(timeAgo / (1000 * 60 * 60));
            const authorData = post.authorId as any; // Type assertion for populated data
            
            console.log(`[getPendingApprovalsService] Pending Post ${index + 1}:`);
            console.log(`  - ID: ${post._id}`);
            console.log(`  - Author: ${authorData?.name || 'Unknown'}`);
            console.log(`  - Date Type: ${post.dateType}`);
            console.log(`  - Rating: ${post.experienceRating}/5`);
            console.log(`  - Created: ${hoursAgo}h ago`);
            console.log(`  - Media Count: ${post.mediaUrls?.length || 0}`);
            
            return {
                ...postObj,
                hoursAgo,
                needsApproval: true,
                authorName: authorData?.name || 'Unknown',
                mediaCount: post.mediaUrls?.length || 0
            };
        });
        
        const pagination = {
            page,
            limit,
            total: totalPending,
            pages: Math.ceil(totalPending / limit)
        };
        
        console.log(`[getPendingApprovalsService] ✅ Pending approvals retrieval completed`);
        console.log(`[getPendingApprovalsService] Pagination: ${JSON.stringify(pagination)}`);
        
        return {
            pendingPosts: postsWithDetails,
            pagination,
            summary: {
                totalPending,
                oldestRequestHours: postsWithDetails.length > 0 ? 
                    Math.max(...postsWithDetails.map((p: any) => p.hoursAgo)) : 0
            }
        };
        
    } catch (error: any) {
        console.error('[getPendingApprovalsService] Error:', error?.message || 'Unknown error');
        throw error;
    }
}