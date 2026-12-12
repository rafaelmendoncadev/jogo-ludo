import React from 'react';

export interface LudoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: { icon: 32, titleClass: 'text-xl', gap: 'gap-2.5' },
  md: { icon: 40, titleClass: 'text-2xl', gap: 'gap-3' },
  lg: { icon: 56, titleClass: 'text-4xl', gap: 'gap-4' },
} as const;

export const LudoLogo: React.FC<LudoLogoProps> = ({
  size = 'md',
  showWordmark = true,
  className = '',
}) => {
  const cfg = SIZE_CONFIG[size];

  return (
    <div className={`inline-flex items-center ${cfg.gap} select-none ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
      >
        {/* Outer ivory/gold frame */}
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          fill="#122329"
          stroke="#E4A827"
          strokeWidth="2.5"
        />
        <rect
          x="6"
          y="6"
          width="52"
          height="52"
          rx="10"
          fill="#F6F2E8"
        />

        {/* 4 Faction Quadrants */}
        <path d="M9 14C9 11.2386 11.2386 9 14 9H30V30H9V14Z" fill="#D6323C" />
        <path d="M34 9H50C52.7614 9 55 11.2386 55 14V30H34V9Z" fill="#169859" />
        <path d="M34 34H55V50C55 52.7614 52.7614 55 50 55H34V34Z" fill="#E09F15" />
        <path d="M9 34H30V55H14C11.2386 55 9 52.7614 9 50V34Z" fill="#1E66D0" />

        {/* Subtle quadrant inner ring dots */}
        <circle cx="19.5" cy="19.5" r="4" fill="#F6F2E8" fillOpacity="0.9" />
        <circle cx="44.5" cy="19.5" r="4" fill="#F6F2E8" fillOpacity="0.9" />
        <circle cx="44.5" cy="44.5" r="4" fill="#F6F2E8" fillOpacity="0.9" />
        <circle cx="19.5" cy="44.5" r="4" fill="#F6F2E8" fillOpacity="0.9" />

        {/* Center diamond / crown medallion */}
        <rect
          x="20"
          y="20"
          width="24"
          height="24"
          rx="6"
          fill="#122329"
          stroke="#F6F2E8"
          strokeWidth="2"
        />
        {/* Crown motif inside center */}
        <path
          d="M25 37H39L40.5 28L35.5 31.5L32 25.5L28.5 31.5L23.5 28L25 37Z"
          fill="#E4A827"
          stroke="#F6F2E8"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <rect x="25" y="38.2" width="14" height="2" rx="1" fill="#E4A827" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight text-[var(--text-primary)] leading-none ${cfg.titleClass}`}
        >
          Ludo Clube
        </span>
      )}
    </div>
  );
};
