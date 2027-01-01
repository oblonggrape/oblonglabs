// The speech bubble of the tiny clay friends: one asks if you have trouble sleeping, and if you do, you settle down together.
import { friends, stepAt, techniques, type Technique } from '../../data/calm';

/** What the bubble needs of the globe. */
interface World {
  friendAt(index: number, up: { lat: number; lon: number }): { x: number; y: number; asleep: boolean } | null;
  settle(index: number, asleep: boolean): void;
  breathe(index: number, full: number): void;
}

// Now and then one that can't sleep asks, all by itself.
const ASKS_EVERY = 15_000;
const ASKS_FOR = 6000;

export function createTalk(page: HTMLElement, world: () => World | null, onVisit: (friend: { lat: number; lon: number } | null) => void) {
  const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-${name}]`)!;
  const box = find('talk');
  const words = find('talk-words');
  const count = find('talk-count');
  const bar = find('talk-bar');
  const note = find('talk-note');
  const buttons = find('talk-buttons');
  const ask = find<HTMLButtonElement>('ask');

  let who: number | null = null;
  let doing: { technique: Technique; since: number } | null = null;
  let closing = 0;
  let asker: number | null = null;
  let asked = performance.now();

  const say = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };
  function offer(text: string, choices: [string, () => void][], small = '') {
    say(words, text);
    say(count, '');
    say(note, small);
    bar.hidden = true;
    buttons.replaceChildren(...choices.map(([label, act]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', act);
      return button;
    }));
  }

  function close() {
    if (who !== null) world()?.breathe(who, 0);
    who = doing = null;
    closing = 0;
    box.hidden = true;
    page.classList.remove('hush');
    asked = performance.now();
    onVisit(null);
  }

  function teach(technique: Technique) {
    doing = null;
    if (who !== null) world()?.breathe(who, 0);
    page.classList.add('hush');
    offer(technique.intro, [['I’m ready', () => {
      doing = { technique, since: performance.now() };
      buttons.replaceChildren();
      bar.hidden = false;
    }], ['Something else', () => teach(another(technique))]], technique.name);
  }
  const another = (technique: Technique) => techniques[(techniques.indexOf(technique) + 1) % techniques.length]!;

  function open(index: number) {
    if (who !== null && who !== index) close();
    if (doing) return;
    const friend = friends[index]!;
    who = index;
    closing = 0;
    box.hidden = false;
    ask.hidden = true;
    onVisit(friend);
    const first = techniques.find(({ id }) => id === friend.teaches)!;
    offer(world()?.friendAt(index, friend)?.asleep ? 'Zzz… mm? Trouble sleeping?' : 'I can’t settle down. Trouble sleeping, too?', [
      ['Yes', () => teach(first)],
      ['Just exploring', () => { offer('Okay. I’ll be right here if you need me.', []); closing = performance.now() + 2800; }],
    ]);
  }

  find('talk-close').addEventListener('click', close);
  ask.addEventListener('click', () => { if (asker !== null) open(asker); });
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && who !== null) close(); });

  /** Puts a bubble above somebody's head, as far as it fits on the page. */
  function put(bubble: HTMLElement, at: { x: number; y: number }) {
    const [wide, tall] = [bubble.offsetWidth / 2 + 10, bubble.offsetHeight + 12];
    const x = Math.min(page.clientWidth - wide, Math.max(wide, at.x));
    bubble.style.transform = `translate(${x}px, ${Math.max(tall, at.y)}px) translate(-50%, -100%)`;
    bubble.style.setProperty('--tail', `${Math.min(wide - 30, Math.max(30 - wide, at.x - x))}px`);
  }

  return {
    open,
    close,
    get talking() { return who !== null; },
    /** Call before each picture. Nobody asks unless you are only `wandering`. */
    update(wandering: boolean) {
      const now = performance.now();
      const globe = world();
      if (closing && now > closing) close();
      if (!globe) return;
      if (who !== null) {
        const friend = friends[who]!;
        if (doing) {
          const at = stepAt(doing.technique, (now - doing.since) / 1000);
          if (at) {
            say(words, at.step.say);
            say(count, at.step.count ? String(Math.ceil(at.left)) : '');
            bar.style.setProperty('--done', String(1 - at.left / at.step.seconds));
            globe.breathe(who, at.breath);
          } else {
            const { technique } = doing;
            doing = null;
            globe.breathe(who, 0);
            globe.settle(who, true);
            offer(`${technique.end} Sleep tight.`, [['Goodnight', close], ['Again', () => teach(technique)], ['Try another', () => teach(another(technique))]],
              'If sleep or worry stays hard, tell a doctor or someone you trust.');
          }
        }
        const spot = globe.friendAt(who, friend);
        box.classList.toggle('away', !spot);
        if (spot) put(box, spot);
        return;
      }
      if (!wandering) { ask.hidden = true; asked = now; return; }
      const since = now - asked;
      if (since > ASKS_EVERY && asker === null) {
        // Whoever is awake and nearest the middle of the view.
        let best = Infinity;
        friends.forEach((friend, index) => {
          const spot = globe.friendAt(index, friend);
          if (!spot || spot.asleep || spot.x < 60 || spot.y < 110 || spot.x > page.clientWidth - 60 || spot.y > page.clientHeight * 0.72) return;
          const off = Math.hypot(spot.x - page.clientWidth / 2, spot.y - page.clientHeight / 2);
          if (off < best) { best = off; asker = index; }
        });
        if (asker === null) asked = now - ASKS_EVERY + 2000;
      }
      const spot = asker === null ? null : globe.friendAt(asker, friends[asker]!);
      if (!spot || since > ASKS_EVERY + ASKS_FOR) {
        ask.hidden = true;
        if (asker !== null) { asker = null; asked = now; }
        return;
      }
      ask.hidden = false;
      put(ask, spot);
    },
  };
}
