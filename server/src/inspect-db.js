import mongoose from 'mongoose';
import { env } from './config/env.js';

const run = async () => {
  await mongoose.connect(env.mongoUri);
  const db = mongoose.connection.db;

  const cols = (await db.listCollections().toArray()).map((c) => c.name).sort();
  console.log('database :', db.databaseName);
  console.log('collections:', cols.length);
  console.log('');

  let total = 0;
  for (const name of cols) {
    const n = await db.collection(name).countDocuments();
    total += n;
    console.log('  ' + name.padEnd(22) + String(n).padStart(5));
  }
  console.log('  '.padEnd(24, '-'));
  console.log('  ' + 'TOTAL'.padEnd(22) + String(total).padStart(5));

  console.log('\nindexes:');
  for (const name of cols) {
    const idx = await db.collection(name).indexes();
    if (idx.length > 1) {
      console.log('  ' + name + ' -> ' + idx.filter((i) => i.name !== '_id_').map((i) => i.name).join(', '));
    }
  }

  const users = await db.collection('users').find({}, { projection: { email: 1, name: 1 } }).toArray();
  console.log('\nusers:');
  users.forEach((u) => console.log('  ' + u.email + '  (' + u.name + ')  ' + u._id));

  await mongoose.disconnect();
};

run().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
