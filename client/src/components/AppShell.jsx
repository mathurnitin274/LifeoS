import { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../hooks/useTheme.js';
import { planner, dashboard } from '../api/client.js';
import { initials, greeting, fmtDateFull } from '../lib/format.js';
import { initTilt, destroyTilt } from '../lib/tilt.js';
import { initCursor, destroyCursor } from '../lib/cursor.js';
import ScrollProgress from './ScrollProgress.jsx';
import Icon from './Icon.jsx';

const NAV = [
  {
    group: 'Daily',
    items: [
      { to: '/', label: 'Today', icon: 'home', end: true },
      { to: '/planner', label: 'Planner', icon: 'ledger' },
      { to: '/habits', label: 'Habits', icon: 'flame' },
    ],
  },
  {
    group: 'Life',
    items: [
      { to: '/money', label: 'Money', icon: 'coins' },
      { to: '/career', label: 'Career', icon: 'briefcase' },
      { to: '/vault', label: 'Vault', icon: 'folder' },
    ],
  },
  {
    group: 'Intelligence',
    items: [
      { to: '/assistant', label: 'Assistant', icon: 'spark' },
      { to: '/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [badges, setBadges] = useState({ tasks: 0, reminders: 0 });

  useEffect(() => {
    initTilt();
    return () => destroyTilt();
  }, []);

  useEffect(() => {
    initCursor();
    return () => destroyCursor();
  }, []);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [t, r] = await Promise.all([dashboard.summary(), planner.reminders()]);
        if (!alive) return;
        setBadges({
          tasks: t?.today?.taskCounts?.open || 0,
          reminders: r?.items?.length || 0,
        });
      } catch { /* shell badges are non-critical */ }
    };
    load();
    const id = setInterval(load, 120000);
    return () => { alive = false; clearInterval(id); };
  }, [location.pathname]);

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="shell">
      <aside className={`rail ${open ? 'open' : ''}`}>
        <div className="rail__brand">
          <div className="rail__mark">Life<span>OS</span></div>
          <div className="rail__tag">v1.0</div>
        </div>

        <nav className="rail__nav">
          {NAV.map((section) => (
            <div className="rail__group" key={section.group}>
              <div className="rail__group-label">{section.group}</div>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `navlink ${isActive ? 'active' : ''}`}
                >
                  <Icon name={item.icon} size={15} />
                  <span className="navlink__label">{item.label}</span>
                  {item.to === '/planner' && badges.tasks > 0 && (
                    <span className="navlink__badge">{badges.tasks}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="rail__foot">
          <button className="userchip" onClick={() => navigate('/settings')}>
            <span className="avatar">{initials(user?.name)}</span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <span className="userchip__name" style={{ display: 'block' }}>{user?.name}</span>
              <span className="userchip__mail" style={{ display: 'block' }}>{user?.email}</span>
            </span>
          </button>
          <div className="row" style={{ marginTop: 6, gap: 4 }}>
            <button className="btn btn--ghost btn--sm" onClick={toggle} title="Toggle theme">
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={14} />
              <span className="tiny">{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            <button className="btn btn--ghost btn--sm" onClick={onLogout} title="Sign out">
              <Icon name="logout" size={14} />
              <span className="tiny">Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <ScrollProgress />
        <header className="topbar">
          <button className="btn btn--ghost btn--icon rail-toggle" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            <Icon name="menu" size={17} />
          </button>
          <div className="hide-sm">
            <div className="eyebrow">{fmtDateFull(new Date())}</div>
          </div>
          <div className="topbar__spacer" />
          <button className="btn btn--sm" onClick={() => navigate('/assistant')}>
            <Icon name="spark" size={13} />
            <span className="hide-sm">Ask LifeOS</span>
          </button>
          <button className="btn btn--primary btn--sm" onClick={() => navigate('/planner?new=1')}>
            <Icon name="plus" size={13} />
            New task
          </button>
        </header>

        <div className="route" key={location.pathname}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
