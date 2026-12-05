import mongoose from 'mongoose';

const { Schema } = mongoose;

const applicationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    jobUrl: { type: String, default: '', maxlength: 500 },
    location: { type: String, default: '', maxlength: 120 },
    source: { type: String, enum: ['linkedin', 'naukri', 'referral', 'company', 'campus', 'other'], default: 'other' },
    appliedAt: { type: Date, default: Date.now, index: true },
    status: {
      type: String,
      enum: ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected'],
      default: 'saved',
      index: true,
    },
    salary: { type: Number, default: 0 },
    notes: { type: String, default: '', maxlength: 2000 },
    nextActionAt: { type: Date },
  },
  { timestamps: true },
);
applicationSchema.index({ userId: 1, status: 1, appliedAt: -1 });

const interviewSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: { type: Schema.Types.ObjectId, ref: 'JobApplication', required: true, index: true },
    scheduledAt: { type: Date, required: true, index: true },
    round: { type: String, default: 'Round 1', maxlength: 80 },
    mode: { type: String, enum: ['online', 'onsite', 'phone'], default: 'online' },
    notes: { type: String, default: '', maxlength: 2000 },
    outcome: { type: String, enum: ['pending', 'cleared', 'rejected'], default: 'pending' },
  },
  { timestamps: true },
);
interviewSchema.index({ userId: 1, scheduledAt: 1 });

const practiceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, maxlength: 60 },
    problemName: { type: String, required: true, maxlength: 160 },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    practicedAt: { type: Date, default: Date.now, index: true },
    minutes: { type: Number, default: 30, min: 1, max: 600 },
    result: { type: String, enum: ['solved', 'partial', 'stuck'], default: 'solved' },
    link: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true },
);
practiceSchema.index({ userId: 1, practicedAt: -1 });

export const JobApplication = mongoose.model('JobApplication', applicationSchema);
export const Interview = mongoose.model('Interview', interviewSchema);
export const PracticeLog = mongoose.model('PracticeLog', practiceSchema);
