// What the tiny clay friends teach. Every one is a common, gentle exercise that needs nothing but yourself: no long
// breath-holds, and nothing that claims to treat anything.

export interface Step {
  say: string;
  seconds: number;
  /** What the breath does meanwhile. The friend swells and sinks with it. */
  breath?: 'in' | 'hold' | 'out';
  /** Count the seconds down out loud. */
  count?: boolean;
}
export interface Technique { id: string; name: string; intro: string; steps: Step[]; end: string }

const say = (words: string, seconds: number): Step => ({ say: words, seconds });
const breathe = (breath: 'in' | 'hold' | 'out', words: string, seconds: number): Step => ({ say: words, seconds, breath, count: true });
const rounds = (times: number, steps: Step[]) => Array.from({ length: times }, () => steps).flat();

export const techniques: Technique[] = [
  {
    id: 'long-out', name: 'Long breath out',
    intro: 'Breathe with me. I get bigger when you breathe in, and smaller when you let it go.',
    steps: [...rounds(6, [breathe('in', 'Breathe in through your nose', 4), breathe('out', 'Slowly let it all out', 6)])],
    end: 'A long breath out tells your body it is safe to slow down.',
  },
  {
    id: 'square', name: 'Square breathing',
    intro: 'Let’s breathe in a square. Each side is four counts. Skip the holds if they don’t feel nice.',
    steps: [...rounds(4, [breathe('in', 'Breathe in', 4), breathe('hold', 'Hold it softly', 4), breathe('out', 'Breathe out', 4), breathe('hold', 'Rest', 4)])],
    end: 'You can draw that square with a finger on your blanket, too.',
  },
  {
    id: 'senses', name: 'Five, four, three, two, one',
    intro: 'When my head is too loud, I look for what is really here. No rush.',
    steps: [
      say('Find 5 things you can see. Shadows count.', 16), say('Notice 4 things you can feel. The pillow, your socks…', 15),
      say('Listen for 3 sounds. Maybe the crickets.', 14), say('Notice 2 things you can smell.', 11), say('And 1 thing you can taste.', 8),
    ],
    end: 'You are here, and right now is okay.',
  },
  {
    id: 'squeeze', name: 'Squeeze and melt',
    intro: 'Let’s squish like clay. Squeeze a bit, not too hard, and then go soft.',
    steps: [
      ...[['Scrunch your toes', 'Let your feet go soft'], ['Tighten your legs', 'Let them get heavy'], ['Make two fists', 'Open your hands'],
        ['Lift your shoulders to your ears', 'Let them drop'], ['Scrunch up your whole face', 'Let it all melt']]
        .flatMap(([tight, loose]) => [breathe('in', tight!, 5), breathe('out', loose!, 8)]),
    ],
    end: 'You are a warm, heavy lump of clay now. So am I.',
  },
  {
    id: 'clouds', name: 'Put it on a cloud',
    intro: 'See those clouds? They are real, and they are all going somewhere. Let’s give them something to carry.',
    steps: [
      say('Notice a thought that keeps coming back.', 9), say('You don’t have to fix it. Just set it on a cloud.', 9), say('Watch the cloud drift away with it.', 11),
      say('Here comes another one. That’s fine. Give it a cloud too.', 11), say('Keep going, one thought, one cloud.', 18), say('The sky has plenty of room.', 9),
    ],
    end: 'The thoughts can float. You can stay right here.',
  },
  {
    id: 'count', name: 'Counting breaths',
    intro: 'I fell asleep doing this one. Count each breath out. If you lose count, just start again at one.',
    steps: [...['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'].flatMap((number): Step[] => [{ say: 'In…', seconds: 4, breath: 'in' }, { say: `${number}…`, seconds: 6, breath: 'out' }])],
    end: 'Losing count is a good sign. It means you are getting sleepy.',
  },
];

/** How long one takes, in seconds. */
export const lasts = ({ steps }: Technique) => steps.reduce((sum, { seconds }) => sum + seconds, 0);

/** Where somebody is, `seconds` into an exercise: the step, how long is left of it, and how full the lungs are, from 0 to 1. Null once it is over. */
export function stepAt({ steps }: Technique, seconds: number) {
  let from = 0;
  let full = 0;
  for (const step of steps) {
    const into = (seconds - from) / step.seconds;
    const to = step.breath === 'in' ? 1 : step.breath === 'out' ? 0 : full;
    if (into < 1) {
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, into));
      return { step, left: step.seconds - (seconds - from), breath: full + (to - full) * eased };
    }
    full = to;
    from += step.seconds;
  }
  return null;
}

export interface Friend {
  lat: number;
  lon: number;
  shape: 'cube' | 'pyramid' | 'ball' | 'bean';
  color: number;
  blanket: number;
  asleep?: boolean;
  teaches: string;
}

const [BLUE, GREEN, YELLOW, RED, PURPLE, ORANGE, PINK, TEAL] = [0x3a8bea, 0x58a947, 0xf6b92b, 0xdd5346, 0x9a59c4, 0xee8234, 0xec8fa8, 0x3fb0a5];
/** Where they live. Out in the open, clear of woods, mountains and drops. */
export const friends: Friend[] = [
  { lat: 42.2, lon: -97.5, shape: 'cube', color: BLUE, blanket: YELLOW, teaches: 'long-out' },
  { lat: 32.6, lon: -99.6, shape: 'ball', color: PURPLE, blanket: GREEN, asleep: true, teaches: 'count' },
  { lat: 48, lon: -75.5, shape: 'bean', color: PINK, blanket: BLUE, teaches: 'square' },
  { lat: 55.5, lon: -106, shape: 'pyramid', color: ORANGE, blanket: BLUE, teaches: 'clouds' },
  { lat: 71.5, lon: -40, shape: 'bean', color: RED, blanket: TEAL, asleep: true, teaches: 'squeeze' },
  { lat: -11.5, lon: -46, shape: 'cube', color: YELLOW, blanket: PURPLE, asleep: true, teaches: 'count' },
  { lat: -35.5, lon: -64.5, shape: 'pyramid', color: PINK, blanket: GREEN, teaches: 'senses' },
  { lat: 40, lon: -4.5, shape: 'bean', color: TEAL, blanket: RED, teaches: 'square' },
  { lat: 22.5, lon: 5, shape: 'ball', color: BLUE, blanket: RED, teaches: 'long-out' },
  { lat: 16, lon: 24, shape: 'pyramid', color: GREEN, blanket: PURPLE, asleep: true, teaches: 'clouds' },
  { lat: -23, lon: 22.5, shape: 'cube', color: RED, blanket: BLUE, teaches: 'squeeze' },
  { lat: 52.5, lon: 21, shape: 'ball', color: YELLOW, blanket: BLUE, teaches: 'clouds' },
  { lat: 23.5, lon: 46, shape: 'bean', color: PURPLE, blanket: ORANGE, teaches: 'senses' },
  { lat: 49, lon: 67, shape: 'cube', color: GREEN, blanket: ORANGE, asleep: true, teaches: 'count' },
  { lat: 22, lon: 79.5, shape: 'pyramid', color: BLUE, blanket: PINK, teaches: 'square' },
  { lat: 45.5, lon: 106, shape: 'ball', color: ORANGE, blanket: PURPLE, teaches: 'long-out' },
  { lat: 33, lon: 113.5, shape: 'bean', color: PINK, blanket: YELLOW, asleep: true, teaches: 'squeeze' },
  { lat: -24.5, lon: 133.5, shape: 'ball', color: TEAL, blanket: YELLOW, teaches: 'senses' },
  { lat: -80, lon: 60, shape: 'cube', color: PURPLE, blanket: RED, teaches: 'clouds' },
];
