// Real fireworks, recorded on a New Year's Eve: stretches of one short recording, overlapped in a different order each time.
import { valley } from './music';

const LONG = 13.7;
const FADE = 0.7;
// Soft, as if from across the valley, under the music rather than over it.
const SOFT = 0.2;

export function createBooms(context: AudioContext, out: AudioNode, base: string) {
  const level = new GainNode(context, { gain: 0 });
  // Mostly echo and a little dull, which is what makes them far away. The limiter keeps any one of them from jumping out.
  const limit = new DynamicsCompressorNode(context, { threshold: -22, knee: 8, ratio: 8, attack: 0.002, release: 0.3 });
  const far = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2600, Q: 0.3 });
  level.connect(far);
  far.connect(new GainNode(context, { gain: 0.7 })).connect(limit);
  far.connect(new ConvolverNode(context, { buffer: valley(context, 5) })).connect(new GainNode(context, { gain: 0.8 })).connect(limit);
  limit.connect(new GainNode(context, { gain: 0.34 })).connect(out);
  let recording: AudioBuffer | null = null;
  fetch(`${base}booms.m4a`).then(response => { if (!response.ok) throw new Error(String(response.status)); return response.arrayBuffer(); })
    .then(data => context.decodeAudioData(data)).then(buffer => { recording = buffer; }, () => { /* The fireworks stay silent. */ });

  let ends = 0;
  let was = 0;
  return {
    /** Call this often. `cheer`, from 0 to 1, is how much of a show is going on. */
    update(cheer: number) {
      if (cheer !== was) {
        was = cheer;
        level.gain.setTargetAtTime(SOFT * cheer, context.currentTime, cheer ? 0.15 : 1.4);
      }
      if (!cheer || !recording || ends - context.currentTime > 1.5) return;
      const start = Math.max(ends - FADE, context.currentTime + 0.05);
      const length = 5 + Math.random() * 3;
      const fade = new GainNode(context, { gain: 0 });
      fade.gain.setValueAtTime(0, start);
      fade.gain.linearRampToValueAtTime(1, start + (ends > context.currentTime ? FADE : 0.05));
      fade.gain.setValueAtTime(1, start + length - FADE);
      fade.gain.linearRampToValueAtTime(0, start + length);
      const source = new AudioBufferSourceNode(context, { buffer: recording });
      source.connect(fade).connect(level);
      source.start(start, Math.random() * (LONG - length - 0.1), length);
      source.onended = () => fade.disconnect();
      ends = start + length;
    },
  };
}
