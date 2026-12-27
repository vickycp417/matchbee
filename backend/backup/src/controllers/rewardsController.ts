import { Request, Response } from 'express';
import { UserRewards, type IUserRewards } from '../models/UserReward';

// Get User Rewards Profile
export const getUserRewards = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        let userRewards = await UserRewards.findOne({ userId }).populate({
            path: 'userId',
            select: 'name profilePhoto'
        });

        // Create rewards profile if doesn't exist
        if (!userRewards) {
            userRewards = new UserRewards({
                userId,
                totalPoints: 0,
                level: 1,
                badges: [],
                rewardHistory: [],
                currentDateStreak: 0,
                longestDateStreak: 0,
                lastDatePosted: null
            });
            await userRewards.save();
        }

        res.status(200).json({
            message: "User rewards retrieved successfully",
            rewards: userRewards
        });

    } catch (error: any) {
        console.error('Error getting user rewards:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get user rewards' 
        });
    }
};

// Get Leaderboard
export const getLeaderboard = async (req: Request, res: Response) => {
    try {
        const { 
            type = 'points', 
            timeframe = 'all',
            page = 1,
            limit = 20 
        } = req.query;

        let sortField = 'totalPoints';
        let matchFilter: any = {};

        // Determine sort field based on type
        switch (type) {
            case 'streak':
                sortField = 'longestDateStreak';
                break;
            case 'posts':
                sortField = 'totalDates';
                break;
            case 'badges':
                sortField = 'badges';
                break;
            default:
                sortField = 'totalPoints';
        }

        // Add time-based filters for points history
        if (timeframe !== 'all' && type === 'points') {
            const now = new Date();
            let startDate: Date;

            switch (timeframe) {
                case 'week':
                    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    break;
                case 'month':
                    startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    break;
                default:
                    startDate = new Date(0);
            }

            // This would require aggregation pipeline for time-based points
            // For now, we'll use total points
        }

        const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

        const leaderboard = await UserRewards.find(matchFilter)
            .populate({
                path: 'userId',
                select: 'name profilePhoto'
            })
            .sort({ [sortField]: -1 })
            .skip(skip)
            .limit(parseInt(limit as string))
            .lean();

        const totalUsers = await UserRewards.countDocuments(matchFilter);

        res.status(200).json({
            message: "Leaderboard retrieved successfully",
            leaderboard,
            pagination: {
                currentPage: parseInt(page as string),
                totalPages: Math.ceil(totalUsers / parseInt(limit as string)),
                totalUsers,
                hasNext: skip + parseInt(limit as string) < totalUsers,
                hasPrev: parseInt(page as string) > 1
            },
            filters: {
                type,
                timeframe
            }
        });

    } catch (error: any) {
        console.error('Error getting leaderboard:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get leaderboard' 
        });
    }
};

// Get Available Badges
export const getAvailableBadges = async (req: Request, res: Response) => {
    try {
        const badgeDefinitions = [
            {
                id: 'first_post',
                name: 'First Date',
                description: 'Posted your first dating experience',
                icon: '🎉',
                category: 'milestone',
                rarity: 'common'
            },
            {
                id: 'photo_lover',
                name: 'Photo Lover',
                description: 'Posted 10 dating experiences with photos',
                icon: '📸',
                category: 'activity',
                rarity: 'uncommon'
            },
            {
                id: 'video_star',
                name: 'Video Star',
                description: 'Posted 5 dating experiences with videos',
                icon: '🎬',
                category: 'activity',
                rarity: 'rare'
            },
            {
                id: 'social_butterfly',
                name: 'Social Butterfly',
                description: 'Received 100 likes across all posts',
                icon: '🦋',
                category: 'social',
                rarity: 'uncommon'
            },
            {
                id: 'consistent_dater',
                name: 'Consistent Dater',
                description: 'Maintained a 7-day dating streak',
                icon: '🔥',
                category: 'streak',
                rarity: 'rare'
            },
            {
                id: 'explorer',
                name: 'Explorer',
                description: 'Posted dates from 5 different locations',
                icon: '🗺️',
                category: 'exploration',
                rarity: 'uncommon'
            },
            {
                id: 'romantic',
                name: 'Romantic',
                description: 'Posted 20 romantic dinner dates',
                icon: '💕',
                category: 'theme',
                rarity: 'rare'
            },
            {
                id: 'adventurer',
                name: 'Adventurer',
                description: 'Posted 15 adventure/outdoor dates',
                icon: '⛰️',
                category: 'theme',
                rarity: 'rare'
            },
            {
                id: 'high_roller',
                name: 'High Roller',
                description: 'Accumulated 1000 reward points',
                icon: '💎',
                category: 'points',
                rarity: 'epic'
            },
            {
                id: 'influencer',
                name: 'Dating Influencer',
                description: 'Received 500 total likes',
                icon: '⭐',
                category: 'social',
                rarity: 'legendary'
            }
        ];

        res.status(200).json({
            message: "Available badges retrieved successfully",
            badges: badgeDefinitions,
            categories: ['milestone', 'activity', 'social', 'streak', 'exploration', 'theme', 'points'],
            rarities: ['common', 'uncommon', 'rare', 'epic', 'legendary']
        });

    } catch (error: any) {
        console.error('Error getting available badges:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get available badges' 
        });
    }
};

// Get User Points History
export const getUserPointsHistory = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const { 
            page = 1,
            limit = 20,
            action 
        } = req.query;

        const userRewards = await UserRewards.findOne({ userId });
        if (!userRewards) {
            return res.status(404).json({ message: "User rewards not found" });
        }

        let pointsHistory = userRewards.rewardHistory;

        // Filter by action if specified
        if (action) {
            pointsHistory = pointsHistory.filter((entry: any) => entry.type === action);
        }

        // Sort by date (newest first)
        pointsHistory.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        // Pagination
        const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
        const paginatedHistory = pointsHistory.slice(skip, skip + parseInt(limit as string));

        res.status(200).json({
            message: "Points history retrieved successfully",
            history: paginatedHistory,
            pagination: {
                currentPage: parseInt(page as string),
                totalPages: Math.ceil(pointsHistory.length / parseInt(limit as string)),
                totalEntries: pointsHistory.length,
                hasNext: skip + parseInt(limit as string) < pointsHistory.length,
                hasPrev: parseInt(page as string) > 1
            }
        });

    } catch (error: any) {
        console.error('Error getting user points history:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get points history' 
        });
    }
};

// Get Rewards Statistics
export const getRewardsStats = async (req: Request, res: Response) => {
    try {
        const userId = (req as any).user?.id;
        if (!userId) {
            return res.status(401).json({ message: "User not authenticated" });
        }

        const userRewards = await UserRewards.findOne({ userId });
        if (!userRewards) {
            return res.status(404).json({ message: "User rewards not found" });
        }

        // Calculate points earned this week/month
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const weeklyPoints = userRewards.rewardHistory
            .filter((entry: any) => entry.timestamp >= weekAgo)
            .reduce((sum: any, entry: any) => sum + entry.points, 0);

        const monthlyPoints = userRewards.rewardHistory
            .filter((entry: any) => entry.timestamp >= monthAgo)
            .reduce((sum: any, entry: any) => sum + entry.points, 0);

        // Calculate next level requirements
        const nextLevelPoints = userRewards.level * 100; // 100 points per level
        const pointsToNextLevel = nextLevelPoints - userRewards.totalPoints;

        res.status(200).json({
            message: "Rewards statistics retrieved successfully",
            stats: {
                totalPoints: userRewards.totalPoints,
                currentLevel: userRewards.level,
                pointsToNextLevel: Math.max(0, pointsToNextLevel),
                weeklyPoints,
                monthlyPoints,
                totalBadges: userRewards.badges.length,
                currentStreak: userRewards.currentDateStreak,
                longestStreak: userRewards.longestDateStreak,
                totalDatingPosts: userRewards.totalDates || 0,
                recentAchievements: userRewards.badges
                    .sort((a: any, b: any) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
                    .slice(0, 3)
            }
        });

    } catch (error: any) {
        console.error('Error getting rewards statistics:', error);
        res.status(500).json({ 
            message: error.message || 'Failed to get rewards statistics' 
        });
    }
};