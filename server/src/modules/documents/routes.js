import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import Joi from 'joi';
import { Document, Reminder } from '../../models/index.js';
import { env } from '../../config/env.js';
import { asyncHandler, notFound, badRequest, toInt } from '../../utils/httpError.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth);

const ALLOWED = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try {
      await fs.mkdir(env.uploadDir, { recursive: true });
      cb(null, env.uploadDir);
    } catch (e) {
      cb(e);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(badRequest('That file type is not allowed. Use PDF, image, Word or plain text.'));
    return cb(null, true);
  },
});

const docSchema = Joi.object({
  title: Joi.string().max(160).required(),
  type: Joi.string().valid('resume', 'certificate', 'marksheet', 'bill', 'warranty', 'id', 'other').required(),
  folder: Joi.string().max(60).allow(''),
  tags: Joi.alternatives().try(Joi.array().items(Joi.string().max(24)), Joi.string().allow('')),
  issueDate: Joi.date().iso().allow(null, ''),
  expiryDate: Joi.date().iso().allow(null, ''),
  notes: Joi.string().allow('').max(1000),
  extractedText: Joi.string().allow('').max(20000),
});

const normaliseTags = (tags) => {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.filter(Boolean).slice(0, 12);
  return String(tags).split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12);
};

router.get('/documents', asyncHandler(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.type && req.query.type !== 'all') filter.type = req.query.type;
  if (req.query.folder && req.query.folder !== 'all') filter.folder = req.query.folder;
  if (req.query.q) {
    const rx = { $regex: String(req.query.q).slice(0, 60), $options: 'i' };
    filter.$or = [{ title: rx }, { tags: rx }, { extractedText: rx }];
  }

  const [items, folders, expiring] = await Promise.all([
    Document.find(filter).sort({ createdAt: -1 }).limit(toInt(req.query.limit, 100, 1, 300)).lean(),
    Document.distinct('folder', { userId: req.userId }),
    Document.find({
      userId: req.userId,
      expiryDate: { $gte: new Date(), $lte: new Date(Date.now() + 45 * 24 * 3600 * 1000) },
    }).sort({ expiryDate: 1 }).lean(),
  ]);

  res.json({ items, folders: folders.filter(Boolean).sort(), expiring });
}));

router.post('/documents', upload.single('file'), asyncHandler(async (req, res) => {
  const raw = { ...req.body };
  if (!raw.title && req.file) raw.title = path.parse(req.file.originalname).name;

  const { error, value } = docSchema.validate(raw, { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    throw badRequest('Please check the document details', error.details.map((d) => ({
      field: d.path.join('.'), message: d.message.replace(/"/g, ''),
    })));
  }

  const doc = await Document.create({
    ...value,
    tags: normaliseTags(value.tags),
    folder: value.folder || 'General',
    userId: req.userId,
    fileKey: req.file ? req.file.filename : '',
    fileName: req.file ? req.file.originalname : '',
    mimeType: req.file ? req.file.mimetype : '',
    sizeBytes: req.file ? req.file.size : 0,
  });

  if (doc.expiryDate) {
    await Reminder.create({
      userId: req.userId,
      entityType: 'document',
      entityId: doc._id,
      title: `${doc.title} expires soon`,
      remindAt: new Date(new Date(doc.expiryDate).getTime() - 14 * 24 * 3600 * 1000),
    });
  }

  res.status(201).json({ item: doc });
}));

router.get('/documents/:id/file', asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, userId: req.userId });
  if (!doc || !doc.fileKey) throw notFound('File not found');
  const full = path.join(env.uploadDir, doc.fileKey);
  res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.fileName)}"`);
  res.sendFile(full);
}));

router.patch('/documents/:id', validate(docSchema.fork(['title', 'type'], (s) => s.optional())), asyncHandler(async (req, res) => {
  const patch = { ...req.body };
  if ('tags' in patch) patch.tags = normaliseTags(patch.tags);
  const item = await Document.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    patch,
    { new: true, runValidators: true },
  );
  if (!item) throw notFound('Document not found');
  res.json({ item });
}));

/** Simulated OCR pass — this server reads a text sidecar if present, otherwise asks the user to review manually. */
router.post('/documents/:id/extract', asyncHandler(async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, userId: req.userId });
  if (!doc) throw notFound('Document not found');

  let text = '';
  if (doc.fileKey && (doc.mimeType === 'text/plain')) {
    const full = path.join(env.uploadDir, doc.fileKey);
    text = (await fs.readFile(full, 'utf8').catch(() => '')).slice(0, 8000);
  }

  const heuristic = text || `${doc.title} ${doc.tags.join(' ')} ${doc.type}`.trim();
  const expiryGuess = heuristic.match(/(\d{4})-(\d{2})-(\d{2})/);

  res.json({
    preview: true,
    extractedText: heuristic,
    suggestedExpiry: expiryGuess ? expiryGuess[0] : null,
    note: text
      ? 'Text read from the uploaded plain-text file. Review before saving.'
      : 'No OCR engine is configured. Type or paste the text, then save it to make the document searchable.',
    requiresConfirmation: true,
  });
}));

router.delete('/documents/:id', asyncHandler(async (req, res) => {
  const out = await Document.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!out) throw notFound('Document not found');
  if (out.fileKey) await fs.unlink(path.join(env.uploadDir, out.fileKey)).catch(() => {});
  await Reminder.deleteMany({ entityType: 'document', entityId: out._id });
  res.json({ ok: true });
}));

export default router;
