import mongoose from 'mongoose';

const userProfileRevealSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    mode: { type: String, required: true, index: true },
    revealStatus: { type: String, default: 'pending', index: true },
    revealedAt: { type: Date },
  },
  { timestamps: true, strict: false },
);

userProfileRevealSchema.statics.findBetweenUsers = function (
  userId: string,
  targetUserId: string,
  mode: string,
) {
  return this.findOne({
    mode,
    $or: [
      { userId, targetUserId },
      { userId: targetUserId, targetUserId: userId },
    ],
  });
};

interface UserProfileRevealModel extends mongoose.Model<any> {
  findBetweenUsers(userId: string, targetUserId: string, mode: string): Promise<any>;
}

const UserProfileReveal = (mongoose.models.UserProfileReveal ||
  mongoose.model('UserProfileReveal', userProfileRevealSchema)) as UserProfileRevealModel;

export default UserProfileReveal;
