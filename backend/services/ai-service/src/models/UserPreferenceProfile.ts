import mongoose from 'mongoose';

const userPreferenceProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    mode: { type: String, default: 'swipeSizzle' },
    learnedPreferences: {
      agePreference: { min: Number, max: Number, confidence: Number },
      interestPreferences: { type: [mongoose.Schema.Types.Mixed], default: [] },
      lifestylePreferences: { type: [mongoose.Schema.Types.Mixed], default: [] },
      physicalPreferences: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    behaviorPatterns: {
      swipeVelocity: { type: Number, default: 0 },
      peakActivityHours: { type: [Number], default: [] },
      averageViewDuration: { type: Number, default: 0 },
      chatInitiationRate: { type: Number, default: 0 },
    },
    successMetrics: {
      matchRate: { type: Number, default: 0 },
      chatRate: { type: Number, default: 0 },
      meetupRate: { type: Number, default: 0 },
      longTermSuccessRate: { type: Number, default: 0 },
    },
    lastUpdated: { type: Date, default: Date.now },
    confidenceScore: { type: Number, default: 0 },
  },
  { timestamps: true, strict: false },
);

userPreferenceProfileSchema.index({ userId: 1, mode: 1 });

const UserPreferenceProfile = mongoose.models.UserPreferenceProfile ||
  mongoose.model('UserPreferenceProfile', userPreferenceProfileSchema);
export default UserPreferenceProfile as mongoose.Model<any>;
