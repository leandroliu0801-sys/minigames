import type { CSSProperties, ReactNode } from 'react';

export type GIconName =
  | 'star'
  | 'back'
  | 'log'
  | 'chat'
  | 'close'
  | 'check'
  | 'robot'
  | 'crown'
  | 'alert'
  | 'flame'
  | 'scale'
  | 'heart'
  | 'chart'
  | 'bulb'
  | 'paw'
  | 'minus'
  | 'plus'
  | 'empty'
  | 'clock'
  | 'sparkle';

const PATHS: Record<GIconName, ReactNode> = {
  star: <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" fill="currentColor" stroke="none" />,
  back: <path d="M15 5l-7 7 7 7" />,
  log: <path d="M5 7h14M5 12h14M5 17h9" />,
  chat: (
    <>
      <path d="M4.5 6.2A2.7 2.7 0 0 1 7.2 3.5h9.6a2.7 2.7 0 0 1 2.7 2.7v6.6a2.7 2.7 0 0 1-2.7 2.7H10l-4.2 3.4a.6.6 0 0 1-1-.5v-2.9a2.7 2.7 0 0 1-2.7-2.7z" />
      <path d="M8.2 8.6h7.6M8.2 11.6h4.8" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.6l4.6 4.6L19 6.8" />,
  robot: (
    <>
      <rect x="4.5" y="8" width="15" height="11" rx="3.4" />
      <path d="M12 8V5.2M10 5h4" />
      <circle cx="9.2" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.4 16.4h5.2" />
    </>
  ),
  crown: <path d="M4 8.4l4.2 3.4L12 5.6l3.8 6.2L20 8.4l-1.6 9.2H5.6L4 8.4z" fill="currentColor" stroke="none" />,
  alert: (
    <>
      <path d="M12 4.2l8.4 14.6H3.6L12 4.2z" />
      <path d="M12 9.6v4.2" />
      <circle cx="12" cy="16.4" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  flame: (
    <path
      d="M12.4 3.5c.6 3.2 4.2 4.6 4.2 8.6a4.6 4.6 0 0 1-9.2 0c0-1.6.7-2.8 1.6-3.7.1 1.4.8 2.2 1.6 2.5-.3-2.7.6-5.4 1.8-7.4z"
      fill="currentColor"
      stroke="none"
    />
  ),
  scale: (
    <>
      <path d="M12 4.5v15M7 19.5h10M5 8.5h14" />
      <path d="M5 8.5l-2.4 5a2.6 2.6 0 0 0 4.8 0L5 8.5zM19 8.5l-2.4 5a2.6 2.6 0 0 0 4.8 0L19 8.5z" />
    </>
  ),
  heart: (
    <path
      d="M12 19.5S4.5 15 4.5 9.6A3.9 3.9 0 0 1 12 7.8a3.9 3.9 0 0 1 7.5 1.8C19.5 15 12 19.5 12 19.5z"
      fill="currentColor"
      stroke="none"
    />
  ),
  chart: (
    <>
      <path d="M4.5 19.5h15" />
      <path d="M7 16V11M12 16V6.5M17 16v-7" />
    </>
  ),
  bulb: (
    <>
      <path d="M9 17.5h6M10 20.5h4" />
      <path d="M12 3.5a5.6 5.6 0 0 0-3.4 10c.6.5 1 1.2 1 2h4.8c0-.8.4-1.5 1-2A5.6 5.6 0 0 0 12 3.5z" />
    </>
  ),
  paw: (
    <>
      <ellipse cx="7" cy="9.6" rx="1.7" ry="2.2" fill="currentColor" stroke="none" />
      <ellipse cx="17" cy="9.6" rx="1.7" ry="2.2" fill="currentColor" stroke="none" />
      <ellipse cx="10.2" cy="6.6" rx="1.6" ry="2.1" fill="currentColor" stroke="none" />
      <ellipse cx="13.8" cy="6.6" rx="1.6" ry="2.1" fill="currentColor" stroke="none" />
      <path d="M12 12c-2.6 0-4.6 2-4.6 4.2 0 1.5 1.1 2.4 2.4 2.4 1 0 1.5-.5 2.2-.5s1.2.5 2.2.5c1.3 0 2.4-.9 2.4-2.4 0-2.2-2-4.2-4.6-4.2z" fill="currentColor" stroke="none" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  empty: (
    <>
      <path d="M5.5 9.5L12 5l6.5 4.5v8.2a1.3 1.3 0 0 1-1.3 1.3H6.8a1.3 1.3 0 0 1-1.3-1.3V9.5z" />
      <path d="M9.5 19v-5h5v5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.6V12l3 1.8" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8L12 3.5z" fill="currentColor" stroke="none" />
      <path d="M18.6 15.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="currentColor" stroke="none" />
    </>
  ),
};

export function GIcon({
  name,
  size,
  className,
  style,
}: {
  name: GIconName;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`g-ico ${className ?? ''}`}
      viewBox="0 0 24 24"
      width={size ?? '1em'}
      height={size ?? '1em'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      {PATHS[name]}
    </svg>
  );
}
