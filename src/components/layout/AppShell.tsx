import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { LudoLogo } from '../../assets/logo';

export type AppRoute =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'game'; gameId: string }
  | { name: 'players' }
  | { name: 'history' }
  | { name: 'stats' }
  | { name: 'settings' };

export interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; key: AppRoute['name'] }> = [
  { route: { name: 'home' }, label: 'Início', key: 'home' },
  { route: { name: 'players' }, label: 'Jogadores', key: 'players' },
  { route: { name: 'history' }, label: 'Histórico', key: 'history' },
  { route: { name: 'stats' }, label: 'Estatísticas', key: 'stats' },
  { route: { name: 'settings' }, label: 'Configurações', key: 'settings' },
];

export const AppShell: React.FC<AppShellProps> = ({
  route,
  onNavigate,
  soundEnabled,
  onToggleSound,
  children,
}) => {
  if (route.name === 'home' || route.name === 'game') {
    return <div className="min-h-screen bg-[#0C1A1E] text-[#F4F1EA]">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-[#0C1A1E] text-[#F4F1EA]">
      <header className="sticky top-0 z-30 border-b border-[#1D343C] bg-[#0C1A1E]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 md:h-16 md:flex-nowrap md:py-0">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="order-1 shrink-0 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A827]"
            aria-label="Voltar para o início"
          >
            <LudoLogo size="sm" showWordmark />
          </button>

          <nav
            aria-label="Navegação principal"
            className="order-3 flex w-full flex-wrap items-center justify-center gap-1 border-t border-[#1D343C] pt-2 md:order-2 md:w-auto md:border-t-0 md:pt-0 md:gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const active = route.name === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'shrink-0 rounded-lg bg-[#182D34] px-2.5 py-1.5 text-sm font-semibold text-[#E4A827] transition-colors sm:px-3'
                      : 'shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#A5B8BE] transition-colors hover:bg-[#122329] hover:text-[#F4F1EA] sm:px-3'
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Silenciar sons' : 'Ativar sons'}
              title={soundEnabled ? 'Som ativado' : 'Som silenciado'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#243E47] bg-[#122329] text-[#A5B8BE] transition-colors hover:bg-[#182D34] hover:text-[#F4F1EA]"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#E4A827]" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
};
