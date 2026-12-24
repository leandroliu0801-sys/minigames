import type { CSSProperties, ReactNode } from 'react';

export type PIconName =
  | 'back'
  | 'hanger'
  | 'key'
  | 'users'
  | 'clock'
  | 'star'
  | 'robot'
  | 'close'
  | 'check'
  | 'copy'
  | 'chat'
  | 'log'
  | 'share'
  | 'plus'
  | 'link'
  | 'sparkle'
  | 'warn'
  | 'gamepad'
  | 'crown'
  | 'refresh'
  | 'edit'
  | 'user';

const PATHS: Record<PIconName, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7" />,
  hanger: (
    <>
      <path d="M12 7.2a2.2 2.2 0 1 1 2 2.2c-.8.3-1.2.9-1.2 1.8" />
      <path d="M12 11.2 3.6 16.6a1.4 1.4 0 0 0 .8 2.5h15.2a1.4 1.4 0 0 0 .8-2.5L12 11.2z" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="12" r="3.4" />
      <path d="M11.4 12H21M17.4 12v3.2M20.4 12v2.4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.6 19c.5-3 2.7-4.6 5.4-4.6s4.9 1.6 5.4 4.6" />
      <path d="M16 6.2a2.7 2.7 0 0 1 0 5.2M17.4 14.8c1.7.5 2.8 1.9 3.1 4.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.6V12l3 1.8" />
    </>
  ),
  star: <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" fill="currentColor" stroke="none" />,
  robot: (
    <>
      <rect x="4.5" y="8" width="15" height="11" rx="3.4" />
      <path d="M12 8V5.2M10 5h4" />
      <circle cx="9.2" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="13" r="1.2" fill="currentColor" stroke="none" />
      <path d="M9.4 16.4h5.2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.6l4.6 4.6L19 6.8" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="10.5" height="11" rx="2.4" />
      <path d="M15.5 8.5V6.8a2.3 2.3 0 0 0-2.3-2.3H7a2.3 2.3 0 0 0-2.3 2.3v7.4A2.3 2.3 0 0 0 7 16.5h1.5" />
    </>
  ),
  chat: (
    <>
      <path d="M4.5 6.2A2.7 2.7 0 0 1 7.2 3.5h9.6a2.7 2.7 0 0 1 2.7 2.7v6.6a2.7 2.7 0 0 1-2.7 2.7H10l-4.2 3.4a.6.6 0 0 1-1-.5v-2.9h-.3a0 0 0 0 1 0 0 2.7 2.7 0 0 1 0 0z" />
      <path d="M8.2 8.6h7.6M8.2 11.6h4.8" />
    </>
  ),
  log: <path d="M5 7h14M5 12h14M5 17h9" />,
  share: (
    <>
      <circle cx="17.5" cy="5.8" r="2.4" />
      <circle cx="6.5" cy="12" r="2.4" />
      <circle cx="17.5" cy="18.2" r="2.4" />
      <path d="M8.6 10.8l6.8-3.8M8.6 13.2l6.8 3.8" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  link: (
    <>
      <path d="M10.2 13.8a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M13.8 10.2a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8L12 3.5z" fill="currentColor" stroke="none" />
      <path d="M18.6 15.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" fill="currentColor" stroke="none" />
    </>
  ),
  warn: (
    <>
      <path d="M12 4.2l8.4 14.6H3.6L12 4.2z" />
      <path d="M12 9.6v4.2" />
      <circle cx="12" cy="16.4" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  gamepad: (
    <>
      <path d="M7.4 8.2h9.2a4.4 4.4 0 0 1 4.2 5.7l-.8 2.6a2.2 2.2 0 0 1-3.8.9l-1.5-1.7H9.3l-1.5 1.7a2.2 2.2 0 0 1-3.8-.9l-.8-2.6a4.4 4.4 0 0 1 4.2-5.7z" />
      <path d="M8 11v2.4M6.8 12.2h2.4" />
      <circle cx="15.4" cy="11.6" r=".9" fill="currentColor" stroke="none" />
      <circle cx="17.4" cy="13.4" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  crown: (
    <path
      d="M4 8.4l4.2 3.4L12 5.6l3.8 6.2L20 8.4l-1.6 9.2H5.6L4 8.4z"
      fill="currentColor"
      stroke="none"
    />
  ),
  refresh: (
    <>
      <path d="M19.4 12a7.4 7.4 0 1 1-2.2-5.2" />
      <path d="M19.6 4.6v4.2h-4.2" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4l10.2-10.2-4-4L4 16v4z" />
      <path d="M13.2 6.8l4 4" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.8 19.6c.6-3.4 3.5-5.4 7.2-5.4s6.6 2 7.2 5.4" />
    </>
  ),
};

export function PIcon({
  name,
  size,
  className,
  style,
}: {
  name: PIconName;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`p-ico ${className ?? ''}`}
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
