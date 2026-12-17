import React, { useId } from 'react';

export interface TelescopeLoaderProps {
  /** Optional loading caption displayed under the animation. */
  label?: string;
  /** Visual size preset. Defaults to 'md'. */
  size?: 'sm' | 'md' | 'lg';
  /** Centers vertically in viewport when true. */
  fullScreen?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TelescopeLoaderProps['size']>, string> = {
  sm: 'w-28 h-24',
  md: 'w-44 h-36',
  lg: 'w-56 h-48',
};

/**
 * Animated circular night-scene mascot peering through an orange telescope
 * used across loading and transition states.
 */
export const TelescopeLoader: React.FC<TelescopeLoaderProps> = ({
  label = 'Loading...',
  size = 'md',
  fullScreen = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `tl-clip-${uid}`;
  const ghostGradId = `tl-ghost-${uid}`;
  const lensGradId = `tl-lens-${uid}`;
  const moonGradId = `tl-moon-${uid}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-2 select-none ${
        fullScreen ? 'min-h-[65vh]' : ''
      } ${className}`}
    >
      <svg
        viewBox="0 0 260 220"
        className={`${SIZE_CLASSES[size]} overflow-visible drop-shadow-sm`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="130" cy="112" r="76" />
          </clipPath>
          <linearGradient id={ghostGradId} x1="0%" y1="0%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="62%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id={moonGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#D96B1B" />
          </linearGradient>
          <radialGradient id={lensGradId} cx="42%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </radialGradient>
        </defs>

        {/* Circular night backdrop, crescent moon, tree branches, bats, and ghost body */}
        <g clipPath={`url(#${clipId})`}>
          <circle cx="130" cy="112" r="76" fill="#460906" />

          {/* Glowing crescent moon */}
          <g className="tl-moon">
            <path
              d="M126 52 A24 24 0 1 0 166 80 A20 18 0 1 1 126 52 Z"
              fill={`url(#${moonGradId})`}
            />
          </g>

          {/* Spooky silhouetted branches */}
          <g fill="none" stroke="#0B0202" strokeLinecap="round" strokeLinejoin="round">
            <path d="M84 190 Q98 148 90 105 Q84 82 92 60" strokeWidth="5.5" />
            <path d="M90 124 Q108 106 104 78" strokeWidth="3.2" />
            <path d="M103 95 Q116 86 124 72" strokeWidth="2.2" />
            <path d="M92 146 Q124 128 140 106 Q156 90 160 70" strokeWidth="3.5" />
            <path d="M126 120 Q132 102 126 86" strokeWidth="2" />
            <path d="M140 106 Q154 96 168 92" strokeWidth="2" />
            <path d="M110 190 Q126 162 152 152 Q174 144 186 120" strokeWidth="3.2" />
            <path d="M148 154 Q158 168 154 186" strokeWidth="2.2" />
            <path d="M62 130 Q74 114 70 92" strokeWidth="3" />
          </g>

          {/* Hanging/hovering bats */}
          <g className="tl-bats" fill="#090202">
            <path d="M117 70 Q122 65 126 70 L127 67 L129 70 Q133 65 138 70 Q133 74 129 73 L127 76 L125 73 Q121 74 117 70 Z" />
            <path d="M139 83 Q144 78 148 83 L149 80 L151 83 Q155 78 160 83 Q155 87 151 86 L149 89 L147 86 Q143 87 139 83 Z" />
          </g>

          {/* Ghost character */}
          <g className="tl-ghost">
            {/* Pointed ears */}
            <path d="M116 112 L119 88 L133 106 Z" fill={`url(#${ghostGradId})`} />
            <path d="M147 107 L162 91 L161 116 Z" fill={`url(#${ghostGradId})`} />
            {/* Ghost cloak/body */}
            <path
              d="M90 198 C98 154 106 122 117 108 C127 98 151 100 163 114 C174 128 179 162 184 198 Z"
              fill={`url(#${ghostGradId})`}
            />
            {/* Eyes */}
            <ellipse cx="131" cy="126" rx="3.8" ry="5.4" fill="#1F0B08" />
            <ellipse cx="149" cy="126" rx="3.8" ry="5.4" fill="#1F0B08" />
            {/* Surprised 'o' mouth (early phase) */}
            <ellipse className="tl-mouth-o" cx="140" cy="141" rx="2.8" ry="3.8" fill="#1F0B08" />
            {/* Happy smile (scanning phases) */}
            <path
              className="tl-mouth-smile"
              d="M131 139 Q140 146 149 139"
              fill="none"
              stroke="#1F0B08"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Waving left paw shown during up-right pose */}
        <g className="tl-wave-hand">
          <path
            d="M84 148 C77 146 75 137 81 134 C84 132 87 135 88 137 C90 134 95 134 97 139 C99 144 93 151 84 148 Z"
            fill={`url(#${ghostGradId})`}
          />
        </g>

        {/* Orange 3-segment telescope + ghost paws (outside clip so barrel extends beyond rim) */}
        <g className="tl-telescope">
          {/* Ghost paws holding eyepiece */}
          <ellipse cx="-16" cy="9" rx="7" ry="6" fill={`url(#${ghostGradId})`} />
          <path
            d="M-12 -10 C-6 -12 -1 -6 -3 1 C-5 7 -13 6 -16 1 C-18 -4 -17 -8 -12 -10 Z"
            fill={`url(#${ghostGradId})`}
          />
          {/* Eyepiece collar */}
          <rect x="-4" y="-6" width="5" height="12" rx="2" fill="#7C2D12" />
          {/* Segment 1 (eyepiece tube) */}
          <rect x="-32" y="-7.5" width="29" height="15" rx="3" fill="#EA580C" />
          {/* Segment 2 (middle tube) */}
          <rect x="-66" y="-11.5" width="36" height="23" rx="4" fill="#F97316" />
          {/* Segment 3 (front bell) */}
          <path d="M-104 -18 L-64 -14 L-64 14 L-104 18 Z" fill="#FB923C" />
          {/* Front lens rim & glass */}
          <ellipse cx="-104" cy="0" rx="11" ry="19.5" fill="#7C2D12" />
          <ellipse cx="-104.5" cy="0" rx="7.8" ry="14.5" fill={`url(#${lensGradId})`} />
          <ellipse cx="-105.5" cy="0" rx="3.4" ry="5.5" fill="#2A1205" />
        </g>
      </svg>

      {label && (
        <span className="text-xs sm:text-sm font-semibold tracking-wide text-slate-500 animate-pulse">
          {label}
        </span>
      )}
    </div>
  );
};
