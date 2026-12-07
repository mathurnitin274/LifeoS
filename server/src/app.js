import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env, isProd } from './config/env.js';
import { dbState } from './config/db.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './modules/auth/routes.js';
import plannerRoutes from './modules/planner/routes.js';
import financeRoutes from './modules/finance/routes.js';
import careerRoutes from './modules/career/routes.js';
import documentRoutes from './modules/documents/routes.js';
import habitRoutes from './modules/habits/routes.js';
import assistantRoutes from './modules/assistant/routes.js';
import dashboardRoutes from './modules/dashboard/routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(
    cors({
      // Same-origin deploys never trigger CORS. When CLIENT_ORIGIN is unset we
      // reflect the caller's origin instead of using '*', because credentials
      // (the refresh cookie) are not allowed with a wildcard origin.
      origin: isProd
        ? (env.clientOrigin === '*'
            ? (origin, cb) => cb(null, origin || true)  // reflect, never '*', so credentials work
            : [env.clientOrigin])
        : true,
      credentials: true,
    }),
  );
  if (!isProd) app.use(morgan('dev'));

  app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lifeos-api', db: dbState(), uptime: Math.round(process.uptime()) });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', plannerRoutes);
  app.use('/api', financeRoutes);
  app.use('/api', careerRoutes);
  app.use('/api', documentRoutes);
  app.use('/api', habitRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // In production the API also serves the built client, so one service
  // hosts the whole app and the browser's relative /api calls just work.
  if (isProd) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(here, '../../client/dist');
    if (fs.existsSync(path.join(clientDist, 'index.html'))) {
      // Content-hashed build assets are immutable and safe to cache for a year;
      // index.html must never be cached or new deploys are never picked up.
      app.use('/assets', express.static(path.join(clientDist, 'assets'), { maxAge: '1y', immutable: true }));
      app.use(express.static(clientDist, { maxAge: 0, index: false }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        res.set('Cache-Control', 'no-cache');
        res.sendFile(path.join(clientDist, 'index.html'));
      });
    } else {
      console.warn('[web] client/dist not found — API only. Run `npm run build` first.');
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
