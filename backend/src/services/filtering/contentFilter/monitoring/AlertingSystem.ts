import { EventEmitter } from 'events';
import { ViolationAlert } from './MonitoringService';

export interface AlertChannel {
  id: string;
  name: string;
  type: 'email' | 'webhook' | 'slack' | 'sms';
  enabled: boolean;
  config: EmailConfig | WebhookConfig | SlackConfig | SMSConfig;
  filters: AlertFilter[];
}

export interface EmailConfig {
  recipients: string[];
  subject: string;
  template: string;
  smtpConfig?: {
    host: string;
    port: number;
    secure: boolean;
    auth: {
      user: string;
      pass: string;
    };
  };
}

export interface WebhookConfig {
  url: string;
  method: 'POST' | 'PUT';
  headers: { [key: string]: string };
  payload: any;
  timeout: number;
  retries: number;
}

export interface SlackConfig {
  webhookUrl: string;
  channel: string;
  username: string;
  iconEmoji: string;
}

export interface SMSConfig {
  provider: 'twilio' | 'aws-sns';
  phoneNumbers: string[];
  config: any;
}

export interface AlertFilter {
  field: keyof ViolationAlert;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'in';
  value: any;
}

export interface AlertNotification {
  id: string;
  alertId: string;
  channelId: string;
  status: 'pending' | 'sent' | 'failed' | 'retrying';
  attempts: number;
  lastAttempt: Date;
  error?: string;
  sentAt?: Date;
}

export class AlertingSystem extends EventEmitter {
  private channels: Map<string, AlertChannel> = new Map();
  private notifications: Map<string, AlertNotification> = new Map();
  private retryQueue: AlertNotification[] = [];
  private maxRetries = 3;
  private retryDelay = 60000; // 1 minute

  constructor() {
    super();
    this.initializeDefaultChannels();
    this.startRetryProcessor();
  }

  /**
   * Add an alert channel
   */
  addChannel(channel: AlertChannel): void {
    this.channels.set(channel.id, channel);
    console.log(`Alert channel added: ${channel.name} (${channel.type})`);
  }

  /**
   * Remove an alert channel
   */
  removeChannel(channelId: string): boolean {
    const removed = this.channels.delete(channelId);
    if (removed) {
      console.log(`Alert channel removed: ${channelId}`);
    }
    return removed;
  }

  /**
   * Update an alert channel
   */
  updateChannel(channelId: string, updates: Partial<AlertChannel>): boolean {
    const channel = this.channels.get(channelId);
    if (!channel) return false;

    const updatedChannel = { ...channel, ...updates };
    this.channels.set(channelId, updatedChannel);
    console.log(`Alert channel updated: ${channelId}`);
    return true;
  }

  /**
   * Get all channels
   */
  getChannels(): AlertChannel[] {
    return Array.from(this.channels.values());
  }

  /**
   * Get channel by ID
   */
  getChannel(channelId: string): AlertChannel | undefined {
    return this.channels.get(channelId);
  }

  /**
   * Send alert to all matching channels
   */
  async sendAlert(alert: ViolationAlert): Promise<void> {
    const matchingChannels = this.getMatchingChannels(alert);
    
    if (matchingChannels.length === 0) {
      console.log(`No matching channels for alert: ${alert._id}`);
      return;
    }

    const promises = matchingChannels.map(channel => 
      this.sendToChannel(alert, channel)
    );

    await Promise.allSettled(promises);
  }

  /**
   * Send alert to specific channel
   */
  private async sendToChannel(alert: ViolationAlert, channel: AlertChannel): Promise<void> {
    if (!channel.enabled) {
      console.log(`Channel ${channel.id} is disabled, skipping alert`);
      return;
    }

    const notificationId = `${alert._id}_${channel.id}_${Date.now()}`;
    const notification: AlertNotification = {
      id: notificationId,
      alertId: alert._id!.toString(),
      channelId: channel.id,
      status: 'pending',
      attempts: 0,
      lastAttempt: new Date()
    };

    this.notifications.set(notificationId, notification);

    try {
      await this.executeChannelSend(alert, channel, notification);
      notification.status = 'sent';
      notification.sentAt = new Date();
      console.log(`Alert sent successfully to ${channel.name}`);
    } catch (error) {
      notification.status = 'failed';
      notification.error = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Failed to send alert to ${channel.name}:`, error);
      
      // Add to retry queue if under max retries
      if (notification.attempts < this.maxRetries) {
        this.retryQueue.push(notification);
      }
    }

    notification.attempts++;
    this.notifications.set(notificationId, notification);
  }

  /**
   * Execute the actual sending based on channel type
   */
  private async executeChannelSend(
    alert: ViolationAlert, 
    channel: AlertChannel, 
    notification: AlertNotification
  ): Promise<void> {
    switch (channel.type) {
      case 'email':
        await this.sendEmail(alert, channel.config as EmailConfig);
        break;
      case 'webhook':
        await this.sendWebhook(alert, channel.config as WebhookConfig);
        break;
      case 'slack':
        await this.sendSlack(alert, channel.config as SlackConfig);
        break;
      case 'sms':
        await this.sendSMS(alert, channel.config as SMSConfig);
        break;
      default:
        throw new Error(`Unsupported channel type: ${channel.type}`);
    }
  }

  /**
   * Send email notification
   */
  private async sendEmail(alert: ViolationAlert, config: EmailConfig): Promise<void> {
    // This would integrate with an email service like SendGrid, AWS SES, or nodemailer
    const emailContent = this.formatEmailContent(alert, config);
    
    console.log(`Sending email alert to: ${config.recipients.join(', ')}`);
    console.log(`Subject: ${config.subject}`);
    console.log(`Content: ${emailContent}`);
    
    // Simulate email sending
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // In real implementation:
    // const transporter = nodemailer.createTransporter(config.smtpConfig);
    // await transporter.sendMail({
    //   from: config.smtpConfig.auth.user,
    //   to: config.recipients.join(','),
    //   subject: config.subject,
    //   html: emailContent
    // });
  }

  /**
   * Send webhook notification
   */
  private async sendWebhook(alert: ViolationAlert, config: WebhookConfig): Promise<void> {
    const payload = this.formatWebhookPayload(alert, config);
    
    console.log(`Sending webhook to: ${config.url}`);
    console.log(`Payload:`, payload);
    
    // Simulate webhook sending
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // In real implementation:
    // const response = await fetch(config.url, {
    //   method: config.method,
    //   headers: {
    //     'Content-Type': 'application/json',
    //     ...config.headers
    //   },
    //   body: JSON.stringify(payload),
    //   signal: AbortSignal.timeout(config.timeout)
    // });
    // 
    // if (!response.ok) {
    //   throw new Error(`Webhook failed: ${response.status} ${response.statusText}`);
    // }
  }

  /**
   * Send Slack notification
   */
  private async sendSlack(alert: ViolationAlert, config: SlackConfig): Promise<void> {
    const slackMessage = this.formatSlackMessage(alert, config);
    
    console.log(`Sending Slack message to: ${config.channel}`);
    console.log(`Message:`, slackMessage);
    
    // Simulate Slack sending
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // In real implementation:
    // const response = await fetch(config.webhookUrl, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(slackMessage)
    // });
    // 
    // if (!response.ok) {
    //   throw new Error(`Slack webhook failed: ${response.status}`);
    // }
  }

  /**
   * Send SMS notification
   */
  private async sendSMS(alert: ViolationAlert, config: SMSConfig): Promise<void> {
    const smsContent = this.formatSMSContent(alert);
    
    console.log(`Sending SMS to: ${config.phoneNumbers.join(', ')}`);
    console.log(`Content: ${smsContent}`);
    
    // Simulate SMS sending
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // In real implementation, integrate with Twilio or AWS SNS:
    // if (config.provider === 'twilio') {
    //   const client = twilio(config.config.accountSid, config.config.authToken);
    //   for (const phoneNumber of config.phoneNumbers) {
    //     await client.messages.create({
    //       body: smsContent,
    //       from: config.config.fromNumber,
    //       to: phoneNumber
    //     });
    //   }
    // }
  }

  /**
   * Get channels that match alert filters
   */
  private getMatchingChannels(alert: ViolationAlert): AlertChannel[] {
    return Array.from(this.channels.values()).filter(channel => {
      if (!channel.enabled) return false;
      
      return channel.filters.every(filter => {
        const alertValue = alert[filter.field];
        
        switch (filter.operator) {
          case 'equals':
            return alertValue === filter.value;
          case 'contains':
            return String(alertValue).includes(String(filter.value));
          case 'greater_than':
            return Number(alertValue) > Number(filter.value);
          case 'less_than':
            return Number(alertValue) < Number(filter.value);
          case 'in':
            return Array.isArray(filter.value) && filter.value.includes(alertValue);
          default:
            return true;
        }
      });
    });
  }

  /**
   * Format email content
   */
  private formatEmailContent(alert: ViolationAlert, config: EmailConfig): string {
    const template = config.template || `
      <h2>Content Filter Alert</h2>
      <p><strong>Alert Type:</strong> {{alertType}}</p>
      <p><strong>Severity:</strong> {{severity}}</p>
      <p><strong>User ID:</strong> {{userId}}</p>
      <p><strong>Message:</strong> {{message}}</p>
      <p><strong>Timestamp:</strong> {{timestamp}}</p>
      <p><strong>Data:</strong> <pre>{{data}}</pre></p>
    `;

    return template
      .replace('{{alertType}}', alert.alertType)
      .replace('{{severity}}', alert.severity)
      .replace('{{userId}}', alert.userId)
      .replace('{{message}}', alert.message)
      .replace('{{timestamp}}', alert.timestamp.toISOString())
      .replace('{{data}}', JSON.stringify(alert.data, null, 2));
  }

  /**
   * Format webhook payload
   */
  private formatWebhookPayload(alert: ViolationAlert, config: WebhookConfig): any {
    const defaultPayload = {
      alert: {
        id: alert._id?.toString(),
        type: alert.alertType,
        severity: alert.severity,
        userId: alert.userId,
        message: alert.message,
        timestamp: alert.timestamp.toISOString(),
        data: alert.data
      },
      source: 'content-filter-system'
    };

    return config.payload ? { ...config.payload, ...defaultPayload } : defaultPayload;
  }

  /**
   * Format Slack message
   */
  private formatSlackMessage(alert: ViolationAlert, config: SlackConfig): any {
    const color = this.getSeverityColor(alert.severity);
    
    return {
      channel: config.channel,
      username: config.username,
      icon_emoji: config.iconEmoji,
      attachments: [{
        color,
        title: `Content Filter Alert: ${alert.alertType}`,
        fields: [
          { title: 'Severity', value: alert.severity, short: true },
          { title: 'User ID', value: alert.userId, short: true },
          { title: 'Message', value: alert.message, short: false },
          { title: 'Timestamp', value: alert.timestamp.toISOString(), short: true }
        ],
        footer: 'Content Filter System',
        ts: Math.floor(alert.timestamp.getTime() / 1000)
      }]
    };
  }

  /**
   * Format SMS content
   */
  private formatSMSContent(alert: ViolationAlert): string {
    return `ALERT: ${alert.alertType} - ${alert.severity}\nUser: ${alert.userId}\n${alert.message}`;
  }

  /**
   * Get color for Slack based on severity
   */
  private getSeverityColor(severity: string): string {
    switch (severity) {
      case 'CRITICAL': return 'danger';
      case 'HIGH': return 'warning';
      case 'MEDIUM': return 'good';
      case 'LOW': return '#36a64f';
      default: return 'good';
    }
  }

  /**
   * Initialize default alert channels
   */
  private initializeDefaultChannels(): void {
    // Default email channel
    this.addChannel({
      id: 'default-email',
      name: 'Default Email Alerts',
      type: 'email',
      enabled: false, // Disabled by default until configured
      config: {
        recipients: ['admin@example.com'],
        subject: 'Content Filter Alert - {{alertType}}',
        template: ''
      } as EmailConfig,
      filters: [
        { field: 'severity', operator: 'in', value: ['HIGH', 'CRITICAL'] }
      ]
    });

    // Default webhook channel
    this.addChannel({
      id: 'default-webhook',
      name: 'Default Webhook',
      type: 'webhook',
      enabled: false, // Disabled by default until configured
      config: {
        url: 'https://example.com/webhook',
        method: 'POST',
        headers: { 'Authorization': 'Bearer token' },
        payload: {},
        timeout: 5000,
        retries: 3
      } as WebhookConfig,
      filters: []
    });
  }

  /**
   * Start retry processor for failed notifications
   */
  private startRetryProcessor(): void {
    setInterval(() => {
      this.processRetryQueue();
    }, this.retryDelay);
  }

  /**
   * Process retry queue
   */
  private async processRetryQueue(): Promise<void> {
    if (this.retryQueue.length === 0) return;

    console.log(`Processing ${this.retryQueue.length} failed notifications for retry`);

    const toRetry = this.retryQueue.splice(0); // Take all items
    
    for (const notification of toRetry) {
      if (notification.attempts >= this.maxRetries) {
        console.log(`Max retries reached for notification ${notification.id}`);
        continue;
      }

      const channel = this.channels.get(notification.channelId);
      if (!channel) {
        console.log(`Channel ${notification.channelId} not found for retry`);
        continue;
      }

      // Find the original alert (in real implementation, this would come from database)
      console.log(`Retrying notification ${notification.id} (attempt ${notification.attempts + 1})`);
      
      // Add back to retry queue if it fails again
      notification.status = 'retrying';
      notification.lastAttempt = new Date();
      this.notifications.set(notification.id, notification);
    }
  }

  /**
   * Get notification statistics
   */
  getNotificationStats(): {
    total: number;
    sent: number;
    failed: number;
    pending: number;
    retrying: number;
  } {
    const notifications = Array.from(this.notifications.values());
    
    return {
      total: notifications.length,
      sent: notifications.filter(n => n.status === 'sent').length,
      failed: notifications.filter(n => n.status === 'failed').length,
      pending: notifications.filter(n => n.status === 'pending').length,
      retrying: notifications.filter(n => n.status === 'retrying').length
    };
  }

  /**
   * Clear old notifications
   */
  clearOldNotifications(olderThanDays: number = 7): number {
    const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
    const notifications = Array.from(this.notifications.entries());
    let cleared = 0;

    for (const [id, notification] of notifications) {
      if (notification.lastAttempt < cutoff) {
        this.notifications.delete(id);
        cleared++;
      }
    }

    console.log(`Cleared ${cleared} old notifications`);
    return cleared;
  }
}

export default AlertingSystem;