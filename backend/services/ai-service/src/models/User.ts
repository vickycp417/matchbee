import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: String,
    gender: String,
    dateOfBirth: mongoose.Schema.Types.Mixed,
    interests: { type: [String], default: [] },
    location: mongoose.Schema.Types.Mixed,
    sexualPreferences: mongoose.Schema.Types.Mixed,
    isActive: { type: Boolean, default: true, index: true },
    mode: { type: String, default: 'swipeSizzle' },
  },
  { timestamps: true, strict: false },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User as mongoose.Model<any>;
