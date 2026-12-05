import { useEffect, useState } from 'react';

const THEME_KEY = 'lifeos-theme';
const ACCENT_KEY = 'lifeos-accent';

export const ACCENTS = [
  { id: 'copper', label: 'Copper', swatch: '#8f4a26' },
  { id: 'ink',    label: 'Ink',    swatch: '#24405c' },
  { id: 'sage',   label: 'Sage',   swatch: '#4a5d3a' },
  { id: 'plum',   label: 'Plum',   swatch: '#5c2a4a' },
];

const read = (key, fallback) => {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
};

export function useTheme() {
  const [theme, setTheme] = useState(() => read(THEME_KEY, 'light'));
  const [accent, setAccentState] = useState(() => read(ACCENT_KEY, 'copper'));

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    write(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d0b09' : '#faf8f5');
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent);
    write(ACCENT_KEY, accent);
  }, [accent]);

  return {
    theme,
    accent,
    toggle: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
    setTheme,
    setAccent: setAccentState,
  };
}
