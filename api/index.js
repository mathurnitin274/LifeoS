// Vercel entry point: the Express app runs as a single serverless function.
// Vercel rewrites every /api/* request here (see vercel.json).
import { createApp } from '../server/src/app.js';

const app = createApp();

export default app;
