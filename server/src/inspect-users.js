import mongoose from 'mongoose';
import { env } from './config/env.js';

const COLLECTIONS = [
  'tasks', 'events', 'reminders', 'categories', 'transactions', 'budgets',
  'jobapplications', 'interviews', 'practicelogs', 'documents', 'habits',
  'habitlogs', 'aiconversations', 'aimessages',
];

const run = async () => {
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;
  const users = await db.collection('users').find({}, { projection: { email: 1, name: 1, createdAt: 1, aiConsent: 1 } }).toArray();

  for (const u of users) {
    console.log('\n' + u.email + '  (' + (u.name || '?') + ')');
    console.log('  joined: ' + (u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : '-') + '   aiConsent: ' + !!u.aiConsent);
    const counts = [];
    for (const c of COLLECTIONS) {
      const n = await db.collection(c).countDocuments({ userId: u._id });
      if (n > 0) counts.push(c + '=' + n);
    }
    console.log('  data: ' + (counts.length ? counts.join(', ') : '(none)'));
  }
  await mongoose.disconnect();
};

run().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
