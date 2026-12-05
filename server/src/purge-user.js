import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from './config/env.js';

const COLLECTIONS = [
  'tasks', 'events', 'reminders', 'categories', 'transactions', 'budgets',
  'jobapplications', 'interviews', 'practicelogs', 'documents', 'habits',
  'habitlogs', 'aiconversations', 'aimessages',
];

const TARGET = process.argv[2] || 'demo@lifeos.app';
const purge = process.argv.includes('--purge');

const run = async () => {
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;

  const user = await db.collection('users').findOne({ email: TARGET });
  if (!user) { console.log('No such user: ' + TARGET); await mongoose.disconnect(); return; }

  const backup = { exportedAt: new Date().toISOString(), user, collections: {} };
  const counts = [];
  for (const c of COLLECTIONS) {
    const docs = await db.collection(c).find({ userId: user._id }).toArray();
    backup.collections[c] = docs;
    if (docs.length) counts.push(c + '=' + docs.length);
  }

  const dir = path.resolve(env.uploadDir, '..', 'backups');
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, 'removed-' + TARGET.replace(/[^a-z0-9]/gi, '_') + '-' + Date.now() + '.json');
  await fs.writeFile(file, JSON.stringify(backup, null, 2));

  console.log('user      : ' + TARGET + '  (' + user.name + ')');
  console.log('data      : ' + (counts.join(', ') || '(none)'));
  console.log('backup    : ' + file);
  console.log('size      : ' + (await fs.stat(file)).size + ' bytes');
  console.log('uploaded  : ' + (backup.collections.documents || []).filter((d) => d.fileKey).length + ' files');

  if (!purge) { console.log('\n(dry run — pass --purge to delete)'); await mongoose.disconnect(); return; }

  let deleted = 0;
  for (const c of COLLECTIONS) {
    const r = await db.collection(c).deleteMany({ userId: user._id });
    deleted += r.deletedCount;
  }
  // files on disk belonging to that user
  let files = 0;
  for (const d of backup.collections.documents || []) {
    if (!d.fileKey) continue;
    const p = path.join(env.uploadDir, d.fileKey);
    try { await fs.unlink(p); files++; } catch { /* already gone */ }
  }
  await db.collection('users').deleteOne({ _id: user._id });

  console.log('\nDELETED');
  console.log('  rows  : ' + deleted);
  console.log('  files : ' + files);
  console.log('  user  : 1');

  const left = await db.collection('users').countDocuments();
  console.log('  users remaining: ' + left);
  await mongoose.disconnect();
};

run().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
