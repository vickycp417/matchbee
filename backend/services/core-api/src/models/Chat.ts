import mongoose from 'mongoose';

export interface IMessage {
  senderId?: string | mongoose.Types.ObjectId;
  content?: string;
  messageType?: string;
  timestamp?: Date;
  createdAt?: Date;
  [key: string]: any;
}

const chatSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.Mixed, index: true },
    participants: { type: [mongoose.Schema.Types.Mixed], default: [], index: true },
    messages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    mode: { type: String, default: 'swipeSizzle', index: true },
    isActive: { type: Boolean, default: true, index: true },
    encryptionKey: { type: String },
    lastMessageAt: { type: Date },
  },
  { timestamps: true, strict: false },
);

chatSchema.index({ participants: 1, updatedAt: -1 });

const Chat = mongoose.models.Chat || mongoose.model('Chat', chatSchema);

export default Chat as mongoose.Model<any>;
