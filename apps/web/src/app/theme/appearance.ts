export const themes = ['warm-light-v2', 'gray', 'contrast'] as const;
export const accents = [
  'cobalt',
  'arctic',
  'pine',
  'lichen',
  'elderberry',
  'mulberry',
  'mocha',
  'cashmere',
] as const;
export interface Appearance {
  theme: (typeof themes)[number];
  accent: (typeof accents)[number];
}
export const defaultAppearance: Appearance = { theme: 'warm-light-v2', accent: 'pine' };
export const appearanceKey = 'messagebox.appearance.v1';
export function parseAppearance(value: unknown): Appearance {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return defaultAppearance;
  const theme = 'theme' in value ? themes.find((item) => item === value.theme) : undefined;
  const accent = 'accent' in value ? accents.find((item) => item === value.accent) : undefined;
  return { theme: theme ?? defaultAppearance.theme, accent: accent ?? defaultAppearance.accent };
}
export function readAppearance(): Appearance {
  try {
    const raw = localStorage.getItem(appearanceKey);
    return raw ? parseAppearance(JSON.parse(raw)) : defaultAppearance;
  } catch {
    return defaultAppearance;
  }
}
