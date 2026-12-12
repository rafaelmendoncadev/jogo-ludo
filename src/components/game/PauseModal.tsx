import React, { useEffect, useState } from 'react';
import { Home, Play, RotateCcw, TriangleAlert } from 'lucide-react';

export interface PauseModalProps {
  isOpen: boolean;
  isBusy?: boolean;
  confirmExitGame?: boolean;
  onResume: () => void;
  onRestart: () => Promise<void> | void;
  onSaveAndExit: () => void;
  onAbandon: () => Promise<void> | void;
}

type ConfirmAction = null | 'restart' | 'abandon' | 'exit';

export const PauseModal: React.FC<PauseModalProps> = ({
  isOpen,
  isBusy = false,
  confirmExitGame = true,
  onResume,
  onRestart,
  onSaveAndExit,
  onAbandon,
}) => {
  const [confirmStep, setConfirmStep] = useState<ConfirmAction>(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmStep(null);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        if (confirmStep) {
          setConfirmStep(null);
        } else {
          onResume();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isBusy, confirmStep, onResume]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[var(--surface)] p-6 shadow-2xl">
        <h2
          id="pause-modal-title"
          className="font-display text-2xl font-bold text-[var(--text-primary)]"
        >
          Partida pausada
        </h2>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          Seu progresso fica salvo automaticamente no banco local.
        </p>

        {confirmStep === null && (
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-gold)] px-4 py-3 text-base font-semibold text-[#0C1A1E] hover:brightness-105 transition-transform duration-150 active:scale-[0.99] disabled:opacity-60"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Continuar
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmStep('restart')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-white/30 transition-colors duration-150 disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reiniciar partida
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                if (confirmExitGame) {
                  setConfirmStep('exit');
                } else {
                  onSaveAndExit();
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-white/30 transition-colors duration-150 disabled:opacity-60"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Salvar e sair ao menu
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmStep('abandon')}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D6323C]/40 bg-[#2A1317] px-4 py-2.5 text-sm font-medium text-[#FCA5A5] hover:border-[#D6323C] transition-colors duration-150 disabled:opacity-60"
            >
              <TriangleAlert className="h-4 w-4" aria-hidden="true" />
              Abandonar partida
            </button>
          </div>
        )}

        {confirmStep === 'restart' && (
          <div className="mt-6 space-y-4 rounded-xl border border-white/10 bg-[var(--bg-table)] p-4">
            <p className="text-sm text-[var(--text-primary)]">
              Reiniciar esta partida do zero? Todas as peças voltam para a base e o histórico atual será limpo.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmStep(null)}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await onRestart();
                  setConfirmStep(null);
                }}
                className="rounded-lg bg-[var(--accent-gold)] px-4 py-2 text-sm font-semibold text-[#0C1A1E] hover:brightness-105 disabled:opacity-60"
              >
                Confirmar reinício
              </button>
            </div>
          </div>
        )}

        {confirmStep === 'exit' && (
          <div className="mt-6 space-y-4 rounded-xl border border-white/10 bg-[var(--bg-table)] p-4">
            <p className="text-sm text-[var(--text-primary)]">
              Sair para o menu inicial? Você poderá continuar esta partida a qualquer momento.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmStep(null)}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onSaveAndExit}
                className="rounded-lg bg-[var(--accent-gold)] px-4 py-2 text-sm font-semibold text-[#0C1A1E] hover:brightness-105 disabled:opacity-60"
              >
                Salvar e sair
              </button>
            </div>
          </div>
        )}

        {confirmStep === 'abandon' && (
          <div className="mt-6 space-y-4 rounded-xl border border-[#D6323C]/40 bg-[#241215] p-4">
            <p className="text-sm text-[var(--text-primary)]">
              Tem certeza que deseja abandonar esta partida? Ela será marcada como abandonada no histórico.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmStep(null)}
                className="rounded-lg border border-white/15 px-3.5 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors duration-150"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onAbandon}
                className="rounded-lg bg-[#D6323C] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                Confirmar abandono
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
