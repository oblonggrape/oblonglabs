// What the tiny clay friends teach. Every one is a common, gentle exercise that needs nothing but yourself, and nothing
// here claims to treat anything.

/** What is acted out meanwhile: a belly going up and down, animals hopping over a fence, or numbers on the back of your eyelids. */
export type Show = 'belly' | 'flock' | 'eyelids';
export interface Step {
  /** `{one}` and `{many}` stand for the animals of wherever you are. */
  say: string;
  seconds: number;
  /** What the breath does meanwhile. The friend swells and sinks with it. */
  breath?: 'in' | 'hold' | 'out';
  /** Count the seconds down out loud. */
  count?: boolean;
  /** How many go by meanwhile, and whether they are counted. */
  passing?: number;
  numbered?: boolean;
  /** Whether your eyes are open at the end of it. They stay as they were otherwise. */
  eyes?: 'open' | 'closed';
}
export interface Technique { id: string; name: string; intro: string; steps: Step[]; end: string; show?: Show }

const say = (words: string, seconds: number, more: Partial<Step> = {}): Step => ({ say: words, seconds, ...more });
const breathe = (breath: 'in' | 'hold' | 'out', words: string, seconds: number): Step => ({ say: words, seconds, breath, count: true });
const rounds = (times: number, steps: Step[]) => Array.from({ length: times }, () => steps).flat();
const NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export const techniques: Technique[] = [
  {
    id: '4-7-8', name: '4-7-8 breathing',
    intro: 'Breathe with me: in for 4, hold for 7, out for 8. If the hold feels too long, just count a little faster.',
    steps: rounds(4, [breathe('in', 'Breathe in through your nose', 4), breathe('hold', 'Hold it, nice and soft', 7), breathe('out', 'Let it all whoosh out of your mouth', 8)]),
    end: 'Four rounds is plenty. Now just breathe however you like.',
  },
  {
    id: 'belly', name: 'Belly breathing', show: 'belly',
    intro: 'Lie back with me. We’ll give a tiny {one} a ride, just by breathing.',
    steps: [
      say('One hand on your chest, one on your belly. Only the belly moves.', 7),
      ...rounds(3, [breathe('in', 'In through your nose. Up goes the {one}', 4), breathe('out', 'Out slowly. Down it comes', 6)]),
      ...rounds(3, [breathe('in', 'Fill your belly, low and round', 4), breathe('out', 'Let it sink, soft as clay', 6)]),
    ],
    end: 'Your belly can keep doing that all night, all by itself.',
  },
  {
    id: 'count', name: 'Counting {many}', show: 'flock',
    intro: 'The {many} around here love to hop. Let’s count them, nice and slow.',
    steps: [
      say('Here they come…', 4),
      ...NUMBERS.map((number, i) => say(`${number} ${i ? '{many}' : '{one}'}…`, 5 + Math.floor(i / 3) * 0.5, { passing: 1, numbered: true })),
      say('Now close your eyes and keep counting. They’ll keep hopping.', 12, { passing: 2 }),
    ],
    end: 'If you lost count, good. That means you’re getting sleepy.',
  },
  {
    id: 'eyelids', name: 'Numbers behind your eyes', show: 'eyelids',
    intro: 'Let’s look at the back of our eyelids. A number comes up, a little {one} hops over it, and it melts away.',
    steps: [
      say('Let your eyes get heavy…', 6, { eyes: 'closed' }),
      ...NUMBERS.map(number => say(`${number}…`, 6, { passing: 1, numbered: true })),
      say('Now close your own eyes, and let the next number come.', 14),
    ],
    end: 'Close your eyes again whenever you like. The numbers will be there.',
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
];

/** How long one takes, in seconds. */
export const lasts = ({ steps }: Technique) => steps.reduce((sum, { seconds }) => sum + seconds, 0);

/**
 * Where somebody is, `seconds` into an exercise: the step, how long is left of it, how full the lungs are and how far
 * the eyes are closed, both from 0 to 1, and how many have gone by, in parts. Null once it is over.
 */
export function stepAt({ steps }: Technique, seconds: number) {
  let from = 0;
  let full = 0;
  let shut = 0;
  let passed = 0;
  for (const step of steps) {
    const into = (seconds - from) / step.seconds;
    const to = step.breath === 'in' ? 1 : step.breath === 'out' ? 0 : full;
    const lids = step.eyes ? Number(step.eyes === 'closed') : shut;
    if (into < 1) {
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, into));
      return { step, left: step.seconds - (seconds - from), breath: full + (to - full) * eased, lids: shut + (lids - shut) * eased, passed: passed + (step.passing ?? 0) * Math.max(0, into) };
    }
    full = to;
    shut = lids;
    passed += step.passing ?? 0;
    from += step.seconds;
  }
  return null;
}

/** What a friend acts out at a moment of an exercise: see `stepAt`. */
export interface Act { show?: Show; breath: number; lids: number; passed: number; numbered: boolean }

/** Who hops by, and what one and several are called. */
export const animals = {
  sheep: ['sheep', 'sheep'], deer: ['deer', 'deer'], moose: ['moose', 'moose'], reindeer: ['reindeer', 'reindeer'], camel: ['camel', 'camels'],
  llama: ['llama', 'llamas'], kangaroo: ['kangaroo', 'kangaroos'], penguin: ['penguin', 'penguins'], capybara: ['capybara', 'capybaras'], antelope: ['antelope', 'antelopes'],
} as const;
export type Animal = keyof typeof animals;
/** Fills in the animals of a place. */
export const worded = (text: string, animal: Animal) => text.replaceAll('{one}', animals[animal][0]).replaceAll('{many}', animals[animal][1]);

export interface Friend {
  lat: number;
  lon: number;
  shape: 'cube' | 'pyramid' | 'ball' | 'bean';
  color: number;
  blanket: number;
  asleep?: boolean;
  teaches: string;
  /** The animals that live around there. */
  near: Animal;
}

const [BLUE, GREEN, YELLOW, RED, PURPLE, ORANGE, PINK, TEAL] = [0x3a8bea, 0x58a947, 0xf6b92b, 0xdd5346, 0x9a59c4, 0xee8234, 0xec8fa8, 0x3fb0a5];
/** Where they live. Out in the open, clear of woods, mountains and drops. */
export const friends: Friend[] = [
  { lat: 42.2, lon: -97.5, shape: 'cube', color: BLUE, blanket: YELLOW, teaches: 'belly', near: 'deer' },
  { lat: 32.6, lon: -99.6, shape: 'ball', color: PURPLE, blanket: GREEN, asleep: true, teaches: 'eyelids', near: 'deer' },
  { lat: 48, lon: -75.5, shape: 'bean', color: PINK, blanket: BLUE, teaches: '4-7-8', near: 'moose' },
  { lat: 51.5, lon: -101.5, shape: 'pyramid', color: ORANGE, blanket: BLUE, teaches: 'count', near: 'moose' },
  { lat: 71.5, lon: -40, shape: 'bean', color: RED, blanket: TEAL, asleep: true, teaches: 'squeeze', near: 'reindeer' },
  { lat: -9.5, lon: -40.5, shape: 'cube', color: YELLOW, blanket: PURPLE, asleep: true, teaches: 'eyelids', near: 'capybara' },
  { lat: -35.5, lon: -64.5, shape: 'pyramid', color: PINK, blanket: GREEN, teaches: 'senses', near: 'llama' },
  { lat: 40, lon: -4.5, shape: 'bean', color: TEAL, blanket: RED, teaches: 'count', near: 'sheep' },
  { lat: 22.5, lon: 5, shape: 'ball', color: BLUE, blanket: RED, teaches: 'count', near: 'camel' },
  { lat: 16, lon: 24, shape: 'pyramid', color: GREEN, blanket: PURPLE, asleep: true, teaches: 'clouds', near: 'camel' },
  { lat: -23, lon: 22.5, shape: 'cube', color: RED, blanket: BLUE, teaches: 'squeeze', near: 'antelope' },
  { lat: 54, lon: 25, shape: 'ball', color: YELLOW, blanket: BLUE, teaches: '4-7-8', near: 'deer' },
  { lat: 23.5, lon: 46, shape: 'bean', color: PURPLE, blanket: ORANGE, teaches: 'senses', near: 'camel' },
  { lat: 49, lon: 67, shape: 'cube', color: GREEN, blanket: ORANGE, asleep: true, teaches: 'eyelids', near: 'sheep' },
  { lat: 19.5, lon: 76, shape: 'pyramid', color: BLUE, blanket: PINK, teaches: 'belly', near: 'deer' },
  { lat: 45.5, lon: 106, shape: 'ball', color: ORANGE, blanket: PURPLE, teaches: '4-7-8', near: 'sheep' },
  { lat: 34.5, lon: 113.5, shape: 'bean', color: PINK, blanket: YELLOW, asleep: true, teaches: 'eyelids', near: 'deer' },
  { lat: -24.5, lon: 133.5, shape: 'ball', color: TEAL, blanket: YELLOW, teaches: 'belly', near: 'kangaroo' },
  { lat: -80, lon: 60, shape: 'cube', color: PURPLE, blanket: RED, teaches: 'count', near: 'penguin' },
];
