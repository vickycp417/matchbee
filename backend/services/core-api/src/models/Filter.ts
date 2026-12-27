import mongoose from 'mongoose';

const filterSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, index: true },
    mode: { type: String, index: true },
    minAge: { type: Number },
    maxAge: { type: Number },
    maxDistance: { type: Number },
    gender: { type: mongoose.Schema.Types.Mixed },
    interests: { type: [String], default: [] },
    preferences: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true, strict: false },
);

filterSchema.index({ userId: 1, mode: 1 });

const Filter = mongoose.models.Filter || mongoose.model('Filter', filterSchema);

export default Filter as mongoose.Model<any>;
