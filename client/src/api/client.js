const BASE = import.meta.env?.VITE_API_BASE || '/api';

let accessToken = null;

export const setToken = (t) => { accessToken = t; };
export const getToken = () => accessToken;

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || [];
  }
}

let refreshing = null;

async function refreshToken() {
  if (!refreshing) {
    refreshing = fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (r) => {
        if (!r.ok) return null;
        const data = await r.json();
        if (data?.accessToken) {
          accessToken = data.accessToken;
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => { setTimeout(() => { refreshing = null; }, 50); });
  }
  return refreshing;
}

async function request(path, { method = 'GET', body, raw, retry = true, signal } = {}) {
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    const refreshed = await refreshToken();
    if (refreshed) return request(path, { method, body, raw, retry: false, signal });
  }

  if (raw) {
    if (!res.ok) throw new ApiError('Request failed', res.status);
    return res;
  }

  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return { raw: text }; } })() : {};

  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.details);
  }
  return data;
}

export const api = {
  get: (p, opts) => request(p, opts),
  post: (p, body, opts) => request(p, { method: 'POST', body, ...opts }),
  put: (p, body, opts) => request(p, { method: 'PUT', body, ...opts }),
  patch: (p, body, opts) => request(p, { method: 'PATCH', body, ...opts }),
  del: (p, opts) => request(p, { method: 'DELETE', ...opts }),
  raw: (p, opts) => request(p, { raw: true, ...opts }),
};

/* --------------------------------------------------------------- sdk */

export const auth = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (name, email, password) => api.post('/auth/register', { name, email, password }),
  me: () => api.get('/auth/me'),
  update: (patch) => api.patch('/auth/me', patch),
  logout: () => api.post('/auth/logout'),
  refresh: () => api.post('/auth/refresh'),
  exportData: () => api.post('/auth/export'),
  deleteAccount: () => api.del('/auth/me', { body: { confirm: 'DELETE' } }),
};

export const planner = {
  tasks: (q = '') => api.get(`/tasks${q ? `?${q}` : ''}`),
  createTask: (body) => api.post('/tasks', body),
  updateTask: (id, body) => api.put(`/tasks/${id}`, body),
  toggleTask: (id) => api.patch(`/tasks/${id}/toggle`),
  deleteTask: (id) => api.del(`/tasks/${id}`),
  events: (from, to) => api.get(`/events?from=${from}&to=${to}`),
  createEvent: (body) => api.post('/events', body),
  updateEvent: (id, body) => api.put(`/events/${id}`, body),
  deleteEvent: (id) => api.del(`/events/${id}`),
  categories: (type) => api.get(`/categories${type ? `?type=${type}` : ''}`),
  reminders: () => api.get('/reminders'),
  dismissReminder: (id) => api.patch(`/reminders/${id}/dismiss`),
};

export const money = {
  transactions: (q = '') => api.get(`/transactions${q ? `?${q}` : ''}`),
  create: (body) => api.post('/transactions', body),
  remove: (id) => api.del(`/transactions/${id}`),
  budgets: (month) => api.get(`/budgets?month=${month}`),
  saveBudget: (body) => api.post('/budgets', body),
  deleteBudget: (id) => api.del(`/budgets/${id}`),
  monthly: (month) => api.get(`/reports/monthly?month=${month}`),
  week: () => api.get('/reports/week'),
  importCsv: (rows, commit) => api.post('/transactions/import', { rows, commit }),
};

export const career = {
  applications: (q = '') => api.get(`/applications${q ? `?${q}` : ''}`),
  create: (body) => api.post('/applications', body),
  update: (id, body) => api.put(`/applications/${id}`, body),
  setStatus: (id, status) => api.patch(`/applications/${id}/status`, { status }),
  remove: (id) => api.del(`/applications/${id}`),
  addInterview: (body) => api.post('/interviews', body),
  removeInterview: (id) => api.del(`/interviews/${id}`),
  practice: () => api.get('/practice'),
  logPractice: (body) => api.post('/practice', body),
  removePractice: (id) => api.del(`/practice/${id}`),
};

export const vault = {
  list: (q = '') => api.get(`/documents${q ? `?${q}` : ''}`),
  upload: (formData) => api.post('/documents', formData),
  update: (id, body) => api.patch(`/documents/${id}`, body),
  remove: (id) => api.del(`/documents/${id}`),
  extract: (id) => api.post(`/documents/${id}/extract`),
  fileUrl: (id) => `${BASE}/documents/${id}/file`,
};

export const habits = {
  list: () => api.get('/habits'),
  create: (body) => api.post('/habits', body),
  update: (id, body) => api.put(`/habits/${id}`, body),
  pause: (id) => api.patch(`/habits/${id}/pause`),
  log: (id, body = {}) => api.post(`/habits/${id}/logs`, body),
  remove: (id) => api.del(`/habits/${id}`),
};

export const assistant = {
  conversations: () => api.get('/assistant/conversations'),
  conversation: (id) => api.get(`/assistant/conversations/${id}`),
  remove: (id) => api.del(`/assistant/conversations/${id}`),
  ask: (message, conversationId, consent) => api.post('/assistant/message', { message, conversationId, consent }),
  act: (type, payload, confirmed) => api.post('/assistant/action', { type, payload, confirmed }),
  draftPlan: () => api.get('/assistant/draft-plan'),
  sources: () => api.get('/assistant/sources'),
};

export const dashboard = {
  summary: () => api.get('/dashboard/summary'),
  activity: () => api.get('/dashboard/activity'),
};
