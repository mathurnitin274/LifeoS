import { Router } from 'express';
import Joi from 'joi';
import mongoose from 'mongoose';
import { Task, Event, Category, Reminder } from '../../models/index.js';
import { asyncHandler, notFound, toInt } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { startOfDay, endOfDay, startOfWeek, addDays, parseDate } from '../../utils/dates.js';

const router = Router();
router.use(requireAuth);

const objectId = Joi.string().hex().length(24);

const taskSchema = Joi.object({
  title: Joi.string().max(160).required(),
  description: Joi.string().allow('').max(2000),
  dueAt: Joi.date().iso().allow(null),
  priority: Joi.string().valid('low', 'medium', 'high'),
  status: Joi.string().valid('todo', 'doing', 'done'),
  categoryId: objectId.allow(null, ''),
  recurrence: Joi.string().valid('none', 'daily', 'weekly', 'monthly'),
  tags: Joi.array().items(Joi.string().max(24)).max(10),
});

const taskUpdateSchema = taskSchema.fork(['title'], (s) => s.optional());

const eventSchema = Joi.object({
  title: Joi.string().max(160).required(),
  startAt: Joi.date().iso().required(),
  endAt: Joi.date().iso().allow(null),
  location: Joi.string().allow('').max(160),
  notes: Joi.string().allow('').max(1200),
  color: Joi.string().max(20),
  applicationId: objectId.allow(null, ''),
});

const categorySchema = Joi.object({
  name: Joi.string().max(40).required(),
  type: Joi.string().valid('task', 'expense', 'income').required(),
  color: Joi.string().max(20),
});

/* ------------------------------------------------------------------ tasks */

router.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const { status, priority, categoryId, range, q, sort } = req.query;
    const filter = { userId: req.userId };
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (categoryId) filter.categoryId = categoryId;
    if (q) filter.title = { $regex: String(q).slice(0, 60), $options: 'i' };

    if (range === 'today') {
      filter.dueAt = { $gte: startOfDay(), $lte: endOfDay() };
    } else if (range === 'week') {
      filter.dueAt = { $gte: startOfWeek(), $lte: endOfDay(addDays(startOfWeek(), 6)) };
    } else if (range === 'overdue') {
      filter.dueAt = { $lt: startOfDay() };
      filter.status = { $ne: 'done' };
    } else if (range === 'upcoming') {
      filter.$or = [{ dueAt: { $gte: startOfDay() } }, { dueAt: null }, { dueAt: { $exists: false } }];
      filter.status = { $ne: 'done' };
    }

    const sortMap = {
      due: { dueAt: 1, priority: -1 },
      created: { createdAt: -1 },
      priority: { priority: -1, dueAt: 1 },
    };

    const items = await Task.find(filter).sort(sortMap[sort] || sortMap.due).limit(toInt(req.query.limit, 200, 1, 500)).lean();
    const counts = await Task.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(String(req.userId)) } },
      { $group: { _id: '$status', n: { $sum: 1 } } },
    ]);
    const byStatus = counts.reduce((acc, c) => ({ ...acc, [c._id]: c.n }), {});
    res.json({ items, counts: { todo: byStatus.todo || 0, doing: byStatus.doing || 0, done: byStatus.done || 0 } });
  }),
);

router.post('/tasks', validate(taskSchema), asyncHandler(async (req, res) => {
  const task = await Task.create({ ...req.body, userId: req.userId, categoryId: req.body.categoryId || null });
  if (task.dueAt) {
    await Reminder.create({
      userId: req.userId,
      entityType: 'task',
      entityId: task._id,
      title: `Due: ${task.title}`,
      remindAt: new Date(new Date(task.dueAt).getTime() - 60 * 60 * 1000),
    });
  }
  res.status(201).json({ item: task });
}));

router.put('/tasks/:id', validate(taskUpdateSchema), asyncHandler(async (req, res) => {
  const patch = { ...req.body };
  if (patch.status === 'done') patch.completedAt = new Date();
  if (patch.status && patch.status !== 'done') patch.completedAt = null;
  const task = await Task.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, patch, { new: true, runValidators: true });
  if (!task) throw notFound('Task not found');
  res.json({ item: task });
}));

router.patch('/tasks/:id/toggle', asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
  if (!task) throw notFound('Task not found');
  task.status = task.status === 'done' ? 'todo' : 'done';
  task.completedAt = task.status === 'done' ? new Date() : null;
  await task.save();
  res.json({ item: task });
}));

router.delete('/tasks/:id', asyncHandler(async (req, res) => {
  const out = await Task.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Task not found');
  await Reminder.deleteMany({ entityType: 'task', entityId: out._id });
  res.json({ ok: true });
}));

/* ----------------------------------------------------------------- events */

router.get('/events', asyncHandler(async (req, res) => {
  const from = parseDate(req.query.from, startOfWeek());
  const to = parseDate(req.query.to, endOfDay(addDays(startOfWeek(), 30)));
  const items = await Event.find({ userId: req.userId, startAt: { $gte: from, $lte: to } }).sort({ startAt: 1 }).lean();
  res.json({ items });
}));

router.post('/events', validate(eventSchema), asyncHandler(async (req, res) => {
  const event = await Event.create({ ...req.body, userId: req.userId, applicationId: req.body.applicationId || null });
  res.status(201).json({ item: event });
}));

router.put('/events/:id', validate(eventSchema.fork(['title', 'startAt'], (s) => s.optional())), asyncHandler(async (req, res) => {
  const event = await Event.findOneAndUpdate({ _id: req.params.id, userId: req.userId }, req.body, { new: true });
  if (!event) throw notFound('Event not found');
  res.json({ item: event });
}));

router.delete('/events/:id', asyncHandler(async (req, res) => {
  const out = await Event.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Event not found');
  res.json({ ok: true });
}));

/* ------------------------------------------------------------- categories */

router.get('/categories', asyncHandler(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.type) filter.type = req.query.type;
  const items = await Category.find(filter).sort({ name: 1 }).lean();
  res.json({ items });
}));

router.post('/categories', validate(categorySchema), asyncHandler(async (req, res) => {
  const item = await Category.create({ ...req.body, userId: req.userId });
  res.status(201).json({ item });
}));

router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const out = await Category.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Category not found');
  res.json({ ok: true });
}));

/* -------------------------------------------------------------- reminders */

router.get('/reminders', asyncHandler(async (req, res) => {
  const items = await Reminder.find({ userId: req.userId, status: 'scheduled' })
    .sort({ remindAt: 1 })
    .limit(50)
    .lean();
  res.json({ items });
}));

router.patch('/reminders/:id/dismiss', asyncHandler(async (req, res) => {
  const item = await Reminder.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { status: 'dismissed' },
    { new: true },
  );
  if (!item) throw notFound('Reminder not found');
  res.json({ item });
}));

export default router;
