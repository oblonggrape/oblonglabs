// Little firework noises, worked out on the spot rather than downloaded: a soft thump, a puff, and a few crackles.

/** One firework, as sound samples from -1 to 1. */
export function popSamples(rate: number, random = Math.random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(rate * 1.15));
  // Not too deep, or a phone's speaker leaves it out.
  const deep = 150 + random() * 110;
  const soft = 0.05 + random() * 0.05;
  let turn = 0;
  let puff = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    turn += (70 + deep * Math.exp(-t * 20)) / rate * Math.PI * 2;
    puff += (random() * 2 - 1 - puff) * soft;
    const swell = 1 - Math.exp(-t * 350);
    out[i] = swell * (Math.sin(turn) * 0.6 * Math.exp(-t * 15) + puff * 1.5 * Math.exp(-t * 11));
  }
  // The crackles come a moment later, thinning out.
  for (let n = 6 + Math.floor(random() * 9); n > 0; n--) {
    const start = Math.floor((0.13 + random() ** 1.5 * 0.85) * rate);
    const loud = (0.18 + random() * 0.26) * (1.15 - start / out.length);
    const fade = 300 + random() * 500;
    let before = 0;
    for (let i = 0; i < rate * 0.02 && start + i < out.length; i++) {
      const hiss = random() * 2 - 1;
      out[start + i]! += (hiss - before) * loud * Math.exp(-i / rate * fade);
      before = hiss;
    }
  }
  const peak = out.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  // Never a click at the very end.
  return out.map((v, i) => v / peak * 0.9 * Math.min(1, (out.length - i) / (rate * 0.03)));
}

export function createPops(context: AudioContext, out: AudioNode) {
  // Evens out a sky full of them, and keeps them down with the music.
  const level = new DynamicsCompressorNode(context, { threshold: -20, ratio: 8 });
  level.connect(new GainNode(context, { gain: 0.5 })).connect(out);
  const kinds = Array.from({ length: 6 }, () => {
    const samples = popSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  });
  let last = -Infinity;
  return {
    /** `loud` runs from 0 to 1. */
    pop(loud: number) {
      if (context.state !== 'running' || document.hidden) return;
      const since = context.currentTime - last;
      if (since < 0.1) return;
      last = context.currentTime;
      const source = new AudioBufferSourceNode(context, { buffer: kinds[Math.floor(Math.random() * kinds.length)]!, playbackRate: 0.85 + Math.random() * 0.45 });
      // Each is softer when they come thick and fast.
      source.connect(new GainNode(context, { gain: 0.42 * loud * (since < 0.35 ? 0.55 : 1) })).connect(level);
      source.start();
    },
  };
}
