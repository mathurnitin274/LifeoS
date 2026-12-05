import mongoose from 'mongoose';
import multer from 'multer';
import { HttpError, notFound } from '../utils/httpError.js';
import { isProd } from '../config/env.js';

export const notFoundHandler = (req, _res, next) =>
  next(notFound(`No route for ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid value for ${err.path}` });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'That record already exists', details: err.keyValue });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message });
  }
  console.error('[error]', err);
  return res.status(500).json({
    error: 'Something went wrong on our side',
    ...(isProd ? {} : { debug: err.message }),
  });
}
