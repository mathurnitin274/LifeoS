import { Router } from 'express';
import Joi from 'joi';
import { Habit, HabitLog } from '../../models/index.js';
import { asyncHandler, notFound, badRequest } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { addDays, dayKey, startOfWeek } from '../../utils/dates.js';

const router = Router();
router.use(requireAuth);

const habitSchema = Joi.object({
  title: Joi.string().max(120).required(),
  frequency: Joi.string().valid('daily', 'weekly'),
  targetCount: Joi.number().min(1).max(30),
  color: Joi.string().max(20),
  icon: Joi.string().max(20),
  reminderAt: Joi.string().pattern(/^\d{2}:\d{2}$/),
});

const logSchema = Joi.object({
  logDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
  completed: Joi.boolean().default(true),
  note: Joi.string().allow('').max(300),
});

/** Consecutive completed days ending today (or yesterday, so a streak survives until midnight). */
function streakFor(dates, today = dayKey()) {
  const set = new Set(dates);
  if (set.size === 0) return 0;
  let cursor = set.has(today) ? today : dayKey(addDays(new Date(), -1));
  if (!set.has(cursor)) return 0;
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = dayKey(addDays(new Date(`${cursor}T00:00:00`), -1));
  }
  return streak;
}

router.get('/habits', asyncHandler(async (req, res) => {
  const habits = await Habit.find({ userId: req.userId }).sort({ active: -1, createdAt: 1 }).lean();
  const since = dayKey(addDays(new Date(), -120));
  const logs = await HabitLog.find({ userId: req.userId, logDate: { $gte: since }, completed: true }).lean();

  const weekStart = dayKey(startOfWeek());
  const items = habits.map((h) => {
    const own = logs.filter((l) => String(l.habitId) === String(h._id));
    const dates = own.map((l) => l.logDate);
    const weekDates = dates.filter((d) => d >= weekStart);
    const last30 = dates.filter((d) => d >= dayKey(addDays(new Date(), -30)));

    return {
      ...h,
      streak: streakFor(dates),
      doneThisWeek: weekDates.length,
      last30Rate: Math.round((last30.length / 30) * 100),
      recentDates: dates.slice(-60),
      completedToday: dates.includes(dayKey()),
    };
  });

  // 12-week heatmap grid shared by all habits
  const heatmap = Array.from({ length: 84 }, (_, i) => {
    const d = dayKey(addDays(new Date(), -(83 - i)));
    return { date: d, count: logs.filter((l) => l.logDate === d).length };
  });

  res.json({ items, heatmap, today: dayKey() });
}));

router.post('/habits', validate(habitSchema), asyncHandler(async (req, res) => {
  const item = await Habit.create({ ...req.body, userId: req.userId });
  res.status(201).json({ item });
}));

router.put('/habits/:id', validate(habitSchema.fork(['title'], (s) => s.optional())), asyncHandler(async (req, res) => {
  const item = await Habit.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    req.body,
    { new: true, runValidators: true },
  );
  if (!item) throw notFound('Habit not found');
  res.json({ item });
}));

router.patch('/habits/:id/pause', asyncHandler(async (req, res) => {
  const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
  if (!habit) throw notFound('Habit not found');
  habit.active = !habit.active;
  habit.pausedAt = habit.active ? null : new Date();
  await habit.save();
  res.json({ item: habit });
}));

router.post('/habits/:id/logs', validate(logSchema), asyncHandler(async (req, res) => {
  const habit = await Habit.findOne({ _id: req.params.id, userId: req.userId });
  if (!habit) throw notFound('Habit not found');

  const logDate = req.body.logDate || dayKey();
  if (logDate > dayKey()) throw badRequest('You cannot log a habit in the future');

  const existing = await HabitLog.findOne({ habitId: habit._id, logDate });
  if (existing) {
    if (req.body.completed === false) {
      await existing.deleteOne();
      return res.json({ removed: true, logDate });
    }
    return res.json({ item: existing, alreadyLogged: true });
  }

  const item = await HabitLog.create({
    habitId: habit._id,
    userId: req.userId,
    logDate,
    completed: req.body.completed !== false,
    note: req.body.note || '',
  });
  res.status(201).json({ item });
}));

router.get('/habits/:id/logs', asyncHandler(async (req, res) => {
  const items = await HabitLog.find({ habitId: req.params.id, userId: req.userId }).sort({ logDate: -1 }).limit(180).lean();
  res.json({ items });
}));

router.delete('/habits/:id', asyncHandler(async (req, res) => {
  const out = await Habit.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Habit not found');
  await HabitLog.deleteMany({ habitId: out._id, userId: req.userId });
  res.json({ ok: true });
}));

export default router;
