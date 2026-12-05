import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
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
      origin: isProd ? [env.clientOrigin] : true,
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
