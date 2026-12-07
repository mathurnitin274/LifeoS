import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lifeos',
  jwtSecret: process.env.JWT_SECRET || 'lifeos-dev-access-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'lifeos-dev-refresh-secret',
  accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTtl: process.env.REFRESH_TOKEN_TTL || '7d',
  // Same-origin deploys call /api on their own host; '*' lets any origin through
  // CORS so a renamed Render/Vercel URL cannot lock the app out on first boot.
  clientOrigin: process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === 'production' ? '*' : 'http://localhost:5173'),
  uploadDir: path.resolve(here, '../../', process.env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 8) * 1024 * 1024,
  ai: {
    key: process.env.OPENAI_API_KEY || '',
    baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  },
};

export const isProd = process.env.NODE_ENV === 'production';
