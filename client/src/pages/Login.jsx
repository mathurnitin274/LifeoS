import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field } from '../components/ui.jsx';
import Icon from '../components/Icon.jsx';

export function AuthArt() {
  return (
    <div className="auth__art">
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <div className="rail__mark" style={{ color: '#f6f2eb', fontSize: 26 }}>
            Life<span style={{ color: '#eeab7a' }}>OS</span>
          </div>
          <span aria-hidden style={{ width: 22, height: 1, background: 'rgba(246,242,235,.26)', alignSelf: 'center' }} />
          <span className="rail__tag" style={{ color: 'rgba(246,242,235,.72)' }}>est. 2026</span>
        </div>
        <div className="display" style={{ marginTop: 46, maxWidth: '15ch', color: '#f6f2eb' }}>
          One ledger for the whole of your life.
        </div>
        <p style={{ marginTop: 16, maxWidth: '38ch', color: 'rgba(246,242,235,.72)', fontSize: 13.5, lineHeight: 1.65 }}>
          Tasks, money, career, documents and habits — written in the same book, so the week
          finally adds up.
        </p>
      </div>

      <div>
        <div className="eyebrow" style={{ color: 'rgba(246,242,235,.68)' }}>Inside the ledger</div>
        <div className="auth__ledger">
          {[
            ['01', 'Daily planner', 'tasks · events · reminders'],
            ['02', 'Money manager', 'budgets · reports'],
            ['03', 'Career tracker', 'applications · interviews'],
            ['04', 'Document vault', 'expiry · search'],
            ['05', 'Habit tracker', 'streaks · heatmap'],
            ['06', 'AI assistant', 'answers from your own data'],
          ].map(([n, t, d]) => (
            <div className="auth__row" key={n}>
              <span className="n">{n}</span>
              <span className="t">{t}</span>
              <span className="d hide-sm">{d}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LoginForm() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back');
      navigate('/');
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="auth__form" onSubmit={submit} noValidate>
      <div className="eyebrow">Sign in</div>
      <h1 style={{ marginTop: 6 }}>Back to the ledger.</h1>
      <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>Your records stay scoped to your account.</p>

      <div className="stack" style={{ marginTop: 26, gap: 14 }}>
        <Field label="Email">
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </Field>
        <Field label="Password">
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            required
          />
        </Field>

        {errors.form && (
          <div className="row" style={{ color: 'var(--rose)', fontSize: 12.5, alignItems: 'flex-start' }}>
            <Icon name="alert" size={14} />
            <span>{errors.form}</span>
          </div>
        )}

        <button className="btn btn--primary btn--block" type="submit" disabled={busy} style={{ padding: '10px 14px' }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </div>

      <p className="small muted" style={{ marginTop: 22 }}>
        No account yet? <Link to="/register" style={{ color: 'var(--pine)', fontWeight: 600 }}>Create one</Link>
      </p>
    </form>
  );
}

export default function Login() {
  return (
    <div className="auth">
      <AuthArt />
      <div className="auth__panel"><LoginForm /></div>
    </div>
  );
}
