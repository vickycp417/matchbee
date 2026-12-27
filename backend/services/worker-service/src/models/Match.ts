import mongoose, { Model } from 'mongoose';

export interface IMatch {
  userId?: mongoose.Types.ObjectId | string;
  targetUserId?: mongoose.Types.ObjectId | string;
  users?: Array<{ userId?: mongoose.Types.ObjectId | string; _id?: mongoose.Types.ObjectId | string }>;
  isMatch?: boolean;
  status?: string;
  mode?: string;
  createdAt?: Date;
}

const matchSchema = new mongoose.Schema<IMatch>({
  userId: { type: mongoose.Schema.Types.ObjectId, index: true },
  targetUserId: { type: mongoose.Schema.Types.ObjectId, index: true },
  users: { type: [mongoose.Schema.Types.Mixed], default: [] },
  isMatch: { type: Boolean, default: false, index: true },
  status: { type: String, default: 'pending', index: true },
  mode: { type: String, default: 'swipeSizzle', index: true },
}, { timestamps: true, strict: false });

matchSchema.index({ mode: 1, status: 1, createdAt: 1 });

export const Match = (mongoose.models.Match as Model<IMatch> | undefined)
  || mongoose.model<IMatch>('Match', matchSchema);
