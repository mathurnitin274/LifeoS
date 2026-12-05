import mongoose from 'mongoose';

const { Schema } = mongoose;

const habitSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    frequency: { type: String, enum: ['daily', 'weekly'], default: 'daily' },
    targetCount: { type: Number, default: 1, min: 1, max: 30 },
    color: { type: String, default: '#3f6152' },
    icon: { type: String, default: 'spark' },
    active: { type: Boolean, default: true, index: true },
    pausedAt: Date,
    startDate: { type: Date, default: Date.now },
    reminderAt: { type: String, default: '20:00' },
  },
  { timestamps: true },
);
habitSchema.index({ userId: 1, active: 1 });

const habitLogSchema = new Schema(
  {
    habitId: { type: Schema.Types.ObjectId, ref: 'Habit', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    logDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    completed: { type: Boolean, default: true },
    note: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true },
);
habitLogSchema.index({ habitId: 1, logDate: 1 }, { unique: true });

export const Habit = mongoose.model('Habit', habitSchema);
export const HabitLog = mongoose.model('HabitLog', habitLogSchema);
