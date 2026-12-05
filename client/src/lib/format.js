export const CURRENCY = '₹';

export const money = (n, opts = {}) => {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (opts.compact && abs >= 100000) return `${CURRENCY}${(v / 100000).toFixed(1)}L`;
  if (opts.compact && abs >= 1000) return `${CURRENCY}${(v / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${CURRENCY}${Math.round(v).toLocaleString('en-IN')}`;
};

export const DATE_FMT = { day: 'numeric', month: 'short' };
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', DATE_FMT) : '—');
export const fmtDateFull = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
export const fmtDateTime = (d) => (d ? `${fmtDate(d)}, ${fmtTime(d)}` : '—');

export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const monthKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
};

export const monthName = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

export const startOfWeek = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};

export const relative = (d) => {
  if (!d) return '';
  const target = new Date(d);
  const now = new Date();
  const dDays = Math.round((new Date(target).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  if (dDays === 0) return `Today, ${fmtTime(target)}`;
  if (dDays === 1) return `Tomorrow, ${fmtTime(target)}`;
  if (dDays === -1) return `Yesterday`;
  if (dDays < -1) return `${Math.abs(dDays)} days ago`;
  if (dDays <= 7) return `${fmtDate(target)} (in ${dDays}d)`;
  return fmtDate(target);
};

export const dueLabel = (dueAt, done) => {
  if (!dueAt) return { text: 'No date', tone: 'muted' };
  const d = new Date(dueAt);
  const today = new Date();
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(today).setHours(0, 0, 0, 0)) / 86400000);
  if (done) return { text: fmtDate(d), tone: 'muted' };
  if (diff < 0) return { text: diff === -1 ? 'Yesterday' : `${Math.abs(diff)}d overdue`, tone: 'overdue' };
  if (diff === 0) return { text: `Today ${fmtTime(d)}`, tone: 'today' };
  if (diff === 1) return { text: `Tomorrow ${fmtTime(d)}`, tone: 'soon' };
  return { text: fmtDate(d), tone: 'muted' };
};

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'U';

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
};

// Stored as real hex so records stay portable; these match the light palette
// and remain legible on both canvases.
export const CATEGORY_COLORS = ['#8f4a26', '#a3312f', '#2c4a63', '#7a5c14', '#9b3455', '#33655c', '#7d5236'];

// CSS variables, so charts re-tint automatically when the theme changes.
export const CHART_PALETTE = [
  'var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)',
  'var(--chart-5)', 'var(--chart-6)', 'var(--chart-7)', 'var(--chart-8)',
];

export const pct = (a, b) => (b > 0 ? Math.min(Math.round((a / b) * 100), 100) : 0);

export const toLocalInput = (d) => {
  if (!d) return '';
  const x = new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`;
};

export const dateInput = (d) => (d ? toLocalInput(d).slice(0, 10) : '');

export const download = (filename, data) => {
  const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
