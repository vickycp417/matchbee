import mongoose from 'mongoose';

const datingPostSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, index: true },
    content: { type: String, default: '' },
    media: { type: [mongoose.Schema.Types.Mixed], default: [] },
    photos: { type: [mongoose.Schema.Types.Mixed], default: [] },
    likes: { type: [mongoose.Schema.Types.Mixed], default: [] },
    comments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    visibility: { type: String, default: 'public', index: true },
    status: { type: String, default: 'active', index: true },
  },
  { timestamps: true, strict: false },
);

const DatingPost = mongoose.models.DatingPost || mongoose.model('DatingPost', datingPostSchema);

export default DatingPost as mongoose.Model<any>;
