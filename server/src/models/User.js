import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    avatarSeed: { type: String, default: () => Math.random().toString(36).slice(2, 8) },
    currency: { type: String, default: 'INR', maxlength: 6 },
    timezone: { type: String, default: 'Asia/Kolkata' },
    goals: { type: [String], default: [] },
    aiConsent: { type: Boolean, default: false },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    avatarSeed: this.avatarSeed,
    currency: this.currency,
    timezone: this.timezone,
    goals: this.goals,
    aiConsent: this.aiConsent,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
