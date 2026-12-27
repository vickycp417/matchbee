import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, index: true },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, index: true },
    swipeType: { type: String, enum: ['like', 'pass', 'superlike'] },
    isMatch: { type: Boolean, default: false, index: true },
    mode: { type: String, default: 'swipeSizzle', index: true },
  },
  { timestamps: true, strict: false },
);

const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
export default Match as mongoose.Model<any>;
