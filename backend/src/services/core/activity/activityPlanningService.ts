import mongoose from 'mongoose';
import ActivityPlan, { IActivityPlan, IActivityResponse, IActivityFeedback } from '../../../models/ActivityPlan';
import Chat, { IMessage } from '../../../models/Chat';
import { RoamProfile } from '../../../models/RoamProfile';
import Match from '../../../models/Match';

// Enhanced Activity Planning Service for comprehensive lifecycle management
export class ActivityPlanningService {

  // Extend existing activity lifecycle tracking with full state machine
  static async updateActivityStatus(
    activityId: string, 
    newStatus: 'suggested' | 'counter-proposed' | 'confirmed' | 'in-progress' | 'completed' | 'cancelled',
    userId: string,
    reason?: string
  ): Promise<IActivityPlan> {
    try {
      const activity = await ActivityPlan.findById(activityId);
      if (!activity) {
        throw new Error('Activity not found');
      }

      // Verify user is participant
      if (!activity.participants.some(p => p.toString() === userId)) {
        throw new Error('Not authorized to update this activity');
      }

      // Validate status transition
      const validTransitions = this.getValidStatusTransitions(activity.status);
      if (!validTransitions.includes(newStatus)) {
        throw new Error(`Invalid status transition from ${activity.status} to ${newStatus}`);
      }

      const oldStatus = activity.status;
      activity.status = newStatus;
      activity.lastModifiedBy = new mongoose.Types.ObjectId(userId);

      // Add to status history
      activity.statusHistory.push({
        status: newStatus,
        changedBy: new mongoose.Types.ObjectId(userId),
        changedAt: new Date(),
        reason: reason || `Status changed from ${oldStatus} to ${newStatus}`
      });

      // Handle status-specific logic
      await this.handleStatusTransition(activity, oldStatus, newStatus, userId);

      await activity.save();

      // Log lifecycle event to Chat messagssages
      await this.logLifecycleEventToChat(activity, oldStatus, newStatus, userId, reason);

      return activity;
    } catch (error) {
      console.error('Error updating activity status:', error);
      throw error;
    }
  }

  // Get valid status transitions based on current status
  private static getValidStatusTransitions(currentStatus: string): string[] {
    const transitions: Record<string, string[]> = {
      'suggested': ['counter-proposed', 'confirmed', 'cancelled'],
      'counter-proposed': ['confirmed', 'cancelled', 'counter-proposed'],
      'confirmed': ['in-progress', 'cancelled'],
      'in-progress': ['completed', 'cancelled'],
      'completed': [], // Terminal state
      'cancelled': [] // Terminal state
    };

    return transitions[currentStatus] || [];
  }

  // Handle status-specific transition logic
  private static async handleStatusTransition(
    activity: IActivityPlan,
    oldStatus: string,
    newStatus: string,
    userId: string
  ): Promise<void> {
    switch (newStatus) {
      case 'confirmed':
        // Set confirmed date and add user to confirmedBy if not already there
        if (!activity.confirmedDate) {
          activity.confirmedDate = activity.suggestedDate;
        }
        if (!activity.confirmedBy.some(id => id.toString() === userId)) {
          activity.confirmedBy.push(new mongoose.Types.ObjectId(userId));
        }
        break;

      case 'in-progress':
        // Activity has started - could trigger safety check-ins
        activity.safetyCheckin = true;
        break;

      case 'completed':
        // Mark as completed and set completion time
        activity.activityCompleted = true;
        activity.completedAt = new Date();
        
        // Update participant activity completion stats
        await this.updateParticipantStats(activity.participants, 'completed');
        break;

      case 'cancelled':
        // Update participant activity completion stats
        await this.updateParticipantStats(activity.participants, 'cancelled');
        break;
    }
  }

  // Update participant statistics for activity completion tracking
  private static async updateParticipantStats(
    participantIds: mongoose.Types.ObjectId[],
    outcome: 'completed' | 'cancelled'
  ): Promise<void> {
    try {
      const updatePromises = participantIds.map(async (participantId) => {
        const profile = await RoamProfile.findOne({ userId: participantId });
        if (profile) {
          if (outcome === 'completed') {
            profile.activityStats.completedActivities = (profile.activityStats.completedActivities || 0) + 1;
            profile.activityStats.completionRate = this.calculateSuccessRate(
              profile.activityStats.completedActivities,
              profile.activityStats.totalActivities - profile.activityStats.completedActivities
            );
          } else if (outcome === 'cancelled') {
            profile.activityStats.totalActivities = (profile.activityStats.totalActivities || 0) + 1;
            profile.activityStats.completionRate = this.calculateSuccessRate(
              profile.activityStats.completedActivities || 0,
              profile.activityStats.totalActivities - (profile.activityStats.completedActivities || 0)
            );
          }
          await profile.save();
        }
      });

      await Promise.all(updatePromises);
    } catch (error) {
      console.error('Error updating participant stats:', error);
    }
  }

  // Calculate activity success rate
  private static calculateSuccessRate(completed: number, cancelled: number): number {
    const total = completed + cancelled;
    return total > 0 ? Math.round((completed / total) * 100) : 100;
  }

  // Log lifecycle event to Chat messages for activity timeline
  private static async logLifecycleEventToChat(
    activity: IActivityPlan,
    oldStatus: string,
    newStatus: string,
    userId: string,
    reason?: string
  ): Promise<void> {
    try {
      if (!activity.chatId) return;

      const chat = await Chat.findById(activity.chatId);
      if (!chat) return;

      // Create activity status update message
      const statusMessage: IMessage = {
        senderId: new mongoose.Types.ObjectId(userId),
        content: this.getStatusUpdateMessage(activity.title, oldStatus, newStatus),
        messageType: 'activity-status-update',
        timestamp: new Date(),
        status: 'sent'
      };

      chat.messages.push(statusMessage);
      chat.lastMessage = {
        content: statusMessage.content,
        senderId: new mongoose.Types.ObjectId(userId),
        timestamp: new Date()
      };

      await chat.save();
    } catch (error) {
      console.error('Error logging lifecycle event to chat:', error);
    }
  }

  // Generate user-friendly status update messages
  private static getStatusUpdateMessage(activityTitle: string, oldStatus: string, newStatus: string): string {
    const messages: Record<string, Record<string, string>> = {
      'suggested': {
        'counter-proposed': `Activity "${activityTitle}" has been counter-proposed with new details`,
        'confirmed': `Activity "${activityTitle}" has been confirmed! 🎉`,
        'cancelled': `Activity "${activityTitle}" has been cancelled`
      },
      'counter-proposed': {
        'confirmed': `Activity "${activityTitle}" has been confirmed with the new proposal! 🎉`,
        'cancelled': `Activity "${activityTitle}" has been cancelled`,
        'counter-proposed': `Activity "${activityTitle}" has been updated with a new counter-proposal`
      },
      'confirmed': {
        'in-progress': `Activity "${activityTitle}" is now in progress! Have fun! 🚀`,
        'cancelled': `Activity "${activityTitle}" has been cancelled`
      },
      'in-progress': {
        'completed': `Activity "${activityTitle}" has been completed! Hope you had a great time! ✅`,
        'cancelled': `Activity "${activityTitle}" was cancelled during execution`
      }
    };

    return messages[oldStatus]?.[newStatus] || `Activity "${activityTitle}" status changed from ${oldStatus} to ${newStatus}`;
  }

  // Create activity timeline using existing Chat message history
  static async getActivityTimeline(activityId: string, userId: string): Promise<any[]> {
    try {
      const activity = await ActivityPlan.findById(activityId);
      if (!activity) {
        throw new Error('Activity not found');
      }

      // Verify user is participant
      if (!activity.participants.some(p => p.toString() === userId)) {
        throw new Error('Not authorized to view this activity timeline');
      }

      const timeline: any[] = [];

      // Add activity creation event
      timeline.push({
        type: 'created',
        timestamp: activity.createdAt,
        status: 'suggested',
        message: `Activity "${activity.title}" was suggested`,
        user: activity.createdBy
      });

      // Add status history events
      activity.statusHistory.forEach(event => {
        timeline.push({
          type: 'status_change',
          timestamp: event.changedAt,
          status: event.status,
          message: event.reason || `Status changed to ${event.status}`,
          user: event.changedBy
        });
      });

      // Add response events
      activity.responses.forEach(response => {
        timeline.push({
          type: 'response',
          timestamp: response.respondedAt,
          status: response.responseType,
          message: this.getResponseMessage(response),
          user: response.participantId
        });
      });

      // Add rescheduling events
      if (activity.reschedulingHistory) {
        activity.reschedulingHistory.forEach(reschedule => {
          timeline.push({
            type: 'rescheduled',
            timestamp: reschedule.rescheduledAt,
            status: 'rescheduled',
            message: `Activity rescheduled: ${reschedule.reason}`,
            user: reschedule.requestedBy,
            details: {
              originalDate: reschedule.originalDate,
              newDate: reschedule.newDate
            }
          });
        });
      }

      // Add feedback events
      if (activity.feedback) {
        activity.feedback.forEach(feedback => {
          timeline.push({
            type: 'feedback',
            timestamp: feedback.submittedAt,
            status: 'feedback_submitted',
            message: `Feedback submitted with ${feedback.rating} stars`,
            user: feedback.participantId,
            details: {
              rating: feedback.rating,
              feedback: feedback.feedback
            }
          });
        });
      }

      // Sort timeline by timestamp
      timeline.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

      // Populate user information
      const populatedTimeline = await Promise.all(
        timeline.map(async (event) => {
          try {
            const user = await mongoose.model('User').findById(event.user).select('name profilePictures');
            return {
              ...event,
              user: user || { name: 'Unknown User', profilePictures: [] }
            };
          } catch (error) {
            return {
              ...event,
              user: { name: 'Unknown User', profilePictures: [] }
            };
          }
        })
      );

      return populatedTimeline;
    } catch (error) {
      console.error('Error getting activity timeline:', error);
      throw error;
    }
  }

  // Generate response message for timeline
  private static getResponseMessage(response: IActivityResponse): string {
    switch (response.responseType) {
      case 'accept':
        return 'Accepted the activity invitation';
      case 'decline':
        return 'Declined the activity invitation';
      case 'counter-propose':
        return 'Made a counter-proposal for the activity';
      default:
        return `Responded with: ${response.responseType}`;
    }
  }

  // Get activity status validation rules
  static getActivityStatusRules(): Record<string, any> {
    return {
      'suggested': {
        description: 'Activity has been suggested and is awaiting response',
        allowedActions: ['respond', 'cancel'],
        nextStates: ['counter-proposed', 'confirmed', 'cancelled'],
        requiresConfirmation: false
      },
      'counter-proposed': {
        description: 'Activity has been counter-proposed with new details',
        allowedActions: ['respond', 'cancel', 'counter-propose'],
        nextStates: ['confirmed', 'cancelled', 'counter-proposed'],
        requiresConfirmation: false
      },
      'confirmed': {
        description: 'Activity has been confirmed by all participants',
        allowedActions: ['start', 'cancel', 'reschedule'],
        nextStates: ['in-progress', 'cancelled'],
        requiresConfirmation: true
      },
      'in-progress': {
        description: 'Activity is currently happening',
        allowedActions: ['complete', 'cancel'],
        nextStates: ['completed', 'cancelled'],
        requiresConfirmation: false
      },
      'completed': {
        description: 'Activity has been successfully completed',
        allowedActions: ['provide-feedback'],
        nextStates: [],
        requiresConfirmation: false,
        terminal: true
      },
      'cancelled': {
        description: 'Activity has been cancelled',
        allowedActions: [],
        nextStates: [],
        requiresConfirmation: false,
        terminal: true
      }
    };
  }

  // Validate activity status progression
  static validateStatusProgression(currentStatus: string, newStatus: string): boolean {
    const rules = this.getActivityStatusRules();
    const currentRule = rules[currentStatus];
    
    if (!currentRule) return false;
    if (currentRule.terminal) return false;
    
    return currentRule.nextStates.includes(newStatus);
  }

  // Respond to activity suggestion (accept/decline/counter-propose)
  static async respondToActivity(
    activityId: string,
    userId: string,
    responseData: {
      responseType: 'accept' | 'decline' | 'counter-propose';
      responseMessage?: string;
      counterProposal?: {
        suggestedDate?: Date;
        suggestedLocation?: string;
        suggestedActivity?: string;
        details?: string;
      };
    }
  ): Promise<IActivityPlan> {
    try {
      const activity = await ActivityPlan.findById(activityId);
      if (!activity) {
        throw new Error('Activity not found');
      }

      // Verify user is participant
      if (!activity.participants.some(p => p.toString() === userId)) {
        throw new Error('Not authorized to respond to this activity');
      }

      // Check if user has already responded
      const existingResponse = activity.responses.find(
        response => response.participantId.toString() === userId
      );

      if (existingResponse) {
        // Update existing response
        existingResponse.responseType = responseData.responseType;
        existingResponse.responseMessage = responseData.responseMessage;
        existingResponse.counterProposal = responseData.counterProposal;
        existingResponse.respondedAt = new Date();
      } else {
        // Add new response
        activity.responses.push({
          participantId: new mongoose.Types.ObjectId(userId),
          responseType: responseData.responseType,
          responseMessage: responseData.responseMessage,
          counterProposal: responseData.counterProposal,
          respondedAt: new Date()
        });
      }

      // Update activity status based on response
      if (responseData.responseType === 'accept') {
        // Add user to confirmed list if not already there
        if (!activity.confirmedBy.some(id => id.toString() === userId)) {
          activity.confirmedBy.push(new mongoose.Types.ObjectId(userId));
        }

        // If all participants have confirmed, mark as confirmed
        if (activity.participants.length === activity.confirmedBy.length) {
          activity.status = 'confirmed';
          activity.confirmedDate = activity.suggestedDate;
        }
      } else if (responseData.responseType === 'counter-propose') {
        activity.status = 'counter-proposed';
        
        // Update activity details with counter-proposal if provided
        if (responseData.counterProposal) {
          if (responseData.counterProposal.suggestedDate) {
            activity.suggestedDate = responseData.counterProposal.suggestedDate;
          }
          if (responseData.counterProposal.suggestedLocation) {
            activity.location.name = responseData.counterProposal.suggestedLocation;
          }
          if (responseData.counterProposal.suggestedActivity) {
            activity.activityType = responseData.counterProposal.suggestedActivity;
          }
        }

        // Reset confirmations since activity changed
        activity.confirmedBy = [];
      } else if (responseData.responseType === 'decline') {
        // Remove user from confirmed list if they were confirmed
        activity.confirmedBy = activity.confirmedBy.filter(id => id.toString() !== userId);
        
        // If this was the last participant, cancel the activity
        const acceptedResponses = activity.responses.filter(r => r.responseType === 'accept');
        if (acceptedResponses.length === 0) {
          activity.status = 'cancelled';
        }
      }

      activity.lastModifiedBy = new mongoose.Types.ObjectId(userId);
      await activity.save();

      return activity;
    } catch (error) {
      console.error('Error responding to activity:', error);
      throw error;
    }
  }

  // Confirm activity plan with final details
  static async confirmActivity(
    activityId: string,
    userId: string,
    confirmationData: {
      meetupDetails?: {
        meetupTime?: Date;
        meetupLocation?: string;
        specialInstructions?: string;
      };
      safetyPreferences?: {
        emergencyContact?: string;
        publicMeetingRequired?: boolean;
        safetyCheckin?: boolean;
      };
    }
  ): Promise<IActivityPlan> {
    try {
      const activity = await ActivityPlan.findById(activityId);
      if (!activity) {
        throw new Error('Activity not found');
      }

      // Verify user is participant
      if (!activity.participants.some(p => p.toString() === userId)) {
        throw new Error('Not authorized to confirm this activity');
      }

      // Check if activity can be confirmed
      if (!['suggested', 'counter-proposed'].includes(activity.status)) {
        throw new Error(`Activity cannot be confirmed in ${activity.status} status`);
      }

      // Add user to confirmed list if not already there
      if (!activity.confirmedBy.some(id => id.toString() === userId)) {
        activity.confirmedBy.push(new mongoose.Types.ObjectId(userId));
      }

      // Update meetup details if provided
      if (confirmationData.meetupDetails) {
        if (!activity.meetupDetails) {
          activity.meetupDetails = {
            meetupTime: new Date(),
            meetupLocation: '',
            specialInstructions: ''
          };
        }

        if (confirmationData.meetupDetails.meetupTime) {
          activity.meetupDetails.meetupTime = confirmationData.meetupDetails.meetupTime;
        }
        if (confirmationData.meetupDetails.meetupLocation) {
          activity.meetupDetails.meetupLocation = confirmationData.meetupDetails.meetupLocation;
        }
        if (confirmationData.meetupDetails.specialInstructions) {
          activity.meetupDetails.specialInstructions = confirmationData.meetupDetails.specialInstructions;
        }
      }

      // Update safety preferences if provided
      if (confirmationData.safetyPreferences) {
        if (confirmationData.safetyPreferences.emergencyContact) {
          activity.emergencyContact = confirmationData.safetyPreferences.emergencyContact;
        }
        if (typeof confirmationData.safetyPreferences.publicMeetingRequired === 'boolean') {
          activity.publicMeetingRequired = confirmationData.safetyPreferences.publicMeetingRequired;
        }
        if (typeof confirmationData.safetyPreferences.safetyCheckin === 'boolean') {
          activity.safetyCheckin = confirmationData.safetyPreferences.safetyCheckin;
        }
      }

      // If all participants have confirmed, mark as confirmed
      if (activity.participants.length === activity.confirmedBy.length) {
        activity.status = 'confirmed';
        activity.confirmedDate = activity.suggestedDate;
      }

      activity.lastModifiedBy = new mongoose.Types.ObjectId(userId);
      await activity.save();

      return activity;
    } catch (error) {
      console.error('Error confirming activity:', error);
      throw error;
    }
  }

  // Submit activity feedback
  static async submitActivityFeedback(
    activityId: string,
    userId: string,
    feedbackData: {
      rating: number;
      feedback?: string;
      photos?: string[];
      wouldRepeat: boolean;
    }
  ): Promise<IActivityPlan> {
    try {
      const activity = await ActivityPlan.findById(activityId);
      if (!activity) {
        throw new Error('Activity not found');
      }

      // Verify user is participant
      if (!activity.participants.some(p => p.toString() === userId)) {
        throw new Error('Not authorized to provide feedback for this activity');
      }

      // Check if user already provided feedback
      const existingFeedback = activity.feedback?.find(
        f => f.participantId.toString() === userId
      );

      if (existingFeedback) {
        // Update existing feedback
        existingFeedback.rating = feedbackData.rating;
        existingFeedback.feedback = feedbackData.feedback;
        existingFeedback.photos = feedbackData.photos || [];
        existingFeedback.wouldRepeat = feedbackData.wouldRepeat;
        existingFeedback.submittedAt = new Date();
      } else {
        // Add new feedback
        if (!activity.feedback) {
          activity.feedback = [];
        }

        activity.feedback.push({
          participantId: new mongoose.Types.ObjectId(userId),
          rating: feedbackData.rating,
          feedback: feedbackData.feedback,
          photos: feedbackData.photos || [],
          wouldRepeat: feedbackData.wouldRepeat,
          submittedAt: new Date()
        });
      }

      // Update overall rating
      if (activity.feedback && activity.feedback.length > 0) {
        const totalRating = activity.feedback.reduce((sum, feedback) => sum + feedback.rating, 0);
        activity.overallRating = Math.round((totalRating / activity.feedback.length) * 10) / 10;
      }

      // Add photos to activity if provided
      if (feedbackData.photos && feedbackData.photos.length > 0) {
        if (!activity.photos) {
          activity.photos = [];
        }
        activity.photos.push(...feedbackData.photos);
      }

      await activity.save();

      return activity;
    } catch (error) {
      console.error('Error submitting activity feedback:', error);
      throw error;
    }
  }
}