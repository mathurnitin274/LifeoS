import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import Joi from 'joi';
import { AiConversation, AiMessage, Task, Event, Transaction, JobApplication, Habit, Document, User } from '../../models/index.js';
import { asyncHandler, notFound, badRequest } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { buildContext } from '../../services/context.js';
import { askLLM, aiConfigured } from '../../services/llm.js';
import { answer } from './engine.js';

const router = Router();
router.use(requireAuth);

const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, message: { error: 'Slow down a moment — the assistant allows 20 questions a minute.' } });

const askSchema = Joi.object({
  message: Joi.string().min(1).max(600).required(),
  conversationId: Joi.string().hex().length(24).allow(null, ''),
  consent: Joi.boolean().default(false),
});

const actionSchema = Joi.object({
  type: Joi.string().valid('create_task', 'complete_task', 'create_event', 'log_habit', 'open_page').required(),
  payload: Joi.object().unknown(true).required(),
  confirmed: Joi.boolean().required(),
});

router.get('/conversations', asyncHandler(async (req, res) => {
  const items = await AiConversation.find({ userId: req.userId }).sort({ updatedAt: -1 }).limit(30).lean();
  res.json({ items, providerConnected: aiConfigured() });
}));

router.get('/conversations/:id', asyncHandler(async (req, res) => {
  const convo = await AiConversation.findOne({ _id: req.params.id, userId: req.userId });
  if (!convo) throw notFound('Conversation not found');
  const messages = await AiMessage.find({ conversationId: convo._id, userId: req.userId }).sort({ createdAt: 1 }).limit(200).lean();
  res.json({ conversation: convo, messages });
}));

router.delete('/conversations/:id', asyncHandler(async (req, res) => {
  const out = await AiConversation.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Conversation not found');
  await AiMessage.deleteMany({ conversationId: out._id, userId: req.userId });
  res.json({ ok: true });
}));

router.post('/message', aiLimiter, validate(askSchema), asyncHandler(async (req, res) => {
  const { message, consent } = req.body;
  const user = await User.findById(req.userId).select('aiConsent name');
  if (!user) throw notFound('Account not found');

  if (consent && !user.aiConsent) {
    user.aiConsent = true;
    await user.save();
  }
  if (!user.aiConsent) {
    throw badRequest('The assistant needs your consent before it can read your records. Enable it in Settings, or send consent: true with your question.');
  }

  let convo = req.body.conversationId
    ? await AiConversation.findOne({ _id: req.body.conversationId, userId: req.userId })
    : null;
  if (!convo) {
    convo = await AiConversation.create({ userId: req.userId, title: message.slice(0, 60) });
  }

  await AiMessage.create({ conversationId: convo._id, userId: req.userId, role: 'user', message });

  const ctx = await buildContext(req.userId);
  const local = answer(message, ctx);

  let text = local.text;
  let mode = 'rules';

  const llmText = await askLLM([
    {
      role: 'system',
      content:
        'You are the LifeOS assistant. Answer only from the provided JSON context about the user. Be brief, concrete and use the user\'s own numbers. Never invent records. Never claim to change data — you can only suggest actions.',
    },
    { role: 'user', content: `Context: ${JSON.stringify(ctx)}\n\nQuestion: ${message}` },
  ]);

  if (llmText) {
    text = llmText;
    mode = 'llm';
  }

  const assistantMsg = await AiMessage.create({
    conversationId: convo._id,
    userId: req.userId,
    role: 'assistant',
    message: text,
    sources: local.sources.slice(0, 6),
    suggestedAction: local.suggestedAction,
  });

  convo.updatedAt = new Date();
  if (convo.title === 'New conversation') convo.title = message.slice(0, 60);
  await convo.save();

  res.json({
    conversationId: convo._id,
    message: assistantMsg,
    mode,
    sources: local.sources.slice(0, 6),
    suggestedAction: local.suggestedAction,
  });
}));

/** Every mutation the assistant proposes lands here and only runs when confirmed === true. */
router.post('/action', validate(actionSchema), asyncHandler(async (req, res) => {
  const { type, payload, confirmed } = req.body;
  if (!confirmed) return res.status(202).json({ pendingConfirmation: true, type, payload });

  switch (type) {
    case 'create_task': {
      const item = await Task.create({
        userId: req.userId,
        title: String(payload.title || 'New task').slice(0, 160),
        priority: ['low', 'medium', 'high'].includes(payload.priority) ? payload.priority : 'medium',
        dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
        description: String(payload.description || '').slice(0, 2000),
      });
      return res.status(201).json({ done: true, type, item });
    }
    case 'complete_task': {
      const item = await Task.findOneAndUpdate(
        { _id: payload.id, userId: req.userId },
        { status: 'done', completedAt: new Date() },
        { new: true },
      );
      if (!item) throw notFound('Task not found');
      return res.json({ done: true, type, item });
    }
    case 'create_event': {
      if (!payload.startAt) throw badRequest('An event needs a start time');
      const item = await Event.create({
        userId: req.userId,
        title: String(payload.title || 'Event').slice(0, 160),
        startAt: new Date(payload.startAt),
        endAt: payload.endAt ? new Date(payload.endAt) : null,
      });
      return res.status(201).json({ done: true, type, item });
    }
    case 'log_habit': {
      const habit = await Habit.findOne({ _id: payload.id, userId: req.userId });
      if (!habit) throw notFound('Habit not found');
      return res.json({ done: true, type, item: habit });
    }
    default:
      return res.json({ done: true, type, navigated: payload.page || null });
  }
}));

/** Draft plan: pending tasks spread across the day, returned for review (nothing is written). */
router.get('/draft-plan', asyncHandler(async (req, res) => {
  const tasks = await Task.find({ userId: req.userId, status: { $ne: 'done' } }).sort({ priority: -1, dueAt: 1 }).limit(6).lean();
  const slots = ['09:00', '10:30', '12:00', '14:30', '16:00', '18:00'];
  res.json({
    draft: tasks.map((t, i) => ({
      time: slots[i],
      title: t.title,
      taskId: t._id,
      priority: t.priority,
      reason: t.dueAt ? 'Has a due date' : 'No date — pulled forward',
    })),
    requiresConfirmation: true,
  });
}));

/** Unlinked documents help the assistant answer metadata questions without opening files. */
router.get('/sources', asyncHandler(async (req, res) => {
  const ctx = await buildContext(req.userId);
  const counts = {
    tasks: ctx.tasks.length,
    events: ctx.events.length,
    transactions: ctx.money.categoryTotals.length,
    applications: ctx.applications.length,
    documents: ctx.documents.length,
    habits: ctx.habits.length,
  };
  const extras = await Promise.all([
    JobApplication.countDocuments({ userId: req.userId }),
    Transaction.countDocuments({ userId: req.userId }),
    Document.countDocuments({ userId: req.userId }),
  ]);
  res.json({
    counts: { ...counts, applicationsTotal: extras[0], transactionsTotal: extras[1], documentsTotal: extras[2] },
    providerConnected: aiConfigured(),
    consent: true,
  });
}));

export default router;
