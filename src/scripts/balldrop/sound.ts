// Everything you can hear: the music and the firework noises, behind one mute button.
import { createMusic } from './music';
import { createPops } from './pops';

export function createSound(base: string, onChange: () => void) {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 0 });
  master.connect(context.destination);
  let parts: { music: ReturnType<typeof createMusic>; pops: ReturnType<typeof createPops> } | null = null;
  let muted = false;
  let sleep = 0;

  /** Browsers only let sound start from a tap or a key, so this is called on each of them. */
  function wake() {
    if (muted || document.hidden) return;
    clearTimeout(sleep);
    if (context.state !== 'running') void context.resume().catch(() => { /* Not allowed yet: the next tap will do. */ });
  }
  context.addEventListener('statechange', () => {
    if (context.state === 'running') {
      parts ??= { music: createMusic(context, master, base), pops: createPops(context, master) };
      master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.4);
    }
    onChange();
  });
  // Quiet while the page is out of sight, and on again from the same place.
  document.addEventListener('visibilitychange', () => { if (document.hidden) void context.suspend(); else wake(); });

  return {
    wake,
    /** Whether anything can be heard right now. */
    get on() { return !muted && context.state === 'running'; },
    mute(quiet: boolean) {
      muted = quiet;
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(quiet ? 0 : 1, context.currentTime, quiet ? 0.08 : 0.4);
      clearTimeout(sleep);
      if (quiet) sleep = window.setTimeout(() => void context.suspend(), 600);
      else wake();
      onChange();
    },
    /** `near`, from 0 to 1, is how close you are to the Adirondacks. */
    update(near: number) { if (!muted && context.state === 'running') parts?.music.update(near); },
    pop(loud: number) { if (!muted) parts?.pops.pop(loud); },
  };
}
