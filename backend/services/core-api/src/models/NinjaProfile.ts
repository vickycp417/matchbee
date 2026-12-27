import mongoose from 'mongoose';

const ninjaProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    profile: { type: mongoose.Schema.Types.Mixed, default: {} },
    preferences: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true, index: true },
    anonymityEnabled: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false },
);

const NinjaProfile = (mongoose.models.NinjaProfile || mongoose.model('NinjaProfile', ninjaProfileSchema)) as mongoose.Model<any>;

export { NinjaProfile };
export default NinjaProfile;
