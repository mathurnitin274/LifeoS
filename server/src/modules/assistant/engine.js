import { inr, shortDate } from '../../services/context.js';

/**
 * Deterministic intent matching over the user's own context.
 * Every answer carries `sources` so the UI can link back to the real records.
 */
export function answer(question, ctx) {
  const q = String(question || '').toLowerCase();
  const has = (...words) => words.some((w) => q.includes(w));

  if (has('today', 'now', 'plan my day', 'what should i do')) {
    const lines = [];
    if (ctx.overdue.length) lines.push(`${ctx.overdue.length} task${ctx.overdue.length > 1 ? 's are' : ' is'} overdue — start there.`);
    if (ctx.dueToday.length) {
      lines.push(`Due today: ${ctx.dueToday.map((t) => `${t.title} (${t.priority})`).join(', ')}.`);
    }
    if (ctx.events.length) {
      const todayEvents = ctx.events.filter((e) => new Date(e.startAt).toDateString() === new Date().toDateString());
      if (todayEvents.length) lines.push(`On the calendar: ${todayEvents.map((e) => `${e.title} at ${new Date(e.startAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`).join(', ')}.`);
    }
    const habitsLeft = ctx.habits.filter((h) => !h.doneToday);
    if (habitsLeft.length) lines.push(`${habitsLeft.length} habit${habitsLeft.length > 1 ? 's' : ''} still open: ${habitsLeft.map((h) => h.title).join(', ')}.`);
    if (!lines.length) lines.push('Nothing is due today and every habit is logged. Good place to pull work forward from this week.');

    return {
      text: lines.join(' '),
      sources: [
        ...ctx.dueToday.slice(0, 3).map((t) => ({ label: t.title, kind: 'task', id: t.id })),
        ...ctx.events.slice(0, 2).map((e) => ({ label: e.title, kind: 'event', id: e.id })),
      ],
      suggestedAction: ctx.dueToday.length === 0 && ctx.tasks.length
        ? { type: 'draft_plan', label: 'Draft a plan from this week’s tasks', payload: ctx.tasks.slice(0, 5).map((t) => t.title) }
        : null,
    };
  }

  if (has('tomorrow', 'next day')) {
    if (!ctx.dueTomorrow.length) {
      return { text: 'Nothing is scheduled for tomorrow yet. Want to move a task to tomorrow?', sources: [], suggestedAction: null };
    }
    return {
      text: `Tomorrow: ${ctx.dueTomorrow.map((t) => `${t.title} — ${t.priority} priority`).join('; ')}.`,
      sources: ctx.dueTomorrow.map((t) => ({ label: t.title, kind: 'task', id: t.id })),
      suggestedAction: null,
    };
  }

  if (has('task', 'tasks', 'todo', 'to-do', 'open items', 'open work', 'backlog')) {
    if (!ctx.tasks.length) {
      return { text: 'You have no open tasks — everything on the list is done.', sources: [], suggestedAction: null };
    }
    const byStatus = ctx.tasks.reduce((acc, t) => ({ ...acc, [t.status]: (acc[t.status] || 0) + 1 }), {});
    const lines = [
      `${ctx.tasks.length} open task${ctx.tasks.length === 1 ? '' : 's'} (${Object.entries(byStatus).map(([s, n]) => `${n} ${s}`).join(', ')}).`,
      `Next up: ${ctx.tasks.slice(0, 6).map((t) => `${t.title}${t.dueAt ? ` — due ${shortDate(t.dueAt)}` : ''} (${t.priority})`).join('; ')}${ctx.tasks.length > 6 ? '…' : ''}.`,
    ];
    if (ctx.overdue.length) lines.push(`${ctx.overdue.length} of them are already overdue.`);
    return {
      text: lines.join(' '),
      sources: ctx.tasks.slice(0, 6).map((t) => ({ label: t.title, kind: 'task', id: t.id })),
      suggestedAction: null,
    };
  }

  if (has('overdue', 'late', 'missed')) {
    if (!ctx.overdue.length) return { text: 'No overdue tasks. Everything with a due date is on schedule.', sources: [], suggestedAction: null };
    const oldest = ctx.overdue[0];
    return {
      text: `${ctx.overdue.length} overdue: ${ctx.overdue.slice(0, 5).map((t) => `${t.title} (was due ${shortDate(t.dueAt)})`).join('; ')}${ctx.overdue.length > 5 ? '…' : ''}. The oldest is "${oldest.title}".`,
      sources: ctx.overdue.slice(0, 5).map((t) => ({ label: t.title, kind: 'task', id: t.id })),
      suggestedAction: null,
    };
  }

  if (has('spend', 'spent', 'expense', 'money', 'budget', 'cost')) {
    const top = ctx.money.categoryTotals.slice(0, 3);
    const parts = [`This week you spent ${inr(ctx.money.weekExpense)}`];
    if (ctx.money.weekIncome) parts.push(`and received ${inr(ctx.money.weekIncome)}`);
    let text = `${parts.join(' ')}.`;
    if (top.length) text += ` Biggest buckets: ${top.map((c) => `${c.name} ${inr(c.total)}`).join(', ')}.`;
    const atRisk = ctx.budgets.length
      ? ctx.budgets.find((b) => top.some((t) => t.name === b.name && t.total > b.limit * 0.8))
      : null;
    if (atRisk) text += ` Heads up — ${atRisk.name} is close to its ${inr(atRisk.limit)} budget.`;
    if (!ctx.money.weekExpense) text = 'No expenses logged this week yet, so there is nothing to summarise.';
    return {
      text,
      sources: top.map((c) => ({ label: `${c.name} · ${inr(c.total)}`, kind: 'transaction', id: c.name })),
      suggestedAction: null,
    };
  }

  if (has('interview', 'application', 'job', 'company', 'career', 'offer')) {
    const parts = [];
    if (ctx.interviews.length) {
      parts.push(`Next interview: ${ctx.interviews[0].round} on ${shortDate(ctx.interviews[0].scheduledAt)}.`);
    }
    if (ctx.applications.length) {
      const byStatus = ctx.applications.reduce((acc, a) => ({ ...acc, [a.status]: (acc[a.status] || 0) + 1 }), {});
      parts.push(`Active pipeline: ${ctx.applications.length} application${ctx.applications.length > 1 ? 's' : ''} (${Object.entries(byStatus).map(([s, n]) => `${n} ${s}`).join(', ')}).`);
      parts.push(`Most recent: ${ctx.applications[0].company} — ${ctx.applications[0].role}.`);
    }
    return {
      text: parts.length ? parts.join(' ') : 'No applications tracked yet. Add one and interview prep tasks become easier to link.',
      sources: ctx.applications.slice(0, 4).map((a) => ({ label: `${a.company} · ${a.role}`, kind: 'application', id: a.id })),
      suggestedAction: ctx.interviews.length
        ? { type: 'create_task', label: 'Create a prep task for this interview', payload: { title: `Prepare for ${ctx.interviews[0].round}` } }
        : null,
    };
  }

  if (has('document', 'certificate', 'resume', 'expire', 'expiry', 'renew')) {
    const expiring = ctx.documents.filter((d) => d.expiryDate);
    if (!expiring.length) return { text: 'No documents have an expiry date recorded yet — add one and I will watch it for you.', sources: [], suggestedAction: null };
    const soon = expiring.filter((d) => new Date(d.expiryDate) - Date.now() < 45 * 24 * 3600 * 1000);
    return {
      text: soon.length
        ? `${soon.length} document${soon.length > 1 ? 's expire' : ' expires'} within 45 days: ${soon.map((d) => `${d.title} (${shortDate(d.expiryDate)})`).join(', ')}.`
        : `Nothing expires in the next 45 days. Closest is ${expiring[0].title} on ${shortDate(expiring[0].expiryDate)}.`,
      // Cite the records actually named in the answer, not just the soon-expiring subset.
      sources: (soon.length ? soon : expiring).slice(0, 5).map((d) => ({ label: d.title, kind: 'document', id: d.id })),
      suggestedAction: null,
    };
  }

  if (has('habit', 'streak', 'routine', 'consistent')) {
    if (!ctx.habits.length) return { text: 'No habits are active right now.', sources: [], suggestedAction: null };
    const done = ctx.habits.filter((h) => h.doneToday);
    return {
      text: `${done.length} of ${ctx.habits.length} habits logged today. ${ctx.habits.map((h) => `${h.title}: ${h.doneToday ? 'done' : 'pending'}`).join(' · ')}.`,
      sources: ctx.habits.map((h) => ({ label: h.title, kind: 'habit', id: h.id })),
      suggestedAction: null,
    };
  }

  if (has('week', 'review', 'summary', 'summarise')) {
    return {
      text: [
        `This week: ${ctx.dueToday.length} task${ctx.dueToday.length === 1 ? '' : 's'} due today, ${ctx.overdue.length} overdue.`,
        `Spending ${inr(ctx.money.weekExpense)}${ctx.money.weekIncome ? ` against ${inr(ctx.money.weekIncome)} income` : ''}.`,
        `${ctx.applications.length} live applications, ${ctx.interviews.length} interview${ctx.interviews.length === 1 ? '' : 's'} ahead.`,
        `${ctx.habits.filter((h) => h.doneToday).length}/${ctx.habits.length} habits done today.`,
      ].join(' '),
      sources: [],
      suggestedAction: { type: 'open_page', label: 'Open the weekly review', payload: { page: 'dashboard' } },
    };
  }

  return {
    text: "I can work with your own LifeOS data — try “what’s due today?”, “how much did I spend this week?”, “any interviews coming up?”, “which documents expire soon?” or “summarise my week”.",
    sources: [],
    suggestedAction: null,
  };
}
