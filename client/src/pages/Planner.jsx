import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { planner } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import {
  fmtDate, fmtTime, fmtDateFull, dayKey, dueLabel, toLocalInput, monthName,
  startOfWeek, CATEGORY_COLORS,
} from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Field, Pill, Empty, Skeleton, Segmented, ConfirmDialog, SearchBox, Bar } from '../components/ui.jsx';

const PRIORITIES = ['low', 'medium', 'high'];

function TaskModal({ open, onClose, onSaved, categories, task }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', description: '', dueAt: '', priority: 'medium', status: 'todo', categoryId: '', recurrence: 'none' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      task
        ? {
            title: task.title || '',
            description: task.description || '',
            dueAt: toLocalInput(task.dueAt),
            priority: task.priority || 'medium',
            status: task.status || 'todo',
            categoryId: task.categoryId || '',
            recurrence: task.recurrence || 'none',
          }
        : { title: '', description: '', dueAt: '', priority: 'medium', status: 'todo', categoryId: categories[0]?._id || '', recurrence: 'none' },
    );
  }, [open, task, categories]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setErrors({ title: 'Give the task a title.' });
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
        priority: form.priority,
        status: form.status,
        categoryId: form.categoryId || null,
        recurrence: form.recurrence,
      };
      if (task) await planner.updateTask(task._id, payload);
      else await planner.createTask(payload);
      toast.success(task ? 'Task updated' : 'Task added');
      onSaved();
      onClose();
    } catch (err) {
      const details = err.details || [];
      const map = {};
      details.forEach((d) => { map[d.field] = d.message; });
      setErrors(Object.keys(map).length ? map : { form: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'New task'}
      sub={task ? 'Changes apply immediately.' : 'A due date also creates a reminder one hour before.'}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
        </>
      }
    >
      <form className="form-grid" onSubmit={submit}>
        <Field label="Title" span error={errors.title}>
          <input className="input" value={form.title} onChange={set('title')} placeholder="Finish DSA trees section" autoFocus />
        </Field>
        <Field label="Notes" span>
          <textarea className="textarea" value={form.description} onChange={set('description')} placeholder="Optional detail, links or subtasks" />
        </Field>
        <Field label="Due">
          <input className="input" type="datetime-local" value={form.dueAt} onChange={set('dueAt')} />
        </Field>
        <Field label="Priority">
          <select className="select" value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </Field>
        <Field label="Category">
          <select className="select" value={form.categoryId} onChange={set('categoryId')}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Repeats">
          <select className="select" value={form.recurrence} onChange={set('recurrence')}>
            {['none', 'daily', 'weekly', 'monthly'].map((r) => <option key={r} value={r}>{r === 'none' ? 'Does not repeat' : r}</option>)}
          </select>
        </Field>
        {errors.form && <div className="field__error span-2">{errors.form}</div>}
        <button type="submit" style={{ display: 'none' }} aria-hidden="true" />
      </form>
    </Modal>
  );
}

function EventModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', startAt: '', endAt: '', location: '', notes: '', color: '#8f4a26' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({ title: '', startAt: '', endAt: '', location: '', notes: '', color: '#8f4a26' });
      setError('');
    }
  }, [open]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.title.trim() || !form.startAt) return setError('A title and start time are required.');
    setBusy(true);
    try {
      await planner.createEvent({
        title: form.title.trim(),
        startAt: new Date(form.startAt).toISOString(),
        endAt: form.endAt ? new Date(form.endAt).toISOString() : null,
        location: form.location,
        notes: form.notes,
        color: form.color,
      });
      toast.success('Event added to the calendar');
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New event"
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Add event'}</button></>}
    >
      <div className="form-grid">
        <Field label="Title" span>
          <input className="input" value={form.title} onChange={set('title')} placeholder="Standup with mentor" autoFocus />
        </Field>
        <Field label="Starts">
          <input className="input" type="datetime-local" value={form.startAt} onChange={set('startAt')} />
        </Field>
        <Field label="Ends">
          <input className="input" type="datetime-local" value={form.endAt} onChange={set('endAt')} />
        </Field>
        <Field label="Location">
          <input className="input" value={form.location} onChange={set('location')} placeholder="Google Meet" />
        </Field>
        <Field label="Colour">
          <select className="select" value={form.color} onChange={set('color')}>
            <option value="#8f4a26">Copper</option>
            <option value="#b4462f">Clay</option>
            <option value="#33507f">Slate</option>
            <option value="#8a6a18">Ochre</option>
          </select>
        </Field>
        <Field label="Notes" span>
          <textarea className="textarea" value={form.notes} onChange={set('notes')} />
        </Field>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

function Calendar({ month, events, tasks, onPrev, onNext }) {
  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = startOfWeek(first);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const eventsOn = (d) => events.filter((e) => dayKey(e.startAt) === dayKey(d));
  const tasksOn = (d) => tasks.filter((t) => t.dueAt && dayKey(t.dueAt) === dayKey(d));
  const todayKey = dayKey();

  return (
    <div className="card">
      <div className="card__head">
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn--ghost btn--icon" onClick={onPrev} aria-label="Previous month"><Icon name="chevronLeft" size={15} /></button>
          <div className="card__title" style={{ minWidth: 150, textAlign: 'center' }}>{monthName(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`)}</div>
          <button className="btn btn--ghost btn--icon" onClick={onNext} aria-label="Next month"><Icon name="chevronRight" size={15} /></button>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <span className="row tiny muted" style={{ gap: 4 }}><span className="dot" style={{ background: 'var(--clay)' }} /> task</span>
          <span className="row tiny muted" style={{ gap: 4 }}><span className="dot" style={{ background: 'var(--pine)' }} /> event</span>
        </div>
      </div>
      <div className="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div className="cal__dow" key={d}>{d}</div>)}
        {cells.map((d) => {
          const ev = eventsOn(d);
          const tk = tasksOn(d);
          const out = d.getMonth() !== month.getMonth();
          const isToday = dayKey(d) === todayKey;
          return (
            <div key={dayKey(d)} className={`cal__cell ${out ? 'is-out' : ''} ${isToday ? 'is-today' : ''}`}>
              <span className="cal__num">{d.getDate()}</span>
              {ev.slice(0, 2).map((e) => (
                <div className="cal__chip" key={e._id} title={`${e.title} · ${fmtTime(e.startAt)}`} style={{ borderLeftColor: e.color || 'var(--pine)' }}>
                  {fmtTime(e.startAt)} {e.title}
                </div>
              ))}
              {tk.slice(0, 2).map((t) => (
                <div className="cal__chip cal__chip--task" key={t._id} title={t.title} style={{ borderLeftColor: 'var(--clay)' }}>
                  {t.title}
                </div>
              ))}
              {ev.length + tk.length > 4 && <span className="cal__more">+{ev.length + tk.length - 4}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Planner() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(params.get('view') === 'calendar' ? 'calendar' : 'list');
  const [range, setRange] = useState(params.get('range') || 'all');
  const [search, setSearch] = useState('');
  const [taskModal, setTaskModal] = useState({ open: false, task: null });
  const [eventModal, setEventModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [month, setMonth] = useState(() => new Date());

  const categories = useFetch(() => planner.categories('task'), []);
  const tasks = useFetch(() => planner.tasks(`range=${range === 'all' ? 'upcoming' : range}`), [range]);
  const allTasks = useFetch(() => planner.tasks('sort=due'), []);
  const events = useFetch(() => {
    const from = new Date(month.getFullYear(), month.getMonth() - 1, 1).toISOString();
    const to = new Date(month.getFullYear(), month.getMonth() + 2, 0).toISOString();
    return planner.events(from, to);
  }, [month.getFullYear(), month.getMonth()]);

  useEffect(() => {
    if (params.get('new') === '1') {
      setTaskModal({ open: true, task: null });
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const reload = () => { tasks.reload(); allTasks.reload(); events.reload(); };

  const toggle = async (task) => {
    try {
      await planner.toggleTask(task._id);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const remove = async () => {
    try {
      await planner.deleteTask(confirm._id);
      toast.success('Task removed');
      setConfirm(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const filtered = useMemo(() => {
    const items = tasks.data?.items || [];
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((t) => t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q));
  }, [tasks.data, search]);

  const grouped = useMemo(() => {
    const groups = { Overdue: [], Today: [], Upcoming: [], 'No date': [] };
    const today = dayKey();
    filtered.forEach((t) => {
      if (t.status === 'done') return;
      if (!t.dueAt) groups['No date'].push(t);
      else if (dayKey(t.dueAt) < today) groups.Overdue.push(t);
      else if (dayKey(t.dueAt) === today) groups.Today.push(t);
      else groups.Upcoming.push(t);
    });
    return groups;
  }, [filtered]);

  const completed = allTasks.data?.items?.filter((t) => t.status === 'done') || [];
  const catName = (id) => categories.data?.items?.find((c) => c._id === id);

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 01</div>
          <h1>Daily planner</h1>
          <p className="page-head__sub">Tasks, deadlines and the calendar — all on one page, ordered by what actually needs attention.</p>
        </div>
        <div className="page-head__actions">
          <Segmented
            value={view}
            onChange={(v) => { setView(v); setParams(v === 'calendar' ? { view: 'calendar' } : {}, { replace: true }); }}
            options={[{ value: 'list', label: 'List' }, { value: 'calendar', label: 'Calendar' }]}
          />
          <button className="btn" onClick={() => setEventModal(true)}><Icon name="calendar" size={13} /> Event</button>
          <button className="btn btn--primary" onClick={() => setTaskModal({ open: true, task: null })}><Icon name="plus" size={13} /> Task</button>
        </div>
      </div>

      {view === 'list' ? (
        <div className="grid g-3-2">
          <div className="stack">
            <div className="card">
              <div className="card__head" style={{ gap: 10, flexWrap: 'wrap' }}>
                <Segmented
                  value={range}
                  onChange={(r) => { setRange(r); setParams(r === 'overdue' ? { range: 'overdue' } : {}, { replace: true }); }}
                  options={[
                    { value: 'all', label: 'Open' },
                    { value: 'today', label: 'Today' },
                    { value: 'week', label: 'This week' },
                    { value: 'overdue', label: 'Overdue' },
                  ]}
                />
                <SearchBox value={search} onChange={setSearch} placeholder="Search tasks…" />
              </div>

              <div className="card__body" style={{ paddingTop: 10 }}>
                {tasks.loading && !tasks.data ? (
                  <div><Skeleton /><Skeleton /><Skeleton /><Skeleton /></div>
                ) : filtered.length === 0 ? (
                  <Empty mark="✓" title="Nothing here" text={search ? 'No task matches that search.' : 'No open tasks in this range. Add one to get started.'} action={<button className="btn btn--sm" onClick={() => setTaskModal({ open: true, task: null })}><Icon name="plus" size={12} /> Add task</button>} />
                ) : (
                  Object.entries(grouped).map(([label, items]) => (
                    items.length > 0 && (
                      <div key={label} style={{ marginBottom: 14 }}>
                        <div className="eyebrow" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                          {label}
                          <span style={{ color: label === 'Overdue' ? 'var(--clay)' : 'var(--ink-4)' }}>{items.length}</span>
                        </div>
                        {items.map((t) => {
                          const due = dueLabel(t.dueAt, t.status === 'done');
                          const cat = catName(t.categoryId);
                          return (
                            <div className={`task ${t.status === 'done' ? 'is-done' : ''}`} key={t._id}>
                              <button className={`task__check ${t.status === 'done' ? 'on' : ''}`} onClick={() => toggle(t)} aria-label="Toggle done">
                                <Icon name="check" size={10} />
                              </button>
                              <div className="task__body">
                                <div className="task__title">{t.title}</div>
                                <div className="task__meta">
                                  <span className={due.tone === 'overdue' ? 'overdue' : ''}>{due.text}</span>
                                  <Pill tone={t.priority}>{t.priority}</Pill>
                                  {cat && (
                                    <span className="task__cat">
                                      <span className="dot" style={{ background: cat.color }} />
                                      {cat.name}
                                    </span>
                                  )}
                                  {t.recurrence !== 'none' && <span className="tag">{t.recurrence}</span>}
                                </div>
                              </div>
                              <div className="row" style={{ gap: 2 }}>
                                <button className="btn btn--ghost btn--icon" onClick={() => setTaskModal({ open: true, task: t })} title="Edit">
                                  <Icon name="edit" size={13} />
                                </button>
                                <button className="btn btn--ghost btn--icon" onClick={() => setConfirm(t)} title="Delete">
                                  <Icon name="trash" size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ))
                )}
              </div>
            </div>

            {completed.length > 0 && (
              <div className="card">
                <div className="card__head">
                  <div className="card__title">Recently completed</div>
                  <span className="eyebrow">{completed.length}</span>
                </div>
                <div className="card__body" style={{ paddingTop: 6 }}>
                  {completed.slice(0, 6).map((t) => (
                    <div className="task is-done" key={t._id}>
                      <button className="task__check on" onClick={() => toggle(t)} aria-label="Undo">
                        <Icon name="check" size={10} />
                      </button>
                      <div className="task__body">
                        <div className="task__title">{t.title}</div>
                        <div className="task__meta"><span>Completed {t.completedAt ? fmtDate(t.completedAt) : ''}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="stack">
            <div className="card card--nick">
              <div className="card__head"><div className="card__title">Open counts</div></div>
              <div className="card__body">
                <div className="kv">
                  <div className="kv__row"><span className="kv__k">To do</span><span className="kv__v num">{tasks.data?.counts?.todo ?? 0}</span></div>
                  <div className="kv__row"><span className="kv__k">In progress</span><span className="kv__v num">{tasks.data?.counts?.doing ?? 0}</span></div>
                  <div className="kv__row"><span className="kv__k">Completed</span><span className="kv__v num">{tasks.data?.counts?.done ?? 0}</span></div>
                  <div className="kv__row"><span className="kv__k">Overdue</span><span className="kv__v num" style={{ color: 'var(--clay)' }}>{grouped.Overdue.length}</span></div>
                </div>
                <hr className="divider" />
                <div className="meter">
                  <Bar value={(() => { const c = tasks.data?.counts; return c ? (c.done / Math.max(c.todo + c.doing + c.done, 1)) * 100 : 0; })()} />
                  <span className="meter__val">
                    {(() => { const c = tasks.data?.counts; return c ? Math.round((c.done / Math.max(c.todo + c.doing + c.done, 1)) * 100) : 0; })()}%
                  </span>
                </div>
                <div className="tiny muted" style={{ marginTop: 6 }}>of all tasks completed</div>
              </div>
            </div>

            <div className="card">
              <div className="card__head">
                <div className="card__title">Categories</div>
                <span className="eyebrow">task</span>
              </div>
              <div className="card__body" style={{ paddingTop: 8 }}>
                {categories.data?.items?.length ? categories.data.items.map((c) => {
                  const n = allTasks.data?.items?.filter((t) => t.categoryId === c._id && t.status !== 'done').length || 0;
                  return (
                    <div className="spread" key={c._id} style={{ padding: '6px 0' }}>
                      <span className="row" style={{ gap: 7 }}>
                        <span className="dot" style={{ background: c.color }} />
                        <span style={{ fontSize: 12.5 }}>{c.name}</span>
                      </span>
                      <span className="mono tiny muted">{n}</span>
                    </div>
                  );
                }) : <span className="tiny muted">No categories yet.</span>}
              </div>
            </div>

            <div className="card">
              <div className="card__head"><div className="card__title">Next 7 days</div></div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {allTasks.data?.items?.filter((t) => t.dueAt && t.status !== 'done' && new Date(t.dueAt) < new Date(Date.now() + 7 * 86400000)).length ? (
                  allTasks.data.items
                    .filter((t) => t.dueAt && t.status !== 'done' && new Date(t.dueAt) < new Date(Date.now() + 7 * 86400000))
                    .slice(0, 8)
                    .map((t) => (
                      <div className="spread" key={t._id} style={{ padding: '6px 0', borderBottom: '1px solid var(--rule)' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</div>
                          <div className="tiny muted">{fmtDate(t.dueAt)}</div>
                        </div>
                        <Pill tone={t.priority}>{t.priority}</Pill>
                      </div>
                    ))
                ) : <div className="tiny muted">Nothing scheduled in the next 7 days.</div>}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <Calendar
          month={month}
          events={events.data?.items || []}
          tasks={allTasks.data?.items || []}
          onPrev={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
          onNext={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
        />
      )}

      <TaskModal
        open={taskModal.open}
        task={taskModal.task}
        categories={categories.data?.items || []}
        onClose={() => setTaskModal({ open: false, task: null })}
        onSaved={reload}
      />
      <EventModal open={eventModal} onClose={() => setEventModal(false)} onSaved={reload} />
      <ConfirmDialog
        open={!!confirm}
        title="Delete this task?"
        message={`"${confirm?.title}" will be removed permanently, along with its reminder.`}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
