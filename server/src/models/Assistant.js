import mongoose from 'mongoose';

const { Schema } = mongoose;

const conversationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New conversation', maxlength: 120 },
  },
  { timestamps: true },
);

const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'AiConversation', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    message: { type: String, required: true, maxlength: 8000 },
    sources: { type: [{ label: String, kind: String, id: String }], default: [] },
    suggestedAction: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);
messageSchema.index({ conversationId: 1, createdAt: 1 });

export const AiConversation = mongoose.model('AiConversation', conversationSchema);
export const AiMessage = mongoose.model('AiMessage', messageSchema);
