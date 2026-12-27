import mongoose, { Document, Model } from 'mongoose';

export interface IChallenge extends Document {
  name: string;
  description: string;
  type: string;
  target: number;
  reward: number;
  active: boolean;
}

const challengeSchema = new mongoose.Schema<IChallenge>({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  type: { type: String, required: true, index: true },
  target: { type: Number, required: true, min: 1 },
  reward: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true, index: true },
}, { timestamps: true, strict: false });

export const Challenge = (mongoose.models.Challenge as Model<IChallenge> | undefined) ||
  mongoose.model<IChallenge>('Challenge', challengeSchema);
