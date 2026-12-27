import mongoose from 'mongoose';
import Chat, { IChat, IMessage } from '../../../models/Chat';

export interface ActivitySuggestionRequest {
  chatId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  activityData: {
    activityType: string;
    title: string;
    description: string;
    suggestedDate: Date;
    location: {
      name: string;
      address: string;
      coordinates: [number, number];
    };
    responseDeadline?: Date;
  };
}

export interface ActivityResponseRequest {
  chatId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  originalMessageId: mongoose.Types.ObjectId;
  response: 'accept' | 'decline' | 'counter-propose';
  counterProposal?: {
    suggestedDate?: Date;
    location?: {
      name: string;
      address: string;
      coordinates: [number, number];
    };
    message?: string;
  };
}

export interface ActivityStatusUpdateRequest {
  chatId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  activityId: mongoose.Types.ObjectId;
  oldStatus: string;
  newStatus: string;
  message?: string;
}

export class RoamActivityMessageService {
  /**
   * Send activity suggestion message
   */
  async sendActivitySuggestion(request: ActivitySuggestionRequest): Promise<IMessage> {
    const chat = await Chat.findById(request.chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant
    if (!chat.participants.includes(request.senderId)) {
      throw new Error('User not authorized');
    }

    // Set default response deadline (24 hours)
    const responseDeadline = request.activityData.responseDeadline ||
      new Date(Date.now() + 24 * 60 * 60 * 1000);

    const activityMessage: IMessage = {
      senderId: request.senderId,
      content: `🎯 Activity Suggestion: ${request.activityData.title}`,
      messageType: 'activity-suggestion',
      timestamp: new Date(),
      status: 'sent',
      activityData: {
        ...request.activityData,
        responseOptions: ['accept', 'decline', 'counter-propose'],
        responseDeadline
      }
    };

    chat.messages.push(activityMessage);
    chat.lastMessage = {
      content: activityMessage.content,
      senderId: request.senderId,
      timestamp: activityMessage.timestamp
    };

    await chat.save();
    return activityMessage;
  }

  /**
   * Send activity response message
   */
  async sendActivityResponse(request: ActivityResponseRequest): Promise<IMessage> {
    const chat = await Chat.findById(request.chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant
    if (!chat.participants.includes(request.senderId)) {
      throw new Error('User not authorized');
    }

    // Find original activity suggestion
    const originalMessage = chat.messages.find(msg => 
      msg._id && msg._id.toString() === request.originalMessageId.toString()
    );
    if (!originalMessage || originalMessage.messageType !== 'activity-suggestion') {
      throw new Error('Original activity suggestion not found');
    }

    const responseContent = this.generateResponseContent(
      request.response,
      originalMessage.activityData?.title,
      request.counterProposal
    );

    const responseMessage: IMessage = {
      senderId: request.senderId,
      content: responseContent,
      messageType: 'activity-response',
      timestamp: new Date(),
      status: 'sent',
      activityResponse: {
        originalMessageId: request.originalMessageId,
        response: request.response,
        counterProposal: request.counterProposal
      }
    };

    chat.messages.push(responseMessage);
    chat.lastMessage = {
      content: responseMessage.content,
      senderId: request.senderId,
      timestamp: responseMessage.timestamp
    };

    await chat.save();
    return responseMessage;
  }

  /**
   * Send activity status update message
   */
  async sendActivityStatusUpdate(request: ActivityStatusUpdateRequest): Promise<IMessage> {
    const chat = await Chat.findById(request.chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant
    if (!chat.participants.includes(request.senderId)) {
      throw new Error('User not authorized');
    }

    const statusContent = this.generateStatusUpdateContent(
      request.oldStatus,
      request.newStatus,
      request.message
    );

    const statusMessage: IMessage = {
      senderId: request.senderId,
      content: statusContent,
      messageType: 'activity-status-update',
      timestamp: new Date(),
      status: 'sent',
      activityStatusUpdate: {
        activityId: request.activityId,
        oldStatus: request.oldStatus,
        newStatus: request.newStatus,
        message: request.message,
        timestamp: new Date()
      }
    };

    chat.messages.push(statusMessage);
    chat.lastMessage = {
      content: statusMessage.content,
      senderId: request.senderId,
      timestamp: statusMessage.timestamp
    };

    await chat.save();
    return statusMessage;
  }

  /**
   * Get activity-related messages for a chat
   */
  async getActivityMessages(chatId: mongoose.Types.ObjectId): Promise<IMessage[]> {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    return chat.messages.filter(message =>
      ['activity-suggestion', 'activity-response', 'activity-status-update'].includes(message.messageType)
    );
  }

  /**
   * Get pending activity suggestions (awaiting response)
   */
  async getPendingActivitySuggestions(chatId: mongoose.Types.ObjectId): Promise<IMessage[]> {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    const now = new Date();
    const activitySuggestions = chat.messages.filter(message =>
      message.messageType === 'activity-suggestion' &&
      message.activityData?.responseDeadline &&
      message.activityData.responseDeadline > now
    );

    // Filter out suggestions that already have responses
    const respondedMessageIds = new Set(
      chat.messages
        .filter(message => message.messageType === 'activity-response')
        .map(message => message.activityResponse?.originalMessageId?.toString())
    );

    return activitySuggestions.filter(suggestion =>
      !respondedMessageIds.has(suggestion._id?.toString())
    );
  }

  /**
   * Mark activity suggestions as expired
   */
  async markExpiredSuggestions(chatId: mongoose.Types.ObjectId): Promise<void> {
    const chat = await Chat.findById(chatId);
    if (!chat) return;

    const now = new Date();
    let hasChanges = false;

    chat.messages.forEach(message => {
      if (
        message.messageType === 'activity-suggestion' &&
        message.activityData?.responseDeadline &&
        message.activityData.responseDeadline < now &&
        message.content.indexOf('(Expired)') === -1
      ) {
        message.content += ' (Expired)';
        hasChanges = true;
      }
    });

    if (hasChanges) {
      await chat.save();
    }
  }

  /**
   * Generate response content based on response type
   */
  private generateResponseContent(
    response: 'accept' | 'decline' | 'counter-propose',
    activityTitle?: string,
    counterProposal?: any
  ): string {
    const title = activityTitle || 'the activity';

    switch (response) {
      case 'accept':
        return `✅ Accepted: ${title}`;
      case 'decline':
        return `❌ Declined: ${title}`;
      case 'counter-propose':
        const proposal = counterProposal?.message || 'alternative suggestion';
        return `🔄 Counter-proposal for ${title}: ${proposal}`;
      default:
        return `Responded to: ${title}`;
    }
  }

  /**
   * Generate status update content
   */
  private generateStatusUpdateContent(
    oldStatus: string,
    newStatus: string,
    message?: string
  ): string {
    const statusEmojis: { [key: string]: string } = {
      'suggested': '💡',
      'confirmed': '✅',
      'in-progress': '🏃',
      'completed': '🎉',
      'cancelled': '❌',
      'rescheduled': '📅'
    };

    const emoji = statusEmojis[newStatus] || '📋';
    const customMessage = message ? ` - ${message}` : '';

    return `${emoji} Activity status: ${oldStatus} → ${newStatus}${customMessage}`;
  }

  /**
   * Update companionship level based on activity interactions
   */
  async updateCompanionshipLevel(
    chatId: mongoose.Types.ObjectId,
    activityCompleted: boolean = false
  ): Promise<void> {
    const chat = await Chat.findById(chatId);
    if (!chat) return;

    const activityMessages = await this.getActivityMessages(chatId);
    const completedActivities = activityMessages.filter(message =>
      message.messageType === 'activity-status-update' &&
      message.activityStatusUpdate?.newStatus === 'completed'
    ).length;

    let newLevel: 'new' | 'regular' | 'close-friend' = 'new';

    if (completedActivities >= 5) {
      newLevel = 'close-friend';
    } else if (completedActivities >= 2) {
      newLevel = 'regular';
    }

    if (chat.companionshipLevel !== newLevel) {
      chat.companionshipLevel = newLevel;

      // Add a system message about the relationship level change
      const levelMessage: IMessage = {
        senderId: chat.participants[0], // System message from first participant's perspective
        content: `🌟 Companionship level updated to: ${newLevel.replace('-', ' ')}`,
        messageType: 'text',
        timestamp: new Date(),
        status: 'sent'
      };

      chat.messages.push(levelMessage);
      await chat.save();
    }
  }
}

export default new RoamActivityMessageService();