import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';

export const signAccess = (userId) =>
  jwt.sign({ sub: String(userId), typ: 'access' }, env.jwtSecret, { expiresIn: env.accessTtl });

export const signRefresh = (userId) =>
  jwt.sign({ sub: String(userId), typ: 'refresh' }, env.jwtRefreshSecret, { expiresIn: env.refreshTtl });

export function verifyAccess(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  if (payload.typ !== 'access') throw new Error('wrong token type');
  return payload;
}

export function verifyRefresh(token) {
  const payload = jwt.verify(token, env.jwtRefreshSecret);
  if (payload.typ !== 'refresh') throw new Error('wrong token type');
  return payload;
}

const REFRESH_COOKIE = 'lifeos_rt';

export function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
}

export const refreshCookieName = REFRESH_COOKIE;
