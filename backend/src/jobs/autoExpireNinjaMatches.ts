import mongoose from 'mongoose';
import Match from '../models/Match';
import { NinjaChat } from '../models/NinjaChat';
import { NotificationTriggerService } from '../services/notifications/core/notificationTriggerService';

/**
 * Auto-expire Ninja matches whose revealDeadline has passed.
 * Marks match.revealStatus = 'sneaked-away', deletes associated chat, and notifies both users.
 * Intended to be run periodically (e.g., every minute) by a cron/worker.
 */
export default async function autoExpireNinjaMatches() {
  try {
    const now = new Date();

    const expiredMatches = await Match.find({
      mode: 'ninja',
      isMatch: true,
      revealStatus: 'pending',
      revealDeadline: { $lt: now }
    });

    if (!expiredMatches || expiredMatches.length === 0) {
      return { expired: 0 };
    }

    for (const match of expiredMatches) {
      try {
        match.revealStatus = 'sneaked-away';
        await match.save();

        // Delete NinjaChat
        await NinjaChat.deleteOne({ matchId: match._id });

        // Notify both users
        const userAId = match.userId.toString();
        const userBId = match.targetUserId.toString();

        // Try to resolve display names (best effort)
        let otherNameA = 'your match';
        let otherNameB = 'your match';
        try {
          const User = mongoose.model('User');
          const [a, b] = await Promise.all([
            User.findById(match.userId).select('name'),
            User.findById(match.targetUserId).select('name')
          ]);
          otherNameA = b?.name || otherNameA;
          otherNameB = a?.name || otherNameB;
        } catch (e) {
          // ignore
        }

        await NotificationTriggerService.onNinjaExpired(userAId, userBId, otherNameA);
        await NotificationTriggerService.onNinjaExpired(userBId, userAId, otherNameB);

      } catch (e) {
        console.error('Error expiring ninja match', match._id, e);
      }
    }

    return { expired: expiredMatches.length };
  } catch (error) {
    console.error('Error running autoExpireNinjaMatches job:', error);
    throw error;
  }
}
