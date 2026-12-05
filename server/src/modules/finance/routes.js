import { Router } from 'express';
import Joi from 'joi';
import mongoose from 'mongoose';
import { Transaction, Budget, Category } from '../../models/index.js';
import { asyncHandler, notFound, toInt } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { startOfMonth, startOfWeek, monthKey, addDays, dayKey } from '../../utils/dates.js';

const router = Router();
router.use(requireAuth);

const txSchema = Joi.object({
  amount: Joi.number().positive().max(1e9).required(),
  type: Joi.string().valid('income', 'expense').required(),
  categoryId: Joi.string().hex().length(24).allow(null, ''),
  categoryName: Joi.string().max(40).allow(''),
  date: Joi.date().iso().default(() => new Date()),
  note: Joi.string().allow('').max(300),
  method: Joi.string().valid('cash', 'upi', 'card', 'bank', 'other'),
});

const budgetSchema = Joi.object({
  month: Joi.string().pattern(/^\d{4}-\d{2}$/).required(),
  categoryId: Joi.string().hex().length(24).allow(null, ''),
  categoryName: Joi.string().max(40).allow(''),
  limitAmount: Joi.number().positive().max(1e9).required(),
});

const oid = (id) => new mongoose.Types.ObjectId(String(id));

router.get('/transactions', asyncHandler(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;
  if (req.query.month) {
    const [y, m] = String(req.query.month).split('-').map(Number);
    if (y && m) {
      filter.date = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) };
    }
  }
  if (req.query.q) filter.note = { $regex: String(req.query.q).slice(0, 50), $options: 'i' };

  const limit = toInt(req.query.limit, 50, 1, 200);
  const page = toInt(req.query.page, 1, 1, 500);
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);
  res.json({ items, total, page, limit });
}));

router.post('/transactions', validate(txSchema), asyncHandler(async (req, res) => {
  const body = { ...req.body, userId: req.userId };
  if (body.categoryId) {
    const cat = await Category.findOne({ _id: body.categoryId, userId: req.userId });
    if (!cat) throw notFound('Category not found');
    body.categoryName = cat.name;
  }
  body.categoryName = body.categoryName || 'Uncategorised';
  const item = await Transaction.create(body);
  res.status(201).json({ item });
}));

router.delete('/transactions/:id', asyncHandler(async (req, res) => {
  const out = await Transaction.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Transaction not found');
  res.json({ ok: true });
}));

router.get('/budgets', asyncHandler(async (req, res) => {
  const month = req.query.month || monthKey();
  const items = await Budget.find({ userId: req.userId, month }).lean();
  const [y, m] = month.split('-').map(Number);
  const spent = await Transaction.aggregate([
    { $match: { userId: oid(req.userId), type: 'expense', date: { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) } } },
    { $group: { _id: '$categoryName', total: { $sum: '$amount' } } },
  ]);
  const spentBy = Object.fromEntries(spent.map((s) => [s._id, s.total]));

  const enriched = items.map((b) => ({
    ...b,
    spent: spentBy[b.categoryName] || 0,
    remaining: Math.max(b.limitAmount - (spentBy[b.categoryName] || 0), 0),
    usedPct: Math.min(Math.round(((spentBy[b.categoryName] || 0) / b.limitAmount) * 100), 999),
  }));

  const totalLimit = items.reduce((s, b) => s + b.limitAmount, 0);
  const totalSpent = enriched.reduce((s, b) => s + b.spent, 0);
  res.json({ month, items: enriched, totalLimit, totalSpent });
}));

router.post('/budgets', validate(budgetSchema), asyncHandler(async (req, res) => {
  const body = { ...req.body, userId: req.userId };
  if (body.categoryId) {
    const cat = await Category.findOne({ _id: body.categoryId, userId: req.userId });
    if (!cat) throw notFound('Category not found');
    body.categoryName = cat.name;
  }
  body.categoryName = body.categoryName || 'Everything';
  const item = await Budget.findOneAndUpdate(
    { userId: req.userId, month: body.month, categoryName: body.categoryName },
    { $set: body },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  res.status(201).json({ item });
}));

router.delete('/budgets/:id', asyncHandler(async (req, res) => {
  const out = await Budget.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Budget not found');
  res.json({ ok: true });
}));

/** Aggregated money picture: month summary, category split, daily series, week over week. */
router.get('/reports/monthly', asyncHandler(async (req, res) => {
  const month = req.query.month || monthKey();
  const [y, m] = month.split('-').map(Number);
  const from = new Date(y, m - 1, 1);
  const to = new Date(y, m, 1);

  const [byType, byCategory, daily, prev] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId: oid(req.userId), date: { $gte: from, $lt: to } } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
      { $match: { userId: oid(req.userId), type: 'expense', date: { $gte: from, $lt: to } } },
      { $group: { _id: '$categoryName', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
    ]),
    Transaction.aggregate([
      { $match: { userId: oid(req.userId), type: 'expense', date: { $gte: from, $lt: to } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Transaction.aggregate([
      { $match: { userId: oid(req.userId), type: 'expense', date: { $gte: new Date(y, m - 2, 1), $lt: from } } },
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
  ]);

  const income = byType.find((t) => t._id === 'income')?.total || 0;
  const expense = byType.find((t) => t._id === 'expense')?.total || 0;
  const prevExpense = prev.find((p) => p._id === 'expense')?.total || 0;

  res.json({
    month,
    income,
    expense,
    net: income - expense,
    savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
    prevExpense,
    expenseDeltaPct: prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : 0,
    byCategory: byCategory.map((c) => ({ name: c._id, total: c.total })),
    daily: daily.map((d) => ({ date: d._id, total: d.total })),
    transactionCount: byType.reduce((s, t) => s + t.count, 0),
  });
}));

/** Week-at-a-glance numbers used by the dashboard strip. */
router.get('/reports/week', asyncHandler(async (req, res) => {
  const from = startOfWeek();
  const to = addDays(from, 7);
  const rows = await Transaction.aggregate([
    { $match: { userId: oid(req.userId), date: { $gte: from, $lt: to } } },
    { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$date' } }, type: '$type' }, total: { $sum: '$amount' } } },
    { $sort: { '_id.day': 1 } },
  ]);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(from, i);
    const key = dayKey(d);
    const income = rows.find((r) => r._id.day === key && r._id.type === 'income')?.total || 0;
    const expense = rows.find((r) => r._id.day === key && r._id.type === 'expense')?.total || 0;
    return { date: key, label: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i], income, expense };
  });

  res.json({ from: from.toISOString(), days });
}));

/** Bulk CSV import — rows are validated, and nothing is written unless the client confirms. */
router.post('/transactions/import', asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 500) : [];
  const preview = req.body?.commit !== true;

  const cleaned = [];
  const errors = [];
  rows.forEach((row, i) => {
    const amount = Number(row.amount);
    const date = new Date(row.date);
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push({ row: i + 1, message: 'Amount must be a positive number' });
      return;
    }
    if (Number.isNaN(date.getTime())) {
      errors.push({ row: i + 1, message: 'Date is not readable' });
      return;
    }
    cleaned.push({
      userId: req.userId,
      amount,
      type: row.type === 'income' ? 'income' : 'expense',
      categoryName: String(row.category || row.categoryName || 'Uncategorised').slice(0, 40),
      note: String(row.note || '').slice(0, 300),
      date,
      method: 'other',
    });
  });

  if (preview) return res.json({ preview: true, accepted: cleaned.length, rejected: errors, rows: cleaned.map(({ amount, type, categoryName, date, note }) => ({ amount, type, categoryName, date, note })) });

  const created = await Transaction.insertMany(cleaned);
  res.status(201).json({ preview: false, created: created.length, rejected: errors });
}));

export default router;
