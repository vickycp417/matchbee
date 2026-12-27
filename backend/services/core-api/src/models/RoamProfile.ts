import mongoose from 'mongoose';

const roamProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    profile: { type: mongoose.Schema.Types.Mixed, default: {} },
    preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true, index: true },
    safetySettings: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, strict: false },
);

const RoamProfile = (mongoose.models.RoamProfile || mongoose.model('RoamProfile', roamProfileSchema)) as mongoose.Model<any>;

export { RoamProfile };
export default RoamProfile;
