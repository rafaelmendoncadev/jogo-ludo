import React, { useId, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { AVATAR_PRESETS } from '../../assets/avatars';
import type { PlayerColor } from '../../types/index';
import { PlayerAvatar, deriveInitials } from './PlayerAvatar';

export interface AvatarPickerProps {
  value: string;
  color: PlayerColor;
  playerName: string;
  onChange: (nextValue: string) => void;
}

type PickerTab = 'presets' | 'initials' | 'photo';

function inferInitialTab(value: string): PickerTab {
  if (value.startsWith('initials:')) return 'initials';
  if (value.startsWith('data:image/')) return 'photo';
  return 'presets';
}

async function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível processar a imagem neste navegador.'));
          return;
        }

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  value,
  color,
  playerName,
  onChange,
}) => {
  const [tab, setTab] = useState<PickerTab>(() => inferInitialTab(value));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const initialsInputId = useId();

  const currentInitials = value.startsWith('initials:')
    ? value.slice('initials:'.length)
    : deriveInitials(playerName);

  const activePresetLabel =
    AVATAR_PRESETS.find((preset) => preset.id === value)?.label ??
    (value.startsWith('initials:')
      ? 'Monograma com iniciais'
      : value.startsWith('data:image/')
        ? 'Foto local'
        : 'Emblema');

  const handleSelectTab = (nextTab: PickerTab) => {
    setTab(nextTab);
    setUploadError(null);
    if (nextTab === 'initials' && !value.startsWith('initials:')) {
      onChange(`initials:${deriveInitials(playerName)}`);
    } else if (nextTab === 'presets' && (value.startsWith('initials:') || value.startsWith('data:image/'))) {
      onChange('crown');
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Escolha um arquivo de imagem (PNG, JPG ou WebP).');
      return;
    }

    setIsProcessing(true);
    setUploadError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao processar a foto.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <PlayerAvatar
            avatar={value}
            color={color}
            name={playerName || 'Jogador'}
            size="lg"
          />
          <div>
            <p className="text-base font-medium text-[var(--text-primary)]">
              {activePresetLabel}
            </p>
            <p className="text-sm text-[var(--text-muted)]">
              Escolha um emblema, iniciais ou foto do computador
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Tipo de avatar"
          className="inline-flex rounded-lg bg-[var(--bg-table)] p-1 border border-white/10"
        >
          {(
            [
              { id: 'presets', label: 'Emblemas' },
              { id: 'initials', label: 'Iniciais' },
              { id: 'photo', label: 'Foto local' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--accent-gold)] text-[#0C1A1E]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'presets' && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {AVATAR_PRESETS.map((preset) => {
            const selected = value === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(preset.id)}
                title={preset.label}
                aria-label={preset.label}
                aria-pressed={selected}
                className={`group flex flex-col items-center gap-1.5 rounded-xl p-2.5 border transition-colors duration-150 ${
                  selected
                    ? 'bg-[var(--surface-elevated)] border-[var(--accent-gold)]'
                    : 'bg-[var(--bg-table)]/70 border-white/10 hover:border-white/25 hover:bg-[var(--surface-elevated)]/70'
                }`}
              >
                <div className="w-10 h-10 flex items-center justify-center">
                  {preset.render('w-9 h-9')}
                </div>
                <span className="text-[13px] leading-tight text-[var(--text-muted)] group-hover:text-[var(--text-primary)] truncate max-w-full">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'initials' && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 rounded-xl bg-[var(--bg-table)]/70 p-4 border border-white/10">
          <div className="flex-1">
            <label
              htmlFor={initialsInputId}
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Letras do monograma (até 2 caracteres)
            </label>
            <input
              id={initialsInputId}
              type="text"
              maxLength={2}
              value={currentInitials}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').toUpperCase().slice(0, 2);
                onChange(`initials:${cleaned}`);
              }}
              placeholder={deriveInitials(playerName)}
              className="w-full max-w-[140px] rounded-lg bg-[var(--surface)] border border-white/15 px-3 py-2 text-base font-semibold uppercase tracking-wider text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
            />
          </div>
          <button
            type="button"
            onClick={() => onChange(`initials:${deriveInitials(playerName)}`)}
            className="px-3.5 py-2 rounded-lg text-sm font-medium bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-white/15 hover:border-white/30 transition-colors duration-150"
          >
            Usar iniciais do nome
          </button>
        </div>
      )}

      {tab === 'photo' && (
        <div className="rounded-xl bg-[var(--bg-table)]/70 p-4 border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              id={`${initialsInputId}-photo`}
            />
            <label
              htmlFor={`${initialsInputId}-photo`}
              className="inline-flex items-center gap-2 cursor-pointer rounded-lg bg-[var(--surface-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] border border-white/15 hover:border-[var(--accent-gold)] transition-colors duration-150"
            >
              <Upload className="w-4 h-4 text-[var(--accent-gold)]" />
              {isProcessing ? 'Processando imagem...' : 'Selecionar imagem do dispositivo'}
            </label>
            <span className="text-sm text-[var(--text-muted)]">
              Redimensionada automaticamente para 128×128 px offline
            </span>
          </div>
          {uploadError && (
            <p role="alert" className="text-sm text-[#F87171]">
              {uploadError}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
