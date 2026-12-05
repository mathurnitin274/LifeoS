import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';
import { AuthArt } from './Login.jsx';

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Use at least 8 characters for your password.');
    if (form.password !== form.confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      toast.success('Account created — your ledger is ready');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <div className="auth">
      <AuthArt />
      <div className="auth__panel">
        <form className="auth__form" onSubmit={submit} noValidate>
          <div className="eyebrow">New account</div>
          <h1 style={{ marginTop: 6 }}>Open your ledger.</h1>
          <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
            You get default categories, budgets you can edit, and a private workspace.
          </p>

          <div className="stack" style={{ marginTop: 24, gap: 14 }}>
            <Field label="Full name">
              <input className="input" value={form.name} onChange={set('name')} placeholder="Your full name" autoComplete="name" required />
            </Field>
            <Field label="Email">
              <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" required />
            </Field>
            <Field label="Password" hint="Minimum 8 characters.">
              <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="new-password" required />
            </Field>
            <Field label="Confirm password">
              <input className="input" type="password" value={form.confirm} onChange={set('confirm')} placeholder="••••••••" autoComplete="new-password" required />
            </Field>

            {error && (
              <div className="row" style={{ color: 'var(--rose)', fontSize: 12.5, alignItems: 'flex-start' }}>
                <Icon name="alert" size={14} />
                <span>{error}</span>
              </div>
            )}

            <button className="btn btn--primary btn--block" type="submit" disabled={busy} style={{ padding: '10px 14px' }}>
              {busy ? 'Creating…' : 'Create account'}
            </button>
          </div>

          <p className="small muted" style={{ marginTop: 20 }}>
            Already have one? <Link to="/login" style={{ color: 'var(--clay)', fontWeight: 600 }}>Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
