import mongoose from 'mongoose';

const { Schema } = mongoose;

const categorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    type: { type: String, enum: ['task', 'expense', 'income'], required: true },
    color: { type: String, default: '#8a6a4f' },
    icon: { type: String, default: 'dot' },
  },
  { timestamps: true },
);
categorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });

const taskSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 2000 },
    dueAt: { type: Date, index: true },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium', index: true },
    status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo', index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    recurrence: { type: String, enum: ['none', 'daily', 'weekly', 'monthly'], default: 'none' },
    completedAt: Date,
    tags: { type: [String], default: [] },
  },
  { timestamps: true },
);
taskSchema.index({ userId: 1, dueAt: 1, status: 1 });

const eventSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date },
    location: { type: String, default: '', maxlength: 160 },
    notes: { type: String, default: '', maxlength: 1200 },
    applicationId: { type: Schema.Types.ObjectId, ref: 'JobApplication' },
    color: { type: String, default: '#3f6152' },
  },
  { timestamps: true },
);
eventSchema.index({ userId: 1, startAt: 1 });

const reminderSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entityType: { type: String, enum: ['task', 'event', 'document', 'interview', 'habit'], required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true, maxlength: 160 },
    remindAt: { type: Date, required: true, index: true },
    status: { type: String, enum: ['scheduled', 'sent', 'dismissed'], default: 'scheduled', index: true },
    channel: { type: String, enum: ['in-app', 'email'], default: 'in-app' },
  },
  { timestamps: true },
);
reminderSchema.index({ userId: 1, status: 1, remindAt: 1 });

export const Category = mongoose.model('Category', categorySchema);
export const Task = mongoose.model('Task', taskSchema);
export const Event = mongoose.model('Event', eventSchema);
export const Reminder = mongoose.model('Reminder', reminderSchema);
