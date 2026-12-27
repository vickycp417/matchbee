import { NinjaProfile } from '../../../models/NinjaProfile';
import Match from '../../../models/Match';
import Chat from '../../../models/Chat';
import UserProfileReveal from '../../../models/UserProfileReveal';
import { ModeService } from '../modeService';
import { NotificationTriggerService } from '../../notifications/core/notificationTriggerService';
import mongoose from 'mongoose';

// Ninja Mode Service - Anonymous Dating
export class NinjaService {

  // Create ninja profile
  static async createNinjaProfile(userId: string, profileData: {
    anonymousName: string;
    ageRange: string;
    cityOnly: string;
    shortIntro: string;
    voiceMessage?: string | null;
    allowSecretMessage: boolean;
    revealAfterMatch: boolean;
  }) {
    try {
      // Check if user already has a ninja profile
      const existingProfile = await NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (existingProfile) {
        throw new Error('User already has a ninja profile');
      }

      // Create new ninja profile
      const ninjaProfile = new NinjaProfile({
        userId: new mongoose.Types.ObjectId(userId),
        isActive: true,
        ...profileData
      });

      await ninjaProfile.save();

      // Mark ninja setup as completed in UserModes
      await this.markNinjaSetupCompleted(userId, ninjaProfile._id);

      return {
        profileId: ninjaProfile._id,
        anonymousName: ninjaProfile.anonymousName,
        ageRange: ninjaProfile.ageRange,
        cityOnly: ninjaProfile.cityOnly,
        shortIntro: ninjaProfile.shortIntro,
        voiceMessage: ninjaProfile.voiceMessage,
        allowSecretMessage: ninjaProfile.allowSecretMessage,
        revealAfterMatch: ninjaProfile.revealAfterMatch,
        createdAt: ninjaProfile.createdAt
      };
    } catch (error) {
      console.error('Error creating ninja profile:', error);
      throw error;
    }
  }

  // Get ninja profile
  static async getNinjaProfile(userId: string) {
    try {
      const profile = await NinjaProfile.findOne({ 
        userId: new mongoose.Types.ObjectId(userId) 
      });

      if (!profile) {
        throw new Error('Ninja profile not found');
      }

      return {
        profileId: profile._id,
        anonymousName: profile.anonymousName,
        ageRange: profile.ageRange,
        cityOnly: profile.cityOnly,
        shortIntro: profile.shortIntro,
        voiceMessage: profile.voiceMessage,
        allowSecretMessage: profile.allowSecretMessage,
        revealAfterMatch: profile.revealAfterMatch,
        isActive: profile.isActive,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt
      };
    } catch (error) {
      console.error('Error getting ninja profile:', error);
      throw error;
    }
  }

  // Update ninja profile
  static async updateNinjaProfile(userId: string, updateData: any) {
    try {
      const profile = await NinjaProfile.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(userId) },
        { $set: updateData },
        { new: true, runValidators: true }
      );

      if (!profile) {
        throw new Error('Ninja profile not found');
      }

      return {
        profileId: profile._id,
        anonymousName: profile.anonymousName,
        ageRange: profile.ageRange,
        cityOnly: profile.cityOnly,
        shortIntro: profile.shortIntro,
        voiceMessage: profile.voiceMessage,
        allowSecretMessage: profile.allowSecretMessage,
        revealAfterMatch: profile.revealAfterMatch,
        isActive: profile.isActive,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt
      };
    } catch (error) {
      console.error('Error updating ninja profile:', error);
      throw error;
    }
  }

  // Get anonymous profiles for swiping
  static async getAnonymousProfiles(userId: string, page = 1, limit = 10) {
    try {
      // Check if user has ninja mode enabled and setup completed
      const userModes = await ModeService.getUserModes(userId);
      if (!userModes.modes.ninja || !userModes.setupCompleted.ninja) {
        throw new Error('Ninja mode not enabled or setup not completed');
      }

      // Get users already swiped on
      const swipedUserIds = await Match.find({
        userId: new mongoose.Types.ObjectId(userId),
        mode: 'ninja'
      }).distinct('targetUserId');

      // Add current user to exclusion list
      swipedUserIds.push(new mongoose.Types.ObjectId(userId));

      // Get anonymous profiles (excluding already swiped)
      const profiles = await NinjaProfile.aggregate([
        {
          $match: {
            isActive: true,
            userId: { $nin: swipedUserIds }
          }
        },
        {
          $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'user'
          }
        },
        {
          $unwind: '$user'
        },
        {
          $match: {
            'user.isActive': true
          }
        },
        {
          $project: {
            // Anonymous data only
            anonymousName: 1,
            ageRange: 1,
            cityOnly: 1,
            shortIntro: 1,
            voiceMessage: 1,
            allowSecretMessage: 1,
            createdAt: 1,
            // Hide real identity
            userId: 1
          }
        },
        { $skip: (page - 1) * limit },
        { $limit: limit }
      ]);

      return {
        profiles,
        pagination: {
          page,
          limit,
          hasMore: profiles.length === limit
        }
      };
    } catch (error) {
      console.error('Error getting anonymous profiles:', error);
      throw error;
    }
  }

  // Anonymous swipe (like/pass)
  static async anonymousSwipe(userId: string, targetProfileId: string, swipeType: 'like' | 'pass') {
    try {
      // Get target profile and user ID
      const targetProfile = await NinjaProfile.findById(targetProfileId);
      if (!targetProfile) {
        throw new Error('Target profile not found');
      }

      const targetUserId = targetProfile.userId;

      // Check if already swiped
      const existingMatch = await Match.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: targetUserId,
        mode: 'ninja'
      });

      if (existingMatch) {
        throw new Error('Already swiped on this user');
      }

      // Create ninja match record
      const ninjaMatch = new Match({
        userId: new mongoose.Types.ObjectId(userId),
        targetUserId: targetUserId,
        swipeType: swipeType,
        mode: 'ninja',
        anonymousMatch: true,
        revealStatus: 'pending',
        isMatch: false
      });

      // Check if target user already swiped on current user
      const reverseMatch = await Match.findOne({
        userId: targetUserId,
        targetUserId: new mongoose.Types.ObjectId(userId),
        mode: 'ninja'
      });

      let isMatch = false;
      if (reverseMatch && reverseMatch.swipeType === 'like' && swipeType === 'like') {
        // It's a mutual match!
        isMatch = true;
        ninjaMatch.isMatch = true;
        ninjaMatch.matchedAt = new Date();
        ninjaMatch.revealDeadline = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

        // Update reverse match
        reverseMatch.isMatch = true;
        reverseMatch.matchedAt = new Date();
        reverseMatch.revealDeadline = new Date(Date.now() + 30 * 60 * 1000);
        await reverseMatch.save();

        // Create ninja chat room using unified Chat model
        await this.createNinjaChat(ninjaMatch._id.toString());
        
        // Trigger match notification via NotificationTriggerService
        try {
          const User = mongoose.model('User');
          const [user1, user2] = await Promise.all([
            User.findById(ninjaMatch.userId).select('name profilePictures'),
            User.findById(ninjaMatch.targetUserId).select('name profilePictures')
          ]);

          // Use the existing onNewMatch trigger for match notifications
          await NotificationTriggerService.onNewMatch(ninjaMatch, user1, user2);
        } catch (notifyErr) {
          console.error('Error triggering ninja match notification:', notifyErr);
        }
      }

      await ninjaMatch.save();

      return {
        success: true,
        isMatch,
        matchId: isMatch ? ninjaMatch._id : null,
        revealDeadline: isMatch ? ninjaMatch.revealDeadline : null,
        message: isMatch ? 'Anonymous match found! You have 30 minutes to chat and decide whether to reveal.' : 'Swipe recorded'
      };
    } catch (error) {
      console.error('Error processing anonymous swipe:', error);
      throw error;
    }
  }

  // Request profile reveal
  static async requestProfileReveal(userId: string, targetUserId: string) {
    try {
      console.log(`[NinjaService.requestProfileReveal] START userId=${userId} targetUserId=${targetUserId}`);

      // Check if users are the same
      if (userId === targetUserId) {
        throw new Error('Cannot request reveal from yourself');
      }

      // Check if both users have ninja profiles
      const [senderProfile, targetProfile] = await Promise.all([
        NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(userId), isActive: true }),
        NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(targetUserId), isActive: true })
      ]);

      if (!senderProfile) {
        throw new Error('You must have a ninja profile to request reveals');
      }

      if (!targetProfile) {
        throw new Error('Target user does not have ninja mode enabled');
      }

      // Check if reveal already exists
      const existingReveal = await UserProfileReveal.findBetweenUsers(userId, targetUserId, 'ninja');
      if (existingReveal) {
        if (existingReveal.revealStatus === 'pending') {
          throw new Error('Reveal request already pending');
        } else if (existingReveal.revealStatus === 'revealed') {
          throw new Error('Profiles already revealed');
        } else if (existingReveal.revealStatus === 'rejected') {
          throw new Error('Reveal request was previously rejected');
        }
      }

      // Create new reveal request
      const revealRequest = new UserProfileReveal({
        userA: new mongoose.Types.ObjectId(userId),
        userB: new mongoose.Types.ObjectId(targetUserId),
        revealStatus: 'pending',
        requestedBy: new mongoose.Types.ObjectId(userId),
        requestedAt: new Date(),
        mode: 'ninja'
      });

      await revealRequest.save();

      // Send notification to target user
      try {
        const User = mongoose.model('User');
        const requester = await User.findById(userId).select('name');
        // TODO: Add notification method for reveal requests
        // await NotificationTriggerService.onNinjaRevealRequest(
        //   userId,
        //   targetUserId,
        //   requester?.name || 'Someone'
        // );
      } catch (notifyErr) {
        console.error('[NinjaService.requestProfileReveal] Error sending notification:', notifyErr);
      }

      console.log(`[NinjaService.requestProfileReveal] SUCCESS - Reveal requested`);
      return {
        success: true,
        message: 'Profile reveal requested',
        revealId: revealRequest._id
      };

    } catch (error) {
      console.error('[NinjaService.requestProfileReveal] Error:', error);
      throw error;
    }
  }

  // Respond to profile reveal request
  static async respondToProfileReveal(userId: string, revealId: string, decision: 'accept' | 'reject') {
    try {
      console.log(`[NinjaService.respondToProfileReveal] START userId=${userId} revealId=${revealId} decision=${decision}`);

      // Find the reveal request
      const revealRequest = await UserProfileReveal.findById(revealId);
      if (!revealRequest) {
        throw new Error('Reveal request not found');
      }

      // Verify user is the target of this reveal request
      const isTargetUser = revealRequest.userB.toString() === userId || 
                          (revealRequest.userA.toString() === userId && revealRequest.requestedBy.toString() !== userId);
      
      if (!isTargetUser) {
        throw new Error('Not authorized to respond to this reveal request');
      }

      if (revealRequest.revealStatus !== 'pending') {
        throw new Error('Reveal request is no longer pending');
      }

      // Update reveal status
      revealRequest.revealStatus = decision === 'accept' ? 'revealed' : 'rejected';
      revealRequest.respondedBy = new mongoose.Types.ObjectId(userId);
      revealRequest.respondedAt = new Date();
      await revealRequest.save();

      if (decision === 'accept') {
        // Update all ninja chats between these users to revealed status
        await Chat.updateMany(
          {
            participants: { $all: [revealRequest.userA, revealRequest.userB] },
            mode: 'ninja',
            isActive: true
          },
          {
            $set: {
              revealedChat: true,
              revealedAt: new Date()
            }
          }
        );

        console.log(`[NinjaService.respondToProfileReveal] Updated ninja chats to revealed status`);
      }

      // Send notification to requester
      try {
        const User = mongoose.model('User');
        const responder = await User.findById(userId).select('name');
        const requesterId = revealRequest.requestedBy.toString();
        
        // TODO: Add notification methods for reveal responses
        // if (decision === 'accept') {
        //   await NotificationTriggerService.onNinjaRevealAccepted(
        //     userId,
        //     requesterId,
        //     responder?.name || 'Someone'
        //   );
        // } else {
        //   await NotificationTriggerService.onNinjaRevealRejected(
        //     userId,
        //     requesterId,
        //     responder?.name || 'Someone'
        //   );
        // }
      } catch (notifyErr) {
        console.error('[NinjaService.respondToProfileReveal] Error sending notification:', notifyErr);
      }

      console.log(`[NinjaService.respondToProfileReveal] SUCCESS - Reveal ${decision}ed`);
      return {
        success: true,
        message: `Profile reveal ${decision}ed`,
        revealStatus: revealRequest.revealStatus
      };

    } catch (error) {
      console.error('[NinjaService.respondToProfileReveal] Error:', error);
      throw error;
    }
  }

  // Get profile reveal requests for a user
  static async getProfileRevealRequests(userId: string, type: 'sent' | 'received' = 'received') {
    try {
      console.log(`[NinjaService.getProfileRevealRequests] Getting ${type} reveal requests for user ${userId}`);

      const query = type === 'sent' 
        ? { requestedBy: new mongoose.Types.ObjectId(userId) }
        : { 
            $or: [
              { userA: new mongoose.Types.ObjectId(userId) },
              { userB: new mongoose.Types.ObjectId(userId) }
            ],
            requestedBy: { $ne: new mongoose.Types.ObjectId(userId) }
          };

      const revealRequests = await UserProfileReveal.find({
        ...query,
        mode: 'ninja',
        isActive: true
      })
      .populate('userA', 'name')
      .populate('userB', 'name')
      .populate('requestedBy', 'name')
      .sort({ createdAt: -1 });

      // Transform to show anonymous data for unrevealed profiles
      const transformedRequests = await Promise.all(revealRequests.map(async (request) => {
        const otherUserId = request.userA._id.toString() === userId ? request.userB._id : request.userA._id;
        
        // Get anonymous name from ninja profile
        const otherNinjaProfile = await NinjaProfile.findOne({
          userId: otherUserId,
          isActive: true
        });

        return {
          _id: request._id,
          revealStatus: request.revealStatus,
          requestedAt: request.requestedAt,
          respondedAt: request.respondedAt,
          otherUser: request.revealStatus === 'revealed' ? {
            _id: otherUserId,
            name: request.userA._id.toString() === userId ? (request.userB as any).name : (request.userA as any).name
          } : {
            _id: otherUserId,
            anonymousName: otherNinjaProfile?.anonymousName || 'Anonymous'
          },
          isRevealed: request.revealStatus === 'revealed'
        };
      }));

      return {
        requests: transformedRequests,
        total: transformedRequests.length
      };

    } catch (error) {
      console.error('[NinjaService.getProfileRevealRequests] Error:', error);
      throw error;
    }
  }

  // Check if user can see another user's full profile
  static async canSeeFullProfile(userId: string, targetUserId: string) {
    try {
      const reveal = await UserProfileReveal.findBetweenUsers(userId, targetUserId, 'ninja');
      const canSee = reveal && reveal.revealStatus === 'revealed';
      return {
        canSeeFullProfile: canSee,
        userId: targetUserId
      };
    } catch (error) {
      console.error('[NinjaService.canSeeFullProfile] Error:', error);
      throw error;
    }
  }

  // Send first message (creates chat request)
  static async sendFirstMessage(
    fromUserId: string, 
    toUserId: string, 
    message: string, 
    messageType: 'text' | 'emoji' | 'image' | 'gif' | 'voice' = 'text',
    mediaInfo?: {
      mediaUrl?: string;
      mediaPublicId?: string;
      imageWidth?: number;
      imageHeight?: number;
      voiceDuration?: number;
      voiceFormat?: string;
    }
  ) {
    try {
      console.log(`[NinjaService.sendFirstMessage] START fromUserId=${fromUserId} toUserId=${toUserId} messageType=${messageType} message="${message?.substring(0, 50)}"`);

      // Validate input parameters
      if (!fromUserId || !toUserId || !message) {
        throw new Error('Missing required parameters: fromUserId, toUserId, and message are required');
      }

      if (message.trim().length === 0) {
        throw new Error('Message cannot be empty');
      }

      if (message.length > 1000) {
        throw new Error('Message is too long (max 1000 characters)');
      }

      // Check if users are the same
      if (fromUserId === toUserId) {
        throw new Error('Cannot send message to yourself');
      }

      // Check if both users have ninja profiles
      const [senderProfile, targetProfile] = await Promise.all([
        NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(fromUserId), isActive: true }),
        NinjaProfile.findOne({ userId: new mongoose.Types.ObjectId(toUserId), isActive: true })
      ]);

      if (!senderProfile) {
        throw new Error('You must have a ninja profile to send messages');
      }

      if (!targetProfile) {
        throw new Error('Target user does not have ninja mode enabled');
      }

      // Check if there's already a pending request
      const NinjaChatRequest = (await import('../../../models/NinjaChatRequest')).default;
      const existingRequest = await NinjaChatRequest.findPendingRequest(fromUserId, toUserId);
      if (existingRequest) {
        throw new Error('You already have a pending chat request with this user');
      }

      // Check if chat has already been accepted (either direction)
      const hasAcceptedChat = await NinjaChatRequest.hasAcceptedChat(fromUserId, toUserId);
      if (hasAcceptedChat) {
        throw new Error('Chat already exists between these users');
      }

      // Find or create a match between these users (for ninja mode)
      let match = await Match.findOne({
        $or: [
          { userId: new mongoose.Types.ObjectId(fromUserId), targetUserId: new mongoose.Types.ObjectId(toUserId) },
          { userId: new mongoose.Types.ObjectId(toUserId), targetUserId: new mongoose.Types.ObjectId(fromUserId) }
        ],
        mode: 'ninja'
      });

      if (!match) {
        // Create a match for ninja messaging (doesn't require mutual swipe)
        match = new Match({
          userId: new mongoose.Types.ObjectId(fromUserId),
          targetUserId: new mongoose.Types.ObjectId(toUserId),
          swipeType: 'like',
          mode: 'ninja',
          isMatch: true, // Auto-match for messaging
          matchedAt: new Date()
        });
        await match.save();
      }

      // Create or find the chat
      let chat = await Chat.findOne({
        matchId: match._id,
        mode: 'ninja'
      });

      if (!chat) {
        chat = new Chat({
          matchId: match._id,
          participants: [new mongoose.Types.ObjectId(fromUserId), new mongoose.Types.ObjectId(toUserId)],
          messages: [],
          isActive: true,
          mode: 'ninja',
          anonymousChat: true,
          revealedChat: false,
          chatAccepted: false // Not accepted yet
        });
        await chat.save();
      }

      // Create the chat request
      const chatRequest = new NinjaChatRequest({
        fromUserId: new mongoose.Types.ObjectId(fromUserId),
        toUserId: new mongoose.Types.ObjectId(toUserId),
        chatId: chat._id,
        firstMessage: message,
        messageType: messageType,
        requestStatus: 'pending',
        requestedAt: new Date(),
        ...mediaInfo
      });

      await chatRequest.save();

      // Send notification to target user
      try {
        const User = mongoose.model('User');
        const sender = await User.findById(fromUserId).select('name');
        // TODO: Add notification method for chat requests
        // await NotificationTriggerService.onNinjaChatRequest(
        //   fromUserId,
        //   toUserId,
        //   senderProfile.anonymousName,
        //   message.substring(0, 100)
        // );
      } catch (notifyErr) {
        console.error('[NinjaService.sendFirstMessage] Error sending notification:', notifyErr);
      }

      console.log(`[NinjaService.sendFirstMessage] SUCCESS - Chat request created`);
      return {
        success: true,
        message: 'Chat request sent',
        requestId: chatRequest._id,
        chatId: chat._id
      };

    } catch (error) {
      console.error('[NinjaService.sendFirstMessage] Error:', error);
      throw error;
    }
  }

  // Respond to chat request
  static async respondToChatRequest(userId: string, requestId: string, decision: 'accept' | 'reject') {
    try {
      console.log(`[NinjaService.respondToChatRequest] START userId=${userId} requestId=${requestId} decision=${decision}`);

      const NinjaChatRequest = (await import('../../../models/NinjaChatRequest')).default;
      const chatRequest = await NinjaChatRequest.findById(requestId);
      
      if (!chatRequest) {
        throw new Error('Chat request not found');
      }

      // Verify user is the target of this request
      if (chatRequest.toUserId.toString() !== userId) {
        throw new Error('Not authorized to respond to this request');
      }

      if (chatRequest.requestStatus !== 'pending') {
        throw new Error('Chat request is no longer pending');
      }

      // Check if request has expired
      if (new Date() > chatRequest.expiresAt) {
        throw new Error('Chat request has expired');
      }

      // Update request status
      chatRequest.requestStatus = decision === 'accept' ? 'accepted' : 'rejected';
      chatRequest.respondedAt = new Date();
      await chatRequest.save();

      if (decision === 'accept') {
        // Update chat to accepted status and add the first message
        const chat = await Chat.findById(chatRequest.chatId);
        if (chat) {
          chat.chatAccepted = true;
          chat.chatAcceptedAt = new Date();
          
          // Add the first message to the chat
          const firstMessage = {
            senderId: chatRequest.fromUserId,
            content: chatRequest.firstMessage,
            messageType: chatRequest.messageType,
            timestamp: chatRequest.requestedAt,
            status: 'sent' as const,
            ...(chatRequest.mediaUrl && { mediaUrl: chatRequest.mediaUrl }),
            ...(chatRequest.mediaPublicId && { mediaPublicId: chatRequest.mediaPublicId }),
            ...(chatRequest.imageWidth && { imageWidth: chatRequest.imageWidth }),
            ...(chatRequest.imageHeight && { imageHeight: chatRequest.imageHeight }),
            ...(chatRequest.voiceDuration && { voiceDuration: chatRequest.voiceDuration }),
            ...(chatRequest.voiceFormat && { voiceFormat: chatRequest.voiceFormat })
          };

          chat.messages.push(firstMessage);
          chat.lastMessage = {
            content: chatRequest.firstMessage,
            senderId: chatRequest.fromUserId,
            timestamp: chatRequest.requestedAt
          };

          await chat.save();
        }

        // Send notification to requester
        try {
          const User = mongoose.model('User');
          const responder = await User.findById(userId).select('name');
          // TODO: Add notification method for accepted chat requests
          // await NotificationTriggerService.onNinjaChatAccepted(
          //   chatRequest.fromUserId.toString(),
          //   userId,
          //   responder?.name || 'Someone'
          // );
        } catch (notifyErr) {
          console.error('[NinjaService.respondToChatRequest] Error sending notification:', notifyErr);
        }

        console.log(`[NinjaService.respondToChatRequest] SUCCESS - Chat request accepted`);
        return {
          success: true,
          message: 'Chat request accepted',
          chatId: chatRequest.chatId
        };
      } else {
        // Delete the chat since it was rejected
        await Chat.findByIdAndDelete(chatRequest.chatId);

        console.log(`[NinjaService.respondToChatRequest] SUCCESS - Chat request rejected`);
        return {
          success: true,
          message: 'Chat request rejected'
        };
      }

    } catch (error) {
      console.error('[NinjaService.respondToChatRequest] Error:', error);
      throw error;
    }
  }

  // Get pending chat requests for a user
  static async getChatRequests(userId: string, type: 'sent' | 'received' = 'received') {
    try {
      console.log(`[NinjaService.getChatRequests] Getting ${type} chat requests for user ${userId}`);

      const NinjaChatRequest = (await import('../../../models/NinjaChatRequest')).default;
      
      const query = type === 'sent' 
        ? { fromUserId: new mongoose.Types.ObjectId(userId) }
        : { toUserId: new mongoose.Types.ObjectId(userId) };

      const requests = await NinjaChatRequest.find({
        ...query,
        requestStatus: 'pending',
        isActive: true,
        expiresAt: { $gt: new Date() } // Not expired
      })
      .populate('fromUserId', 'name')
      .populate('toUserId', 'name')
      .sort({ createdAt: -1 });

      // Transform to show anonymous data
      const transformedRequests = await Promise.all(requests.map(async (request) => {
        const otherUserId = type === 'sent' ? request.toUserId._id : request.fromUserId._id;
        
        // Get anonymous name from ninja profile
        const otherNinjaProfile = await NinjaProfile.findOne({
          userId: otherUserId,
          isActive: true
        });

        return {
          _id: request._id,
          chatId: request.chatId,
          firstMessage: request.firstMessage,
          messageType: request.messageType,
          requestStatus: request.requestStatus,
          requestedAt: request.requestedAt,
          expiresAt: request.expiresAt,
          otherUser: {
            _id: otherUserId,
            anonymousName: otherNinjaProfile?.anonymousName || 'Anonymous'
          },
          // Include media info if present
          ...(request.mediaUrl && { mediaUrl: request.mediaUrl }),
          ...(request.imageWidth && { imageWidth: request.imageWidth }),
          ...(request.imageHeight && { imageHeight: request.imageHeight }),
          ...(request.voiceDuration && { voiceDuration: request.voiceDuration })
        };
      }));

      return {
        requests: transformedRequests,
        total: transformedRequests.length
      };

    } catch (error) {
      console.error('[NinjaService.getChatRequests] Error:', error);
      throw error;
    }
  }

  // Reveal identity or sneak away
  static async revealDecision(userId: string, matchId: string, decision: 'reveal' | 'sneak-away') {
    try {
      const ninjaMatch = await Match.findById(matchId);
      if (!ninjaMatch || ninjaMatch.mode !== 'ninja') {
        throw new Error('Ninja match not found');
      }

      // Verify user is part of this match
      if (ninjaMatch.userId.toString() !== userId && ninjaMatch.targetUserId.toString() !== userId) {
        throw new Error('Not authorized for this match');
      }

      // Check if timer expired
      if (ninjaMatch.revealDeadline && new Date() > ninjaMatch.revealDeadline) {
        throw new Error('Reveal timer expired');
      }

      if (decision === 'reveal') {
        // Reveal identities
        ninjaMatch.revealStatus = 'revealed';
        ninjaMatch.revealDeadline = undefined; // Clear deadline

        // Update ninja chat
        await Chat.updateOne(
          { matchId: ninjaMatch._id, mode: 'ninja' },
          { 
            $set: { 
              revealedChat: true, 
              revealedAt: new Date() 
            } 
          }
        );

        // Get both users' real profiles - need to use the model directly
        const User = mongoose.model('User'); // Get the User model
        const [user1, user2] = await Promise.all([
          User.findById(ninjaMatch.userId).select('name profilePictures age bio'),
          User.findById(ninjaMatch.targetUserId).select('name profilePictures age bio')
        ]);

        await ninjaMatch.save();

        // Send notifications to both parties about reveal
        try {
          const revealerId = userId;
          const otherId = ninjaMatch.userId.toString() === userId ? ninjaMatch.targetUserId.toString() : ninjaMatch.userId.toString();
          const User = mongoose.model('User');
          const otherUser = await User.findById(otherId).select('name');
          await NotificationTriggerService.onNinjaReveal(revealerId, otherId, otherUser?.name);
        } catch (notifyErr) {
          console.error('Error triggering ninja reveal notification:', notifyErr);
        }

        return {
          success: true,
          decision: 'reveal',
          message: 'Identities revealed!',
          revealedProfiles: {
            user: user1,
            match: user2
          },
          chatId: (await Chat.findOne({ matchId: ninjaMatch._id, mode: 'ninja' }))?._id
        };
      } else {
        // Sneak away - delete match and chat
        ninjaMatch.revealStatus = 'sneaked-away';
        await ninjaMatch.save();

        // Delete ninja chat
        await Chat.deleteOne({ matchId: ninjaMatch._id, mode: 'ninja' });

        // Notify both users that the match was sneaked-away (expired by user)
        try {
          const User = mongoose.model('User');
          const userA = await User.findById(ninjaMatch.userId).select('name');
          const userB = await User.findById(ninjaMatch.targetUserId).select('name');
          await NotificationTriggerService.onNinjaExpired(ninjaMatch.userId.toString(), ninjaMatch.targetUserId.toString(), userB?.name);
          await NotificationTriggerService.onNinjaExpired(ninjaMatch.targetUserId.toString(), ninjaMatch.userId.toString(), userA?.name);
        } catch (notifyErr) {
          console.error('Error triggering ninja sneak-away notifications:', notifyErr);
        }

        return {
          success: true,
          decision: 'sneak-away',
          message: 'Sneaked away successfully'
        };
      }
    } catch (error) {
      console.error('Error processing reveal decision:', error);
      throw error;
    }
  }

  // Get ninja matches
  static async getNinjaMatches(userId: string) {
    try {
      const matches = await Match.find({
        $and: [
          {
            $or: [
              { userId: new mongoose.Types.ObjectId(userId) },
              { targetUserId: new mongoose.Types.ObjectId(userId) }
            ]
          },
          { mode: 'ninja' },
          { isMatch: true },
          { revealStatus: { $ne: 'sneaked-away' } }
        ]
      })
      .populate('userId', 'name profilePictures')
      .populate('targetUserId', 'name profilePictures')
      .sort({ createdAt: -1 });

      const processedMatches = matches.map((match: any) => {
        const isCurrentUser = match.userId._id.toString() === userId;
        const otherUser = isCurrentUser ? match.targetUserId : match.userId;
        const isRevealed = match.revealStatus === 'revealed';

        return {
          _id: match._id,
          isRevealed,
          revealDeadline: match.revealDeadline,
          revealStatus: match.revealStatus,
          createdAt: match.createdAt,
          // Show real profile only if revealed
          otherUser: isRevealed ? otherUser : null,
          // Show anonymous data if not revealed
          anonymousData: !isRevealed ? {
            anonymousName: 'Mystery Match',
            message: 'Waiting for reveal decision...'
          } : null
        };
      });

      return processedMatches;
    } catch (error) {
      console.error('Error getting ninja matches:', error);
      throw error;
    }
  }

  // Create ninja chat room using unified Chat model
  private static async createNinjaChat(matchId: string) {
    try {
      const ninjaMatch = await Match.findById(matchId);
      if (!ninjaMatch || ninjaMatch.mode !== 'ninja') {
        throw new Error('Ninja match not found');
      }

      const ninjaChat = new Chat({
        matchId: new mongoose.Types.ObjectId(matchId),
        participants: [ninjaMatch.userId, ninjaMatch.targetUserId],
        messages: [],
        isActive: true,
        mode: 'ninja',
        anonymousChat: true,
        revealedChat: false
      });

      await ninjaChat.save();
      return ninjaChat;
    } catch (error) {
      console.error('Error creating ninja chat:', error);
      throw error;
    }
  }

  // ============================================================================
  // MIGRATION NOTICE: Chat methods moved to unified chat system
  // ============================================================================
  // 
  // getNinjaChats -> Moved to chatService.getNinjaChatsService()
  // getNinjaChatHistory -> Moved to chatService.getNinjaChatHistoryService()
  //
  // All ninja chat functionality is now handled by the unified chat service
  // with ninja-specific anonymity and reveal logic built-in. This provides:
  // - Consistent API across all dating modes
  // - Shared caching and optimization
  // - Unified error handling and logging
  // - Better maintainability
  //
  // The ninja anonymity logic has been preserved and enhanced in the unified system
  // ============================================================================

  // Helper method to mark ninja setup as completed
  private static async markNinjaSetupCompleted(userId: string, profileId: mongoose.Types.ObjectId) {
    try {
      const { UserModes } = await import('../../../models/UserModes');
      
      await UserModes.findOneAndUpdate(
        { userId: new mongoose.Types.ObjectId(userId) },
        { 
          'setupCompleted.ninja': true,
          'profileReferences.ninjaProfileId': profileId,
          lastModeSwitch: new Date()
        },
        { upsert: true }
      );
      
      console.log(`[NinjaService] Marked ninja setup as completed for user ${userId}`);
    } catch (error) {
      console.error('Error marking ninja setup as completed:', error);
      // Don't throw here to avoid breaking profile creation
    }
  }
}