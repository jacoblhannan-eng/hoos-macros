import { useCallback, useEffect, useState } from 'react';
import { loadSettings, onSettingsChanged, saveSettings, DEFAULT_SETTINGS } from '../shared/settings/store';
import type { Settings } from '../shared/settings/schema';

export function useSettings(): [Settings, (patch: Partial<Settings>) => void, boolean] {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void loadSettings().then((v) => { setS(v); setReady(true); });
    return onSettingsChanged(setS);
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    setS((cur) => ({ ...cur, ...patch }));
    void saveSettings(patch);
  }, []);
  return [s, update, ready];
}
