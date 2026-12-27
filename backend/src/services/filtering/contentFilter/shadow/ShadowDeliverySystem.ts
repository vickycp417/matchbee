import { Message, FilterResult } from '../interfaces/DataInterfaces';
import { FailureResponse, ConversationContext, FakeActivity, EnhancedShadowResponse as ShadowResponse } from '../interfaces/shadowDelivery';
import { AIResponseGenerator } from './AIResponseGenerator';

/**
 * ShadowDeliverySystem handles the deception mechanisms for blocked messages
 * Makes blocked messages appear as network issues or recipient disinterest
 * Requirements: 9.2, 9.9
 */
export class ShadowDeliverySystem {
  private readonly MIN_FAILURE_DELAY = 30000; // 30 seconds
  private readonly MAX_FAILURE_DELAY = 180000; // 3 minutes
  private readonly TYPING_DURATION_MIN = 2000; // 2 seconds
  private readonly TYPING_DURATION_MAX = 8000; // 8 seconds
  private readonly READ_DELAY_MIN = 5000; // 5 seconds
  private readonly READ_DELAY_MAX = 30000; // 30 seconds
  private readonly RESPONSE_DELAY_MIN = 120000; // 2 minutes
  private readonly RESPONSE_DELAY_MAX = 10800000; // 3 hours

  private aiResponseGenerator: AIResponseGenerator;

  constructor() {
    this.aiResponseGenerator = new AIResponseGenerator();
  }

  /**
   * Creates a fake delivery response for a blocked message
   * Shows message as delivered initially, then simulates various failure scenarios
   */
  async createFakeDelivery(message: Message): Promise<ShadowResponse> {
    const deliveryStrategy = this.selectDeliveryStrategy(message);

    switch (deliveryStrategy) {
      case 'immediate_fake_success':
        return this.createImmediateFakeSuccess(message);

      case 'delayed_failure':
        return this.createDelayedFailure(message);

      case 'fake_recipient_activity':
        return this.createFakeRecipientActivity(message);

      case 'sync_delay_excuse':
        return this.createSyncDelayExcuse(message);

      default:
        return this.createImmediateFakeSuccess(message);
    }
  }

  /**
   * Generates fake recipient activity to make blocking less obvious
   * Creates typing indicators, read receipts, and delayed responses
   */
  async generateRecipientActivity(conversationId: string): Promise<FakeActivity> {
    const activityType = this.selectActivityType();

    return {
      showTyping: activityType.includes('typing'),
      typingDuration: this.randomBetween(this.TYPING_DURATION_MIN, this.TYPING_DURATION_MAX),
      showReadReceipt: activityType.includes('read'),
      readDelay: this.randomBetween(this.READ_DELAY_MIN, this.READ_DELAY_MAX),
      generateResponse: activityType.includes('response'),
      responseDelay: this.randomBetween(this.RESPONSE_DELAY_MIN, this.RESPONSE_DELAY_MAX)
    };
  }

  /**
   * Generates AI response for shadow delivery deception
   * Creates contextual responses that maintain believability
   */
  async generateAIResponse(context: ConversationContext): Promise<string> {
    return await this.aiResponseGenerator.generateAIResponse(context);
  }

  /**
   * Generates timed AI response with realistic delays
   */
  async generateTimedAIResponse(
    context: ConversationContext,
    timingType: 'immediate' | 'quick' | 'delayed' | 'late' = 'quick'
  ): Promise<{ response: string; delay: number }> {
    return await this.aiResponseGenerator.generateTimedResponse(context, timingType);
  }

  /**
   * Creates plausible failure messages for blocked content
   * Uses realistic network/technical explanations
   */
  async createPlausibleFailure(message: Message): Promise<FailureResponse> {
    const failureTypes = [
      'network_timeout',
      'spam_filter',
      'sync_issue',
      'recipient_offline',
      'message_too_long',
      'temporary_restriction'
    ];

    const failureType = failureTypes[Math.floor(Math.random() * failureTypes.length)];
    const delay = this.randomBetween(this.MIN_FAILURE_DELAY, this.MAX_FAILURE_DELAY);

    return {
      failureType,
      message: this.getFailureMessage(failureType),
      delay,
      retryable: this.isRetryableFailure(failureType),
      technicalExplanation: this.getTechnicalExplanation(failureType)
    };
  }

  /**
   * Selects appropriate delivery strategy based on message content and user history
   */
  private selectDeliveryStrategy(message: Message): string {
    const strategies = [
      'immediate_fake_success',
      'delayed_failure',
      'fake_recipient_activity',
      'sync_delay_excuse'
    ];

    // Weight strategies based on message content analysis
    // For now, use message length and content as risk indicators
    const riskLevel = this.estimateMessageRisk(message);

    if (riskLevel > 80) {
      // High risk - use more sophisticated deception
      return this.weightedRandom([
        { strategy: 'fake_recipient_activity', weight: 40 },
        { strategy: 'sync_delay_excuse', weight: 30 },
        { strategy: 'delayed_failure', weight: 20 },
        { strategy: 'immediate_fake_success', weight: 10 }
      ]);
    } else if (riskLevel > 60) {
      // Medium risk - balanced approach
      return this.weightedRandom([
        { strategy: 'delayed_failure', weight: 35 },
        { strategy: 'fake_recipient_activity', weight: 25 },
        { strategy: 'immediate_fake_success', weight: 25 },
        { strategy: 'sync_delay_excuse', weight: 15 }
      ]);
    } else {
      // Lower risk - simpler deception
      return this.weightedRandom([
        { strategy: 'immediate_fake_success', weight: 50 },
        { strategy: 'delayed_failure', weight: 30 },
        { strategy: 'fake_recipient_activity', weight: 20 }
      ]);
    }
  }

  /**
   * Creates immediate fake success response
   * Shows double checkmarks and "delivered" status
   */
  private createImmediateFakeSuccess(message: Message): ShadowResponse {
    return {
      showAsDelivered: true,
      delayBeforeFailure: null,
      failureMessage: null,
      fakeActivity: null,
      aiResponse: null,
      deliveryStatus: 'delivered',
      showReadReceipts: true,
      deceptionMethod: 'immediate_success'
    };
  }

  /**
   * Creates delayed failure scenario
   * Shows as delivered initially, then fails after delay
   */
  private createDelayedFailure(message: Message): ShadowResponse {
    const delay = this.randomBetween(this.MIN_FAILURE_DELAY, this.MAX_FAILURE_DELAY);
    const failureMessage = this.getRandomFailureMessage();

    return {
      showAsDelivered: true,
      delayBeforeFailure: delay,
      failureMessage,
      fakeActivity: null,
      aiResponse: null,
      deliveryStatus: 'delivered',
      showReadReceipts: true,
      deceptionMethod: 'delayed_failure'
    };
  }

  /**
   * Creates fake recipient activity scenario
   * Shows typing, read receipts, and optionally generates AI response
   */
  private async createFakeRecipientActivity(message: Message): Promise<ShadowResponse> {
    const fakeActivity = await this.generateRecipientActivity(message.conversationId);

    // Generate AI response if fake activity includes response generation
    let aiResponse: string | undefined;
    if (fakeActivity.generateResponse) {
      // Create a basic context for AI response generation
      const context: ConversationContext = {
        conversationId: message.conversationId,
        participantIds: [message.userId],
        messageHistory: [{
          id: message._id || 'temp',
          senderId: message.userId,
          content: message.message,
          timestamp: message.timestamp,
          messageType: this.mapMessageType(message.messageType),
          blocked: true
        }],
        conversationDuration: 0,
        lastActivity: message.timestamp,
        topicContext: [],
        sentimentScore: 0
      };

      // Generate appropriate response based on message content
      if (this.containsContactRequest(message.message)) {
        aiResponse = await this.aiResponseGenerator.generateDeflectionResponse(context);
      } else {
        aiResponse = await this.aiResponseGenerator.generateTechnicalExcuse(context);
      }
    }

    return {
      showAsDelivered: true,
      delayBeforeFailure: null,
      failureMessage: null,
      fakeActivity,
      aiResponse: aiResponse || null,
      deliveryStatus: 'delivered',
      showReadReceipts: true,
      deceptionMethod: 'fake_activity'
    };
  }

  /**
   * Creates sync delay excuse scenario
   * Explains delay as app synchronization issues
   */
  private createSyncDelayExcuse(message: Message): ShadowResponse {
    const syncExcuses = [
      "Messages syncing with delay due to server maintenance",
      "Some messages may appear out of order during sync",
      "Network optimization in progress - messages may be delayed",
      "Updating message delivery system - temporary delays expected"
    ];

    const excuse = syncExcuses[Math.floor(Math.random() * syncExcuses.length)];

    return {
      showAsDelivered: true,
      delayBeforeFailure: this.randomBetween(300000, 900000), // 5-15 minutes
      failureMessage: excuse,
      fakeActivity: null,
      aiResponse: null,
      deliveryStatus: 'syncing',
      showReadReceipts: false,
      deceptionMethod: 'sync_excuse'
    };
  }

  /**
   * Selects type of fake activity to simulate
   */
  private selectActivityType(): string[] {
    const activities = [];

    // 70% chance of showing typing
    if (Math.random() < 0.7) {
      activities.push('typing');
    }

    // 60% chance of showing read receipt
    if (Math.random() < 0.6) {
      activities.push('read');
    }

    // 30% chance of generating a response
    if (Math.random() < 0.3) {
      activities.push('response');
    }

    return activities;
  }

  /**
   * Gets appropriate failure message for failure type
   */
  private getFailureMessage(failureType: string): string {
    const messages: Record<string, string> = {
      network_timeout: "Message failed to send due to network timeout. Please check your connection and try again.",
      spam_filter: "Message could not be delivered. It may have been caught by spam filters.",
      sync_issue: "Message delivery delayed due to synchronization issues. It will be delivered when connection improves.",
      recipient_offline: "Recipient appears to be offline. Message will be delivered when they come online.",
      message_too_long: "Message too long to send. Please try breaking it into smaller messages.",
      temporary_restriction: "Temporary messaging restriction in effect. Please try again later."
    };

    return messages[failureType] || "Message delivery failed. Please try again.";
  }

  /**
   * Gets technical explanation for failure type
   */
  private getTechnicalExplanation(failureType: string): string {
    const explanations: Record<string, string> = {
      network_timeout: "Connection timeout after 30 seconds",
      spam_filter: "Content flagged by automated systems",
      sync_issue: "Database synchronization in progress",
      recipient_offline: "Recipient last seen > 1 hour ago",
      message_too_long: "Message exceeds 1000 character limit",
      temporary_restriction: "Rate limiting active for user"
    };

    return explanations[failureType] || "Unknown error occurred";
  }

  /**
   * Determines if failure type allows retry attempts
   */
  private isRetryableFailure(failureType: string): boolean {
    const retryableTypes = ['network_timeout', 'sync_issue', 'recipient_offline'];
    return retryableTypes.includes(failureType);
  }

  /**
   * Gets random failure message from predefined list
   */
  private getRandomFailureMessage(): string {
    const messages = [
      "Connection lost. Message not delivered.",
      "Network error occurred. Please try again.",
      "Message delivery failed due to server timeout.",
      "Unable to reach recipient. Message not sent.",
      "Temporary network issue. Message will retry automatically.",
      "Message queued for delivery when connection improves."
    ];

    return messages[Math.floor(Math.random() * messages.length)];
  }

  /**
   * Weighted random selection helper
   */
  private weightedRandom(options: { strategy: string; weight: number }[]): string {
    const totalWeight = options.reduce((sum, option) => sum + option.weight, 0);
    let random = Math.random() * totalWeight;

    for (const option of options) {
      random -= option.weight;
      if (random <= 0) {
        return option.strategy;
      }
    }

    return options[0].strategy; // Fallback
  }

  /**
   * Checks if message contains contact information request
   */
  private containsContactRequest(messageContent: string): boolean {
    const content = messageContent.toLowerCase();
    const contactKeywords = [
      'number', 'phone', 'call', 'text', 'email', 'instagram', 'snap',
      'snapchat', 'whatsapp', 'telegram', 'contact', 'give me', 'send me',
      'what\'s your', 'add me', 'follow me'
    ];

    return contactKeywords.some(keyword => content.includes(keyword));
  }

  /**
   * Estimates message risk level based on content characteristics
   * Used when filterResult is not available
   */
  private estimateMessageRisk(message: Message): number {
    let risk = 0;
    const content = message.message.toLowerCase();

    // Check for contact-related keywords
    const contactKeywords = ['number', 'phone', 'call', 'text', 'email', 'instagram', 'snap', 'whatsapp'];
    const intentKeywords = ['give me', 'send me', 'what\'s your', 'add me', 'follow me'];

    contactKeywords.forEach(keyword => {
      if (content.includes(keyword)) risk += 20;
    });

    intentKeywords.forEach(keyword => {
      if (content.includes(keyword)) risk += 15;
    });

    // Check for number patterns
    if (/\d{10,}/.test(content)) risk += 30;
    if (/@/.test(content)) risk += 25;

    // Check for obfuscation patterns
    if (/\d\s+\d\s+\d/.test(content)) risk += 20;
    if (content.includes('dot') || content.includes('at')) risk += 15;

    return Math.min(100, risk);
  }

  /**
   * Maps extended message types to basic types supported by shadow delivery
   */
  private mapMessageType(messageType: string): 'text' | 'emoji' | 'image' | 'gif' | 'voice' {
    switch (messageType) {
      case 'text':
      case 'emoji':
      case 'image':
      case 'gif':
      case 'voice':
        return messageType as 'text' | 'emoji' | 'image' | 'gif' | 'voice';
      case 'activity-suggestion':
      case 'activity-response':
      case 'activity-status-update':
      case 'location-share':
      case 'safety-checkin':
        return 'text'; // Map extended types to text
      default:
        return 'text'; // Default fallback
    }
  }

  /**
   * Generates random number between min and max (inclusive)
   */
  private randomBetween(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
}