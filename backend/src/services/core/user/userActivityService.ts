import User from '../../../models/User';
import mongoose from 'mongoose';

// Update user's last active timestamp
export async function updateUserActivity(userId: string) {
  try {
    await User.findByIdAndUpdate(
      userId,
      { 
        lastActive: new Date(),
        isOnline: true
      }
    );
  } catch (error) {
    console.error('Error updating user activity:', error);
  }
}

// Set user offline
export async function setUserOffline(userId: string) {
  try {
    await User.findByIdAndUpdate(
      userId,
      { isOnline: false }
    );
  } catch (error) {
    console.error('Error setting user offline:', error);
  }
}

// Calculate and update user's profile score
export async function calculateProfileScore(userId: string) {
  try {
    const user = await User.findById(userId);
    if (!user) return;

    let score = 0;

    // Basic info completion (40 points)
    if (user.name?.trim()) score += 5;
    if (user.bio?.trim()) score += 10;
    if (user.profilePictures?.length > 0) score += 15;
    if (user.selfie) score += 10;

    // Personal details (30 points)
    if (user.hometown?.trim()) score += 5;
    if (user.job?.trim()) score += 5;
    if (user.education?.trim()) score += 5;
    if (user.interests?.length > 0) score += 10;
    if (user.height) score += 2.5;
    if (user.weight) score += 2.5;

    // Lifestyle preferences (20 points)
    if (user.exercise) score += 4;
    if (user.drinking) score += 4;
    if (user.smoking) score += 4;
    if (user.lookingFor) score += 4;
    if (user.kids) score += 2;
    if (user.zodiac) score += 1;
    if (user.religion) score += 1;

    // Verification bonus (10 points)
    if (user.faceMatching) score += 10;

    // Cap at 100
    score = Math.min(100, Math.round(score));

    await User.findByIdAndUpdate(userId, { profileScore: score });
    return score;
  } catch (error) {
    console.error('Error calculating profile score:', error);
    return 0;
  }
}

// Bulk update profile scores (for admin/maintenance)
export async function updateAllProfileScores() {
  try {
    const users = await User.find({}).select('_id');
    
    for (const user of users) {
      await calculateProfileScore(user._id.toString());
    }
    
    console.log(`Updated profile scores for ${users.length} users`);
  } catch (error) {
    console.error('Error updating all profile scores:', error);
  }
}

// Get user activity statistics
export async function getUserActivityStats(userId: string) {
  try {
    const user = await User.findById(userId).select('lastActive isOnline profileScore createdAt');
    if (!user) throw new Error('User not found');

    const now = new Date();
    const lastActive = user.lastActive || (user as any).createdAt;
    const daysSinceJoined = Math.floor((now.getTime() - ((user as any).createdAt?.getTime() || now.getTime())) / (1000 * 60 * 60 * 24));
    const hoursSinceActive = Math.floor((now.getTime() - lastActive.getTime()) / (1000 * 60 * 60));

    return {
      isOnline: user.isOnline,
      profileScore: user.profileScore || 0,
      lastActive: lastActive,
      daysSinceJoined,
      hoursSinceActive,
      activityLevel: hoursSinceActive < 24 ? 'Very Active' : 
                    hoursSinceActive < 72 ? 'Active' : 
                    hoursSinceActive < 168 ? 'Somewhat Active' : 'Inactive'
    };
  } catch (error) {
    console.error('Error getting user activity stats:', error);
    throw error;
  }
}