import { Router } from 'express';
import Joi from 'joi';
import { JobApplication, Interview, PracticeLog, Event } from '../../models/index.js';
import { asyncHandler, notFound, toInt } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const objectId = Joi.string().hex().length(24);

const appSchema = Joi.object({
  company: Joi.string().max(120).required(),
  role: Joi.string().max(120).required(),
  jobUrl: Joi.string().allow('').max(500),
  location: Joi.string().allow('').max(120),
  source: Joi.string().valid('linkedin', 'naukri', 'referral', 'company', 'campus', 'other'),
  appliedAt: Joi.date().iso(),
  status: Joi.string().valid('saved', 'applied', 'assessment', 'interview', 'offer', 'rejected'),
  salary: Joi.number().min(0).max(1e9),
  notes: Joi.string().allow('').max(2000),
  nextActionAt: Joi.date().iso().allow(null),
});

const interviewSchema = Joi.object({
  applicationId: objectId.required(),
  scheduledAt: Joi.date().iso().required(),
  round: Joi.string().max(80),
  mode: Joi.string().valid('online', 'onsite', 'phone'),
  notes: Joi.string().allow('').max(2000),
  outcome: Joi.string().valid('pending', 'cleared', 'rejected'),
  createCalendarEvent: Joi.boolean().default(true),
});

const practiceSchema = Joi.object({
  topic: Joi.string().max(60).required(),
  problemName: Joi.string().max(160).required(),
  difficulty: Joi.string().valid('easy', 'medium', 'hard'),
  practicedAt: Joi.date().iso(),
  minutes: Joi.number().min(1).max(600),
  result: Joi.string().valid('solved', 'partial', 'stuck'),
  link: Joi.string().allow('').max(500),
});

router.get('/applications', asyncHandler(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
  if (req.query.q) {
    filter.$or = [
      { company: { $regex: String(req.query.q).slice(0, 50), $options: 'i' } },
      { role: { $regex: String(req.query.q).slice(0, 50), $options: 'i' } },
    ];
  }
  const items = await JobApplication.find(filter)
    .sort({ appliedAt: -1 })
    .limit(toInt(req.query.limit, 100, 1, 300))
    .lean();

  const interviews = await Interview.find({ userId: req.userId, applicationId: { $in: items.map((i) => i._id) } })
    .sort({ scheduledAt: 1 })
    .lean();

  const withRounds = items.map((app) => ({
    ...app,
    interviews: interviews.filter((iv) => String(iv.applicationId) === String(app._id)),
  }));

  const pipeline = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected'].map((status) => ({
    status,
    count: items.filter((i) => i.status === status).length,
  }));

  const upcoming = interviews
    .filter((iv) => new Date(iv.scheduledAt) >= new Date())
    .slice(0, 5)
    .map((iv) => ({ ...iv, application: items.find((a) => String(a._id) === String(iv.applicationId)) }));

  res.json({ items: withRounds, pipeline, upcoming });
}));

router.post('/applications', validate(appSchema), asyncHandler(async (req, res) => {
  const item = await JobApplication.create({ ...req.body, userId: req.userId });
  res.status(201).json({ item });
}));

router.put('/applications/:id', validate(appSchema.fork(['company', 'role'], (s) => s.optional())), asyncHandler(async (req, res) => {
  const item = await JobApplication.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    req.body,
    { new: true, runValidators: true },
  );
  if (!item) throw notFound('Application not found');
  res.json({ item });
}));

router.patch('/applications/:id/status', validate(Joi.object({
  status: Joi.string().valid('saved', 'applied', 'assessment', 'interview', 'offer', 'rejected').required(),
})), asyncHandler(async (req, res) => {
  const item = await JobApplication.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { status: req.body.status },
    { new: true },
  );
  if (!item) throw notFound('Application not found');
  res.json({ item });
}));

router.delete('/applications/:id', asyncHandler(async (req, res) => {
  const out = await JobApplication.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Application not found');
  await Interview.deleteMany({ applicationId: out._id, userId: req.userId });
  res.json({ ok: true });
}));

router.post('/interviews', validate(interviewSchema), asyncHandler(async (req, res) => {
  const { createCalendarEvent, ...body } = req.body;
  const app = await JobApplication.findOne({ _id: body.applicationId, userId: req.userId });
  if (!app) throw notFound('Application not found');

  const item = await Interview.create({ ...body, userId: req.userId });

  if (createCalendarEvent) {
    await Event.create({
      userId: req.userId,
      title: `Interview · ${app.company}`,
      startAt: item.scheduledAt,
      endAt: new Date(new Date(item.scheduledAt).getTime() + 60 * 60 * 1000),
      location: app.location || 'Online',
      notes: `${app.role} — ${item.round}`,
      applicationId: app._id,
      color: '#5b6b8c',
    });
  }

  if (['applied', 'saved'].includes(app.status)) {
    app.status = 'interview';
    await app.save();
  }

  res.status(201).json({ item });
}));

router.delete('/interviews/:id', asyncHandler(async (req, res) => {
  const out = await Interview.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Interview not found');
  res.json({ ok: true });
}));

router.get('/practice', asyncHandler(async (req, res) => {
  const items = await PracticeLog.find({ userId: req.userId }).sort({ practicedAt: -1 }).limit(toInt(req.query.limit, 60, 1, 300)).lean();
  const topics = Object.entries(
    items.reduce((acc, p) => ({ ...acc, [p.topic]: (acc[p.topic] || 0) + 1 }), {}),
  ).map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count);

  const totalMinutes = items.reduce((s, p) => s + (p.minutes || 0), 0);
  const solved = items.filter((p) => p.result === 'solved').length;
  res.json({ items, topics, stats: { total: items.length, solved, totalMinutes, minutesThisWeek: 0 } });
}));

router.post('/practice', validate(practiceSchema), asyncHandler(async (req, res) => {
  const item = await PracticeLog.create({ ...req.body, userId: req.userId });
  res.status(201).json({ item });
}));

router.delete('/practice/:id', asyncHandler(async (req, res) => {
  const out = await PracticeLog.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Practice log not found');
  res.json({ ok: true });
}));

export default router;
