import { useEffect, useState } from 'react';
import { habits as habitsApi } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORY_COLORS } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Field, Pill, Empty, Skeleton, ConfirmDialog, Bar } from '../components/ui.jsx';

function HabitModal({ open, onClose, onSaved, habit }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', frequency: 'daily', targetCount: 1, color: CATEGORY_COLORS[0], reminderAt: '20:00' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(habit ? {
      title: habit.title, frequency: habit.frequency, targetCount: habit.targetCount,
      color: habit.color || CATEGORY_COLORS[0], reminderAt: habit.reminderAt || '20:00',
    } : { title: '', frequency: 'daily', targetCount: 1, color: CATEGORY_COLORS[0], reminderAt: '20:00' });
  }, [open, habit]);

  const submit = async () => {
    if (!form.title.trim()) return setError('Name the habit.');
    setBusy(true);
    try {
      const payload = { ...form, title: form.title.trim(), targetCount: Number(form.targetCount) };
      if (habit) await habitsApi.update(habit._id, payload);
      else await habitsApi.create(payload);
      toast.success(habit ? 'Habit updated' : 'Habit created');
      onSaved();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? 'Edit habit' : 'New habit'}
      sub="Editing a habit keeps every past log intact."
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <div className="form-grid">
        <Field label="Habit" span>
          <input className="input" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Read 20 pages" autoFocus />
        </Field>
        <Field label="Frequency">
          <select className="select" value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </Field>
        <Field label="Target per day">
          <input className="input" type="number" min="1" max="30" value={form.targetCount} onChange={(e) => setForm((f) => ({ ...f, targetCount: e.target.value }))} />
        </Field>
        <Field label="Reminder time">
          <input className="input" type="time" value={form.reminderAt} onChange={(e) => setForm((f) => ({ ...f, reminderAt: e.target.value }))} />
        </Field>
        <Field label="Colour">
          <div className="row" style={{ gap: 6, paddingTop: 4 }}>
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm((f) => ({ ...f, color: c }))}
                aria-label={`Colour ${c}`}
                style={{
                  width: 22, height: 22, borderRadius: '50%', background: c,
                  outline: form.color === c ? '2px solid var(--ink)' : 'none',
                  outlineOffset: 2,
                }}
              />
            ))}
          </div>
        </Field>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

export default function Habits() {
  const toast = useToast();
  const [modal, setModal] = useState({ open: false, habit: null });
  const [confirm, setConfirm] = useState(null);
  const data = useFetch(() => habitsApi.list(), []);

  const items = data.data?.items || [];
  const heatmap = data.data?.heatmap || [];
  const today = data.data?.today;

  const reload = () => data.reload();

  const log = async (habit, undo = false) => {
    try {
      await habitsApi.log(habit._id, undo ? { completed: false } : {});
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const pause = async (habit) => {
    try {
      await habitsApi.pause(habit._id);
      toast.success(habit.active ? 'Habit paused — history kept' : 'Habit resumed');
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const remove = async () => {
    try {
      await habitsApi.remove(confirm._id);
      toast.success('Habit deleted');
      setConfirm(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const active = items.filter((h) => h.active);
  const doneCount = active.filter((h) => h.completedToday).length;
  const bestStreak = Math.max(0, ...items.map((h) => h.streak || 0));

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 05</div>
          <h1>Habit tracker</h1>
          <p className="page-head__sub">Small routines, marked daily. Streaks break honestly and history is never lost when you pause.</p>
        </div>
        <div className="page-head__actions">
          <button className="btn btn--primary" onClick={() => setModal({ open: true, habit: null })}><Icon name="plus" size={13} /> New habit</button>
        </div>
      </div>

      <div className="grid g-2-1">
        <div className="stack">
          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">Today</div>
                <div className="tiny muted">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <span className="mono small">{doneCount}/{active.length}</span>
                <Pill tone={doneCount === active.length && active.length ? 'done' : 'medium'}>
                  {active.length ? Math.round((doneCount / active.length) * 100) : 0}%
                </Pill>
              </div>
            </div>
            <div className="card__body" style={{ paddingTop: 6 }}>
              {data.loading && !data.data ? <><Skeleton /><Skeleton /></> : active.length === 0 ? (
                <Empty mark="✦" title="No active habits" text="Start with one habit you can actually keep for a week." action={<button className="btn btn--sm" onClick={() => setModal({ open: true, habit: null })}>Create habit</button>} />
              ) : (
                active.map((h) => (
                  <div key={h._id} className="spread" style={{ padding: '11px 0', borderBottom: '1px solid var(--rule)', gap: 10 }}>
                    <div className="row" style={{ gap: 10, minWidth: 0, flex: 1 }}>
                      <button
                        className={`task__check ${h.completedToday ? 'on' : ''}`}
                        onClick={() => log(h, h.completedToday)}
                        aria-label={h.completedToday ? 'Undo today' : 'Mark done'}
                      >
                        <Icon name="check" size={10} />
                      </button>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 520, textDecoration: h.completedToday ? 'line-through' : 'none', color: h.completedToday ? 'var(--ink-4)' : 'var(--ink)' }}>
                          {h.title}
                        </div>
                        <div className="task__meta">
                          <span className="row" style={{ gap: 4 }}>
                            <Icon name="flame" size={11} style={{ color: h.streak > 0 ? 'var(--clay)' : 'var(--ink-4)' }} />
                            {h.streak} day streak
                          </span>
                          <span>· {h.frequency === 'daily' ? `target ${h.targetCount}/day` : 'weekly'}</span>
                          <span>· {h.last30Rate}% last 30d</span>
                        </div>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 2 }}>
                      <button className="btn btn--ghost btn--icon" onClick={() => pause(h)} title={h.active ? 'Pause' : 'Resume'}>
                        <Icon name={h.active ? 'pause' : 'play'} size={12} />
                      </button>
                      <button className="btn btn--ghost btn--icon" onClick={() => setModal({ open: true, habit: h })} title="Edit">
                        <Icon name="edit" size={12} />
                      </button>
                      <button className="btn btn--ghost btn--icon" onClick={() => setConfirm(h)} title="Delete">
                        <Icon name="trash" size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">12-week rhythm</div>
                <div className="tiny muted">One square per day — darker means more habits completed</div>
              </div>
            </div>
            <div className="card__body">
              {heatmap.length ? (
                <>
                  <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
                    <div className="heat" style={{ minWidth: 420 }}>
                      {heatmap.map((c) => (
                        <div
                          key={c.date}
                          className="heat__cell"
                          data-v={Math.min(c.count, 4)}
                          title={`${c.date} · ${c.count} completed`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 12, justifyContent: 'flex-end' }}>
                    <span className="tiny muted">less</span>
                    {[0, 1, 2, 3, 4].map((v) => <span key={v} className="heat__cell" data-v={v} style={{ width: 10, height: 10 }} />)}
                    <span className="tiny muted">more</span>
                  </div>
                </>
              ) : <Skeleton h={90} />}
            </div>
          </div>

          {items.filter((h) => !h.active).length > 0 && (
            <div className="card">
              <div className="card__head">
                <div className="card__title">Paused</div>
                <span className="eyebrow">history preserved</span>
              </div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {items.filter((h) => !h.active).map((h) => (
                  <div key={h._id} className="spread" style={{ padding: '8px 0', borderBottom: '1px solid var(--rule)' }}>
                    <span className="row" style={{ gap: 8 }}>
                      <span className="dot" style={{ background: h.color }} />
                      <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>{h.title}</span>
                    </span>
                    <button className="btn btn--sm btn--ghost" onClick={() => pause(h)}><Icon name="play" size={11} /> Resume</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card card--nick">
            <div className="card__head"><div className="card__title">This week</div></div>
            <div className="card__body">
              <div className="kv">
                <div className="kv__row"><span className="kv__k">Done today</span><span className="kv__v">{doneCount} of {active.length}</span></div>
                <div className="kv__row"><span className="kv__k">Best current streak</span><span className="kv__v">{bestStreak} days</span></div>
                <div className="kv__row"><span className="kv__k">Active habits</span><span className="kv__v">{active.length}</span></div>
              </div>
              <hr className="divider" />
              <Bar value={active.length ? (doneCount / active.length) * 100 : 0} tone="var(--pine)" />
              <div className="tiny muted" style={{ marginTop: 6 }}>today's completion</div>
            </div>
          </div>

          {active.map((h) => (
            <div className="card" key={h._id}>
              <div className="card__body" style={{ padding: '14px 16px' }}>
                <div className="spread" style={{ marginBottom: 8 }}>
                  <span className="row" style={{ gap: 7 }}>
                    <span className="dot" style={{ background: h.color }} />
                    <span style={{ fontSize: 12.5, fontWeight: 550 }}>{h.title}</span>
                  </span>
                  <span className="mono tiny" style={{ color: 'var(--clay)' }}>{h.streak}d</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(14, 1fr)', gap: 3 }}>
                  {Array.from({ length: 14 }, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - (13 - i));
                    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    const on = (h.recentDates || []).includes(key);
                    return <span key={key} title={key} style={{ aspectRatio: '1', borderRadius: 2, background: on ? h.color : 'var(--paper-3)' }} />;
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <HabitModal open={modal.open} habit={modal.habit} onClose={() => setModal({ open: false, habit: null })} onSaved={reload} />
      <ConfirmDialog
        open={!!confirm}
        title="Delete this habit?"
        message={`"${confirm?.title}" and all of its completion history will be removed. Pausing keeps the history instead.`}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
