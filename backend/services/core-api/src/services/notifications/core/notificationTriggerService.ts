/**
 * Notification Trigger Service Stub
 * Handles triggering notifications for various events
 * This is a stub implementation - full implementation should call the Worker Service
 */

export class NotificationTriggerService {
  static async onNewMessage(
    chatId: string,
    senderId: string,
    recipientId: string,
    messagePreview: string
  ): Promise<void> {
    // Stub implementation - logs the notification trigger
    console.log(`[NotificationTrigger] New message notification for ${recipientId} from ${senderId}`);
    // In production, this should call the Worker Service via workerServiceClient
  }

  static async onMatchCreated(
    userId: string,
    matchedUserId: string
  ): Promise<void> {
    console.log(`[NotificationTrigger] Match created notification for ${userId}`);
  }

  static async onProfileViewed(
    userId: string,
    viewerId: string
  ): Promise<void> {
    console.log(`[NotificationTrigger] Profile viewed notification for ${userId}`);
  }

  static async onModeChanged(
    userId: string,
    newMode: string
  ): Promise<void> {
    console.log(`[NotificationTrigger] Mode changed notification for ${userId} to ${newMode}`);
  }
}
