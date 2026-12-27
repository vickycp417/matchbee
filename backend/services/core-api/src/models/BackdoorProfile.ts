import mongoose from 'mongoose';

const backdoorProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    profile: { type: mongoose.Schema.Types.Mixed, default: {} },
    preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, strict: false },
);

const BackdoorProfile = (mongoose.models.BackdoorProfile || mongoose.model('BackdoorProfile', backdoorProfileSchema)) as mongoose.Model<any>;

export { BackdoorProfile };
export default BackdoorProfile;
