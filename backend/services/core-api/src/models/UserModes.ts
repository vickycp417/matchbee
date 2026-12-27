import mongoose from 'mongoose';

const userModesSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    activeMode: { type: String, default: 'swipeSizzle' },
    modes: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, strict: false },
);

userModesSchema.index({ userId: 1 });

const UserModes = mongoose.models.UserModes || mongoose.model('UserModes', userModesSchema);

export { UserModes };
export default UserModes as mongoose.Model<any>;
