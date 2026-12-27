import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, index: true },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, index: true },
    users: { type: [mongoose.Schema.Types.Mixed], default: [] },
    isMatch: { type: Boolean, default: false, index: true },
    status: { type: String, default: 'pending', index: true },
    mode: { type: String, default: 'swipeSizzle', index: true },
    action: { type: String },
    ghostMode: { type: Boolean, default: false },
    matchedAt: { type: Date },
  },
  { timestamps: true, strict: false },
);

matchSchema.index({ userId: 1, targetUserId: 1, mode: 1 });

const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);

export default Match as mongoose.Model<any>;
