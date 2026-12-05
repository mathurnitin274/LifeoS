import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import Joi from 'joi';
import { User, Category, Task, Event, Transaction, Budget, JobApplication, Interview, PracticeLog, Document, Habit, HabitLog, AiConversation, AiMessage } from '../../models/index.js';
import { asyncHandler, conflict, unauthorized, badRequest } from '../../utils/httpError.js';
import { signAccess, signRefresh, verifyRefresh, setRefreshCookie, clearRefreshCookie, refreshCookieName } from '../../utils/token.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in a few minutes.' },
});

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(80).required(),
  email: Joi.string().email({ tlds: false }).max(160).required(),
  password: Joi.string().min(8).max(72).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email({ tlds: false }).required(),
  password: Joi.string().required(),
});

const profileSchema = Joi.object({
  name: Joi.string().min(2).max(80),
  currency: Joi.string().max(6),
  timezone: Joi.string().max(60),
  goals: Joi.array().items(Joi.string().max(120)).max(6),
  aiConsent: Joi.boolean(),
});

const DEFAULT_CATEGORIES = [
  { name: 'Deep work', type: 'task', color: '#3f6152' },
  { name: 'Admin', type: 'task', color: '#8a6a4f' },
  { name: 'Learning', type: 'task', color: '#5b6b8c' },
  { name: 'Food', type: 'expense', color: '#b4552d' },
  { name: 'Travel', type: 'expense', color: '#5b6b8c' },
  { name: 'Bills', type: 'expense', color: '#8a6a4f' },
  { name: 'Education', type: 'expense', color: '#3f6152' },
  { name: 'Shopping', type: 'expense', color: '#a8763e' },
  { name: 'Stipend', type: 'income', color: '#3f6152' },
  { name: 'Freelance', type: 'income', color: '#5b6b8c' },
];

const tokensFor = (user) => ({ accessToken: signAccess(user._id), refreshToken: signRefresh(user._id) });

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) throw conflict('An account with that email already exists');

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    await Category.insertMany(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: user._id })));

    const { accessToken, refreshToken } = tokensFor(user);
    setRefreshCookie(res, refreshToken);
    res.status(201).json({ user: user.toPublic(), accessToken });
  }),
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
    if (!user) throw unauthorized('Email or password is incorrect');
    const ok = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!ok) throw unauthorized('Email or password is incorrect');

    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, refreshToken } = tokensFor(user);
    setRefreshCookie(res, refreshToken);
    res.json({ user: user.toPublic(), accessToken });
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[refreshCookieName];
    if (!token) throw unauthorized('No refresh token');
    try {
      const payload = verifyRefresh(token);
      const user = await User.findById(payload.sub);
      if (!user) throw unauthorized('Account no longer exists');
      const { accessToken, refreshToken } = tokensFor(user);
      setRefreshCookie(res, refreshToken);
      res.json({ user: user.toPublic(), accessToken });
    } catch {
      throw unauthorized('Refresh token is invalid or expired');
    }
  }),
);

router.post('/logout', (_req, res) => {
  clearRefreshCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw unauthorized();
  res.json({ user: user.toPublic() });
}));

router.patch('/me', requireAuth, validate(profileSchema), asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.userId, req.body, { new: true });
  res.json({ user: user.toPublic() });
}));

router.post('/export', requireAuth, asyncHandler(async (req, res) => {
  const uid = req.userId;
  const [user, tasks, events, transactions, budgets, applications, interviews, practice, documents, habits, habitLogs, conversations, messages] = await Promise.all([
    User.findById(uid), Task.find({ userId: uid }), Event.find({ userId: uid }), Transaction.find({ userId: uid }),
    Budget.find({ userId: uid }), JobApplication.find({ userId: uid }), Interview.find({ userId: uid }),
    PracticeLog.find({ userId: uid }), Document.find({ userId: uid }), Habit.find({ userId: uid }),
    HabitLog.find({ userId: uid }), AiConversation.find({ userId: uid }), AiMessage.find({ userId: uid }),
  ]);
  res.json({
    exportedAt: new Date().toISOString(),
    user: user?.toPublic(),
    tasks, events, transactions, budgets, applications, interviews, practice, documents, habits, habitLogs, conversations, messages,
  });
}));

router.delete('/me', requireAuth, validate(Joi.object({ confirm: Joi.string().valid('DELETE').required() })), asyncHandler(async (req, res) => {
  const uid = req.userId;
  const habitIds = (await Habit.find({ userId: uid }).select('_id')).map((h) => h._id);
  await Promise.all([
    Task.deleteMany({ userId: uid }), Event.deleteMany({ userId: uid }), Transaction.deleteMany({ userId: uid }),
    Budget.deleteMany({ userId: uid }), JobApplication.deleteMany({ userId: uid }), Interview.deleteMany({ userId: uid }),
    PracticeLog.deleteMany({ userId: uid }), Document.deleteMany({ userId: uid }), Habit.deleteMany({ userId: uid }),
    HabitLog.deleteMany({ $or: [{ userId: uid }, { habitId: { $in: habitIds } }] }),
    AiConversation.deleteMany({ userId: uid }), AiMessage.deleteMany({ userId: uid }),
    Category.deleteMany({ userId: uid }), User.deleteOne({ _id: uid }),
  ]);
  clearRefreshCookie(res);
  res.json({ ok: true });
}));

export default router;
