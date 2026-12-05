import { Task, Event, Transaction, JobApplication, Interview, Document, Habit, HabitLog, Budget } from '../models/index.js';
import { startOfDay, endOfDay, addDays, startOfWeek, monthKey, dayKey } from '../utils/dates.js';

/**
 * Builds the minimum slice of the user's data needed to answer a question.
 * Nothing outside this object is ever sent to an external provider.
 */
export async function buildContext(userId) {
  const today = startOfDay();
  const tomorrowEnd = endOfDay(addDays(today, 1));

  const [tasks, events, txWeek, apps, interviews, docs, habits, habitLogs, budgets] = await Promise.all([
    Task.find({ userId, status: { $ne: 'done' } }).sort({ dueAt: 1 }).limit(40).lean(),
    Event.find({ userId, startAt: { $gte: today, $lte: addDays(today, 7) } }).sort({ startAt: 1 }).limit(30).lean(),
    Transaction.find({ userId, date: { $gte: startOfWeek() } }).sort({ date: -1 }).limit(120).lean(),
    JobApplication.find({ userId, status: { $nin: ['rejected'] } }).sort({ appliedAt: -1 }).limit(20).lean(),
    Interview.find({ userId, scheduledAt: { $gte: today } }).sort({ scheduledAt: 1 }).limit(10).lean(),
    Document.find({ userId }).sort({ expiryDate: 1 }).limit(40).lean(),
    Habit.find({ userId, active: true }).lean(),
    HabitLog.find({ userId, logDate: dayKey() }).lean(),
    Budget.find({ userId, month: monthKey() }).lean(),
  ]);

  const weekExpense = txWeek.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const weekIncome = txWeek.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  const categoryTotals = Object.entries(
    txWeek.filter((t) => t.type === 'expense').reduce((acc, t) => {
      acc[t.categoryName] = (acc[t.categoryName] || 0) + t.amount;
      return acc;
    }, {}),
  ).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total);

  return {
    generatedAt: new Date().toISOString(),
    tasks: tasks.map((t) => ({ id: t._id, title: t.title, dueAt: t.dueAt, priority: t.priority, status: t.status })),
    dueToday: tasks.filter((t) => t.dueAt && t.dueAt >= today && t.dueAt <= endOfDay(today)),
    dueTomorrow: tasks.filter((t) => t.dueAt && t.dueAt > endOfDay(today) && t.dueAt <= tomorrowEnd),
    overdue: tasks.filter((t) => t.dueAt && t.dueAt < today),
    events: events.map((e) => ({ id: e._id, title: e.title, startAt: e.startAt, location: e.location })),
    money: { weekExpense, weekIncome, categoryTotals, month: monthKey() },
    applications: apps.map((a) => ({ id: a._id, company: a.company, role: a.role, status: a.status })),
    interviews: interviews.map((i) => ({ id: i._id, applicationId: i.applicationId, scheduledAt: i.scheduledAt, round: i.round })),
    documents: docs.map((d) => ({ id: d._id, title: d.title, type: d.type, expiryDate: d.expiryDate })),
    habits: habits.map((h) => ({
      id: h._id,
      title: h.title,
      doneToday: habitLogs.some((l) => String(l.habitId) === String(h._id)),
    })),
    budgets: budgets.map((b) => ({ name: b.categoryName, limit: b.limitAmount })),
  };
}

export const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
