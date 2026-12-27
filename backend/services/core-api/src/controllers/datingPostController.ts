import { Request, Response } from 'express';
import DatingPost from '../models/DatingPost';
import User from '../models/User';

/**
 * Dating Posts Controller
 * Manages dating post CRUD operations, applications, and engagement
 */

// Get dating posts feed
export const getFeed = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] 🌐 Getting dating posts feed`);
    const { page = 1, limit = 20, category, sortBy = 'latest' } = req.query;
    console.log(`[DatingPostAPI] Page: ${page}, Limit: ${limit}, Category: ${category}, Sort: ${sortBy}`);
    
    const skip = ((Number(page) - 1) * Number(limit));

    const filter: any = {
      status: 'active',
      expiresAt: { $gt: new Date() },
    };

    if (category && category !== 'all') {
      filter.category = category;
    }

    const sortOptions: any = {};
    if (sortBy === 'trending') {
      sortOptions.engagement = -1;
    } else {
      sortOptions.createdAt = -1;
    }

    console.log(`[DatingPostAPI] Fetching posts with filter: ${JSON.stringify(filter)}`);
    const posts = await DatingPost.find(filter)
      .populate('userId', 'name profilePicture age verificationStatus')
      .sort(sortOptions)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await DatingPost.countDocuments(filter);
    console.log(`[DatingPostAPI] ✅ Found ${posts.length} posts (total: ${total})`);

    res.json({
      success: true,
      data: {
        posts,
      },
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        hasMore: skip + Number(limit) < total,
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error fetching feed:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch dating posts feed',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Get user's own posts
export const getUserPosts = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] 👤 Getting user dating posts`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[DatingPostAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    console.log(`[DatingPostAPI] User ID: ${userId}`);
    const { page = 1, limit = 20 } = req.query;
    const skip = ((Number(page) - 1) * Number(limit));

    console.log(`[DatingPostAPI] Fetching user posts - Page: ${page}, Limit: ${limit}`);
    const posts = await DatingPost.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const total = await DatingPost.countDocuments({ userId });
    console.log(`[DatingPostAPI] ✅ Retrieved ${posts.length} user posts (total: ${total})`);

    res.json({
      success: true,
      data: {
        posts,
      },
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        hasMore: skip + Number(limit) < total,
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error fetching user posts:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch user posts',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Get pending approvals (for admin/moderator view)
export const getPendingApprovals = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] ⏳ Getting pending approvals`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[DatingPostAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    // Validate pagination
    if (page < 1 || limit < 1 || limit > 50) {
      console.warn(`[DatingPostAPI] ❌ Invalid pagination - page: ${page}, limit: ${limit}`);
      return res.status(400).json({
        success: false,
        message: 'Invalid pagination parameters. Page must be >= 1, limit between 1-50',
      });
    }

    const skip = ((page - 1) * limit);
    console.log(`[DatingPostAPI] Page: ${page}, Limit: ${limit}, Skip: ${skip}`);

    console.log(`[DatingPostAPI] Fetching pending approval posts...`);
    const posts = await DatingPost.find({ status: 'pending_approval' })
      .populate('userId', 'name email phone profilePicture')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await DatingPost.countDocuments({ status: 'pending_approval' });
    console.log(`[DatingPostAPI] ✅ Found ${posts.length} pending posts (total: ${total})`);

    res.json({
      success: true,
      data: {
        posts,
      },
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + limit < total,
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error fetching pending approvals:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch pending approvals',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Create a new dating post
export const createPost = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Creating new dating post...`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[DatingPostAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    console.log(`[DatingPostAPI] User ID: ${userId}`);
    const {
      title,
      description,
      category,
      tags,
      location,
      preferences,
      media,
      scheduledFor,
      expiresAt,
    } = req.body;

    // Validation
    console.log(`[DatingPostAPI] Validating required fields...`);
    if (!title || !description || !category || !location?.city) {
      console.warn(`[DatingPostAPI] ❌ Validation failed - missing required fields`);
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: title, description, category, location.city',
      });
    }

    console.log(`[DatingPostAPI] ✅ Validation passed`);
    console.log(`[DatingPostAPI] Post details:`);
    console.log(`[DatingPostAPI] - Title: ${title}`);
    console.log(`[DatingPostAPI] - Category: ${category}`);
    console.log(`[DatingPostAPI] - Location: ${location.city}`);
    console.log(`[DatingPostAPI] - Tags: ${JSON.stringify(tags)}`);

    const post = new DatingPost({
      userId,
      title: title.trim(),
      description: description.trim(),
      category,
      tags: tags || [],
      location,
      preferences,
      media,
      scheduledFor,
      expiresAt: expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days default
      status: 'pending_approval',
    });

    console.log(`[DatingPostAPI] Saving post to database...`);
    await post.save();

    console.log(`[DatingPostAPI] ✅ Post created successfully!`);
    console.log(`[DatingPostAPI] Post ID: ${post._id}`);
    console.log(`[DatingPostAPI] Status: ${post.status}`);

    res.status(201).json({
      success: true,
      data: {
        id: post._id,
        status: post.status,
        message: 'Post created and submitted for approval',
        estimatedApprovalTime: '2-4 hours',
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error creating post:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to create dating post',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Like/unlike a post
export const toggleLike = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Toggling like on post...`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[DatingPostAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const { postId } = req.params;
    console.log(`[DatingPostAPI] Post ID: ${postId}, User ID: ${userId}`);

    console.log(`[DatingPostAPI] Fetching post from database...`);
    const post: any = await DatingPost.findById(postId);

    if (!post) {
      console.warn(`[DatingPostAPI] ❌ Post not found: ${postId}`);
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    const liked = post.likedBy.includes(userId);
    console.log(`[DatingPostAPI] Current like status: ${liked}`);

    if (liked) {
      console.log(`[DatingPostAPI] Removing like...`);
      post.likedBy = post.likedBy.filter((id: any) => !id.equals(userId));
      post.engagement.likes = Math.max(0, post.engagement.likes - 1);
    } else {
      console.log(`[DatingPostAPI] Adding like...`);
      post.likedBy.push(userId);
      post.engagement.likes += 1;
    }

    console.log(`[DatingPostAPI] Saving post...`);
    await post.save();

    const newLikeStatus = !liked;
    console.log(`[DatingPostAPI] ✅ Like toggled successfully - New status: ${newLikeStatus}, Total likes: ${post.engagement.likes}`);

    res.json({
      success: true,
      data: {
        postId: post._id,
        liked: newLikeStatus,
        totalLikes: post.engagement.likes,
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error toggling like:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to toggle like',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Apply to a post
export const applyToPost = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Processing application to post...`);
    const userId = (req as any).user?.id;
    if (!userId) {
      console.warn(`[DatingPostAPI] ❌ Unauthorized request - no user ID found`);
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const { postId } = req.params;
    const { message, experience, availability } = req.body;

    console.log(`[DatingPostAPI] Post ID: ${postId}, User ID: ${userId}`);
    console.log(`[DatingPostAPI] Application details - Message: ${message ? 'provided' : 'none'}, Experience: ${experience}, Availability: ${availability}`);

    console.log(`[DatingPostAPI] Fetching post...`);
    const post = await DatingPost.findById(postId);
    if (!post) {
      console.warn(`[DatingPostAPI] ❌ Post not found: ${postId}`);
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    // Check if already applied
    if (post.appliedUsers.includes(userId)) {
      console.warn(`[DatingPostAPI] ⚠️ User already applied to this post`);
      return res.status(400).json({
        success: false,
        message: 'You have already applied to this post',
      });
    }

    console.log(`[DatingPostAPI] Adding application...`);
    post.appliedUsers.push(userId);
    post.engagement.applications += 1;
    await post.save();

    console.log(`[DatingPostAPI] ✅ Application submitted successfully!`);
    console.log(`[DatingPostAPI] Total applications: ${post.engagement.applications}`);

    res.status(201).json({
      success: true,
      data: {
        postId: post._id,
        applicationId: `app_${Date.now()}`,
        message: 'Application submitted successfully',
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error applying to post:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to apply to post',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Get post details
export const getPostDetails = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Getting post details...`);
    const { postId } = req.params;
    console.log(`[DatingPostAPI] Post ID: ${postId}`);

    console.log(`[DatingPostAPI] Fetching post...`);
    const post: any = await DatingPost.findById(postId)
      .populate('userId', 'name profilePicture age verificationStatus')
      .lean();

    if (!post) {
      console.warn(`[DatingPostAPI] ❌ Post not found: ${postId}`);
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    console.log(`[DatingPostAPI] ✅ Post found. Incrementing views...`);
    // Increment views
    await DatingPost.findByIdAndUpdate(postId, {
      $inc: { 'engagement.views': 1 },
    });

    console.log(`[DatingPostAPI] Views incremented. Current engagement - Views: ${(post.engagement.views || 0) + 1}, Likes: ${post.engagement.likes}, Applications: ${post.engagement.applications}`);

    res.json({
      success: true,
      data: post,
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error fetching post details:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to fetch post details',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Approve a post (admin)
export const approvePost = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Approving post...`);
    const { postId } = req.params;
    console.log(`[DatingPostAPI] Post ID: ${postId}`);

    console.log(`[DatingPostAPI] Updating post status...`);
    const post = await DatingPost.findByIdAndUpdate(
      postId,
      {
        status: 'active',
        approvedAt: new Date(),
      },
      { new: true }
    );

    if (!post) {
      console.warn(`[DatingPostAPI] ❌ Post not found: ${postId}`);
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    console.log(`[DatingPostAPI] ✅ Post approved successfully!`);
    console.log(`[DatingPostAPI] New status: ${post.status}, Approved at: ${post.approvedAt}`);

    res.json({
      success: true,
      data: {
        postId: post._id,
        status: post.status,
        message: 'Post approved',
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error approving post:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to approve post',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};

// Reject a post (admin)
export const rejectPost = async (req: Request, res: Response) => {
  try {
    console.log(`[DatingPostAPI] Rejecting post...`);
    const { postId } = req.params;
    const { reason } = req.body;

    console.log(`[DatingPostAPI] Post ID: ${postId}, Rejection reason: ${reason}`);

    console.log(`[DatingPostAPI] Updating post status...`);
    const post = await DatingPost.findByIdAndUpdate(
      postId,
      {
        status: 'rejected',
        rejectedAt: new Date(),
        moderationNotes: reason,
      },
      { new: true }
    );

    if (!post) {
      console.warn(`[DatingPostAPI] ❌ Post not found: ${postId}`);
      return res.status(404).json({
        success: false,
        message: 'Post not found',
      });
    }

    console.log(`[DatingPostAPI] ✅ Post rejected successfully!`);
    console.log(`[DatingPostAPI] New status: ${post.status}, Rejected at: ${post.rejectedAt}`);

    res.json({
      success: true,
      data: {
        postId: post._id,
        status: post.status,
        message: 'Post rejected',
      },
    });
  } catch (error: any) {
    console.error('[DatingPostAPI] ❌ Error rejecting post:', error?.message || error);
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to reject post',
      error: process.env.NODE_ENV === 'development' ? error : undefined,
    });
  }
};
