// Small line icons drawn with inline SVG, so there is no icon library to install.
// Each icon is one or more SVG path strings on a 24x24 grid.
const ICON_PATHS = {
  dashboard: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  transactions: ['M7 7h13M7 7l3-3M7 7l3 3', 'M17 17H4M17 17l-3-3M17 17l-3 3'],
  budgets: ['M12 3v9l7.8 4.5A9 9 0 1 1 12 3z'],
  recurring: ['M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2', 'M18 2v4h-4M6 22v-4h4'],
  categories: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5M21 12H9'],
  plus: ['M12 5v14M5 12h14'],
  edit: ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4'],
  trash: ['M4 7h16M10 11v6M14 11v6', 'M6 7l1 13h10l1-13M9 7V4h6v3'],
  assistant: [
    'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z',
    'M9 11h.01M13 11h.01M17 11h.01',
  ],
  close: ['M6 6l12 12M18 6 6 18'],
  send: ['M5 12h14M13 6l6 6-6 6'],
  check: ['M5 12.5l4.5 4.5L19 7'],
};

export type IconName = keyof typeof ICON_PATHS;

// Decorative only (aria-hidden): the text or aria-label next to it says what it means.
export function Icon({ name, className = 'size-[18px]' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {ICON_PATHS[name].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
