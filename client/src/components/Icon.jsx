/* Inline icon set — 1.5px strokes on a 24 grid, matching the hairline UI. */
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const Icon = ({ name, size = 16, ...rest }) => {
  const paths = ICONS[name] || ICONS.dot;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...base} {...rest}>
      {paths}
    </svg>
  );
};

const ICONS = {
  dot: <circle cx="12" cy="12" r="3" />,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <><path d="M6 6l12 12M18 6L6 18" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 108.5 10.5z" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.8-4.8" /></>,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  arrowUp: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
  arrowDown: <><path d="M12 5v14M6 13l6 6 6-6" /></>,
  arrowRight: <><path d="M5 12h13M12 5l7 7-7 7" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="16" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  ledger: <><path d="M5 4h13a1 1 0 011 1v15H6a2 2 0 01-2-2V5a1 1 0 011-1z" /><path d="M8 4v16M11 9h5M11 13h5" /></>,
  coins: <><ellipse cx="12" cy="6.5" rx="7" ry="3" /><path d="M5 6.5v5c0 1.66 3.13 3 7 3s7-1.34 7-3v-5" /><path d="M5 11.5v5c0 1.66 3.13 3 7 3s7-1.34 7-3v-5" /></>,
  briefcase: <><rect x="3" y="7.5" width="18" height="13" rx="1.5" /><path d="M8.5 7.5V5.5A1.5 1.5 0 0110 4h4a1.5 1.5 0 011.5 1.5v2M3 13h18" /></>,
  folder: <><path d="M3.5 7.5A1.5 1.5 0 015 6h4l2 2.5h8A1.5 1.5 0 0120.5 10v8A1.5 1.5 0 0119 19.5H5A1.5 1.5 0 013.5 18V7.5z" /></>,
  spark: <><path d="M12 3l1.9 5.6L19.5 10.5 13.9 12.4 12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z" /><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" /></>,
  flame: <path d="M12 21c3.6 0 6-2.4 6-5.6 0-4-3.4-5.4-3.4-9.4 0-.9.2-1.7.4-2-3 .7-5 3-5 5.6 0 1.4.4 2.3.4 3.2 0 .9-.6 1.6-1.5 1.6-.9 0-1.4-.7-1.6-1.5-.3.8-.3 1.7-.3 2.5C7 18.6 8.4 21 12 21z" />,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r=".9" fill="currentColor" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z" /></>,
  logout: <><path d="M15 4h3a1.5 1.5 0 011.5 1.5v13A1.5 1.5 0 0118 20h-3" /><path d="M9 8l-4 4 4 4M5 12h10" /></>,
  trash: <><path d="M4 7h16M9.5 4h5M6 7l1 13h10l1-13M10.5 11v6M13.5 11v6" /></>,
  edit: <><path d="M4 20h4l10.5-10.5a2.1 2.1 0 10-3-3L5 17v3z" /><path d="M14.5 6.5l3 3" /></>,
  upload: <><path d="M12 16V4M7.5 8.5L12 4l4.5 4.5" /><path d="M4 15v3.5A1.5 1.5 0 005.5 20h13a1.5 1.5 0 001.5-1.5V15" /></>,
  download: <><path d="M12 4v12M7.5 11.5L12 16l4.5-4.5" /><path d="M4 15v3.5A1.5 1.5 0 005.5 20h13a1.5 1.5 0 001.5-1.5V15" /></>,
  file: <><path d="M13.5 3H6a1.5 1.5 0 00-1.5 1.5v15A1.5 1.5 0 006 21h12a1.5 1.5 0 001.5-1.5V9L13.5 3z" /><path d="M13.5 3v6h6" /></>,
  link: <><path d="M10 13.5a4 4 0 005.7 0l3-3a4 4 0 10-5.7-5.7L11.5 6" /><path d="M14 10.5a4 4 0 00-5.7 0l-3 3a4 4 0 105.7 5.7l1.5-1.2" /></>,
  alert: <><path d="M12 3.5L21 20H3L12 3.5z" /><path d="M12 9.5v4.5M12 17v.6" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 7.8v.5" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>,
  list: <><path d="M4 7h2M4 12h2M4 17h2M9 7h11M9 12h11M9 17h11" /></>,
  bolt: <path d="M13 3L5 13.5h5.5L11 21l8-10.5h-5.5L13 3z" />,
  book: <><path d="M4 5.5A1.5 1.5 0 015.5 4H11v16H5.5A1.5 1.5 0 014 18.5v-13z" /><path d="M20 5.5A1.5 1.5 0 0018.5 4H13v16h5.5a1.5 1.5 0 001.5-1.5v-13z" /></>,
  send: <><path d="M4 12l16-8-6 16-3-6-7-2z" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="1.5" /><path d="M15 9V5.5A1.5 1.5 0 0013.5 4h-8A1.5 1.5 0 004 5.5v8A1.5 1.5 0 005.5 15H9" /></>,
  refresh: <><path d="M20 11a8 8 0 10-2.3 5.7" /><path d="M20 5v6h-6" /></>,
  home: <><path d="M4 10.5L12 4l8 6.5V19a1 1 0 01-1 1h-4.5v-5.5h-5V20H5a1 1 0 01-1-1v-8.5z" /></>,
  pause: <><path d="M9 5v14M15 5v14" /></>,
  play: <path d="M7 4.5l12 7.5-12 7.5v-15z" />,
  star: <path d="M12 3.5l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.9l6.1-.8L12 3.5z" />,
};

export default Icon;
