'use client';

const gradId = 'sg';
const extId = 'ext';

export function SNSXLogo({ size = 28 }: { size?: number }) {
  const w = size * 5;
  const h = size;
  return (
    <svg width={w} height={h} viewBox="0 0 500 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#4f6cf7" />
          <stop offset="45%" stopColor="#7c5cfc" />
          <stop offset="65%" stopColor="#6a7cf9" />
          <stop offset="100%" stopColor="#4f6cf7" />
        </linearGradient>
        <linearGradient id={`${gradId}r`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7c5cfc" />
          <stop offset="50%" stopColor="#4f6cf7" />
          <stop offset="100%" stopColor="#7c5cfc" />
        </linearGradient>
        <linearGradient id={`${gradId}x`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#4f6cf7" />
          <stop offset="50%" stopColor="#7c5cfc" />
          <stop offset="100%" stopColor="#4f6cf7" />
        </linearGradient>
        <filter id={extId}>
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#4f6cf7" floodOpacity="0.15" />
        </filter>
      </defs>

      {/* S — flowing double curve, split into upper/lower facets */}
      <g filter={`url(#${extId})`}>
        {/* S upper */}
        <path
          d="M 28 32 C 28 16, 62 12, 80 22 C 92 29, 92 42, 78 48 C 70 51, 58 50, 50 50 C 42 50, 34 52, 28 58"
          stroke={`url(#${gradId})`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        {/* S lower */}
        <path
          d="M 28 58 C 22 64, 24 78, 36 84 C 52 92, 76 88, 86 76"
          stroke={`url(#${gradId}r)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* N — left bar + diagonal + right bar */}
      <g filter={`url(#${extId})`}>
        <path
          d="M 120 20 L 120 88"
          stroke={`url(#${gradId})`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 120 20 L 174 88"
          stroke={`url(#${gradId}x)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 174 88 L 174 20"
          stroke={`url(#${gradId}r)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* S2 — mirrored flowing double curve */}
      <g filter={`url(#${extId})`}>
        <path
          d="M 210 32 C 210 16, 244 12, 262 22 C 274 29, 274 42, 260 48 C 252 51, 240 50, 232 50 C 224 50, 216 52, 210 58"
          stroke={`url(#${gradId})`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 210 58 C 204 64, 206 78, 218 84 C 234 92, 258 88, 268 76"
          stroke={`url(#${gradId}r)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* X — crossed diagonals with extended lower-right tail */}
      <g filter={`url(#${extId})`}>
        <path
          d="M 295 20 L 378 88"
          stroke={`url(#${gradId})`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 378 20 L 295 88"
          stroke={`url(#${gradId}r)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
        {/* X tail */}
        <path
          d="M 378 88 C 395 88, 410 80, 418 68"
          stroke={`url(#${gradId}x)`}
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Accent dot cluster */}
      <circle cx="116" cy="14" r="2.5" fill="#7c5cfc" opacity="0.6" />
      <circle cx="126" cy="14" r="1.8" fill="#4f6cf7" opacity="0.4" />
    </svg>
  );
}
