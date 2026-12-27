import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, index: true },
    phone: { type: String, trim: true, index: true },
    password: { type: String },
    googleId: { type: String, index: true },
    profileStatus: { type: String, default: 'pending' },
    profilePictures: { type: [mongoose.Schema.Types.Mixed], default: [] },
    bio: { type: String, default: '' },
    dateOfBirth: { type: mongoose.Schema.Types.Mixed },
    gender: { type: String },
    interests: { type: [String], default: [] },
    location: { type: mongoose.Schema.Types.Mixed },
    preferences: { type: mongoose.Schema.Types.Mixed },
    isActive: { type: Boolean, default: true },
    isOnline: { type: Boolean, default: false },
    lastActive: { type: Date },
  },
  { timestamps: true, strict: false },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User as mongoose.Model<any>;
