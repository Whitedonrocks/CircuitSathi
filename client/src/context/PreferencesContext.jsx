import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'cs_prefs';

export const DEFAULT_PREFS = {
  theme: 'system', // 'system' | 'circuitsathi' | 'circuitsathi-dark' | 'pcb-emerald' | 'warm-paper'
  density: 'comfortable', // 'comfortable' | 'compact'
  fontScale: 'normal', // 'normal' | 'large'
  catalogView: 'grid', // 'grid' | 'list'
  defaultBoardSlug: 'arduino-uno-r3',
  reducedMotion: false,
};

const DARK_THEMES = new Set(['circuitsathi-dark', 'pcb-emerald']);

function loadSavedPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

function getSystemDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(loadSavedPrefs);
  const [systemDark, setSystemDark] = useState(getSystemDark);
  const [prefsOpen, setPrefsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemDark(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const resolvedTheme =
    prefs.theme === 'system'
      ? systemDark
        ? 'circuitsathi-dark'
        : 'circuitsathi'
      : prefs.theme;

  const isDark = DARK_THEMES.has(resolvedTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-density', prefs.density);
    root.setAttribute('data-font-scale', prefs.fontScale);
    if (prefs.reducedMotion) root.setAttribute('data-reduced-motion', 'true');
    else root.removeAttribute('data-reduced-motion');

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota errors
    }
  }, [prefs, resolvedTheme]);

  const updatePref = useCallback((key, value) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setPrefs((prev) => {
      const currentResolved =
        prev.theme === 'system'
          ? getSystemDark()
            ? 'circuitsathi-dark'
            : 'circuitsathi'
          : prev.theme;
      const nextTheme = DARK_THEMES.has(currentResolved) ? 'circuitsathi' : 'circuitsathi-dark';
      return { ...prev, theme: nextTheme };
    });
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFS);
  }, []);

  const value = useMemo(
    () => ({
      prefs,
      resolvedTheme,
      isDark,
      updatePref,
      toggleDarkMode,
      resetPrefs,
      prefsOpen,
      openPrefs: () => setPrefsOpen(true),
      closePrefs: () => setPrefsOpen(false),
    }),
    [prefs, resolvedTheme, isDark, updatePref, toggleDarkMode, resetPrefs, prefsOpen]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
