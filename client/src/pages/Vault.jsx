import { useEffect, useMemo, useState } from 'react';
import { vault } from '../api/client.js';
import { getToken } from '../api/client.js';
import { useFetch } from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { fmtDate, dateInput } from '../lib/format.js';
import Icon from '../components/Icon.jsx';
import { Modal, Field, Pill, Empty, Skeleton, Segmented, ConfirmDialog, SearchBox } from '../components/ui.jsx';

const TYPES = ['resume', 'certificate', 'marksheet', 'bill', 'warranty', 'id', 'other'];
const TYPE_ICON = { resume: 'file', certificate: 'star', marksheet: 'book', bill: 'coins', warranty: 'alert', id: 'target', other: 'file' };

const dayDelta = (d) => Math.ceil((new Date(d) - Date.now()) / 86400000);

function UploadModal({ open, onClose, onSaved, doc, folders }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', type: 'other', folder: 'General', tags: '', expiryDate: '', issueDate: '', notes: '', extractedText: '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError(''); setFile(null);
    setForm(doc ? {
      title: doc.title || '', type: doc.type || 'other', folder: doc.folder || 'General',
      tags: (doc.tags || []).join(', '), expiryDate: dateInput(doc.expiryDate), issueDate: dateInput(doc.issueDate),
      notes: doc.notes || '', extractedText: doc.extractedText || '',
    } : { title: '', type: 'other', folder: 'General', tags: '', expiryDate: '', issueDate: '', notes: '', extractedText: '' });
  }, [open, doc]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.title.trim() && !file) return setError('A title or a file is required.');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) fd.append(k, v); });
      if (!form.title && file) fd.append('title', file.name.replace(/\.[^.]+$/, ''));
      if (file) fd.append('file', file);

      if (doc) await vault.update(doc._id, { ...form, tags: form.tags });
      else await vault.upload(fd);
      toast.success(doc ? 'Document updated' : 'Document saved to the vault');
      onSaved();
      onClose();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={doc ? 'Edit document' : 'Add a document'}
      sub="Files are stored on the server with a generated safe name. Type and size are validated."
      footer={<><button className="btn" onClick={onClose} disabled={busy}>Cancel</button><button className="btn btn--primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}
    >
      <div className="form-grid">
        {!doc && (
          <div className="span-2">
            <label className="drop" style={{ display: 'block' }}>
              <input type="file" style={{ display: 'none' }} accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <Icon name="upload" size={20} style={{ margin: '0 auto 8px', color: 'var(--ink-3)' }} />
              <div style={{ fontSize: 13, fontWeight: 550 }}>{file ? file.name : 'Choose a file'}</div>
              <div className="tiny muted" style={{ marginTop: 3 }}>
                PDF, image, Word or text · up to 8 MB {file ? `· ${(file.size / 1024).toFixed(0)} KB` : ''}
              </div>
            </label>
          </div>
        )}
        <Field label="Title" span>
          <input className="input" value={form.title} onChange={set('title')} placeholder="Laptop Warranty — Dell Inspiron" autoFocus />
        </Field>
        <Field label="Type">
          <select className="select" value={form.type} onChange={set('type')}>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Folder">
          <input className="input" value={form.folder} onChange={set('folder')} list="folder-list" placeholder="Career" />
          <datalist id="folder-list">
            {(folders || []).map((f) => <option key={f} value={f} />)}
          </datalist>
        </Field>
        <Field label="Tags" hint="Comma separated.">
          <input className="input" value={form.tags} onChange={set('tags')} placeholder="resume, backend" />
        </Field>
        <Field label="Notes">
          <input className="input" value={form.notes} onChange={set('notes')} placeholder="Optional" />
        </Field>
        <Field label="Issued on">
          <input className="input" type="date" value={form.issueDate} onChange={set('issueDate')} />
        </Field>
        <Field label="Expires on" hint="Creates a reminder 14 days before.">
          <input className="input" type="date" value={form.expiryDate} onChange={set('expiryDate')} />
        </Field>
        <Field label="Searchable text" span hint="Paste text so search can find the contents. OCR is optional and never auto-saved.">
          <textarea className="textarea" value={form.extractedText} onChange={set('extractedText')} placeholder="Text extracted from the document…" />
        </Field>
        {error && <div className="field__error span-2">{error}</div>}
      </div>
    </Modal>
  );
}

export default function Vault() {
  const toast = useToast();
  const [typeFilter, setTypeFilter] = useState('all');
  const [folderFilter, setFolderFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState({ open: false, doc: null });
  const [detail, setDetail] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const list = useFetch(() => vault.list(), []);
  const items = list.data?.items || [];

  const reload = () => list.reload();

  const filtered = useMemo(() => {
    let out = items;
    if (typeFilter !== 'all') out = out.filter((d) => d.type === typeFilter);
    if (folderFilter !== 'all') out = out.filter((d) => d.folder === folderFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      out = out.filter((d) => d.title.toLowerCase().includes(q) || (d.tags || []).some((t) => t.toLowerCase().includes(q)) || (d.extractedText || '').toLowerCase().includes(q));
    }
    return out;
  }, [items, typeFilter, folderFilter, search]);

  const remove = async () => {
    try {
      await vault.remove(confirm._id);
      toast.success('Document deleted');
      setConfirm(null);
      setDetail(null);
      reload();
    } catch (e) { toast.error(e.message); }
  };

  const openFile = async (doc) => {
    try {
      const res = await vault.raw(`/documents/${doc._id}/file`, { headers: {} });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      toast.error('Could not open this file');
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head__text">
          <div className="eyebrow">Module 04</div>
          <h1>Document vault</h1>
          <p className="page-head__sub">Resumes, certificates, marksheets and warranties — filed, tagged, and watched for expiry dates.</p>
        </div>
        <div className="page-head__actions">
          <button className="btn btn--primary" onClick={() => setModal({ open: true, doc: null })}><Icon name="plus" size={13} /> Add document</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="stat__label"><Icon name="folder" size={11} /> Documents</div>
          <div className="stat__value">{items.length}</div>
          <div className="stat__meta">{list.data?.folders?.length || 0} folders</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="alert" size={11} /> Expiring in 45 days</div>
          <div className="stat__value" style={{ color: (list.data?.expiring?.length || 0) > 0 ? 'var(--clay)' : 'var(--ink)' }}>
            {list.data?.expiring?.length || 0}
          </div>
          <div className="stat__meta">renewal reminders active</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="file" size={11} /> With files</div>
          <div className="stat__value">{items.filter((d) => d.fileKey).length}</div>
          <div className="stat__meta">uploads on the server</div>
        </div>
        <div className="stat">
          <div className="stat__label"><Icon name="search" size={11} /> Searchable</div>
          <div className="stat__value">{items.filter((d) => d.extractedText).length}</div>
          <div className="stat__meta">have indexed text</div>
        </div>
      </div>

      {list.data?.expiring?.length > 0 && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'color-mix(in srgb, var(--clay) 40%, var(--rule))' }}>
          <div className="card__body" style={{ padding: '14px 18px' }}>
            <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <Icon name="alert" size={15} style={{ color: 'var(--clay)', flex: 'none', marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Expiring soon</div>
                <div className="row row--wrap" style={{ gap: 8, marginTop: 6 }}>
                  {list.data.expiring.map((d) => (
                    <span key={d._id} className="row" style={{ gap: 6, fontSize: 12 }}>
                      <span>{d.title}</span>
                      <Pill tone={dayDelta(d.expiryDate) <= 14 ? 'high' : 'medium'}>{dayDelta(d.expiryDate)}d</Pill>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card__head" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div className="row row--wrap" style={{ gap: 8 }}>
            <select className="select" style={{ width: 'auto' }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All types</option>
              {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="select" style={{ width: 'auto' }} value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)}>
              <option value="all">All folders</option>
              {(list.data?.folders || []).map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <SearchBox value={search} onChange={setSearch} placeholder="Search title, tag or text…" />
        </div>

        <div className="card__body" style={{ padding: 0 }}>
          {list.loading && !list.data ? (
            <div style={{ padding: 16 }}><Skeleton /><Skeleton /></div>
          ) : filtered.length === 0 ? (
            <Empty mark="🗂" title="Nothing filed here" text={search ? 'No document matches that search.' : 'Add your first document — a resume or a warranty works well.'} action={<button className="btn btn--sm" onClick={() => setModal({ open: true, doc: null })}>Add document</button>} />
          ) : (
            <table className="table">
              <thead><tr><th>Document</th><th>Type</th><th>Folder</th><th>Expires</th><th>Tags</th><th /></tr></thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d._id} style={{ cursor: 'pointer' }} onClick={() => setDetail(d)}>
                    <td>
                      <div className="row" style={{ gap: 8 }}>
                        <Icon name={TYPE_ICON[d.type] || 'file'} size={14} style={{ color: 'var(--ink-3)', flex: 'none' }} />
                        <span style={{ fontWeight: 520 }}>{d.title}</span>
                        {d.fileKey && <Icon name="link" size={11} style={{ color: 'var(--ink-4)' }} />}
                      </div>
                    </td>
                    <td><Pill tone="plain">{d.type}</Pill></td>
                    <td className="tiny muted">{d.folder}</td>
                    <td className="tiny">
                      {d.expiryDate ? (
                        <span style={{ color: dayDelta(d.expiryDate) <= 30 ? 'var(--clay)' : 'var(--ink-2)' }}>{fmtDate(d.expiryDate)}</span>
                      ) : <span className="muted">—</span>}
                    </td>
                    <td>
                      <div className="row row--wrap" style={{ gap: 3 }}>
                        {(d.tags || []).slice(0, 2).map((t) => <span className="tag" key={t}>{t}</span>)}
                        {(d.tags || []).length > 2 && <span className="tiny muted">+{d.tags.length - 2}</span>}
                      </div>
                    </td>
                    <td className="right"><Icon name="chevronRight" size={13} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <UploadModal open={modal.open} doc={modal.doc} folders={list.data?.folders} onClose={() => setModal({ open: false, doc: null })} onSaved={reload} />

      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.title}
        sub={`${detail?.type} · ${detail?.folder}`}
        footer={detail ? (
          <>
            <button className="btn btn--danger" onClick={() => setConfirm(detail)}>Delete</button>
            <div style={{ flex: 1 }} />
            {detail.fileKey && <button className="btn" onClick={() => openFile(detail)}><Icon name="eye" size={13} /> Open file</button>}
            <button className="btn btn--primary" onClick={() => { setModal({ open: true, doc: detail }); setDetail(null); }}>Edit</button>
          </>
        ) : null}
      >
        {detail && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="kv">
              <div className="kv__row"><span className="kv__k">Issued</span><span className="kv__v">{detail.issueDate ? fmtDate(detail.issueDate) : '—'}</span></div>
              <div className="kv__row"><span className="kv__k">Expires</span><span className="kv__v">{detail.expiryDate ? fmtDate(detail.expiryDate) : '—'}</span></div>
              <div className="kv__row"><span className="kv__k">File</span><span className="kv__v">{detail.fileName || 'Metadata only'}</span></div>
              <div className="kv__row"><span className="kv__k">Size</span><span className="kv__v">{detail.sizeBytes ? `${(detail.sizeBytes / 1024).toFixed(0)} KB` : '—'}</span></div>
            </div>
            {detail.tags?.length > 0 && (
              <div className="row row--wrap" style={{ gap: 4 }}>
                {detail.tags.map((t) => <span className="tag" key={t}>{t}</span>)}
              </div>
            )}
            {detail.notes && <p style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{detail.notes}</p>}
            {detail.extractedText && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 5 }}>Searchable text</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-3)', background: 'var(--paper-2)', padding: 10, borderRadius: 5, maxHeight: 140, overflow: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'var(--mono)' }}>
                  {detail.extractedText}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirm}
        title="Delete this document?"
        message={`"${confirm?.title}" and any uploaded file will be removed permanently.`}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
