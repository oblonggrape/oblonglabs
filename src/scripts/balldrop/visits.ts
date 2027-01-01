// When something rare turns up. It goes by the clock, so everyone looking at the same place sees the same thing.

/** A number from 0 to 1 that looks picked at random, and is always the same for the same two. */
function chance(a: number, b: number) {
  const x = Math.sin(a * 127.1 + (b % 9973) * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** How rarely: at most one visit in this many seconds, how long it lasts, and how likely it is to happen at all. */
export interface Rarity { every: number; lasts: number; odds: number }

/** How far through its visit number `index` is, from 0 to 1, with a number of its own to vary it by. Null while it is away. */
export function visit(index: number, seconds: number, { every, lasts, odds }: Rarity): { share: number; seed: number } | null {
  const turns = seconds / every + chance(index, 1);
  const turn = Math.floor(turns);
  if (chance(index + 0.5, turn) > odds) return null;
  const share = ((turns - turn) * every - chance(index, turn) * (every - lasts)) / lasts;
  return share >= 0 && share < 1 ? { share, seed: chance(index + 0.25, turn) } : null;
}
