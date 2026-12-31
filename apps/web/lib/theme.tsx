'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Theme = 'light' | 'dark';
export type Resolved = 'light' | 'dark';

const STORAGE_KEY = 'zorqen-theme';

function apply(resolved: Resolved) {
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
}

const ThemeContext = createContext<{
  theme: Theme;
  resolved: Resolved;
  setTheme: (next: Theme) => void;
} | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [resolved, setResolved] = useState<Resolved>('light');

  useEffect(() => {
    let stored: Theme = 'light';
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === 'dark') stored = 'dark';
      else stored = 'light';
    } catch {
      /* storage disabled */
    }
    setThemeState(stored);
    setResolved(stored);
    apply(stored);
  }, []);
  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    setResolved(next);
    apply(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode */
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolved, setTheme }),
    [theme, resolved, setTheme],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
