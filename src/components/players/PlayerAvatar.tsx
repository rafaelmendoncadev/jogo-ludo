import React from 'react';
import { getAvatarPreset } from '../../assets/avatars';
import { PLAYER_COLOR_HEX, type PlayerColor } from '../../types/index';

export interface PlayerAvatarProps {
  avatar?: string;
  color: PlayerColor;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_STYLES = {
  sm: { box: 'w-9 h-9', svg: 'w-6 h-6', text: 'text-xs' },
  md: { box: 'w-11 h-11', svg: 'w-7 h-7', text: 'text-sm' },
  lg: { box: 'w-16 h-16', svg: 'w-11 h-11', text: 'text-xl' },
} as const;

export function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'JG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatar = 'crown',
  color,
  name,
  size = 'md',
  className = '',
}) => {
  const cfg = SIZE_STYLES[size];
  const ringColor = PLAYER_COLOR_HEX[color] ?? PLAYER_COLOR_HEX.red;
  const isImage = avatar.startsWith('data:image/');
  const isInitials = avatar.startsWith('initials:');
  const preset = !isImage && !isInitials ? getAvatarPreset(avatar) : undefined;

  const initials = isInitials
    ? avatar.slice('initials:'.length).trim().slice(0, 2).toUpperCase() || deriveInitials(name)
    : deriveInitials(name);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--surface)] overflow-hidden select-none ${cfg.box} ${className}`}
      style={{
        boxShadow: `0 0 0 2.5px ${ringColor}, 0 4px 10px rgba(0, 0, 0, 0.35)`,
      }}
      aria-label={`Avatar de ${name}`}
    >
      {isImage ? (
        <img
          src={avatar}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : preset ? (
        preset.render(cfg.svg)
      ) : (
        <span
          className={`font-display font-bold tracking-tight text-[var(--text-primary)] ${cfg.text}`}
        >
          {initials}
        </span>
      )}
    </div>
  );
};
