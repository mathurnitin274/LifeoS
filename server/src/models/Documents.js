import mongoose from 'mongoose';

const { Schema } = mongoose;

const documentSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    type: {
      type: String,
      enum: ['resume', 'certificate', 'marksheet', 'bill', 'warranty', 'id', 'other'],
      default: 'other',
      index: true,
    },
    folder: { type: String, default: 'General', maxlength: 60, index: true },
    tags: { type: [String], default: [] },
    fileKey: { type: String, default: '' },
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    issueDate: Date,
    expiryDate: { type: Date, index: true },
    extractedText: { type: String, default: '', maxlength: 20000 },
    notes: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true },
);
documentSchema.index({ userId: 1, title: 'text', extractedText: 'text', tags: 'text' });

export const Document = mongoose.model('Document', documentSchema);
