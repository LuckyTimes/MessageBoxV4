import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  appearanceKey,
  defaultAppearance,
  parseAppearance,
  readAppearance,
  type Appearance,
} from './appearance';
interface ThemeContextValue {
  appearance: Appearance;
  change: (value: unknown) => void;
  fixed: boolean;
}
export const ThemeContext = createContext<ThemeContextValue | null>(null);
export function ThemeProvider({
  mode,
  children,
}: {
  mode: 'cabinet' | 'full-frame' | 'dialog';
  children: ReactNode;
}): React.JSX.Element {
  const parent = useContext(ThemeContext);
  const fixed = mode === 'dialog';
  const inherited = fixed ? null : parent;
  const [selected, setSelected] = useState(() =>
    fixed || inherited ? defaultAppearance : readAppearance(),
  );
  function change(value: unknown): void {
    if (fixed) return;
    const next = parseAppearance(value);
    setSelected(next);
    try {
      localStorage.setItem(appearanceKey, JSON.stringify(next));
    } catch {
      /* Keep the current in-memory preference when storage is unavailable. */
    }
  }
  const value = inherited ?? { appearance: fixed ? defaultAppearance : selected, change, fixed };
  const { appearance } = value;
  return (
    <ThemeContext value={value}>
      <div data-mb-theme={appearance.theme} data-mb-accent={appearance.accent}>
        {children}
      </div>
    </ThemeContext>
  );
}
export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('ThemeProvider is required');
  return value;
}
