import { useEffect, useRef, useState } from 'react';
import { assistant } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { relative } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Pill, Empty, Skeleton, ConfirmDialog } from '../components/ui.jsx';

const STARTERS = [
  "What's due today?",
  'How much did I spend this week?',
  'Any interviews coming up?',
  'Which documents expire soon?',
  'Summarise my week',
  'What should I do tomorrow?',
];

const KIND_LABEL = { task: 'Task', event: 'Event', document: 'Document', application: 'Application', habit: 'Habit', transaction: 'Money' };

export default function Assistant() {
  const toast = useToast();
  const { user, updateUser } = useAuth();
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const scrollRef = useRef(null);

  const convos = useFetch(() => assistant.conversations(), []);
  const sources = useFetch(() => assistant.sources(), []);

  const hasConsent = user?.aiConsent;

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, sending]);

  const loadConversation = async (id) => {
    try {
      const { messages: msgs } = await assistant.conversation(id);
      setConversationId(id);
      setMessages(msgs);
    } catch (e) { toast.error(e.message); }
  };

  const newConversation = () => {
    setConversationId(null);
    setMessages([]);
    setInput('');
  };

  const send = async (text) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    if (!hasConsent) { setConsentOpen(true); return; }

    setInput('');
    setMessages((m) => [...m, { _id: `local-${Date.now()}`, role: 'user', message, createdAt: new Date().toISOString() }]);
    setSending(true);
    try {
      const res = await assistant.ask(message, conversationId);
      setConversationId(res.conversationId);
      setMessages((m) => [...m, res.message]);
      if (res.suggestedAction) setPendingAction(res.suggestedAction);
      sources.reload();
      convos.reload();
    } catch (e) {
      toast.error(e.message);
      setMessages((m) => [...m, { _id: `err-${Date.now()}`, role: 'assistant', message: e.message, isError: true }]);
    } finally {
      setSending(false);
    }
  };

  const grantConsent = async () => {
    try {
      await updateUser({ aiConsent: true });
      setConsentOpen(false);
      toast.success('Assistant access granted');
    } catch (e) { toast.error(e.message); }
  };

  const runAction = async (action, confirmed) => {
    try {
      const res = await assistant.act(action.type, action.payload || {}, confirmed);
      if (res.pendingConfirmation) {
        setPendingAction({ ...action, awaiting: true });
        return;
      }
      toast.success(res.item?.title ? `Created: ${res.item.title}` : 'Done');
      setPendingAction(null);
      setMessages((m) => [...m, {
        _id: `sys-${Date.now()}`,
        role: 'assistant',
        message: `Done — "${res.item?.title || action.label || action.type}" was added after your confirmation.`,
        isSystem: true,
      }]);
    } catch (e) { toast.error(e.message); }
  };

  const deleteConvo = async () => {
    try {
      await assistant.remove(confirmDelete);
      toast.success('Conversation deleted');
      setConfirmDelete(null);
      if (conversationId === confirmDelete) newConversation();
      convos.reload();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 06</div>
          <h1>AI assistant</h1>
          <p className="page-head__sub">Answers drawn only from your own records. It reads; it never changes anything without a confirmation step.</p>
        </div>
        <div className="page-head__actions">
          <Pill tone={sources.data?.providerConnected ? 'done' : 'plain'} dot>
            {sources.data?.providerConnected ? 'LLM connected' : 'Built-in engine'}
          </Pill>
          <button className="btn" onClick={newConversation}><Icon name="plus" size={13} /> New chat</button>
        </div>
      </div>

      <div className="chatwrap">
        <aside className="stack" style={{ gap: 12 }}>
          <div className="card">
            <div className="card__head"><div className="card__title">Conversations</div></div>
            <div className="card__body" style={{ padding: '8px 10px' }}>
              {convos.loading && !convos.data ? <><Skeleton /><Skeleton /></> : convos.data?.items?.length ? convos.data.items.map((c) => (
                <div key={c._id} className="spread" style={{ padding: '7px 6px', borderRadius: 4, background: c._id === conversationId ? 'var(--paper-2)' : 'transparent' }}>
                  <button
                    onClick={() => loadConversation(c._id)}
                    style={{ textAlign: 'left', flex: 1, minWidth: 0, fontSize: 12, color: c._id === conversationId ? 'var(--ink)' : 'var(--ink-3)' }}
                  >
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</div>
                    <div className="tiny" style={{ color: 'var(--ink-4)' }}>{relative(c.updatedAt)}</div>
                  </button>
                  <button className="btn btn--ghost btn--icon" onClick={() => setConfirmDelete(c._id)} title="Delete">
                    <Icon name="x" size={11} />
                  </button>
                </div>
              )) : <span className="tiny muted" style={{ padding: 6, display: 'block' }}>No conversations yet.</span>}
            </div>
          </div>

          <div className="card">
            <div className="card__head"><div className="card__title">What it can read</div></div>
            <div className="card__body" style={{ paddingTop: 8 }}>
              {sources.data ? (
                <div className="kv">
                  <div className="kv__row"><span className="kv__k">Open tasks</span><span className="kv__v">{sources.data.counts.tasks}</span></div>
                  <div className="kv__row"><span className="kv__k">Upcoming events</span><span className="kv__v">{sources.data.counts.events}</span></div>
                  <div className="kv__row"><span className="kv__k">Applications</span><span className="kv__v">{sources.data.counts.applicationsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Documents</span><span className="kv__v">{sources.data.counts.documentsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Transactions</span><span className="kv__v">{sources.data.counts.transactionsTotal}</span></div>
                  <div className="kv__row"><span className="kv__k">Habits</span><span className="kv__v">{sources.data.counts.habits}</span></div>
                </div>
              ) : <Skeleton h={60} />}
              <div className="tiny muted" style={{ marginTop: 10, lineHeight: 1.5 }}>
                Only these counts and the matching records for your question are assembled on the server. No file contents leave unless you have indexed them.
              </div>
            </div>
          </div>
        </aside>

        <div className="card chat">
          <div className="card__head">
            <div className="row" style={{ gap: 8 }}>
              <span className="avatar" style={{ width: 24, height: 24, fontSize: 11, background: 'var(--clay)' }}>AI</span>
              <div>
                <div className="card__title" style={{ fontSize: 14 }}>LifeOS assistant</div>
                <div className="tiny muted">{sending ? 'reading your records…' : 'ready'}</div>
              </div>
            </div>
            <Pill tone="plain">{messages.length} messages</Pill>
          </div>

          <div className="chat__scroll" ref={scrollRef}>
            {messages.length === 0 && (
              <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 380 }}>
                <div className="empty__mark" style={{ fontSize: 30 }}>✦</div>
                <h4 style={{ marginBottom: 4 }}>Ask about your own data</h4>
                <p className="tiny muted" style={{ lineHeight: 1.6 }}>
                  The assistant reads your tasks, expenses, applications, documents and habits — and answers with links back to the records it used.
                </p>
              </div>
            )}
            {messages.map((m) => (
              <div key={m._id} className={`msg ${m.role === 'user' ? 'msg--me' : ''}`}>
                <div className="msg__avatar">{m.role === 'user' ? 'YOU' : 'AI'}</div>
                <div>
                  <div className="msg__bubble" style={m.isError ? { borderColor: 'var(--rose)', color: 'var(--rose)' } : {}}>
                    {m.message}
                  </div>
                  {m.sources?.length > 0 && (
                    <div className="msg__sources">
                      {m.sources.map((s, i) => (
                        <span className="msg__source" key={i}>
                          {KIND_LABEL[s.kind] || s.kind} · {s.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="msg">
                <div className="msg__avatar">AI</div>
                <div className="msg__bubble"><span className="typing"><i /><i /><i /></span></div>
              </div>
            )}
            {pendingAction && (
              <div className="card" style={{ borderColor: 'var(--ochre)' }}>
                <div className="card__body" style={{ padding: '12px 14px' }}>
                  <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                    <Icon name="alert" size={13} style={{ color: 'var(--ochre)' }} />
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>Confirmation required</span>
                  </div>
                  <p className="tiny muted" style={{ marginBottom: 10 }}>
                    The assistant suggested: <strong style={{ color: 'var(--ink-2)' }}>{pendingAction.label || `${pendingAction.type} — ${pendingAction.payload?.title || ''}`}</strong>. Nothing has been written yet.
                  </p>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn btn--sm btn--primary" onClick={() => runAction(pendingAction, true)}>Confirm</button>
                    <button className="btn btn--sm" onClick={() => setPendingAction(null)}>Dismiss</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {messages.length === 0 && (
            <div className="suggest">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          )}

          <div className="chat__composer">
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={hasConsent ? 'Ask about your tasks, money, career or documents…' : 'Grant access to start asking…'}
              disabled={sending}
            />
            <button className="btn btn--primary" onClick={() => send()} disabled={sending || !input.trim()}>
              <Icon name="send" size={14} />
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={consentOpen}
        onClose={() => setConsentOpen(false)}
        title="Let the assistant read your records?"
        footer={<><button className="btn" onClick={() => setConsentOpen(false)}>Not now</button><button className="btn btn--primary" onClick={grantConsent}>Allow access</button></>}
      >
        <div className="stack" style={{ gap: 12, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.65 }}>
          <p>To answer questions, the server assembles a summary of your own tasks, expenses, applications, documents and habits.</p>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {[
              'Only the records relevant to your question are gathered.',
              'Answers cite the records they used, so you can verify them.',
              'The assistant cannot create, edit or delete anything without your confirmation.',
              'You can revoke this at any time in Settings.',
            ].map((line) => (
              <li key={line} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <Icon name="check" size={13} style={{ color: 'var(--pine)', marginTop: 3, flex: 'none' }} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete this conversation?"
        message="The messages in this thread will be removed permanently."
        onConfirm={deleteConvo}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
}
