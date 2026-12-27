import mongoose from 'mongoose';
import Chat, { IChat, IMessage } from '../../../models/Chat';

export interface LocationShareRequest {
  chatId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  coordinates: [number, number];
  accuracy: number;
  address?: string;
  shareType: 'meetup' | 'emergency' | 'arrival';
  precision: 'exact' | 'approximate';
  expirationMinutes?: number;
  meetupContext?: {
    activityId: mongoose.Types.ObjectId;
    estimatedArrival?: Date;
    specialInstructions?: string;
  };
}

export interface LocationAccessRequest {
  chatId: mongoose.Types.ObjectId;
  requesterId: mongoose.Types.ObjectId;
  messageId: mongoose.Types.ObjectId;
}

export class LocationSharingService {
  /**
   * Share location with time-limited access and precision controls
   */
  async shareLocation(request: LocationShareRequest): Promise<IMessage> {
    const chat = await Chat.findById(request.chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant in chat
    if (!chat.participants.includes(request.senderId)) {
      throw new Error('User not authorized to share location in this chat');
    }

    // Apply precision controls
    const coordinates = this.applyPrecisionControl(
      request.coordinates,
      request.precision
    );

    // Set expiration time (default 2 hours for meetup, 24 hours for emergency)
    const defaultExpiration = request.shareType === 'emergency' ? 24 * 60 : 2 * 60;
    const expirationMinutes = request.expirationMinutes || defaultExpiration;
    const expiresAt = new Date(Date.now() + expirationMinutes * 60 * 1000);

    const locationMessage: IMessage = {
      senderId: request.senderId,
      content: this.generateLocationShareContent(request.shareType, request.address),
      messageType: 'location-share',
      timestamp: new Date(),
      status: 'sent',
      locationShare: {
        coordinates,
        accuracy: request.accuracy,
        address: request.address,
        shareType: request.shareType,
        expiresAt,
        precision: request.precision,
        meetupContext: request.meetupContext
      }
    };

    chat.messages.push(locationMessage);
    chat.lastMessage = {
      content: locationMessage.content,
      senderId: request.senderId,
      timestamp: locationMessage.timestamp
    };

    // Enable location sharing for the chat if it's a meetup
    if (request.shareType === 'meetup') {
      chat.locationSharingEnabled = true;
      chat.locationSharingExpiry = expiresAt;
      chat.locationPrecision = request.precision;
    }

    await chat.save();

    // Schedule cleanup of expired location data
    this.scheduleLocationCleanup(request.chatId, expiresAt);

    return locationMessage;
  }

  /**
   * Get shared location if access is still valid
   */
  async getSharedLocation(request: LocationAccessRequest): Promise<IMessage | null> {
    const chat = await Chat.findById(request.chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant in chat
    if (!chat.participants.includes(request.requesterId)) {
      throw new Error('User not authorized to access location in this chat');
    }

    const message = chat.messages.find(msg => 
      msg._id && msg._id.toString() === request.messageId.toString()
    );
    if (!message || message.messageType !== 'location-share') {
      return null;
    }

    // Check if location sharing has expired
    if (message.locationShare?.expiresAt && message.locationShare.expiresAt < new Date()) {
      return null;
    }

    return message;
  }

  /**
   * Handle arrival notifications for meetups
   */
  async notifyArrival(
    chatId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId,
    coordinates: [number, number],
    activityId?: mongoose.Types.ObjectId
  ): Promise<IMessage> {
    const arrivalMessage: IMessage = {
      senderId: userId,
      content: "I've arrived at the meetup location! 📍",
      messageType: 'location-share',
      timestamp: new Date(),
      status: 'sent',
      locationShare: {
        coordinates,
        accuracy: 10, // High accuracy for arrival
        shareType: 'arrival',
        expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
        precision: 'exact',
        meetupContext: activityId ? { activityId } : undefined
      }
    };

    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    chat.messages.push(arrivalMessage);
    chat.lastMessage = {
      content: arrivalMessage.content,
      senderId: userId,
      timestamp: arrivalMessage.timestamp
    };

    await chat.save();
    return arrivalMessage;
  }

  /**
   * Emergency location sharing with extended access
   */
  async shareEmergencyLocation(
    chatId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId,
    coordinates: [number, number],
    emergencyMessage?: string
  ): Promise<IMessage> {
    const emergencyLocationMessage: IMessage = {
      senderId: userId,
      content: emergencyMessage || "🚨 Emergency location shared",
      messageType: 'location-share',
      timestamp: new Date(),
      status: 'sent',
      locationShare: {
        coordinates, // Exact coordinates for emergency
        accuracy: 5,
        shareType: 'emergency',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        precision: 'exact'
      }
    };

    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    chat.messages.push(emergencyLocationMessage);
    chat.lastMessage = {
      content: emergencyLocationMessage.content,
      senderId: userId,
      timestamp: emergencyLocationMessage.timestamp
    };

    // Enable emergency features
    chat.safetyCheckEnabled = true;
    chat.lastSafetyCheck = new Date();

    await chat.save();
    return emergencyLocationMessage;
  }

  /**
   * Apply precision control to coordinates
   */
  private applyPrecisionControl(
    coordinates: [number, number],
    precision: 'exact' | 'approximate'
  ): [number, number] {
    if (precision === 'exact') {
      return coordinates;
    }

    // For approximate location, reduce precision to ~100m accuracy
    const [lat, lng] = coordinates;
    const approximateLat = Math.round(lat * 1000) / 1000; // ~111m precision
    const approximateLng = Math.round(lng * 1000) / 1000; // ~111m precision at equator

    return [approximateLat, approximateLng];
  }

  /**
   * Generate appropriate content for location share message
   */
  private generateLocationShareContent(
    shareType: 'meetup' | 'emergency' | 'arrival',
    address?: string
  ): string {
    const locationText = address ? `at ${address}` : '';

    switch (shareType) {
      case 'meetup':
        return `📍 Shared meetup location ${locationText}`;
      case 'emergency':
        return `🚨 Emergency location shared ${locationText}`;
      case 'arrival':
        return `✅ Arrived ${locationText}`;
      default:
        return `📍 Location shared ${locationText}`;
    }
  }

  /**
   * Schedule cleanup of expired location data
   */
  private scheduleLocationCleanup(chatId: mongoose.Types.ObjectId, expiresAt: Date): void {
    const delay = expiresAt.getTime() - Date.now();

    if (delay > 0) {
      setTimeout(async () => {
        try {
          await this.cleanupExpiredLocationData(chatId);
        } catch (error) {
          console.error('Error cleaning up expired location data:', error);
        }
      }, delay);
    }
  }

  /**
   * Clean up expired location sharing data
   */
  private async cleanupExpiredLocationData(chatId: mongoose.Types.ObjectId): Promise<void> {
    const chat = await Chat.findById(chatId);
    if (!chat) return;

    const now = new Date();

    // Clean up expired location messages
    chat.messages.forEach(message => {
      if (
        message.messageType === 'location-share' &&
        message.locationShare?.expiresAt &&
        message.locationShare.expiresAt < now
      ) {
        // Remove sensitive location data but keep the message for history
        if (message.locationShare) {
          message.locationShare.coordinates = [0, 0];
          message.locationShare.address = undefined;
          message.content = '📍 Location sharing expired';
        }
      }
    });

    // Disable location sharing if expired
    if (chat.locationSharingExpiry && chat.locationSharingExpiry < now) {
      chat.locationSharingEnabled = false;
      chat.locationSharingExpiry = undefined;
    }

    await chat.save();
  }

  /**
   * Get active location shares for a chat
   */
  async getActiveLocationShares(chatId: mongoose.Types.ObjectId): Promise<IMessage[]> {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    const now = new Date();
    return chat.messages.filter(message =>
      message.messageType === 'location-share' &&
      message.locationShare?.expiresAt &&
      message.locationShare.expiresAt > now
    );
  }

  /**
   * Revoke location sharing access
   */
  async revokeLocationSharing(
    chatId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId
  ): Promise<void> {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      throw new Error('Chat not found');
    }

    // Verify user is participant
    if (!chat.participants.includes(userId)) {
      throw new Error('User not authorized');
    }

    // Disable location sharing
    chat.locationSharingEnabled = false;
    chat.locationSharingExpiry = undefined;

    // Expire all active location shares from this user
    const now = new Date();
    chat.messages.forEach(message => {
      if (
        message.messageType === 'location-share' &&
        message.senderId.equals(userId) &&
        message.locationShare?.expiresAt &&
        message.locationShare.expiresAt > now
      ) {
        message.locationShare.expiresAt = now;
      }
    });

    await chat.save();
  }
}

export default new LocationSharingService();