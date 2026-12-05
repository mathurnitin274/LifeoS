import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

const app = createApp();

async function start() {
  try {
    await connectDB();
  } catch (err) {
    console.error('[db] connection failed:', err.message);
    console.error('[db] starting the API anyway — data routes will return errors until MongoDB is reachable.');
  }

  app.listen(env.port, () => {
    console.log(`\n  LifeOS API  →  http://localhost:${env.port}/api/health`);
    console.log(`  client      →  ${env.clientOrigin}\n`);
  });
}

start();
