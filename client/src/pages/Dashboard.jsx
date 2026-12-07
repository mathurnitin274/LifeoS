import { Link } from 'react-router-dom';
import { dashboard, planner, habits as habitsApi, money as moneyApi } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { money, fmtDate, fmtTime, greeting, dueLabel, pct, CHART_PALETTE, relative } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import Orrery from '../components/Orrery.jsx';
import { Pill, Skeleton, Empty, Bar } from '../components/ui.jsx';

function StatCard({ label, value, sub, delta, deltaTone, icon }) {
  return (
    <div className="stat">
      <div className="stat__label">
        <Icon name={icon} size={11} />
        {label}
      </div>
      <div className="stat__value">{value}</div>
      <div className="stat__meta">
        {delta != null && <span className={`delta delta--${deltaTone || 'flat'}`}>{delta}</span>}
        <span>{sub}</span>
      </div>
    </div>
  );
}

function WeekChart({ days }) {
  const max = Math.max(...days.map((d) => d.expense), 1);
  return (
    <>
      <div className="chart">
        {days.map((d) => (
          <div className="chart__col" key={d.date} title={`${d.label}: ${money(d.expense)}`}>
            <div
              className="chart__bar"
              style={{ height: `${Math.max((d.expense / max) * 100, 2)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="chart__labels">
        {days.map((d) => <span key={d.date}>{d.label.slice(0, 1)}</span>)}
      </div>
    </>
  );
}

function TaskLine({ task, onToggle }) {
  const due = dueLabel(task.dueAt, task.status === 'done');
  return (
    <div className={`task ${task.status === 'done' ? 'is-done' : ''}`}>
      <button
        className={`task__check ${task.status === 'done' ? 'on' : ''}`}
        onClick={() => onToggle(task)}
        aria-label={task.status === 'done' ? 'Mark as not done' : 'Mark as done'}
      >
        <Icon name="check" size={10} />
      </button>
      <div className="task__body">
        <div className="task__title">{task.title}</div>
        <div className="task__meta">
          {due.tone === 'overdue' ? (
            <span className="overdue">{due.text}</span>
          ) : (
            <span>{due.text}</span>
          )}
          {task.priority === 'high' && <Pill tone="high">high</Pill>}
          {task.recurrence && task.recurrence !== 'none' && <span className="tag">{task.recurrence}</span>}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const summary = useFetch(() => dashboard.summary(), []);
  const activity = useFetch(() => dashboard.activity(), []);
  const week = useFetch(() => moneyApi.week(), []);

  const doneToday = summary.data?.today?.taskCounts?.done || 0;
  const openToday = summary.data?.today?.taskCounts?.open || 0;
  const habitsDone = summary.data?.today?.habitsDone || 0;
  const habitsTotal = summary.data?.today?.habitsTotal || 0;

  const refreshAll = () => { summary.reload(); activity.reload(); week.reload(); };

  const toggleTask = async (task) => {
    try {
      await planner.toggleTask(task._id);
      refreshAll();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const logHabit = async (habit) => {
    try {
      await habitsApi.log(habit._id, {});
      toast.success('Logged — streak updated');
      refreshAll();
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (summary.error) {
    return (
      <div className="page">
        <Empty mark="!" title="Could not read your ledger" text={summary.error} action={<button className="btn" onClick={summary.reload}>Try again</button>} />
      </div>
    );
  }

  const s = summary.data;

  return (
    <div className="page">
      <div className="page-head page-head--hero">
        <div className="page-head__text">
          <div className="eyebrow">The daily page</div>
          <h1>{greeting()}, {user?.name?.split(' ')[0]}.</h1>
          <p className="page-head__sub">
            {openToday > 0
              ? `${openToday} task${openToday === 1 ? '' : 's'} still open today${s?.today?.taskCounts?.overdue ? `, ${s.today.taskCounts.overdue} overdue` : ''}. ${habitsTotal - habitsDone > 0 ? `${habitsTotal - habitsDone} habit${habitsTotal - habitsDone === 1 ? '' : 's'} left to log.` : 'All habits are logged.'}`
              : 'Nothing is due today. A good moment to pull work forward or review the week.'}
          </p>
          <div className="page-head__actions hero__actions">
            <Link className="btn" to="/planner">
              <Icon name="ledger" size={13} /> Open planner
            </Link>
            <Link className="btn btn--accent" to="/assistant">
              <Icon name="spark" size={13} /> Ask about today
            </Link>
          </div>
        </div>
        <div className="hero__stage">
          {s ? (
            <Orrery
              done={s?.today?.taskCounts?.done || 0}
              total={(s?.today?.taskCounts?.done || 0) + (s?.today?.taskCounts?.open || 0)}
              overdue={s?.today?.taskCounts?.overdue || 0}
              habitsDone={habitsDone}
              habitsTotal={habitsTotal}
            />
          ) : (
            <div className="orrery orrery--loading" aria-hidden="true" />
          )}
        </div>
      </div>

      {summary.loading && !s ? (
        <div className="grid g4" style={{ marginBottom: 20 }}>
          {[0, 1, 2, 3].map((i) => <div className="stat" key={i}><Skeleton h={10} w="50%" /><Skeleton h={30} w="70%" /></div>)}
        </div>
      ) : (
        <div className="grid g4" style={{ marginBottom: 20 }}>
          <StatCard
            label="Tasks today"
            value={<>{s?.today?.taskCounts?.done || 0}<small>/ {(s?.today?.taskCounts?.done || 0) + (s?.today?.taskCounts?.open || 0)}</small></>}
            sub={s?.today?.taskCounts?.overdue ? `${s.today.taskCounts.overdue} overdue` : 'nothing overdue'}
            delta={openToday ? `${openToday} left` : 'clear'}
            deltaTone={openToday ? 'flat' : 'down'}
            icon="check"
          />
          <StatCard
            label="Spent this month"
            value={money(s?.money?.monthExpense, { compact: true })}
            sub={`of ${money(s?.money?.monthIncome, { compact: true })} income`}
            delta={s?.money?.net >= 0 ? `+${money(s?.money?.net, { compact: true })}` : `-${money(Math.abs(s?.money?.net), { compact: true })}`}
            deltaTone={s?.money?.net >= 0 ? 'down' : 'up'}
            icon="coins"
          />
          <StatCard
            label="Applications live"
            value={s?.career?.active ?? 0}
            sub={`${s?.career?.total || 0} tracked in total`}
            delta={s?.career?.interviews?.length ? `${s.career.interviews.length} interview${s.career.interviews.length > 1 ? 's' : ''}` : 'no interviews'}
            deltaTone={s?.career?.interviews?.length ? 'up' : 'flat'}
            icon="briefcase"
          />
          <StatCard
            label="Habits today"
            value={<>{habitsDone}<small>/ {habitsTotal}</small></>}
            sub={habitsTotal ? `${pct(habitsDone, habitsTotal)}% of today's routine` : 'no habits yet'}
            delta={habitsDone === habitsTotal && habitsTotal > 0 ? 'complete' : `${habitsTotal - habitsDone} left`}
            deltaTone={habitsDone === habitsTotal && habitsTotal > 0 ? 'down' : 'flat'}
            icon="flame"
          />
        </div>
      )}

      <div className="grid g-2-1" style={{ marginBottom: 20 }}>
        <div className="stack">
          <div className="card card--nick">
            <div className="card__head">
              <div>
                <div className="card__title">Today, in order</div>
                <div className="tiny muted">Overdue first, then by priority</div>
              </div>
              <Link to="/planner" className="btn btn--ghost btn--sm">
                All tasks <Icon name="chevronRight" size={12} />
              </Link>
            </div>
            <div className="card__body" style={{ paddingTop: 4, paddingBottom: 6 }}>
              {summary.loading && !s ? (
                <div style={{ padding: 10 }}><Skeleton /><Skeleton /><Skeleton /></div>
              ) : (s?.today?.tasks?.length ? (
                s.today.tasks
                  .slice()
                  .sort((a, b) => (a.priority === 'high' ? -1 : 1) - (b.priority === 'high' ? -1 : 1))
                  .map((t) => <TaskLine key={t._id} task={t} onToggle={toggleTask} />)
              ) : (
                <Empty mark="✓" title="Today is clear" text="Add a task, or pull one forward from this week." action={<Link className="btn btn--sm" to="/planner?new=1"><Icon name="plus" size={12} /> Add a task</Link>} />
              ))}
            </div>
            {(s?.today?.taskCounts?.overdue > 0) && (
              <div className="card__foot">
                <Icon name="alert" size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5, color: 'var(--clay)' }} />
                {s.today.taskCounts.overdue} task{s.today.taskCounts.overdue > 1 ? 's' : ''} slipped past their date —{' '}
                <Link to="/planner?range=overdue" style={{ color: 'var(--clay)', fontWeight: 600 }}>review them</Link>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">This week's spending</div>
                <div className="tiny muted">Mon → Sun, expenses only</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: 'var(--serif)', fontSize: 18 }}>{money(s?.money?.weekExpense)}</div>
                <div className="tiny muted">this week</div>
              </div>
            </div>
            <div className="card__body">
              {week.data ? <WeekChart days={week.data.days} /> : <Skeleton h={132} mb={0} />}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card__head">
              <div className="card__title">Calendar</div>
              <Link to="/planner?view=calendar" className="btn btn--ghost btn--sm"><Icon name="calendar" size={12} /></Link>
            </div>
            <div className="card__body" style={{ paddingTop: 8 }}>
              {s?.today?.events?.length ? (
                <div className="stack" style={{ gap: 0 }}>
                  {s.today.events.map((e) => (
                    <div key={e._id} className="row" style={{ padding: '9px 0', borderBottom: '1px solid var(--rule)', gap: 10 }}>
                      <div style={{ width: 3, alignSelf: 'stretch', borderRadius: 2, background: e.color || 'var(--pine)' }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 520 }}>{e.title}</div>
                        <div className="tiny muted">{e.location || 'No location'}</div>
                      </div>
                      <div className="mono tiny" style={{ color: 'var(--ink-3)' }}>{fmtTime(e.startAt)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tiny muted" style={{ padding: '10px 0' }}>No events scheduled today.</div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <div className="card__title">Habits to close out</div>
              <Link to="/habits" className="btn btn--ghost btn--sm"><Icon name="chevronRight" size={12} /></Link>
            </div>
            <div className="card__body" style={{ paddingTop: 6 }}>
              {s?.habits?.pending?.length ? (
                s.habits.pending.map((h) => (
                  <div key={h._id} className="spread" style={{ padding: '8px 0', borderBottom: '1px solid var(--rule)' }}>
                    <div className="row" style={{ gap: 8, minWidth: 0 }}>
                      <span className="dot" style={{ background: h.color }} />
                      <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.title}</span>
                    </div>
                    <button className="btn btn--sm btn--ghost" onClick={() => logHabit(h)} title="Log for today">
                      <Icon name="check" size={12} />
                    </button>
                  </div>
                ))
              ) : (
                <div className="row" style={{ padding: '12px 0', gap: 8, color: 'var(--pine)' }}>
                  <Icon name="check" size={14} />
                  <span style={{ fontSize: 12.5 }}>Every habit is logged today.</span>
                </div>
              )}
            </div>
          </div>

          {s?.documents?.length > 0 && (
            <div className="card">
              <div className="card__head">
                <div className="card__title">Expiring soon</div>
                <Link to="/vault" className="btn btn--ghost btn--sm"><Icon name="chevronRight" size={12} /></Link>
              </div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {s.documents.map((d) => {
                  const days = Math.ceil((new Date(d.expiryDate) - Date.now()) / 86400000);
                  return (
                    <div key={d._id} className="spread" style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)' }}>
                      <span style={{ fontSize: 12.5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</span>
                      <Pill tone={days <= 14 ? 'high' : 'medium'}>{days}d</Pill>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid g-1-2">
        <div className="card">
          <div className="card__head">
            <div className="card__title">Recent activity</div>
            <span className="eyebrow">across modules</span>
          </div>
          <div className="card__body" style={{ paddingTop: 8 }}>
            {activity.data?.items?.length ? (
              <div className="timeline">
                {activity.data.items.slice(0, 8).map((a) => (
                  <div className="tl__row" key={`${a.kind}-${a.id}`}>
                    <span className={`tl__dot tl__dot--${a.kind}`} />
                    <div className="tl__body">
                      <div style={{ fontWeight: 500 }}>{a.title}</div>
                      <div className="row" style={{ gap: 7, marginTop: 1 }}>
                        <span className="tiny muted">{a.meta}</span>
                        <span className="tl__time">{relative(a.at)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : <Empty mark="–" title="Nothing logged yet" text="As you use the modules, the feed fills in." />}
          </div>
        </div>

        <div className="card card--nick">
          <div className="card__head">
            <div>
              <div className="card__title">Career pipeline</div>
              <div className="tiny muted">{s?.career?.total || 0} applications on record</div>
            </div>
            <Link to="/career" className="btn btn--ghost btn--sm">Open <Icon name="chevronRight" size={12} /></Link>
          </div>
          <div className="card__body">
            {s?.career?.pipeline?.some((p) => p.count > 0) ? (
              <>
                <div className="pipeline">
                  {s.career.pipeline.map((p, i) => (
                    p.count > 0 && (
                      <div
                        key={p.status}
                        className="pipeline__seg"
                        style={{ flex: p.count, background: CHART_PALETTE[i % CHART_PALETTE.length] }}
                        title={`${p.status}: ${p.count}`}
                      >
                        {p.count}
                      </div>
                    )
                  ))}
                </div>
                <div className="row row--wrap" style={{ gap: 12, marginTop: 12 }}>
                  {s.career.pipeline.filter((p) => p.count > 0).map((p, i) => (
                    <span key={p.status} className="row" style={{ gap: 5, fontSize: 11.5, color: 'var(--ink-3)' }}>
                      <span className="dot" style={{ background: CHART_PALETTE[i % CHART_PALETTE.length] }} />
                      {p.status} · {p.count}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <Empty mark="→" title="No applications yet" text="Track your first one and its stages appear here." action={<Link className="btn btn--sm" to="/career">Add application</Link>} />
            )}

            {s?.career?.interviews?.length > 0 && (
              <>
                <hr className="divider" />
                <div className="eyebrow" style={{ marginBottom: 8 }}>Next up</div>
                {s.career.interviews.map((iv) => (
                  <div key={iv._id} className="spread" style={{ padding: '6px 0' }}>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 550 }}>{iv.round}</div>
                      <div className="tiny muted">{fmtDate(iv.scheduledAt)}, {fmtTime(iv.scheduledAt)}</div>
                    </div>
                    <Pill tone="interview">{iv.mode}</Pill>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
