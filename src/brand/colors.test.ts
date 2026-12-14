import test from 'node:test';
import assert from 'node:assert/strict';
import { combinations, nextCombination, palette, themeTokens, validState, type ColorState } from './colors.ts';
function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0]! + .05) / (values[1]! + .05);
}
test('every cycle uses every theme and never repeats at a cycle boundary', () => {
  for (const random of [() => 0, () => .5, () => .999999, Math.random]) {
    let state: ColorState = { remaining: [], last: 0 };
    let previous: number | null = 0;
    for (let cycle = 0; cycle < 30; cycle++) {
      const seen = new Set<number>();
      for (let i = 0; i < combinations.length; i++) {
        const result = nextCombination(state, random);
        assert.notEqual(result.index, previous);
        assert.ok(!seen.has(result.index));
        seen.add(result.index);
        state = result.state;
        assert.ok(validState(state));
        previous = result.index;
      }
      assert.equal(seen.size, combinations.length);
    }
  }
});
test('all semantic tokens use only exact opaque approved colors', () => {
  const approved = new Set<string>(Object.values(palette));
  for (const theme of combinations) {
    for (const color of Object.values(themeTokens(theme))) assert.ok(approved.has(color));
    assert.ok(['black', 'white'].includes(theme.ink));
  }
});
test('every theme meets WCAG AA text contrast and 3:1 mark and divider contrast', () => {
  for (const theme of combinations) {
    for (const [foreground, background] of [[theme.ink, theme.surface], [theme.accent, theme.surface], [theme.panelInk, theme.panel], [theme.panelAccent, theme.panel]]) {
      assert.ok(contrast(palette[foreground!], palette[background!]) >= 4.5, `${theme.name}: ${foreground} on ${background}`);
    }
    for (const foreground of [theme.upper, theme.lower, theme.ink]) {
      assert.ok(contrast(palette[foreground], palette[theme.surface]) >= 3, `${theme.name}: mark/divider ${foreground}`);
    }
  }
});
test('reject corrupt stored state rather than applying an invalid theme', () => {
  for (const value of [null, {}, { last: 90, remaining: [] }, { last: 0, remaining: [0] }, { last: 0, remaining: [1, 1] }, { last: 0, remaining: [-1] }, { last: '1', remaining: [] }]) assert.equal(validState(value), false);
  assert.equal(validState({ last: 1, remaining: [0, 2] }), true);
});
