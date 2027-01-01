// Everything you can hear, behind one mute button.
import { createBooms } from './booms';
import { createMusic } from './music';

export function createSound(base: string, onChange: () => void) {
  const context = new AudioContext();
  const master = new GainNode(context, { gain: 0 });
  master.connect(context.destination);
  let music: ReturnType<typeof createMusic> | null = null;
  let booms: ReturnType<typeof createBooms> | null = null;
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
      music ??= createMusic(context, master, base);
      booms ??= createBooms(context, master, base);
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
    /** From 0 to 1, `near` is how close you are to the Adirondacks and `cheer` how much of a fireworks show is on. `calm` leaves the melody out. */
    update(near: number, cheer: number, calm: boolean) {
      if (muted || context.state !== 'running') return;
      music?.update(near, calm);
      booms?.update(cheer);
    },
  };
}
