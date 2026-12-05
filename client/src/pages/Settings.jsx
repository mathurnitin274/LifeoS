import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, assistant } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTheme, ACCENTS } from '../hooks/useTheme.js';
import { useFetch } from '../hooks/useFetch.js';
import { initials, fmtDate, download } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Field, Modal, Pill, ConfirmDialog, Skeleton } from '../components/ui.jsx';

export default function Settings() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { theme, accent, toggle, setAccent } = useTheme();
  const [form, setForm] = useState({ name: '', currency: 'INR', goals: '' });
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const sources = useFetch(() => assistant.sources(), []);

  useEffect(() => {
    if (user) setForm({ name: user.name || '', currency: user.currency || 'INR', goals: (user.goals || []).join('\n') });
  }, [user]);

  const saveProfile = async () => {
    setBusy(true);
    try {
      const goals = form.goals.split('\n').map((g) => g.trim()).filter(Boolean).slice(0, 6);
      const res = await auth.update({ name: form.name.trim(), currency: form.currency, goals });
      updateUser(res.user);
      toast.success('Profile saved');
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const toggleConsent = async () => {
    try {
      const res = await auth.update({ aiConsent: !user.aiConsent });
      updateUser(res.user);
      toast.success(res.user.aiConsent ? 'Assistant access granted' : 'Assistant access revoked');
    } catch (e) { toast.error(e.message); }
  };

  const exportData = async () => {
    try {
      const data = await auth.exportData();
      download(`lifeos-export-${new Date().toISOString().slice(0, 10)}.json`, data);
      toast.success('Your data was downloaded');
    } catch (e) { toast.error(e.message); }
  };

  const deleteAccount = async () => {
    try {
      await auth.deleteAccount();
      toast.success('Account deleted');
      await logout();
      navigate('/login');
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Account</div>
          <h1>Settings</h1>
          <p className="page-head__sub">Your profile, privacy controls, and the data you can take with you.</p>
        </div>
      </div>

      <div className="grid g-2-1">
        <div className="stack">
          <div className="card">
            <div className="card__head"><div className="card__title">Profile</div></div>
            <div className="card__body">
              <div className="row" style={{ gap: 14, marginBottom: 18 }}>
                <span className="avatar avatar--lg">{initials(user?.name)}</span>
                <div>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 19 }}>{user?.name}</div>
                  <div className="tiny muted">{user?.email}</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>Member since {fmtDate(user?.createdAt)}</div>
                </div>
              </div>
              <div className="form-grid">
                <Field label="Full name">
                  <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </Field>
                <Field label="Currency">
                  <select className="select" value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}>
                    {['INR', 'USD', 'EUR', 'GBP'].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Personal goals" span hint="One per line, up to six. Shown to the assistant when drafting plans.">
                  <textarea className="textarea" value={form.goals} onChange={(e) => setForm((f) => ({ ...f, goals: e.target.value }))} placeholder={'Land a backend role by March\nSave ₹40,000 this quarter'} />
                </Field>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
                <button className="btn btn--primary" onClick={saveProfile} disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">Privacy & the assistant</div>
                <div className="tiny muted">Nothing is sent anywhere until you allow it</div>
              </div>
            </div>
            <div className="card__body">
              <div className="spread" style={{ paddingBottom: 12, borderBottom: '1px solid var(--rule)' }}>
                <div style={{ maxWidth: '46ch' }}>
                  <div style={{ fontSize: 13, fontWeight: 550 }}>Assistant access to my records</div>
                  <div className="tiny muted" style={{ marginTop: 2, lineHeight: 1.5 }}>
                    Lets LifeOS gather your own tasks, expenses, applications, documents and habits to answer questions. It cannot modify anything without confirmation.
                  </div>
                </div>
                <button className={`btn btn--sm ${user?.aiConsent ? '' : 'btn--primary'}`} onClick={toggleConsent}>
                  {user?.aiConsent ? 'Revoke' : 'Allow'}
                </button>
              </div>

              <div className="spread" style={{ padding: '12px 0', borderBottom: '1px solid var(--rule)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 550 }}>AI provider</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>
                    {sources.data?.providerConnected
                      ? 'An external LLM is configured. Questions are answered by it using only your assembled context.'
                      : 'No external LLM configured — answers come from the built-in rules engine, entirely on your server.'}
                  </div>
                </div>
                <Pill tone={sources.data?.providerConnected ? 'medium' : 'done'} dot>
                  {sources.data?.providerConnected ? 'external' : 'local'}
                </Pill>
              </div>

              <div style={{ paddingTop: 14 }}>
                <div className="spread">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 550 }}>Appearance</div>
                    <div className="tiny muted" style={{ marginTop: 2 }}>Daylight or midnight, and the accent colour that carries through every chart.</div>
                  </div>
                  <button className="btn btn--sm" onClick={toggle}>
                    <Icon name={theme === 'light' ? 'moon' : 'sun'} size={12} />
                    {theme === 'light' ? 'Midnight' : 'Daylight'}
                  </button>
                </div>
                <div className="row" style={{ marginTop: 14, gap: 8, flexWrap: 'wrap' }}>
                  {ACCENTS.map((a) => (
                    <button
                      key={a.id}
                      className="btn btn--sm"
                      onClick={() => setAccent(a.id)}
                      aria-pressed={accent === a.id}
                      style={{
                        gap: 8,
                        borderColor: accent === a.id ? 'var(--pine)' : undefined,
                        boxShadow: accent === a.id ? 'inset 0 0 0 1px var(--pine)' : undefined,
                      }}
                    >
                      <span style={{ width: 11, height: 11, borderRadius: '50%', background: a.swatch, flex: 'none' }} />
                      {a.label}
                      {accent === a.id && <Icon name="check" size={11} />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="card" style={{ borderColor: 'color-mix(in srgb, var(--rose) 30%, var(--rule))' }}>
            <div className="card__head">
              <div>
                <div className="card__title">Your data</div>
                <div className="tiny muted">Export a copy or delete everything</div>
              </div>
            </div>
            <div className="card__body">
              <div className="spread" style={{ paddingBottom: 12, borderBottom: '1px solid var(--rule)' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 550 }}>Export as JSON</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>Every task, transaction, application, document record and habit log.</div>
                </div>
                <button className="btn btn--sm" onClick={exportData}><Icon name="download" size={12} /> Export</button>
              </div>
              <div className="spread" style={{ paddingTop: 12 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 550, color: 'var(--rose)' }}>Delete account</div>
                  <div className="tiny muted" style={{ marginTop: 2 }}>Removes your account and every record it owns. This cannot be undone.</div>
                </div>
                <button className="btn btn--sm btn--danger" onClick={() => setDeleteOpen(true)}>Delete</button>
              </div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card card--nick">
            <div className="card__head"><div className="card__title">At a glance</div></div>
            <div className="card__body">
              {sources.data ? (
                <div className="kv">
                  <div className="kv__row"><span className="kv__k">Tasks</span><span className="kv__v">{sources.data.counts.tasks}</span></div>
                  <div className="kv__row"><span className="kv__k">Transactions</span><span className="kv__v">{sources.data.counts.transactionsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Applications</span><span className="kv__v">{sources.data.counts.applicationsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Documents</span><span className="kv__v">{sources.data.counts.documentsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Habits</span><span className="kv__v">{sources.data.counts.habits}</span></div>
                  <div className="kv__row"><span className="kv__k">Consent</span><span className="kv__v">{user?.aiConsent ? 'granted' : 'not granted'}</span></div>
                </div>
              ) : <Skeleton h={80} />}
            </div>
          </div>

          <div className="card">
            <div className="card__head"><div className="card__title">Account</div></div>
            <div className="card__body">
              <button
                className="btn btn--block"
                onClick={async () => { await logout(); navigate('/login'); }}
              >
                <Icon name="logout" size={13} /> Sign out
              </button>
              <div className="tiny muted" style={{ marginTop: 12, lineHeight: 1.55 }}>
                Sessions use short-lived access tokens with an httpOnly refresh cookie. Signing out clears both.
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => { setDeleteOpen(false); setConfirmText(''); }}
        title="Delete your account?"
        sub="This removes every record you own."
        footer={
          <>
            <button className="btn" onClick={() => { setDeleteOpen(false); setConfirmText(''); }}>Cancel</button>
            <button className="btn btn--danger" onClick={deleteAccount} disabled={confirmText !== 'DELETE'}>Delete permanently</button>
          </>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--ink-2)', marginBottom: 12, lineHeight: 1.6 }}>
          All tasks, transactions, budgets, applications, documents, habit logs and assistant conversations tied to your account will be deleted. Export a copy first if you need one.
        </p>
        <Field label="Type DELETE to confirm">
          <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
        </Field>
      </Modal>
    </div>
  );
}
