import React from 'react';

export interface AvatarPreset {
  id: string;
  label: string;
  render: (className?: string) => React.ReactNode;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  {
    id: 'crown',
    label: 'Coroa Real',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 45H50L53 23L41 32L32 17L23 32L11 23L14 45Z"
          fill="#E4A827"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="14" y="48" width="36" height="5" rx="2.5" fill="#F6F2E8" />
        <circle cx="32" cy="14" r="3" fill="#F6F2E8" />
        <circle cx="11" cy="20" r="2.5" fill="#F6F2E8" />
        <circle cx="53" cy="20" r="2.5" fill="#F6F2E8" />
      </svg>
    ),
  },
  {
    id: 'fox',
    label: 'Raposa',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 14L26 24H38L50 14L48 34L32 50L16 34L14 14Z"
          fill="#E67E22"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M16 34L25 32L32 49L16 34Z" fill="#F6F2E8" />
        <path d="M48 34L39 32L32 49L48 34Z" fill="#F6F2E8" />
        <circle cx="25" cy="31" r="2.3" fill="#0C1A1E" />
        <circle cx="39" cy="31" r="2.3" fill="#0C1A1E" />
        <circle cx="32" cy="44" r="2.8" fill="#0C1A1E" />
      </svg>
    ),
  },
  {
    id: 'owl',
    label: 'Coruja',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M17 18L24 22H40L47 18L49 35C49 45 41 51 32 51C23 51 15 45 15 35L17 18Z"
          fill="#7D98A1"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="24.5" cy="31" r="6.5" fill="#F6F2E8" />
        <circle cx="39.5" cy="31" r="6.5" fill="#F6F2E8" />
        <circle cx="24.5" cy="31" r="3" fill="#0C1A1E" />
        <circle cx="39.5" cy="31" r="3" fill="#0C1A1E" />
        <path d="M29 37L32 42L35 37H29Z" fill="#E4A827" />
      </svg>
    ),
  },
  {
    id: 'compass',
    label: 'Bússola',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="20" stroke="#F6F2E8" strokeWidth="2.5" fill="#182D34" />
        <circle cx="32" cy="32" r="15" stroke="#E4A827" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M32 16L37 32L32 29L27 32L32 16Z" fill="#D6323C" />
        <path d="M32 48L27 32L32 35L37 32L32 48Z" fill="#F6F2E8" />
        <circle cx="32" cy="32" r="2.8" fill="#E4A827" />
      </svg>
    ),
  },
  {
    id: 'knight',
    label: 'Cavaleiro',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M21 50H45L43 37C46 31 45 20 36 15L32 11L27 16C20 19 17 26 17 31L25 32L21 38V50Z"
          fill="#C9C2B2"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="27" cy="24" r="2.2" fill="#0C1A1E" />
        <path d="M18 50H47" stroke="#E4A827" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'lion',
    label: 'Leão',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M32 10L38 15L46 14L48 22L54 27L50 35L52 43L44 46L40 53L32 50L24 53L20 46L12 43L14 35L10 27L16 22L18 14L26 15L32 10Z"
          fill="#C97A1E"
          stroke="#F6F2E8"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="33" r="11.5" fill="#F2C265" />
        <circle cx="27.5" cy="31" r="2" fill="#0C1A1E" />
        <circle cx="36.5" cy="31" r="2" fill="#0C1A1E" />
        <path d="M29.5 36.5L32 39L34.5 36.5H29.5Z" fill="#0C1A1E" />
      </svg>
    ),
  },
  {
    id: 'phoenix',
    label: 'Fênix',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M32 12C35 18 35 23 32 28C39 25 46 20 51 15C49 27 43 35 35 38C39 42 42 47 40 53C36 49 34 46 32 44C30 46 28 49 24 53C22 47 25 42 29 38C21 35 15 27 13 15C18 20 25 25 32 28C29 23 29 18 32 12Z"
          fill="#E05A36"
          stroke="#F6F2E8"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="24" r="3" fill="#E4A827" />
      </svg>
    ),
  },
  {
    id: 'anchor',
    label: 'Âncora',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="17" r="4.5" stroke="#E4A827" strokeWidth="3" />
        <path d="M32 22V48" stroke="#F6F2E8" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M22 28H42" stroke="#E4A827" strokeWidth="3.2" strokeLinecap="round" />
        <path
          d="M16 37C16 45 23 50 32 50C41 50 48 45 48 37"
          stroke="#F6F2E8"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path d="M13 40L16 34L21 39" stroke="#E4A827" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M51 40L48 34L43 39" stroke="#E4A827" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'dice',
    label: 'Dado de Ouro',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect
          x="15"
          y="15"
          width="34"
          height="34"
          rx="7"
          fill="#E4A827"
          stroke="#F6F2E8"
          strokeWidth="2.5"
        />
        <circle cx="24" cy="24" r="2.8" fill="#0C1A1E" />
        <circle cx="40" cy="24" r="2.8" fill="#0C1A1E" />
        <circle cx="32" cy="32" r="2.8" fill="#0C1A1E" />
        <circle cx="24" cy="40" r="2.8" fill="#0C1A1E" />
        <circle cx="40" cy="40" r="2.8" fill="#0C1A1E" />
      </svg>
    ),
  },
  {
    id: 'star',
    label: 'Estrela',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M32 12L37.8 24.4L51.4 26.2L41.4 35.6L43.9 49L32 42.5L20.1 49L22.6 35.6L12.6 26.2L26.2 24.4L32 12Z"
          fill="#E4A827"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="32" r="4" fill="#F6F2E8" />
      </svg>
    ),
  },
  {
    id: 'shield',
    label: 'Escudo',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M32 12L49 18V32C49 43 41 49 32 53C23 49 15 43 15 32V18L32 12Z"
          fill="#1E66D0"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M32 17V47" stroke="#E4A827" strokeWidth="2.5" />
        <path d="M20 29H44" stroke="#E4A827" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'gem',
    label: 'Esmeralda',
    render: (className) => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M21 15H43L52 27L32 51L12 27L21 15Z"
          fill="#169859"
          stroke="#F6F2E8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M12 27H52" stroke="#F6F2E8" strokeWidth="2" />
        <path d="M21 15L25 27L32 51L39 27L43 15" stroke="#A7F3D0" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
] as const;

export function getAvatarPreset(id: string): AvatarPreset | undefined {
  return AVATAR_PRESETS.find((preset) => preset.id === id);
}
