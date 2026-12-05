import mongoose from 'mongoose';

const { Schema } = mongoose;

const transactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['income', 'expense'], required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', index: true },
    categoryName: { type: String, default: 'Uncategorised', maxlength: 40 },
    date: { type: Date, required: true, index: true },
    note: { type: String, default: '', maxlength: 300 },
    method: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'other'], default: 'upi' },
  },
  { timestamps: true },
);
transactionSchema.index({ userId: 1, date: -1 });

const budgetSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    categoryName: { type: String, default: 'Everything', maxlength: 40 },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    limitAmount: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);
budgetSchema.index({ userId: 1, month: 1, categoryName: 1 }, { unique: true });

export const Transaction = mongoose.model('Transaction', transactionSchema);
export const Budget = mongoose.model('Budget', budgetSchema);
