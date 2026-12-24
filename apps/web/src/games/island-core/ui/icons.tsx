import type { ReactNode } from 'react';

export type IslandIconName =
  | 'cat'
  | 'leaf'
  | 'shop'
  | 'candy'
  | 'gear'
  | 'swirl'
  | 'clock'
  | 'lock'
  | 'check'
  | 'plus'
  | 'minus'
  | 'flag'
  | 'star'
  | 'crown'
  | 'back'
  | 'robot'
  | 'close'
  | 'chev'
  | 'ship'
  | 'coin'
  | 'users'
  | 'warn';

function body(name: IslandIconName): ReactNode {
  switch (name) {
    case 'cat':
      return (
        <>
          <path d="M5 9.5 4.2 4l4.2 2.4a7.4 7.4 0 0 1 7.2 0L19.8 4 19 9.5a7.6 7.6 0 1 1-14 0Z" />
          <path d="M9 11.2v.3M15 11.2v.3M10 15.2c1.2.9 2.8.9 4 0" />
        </>
      );
    case 'leaf':
      return (
        <>
          <path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14Z" />
          <path d="M5 19c3-5 6-8 10-10" />
        </>
      );
    case 'shop':
      return (
        <>
          <path d="M4 9.5 5.6 5h12.8L20 9.5" />
          <path d="M4 9.5h16v2.2a2.3 2.3 0 0 1-4.5.4 2.3 2.3 0 0 1-4 .2 2.3 2.3 0 0 1-4-.2 2.3 2.3 0 0 1-4.5-.4V9.5Z" />
          <path d="M5.5 13.4V20h13v-6.6M10 20v-4h4v4" />
        </>
      );
    case 'candy':
      return (
        <>
          <circle cx="12" cy="12" r="4.4" />
          <path d="M7.8 9.6 4 7.4v9.2l3.8-2.2M16.2 9.6 20 7.4v9.2l-3.8-2.2" />
        </>
      );
    case 'gear':
      return (
        <>
          <circle cx="12" cy="12" r="3.1" />
          <path d="M12 3.6v2.2M12 18.2v2.2M3.6 12h2.2M18.2 12h2.2M6.1 6.1l1.6 1.6M16.3 16.3l1.6 1.6M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6" />
        </>
      );
    case 'swirl':
      return (
        <>
          <path d="M12 4a8 8 0 1 1-7.4 5" />
          <path d="M12 8a4 4 0 1 1-3.6 2.4" />
          <path d="M4 4v5h5" />
        </>
      );
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7.4V12l3 1.8" />
        </>
      );
    case 'lock':
      return (
        <>
          <rect x="5" y="10.4" width="14" height="9.2" rx="2.2" />
          <path d="M8.2 10.4V8a3.8 3.8 0 0 1 7.6 0v2.4" />
        </>
      );
    case 'check':
      return <path d="m5 12.6 4.4 4.2L19 6.8" />;
    case 'plus':
      return <path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <path d="M5 12h14" />;
    case 'flag':
      return (
        <>
          <path d="M6 21V4" />
          <path d="M6 5h11l-2.2 3.4L17 12H6" />
        </>
      );
    case 'star':
      return <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z" />;
    case 'crown':
      return (
        <>
          <path d="M4 17.5h16" />
          <path d="M4.5 15.5 3 7l4.8 3.4L12 4.5l4.2 5.9L21 7l-1.5 8.5" />
        </>
      );
    case 'back':
      return <path d="M14.5 5 7 12l7.5 7" />;
    case 'robot':
      return (
        <>
          <rect x="4.5" y="8" width="15" height="11" rx="3" />
          <path d="M12 4.5V8M9 12.6h.2M14.8 12.6h.2M9.4 16h5.2" />
        </>
      );
    case 'close':
      return <path d="m6 6 12 12M18 6 6 18" />;
    case 'chev':
      return <path d="m9 5 7 7-7 7" />;
    case 'ship':
      return (
        <>
          <path d="M3.5 15.5h17l-2.4 4.2H6L3.5 15.5Z" />
          <path d="M7 15.5V9h10v6.5M12 9V4.5" />
        </>
      );
    case 'coin':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v8M9.2 10.2c0-1 1.2-1.6 2.8-1.6s2.8.6 2.8 1.6-1 1.5-2.8 1.8-2.8.8-2.8 1.8 1.2 1.6 2.8 1.6 2.8-.6 2.8-1.6" />
        </>
      );
    case 'users':
      return (
        <>
          <circle cx="9" cy="8.4" r="3.1" />
          <path d="M3.4 19.2c.4-3.3 2.6-5.2 5.6-5.2s5.2 1.9 5.6 5.2" />
          <path d="M15.4 5.7a3 3 0 0 1 0 5.5M17.2 14.4c1.8.5 3 2.1 3.4 4.8" />
        </>
      );
    case 'warn':
      return (
        <>
          <path d="M12 4 3.2 19.4h17.6L12 4Z" />
          <path d="M12 9.5v4.6M12 17v.2" />
        </>
      );
    default:
      return null;
  }
}

export function IslandIcon({
  name,
  size = 18,
  className,
}: {
  name: IslandIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={`isl-ic ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {body(name)}
    </svg>
  );
}
