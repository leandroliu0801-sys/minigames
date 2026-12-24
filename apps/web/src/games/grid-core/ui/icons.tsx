const PATHS: Record<string, string> = {
  back: '<path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7 V12 L16 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  close: '<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  plus: '<path d="M12 5 V19 M5 12 H19" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
  minus: '<path d="M5 12 H19" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
  check: '<path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 11 V8 A4 4 0 0 1 16 8 V11" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  info: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 11 V17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.4" fill="currentColor"/>',
  log: '<path d="M5 6 H19 M5 11 H19 M5 16 H14" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  chat: '<path d="M4 6 H20 V16 H12 L8 20 V16 H4 Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
  card: '<rect x="4" y="5" width="16" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 9 H16 M8 13 H13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  gavel: '<path d="M4 20 L11 13 M13 5 L19 11 L16 14 L10 8 Z M9 9 L12 6 M14 14 L20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  map: '<path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z M9 4 V18 M15 6 V20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>',
  hammer: '<path d="M4 20 L11 13 M13 5 L19 11 L16 14 L10 8 Z M9 9 L12 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  coin: '<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M13 6.5 L8.8 12.4 H11.6 L10.7 17.5 L15.2 11.4 H12.3 Z" fill="currentColor"/>',
  bolt: '<path d="M13.5 2 L5.5 13.5 H10.8 L9.6 22 L18.5 10.2 H13 Z" fill="currentColor"/>',
  robot: '<rect x="5" y="8" width="14" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9.5" cy="13" r="1.4" fill="currentColor"/><circle cx="14.5" cy="13" r="1.4" fill="currentColor"/><path d="M12 4.5 V8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  trophy: '<path d="M8 4 H16 V10 C16 13.4 14 15.6 12 16.4 C10 15.6 8 13.4 8 10 Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 6 H5 V8.5 C5 11 6.6 12.4 8.4 12.6 M16 6 H19 V8.5 C19 11 17.4 12.4 15.6 12.6 M12 16.4 V19 M8.5 20 H15.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  zoomIn: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 16 L20 20 M11 8.2 V13.8 M8.2 11 H13.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  zoomOut: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 16 L20 20 M8.2 11 H13.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  target: '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
};

export type GridIconName = keyof typeof PATHS;

export function GridIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      className={`g-ico ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g dangerouslySetInnerHTML={{ __html: PATHS[name] ?? '' }} />
    </svg>
  );
}
