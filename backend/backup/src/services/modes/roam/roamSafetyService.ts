import { RoamChat, IRoamChat } from '../../../models/RoamChat';
import { RoamProfile } from '../../../models/RoamProfile';
import  User  from '../../../models/User';
import mongoose from 'mongoose';

export interface SafetyTip {
  id: string;
  category: 'meeting' | 'location' | 'communication' | 'emergency' | 'general';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  applicableActivities?: string[];
}

export interface PublicLocationSuggestion {
  name: string;
  type: 'cafe' | 'restaurant' | 'park' | 'mall' | 'library' | 'community_center';
  address: string;
  coordinates: [number, number];
  safetyRating: number; // 1-5
  openHours: string;
  features: string[]; // ['well-lit', 'security', 'busy', 'parking']
}

export interface SafetyCheckIn {
  chatId: string;
  userId: string;
  scheduledTime: Date;
  actualCheckInTime?: Date;
  status: 'scheduled' | 'completed' | 'missed' | 'emergency';
  location?: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
  emergencyTriggered?: boolean;
}

export class RoamSafetyService {

  private safetyTips: SafetyTip[] = [
    {
      id: 'first_meeting',
      category: 'meeting',
      title: 'First Meeting Safety',
      description: 'Always meet in a public place for your first activity together. Choose busy locations like cafes, restaurants, or popular parks.',
      priority: 'high'
    },
    {
      id: 'tell_someone',
      category: 'emergency',
      title: 'Share Your Plans',
      description: 'Let a friend or family member know where you\'re going, who you\'re meeting, and when you expect to return.',
      priority: 'high'
    },
    {
      id: 'trust_instincts',
      category: 'general',
      title: 'Trust Your Instincts',
      description: 'If something feels off or uncomfortable, don\'t hesitate to leave or change plans. Your safety comes first.',
      priority: 'high'
    },
    {
      id: 'transportation',
      category: 'location',
      title: 'Plan Your Transportation',
      description: 'Have your own transportation or use rideshare services. Avoid getting rides from people you just met.',
      priority: 'medium'
    },
    {
      id: 'phone_charged',
      category: 'emergency',
      title: 'Keep Your Phone Charged',
      description: 'Ensure your phone is fully charged and consider bringing a portable charger for longer activities.',
      priority: 'medium'
    },
    {
      id: 'outdoor_activities',
      category: 'location',
      title: 'Outdoor Activity Safety',
      description: 'For hiking or outdoor activities, stick to well-marked trails and popular areas. Check weather conditions beforehand.',
      priority: 'medium',
      applicableActivities: ['hiking', 'outdoor', 'sports']
    },
    {
      id: 'nightlife_safety',
      category: 'meeting',
      title: 'Evening Activity Safety',
      description: 'For evening activities, choose well-lit venues with good security. Consider meeting earlier in the day for first meetings.',
      priority: 'high',
      applicableActivities: ['nightlife', 'concerts', 'dining']
    }
  ];

  /**
   * Get relevant safety tips for an activity
   */
  getSafetyTips(activityType?: string, isFirstMeeting: boolean = false): SafetyTip[] {
    let relevantTips = this.safetyTips.filter(tip => {
      if (activityType && tip.applicableActivities) {
        return tip.applicableActivities.includes(activityType);
      }
      return !tip.applicableActivities; // General tips
    });

    // Always include high priority tips for first meetings
    if (isFirstMeeting) {
      const firstMeetingTips = this.safetyTips.filter(tip => 
        tip.priority === 'high' && (tip.category === 'meeting' || tip.category === 'emergency')
      );
      relevantTips = [...new Set([...relevantTips, ...firstMeetingTips])];
    }

    return relevantTips.sort((a, b) => {
      const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  /**
   * Get public location suggestions based on activity type and user location
   */
  async getPublicLocationSuggestions(
    activityType: string,
    userLocation: [number, number],
    radius: number = 10
  ): Promise<PublicLocationSuggestion[]> {
    // In a real implementation, this would integrate with Google Places API or similar
    // For now, returning mock data based on activity type
    
    const suggestions: PublicLocationSuggestion[] = [];
    
    switch (activityType) {
      case 'dining':
        suggestions.push({
          name: 'Central Cafe & Bistro',
          type: 'restaurant',
          address: '123 Main Street',
          coordinates: [userLocation[0] + 0.01, userLocation[1] + 0.01],
          safetyRating: 5,
          openHours: '8:00 AM - 10:00 PM',
          features: ['well-lit', 'busy', 'security', 'parking']
        });
        break;
      
      case 'culture':
        suggestions.push({
          name: 'City Public Library',
          type: 'library',
          address: '456 Culture Ave',
          coordinates: [userLocation[0] + 0.005, userLocation[1] + 0.005],
          safetyRating: 5,
          openHours: '9:00 AM - 8:00 PM',
          features: ['security', 'well-lit', 'public']
        });
        break;
      
      case 'outdoor':
        suggestions.push({
          name: 'Riverside Park',
          type: 'park',
          address: '789 Park Road',
          coordinates: [userLocation[0] + 0.02, userLocation[1] - 0.01],
          safetyRating: 4,
          openHours: '6:00 AM - 9:00 PM',
          features: ['well-lit', 'busy', 'parking', 'security']
        });
        break;
      
      default:
        suggestions.push({
          name: 'Community Center',
          type: 'community_center',
          address: '321 Community Blvd',
          coordinates: [userLocation[0] + 0.015, userLocation[1] + 0.008],
          safetyRating: 5,
          openHours: '7:00 AM - 10:00 PM',
          features: ['security', 'well-lit', 'busy', 'parking']
        });
    }
    
    return suggestions;
  }

  /**
   * Schedule safety check-in for an activity
   */
  async scheduleSafetyCheckIn(
    chatId: string,
    userId: string,
    activityStartTime: Date,
    checkInIntervalMinutes: number = 60
  ): Promise<SafetyCheckIn> {
    const scheduledTime = new Date(activityStartTime.getTime() + (checkInIntervalMinutes * 60 * 1000));
    
    const checkIn: SafetyCheckIn = {
      chatId,
      userId,
      scheduledTime,
      status: 'scheduled'
    };

    // Store check-in in database (would need a SafetyCheckIn model)
    // For now, we'll add it to the chat document
    await RoamChat.findByIdAndUpdate(chatId, {
      $push: {
        'safetyCheckIns': checkIn
      }
    });

    return checkIn;
  }

  /**
   * Process safety check-in
   */
  async processSafetyCheckIn(
    checkInId: string,
    userId: string,
    location?: { latitude: number; longitude: number; accuracy: number }
  ): Promise<SafetyCheckIn> {
    // In a real implementation, this would update the SafetyCheckIn document
    const checkIn: SafetyCheckIn = {
      chatId: checkInId,
      userId,
      scheduledTime: new Date(),
      actualCheckInTime: new Date(),
      status: 'completed',
      location
    };

    return checkIn;
  }

  /**
   * Handle missed safety check-in
   */
  async handleMissedCheckIn(checkIn: SafetyCheckIn): Promise<void> {
    // Update check-in status
    checkIn.status = 'missed';
    
    // Get user's emergency contact
    const roamProfile = await RoamProfile.findOne({ userId: checkIn.userId });
    
    if (roamProfile?.emergencyContact) {
      // Send notification to emergency contact
      await this.notifyEmergencyContact(roamProfile.emergencyContact, checkIn);
    }
    
    // Send follow-up message to user
    await this.sendSafetyFollowUp(checkIn.chatId, checkIn.userId);
  }

  /**
   * Add safety tip message to chat
   */
  async addSafetyTipToChat(
    chatId: string,
    activityType: string,
    isFirstMeeting: boolean = false
  ): Promise<void> {
    const tips = this.getSafetyTips(activityType, isFirstMeeting);
    const highPriorityTips = tips.filter(tip => tip.priority === 'high').slice(0, 2);
    
    if (highPriorityTips.length > 0) {
      const tipMessage = {
        senderId: new mongoose.Types.ObjectId('000000000000000000000000'), // System message
        content: this.formatSafetyTipsMessage(highPriorityTips),
        messageType: 'safety-tip' as any,
        timestamp: new Date(),
        status: 'sent' as any
      };

      await RoamChat.findByIdAndUpdate(chatId, {
        $push: { messages: tipMessage }
      });
    }
  }

  /**
   * Update emergency contact in roam profile
   */
  async updateEmergencyContact(
    userId: string,
    emergencyContact: { name: string; phone: string; relationship: string }
  ): Promise<void> {
    await RoamProfile.findOneAndUpdate(
      { userId },
      { $set: { emergencyContact } }
    );
  }

  /**
   * Enable/disable safety check-ins for a chat
   */
  async toggleSafetyCheckIn(chatId: string, enabled: boolean): Promise<void> {
    await RoamChat.findByIdAndUpdate(chatId, {
      $set: { safetyCheckEnabled: enabled }
    });
  }

  /**
   * Get safety status for a user
   */
  async getSafetyStatus(userId: string): Promise<{
    hasEmergencyContact: boolean;
    safetyScore: number;
    verificationLevel: string;
    recentIncidents: number;
  }> {
    const roamProfile = await RoamProfile.findOne({ userId });
    
    if (!roamProfile) {
      throw new Error('Roam profile not found');
    }

    const hasEmergencyContact = !!roamProfile.emergencyContact;
    const safetyScore = roamProfile.trustScore.safetyRecord;
    
    let verificationLevel = 'basic';
    if (roamProfile.verificationBadges.identityVerified && roamProfile.verificationBadges.phoneVerified) {
      verificationLevel = 'verified';
    }
    if (roamProfile.verificationBadges.activityHostVerified) {
      verificationLevel = 'trusted';
    }

    const recentIncidents = roamProfile.safetyFlags.filter(flag => 
      !flag.resolved && 
      flag.reportedAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
    ).length;

    return {
      hasEmergencyContact,
      safetyScore,
      verificationLevel,
      recentIncidents
    };
  }

  /**
   * Private helper methods
   */
  private formatSafetyTipsMessage(tips: SafetyTip[]): string {
    let message = '🛡️ Safety Tips for your activity:\n\n';
    
    tips.forEach((tip, index) => {
      message += `${index + 1}. **${tip.title}**\n${tip.description}\n\n`;
    });
    
    message += 'Stay safe and have fun! 🌟';
    return message;
  }

  private async notifyEmergencyContact(
    emergencyContact: { name: string; phone: string; relationship: string },
    checkIn: SafetyCheckIn
  ): Promise<void> {
    // In a real implementation, this would send SMS or call the emergency contact
    console.log(`Notifying emergency contact ${emergencyContact.name} at ${emergencyContact.phone}`);
    console.log(`User missed safety check-in at ${checkIn.scheduledTime}`);
  }

  private async sendSafetyFollowUp(chatId: string, userId: string): Promise<void> {
    const followUpMessage = {
      senderId: new mongoose.Types.ObjectId('000000000000000000000000'), // System message
      content: '⚠️ We noticed you missed your safety check-in. Please let us know you\'re okay by sending a message. If this is an emergency, please contact local authorities immediately.',
      messageType: 'safety-alert' as any,
      timestamp: new Date(),
      status: 'sent' as any
    };

    await RoamChat.findByIdAndUpdate(chatId, {
      $push: { messages: followUpMessage }
    });
  }
}

export const roamSafetyService = new RoamSafetyService();