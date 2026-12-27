import mongoose, { Document, Model } from 'mongoose';

export interface UserChallengeProgress {
  id: string;
  name: string;
  progress: number;
  target: number;
  completed: boolean;
  completedAt?: Date;
}

export interface GamificationStats {
  totalSwipes: number;
  totalMatches: number;
  totalMessages: number;
  streakDays: number;
}

export interface IGamification extends Document {
  userId: string;
  points: number;
  level: number;
  badges: string[];
  challenges: UserChallengeProgress[];
  stats: GamificationStats;
  createdAt: Date;
  updatedAt: Date;
}

const gamificationSchema = new mongoose.Schema<IGamification>({
  userId: { type: String, required: true, unique: true, index: true },
  points: { type: Number, default: 0, min: 0 },
  level: { type: Number, default: 1, min: 1 },
  badges: { type: [String], default: [] },
  challenges: {
    type: [{
      id: { type: String, required: true },
      name: { type: String, required: true },
      progress: { type: Number, default: 0, min: 0 },
      target: { type: Number, required: true, min: 1 },
      completed: { type: Boolean, default: false },
      completedAt: Date,
    }],
    default: [],
  },
  stats: {
    totalSwipes: { type: Number, default: 0, min: 0 },
    totalMatches: { type: Number, default: 0, min: 0 },
    totalMessages: { type: Number, default: 0, min: 0 },
    streakDays: { type: Number, default: 0, min: 0 },
  },
}, { timestamps: true, strict: false });

export const Gamification = (mongoose.models.Gamification as Model<IGamification> | undefined) ||
  mongoose.model<IGamification>('Gamification', gamificationSchema);
