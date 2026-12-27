import { e2eEncryptionService } from './e2eEncryption';
import { encryptedChatService } from './encryptedChatService';
import { encryptedNotificationService } from './encryptedNotificationService';

export interface EncryptedActivityInvite {
  id: string;
  fromUserId: string;
  toUserId: string;
  activityType: string;
  location: string;
  scheduledTime: Date;
  description: string;
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface EncryptedLocationShare {
  id: string;
  fromUserId: string;
  toUserId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  isEncrypted: boolean;
  encryptionSessionId?: string;
  timestamp: Date;
  expiresAt: Date;
}

/**
 * Encrypted Roam Service
 * Provides E2E encrypted messaging and activity planning for roam mode
 */
export class EncryptedRoamService {

  /**
   * Creates encrypted activity invite
   */
  async createEncryptedActivityInvite(
    fromUserId: string,
    toUserId: string,
    activityType: string,
    location: string,
    scheduledTime: Date,
    description: string,
    metadata?: Record<string, any>
  ): Promise<{
    success: boolean;
    invite: EncryptedActivityInvite;
    encryptionStatus: any;
  }> {
    try {
      // Establish secure channel for roam communication
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Prepare activity invite data
      const inviteData = {
        activityType,
        location,
        scheduledTime: scheduledTime.toISOString(),
        description,
        metadata: metadata || {}
      };

      // Encrypt the activity invite
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `roam_activity_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(inviteData),
        'text',
        { messageType: 'activity_invite', mode: 'roam', activityType }
      );

      const activityInvite: EncryptedActivityInvite = {
        id: encryptedMessage.id,
        fromUserId,
        toUserId,
        activityType,
        location,
        scheduledTime,
        description,
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        metadata
      };

      // Send encrypted notification about the activity invite
      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'roam_activity_invite',
        'Activity Invite! 🎯',
        `Someone invited you to ${activityType}`,
        {
          inviteId: encryptedMessage.id,
          mode: 'roam',
          activityType,
          location,
          scheduledTime: scheduledTime.toISOString()
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `roam_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        invite: activityInvite,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to create encrypted activity invite:', error);
      throw error;
    }
  }

  /**
   * Responds to encrypted activity invite
   */
  async respondToEncryptedActivityInvite(
    fromUserId: string,
    toUserId: string,
    inviteId: string,
    response: 'accept' | 'reject' | 'counter',
    message?: string,
    counterProposal?: Record<string, any>
  ): Promise<{
    success: boolean;
    response: any;
    encryptionStatus: any;
  }> {
    try {
      // Get secure channel
      // TODO: Implement getSecureChannel method in E2EEncryptionService
      const channel = { keyId: 'temp-key', sessionId: 'temp-session' };
      
      if (!channel) {
        throw new Error('No secure channel found for activity invite response');
      }

      // Prepare response data
      const responseData = {
        inviteId,
        response,
        message: message || `Activity invite ${response}ed`,
        counterProposal: response === 'counter' ? counterProposal : null,
        timestamp: new Date().toISOString()
      };

      // Encrypt the response
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `roam_activity_response_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(responseData),
        'text',
        { messageType: 'activity_response', mode: 'roam', response }
      );

      // Send encrypted notification about the response
      const notificationTitle = response === 'accept' ? 'Activity Accepted! 🎉' : 
                               response === 'counter' ? 'Counter Proposal 🔄' : 'Activity Response';
      const notificationBody = response === 'accept' ? 'Your activity invite was accepted!' :
                              response === 'counter' ? 'Someone made a counter proposal' :
                              'Your activity invite received a response';

      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'roam_activity_response',
        notificationTitle,
        notificationBody,
        {
          responseId: encryptedMessage.id,
          mode: 'roam',
          response,
          originalInviteId: inviteId
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `roam_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        response: {
          id: encryptedMessage.id,
          inviteId,
          response,
          message,
          counterProposal,
          isEncrypted: true,
          encryptionSessionId: encryptedMessage.sessionId,
          timestamp: encryptedMessage.timestamp
        },
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to respond to encrypted activity invite:', error);
      throw error;
    }
  }

  /**
   * Shares encrypted location
   */
  async shareEncryptedLocation(
    fromUserId: string,
    toUserId: string,
    latitude: number,
    longitude: number,
    accuracy: number,
    expirationMinutes: number = 60
  ): Promise<{
    success: boolean;
    locationShare: EncryptedLocationShare;
    encryptionStatus: any;
  }> {
    try {
      // Get or establish secure channel
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Prepare location data
      const locationData = {
        latitude,
        longitude,
        accuracy,
        timestamp: new Date().toISOString(),
        expiresAt: new Date(Date.now() + expirationMinutes * 60 * 1000).toISOString()
      };

      // Encrypt the location data
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `roam_location_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(locationData),
        'text',
        { messageType: 'location_share', mode: 'roam', expirationMinutes }
      );

      const locationShare: EncryptedLocationShare = {
        id: encryptedMessage.id,
        fromUserId,
        toUserId,
        latitude,
        longitude,
        accuracy,
        isEncrypted: true,
        encryptionSessionId: encryptedMessage.sessionId,
        timestamp: encryptedMessage.timestamp,
        expiresAt: new Date(Date.now() + expirationMinutes * 60 * 1000)
      };

      // Send encrypted notification about location sharing
      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'roam_location_share',
        'Location Shared! 📍',
        'Someone shared their location with you',
        {
          locationId: encryptedMessage.id,
          mode: 'roam',
          expiresAt: locationShare.expiresAt.toISOString()
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `roam_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        locationShare,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to share encrypted location:', error);
      throw error;
    }
  }

  /**
   * Reports encrypted safety incident
   */
  async reportEncryptedSafetyIncident(
    fromUserId: string,
    toUserId: string,
    incidentType: string,
    description: string,
    location?: { latitude: number; longitude: number },
    metadata?: Record<string, any>
  ): Promise<{
    success: boolean;
    reportId: string;
    encryptionStatus: any;
  }> {
    try {
      // Get or establish secure channel
      const channel = await e2eEncryptionService.establishSecureChannel(fromUserId, toUserId);

      // Prepare incident report data
      const incidentData = {
        incidentType,
        description,
        location,
        timestamp: new Date().toISOString(),
        reporterId: fromUserId,
        metadata: metadata || {}
      };

      // Encrypt the incident report
      const encryptedMessage = await e2eEncryptionService.encryptMessage(
        `roam_safety_${Date.now()}`,
        fromUserId,
        toUserId,
        JSON.stringify(incidentData),
        'text',
        { messageType: 'safety_report', mode: 'roam', incidentType }
      );

      // Send encrypted notification about the safety report
      await encryptedNotificationService.sendEncryptedNotification(
        fromUserId,
        toUserId,
        'roam_safety_report',
        'Safety Report Submitted 🚨',
        'A safety incident has been reported',
        {
          reportId: encryptedMessage.id,
          mode: 'roam',
          incidentType
        }
      );

      const encryptionStatus = await e2eEncryptionService.getChatEncryptionStatus(
        `roam_${fromUserId}_${toUserId}`,
        fromUserId,
        toUserId
      );

      return {
        success: true,
        reportId: encryptedMessage.id,
        encryptionStatus
      };
    } catch (error) {
      console.error('Failed to report encrypted safety incident:', error);
      throw error;
    }
  }

  /**
   * Gets encrypted roam chat history
   */
  async getEncryptedRoamChatHistory(
    userId: string,
    otherUserId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{
    messages: any[];
    activities: EncryptedActivityInvite[];
    locationShares: EncryptedLocationShare[];
    totalMessages: number;
    currentPage: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    encryptionStatus: any;
  }> {
    try {
      // Use encrypted chat service for roam mode
      const chatId = `roam_${Math.min(parseInt(userId), parseInt(otherUserId))}_${Math.max(parseInt(userId), parseInt(otherUserId))}`;
      
      const result = await encryptedChatService.getEncryptedChatHistory(
        chatId,
        userId,
        otherUserId,
        page,
        limit
      );

      // Separate different types of messages
      const messages: any[] = [];
      const activities: EncryptedActivityInvite[] = [];
      const locationShares: EncryptedLocationShare[] = [];

      for (const msg of result.messages) {
        const messageType = msg.metadata?.messageType;
        
        if (messageType === 'activity_invite') {
          // Parse activity invite
          try {
            const activityData = JSON.parse(msg.content);
            activities.push({
              id: msg.id,
              fromUserId: msg.senderId,
              toUserId: msg.recipientId,
              activityType: activityData.activityType,
              location: activityData.location,
              scheduledTime: new Date(activityData.scheduledTime),
              description: activityData.description,
              isEncrypted: msg.isEncrypted,
              encryptionSessionId: msg.encryptionSessionId,
              timestamp: msg.timestamp,
              metadata: activityData.metadata
            });
          } catch (parseError) {
            console.error('Failed to parse activity invite:', parseError);
          }
        } else if (messageType === 'location_share') {
          // Parse location share
          try {
            const locationData = JSON.parse(msg.content);
            locationShares.push({
              id: msg.id,
              fromUserId: msg.senderId,
              toUserId: msg.recipientId,
              latitude: locationData.latitude,
              longitude: locationData.longitude,
              accuracy: locationData.accuracy,
              isEncrypted: msg.isEncrypted,
              encryptionSessionId: msg.encryptionSessionId,
              timestamp: msg.timestamp,
              expiresAt: new Date(locationData.expiresAt)
            });
          } catch (parseError) {
            console.error('Failed to parse location share:', parseError);
          }
        } else {
          // Regular message
          messages.push(msg);
        }
      }

      return {
        messages,
        activities,
        locationShares,
        totalMessages: result.totalMessages,
        currentPage: result.currentPage,
        totalPages: result.totalPages,
        hasNextPage: result.hasNextPage,
        hasPreviousPage: result.hasPreviousPage,
        encryptionStatus: result.encryptionStatus
      };
    } catch (error) {
      console.error('Failed to get encrypted roam chat history:', error);
      throw error;
    }
  }

  /**
   * Enables roam mode encryption between two users
   */
  async enableRoamEncryption(userId1: string, userId2: string): Promise<{
    success: boolean;
    sessionId?: string;
    message: string;
  }> {
    try {
      const channel = await e2eEncryptionService.establishSecureChannel(userId1, userId2);
      
      return {
        success: true,
        sessionId: channel.sessionId,
        message: 'Roam mode encryption enabled successfully'
      };
    } catch (error) {
      console.error('Failed to enable roam encryption:', error);
      return {
        success: false,
        message: 'Failed to enable roam mode encryption'
      };
    }
  }

  /**
   * Gets roam encryption status
   */
  async getRoamEncryptionStatus(userId1: string, userId2: string) {
    return await e2eEncryptionService.getChatEncryptionStatus(
      `roam_${userId1}_${userId2}`,
      userId1,
      userId2
    );
  }
}

// Singleton instance
export const encryptedRoamService = new EncryptedRoamService();
export default encryptedRoamService;