import mongoose, { Document } from 'mongoose';

export interface INotificationToken extends Document {
  userId: string;
  fcmToken: string;
  deviceType: 'ios' | 'android' | 'web';
  isActive: boolean;
}

const notificationTokenSchema = new mongoose.Schema<INotificationToken>({
  userId: { type: String, required: true, index: true },
  fcmToken: { type: String, required: true, unique: true },
  deviceType: { type: String, enum: ['ios', 'android', 'web'], required: true },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true, strict: false });

const notificationSettingsSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  matchesEnabled: { type: Boolean, default: true },
  messagesEnabled: { type: Boolean, default: true },
  likesEnabled: { type: Boolean, default: true },
  remindersEnabled: { type: Boolean, default: true },
  profileViewsEnabled: { type: Boolean, default: true },
  swipeFatigueEnabled: { type: Boolean, default: true },
  popularityBoostEnabled: { type: Boolean, default: true },
  superLikesEnabled: { type: Boolean, default: true },
  locationMatchesEnabled: { type: Boolean, default: true },
  safetyAlertsEnabled: { type: Boolean, default: true },
  weeklyRecapEnabled: { type: Boolean, default: true },
  quietHoursStart: String,
  quietHoursEnd: String,
}, { timestamps: true, strict: false });

const notificationHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  type: { type: String, required: true, index: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
  priority: { type: String, default: 'medium' },
  status: { type: String, enum: ['pending', 'sent', 'delivered', 'opened', 'failed'], default: 'pending', index: true },
  errorMessage: String,
  deliveredAt: Date,
  openedAt: Date,
}, { timestamps: true, strict: false });

export const NotificationToken = mongoose.models.NotificationToken || mongoose.model<INotificationToken>('NotificationToken', notificationTokenSchema);
export const NotificationSettings = mongoose.models.NotificationSettings || mongoose.model('NotificationSettings', notificationSettingsSchema);
export const NotificationHistory = mongoose.models.NotificationHistory || mongoose.model('NotificationHistory', notificationHistorySchema);
