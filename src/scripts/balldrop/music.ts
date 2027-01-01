// The music: long loops cut into short pieces, so that they start quickly and never fill a phone's memory.

/** How public/balldrop/music/ is cut up: every piece has `SPARE` extra seconds of its neighbours at both ends. */
interface Loop { files: string; pieces: number; length: number }
/** The whole of it, for around a drop, and the part with no melody, for the rest of the time. */
const WHOLE: Loop = { files: '', pieces: 14, length: 288 / 14 };
const CALM: Loop = { files: 'calm-', pieces: 4, length: 24 };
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

/** Plays one loop from the top, fetching each piece in time, until it is let go. */
function play(context: AudioContext, out: AudioNode, base: string, { files, pieces, length }: Loop) {
  const level = new GainNode(context, { gain: 0 });
  level.connect(out);
  level.gain.setTargetAtTime(1, context.currentTime, 1.5);
  let piece = 0;
  let ends = 0;
  let busy = false;
  let rest = 0;
  let over = false;
  return {
    async more() {
      if (busy || performance.now() < rest || ends - context.currentTime > length * 0.7) return;
      busy = true;
      try {
        const response = await fetch(`${base}music/${files}${piece}.m4a`);
        if (!response.ok) throw new Error(`Music piece ${files}${piece}: ${response.status}`);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        if (over) return;
        // On a slow connection it picks up late rather than skipping ahead.
        const start = Math.max(ends, context.currentTime + 0.1);
        const fade = new GainNode(context, { gain: 0 });
        fade.gain.setValueAtTime(0, start);
        fade.gain.linearRampToValueAtTime(1, start + FADE);
        fade.gain.setValueAtTime(1, start + length);
        fade.gain.linearRampToValueAtTime(0, start + length + FADE);
        const source = new AudioBufferSourceNode(context, { buffer });
        source.connect(fade).connect(level);
        source.start(start, SPARE, length + FADE);
        source.onended = () => fade.disconnect();
        ends = start + length;
        piece = (piece + 1) % pieces;
      } catch {
        rest = performance.now() + 15_000;
      }
      busy = false;
    },
    /** Fades it away for good. */
    stop() {
      over = true;
      level.gain.cancelScheduledValues(context.currentTime);
      level.gain.setTargetAtTime(0, context.currentTime, 2.5);
      setTimeout(() => level.disconnect(), 20_000);
    },
  };
}

export function createMusic(context: AudioContext, out: AudioNode, base: string) {
  const level = new GainNode(context, { gain: QUIET });
  const echo = new GainNode(context, { gain: 0 });
  level.connect(out);
  level.connect(new ConvolverNode(context, { buffer: valley(context) })).connect(echo).connect(out);

  let playing: ReturnType<typeof play> | null = null;
  let loop: Loop | null = null;
  let was = 0;
  return {
    /** Call this often. `near`, from 0 to 1, is how close you are to the mountains, and `calm` leaves the melody out. */
    update(near: number, calm: boolean) {
      const wanted = calm ? CALM : WHOLE;
      if (loop !== wanted) {
        playing?.stop();
        loop = wanted;
        playing = play(context, level, base, loop);
      }
      void playing!.more();
      if (Math.abs(near - was) < 0.01 && (near || !was)) return;
      was = near;
      level.gain.setTargetAtTime(QUIET + (LOUD - QUIET) * near, context.currentTime, 0.5);
      echo.gain.setTargetAtTime(near * 1.1, context.currentTime, 0.5);
    },
  };
}
