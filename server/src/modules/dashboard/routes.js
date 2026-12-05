import { Router } from 'express';
import mongoose from 'mongoose';
import { Task, Transaction, JobApplication, Interview, Habit, HabitLog, Document, Event, Reminder } from '../../models/index.js';
import { asyncHandler } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { startOfDay, endOfDay, addDays, startOfWeek, monthKey, dayKey } from '../../utils/dates.js';

const router = Router();
router.use(requireAuth);

const oid = (id) => new mongoose.Types.ObjectId(String(id));

router.get('/summary', asyncHandler(async (req, res) => {
  const uid = oid(req.userId);
  const today = startOfDay();
  const todayEnd = endOfDay();
  const month = monthKey();
  const [y, m] = month.split('-').map(Number);

  const [
    tasksToday, tasksOverdue, tasksDoneToday, eventsToday,
    monthTx, weekTx, apps, interviews, habits, habitLogs, docs, reminders,
  ] = await Promise.all([
    Task.find({ userId: uid, dueAt: { $gte: today, $lte: todayEnd }, status: { $ne: 'done' } }).sort({ priority: -1 }).lean(),
    Task.countDocuments({ userId: uid, status: { $ne: 'done' }, dueAt: { $lt: today } }),
    Task.countDocuments({ userId: uid, status: 'done', completedAt: { $gte: today, $lte: todayEnd } }),
    Event.find({ userId: uid, startAt: { $gte: today, $lte: todayEnd } }).sort({ startAt: 1 }).lean(),
    Transaction.aggregate([
      { $match: { userId: uid, date: { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) } } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
    Transaction.aggregate([
      { $match: { userId: uid, date: { $gte: startOfWeek() } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, type: { $first: '$type' }, total: { $sum: '$amount' } } },
    ]),
    JobApplication.find({ userId: uid }).sort({ appliedAt: -1 }).limit(40).lean(),
    Interview.find({ userId: uid, scheduledAt: { $gte: today } }).sort({ scheduledAt: 1 }).limit(3).lean(),
    Habit.find({ userId: uid, active: true }).lean(),
    HabitLog.find({ userId: uid, logDate: dayKey() }).lean(),
    Document.find({ userId: uid, expiryDate: { $ne: null } }).sort({ expiryDate: 1 }).limit(3).lean(),
    Reminder.find({ userId: uid, status: 'scheduled', remindAt: { $lte: addDays(new Date(), 3) } }).sort({ remindAt: 1 }).limit(5).lean(),
  ]);

  const monthExpense = monthTx.find((t) => t._id === 'expense')?.total || 0;
  const monthIncome = monthTx.find((t) => t._id === 'income')?.total || 0;
  const weekExpense = weekTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.total, 0);

  const pipeline = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected']
    .map((status) => ({ status, count: apps.filter((a) => a.status === status).length }));

  const habitsPending = habits.filter((h) => !habitLogs.some((l) => String(l.habitId) === String(h._id)));

  res.json({
    greetingName: req.user?.name,
    today: {
      tasks: tasksToday,
      taskCounts: { open: tasksToday.length, overdue: tasksOverdue, done: tasksDoneToday },
      events: eventsToday,
      habitsTotal: habits.length,
      habitsDone: habits.length - habitsPending.length,
    },
    money: { month, monthExpense, monthIncome, net: monthIncome - monthExpense, weekExpense },
    career: {
      total: apps.length,
      pipeline,
      active: apps.filter((a) => !['rejected', 'offer'].includes(a.status)).length,
      interviews: interviews,
    },
    habits: {
      pending: habitsPending.slice(0, 4),
      streaksReady: habits.length,
    },
    documents: docs,
    reminders,
    score: Math.min(
      100,
      Math.round(
        ((tasksDoneToday + (habits.length - habitsPending.length)) /
          Math.max(tasksToday.length + tasksDoneToday + habits.length, 1)) * 100,
      ),
    ),
  });
}));

/** Cross-module timeline used by the dashboard "recent activity" rail. */
router.get('/activity', asyncHandler(async (req, res) => {
  const uid = oid(req.userId);
  const [tasks, txs, apps, habitLogs] = await Promise.all([
    Task.find({ userId: uid }).sort({ updatedAt: -1 }).limit(6).lean(),
    Transaction.find({ userId: uid }).sort({ createdAt: -1 }).limit(6).lean(),
    JobApplication.find({ userId: uid }).sort({ updatedAt: -1 }).limit(4).lean(),
    HabitLog.find({ userId: uid }).sort({ createdAt: -1 }).limit(6).lean(),
  ]);

  const feed = [
    ...tasks.map((t) => ({ at: t.updatedAt, kind: 'task', title: t.title, meta: t.status, id: t._id })),
    ...txs.map((t) => ({ at: t.createdAt, kind: 'money', title: `${t.type === 'expense' ? 'Spent' : 'Received'} ₹${t.amount}`, meta: t.categoryName, id: t._id })),
    ...apps.map((a) => ({ at: a.updatedAt, kind: 'career', title: `${a.company} · ${a.role}`, meta: a.status, id: a._id })),
    ...habitLogs.map((h) => ({ at: h.createdAt, kind: 'habit', title: 'Habit completed', meta: h.logDate, id: h._id })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);

  res.json({ items: feed });
}));

export default router;
