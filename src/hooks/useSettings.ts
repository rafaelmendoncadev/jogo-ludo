import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { AppSettings, UpdateSettingsInput } from '../types/index';

export interface UseSettingsResult {
  settings: AppSettings | null;
  loading: boolean;
  error: string | null;
  refreshSettings: () => Promise<AppSettings | null>;
  saveSettings: (patch: UpdateSettingsInput) => Promise<AppSettings>;
}

export function useSettings(): UseSettingsResult {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshSettings = useCallback(async (): Promise<AppSettings | null> => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getSettings();
      setSettings(data);
      return data;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível carregar as configurações.';
      setError(message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const saveSettings = useCallback(
    async (patch: UpdateSettingsInput): Promise<AppSettings> => {
      setError(null);
      try {
        const updated = await apiClient.updateSettings(patch);
        setSettings(updated);
        return updated;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Não foi possível salvar as configurações.';
        setError(message);
        throw err;
      }
    },
    [],
  );

  return {
    settings,
    loading,
    error,
    refreshSettings,
    saveSettings,
  };
}
