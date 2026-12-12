import React, { useEffect, useState } from 'react';
import {
  Play,
  Plus,
  Users,
  History,
  BarChart3,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { LudoLogo } from '../assets/logo';
import type { GameSummary } from '../types';
import { PLAYER_COLOR_HEX } from '../types';
import type { AppRoute } from '../components/layout';
import { GAME_MODE_LABELS } from '../components/layout/formatters';

export interface HomePageProps {
  onNavigate: (route: AppRoute) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  soundEnabled,
  onToggleSound,
}) => {
  const [activeGame, setActiveGame] = useState<GameSummary | null>(null);
  const [loadingActive, setLoadingActive] = useState(true);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getActiveGame()
      .then((summary) => {
        if (!cancelled) {
          setActiveGame(summary);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveGame(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingActive(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const secondaryActions: Array<{
    label: string;
    description: string;
    route: AppRoute;
    icon: React.ReactNode;
  }> = [
    {
      label: 'Jogadores',
      description: 'Perfis e avatares salvos',
      route: { name: 'players' },
      icon: <Users className="h-5 w-5 text-[#E4A827]" />,
    },
    {
      label: 'Histórico',
      description: 'Partidas e jogadas registradas',
      route: { name: 'history' },
      icon: <History className="h-5 w-5 text-[#E4A827]" />,
    },
    {
      label: 'Estatísticas',
      description: 'Ranking, capturas e sequências',
      route: { name: 'stats' },
      icon: <BarChart3 className="h-5 w-5 text-[#E4A827]" />,
    },
    {
      label: 'Configurações',
      description: 'Som, regras e backup SQLite',
      route: { name: 'settings' },
      icon: <Settings className="h-5 w-5 text-[#E4A827]" />,
    },
  ];

  const activeSummary = activeGame;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#0C1A1E] px-4 py-10 sm:px-6">
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
          title={soundEnabled ? 'Som ativado' : 'Som silenciado'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#243E47] bg-[#122329] text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
        >
          {soundEnabled ? (
            <Volume2 className="h-5 w-5 text-[#E4A827]" />
          ) : (
            <VolumeX className="h-5 w-5" />
          )}
        </button>
      </div>

      <div className="w-full max-w-2xl rounded-3xl border border-[#223B43] bg-[#122329] p-6 shadow-2xl sm:p-10">
        <div className="flex flex-col items-center text-center">
          <LudoLogo size="lg" showWordmark={false} />
          <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-[#F4F1EA] sm:text-5xl">
            Ludo Clube
          </h1>
          <p className="mt-2.5 max-w-md text-base text-[#A5B8BE] sm:text-lg">
            Tabuleiro clássico para partidas locais e contra o computador.
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'new' })}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#E4A827] px-6 py-4 text-base font-bold text-[#0C1A1E] shadow-lg transition-colors hover:bg-[#EEB63B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A827] focus-visible:ring-offset-2 focus-visible:ring-offset-[#122329]"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
            <span>Novo jogo</span>
          </button>

          {!loadingActive && activeSummary && (
            <button
              type="button"
              onClick={() =>
                onNavigate({ name: 'game', gameId: activeSummary.id })
              }
              className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[#2B4A54] bg-[#182D34] px-5 py-3.5 text-left transition-colors hover:border-[#E4A827]/70 hover:bg-[#1E3740]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-base font-semibold text-[#F4F1EA]">
                  <Play className="h-4 w-4 shrink-0 fill-[#E4A827] text-[#E4A827]" />
                  <span>Continuar partida</span>
                  <span className="tabular-nums text-sm font-medium text-[#E4A827]">
                    Turno {activeSummary.turnNumber}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#A5B8BE]">
                  <span>{GAME_MODE_LABELS[activeSummary.mode]}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {activeSummary.players.map((player) => (
                      <span
                        key={player.id}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: PLAYER_COLOR_HEX[player.color],
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className={
                            player.color === activeSummary.currentTurnColor
                              ? 'font-semibold text-[#F4F1EA]'
                              : ''
                          }
                        >
                          {player.name}
                        </span>
                      </span>
                    ))}
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-sm font-semibold text-[#E4A827]">
                Retomar
              </span>
            </button>
          )}
        </div>

        <div className="mt-8 border-t border-[#1F3740] pt-6">
          <nav
            aria-label="Menu do clube"
            className="grid grid-cols-1 divide-y divide-[#1F3740] sm:grid-cols-2 sm:divide-y-0 sm:gap-2"
          >
            {secondaryActions.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.route)}
                className="flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition-colors hover:bg-[#182D34]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#182D34]">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-base font-semibold text-[#F4F1EA]">
                    {item.label}
                  </div>
                  <div className="text-sm text-[#A5B8BE]">
                    {item.description}
                  </div>
                </div>
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
};
