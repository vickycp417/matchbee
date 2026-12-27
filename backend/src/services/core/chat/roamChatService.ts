import mongoose from 'mongoose';
import { RoamChat, IRoamChat } from '../../../models/RoamChat';
import ActivityPlan, { IActivityPlan } from '../../../models/ActivityPlan';
import { ActivityPlanningService } from '../activity/activityPlanningService';
import { socketService } from '../../infrastructure/communication/socketService';

// Enhanced Roam Chat Service for activity planning features
export class RoamChatService {

  // Send activity suggestion message with interactive buttons
  static async sendActivitySuggestionMessage(
    chatId: string,
    senderId: string,
    activityPlan: IActivityPlan
  ): Promise<void> {
    try {
      const roamChat = await RoamChat.findById(chatId);
      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      // Create interactive buttons for activity response
      const interactiveButtons = {
        type: 'activity-response' as const,
        buttons: [
          {
            id: `accept_${activityPlan._id}`,
            text: '✅ Accept',
            action: 'accept' as const,
            style: 'primary' as const
          },
          {
            id: `decline_${activityPlan._id}`,
            text: '❌ Decline',
            action: 'decline' as const,
            style: 'danger' as const
          },
          {
            id: `counter_${activityPlan._id}`,
            text: '🔄 Counter-propose',
            action: 'counter-propose' as const,
            style: 'secondary' as const
          }
        ]
      };

      // Create activity suggestion message
      const activityMessage = {
        senderId: new mongoose.Types.ObjectId(senderId),
        content: `🎯 Activity Suggestion: ${activityPlan.title}\n📅 ${activityPlan.suggestedDate.toDateString()}\n📍 ${activityPlan.location.name}${activityPlan.description ? `\n📝 ${activityPlan.description}` : ''}`,
        messageType: 'activity-suggestion' as const,
        timestamp: new Date(),
        status: 'sent' as const,
        activityData: {
          activityType: activityPlan.activityType,
          suggestedDate: activityPlan.suggestedDate,
          location: activityPlan.location.name,
          details: activityPlan.description || '',
          activityPlanId: activityPlan._id
        },
        interactiveButtons
      };

      roamChat.messages.push(activityMessage);

      // Update last message
      roamChat.lastMessage = {
        content: `Activity suggested: ${activityPlan.title}`,
        senderId: new mongoose.Types.ObjectId(senderId),
        timestamp: new Date(),
        messageType: 'activity-suggestion'
      };

      // Add to active activity plans
      if (!roamChat.activeActivityPlans.includes(activityPlan._id)) {
        roamChat.activeActivityPlans.push(activityPlan._id);
      }

      await roamChat.save();

      // Send real-time message to all participants
      roamChat.participants.forEach(participantId => {
        socketService.emitToUser(participantId.toString(), 'new-message', {
          chatId: roamChat._id,
          message: activityMessage,
          chatType: 'roam'
        });
      });

    } catch (error) {
      console.error('Error sending activity suggestion message:', error);
      throw error;
    }
  }

  // Handle activity response button clicks
  static async handleActivityResponseButton(
    chatId: string,
    participantId: string,
    buttonId: string,
    action: 'accept' | 'decline' | 'counter-propose',
    counterProposal?: {
      suggestedDate?: Date;
      suggestedLocation?: string;
      suggestedActivity?: string;
      details?: string;
    }
  ): Promise<void> {
    try {
      // Extract activity plan ID from button ID
      const activityPlanId = buttonId.split('_')[1];

      // Process the response through ActivityPlanningService
      const updatedActivityPlan = await ActivityPlanningService.respondToActivity(
        activityPlanId,
        participantId,
        {
          responseType: action,
          responseMessage: this.getResponseMessage(action),
          counterProposal
        }
      );

      // Send activity response message to chat
      await this.sendActivityResponseMessage(
        chatId,
        participantId,
        updatedActivityPlan,
        action,
        counterProposal
      );

    } catch (error) {
      console.error('Error handling activity response button:', error);
      throw error;
    }
  }

  // Send activity response message
  static async sendActivityResponseMessage(
    chatId: string,
    senderId: string,
    activityPlan: IActivityPlan,
    responseType: 'accept' | 'decline' | 'counter-propose',
    counterProposal?: any
  ): Promise<void> {
    try {
      const roamChat = await RoamChat.findById(chatId);
      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      let messageContent = '';
      let messageEmoji = '';

      switch (responseType) {
        case 'accept':
          messageEmoji = '✅';
          messageContent = `Accepted activity: ${activityPlan.title}`;
          break;
        case 'decline':
          messageEmoji = '❌';
          messageContent = `Declined activity: ${activityPlan.title}`;
          break;
        case 'counter-propose':
          messageEmoji = '🔄';
          messageContent = `Counter-proposed for activity: ${activityPlan.title}`;
          if (counterProposal) {
            if (counterProposal.suggestedDate) {
              messageContent += `\n📅 New date: ${new Date(counterProposal.suggestedDate).toDateString()}`;
            }
            if (counterProposal.suggestedLocation) {
              messageContent += `\n📍 New location: ${counterProposal.suggestedLocation}`;
            }
            if (counterProposal.details) {
              messageContent += `\n📝 ${counterProposal.details}`;
            }
          }
          break;
      }

      const responseMessage = {
        senderId: new mongoose.Types.ObjectId(senderId),
        content: `${messageEmoji} ${messageContent}`,
        messageType: 'activity-response' as const,
        timestamp: new Date(),
        status: 'sent' as const,
        activityResponseData: {
          activityPlanId: activityPlan._id,
          responseType,
          responseMessage: messageContent,
          counterProposal
        }
      };

      roamChat.messages.push(responseMessage);

      // Update last message
      roamChat.lastMessage = {
        content: messageContent,
        senderId: new mongoose.Types.ObjectId(senderId),
        timestamp: new Date(),
        messageType: 'activity-response'
      };

      await roamChat.save();

      // Send real-time message to all participants
      roamChat.participants.forEach(participantId => {
        socketService.emitToUser(participantId.toString(), 'new-message', {
          chatId: roamChat._id,
          message: responseMessage,
          chatType: 'roam'
        });
      });

      // If activity is confirmed, send confirmation message
      if (activityPlan.status === 'confirmed') {
        await this.sendActivityConfirmationMessage(chatId, activityPlan);
      }

    } catch (error) {
      console.error('Error sending activity response message:', error);
      throw error;
    }
  }

  // Send activity confirmation message
  static async sendActivityConfirmationMessage(
    chatId: string,
    activityPlan: IActivityPlan
  ): Promise<void> {
    try {
      const roamChat = await RoamChat.findById(chatId);
      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      const confirmationMessage = {
        senderId: roamChat.participants[0], // System message from first participant
        content: `🎉 Activity Confirmed!\n\n🎯 ${activityPlan.title}\n📅 ${activityPlan.confirmedDate?.toDateString() || activityPlan.suggestedDate.toDateString()}\n📍 ${activityPlan.location.name}\n\n✨ Get ready for your adventure!`,
        messageType: 'activity-confirmation' as const,
        timestamp: new Date(),
        status: 'sent' as const,
        activityData: {
          activityType: activityPlan.activityType,
          suggestedDate: activityPlan.confirmedDate || activityPlan.suggestedDate,
          location: activityPlan.location.name,
          details: activityPlan.description || '',
          activityPlanId: activityPlan._id
        }
      };

      roamChat.messages.push(confirmationMessage);

      // Update last message
      roamChat.lastMessage = {
        content: `Activity confirmed: ${activityPlan.title}`,
        senderId: roamChat.participants[0],
        timestamp: new Date(),
        messageType: 'activity-confirmation'
      };

      await roamChat.save();

      // Send real-time message to all participants
      roamChat.participants.forEach(participantId => {
        socketService.emitToUser(participantId.toString(), 'new-message', {
          chatId: roamChat._id,
          message: confirmationMessage,
          chatType: 'roam'
        });
      });

    } catch (error) {
      console.error('Error sending activity confirmation message:', error);
      throw error;
    }
  }

  // Send activity status update message
  static async sendActivityStatusUpdateMessage(
    chatId: string,
    senderId: string,
    activityPlan: IActivityPlan,
    oldStatus: string,
    newStatus: string,
    reason?: string
  ): Promise<void> {
    try {
      const roamChat = await RoamChat.findById(chatId);
      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      let statusEmoji = '';
      let statusMessage = '';

      switch (newStatus) {
        case 'in-progress':
          statusEmoji = '🚀';
          statusMessage = `Activity started: ${activityPlan.title}`;
          break;
        case 'completed':
          statusEmoji = '🎉';
          statusMessage = `Activity completed: ${activityPlan.title}`;
          break;
        case 'cancelled':
          statusEmoji = '❌';
          statusMessage = `Activity cancelled: ${activityPlan.title}`;
          break;
        default:
          statusEmoji = '📝';
          statusMessage = `Activity status updated: ${activityPlan.title}`;
      }

      if (reason) {
        statusMessage += `\n📝 ${reason}`;
      }

      const statusUpdateMessage = {
        senderId: new mongoose.Types.ObjectId(senderId),
        content: `${statusEmoji} ${statusMessage}`,
        messageType: 'activity-status-update' as const,
        timestamp: new Date(),
        status: 'sent' as const,
        activityStatusData: {
          activityPlanId: activityPlan._id,
          oldStatus,
          newStatus,
          reason
        }
      };

      roamChat.messages.push(statusUpdateMessage);

      // Update last message
      roamChat.lastMessage = {
        content: statusMessage,
        senderId: new mongoose.Types.ObjectId(senderId),
        timestamp: new Date(),
        messageType: 'activity-status-update'
      };

      // If activity is completed, update shared activities and companionship level
      if (newStatus === 'completed') {
        if (!roamChat.sharedActivities.includes(activityPlan.activityType)) {
          roamChat.sharedActivities.push(activityPlan.activityType);
        }

        // Remove from active activity plans
        roamChat.activeActivityPlans = roamChat.activeActivityPlans.filter(
          planId => !planId.equals(activityPlan._id)
        );
      }

      await roamChat.save();

      // Send real-time message to all participants
      roamChat.participants.forEach(participantId => {
        socketService.emitToUser(participantId.toString(), 'new-message', {
          chatId: roamChat._id,
          message: statusUpdateMessage,
          chatType: 'roam'
        });
      });

    } catch (error) {
      console.error('Error sending activity status update message:', error);
      throw error;
    }
  }

  // Get roam chat with enhanced activity data
  static async getRoamChatWithActivities(chatId: string, userId: string): Promise<IRoamChat> {
    try {
      const roamChat = await RoamChat.findById(chatId)
        .populate('participants', 'name profilePictures age')
        .populate('activeActivityPlans')
        .populate('messages.activityData.activityPlanId')
        .populate('messages.activityResponseData.activityPlanId')
        .populate('messages.activityStatusData.activityPlanId');

      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      // Verify user is participant
      const userObjectId = new mongoose.Types.ObjectId(userId);
      if (!roamChat.participants.some(p => p._id.equals(userObjectId))) {
        throw new Error('Not authorized for this chat');
      }

      return roamChat;
    } catch (error) {
      console.error('Error getting roam chat with activities:', error);
      throw error;
    }
  }

  // Helper method to get response message based on action
  private static getResponseMessage(action: 'accept' | 'decline' | 'counter-propose'): string {
    switch (action) {
      case 'accept':
        return 'Great! Looking forward to this activity.';
      case 'decline':
        return 'Thanks for the suggestion, but I\'ll have to pass on this one.';
      case 'counter-propose':
        return 'I like the idea! How about we modify it a bit?';
      default:
        return '';
    }
  }

  // Update existing plannedActivities array when ActivityPlan is created/updated
  static async syncPlannedActivitiesWithActivityPlan(
    chatId: string,
    activityPlan: IActivityPlan
  ): Promise<void> {
    try {
      const roamChat = await RoamChat.findById(chatId);
      if (!roamChat) {
        throw new Error('Roam chat not found');
      }

      // Find existing planned activity or create new one
      const existingIndex = roamChat.plannedActivities.findIndex(pa =>
        pa.activityPlanId?.equals(activityPlan._id)
      );

      const plannedActivity = {
        activity: activityPlan.activityType,
        date: activityPlan.confirmedDate || activityPlan.suggestedDate,
        location: activityPlan.location.name,
        status: activityPlan.status as any,
        confirmedBy: activityPlan.confirmedBy,
        activityPlanId: activityPlan._id
      };

      if (existingIndex !== -1) {
        // Update existing
        roamChat.plannedActivities[existingIndex] = plannedActivity;
      } else {
        // Add new
        roamChat.plannedActivities.push(plannedActivity);
      }

      await roamChat.save();
    } catch (error) {
      console.error('Error syncing planned activities:', error);
      throw error;
    }
  }
}