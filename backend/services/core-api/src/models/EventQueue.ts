import mongoose from 'mongoose';

export interface IEventQueue {
  eventType?: string;
  payload?: Record<string, unknown>;
  status?: string;
  attempts?: number;
  availableAt?: Date;
  [key: string]: any;
}

const eventQueueSchema = new mongoose.Schema(
  {
    eventType: { type: String, index: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, default: 'pending', index: true },
    attempts: { type: Number, default: 0 },
    availableAt: { type: Date, default: Date.now, index: true },
    lastError: { type: String },
  },
  { timestamps: true, strict: false },
);

const EventQueue = mongoose.models.EventQueue || mongoose.model('EventQueue', eventQueueSchema);

export default EventQueue as mongoose.Model<any>;
