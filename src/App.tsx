import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, type AppRoute } from './components/layout';
import { useSettings, useSound } from './hooks';
import {
  GamePage,
  HistoryPage,
  HomePage,
  NewGamePage,
  PlayersPage,
  SettingsPage,
  StatsPage,
} from './pages';

function parseRouteFromLocation(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  const queryGameId = params.get('game');
  if (queryGameId) {
    return { name: 'game', gameId: queryGameId };
  }

  const rawHash = window.location.hash.replace(/^#/, '');
  const path = (rawHash || window.location.pathname || '/').replace(/\/+$/, '') || '/';

  if (path === '/new') return { name: 'new' };
  if (path === '/players') return { name: 'players' };
  if (path === '/history') return { name: 'history' };
  if (path === '/stats') return { name: 'stats' };
  if (path === '/settings') return { name: 'settings' };

  if (path.startsWith('/game/')) {
    const gameId = decodeURIComponent(path.slice('/game/'.length));
    if (gameId) return { name: 'game', gameId };
  }

  return { name: 'home' };
}

function routeToHash(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'new':
      return '#/new';
    case 'game':
      return `#/game/${encodeURIComponent(route.gameId)}`;
    case 'players':
      return '#/players';
    case 'history':
      return '#/history';
    case 'stats':
      return '#/stats';
    case 'settings':
      return '#/settings';
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());
  const { settings, saveSettings } = useSettings();

  const soundEnabled = settings?.soundEnabled ?? true;
  const soundVolume = settings?.soundVolume ?? 0.7;
  const { playClick } = useSound(soundEnabled, soundVolume);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigate = useCallback(
    (nextRoute: AppRoute) => {
      playClick();
      const targetHash = routeToHash(nextRoute);
      if (window.location.hash !== targetHash || window.location.search) {
        const cleanUrl = `${window.location.pathname}${targetHash}`;
        window.history.pushState(null, '', cleanUrl);
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [playClick]
  );

  const handleToggleSound = useCallback(() => {
    void saveSettings({ soundEnabled: !soundEnabled });
  }, [saveSettings, soundEnabled]);

  useEffect(() => {
    const win = window as unknown as {
      __LUDO_HANDLE_BACK__?: () => boolean;
    };
    win.__LUDO_HANDLE_BACK__ = () => {
      if (route.name === 'home') {
        return false;
      }
      navigate({ name: 'home' });
      return true;
    };
    return () => {
      delete win.__LUDO_HANDLE_BACK__;
    };
  }, [route.name, navigate]);

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      soundEnabled={soundEnabled}
      onToggleSound={handleToggleSound}
    >
      {route.name === 'home' && (
        <HomePage
          onNavigate={navigate}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}
      {route.name === 'new' && <NewGamePage onNavigate={navigate} />}
      {route.name === 'game' && (
        <GamePage
          key={route.gameId}
          gameId={route.gameId}
          onNavigate={navigate}
          settings={settings}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}
      {route.name === 'players' && <PlayersPage />}
      {route.name === 'history' && <HistoryPage onNavigate={navigate} />}
      {route.name === 'stats' && <StatsPage />}
      {route.name === 'settings' && <SettingsPage />}
    </AppShell>
  );
};

export default App;
