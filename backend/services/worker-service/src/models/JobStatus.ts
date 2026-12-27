import mongoose, { Document } from 'mongoose';

export interface IJobStatus extends Document {
  jobId: string;
  jobType: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  retryCount: number;
  maxRetries: number;
  lastRun?: Date;
  nextRun?: Date;
  lastError?: string;
  data?: Record<string, unknown>;
}

const jobStatusSchema = new mongoose.Schema<IJobStatus>({
  jobId: { type: String, required: true, unique: true, index: true },
  jobType: { type: String, required: true, index: true },
  status: { type: String, enum: ['pending', 'running', 'completed', 'failed'], default: 'pending', index: true },
  retryCount: { type: Number, default: 0, min: 0 },
  maxRetries: { type: Number, default: 3, min: 0 },
  lastRun: Date,
  nextRun: Date,
  lastError: String,
  data: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true, strict: false });

export const JobStatus = mongoose.models.JobStatus || mongoose.model<IJobStatus>('JobStatus', jobStatusSchema);
