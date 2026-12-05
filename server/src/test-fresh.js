const BASE = 'http://localhost:4000/api';
const email = `fresh${Date.now()}@test.local`;

const call = async (method, path, token, body) => {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text.slice(0, 120); }
  return { status: res.status, json };
};

const run = async () => {
  let r = await call('POST', '/auth/register', null, { name: 'Fresh User', email, password: 'testpass123' });
  console.log('register:', r.status);
  const token = r.json?.accessToken;
  if (!token) { console.log(r.json); return; }

  const endpoints = [
    ['GET', '/auth/me'], ['GET', '/tasks'], ['GET', '/tasks?range=today'], ['GET', '/tasks?range=week'],
    ['GET', '/tasks?range=overdue'], ['GET', '/tasks?range=upcoming'], ['GET', '/categories?type=task'],
    ['GET', '/events'], ['GET', '/reminders'], ['GET', '/transactions'], ['GET', '/budgets?month=2026-12'],
    ['GET', '/applications'], ['GET', '/interviews'], ['GET', '/practice'], ['GET', '/documents'],
    ['GET', '/habits'], ['GET', '/assistant/conversations'], ['GET', '/assistant/sources'],
    ['GET', '/dashboard/summary'], ['GET', '/dashboard/activity'], ['GET', '/reports/week'],
    ['GET', '/reports/monthly?month=2026-12'], ['GET', '/assistant/draft-plan'],
  ];

  console.log('\n--- fresh empty account ---');
  for (const [m, p] of endpoints) {
    const res = await call(m, p, token);
    const flag = res.status === 200 ? 'ok  ' : 'FAIL';
    const preview = res.status === 200 ? '' : JSON.stringify(res.json).slice(0, 110);
    console.log(`${flag} ${String(res.status).padEnd(3)} ${p.padEnd(32)} ${preview}`);
  }

  console.log('\n--- division-by-zero / empty aggregates ---');
  const s = await call('GET', '/dashboard/summary', token);
  console.log('summary score:', JSON.stringify(s.json?.score));
  console.log('summary money:', JSON.stringify(s.json?.money));
  const m = await call('GET', '/reports/monthly?month=2026-12', token);
  console.log('monthly:', JSON.stringify(m.json).slice(0, 200));
  const w = await call('GET', '/reports/week', token);
  console.log('week days:', Array.isArray(w.json?.days) ? w.json.days.length : w.json);

  console.log('\n--- cleanup ---');
  const del = await call('DELETE', '/auth/me', token);
  console.log('delete account:', del.status);
};

run().catch((e) => console.error('FAILED:', e));
