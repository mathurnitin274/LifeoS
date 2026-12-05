import { useEffect, useMemo, useState } from 'react';
import { career } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { fmtDate, fmtTime, toLocalInput, dateInput, CHART_PALETTE, relative } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Field, Pill, Empty, Skeleton, Segmented, ConfirmDialog, SearchBox } from '../components/ui.jsx';

const STATUSES = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected'];
const STATUS_COLORS = {
  saved: 'var(--paper-3)', applied: 'var(--slate)', assessment: 'var(--ochre)',
  interview: 'var(--slate)', offer: 'var(--pine)', rejected: 'var(--clay)',
};

function AppModal({ open, onClose, onSaved, app }) {
  const toast = useToast();
  const [form, setForm] = useState({
    company: '', role: '', jobUrl: '', location: '', source: 'linkedin',
    appliedAt: dateInput(new Date()), status: 'applied', salary: '', notes: '', nextActionAt: '',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(app ? {
      company: app.company || '', role: app.role || '', jobUrl: app.jobUrl || '',
      location: app.location || '', source: app.source || 'other',
      appliedAt: dateInput(app.appliedAt), status: app.status || 'saved',
      salary: app.salary || '', notes: app.notes || '', nextActionAt: dateInput(app.nextActionAt),
    } : {
      company: '', role: '', jobUrl: '', location: '', source: 'linkedin',
      appliedAt: dateInput(new Date()), status: 'applied', salary: '', notes: '', nextActionAt: '',
    });
  }, [open, app]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.company.trim() || !form.role.trim()) return setErrors({ company: !form.company.trim() ? 'Company is required.' : '', role: !form.role.trim() ? 'Role is required.' : '' });
    setBusy(true);
    try {
      const payload = {
        company: form.company.trim(),
        role: form.role.trim(),
        jobUrl: form.jobUrl,
        location: form.location,
        source: form.source,
        appliedAt: new Date(form.appliedAt).toISOString(),
        status: form.status,
        salary: form.salary ? Number(form.salary) : 0,
        notes: form.notes,
        nextActionAt: form.nextActionAt ? new Date(form.nextActionAt).toISOString() : null,
      };
      if (app) await career.update(app._id, payload);
      else await career.create(payload);
      toast.success(app ? 'Application updated' : 'Application tracked');
      onSaved();
      onClose();
    } catch (e) {
      const map = {};
      (e.details || []).forEach((d) => { map[d.field] = d.message; });
      setErrors(Object.keys(map).length ? map : { form: e.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={app ? 'Edit application' : 'Track an application'}
      sub="Company, role and stage — interview rounds are added from the detail panel."
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <div className="form-grid">
        <Field label="Company" error={errors.company}>
          <input className="input" value={form.company} onChange={set('company')} placeholder="Razorpay" autoFocus />
        </Field>
        <Field label="Role" error={errors.role}>
          <input className="input" value={form.role} onChange={set('role')} placeholder="Backend Intern" />
        </Field>
        <Field label="Job link" span>
          <input className="input" value={form.jobUrl} onChange={set('jobUrl')} placeholder="https://…" />
        </Field>
        <Field label="Location">
          <input className="input" value={form.location} onChange={set('location')} placeholder="Bengaluru / Remote" />
        </Field>
        <Field label="Source">
          <select className="select" value={form.source} onChange={set('source')}>
            {['linkedin', 'naukri', 'referral', 'company', 'campus', 'other'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Applied on">
          <input className="input" type="date" value={form.appliedAt} onChange={set('appliedAt')} />
        </Field>
        <Field label="Stage">
          <select className="select" value={form.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Package (annual)" hint="Optional, stored for your reference only.">
          <input className="input" type="number" value={form.salary} onChange={set('salary')} placeholder="800000" />
        </Field>
        <Field label="Next action by">
          <input className="input" type="date" value={form.nextActionAt} onChange={set('nextActionAt')} />
        </Field>
        <Field label="Notes" span>
          <textarea className="textarea" value={form.notes} onChange={set('notes')} placeholder="Referral contact, JD highlights, follow-up dates…" />
        </Field>
        {errors.form && <div className="field__error span-2">{errors.form}</div>}
      </div>
    </Modal>
  );
}

function InterviewModal({ open, onClose, onSaved, appId }) {
  const toast = useToast();
  const [form, setForm] = useState({ scheduledAt: '', round: 'Round 1', mode: 'online', notes: '', addEvent: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setForm({ scheduledAt: '', round: 'Round 1', mode: 'online', notes: '', addEvent: true }); setError(''); } }, [open]);

  const submit = async () => {
    if (!form.scheduledAt) return setError('Pick the interview date and time.');
    setBusy(true);
    try {
      await career.addInterview({
        applicationId: appId,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        round: form.round,
        mode: form.mode,
        notes: form.notes,
        createCalendarEvent: form.addEvent,
      });
      toast.success(form.addEvent ? 'Interview added and put on your calendar' : 'Interview added');
      onSaved();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add an interview round"
      sub="Linked to the application — and optionally to your calendar."
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Add round'}</button></>}
    >
      <div className="form-grid">
        <Field label="When" span>
          <input className="input" type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm((f) => ({ ...f, scheduledAt: e.target.value }))} autoFocus />
        </Field>
        <Field label="Round">
          <input className="input" value={form.round} onChange={(e) => setForm((f) => ({ ...f, round: e.target.value }))} placeholder="Technical Round 2" />
        </Field>
        <Field label="Mode">
          <select className="select" value={form.mode} onChange={(e) => setForm((f) => ({ ...f, mode: e.target.value }))}>
            {['online', 'onsite', 'phone'].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Notes" span>
          <textarea className="textarea" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Topics to revise, interviewer name…" />
        </Field>
        <label className="row span-2" style={{ gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={form.addEvent} onChange={(e) => setForm((f) => ({ ...f, addEvent: e.target.checked }))} />
          Also create a calendar event
        </label>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

function PracticeModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ topic: '', problemName: '', difficulty: 'medium', minutes: 30, result: 'solved', link: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setForm({ topic: '', problemName: '', difficulty: 'medium', minutes: 30, result: 'solved', link: '' }); setError(''); } }, [open]);

  const submit = async () => {
    if (!form.topic.trim() || !form.problemName.trim()) return setError('Topic and problem name are required.');
    setBusy(true);
    try {
      await career.logPractice({ ...form, minutes: Number(form.minutes) });
      toast.success('Practice logged');
      onSaved();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log coding practice"
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Log it'}</button></>}
    >
      <div className="form-grid">
        <Field label="Topic">
          <input className="input" value={form.topic} onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))} placeholder="Trees" autoFocus />
        </Field>
        <Field label="Problem">
          <input className="input" value={form.problemName} onChange={(e) => setForm((f) => ({ ...f, problemName: e.target.value }))} placeholder="Binary Tree Level Order" />
        </Field>
        <Field label="Difficulty">
          <select className="select" value={form.difficulty} onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))}>
            {['easy', 'medium', 'hard'].map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Minutes">
          <input className="input" type="number" min="1" value={form.minutes} onChange={(e) => setForm((f) => ({ ...f, minutes: e.target.value }))} />
        </Field>
        <Field label="Outcome">
          <select className="select" value={form.result} onChange={(e) => setForm((f) => ({ ...f, result: e.target.value }))}>
            {['solved', 'partial', 'stuck'].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Link">
          <input className="input" value={form.link} onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))} placeholder="LeetCode URL" />
        </Field>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

export default function Career() {
  const toast = useToast();
  const [tab, setTab] = useState('board');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [appModal, setAppModal] = useState({ open: false, app: null });
  const [interviewModal, setInterviewModal] = useState({ open: false, appId: null });
  const [practiceModal, setPracticeModal] = useState(false);
  const [detail, setDetail] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const apps = useFetch(() => career.applications(), []);
  const practice = useFetch(() => career.practice(), []);

  const reload = () => { apps.reload(); practice.reload(); };

  const all = apps.data?.items || [];

  const filtered = useMemo(() => {
    let items = all;
    if (statusFilter !== 'all') items = items.filter((a) => a.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter((a) => a.company.toLowerCase().includes(q) || a.role.toLowerCase().includes(q));
    }
    return items;
  }, [all, statusFilter, search]);

  const setStatus = async (id, status) => {
    try {
      await career.setStatus(id, status);
      toast.success(`Moved to ${status}`);
      reload();
      if (detail?._id === id) setDetail((d) => ({ ...d, status }));
    } catch (e) { toast.error(e.message); }
  };

  const removeApp = async () => {
    try {
      await career.remove(confirm._id);
      toast.success('Application removed');
      setConfirm(null);
      setDetail(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const current = detail ? all.find((a) => a._id === detail._id) || detail : null;
  const stats = apps.data;

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 03</div>
          <h1>Career tracker</h1>
          <p className="page-head__sub">Applications, interview rounds and coding practice in one pipeline — so nothing goes quiet after you hit apply.</p>
        </div>
        <div className="page-head__actions">
          <button className="btn" onClick={() => setPracticeModal(true)}><Icon name="book" size={13} /> Log practice</button>
          <button className="btn btn--primary" onClick={() => setAppModal({ open: true, app: null })}><Icon name="plus" size={13} /> Application</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="stat__label"><Icon name="briefcase" size={11} /> Tracked</div>
          <div className="stat__value">{stats?.items?.length || 0}</div>
          <div className="stat__meta">applications on record</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="target" size={11} /> Active</div>
          <div className="stat__value" style={{ color: 'var(--slate)' }}>
            {all.filter((a) => !['rejected', 'offer'].includes(a.status)).length}
          </div>
          <div className="stat__meta">still in play</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="calendar" size={11} /> Interviews</div>
          <div className="stat__value">{stats?.upcoming?.length || 0}</div>
          <div className="stat__meta">upcoming rounds</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="bolt" size={11} /> Practice</div>
          <div className="stat__value">{practice.data?.stats?.total || 0}</div>
          <div className="stat__meta">
            {practice.data?.stats?.solved || 0} solved · {Math.round((practice.data?.stats?.totalMinutes || 0) / 60)}h logged
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'board', label: 'Pipeline' }, { value: 'practice', label: 'Practice log' }]} />
      </div>

      {tab === 'board' ? (
        <div className="grid g-3-2">
          <div className="card">
            <div className="card__head" style={{ flexWrap: 'wrap', gap: 10 }}>
              <Segmented
                value={statusFilter}
                onChange={setStatusFilter}
                options={[{ value: 'all', label: 'All' }, ...STATUSES.filter((s) => !['rejected'].includes(s)).map((s) => ({ value: s, label: s }))]}
              />
              <SearchBox value={search} onChange={setSearch} placeholder="Company or role…" />
            </div>
            <div className="card__body" style={{ padding: 0 }}>
              {apps.loading && !apps.data ? (
                <div style={{ padding: 16 }}><Skeleton /><Skeleton /><Skeleton /></div>
              ) : filtered.length === 0 ? (
                <Empty mark="→" title="No applications match" text="Track one and its stages will show here." action={<button className="btn btn--sm" onClick={() => setAppModal({ open: true, app: null })}>Add application</button>} />
              ) : (
                <table className="table">
                  <thead><tr><th>Company</th><th>Role</th><th>Stage</th><th>Applied</th><th className="right">Rounds</th><th /></tr></thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a._id} style={{ cursor: 'pointer' }} onClick={() => setDetail(a)}>
                        <td style={{ fontWeight: 550 }}>{a.company}</td>
                        <td style={{ color: 'var(--ink-2)' }}>{a.role}</td>
                        <td><Pill tone={a.status}>{a.status}</Pill></td>
                        <td className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{fmtDate(a.appliedAt)}</td>
                        <td className="right mono tiny">{a.interviews?.length || 0}</td>
                        <td className="right"><Icon name="chevronRight" size={13} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="stack">
            <div className="card card--nick">
              <div className="card__head"><div className="card__title">Pipeline</div></div>
              <div className="card__body">
                {stats?.pipeline?.some((p) => p.count > 0) ? (
                  <>
                    <div className="pipeline">
                      {stats.pipeline.map((p) => p.count > 0 && (
                        <div key={p.status} className="pipeline__seg" style={{ flex: p.count, background: STATUS_COLORS[p.status] }} title={`${p.status}: ${p.count}`}>
                          {p.count}
                        </div>
                      ))}
                    </div>
                    <div className="stack" style={{ gap: 6, marginTop: 14 }}>
                      {stats.pipeline.map((p) => (
                        <div className="spread" key={p.status}>
                          <span className="row" style={{ gap: 7, fontSize: 12.5 }}>
                            <span className="dot" style={{ background: STATUS_COLORS[p.status] }} />
                            {p.status}
                          </span>
                          <span className="mono tiny muted">{p.count}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : <Empty mark="—" title="Pipeline is empty" />}
              </div>
            </div>

            <div className="card">
              <div className="card__head"><div className="card__title">Upcoming interviews</div></div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {stats?.upcoming?.length ? stats.upcoming.map((iv) => (
                  <div key={iv._id} style={{ padding: '9px 0', borderBottom: '1px solid var(--rule)' }}>
                    <div className="spread">
                      <span style={{ fontSize: 12.5, fontWeight: 550 }}>{iv.application?.company || 'Application'}</span>
                      <Pill tone="interview">{iv.mode}</Pill>
                    </div>
                    <div className="tiny muted" style={{ marginTop: 2 }}>
                      {iv.round} · {fmtDate(iv.scheduledAt)} at {fmtTime(iv.scheduledAt)}
                    </div>
                  </div>
                )) : <div className="tiny muted" style={{ padding: '8px 0' }}>No interviews scheduled. Add a round from an application.</div>}
              </div>
            </div>

            <div className="card">
              <div className="card__head"><div className="card__title">Practice by topic</div></div>
              <div className="card__body" style={{ paddingTop: 8 }}>
                {practice.data?.topics?.length ? practice.data.topics.map((t, i) => (
                  <div key={t.topic} className="spread" style={{ padding: '5px 0' }}>
                    <span className="row" style={{ gap: 7, fontSize: 12.5 }}>
                      <span className="dot" style={{ background: CHART_PALETTE[i % CHART_PALETTE.length] }} />
                      {t.topic}
                    </span>
                    <span className="mono tiny muted">{t.count}</span>
                  </div>
                )) : <span className="tiny muted">No practice logged yet.</span>}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid g-3-2">
          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">Coding practice</div>
                <div className="tiny muted">Newest first — topic, difficulty and outcome</div>
              </div>
              <button className="btn btn--sm" onClick={() => setPracticeModal(true)}><Icon name="plus" size={12} /> Log</button>
            </div>
            <div className="card__body" style={{ padding: 0 }}>
              {practice.data?.items?.length ? (
                <table className="table">
                  <thead><tr><th>Problem</th><th>Topic</th><th>Difficulty</th><th className="right">Minutes</th><th>Outcome</th><th>When</th></tr></thead>
                  <tbody>
                    {practice.data.items.map((p) => (
                      <tr key={p._id}>
                        <td style={{ fontWeight: 520 }}>{p.problemName}</td>
                        <td className="tiny muted">{p.topic}</td>
                        <td><Pill tone={p.difficulty === 'easy' ? 'low' : p.difficulty === 'hard' ? 'high' : 'medium'}>{p.difficulty}</Pill></td>
                        <td className="right mono tiny">{p.minutes}</td>
                        <td><Pill tone={p.result}>{p.result}</Pill></td>
                        <td className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{relative(p.practicedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <Empty mark="⌘" title="No practice logged" text="Log a problem after you solve it — the topic chart builds itself." action={<button className="btn btn--sm" onClick={() => setPracticeModal(true)}>Log practice</button>} />}
            </div>
          </div>

          <div className="stack">
            <div className="card">
              <div className="card__head"><div className="card__title">Strengths & gaps</div></div>
              <div className="card__body">
                {practice.data?.topics?.length ? (
                  <>
                    <div className="eyebrow" style={{ marginBottom: 8 }}>Most practised</div>
                    {practice.data.topics.slice(0, 3).map((t, i) => (
                      <div key={t.topic} className="spread" style={{ padding: '5px 0' }}>
                        <span className="row" style={{ gap: 7, fontSize: 12.5 }}>
                          <span className="dot" style={{ background: CHART_PALETTE[i] }} />{t.topic}
                        </span>
                        <span className="mono tiny muted">{t.count} problems</span>
                      </div>
                    ))}
                    <hr className="divider" />
                    <div className="eyebrow" style={{ marginBottom: 8 }}>Outcome mix</div>
                    {['solved', 'partial', 'stuck'].map((r) => {
                      const n = practice.data.items.filter((p) => p.result === r).length;
                      const total = practice.data.items.length || 1;
                      return (
                        <div key={r} className="meter" style={{ marginBottom: 7 }}>
                          <span style={{ width: 52, fontSize: 11.5 }}>{r}</span>
                          <div className="bar bar--thin"><div className="bar__fill" style={{ width: `${(n / total) * 100}%`, background: r === 'solved' ? 'var(--pine)' : r === 'partial' ? 'var(--ochre)' : 'var(--clay)' }} /></div>
                          <span className="meter__val">{n}</span>
                        </div>
                      );
                    })}
                  </>
                ) : <span className="tiny muted">Log practice to see the breakdown.</span>}
              </div>
            </div>

            <div className="card">
              <div className="card__head"><div className="card__title">Recent sessions</div></div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {practice.data?.items?.slice(0, 5).map((p) => (
                  <div key={p._id} className="spread" style={{ padding: '6px 0', borderBottom: '1px solid var(--rule)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.problemName}</div>
                      <div className="tiny muted">{p.topic} · {p.minutes}m</div>
                    </div>
                    <Pill tone={p.result}>{p.result}</Pill>
                  </div>
                ))}
                {!practice.data?.items?.length && <span className="tiny muted">Nothing yet.</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={!!current}
        onClose={() => setDetail(null)}
        wide
        title={current ? `${current.company}` : ''}
        sub={current ? `${current.role} · ${current.location || 'Location not set'}` : ''}
        footer={current ? (
          <>
            <button className="btn btn--danger" onClick={() => setConfirm(current)}>Delete</button>
            <div style={{ flex: 1 }} />
            <button className="btn" onClick={() => { setInterviewModal({ open: true, appId: current._id }); }}>Add interview</button>
            <button className="btn btn--primary" onClick={() => { setAppModal({ open: true, app: current }); setDetail(null); }}>Edit</button>
          </>
        ) : null}
      >
        {current && (
          <div className="stack" style={{ gap: 16 }}>
            <div className="row row--wrap" style={{ gap: 6 }}>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  className={`btn btn--sm ${current.status === s ? 'btn--primary' : ''}`}
                  onClick={() => setStatus(current._id, s)}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="grid g2" style={{ gap: 12 }}>
              <div className="kv">
                <div className="kv__row"><span className="kv__k">Applied</span><span className="kv__v">{fmtDate(current.appliedAt)}</span></div>
                <div className="kv__row"><span className="kv__k">Source</span><span className="kv__v">{current.source}</span></div>
                <div className="kv__row"><span className="kv__k">Package</span><span className="kv__v">{current.salary ? `₹${Number(current.salary).toLocaleString('en-IN')}` : '—'}</span></div>
              </div>
              <div className="kv">
                <div className="kv__row"><span className="kv__k">Next action</span><span className="kv__v">{current.nextActionAt ? fmtDate(current.nextActionAt) : '—'}</span></div>
                <div className="kv__row"><span className="kv__k">Rounds</span><span className="kv__v">{current.interviews?.length || 0}</span></div>
                <div className="kv__row">
                  <span className="kv__k">Job link</span>
                  <span className="kv__v">
                    {current.jobUrl ? <a href={current.jobUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--clay)' }}>Open <Icon name="link" size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /></a> : '—'}
                  </span>
                </div>
              </div>
            </div>

            {current.notes && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 5 }}>Notes</div>
                <p style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{current.notes}</p>
              </div>
            )}

            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Interview rounds</div>
              {current.interviews?.length ? current.interviews.map((iv) => (
                <div key={iv._id} className="spread" style={{ padding: '8px 0', borderBottom: '1px solid var(--rule)' }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 550 }}>{iv.round}</div>
                    <div className="tiny muted">{fmtDate(iv.scheduledAt)} at {fmtTime(iv.scheduledAt)} · {iv.mode}</div>
                  </div>
                  <Pill tone={iv.outcome}>{iv.outcome}</Pill>
                </div>
              )) : <div className="tiny muted">No rounds recorded yet.</div>}
            </div>
          </div>
        )}
      </Modal>

      <AppModal open={appModal.open} app={appModal.app} onClose={() => setAppModal({ open: false, app: null })} onSaved={reload} />
      <InterviewModal open={interviewModal.open} appId={interviewModal.appId} onClose={() => setInterviewModal({ open: false, appId: null })} onSaved={reload} />
      <PracticeModal open={practiceModal} onClose={() => setPracticeModal(false)} onSaved={reload} />
      <ConfirmDialog
        open={!!confirm}
        title="Delete this application?"
        message={`${confirm?.company} — ${confirm?.role} and its interview rounds will be removed.`}
        onConfirm={removeApp}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
