import { verifyAccess } from '../utils/token.js';
import { unauthorized } from '../utils/httpError.js';

/** Verifies the bearer access token and pins every later query to req.userId. */
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(unauthorized('Missing access token'));
  try {
    const payload = verifyAccess(token);
    req.userId = payload.sub;
    return next();
  } catch {
    return next(unauthorized('Session expired — please sign in again'));
  }
}
