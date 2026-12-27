import { RoamProfile } from '../../../models/RoamProfile';
import { RoamChat } from '../../../models/RoamChat';
import  User  from '../../../models/User';
import mongoose from 'mongoose';

export interface IncidentReport {
  id?: string;
  reporterId: string;
  reportedUserId: string;
  chatId?: string;
  activityId?: string;
  
  incidentType: 'harassment' | 'safety_violation' | 'inappropriate_behavior' | 'no_show' | 'minor_concern' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  
  description: string;
  location?: {
    name: string;
    coordinates?: [number, number];
  };
  
  evidence?: {
    screenshots: string[];
    messages: string[];
    additionalFiles: string[];
  };
  
  timestamp: Date;
  status: 'pending' | 'under_review' | 'resolved' | 'dismissed';
  
  // Admin handling
  assignedTo?: string;
  adminNotes?: string;
  resolution?: string;
  resolvedAt?: Date;
  
  // Automated flags
  autoFlags: {
    suspiciousPattern: boolean;
    multipleReports: boolean;
    severityEscalation: boolean;
  };
}

export interface SafetyMeasure {
  type: 'warning' | 'temporary_suspension' | 'permanent_ban' | 'profile_restriction' | 'chat_monitoring';
  userId: string;
  reason: string;
  duration?: number; // in hours, null for permanent
  appliedAt: Date;
  appliedBy: string;
}

export class RoamIncidentService {

  /**
   * Submit an incident report
   */
  async submitIncidentReport(report: Omit<IncidentReport, 'id' | 'timestamp' | 'status' | 'autoFlags'>): Promise<IncidentReport> {
    const incidentReport: IncidentReport = {
      ...report,
      id: new mongoose.Types.ObjectId().toString(),
      timestamp: new Date(),
      status: 'pending',
      autoFlags: {
        suspiciousPattern: false,
        multipleReports: false,
        severityEscalation: false
      }
    };

    // Check for automated flags
    await this.checkAutomatedFlags(incidentReport);

    // Add safety flag to reported user's profile
    await this.addSafetyFlag(report.reportedUserId, {
      type: report.incidentType,
      reportedAt: new Date(),
      reportedBy: new mongoose.Types.ObjectId(report.reporterId),
      description: report.description,
      resolved: false
    });

    // Trigger automated safety measures if needed
    if (incidentReport.severity === 'critical' || incidentReport.autoFlags.multipleReports) {
      await this.triggerAutomatedSafetyMeasures(report.reportedUserId, incidentReport);
    }

    // Send notification to chat if applicable
    if (report.chatId) {
      await this.addIncidentNotificationToChat(report.chatId, incidentReport);
    }

    // Store incident report (in a real implementation, this would be in a separate IncidentReport model)
    console.log('Incident report submitted:', incidentReport);

    return incidentReport;
  }

  /**
   * Check for automated flags based on user history and patterns
   */
  private async checkAutomatedFlags(report: IncidentReport): Promise<void> {
    const reportedUser = await RoamProfile.findOne({ userId: report.reportedUserId });
    
    if (!reportedUser) return;

    // Check for multiple reports
    const recentReports = reportedUser.safetyFlags.filter(flag => 
      flag.reportedAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
    );
    
    if (recentReports.length >= 2) {
      report.autoFlags.multipleReports = true;
    }

    // Check for suspicious patterns
    const harassmentReports = reportedUser.safetyFlags.filter(flag => 
      flag.type === 'harassment' || flag.type === 'inappropriate_behavior'
    );
    
    if (harassmentReports.length >= 2) {
      report.autoFlags.suspiciousPattern = true;
    }

    // Check for severity escalation
    const previousSeverities = reportedUser.safetyFlags.map(flag => {
      switch (flag.type) {
        case 'harassment': return 'high';
        case 'safety_violation': return 'high';
        case 'inappropriate_behavior': return 'medium';
        case 'no_show': return 'low';
        default: return 'low';
      }
    });

    if (previousSeverities.includes('medium') && report.severity === 'high') {
      report.autoFlags.severityEscalation = true;
    }
  }

  /**
   * Add safety flag to user's roam profile
   */
  private async addSafetyFlag(
    userId: string, 
    flag: {
      type: string;
      reportedAt: Date;
      reportedBy: mongoose.Types.ObjectId;
      description: string;
      resolved: boolean;
    }
  ): Promise<void> {
    await RoamProfile.findOneAndUpdate(
      { userId },
      { $push: { safetyFlags: flag } }
    );
  }

  /**
   * Trigger automated safety measures
   */
  async triggerAutomatedSafetyMeasures(userId: string, report: IncidentReport): Promise<void> {
    const measures: SafetyMeasure[] = [];

    // Critical incidents or multiple reports trigger immediate measures
    if (report.severity === 'critical') {
      measures.push({
        type: 'temporary_suspension',
        userId,
        reason: `Critical incident report: ${report.incidentType}`,
        duration: 24, // 24 hours
        appliedAt: new Date(),
        appliedBy: 'system'
      });
    } else if (report.autoFlags.multipleReports) {
      measures.push({
        type: 'profile_restriction',
        userId,
        reason: 'Multiple safety reports received',
        duration: 72, // 72 hours
        appliedAt: new Date(),
        appliedBy: 'system'
      });
    }

    // Apply harassment-specific measures
    if (report.incidentType === 'harassment') {
      measures.push({
        type: 'chat_monitoring',
        userId,
        reason: 'Harassment report - enabling chat monitoring',
        duration: 168, // 1 week
        appliedAt: new Date(),
        appliedBy: 'system'
      });
    }

    // Execute safety measures
    for (const measure of measures) {
      await this.applySafetyMeasure(measure);
    }
  }

  /**
   * Apply safety measure to user
   */
  private async applySafetyMeasure(measure: SafetyMeasure): Promise<void> {
    switch (measure.type) {
      case 'temporary_suspension':
        await this.suspendUser(measure.userId, measure.duration!);
        break;
      case 'profile_restriction':
        await this.restrictProfile(measure.userId, measure.duration!);
        break;
      case 'chat_monitoring':
        await this.enableChatMonitoring(measure.userId, measure.duration!);
        break;
      case 'permanent_ban':
        await this.banUser(measure.userId);
        break;
    }

    console.log(`Applied safety measure: ${measure.type} to user ${measure.userId}`);
  }

  /**
   * Add incident notification to chat
   */
  private async addIncidentNotificationToChat(chatId: string, report: IncidentReport): Promise<void> {
    const notificationMessage = {
      senderId: new mongoose.Types.ObjectId('000000000000000000000000'), // System message
      content: '⚠️ An incident has been reported in this chat. Our safety team has been notified and will review the situation. Please continue to prioritize your safety.',
      messageType: 'safety-alert' as any,
      timestamp: new Date(),
      status: 'sent' as any
    };

    await RoamChat.findByIdAndUpdate(chatId, {
      $push: { messages: notificationMessage }
    });
  }

  /**
   * Detect suspicious behavior patterns
   */
  async detectSuspiciousBehavior(userId: string, chatId: string): Promise<{
    suspicious: boolean;
    reasons: string[];
    riskLevel: 'low' | 'medium' | 'high';
  }> {
    const chat = await RoamChat.findById(chatId);
    const profile = await RoamProfile.findOne({ userId });
    
    if (!chat || !profile) {
      return { suspicious: false, reasons: [], riskLevel: 'low' };
    }

    const reasons: string[] = [];
    let riskLevel: 'low' | 'medium' | 'high' = 'low';

    // Check message patterns
    const userMessages = chat.messages.filter(msg => msg.senderId.toString() === userId);
    
    // Rapid messaging (more than 10 messages in 5 minutes)
    const recentMessages = userMessages.filter(msg => 
      msg.timestamp > new Date(Date.now() - 5 * 60 * 1000)
    );
    
    if (recentMessages.length > 10) {
      reasons.push('Excessive messaging frequency');
      riskLevel = 'medium';
    }

    // Inappropriate content detection (simplified)
    const inappropriateKeywords = ['meet now', 'come over', 'private place', 'no one will know'];
    const hasInappropriateContent = userMessages.some(msg => 
      inappropriateKeywords.some(keyword => 
        msg.content.toLowerCase().includes(keyword)
      )
    );

    if (hasInappropriateContent) {
      reasons.push('Potentially inappropriate content detected');
      riskLevel = 'high';
    }

    // Check for pressure tactics
    const pressureKeywords = ['hurry', 'urgent', 'now or never', 'last chance'];
    const hasPressureTactics = userMessages.some(msg =>
      pressureKeywords.some(keyword =>
        msg.content.toLowerCase().includes(keyword)
      )
    );

    if (hasPressureTactics) {
      reasons.push('Pressure tactics detected');
      riskLevel = riskLevel === 'high' ? 'high' : 'medium';
    }

    // Check safety flags history
    if (profile.safetyFlags.length > 0) {
      reasons.push('Previous safety concerns reported');
      riskLevel = 'medium';
    }

    return {
      suspicious: reasons.length > 0,
      reasons,
      riskLevel
    };
  }

  /**
   * Block user interaction
   */
  async blockUser(blockerId: string, blockedUserId: string, reason: string): Promise<void> {
    // Add blocked user to blocker's profile
    await RoamProfile.findOneAndUpdate(
      { userId: blockerId },
      { 
        $addToSet: { 
          blockedUsers: {
            userId: new mongoose.Types.ObjectId(blockedUserId),
            blockedAt: new Date(),
            reason
          }
        }
      }
    );

    // Deactivate any active chats between the users
    await RoamChat.updateMany(
      { 
        participants: { 
          $all: [
            new mongoose.Types.ObjectId(blockerId),
            new mongoose.Types.ObjectId(blockedUserId)
          ]
        }
      },
      { $set: { isActive: false } }
    );
  }

  /**
   * Safety measure implementation methods
   */
  private async suspendUser(userId: string, durationHours: number): Promise<void> {
    const suspensionEnd = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    
    await RoamProfile.findOneAndUpdate(
      { userId },
      { 
        $set: { 
          suspended: true,
          suspensionEnd,
          isActive: false
        }
      }
    );
  }

  private async restrictProfile(userId: string, durationHours: number): Promise<void> {
    const restrictionEnd = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    
    await RoamProfile.findOneAndUpdate(
      { userId },
      { 
        $set: { 
          profileRestricted: true,
          restrictionEnd,
          currentlyAvailable: false
        }
      }
    );
  }

  private async enableChatMonitoring(userId: string, durationHours: number): Promise<void> {
    const monitoringEnd = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    
    await RoamProfile.findOneAndUpdate(
      { userId },
      { 
        $set: { 
          chatMonitoring: true,
          monitoringEnd
        }
      }
    );
  }

  private async banUser(userId: string): Promise<void> {
    await RoamProfile.findOneAndUpdate(
      { userId },
      { 
        $set: { 
          banned: true,
          isActive: false,
          currentlyAvailable: false
        }
      }
    );
  }

  /**
   * Get incident report by ID
   */
  async getIncidentReport(reportId: string): Promise<IncidentReport | null> {
    // In a real implementation, this would query the IncidentReport model
    console.log(`Retrieving incident report: ${reportId}`);
    return null;
  }

  /**
   * Update incident report status
   */
  async updateIncidentStatus(
    reportId: string, 
    status: 'under_review' | 'resolved' | 'dismissed',
    adminNotes?: string,
    resolution?: string
  ): Promise<void> {
    // In a real implementation, this would update the IncidentReport model
    console.log(`Updating incident ${reportId} to status: ${status}`);
    
    if (status === 'resolved' && resolution) {
      // Update the safety flag in the user's profile
      await RoamProfile.updateMany(
        { 'safetyFlags.reportedAt': { $exists: true } },
        { 
          $set: { 
            'safetyFlags.$.resolved': true,
            'safetyFlags.$.resolvedAt': new Date(),
            'safetyFlags.$.adminNotes': adminNotes
          }
        }
      );
    }
  }
}

export const roamIncidentService = new RoamIncidentService();