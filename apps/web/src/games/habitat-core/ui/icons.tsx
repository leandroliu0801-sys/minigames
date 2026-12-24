const PATHS: Record<string, string> = {
  back: '<path d="M15 4 L7 12 L15 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="M5 5 L15 15 M15 5 L5 15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  minus: '<path d="M5 10 H15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  plus: '<path d="M10 5 V15 M5 10 H15" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  check: '<path d="M4 10.5 L8.5 15 L16 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  info: '<circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9 V14 M10 6.2 V6.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  star: '<path d="M10 2.6 L12.4 7.4 L17.8 8.1 L13.8 11.9 L14.9 17.4 L10 14.7 L5.1 17.4 L6.2 11.9 L2.2 8.1 L7.6 7.4 Z" fill="currentColor"/>',
  crown: '<path d="M3 15.5 L2 6.5 L6.6 9.8 L10 4 L13.4 9.8 L18 6.5 L17 15.5 Z" fill="currentColor"/><rect x="3" y="16.4" width="14" height="2" rx="1" fill="currentColor"/>',
  heart: '<path d="M10 17 C4 13 2.4 10.2 2.4 7.6 A3.8 3.8 0 0 1 10 6 A3.8 3.8 0 0 1 17.6 7.6 C17.6 10.2 16 13 10 17 Z" fill="currentColor"/>',
  robot: '<rect x="5" y="7" width="10" height="8" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.2" cy="11" r="1.1" fill="currentColor"/><circle cx="11.8" cy="11" r="1.1" fill="currentColor"/><path d="M10 7 V4.6 M10 4.4 V4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  users: '<circle cx="7.5" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 15.5 C3.5 12.8 5.2 11.4 7.5 11.4 C9.8 11.4 11.5 12.8 11.5 15.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="13.5" cy="8.4" r="2.1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 11.6 C15.4 11.6 16.7 13 16.7 15.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  clock: '<circle cx="10" cy="10" r="7.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 5.8 V10 L12.8 11.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  cards: '<rect x="4" y="5.5" width="9" height="12" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 7 L17.6 7.6 L14.6 17.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  map: '<path d="M3.5 5.5 L8 4 L12 5.5 L16.5 4 V14.5 L12 16 L8 14.5 L3.5 16 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 4 V14.5 M12 5.5 V16" stroke="currentColor" stroke-width="1.4" opacity=".7"/>',
  bag: '<path d="M6.5 8 H13.5 L15 16.5 H5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.6 8 C7.6 5.8 8.6 4.4 10 4.4 C11.4 4.4 12.4 5.8 12.4 8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  paw: '<circle cx="6.6" cy="7.6" r="1.9" fill="currentColor"/><circle cx="13.4" cy="7.6" r="1.9" fill="currentColor"/><circle cx="3.9" cy="11.4" r="1.7" fill="currentColor"/><circle cx="16.1" cy="11.4" r="1.7" fill="currentColor"/><path d="M10 10.4 C12.8 10.4 14.6 12.4 14.6 14.4 C14.6 16.2 13 17.2 10 17.2 C7 17.2 5.4 16.2 5.4 14.4 C5.4 12.4 7.2 10.4 10 10.4Z" fill="currentColor"/>',
  leaf: '<path d="M15.5 4.5 C9 5 4.5 9 4.5 14.5 C10 14.5 14.5 10.5 15.5 4.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 14.5 C7 11 10.5 8 14 6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  dice: '<rect x="3.2" y="3.2" width="13.6" height="13.6" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="7" cy="7" r="1.25" fill="currentColor"/><circle cx="13" cy="7" r="1.25" fill="currentColor"/><circle cx="10" cy="10" r="1.25" fill="currentColor"/><circle cx="7" cy="13" r="1.25" fill="currentColor"/><circle cx="13" cy="13" r="1.25" fill="currentColor"/>',
  search: '<circle cx="8.8" cy="8.8" r="5.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12.8 12.8 L17 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  chat: '<path d="M4 5.5 H16 A1.5 1.5 0 0 1 17.5 7 V12.6 A1.5 1.5 0 0 1 16 14.1 H9.4 L5.4 17 V14.1 H4 A1.5 1.5 0 0 1 2.5 12.6 V7 A1.5 1.5 0 0 1 4 5.5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.2 8.3 H13.8 M6.2 11 H11.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  scroll: '<path d="M5 4.5 H15 V15.5 H5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.6 8 H12.4 M7.6 11 H12.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
};

export function HabitatIcon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      className={`hb-ico ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <g dangerouslySetInnerHTML={{ __html: PATHS[name] ?? PATHS.info }} />
    </svg>
  );
}
