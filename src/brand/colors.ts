export const palette = {
  black: '#000000', white: '#FFFFFF', water: '#1976D2', vegetation: '#388E3C',
  soil: '#795548', sunlight: '#FBC02D', flowers: '#C62828', wildflowers: '#7B1FA2',
} as const;
type Color = keyof typeof palette;
interface Theme {
  name: string; surface: Color; ink: Color; accent: Color; upper: Color; lower: Color;
  panel: Color; panelInk: Color; panelAccent: Color;
}
// Explicitly reviewed role assignments; do not generate arbitrary color mixtures.
export const combinations: readonly Theme[] = [
  { name: 'Paper', surface: 'white', ink: 'black', accent: 'water', upper: 'water', lower: 'vegetation', panel: 'black', panelInk: 'white', panelAccent: 'sunlight' },
  { name: 'Night', surface: 'black', ink: 'white', accent: 'sunlight', upper: 'sunlight', lower: 'white', panel: 'white', panelInk: 'black', panelAccent: 'wildflowers' },
  { name: 'Water', surface: 'water', ink: 'white', accent: 'white', upper: 'white', lower: 'black', panel: 'black', panelInk: 'white', panelAccent: 'sunlight' },
  { name: 'Vegetation', surface: 'vegetation', ink: 'black', accent: 'black', upper: 'black', lower: 'white', panel: 'black', panelInk: 'white', panelAccent: 'sunlight' },
  { name: 'Soil', surface: 'soil', ink: 'white', accent: 'white', upper: 'white', lower: 'sunlight', panel: 'white', panelInk: 'black', panelAccent: 'soil' },
  { name: 'Sunlight', surface: 'sunlight', ink: 'black', accent: 'wildflowers', upper: 'black', lower: 'wildflowers', panel: 'wildflowers', panelInk: 'white', panelAccent: 'white' },
  { name: 'Flowers', surface: 'flowers', ink: 'white', accent: 'white', upper: 'white', lower: 'sunlight', panel: 'white', panelInk: 'black', panelAccent: 'flowers' },
  { name: 'Wildflowers', surface: 'wildflowers', ink: 'white', accent: 'sunlight', upper: 'white', lower: 'sunlight', panel: 'sunlight', panelInk: 'black', panelAccent: 'wildflowers' },
];
export const storageKey = 'oblong-theme-v2';
export interface ColorState { remaining: number[]; last: number | null }
export function validState(value: unknown): value is ColorState {
  if (!value || typeof value !== 'object' || !('remaining' in value) || !('last' in value)) return false;
  const state = value as ColorState;
  return Array.isArray(state.remaining) && state.remaining.length <= combinations.length &&
    new Set(state.remaining).size === state.remaining.length &&
    state.remaining.every(i => Number.isInteger(i) && i >= 0 && i < combinations.length && i !== state.last) &&
    (state.last === null || (Number.isInteger(state.last) && state.last >= 0 && state.last < combinations.length));
}
export function themeTokens(theme: Theme): Record<string, string> {
  return Object.fromEntries(Object.entries({
    surface: theme.surface, ink: theme.ink, accent: theme.accent, divider: theme.ink,
    'panel-surface': theme.panel, 'panel-ink': theme.panelInk, 'panel-accent': theme.panelAccent,
    'oblong-upper': theme.upper, 'oblong-lower': theme.lower,
  }).map(([role, color]) => [`--${role}`, palette[color]]));
}
export function nextCombination(state: ColorState, random = Math.random): { index: number; state: ColorState } {
  let remaining = [...state.remaining];
  if (!remaining.length) {
    remaining = combinations.map((_, i) => i);
    for (let i = remaining.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [remaining[i], remaining[j]] = [remaining[j]!, remaining[i]!];
    }
    if (remaining[remaining.length - 1] === state.last) {
      [remaining[0], remaining[remaining.length - 1]] = [remaining[remaining.length - 1]!, remaining[0]!];
    }
  }
  const index = remaining.pop()!;
  return { index, state: { remaining, last: index } };
}
