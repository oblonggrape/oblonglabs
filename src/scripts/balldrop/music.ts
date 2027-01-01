// The music: one long loop cut into short pieces, so that it starts quickly and never fills a phone's memory.

/** How public/balldrop/music/ is cut up: every piece has `spare` extra seconds of its neighbours at both ends. */
export const PIECES: number = 14;
const LENGTH = 288 / 14;
const SPARE = 0.25;
const FADE = 0.03;
// How loud it is out in the world, and right up by the Adirondacks.
const QUIET = 0.2;
const LOUD = 0.7;

/** The sound of a wide valley: noise that dies away, duller as it goes. */
export function valley(context: AudioContext, seconds = 4.5) {
  const buffer = context.createBuffer(2, Math.floor(context.sampleRate * seconds), context.sampleRate);
  for (let side = 0; side < 2; side++) {
    const out = buffer.getChannelData(side);
    let smooth = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.5 - 0.42 * t);
      // A moment before the first echo comes back.
      out[i] = smooth * Math.min(1, i / (context.sampleRate * 0.04)) * Math.exp(-t * 6.5) * (1 - t);
    }
  }
  return buffer;
}

export function createMusic(context: AudioContext, out: AudioNode, base: string) {
  const level = new GainNode(context, { gain: QUIET });
  const echo = new GainNode(context, { gain: 0 });
  level.connect(out);
  level.connect(new ConvolverNode(context, { buffer: valley(context) })).connect(echo).connect(out);

  let piece = 0;
  let ends = 0;
  let busy = false;
  let rest = 0;
  async function more() {
    if (busy || performance.now() < rest || ends - context.currentTime > LENGTH * 0.7) return;
    busy = true;
    try {
      const response = await fetch(`${base}music/${piece}.m4a`);
      if (!response.ok) throw new Error(`Music piece ${piece}: ${response.status}`);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      // On a slow connection it picks up late rather than skipping ahead.
      const start = Math.max(ends, context.currentTime + 0.1);
      const fade = new GainNode(context, { gain: 0 });
      fade.gain.setValueAtTime(0, start);
      fade.gain.linearRampToValueAtTime(1, start + FADE);
      fade.gain.setValueAtTime(1, start + LENGTH);
      fade.gain.linearRampToValueAtTime(0, start + LENGTH + FADE);
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(fade).connect(level);
      source.start(start, SPARE, LENGTH + FADE);
      source.onended = () => fade.disconnect();
      ends = start + LENGTH;
      piece = (piece + 1) % PIECES;
    } catch {
      rest = performance.now() + 15_000;
    }
    busy = false;
  }

  let was = 0;
  return {
    /** Call this often: it fetches the next piece in time. `near`, from 0 to 1, is how close you are to the mountains. */
    update(near: number) {
      void more();
      if (Math.abs(near - was) < 0.01 && (near || !was)) return;
      was = near;
      level.gain.setTargetAtTime(QUIET + (LOUD - QUIET) * near, context.currentTime, 0.5);
      echo.gain.setTargetAtTime(near * 1.1, context.currentTime, 0.5);
    },
  };
}
