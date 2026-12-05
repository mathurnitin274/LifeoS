import { useEffect, useMemo, useState } from 'react';
import { money as moneyApi, planner } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { money, fmtDate, monthKey, monthName, CHART_PALETTE, pct, dateInput } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Field, Pill, Empty, Skeleton, Segmented, ConfirmDialog, SearchBox, Bar } from '../components/ui.jsx';

function Donut({ data, total }) {
  let acc = 0;
  const stops = data.map((d, i) => {
    const start = (acc / Math.max(total, 1)) * 100;
    acc += d.total;
    const end = (acc / Math.max(total, 1)) * 100;
    return `${CHART_PALETTE[i % CHART_PALETTE.length]} ${start}% ${end}%`;
  });
  return (
    <div className="donut" style={{ background: `conic-gradient(${stops.length ? stops.join(',') : 'var(--paper-3) 0 100%'})` }}>
      <div className="donut__label">
        <div className="eyebrow" style={{ fontSize: 9 }}>Spent</div>
        <div style={{ fontFamily: 'var(--serif)', fontSize: 19, marginTop: 1 }}>{money(total, { compact: true })}</div>
      </div>
    </div>
  );
}

function TxModal({ open, onClose, onSaved, categories }) {
  const toast = useToast();
  const [form, setForm] = useState({ amount: '', type: 'expense', categoryId: '', date: dateInput(new Date()), note: '', method: 'upi' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ amount: '', type: 'expense', categoryId: '', date: dateInput(new Date()), note: '', method: 'upi' });
      setError('');
    }
  }, [open]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const cats = (categories || []).filter((c) => c.type === form.type);

  const submit = async () => {
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return setError('Enter an amount greater than zero.');
    setBusy(true);
    try {
      await moneyApi.create({
        amount,
        type: form.type,
        categoryId: form.categoryId || null,
        date: new Date(form.date).toISOString(),
        note: form.note,
        method: form.method,
      });
      toast.success(form.type === 'expense' ? 'Expense recorded' : 'Income recorded');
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
      title={form.type === 'expense' ? 'Record an expense' : 'Record income'}
      sub="Everything is manual — no bank connection is implied."
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</button></>}
    >
      <div className="form-grid">
        <Field label="Type" span>
          <Segmented
            value={form.type}
            onChange={(v) => setForm((f) => ({ ...f, type: v, categoryId: '' }))}
            options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]}
          />
        </Field>
        <Field label={`Amount (${'\u20B9'})`}>
          <input className="input" type="number" min="1" step="1" value={form.amount} onChange={set('amount')} placeholder="250" autoFocus />
        </Field>
        <Field label="Date">
          <input className="input" type="date" value={form.date} onChange={set('date')} />
        </Field>
        <Field label="Category">
          <select className="select" value={form.categoryId} onChange={set('categoryId')}>
            <option value="">Uncategorised</option>
            {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Method">
          <select className="select" value={form.method} onChange={set('method')}>
            {['upi', 'cash', 'card', 'bank', 'other'].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Note" span>
          <input className="input" value={form.note} onChange={set('note')} placeholder="Lunch at campus canteen" />
        </Field>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

function BudgetModal({ open, onClose, onSaved, categories, month, existing }) {
  const toast = useToast();
  const [form, setForm] = useState({ categoryId: '', limitAmount: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (open) { setForm({ categoryId: '', limitAmount: '' }); setError(''); } }, [open]);

  const submit = async () => {
    if (!form.limitAmount || Number(form.limitAmount) <= 0) return setError('Enter a monthly limit.');
    setBusy(true);
    try {
      await moneyApi.saveBudget({ month, categoryId: form.categoryId || null, limitAmount: Number(form.limitAmount) });
      toast.success('Budget saved for ' + monthName(month));
      onSaved();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Set a monthly budget"
      sub={`Applies to ${monthName(month)}. Setting the same category again updates the limit.`}
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save budget'}</button></>}
    >
      <div className="form-grid">
        <Field label="Category" span>
          <select className="select" value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
            <option value="">Everything (overall cap)</option>
            {(categories || []).filter((c) => c.type === 'expense').map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={`Monthly limit (${'\u20B9'})`} span>
          <input className="input" type="number" min="1" value={form.limitAmount} onChange={(e) => setForm((f) => ({ ...f, limitAmount: e.target.value }))} placeholder="4000" />
        </Field>
        {existing?.length > 0 && (
          <div className="span-2">
            <div className="eyebrow" style={{ marginBottom: 6 }}>Current budgets</div>
            {existing.map((b) => (
              <div className="spread" key={b._id} style={{ padding: '4px 0', fontSize: 12.5 }}>
                <span>{b.categoryName}</span><span className="mono muted">{money(b.limitAmount)}</span>
              </div>
            ))}
          </div>
        )}
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

function CsvModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [text, setText] = useState('date,amount,type,category,note\n2026-12-01,320,expense,Food,Lunch\n2026-12-02,1200,expense,Bills,Electricity');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const parse = () => {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) { setError('Paste a header row and at least one entry.'); return; }
    const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const rows = lines.slice(1).map((line) => {
      const cells = line.split(',');
      const row = {};
      header.forEach((h, i) => { row[h] = (cells[i] || '').trim(); });
      return row;
    });
    setError('');
    setPreview(rows);
  };

  const commit = async () => {
    setBusy(true);
    try {
      const res = await moneyApi.importCsv(preview, true);
      toast.success(`${res.created} entries imported${res.rejected?.length ? `, ${res.rejected.length} skipped` : ''}`);
      onSaved();
      onClose();
      setPreview(null);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Import a CSV statement"
      sub="Nothing is saved until you review the parsed rows and confirm."
      footer={
        preview ? (
          <>
            <button className="btn" onClick={() => setPreview(null)} disabled={busy}>Back</button>
            <button className="btn btn--primary" onClick={commit} disabled={busy || preview.length === 0}>
              {busy ? 'Importing…' : `Confirm import of ${preview.length}`}
            </button>
          </>
        ) : (
          <><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn--primary" onClick={parse}>Parse rows</button></>
        )
      }
    >
      {!preview ? (
        <>
          <Field label="Paste CSV" hint="Required columns: date, amount. Optional: type, category, note.">
            <textarea className="textarea mono" style={{ minHeight: 180, fontSize: 12 }} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          {error && <div className="field__error" style={{ marginTop: 8 }}>{error}</div>}
        </>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 10, gap: 8 }}>
            <Pill tone="saved">{preview.length} rows parsed</Pill>
            <span className="tiny muted">Review, then confirm to write them to your ledger.</span>
          </div>
          <div style={{ maxHeight: 320, overflow: 'auto', border: '1px solid var(--rule)', borderRadius: 5 }}>
            <table className="table">
              <thead><tr><th>Date</th><th>Amount</th><th>Type</th><th>Category</th><th>Note</th></tr></thead>
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i}>
                    <td className="mono tiny">{r.date}</td>
                    <td className="mono">{r.amount}</td>
                    <td><Pill tone={r.type === 'income' ? 'done' : 'plain'}>{r.type || 'expense'}</Pill></td>
                    <td>{r.category || '—'}</td>
                    <td className="tiny muted">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {error && <div className="field__error" style={{ marginTop: 8 }}>{error}</div>}
        </>
      )}
    </Modal>
  );
}

export default function Money() {
  const toast = useToast();
  const [month, setMonth] = useState(monthKey());
  const [tab, setTab] = useState('overview');
  const [txModal, setTxModal] = useState(false);
  const [budgetModal, setBudgetModal] = useState(false);
  const [csvModal, setCsvModal] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const report = useFetch(() => moneyApi.monthly(month), [month]);
  const budgets = useFetch(() => moneyApi.budgets(month), [month]);
  const categories = useFetch(() => planner.categories(), []);
  const txs = useFetch(() => moneyApi.transactions(`month=${month}&limit=200`), [month]);

  const reload = () => { report.reload(); budgets.reload(); txs.reload(); };

  const removeTx = async () => {
    try {
      await moneyApi.remove(confirm._id);
      toast.success('Entry deleted');
      setConfirm(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const removeBudget = async (b) => {
    try {
      await moneyApi.removeBudget(b._id);
      toast.success('Budget removed');
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const filteredTx = useMemo(() => {
    let items = txs.data?.items || [];
    if (typeFilter !== 'all') items = items.filter((t) => t.type === typeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter((t) => (t.note || '').toLowerCase().includes(q) || (t.categoryName || '').toLowerCase().includes(q));
    }
    return items;
  }, [txs.data, search, typeFilter]);

  const r = report.data;
  const monthOptions = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    return monthKey(d);
  }), []);

  const dailyMax = Math.max(...(r?.daily || []).map((d) => d.total), 1);

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 02</div>
          <h1>Money manager</h1>
          <p className="page-head__sub">Where the money went, what is left in each budget, and how this month compares with the last one.</p>
        </div>
        <div className="page-head__actions">
          <select className="select" style={{ width: 'auto' }} value={month} onChange={(e) => setMonth(e.target.value)}>
            {monthOptions.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </select>
          <button className="btn" onClick={() => setCsvModal(true)}><Icon name="upload" size={13} /> Import CSV</button>
          <button className="btn btn--primary" onClick={() => setTxModal(true)}><Icon name="plus" size={13} /> Add entry</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="stat__label"><Icon name="arrowDown" size={11} /> Income</div>
          <div className="stat__value" style={{ color: 'var(--pine)' }}>{money(r?.income, { compact: true })}</div>
          <div className="stat__meta">{monthName(month)}</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="arrowUp" size={11} /> Expenses</div>
          <div className="stat__value" style={{ color: 'var(--clay)' }}>{money(r?.expense, { compact: true })}</div>
          <div className="stat__meta">
            {r?.expenseDeltaPct != null && (
              <span className={`delta delta--${r.expenseDeltaPct > 0 ? 'up' : 'down'}`}>
                {r.expenseDeltaPct > 0 ? '+' : ''}{r.expenseDeltaPct}%
              </span>
            )}
            <span>vs last month</span>
          </div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="coins" size={11} /> Net</div>
          <div className="stat__value" style={{ color: (r?.net || 0) >= 0 ? 'var(--ink)' : 'var(--clay)' }}>{money(r?.net, { compact: true })}</div>
          <div className="stat__meta">{r?.transactionCount || 0} entries this month</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="target" size={11} /> Saved</div>
          <div className="stat__value">{r?.savingsRate ?? 0}<small>%</small></div>
          <div className="stat__meta">of income kept</div>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'budgets', label: 'Budgets' }, { value: 'ledger', label: 'Ledger' }]} />
      </div>

      {tab === 'overview' && (
        <div className="grid g-2-1">
          <div className="stack">
            <div className="card">
              <div className="card__head">
                <div>
                  <div className="card__title">Daily spend</div>
                  <div className="tiny muted">{monthName(month)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'var(--serif)', fontSize: 17 }}>{money(r?.expense)}</div>
                  <div className="tiny muted">total</div>
                </div>
              </div>
              <div className="card__body">
                {report.loading && !r ? <Skeleton h={132} /> : (r?.daily?.length ? (
                  <>
                    <div className="chart">
                      {r.daily.map((d) => (
                        <div className="chart__col" key={d.date} title={`${fmtDate(d.date)}: ${money(d.total)}`}>
                          <div className="chart__bar chart__bar--accent" style={{ height: `${Math.max((d.total / dailyMax) * 100, 2)}%` }} />
                        </div>
                      ))}
                    </div>
                    <div className="chart__labels">
                      {r.daily.map((d) => <span key={d.date}>{Number(d.date.slice(8))}</span>)}
                    </div>
                  </>
                ) : <Empty mark="~" title="No expenses this month" text="Add an entry and the daily chart fills in." />)}
              </div>
            </div>

            <div className="card">
              <div className="card__head">
                <div className="card__title">Where it went</div>
                <span className="eyebrow">by category</span>
              </div>
              <div className="card__body">
                {r?.byCategory?.length ? (
                  <div className="row" style={{ gap: 26, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <Donut data={r.byCategory} total={r.expense} />
                    <div className="legend" style={{ flex: 1, minWidth: 180 }}>
                      {r.byCategory.map((c, i) => (
                        <div className="legend__row" key={c.name}>
                          <span className="swatch" style={{ background: CHART_PALETTE[i % CHART_PALETTE.length] }} />
                          <span className="name">{c.name}</span>
                          <span className="val">{money(c.total)}</span>
                          <span className="val" style={{ width: 34, textAlign: 'right', color: 'var(--ink-4)' }}>{pct(c.total, r.expense)}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : <Empty mark="~" title="Nothing to break down yet" />}
              </div>
            </div>
          </div>

          <div className="stack">
            <div className="card card--nick">
              <div className="card__head">
                <div className="card__title">Budget health</div>
                <button className="btn btn--ghost btn--sm" onClick={() => setBudgetModal(true)}><Icon name="plus" size={12} /></button>
              </div>
              <div className="card__body">
                {budgets.data?.items?.length ? (
                  <>
                    <div className="spread" style={{ marginBottom: 10 }}>
                      <span className="tiny muted">Spent across budgets</span>
                      <span className="mono small">{money(budgets.data.totalSpent)} / {money(budgets.data.totalLimit)}</span>
                    </div>
                    <Bar value={pct(budgets.data.totalSpent, budgets.data.totalLimit)} tone={budgets.data.totalSpent > budgets.data.totalLimit ? 'var(--clay)' : 'var(--pine)'} />
                    <hr className="divider" />
                    {budgets.data.items.map((b) => {
                      const over = b.usedPct >= 100;
                      const warn = b.usedPct >= 80 && !over;
                      return (
                        <div key={b._id} style={{ marginBottom: 12 }}>
                          <div className="spread" style={{ marginBottom: 4 }}>
                            <span style={{ fontSize: 12.5 }}>{b.categoryName}</span>
                            <span className="row" style={{ gap: 6 }}>
                              <span className="mono tiny muted">{money(b.spent)}/{money(b.limitAmount)}</span>
                              {over && <Pill tone="high">over</Pill>}
                              {warn && <Pill tone="medium">close</Pill>}
                            </span>
                          </div>
                          <Bar value={b.usedPct} tone={over ? 'var(--clay)' : warn ? 'var(--ochre)' : 'var(--pine)'} thin />
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <Empty mark="◎" title="No budgets set" text="Set a cap per category to see how the month is tracking." action={<button className="btn btn--sm" onClick={() => setBudgetModal(true)}>Set a budget</button>} />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card__head"><div className="card__title">Recent entries</div></div>
              <div className="card__body" style={{ paddingTop: 6 }}>
                {(txs.data?.items || []).slice(0, 6).map((t) => (
                  <div className="spread" key={t._id} style={{ padding: '7px 0', borderBottom: '1px solid var(--rule)', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.note || t.categoryName}</div>
                      <div className="tiny muted">{fmtDate(t.date)} · {t.categoryName}</div>
                    </div>
                    <span className="mono small" style={{ color: t.type === 'income' ? 'var(--pine)' : 'var(--ink)', whiteSpace: 'nowrap' }}>
                      {t.type === 'income' ? '+' : '−'}{money(t.amount)}
                    </span>
                  </div>
                ))}
                {!txs.data?.items?.length && <span className="tiny muted">Nothing recorded yet.</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="card">
          <div className="card__head">
            <div>
              <div className="card__title">Budgets for {monthName(month)}</div>
              <div className="tiny muted">Limits reset each month — set them once per category.</div>
            </div>
            <button className="btn btn--sm" onClick={() => setBudgetModal(true)}><Icon name="plus" size={12} /> Add budget</button>
          </div>
          <div className="card__body" style={{ padding: 0 }}>
            {budgets.data?.items?.length ? (
              <table className="table">
                <thead><tr><th>Category</th><th className="right">Limit</th><th className="right">Spent</th><th className="right">Left</th><th style={{ width: 160 }}>Usage</th><th /></tr></thead>
                <tbody>
                  {budgets.data.items.map((b) => (
                    <tr key={b._id}>
                      <td style={{ fontWeight: 550 }}>{b.categoryName}</td>
                      <td className="right mono">{money(b.limitAmount)}</td>
                      <td className="right mono">{money(b.spent)}</td>
                      <td className="right mono" style={{ color: b.remaining === 0 ? 'var(--clay)' : 'var(--pine)' }}>{money(b.remaining)}</td>
                      <td>
                        <div className="meter">
                          <Bar value={b.usedPct} thin tone={b.usedPct >= 100 ? 'var(--clay)' : b.usedPct >= 80 ? 'var(--ochre)' : 'var(--pine)'} />
                          <span className="meter__val">{b.usedPct}%</span>
                        </div>
                      </td>
                      <td className="right">
                        <button className="btn btn--ghost btn--icon" onClick={() => removeBudget(b)} title="Remove"><Icon name="trash" size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty mark="◎" title="No budgets for this month" text="Add one to track a category against a cap." action={<button className="btn btn--sm" onClick={() => setBudgetModal(true)}>Add budget</button>} />}
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="card">
          <div className="card__head" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <Segmented value={typeFilter} onChange={setTypeFilter} options={[{ value: 'all', label: 'All' }, { value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }]} />
            </div>
            <SearchBox value={search} onChange={setSearch} placeholder="Search notes…" />
          </div>
          <div className="card__body" style={{ padding: 0 }}>
            {filteredTx.length ? (
              <table className="table">
                <thead><tr><th>Date</th><th>Entry</th><th>Category</th><th>Method</th><th className="right">Amount</th><th /></tr></thead>
                <tbody>
                  {filteredTx.map((t) => (
                    <tr key={t._id}>
                      <td className="mono tiny" style={{ whiteSpace: 'nowrap' }}>{fmtDate(t.date)}</td>
                      <td>{t.note || <span className="muted">—</span>}</td>
                      <td><Pill tone={t.type === 'income' ? 'done' : 'plain'}>{t.categoryName}</Pill></td>
                      <td className="tiny muted">{t.method}</td>
                      <td className="right mono" style={{ color: t.type === 'income' ? 'var(--pine)' : 'var(--ink)', fontWeight: 550, whiteSpace: 'nowrap' }}>
                        {t.type === 'income' ? '+' : '−'}{money(t.amount)}
                      </td>
                      <td className="right">
                        <button className="btn btn--ghost btn--icon" onClick={() => setConfirm(t)} title="Delete"><Icon name="trash" size={13} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty mark="–" title="No entries match" text="Try a different month or clear the search." />}
          </div>
        </div>
      )}

      <TxModal open={txModal} onClose={() => setTxModal(false)} onSaved={reload} categories={categories.data?.items} />
      <BudgetModal open={budgetModal} onClose={() => setBudgetModal(false)} onSaved={reload} categories={categories.data?.items} month={month} existing={budgets.data?.items} />
      <CsvModal open={csvModal} onClose={() => setCsvModal(false)} onSaved={reload} />
      <ConfirmDialog
        open={!!confirm}
        title="Delete this entry?"
        message={`${confirm?.type === 'income' ? 'Income' : 'Expense'} of ${money(confirm?.amount)} on ${fmtDate(confirm?.date)} will be removed.`}
        onConfirm={removeTx}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
