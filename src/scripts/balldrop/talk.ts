// The speech bubble of the tiny clay friends. Tap one and it asks if you have trouble sleeping, and if you do, you settle
// down together. They hardly ever speak first.
import { friends, stepAt, techniques, worded, type Act, type Technique } from '../../data/calm';

/** Who the visitor is with, and where: on the Earth, unless it says otherwise. */
export interface Company { index: number; lat: number; lon: number; on?: string }

/** What the bubble needs of the globe. */
interface World {
  readonly lids: number;
  friendAt(index: number): { x: number; y: number; tall: number; asleep: boolean } | null;
  friendSpot(index: number): { lat: number; lon: number } | null;
  meet(index: number | null): void;
  settle(index: number, asleep: boolean): void;
  perform(index: number, act: Act | null): void;
}

// One asks by itself only when somebody has come right up to it and stayed a while, and hardly ever twice.
const LINGERS = 9000;
const ASKS_FOR = 5000;
const ASKS_AGAIN = 180_000;
const ASKS = 2;
/** How tall one is on the screen by the time you have come up to it, in pixels. */
const CLOSE_BY = 46;
/** How near to come for each thing there is to see, in globe radii. */
const CLOSE = { belly: 0.175, flock: 0.235, eyelids: 0.3 };

export function createTalk(page: HTMLElement, world: () => World | null, onVisit: (friend: Company | null) => void) {
  const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-${name}]`)!;
  const box = find('talk');
  const words = find('talk-words');
  const count = find('talk-count');
  const bar = find('talk-bar');
  const note = find('talk-note');
  const buttons = find('talk-buttons');
  const ask = find<HTMLButtonElement>('ask');
  const panel = find('panel');

  let who: number | null = null;
  let doing: { technique: Technique; since: number } | null = null;
  // What they have got out to show, which stays out between two rounds of it.
  let showing: Technique | null = null;
  let closing = 0;
  let asker: number | null = null;
  // Since when somebody has been close to one of them, when one last asked, and how often that has been.
  let since = 0;
  let asked = -Infinity;
  let times = 0;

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
    if (who !== null) {
      world()?.perform(who, null);
      // Called away in the middle, it goes back to what it was up to.
      if (doing) world()?.settle(who, Boolean(friends[who]!.asleep));
    }
    who = doing = showing = null;
    closing = 0;
    box.hidden = true;
    page.classList.remove('hush', 'watch', 'lids');
    world()?.meet(null);
    onVisit(null);
  }

  function teach(technique: Technique) {
    doing = null;
    showing = technique;
    if (who !== null) world()?.perform(who, null);
    page.classList.add('hush');
    page.classList.toggle('watch', Boolean(technique.show));
    offer(here(technique.intro), [['I’m ready', () => {
      doing = { technique, since: performance.now() };
      // Nobody can show you anything from under a blanket.
      if (who !== null && technique.show && technique.show !== 'eyelids') world()?.settle(who, false);
      buttons.replaceChildren();
      bar.hidden = false;
    }], ['Something else', () => teach(another(technique))]], here(technique.name));
  }
  /** With the animals of wherever this friend lives. */
  const here = (text: string) => worded(text, friends[who ?? 0]!.near);
  const another = (technique: Technique) => techniques[(techniques.indexOf(technique) + 1) % techniques.length]!;

  function open(index: number) {
    if (who !== null && who !== index) close();
    if (doing) return;
    const friend = friends[index]!;
    who = index;
    closing = 0;
    box.hidden = false;
    // Whoever has talked to one knows that they can.
    hush();
    world()?.meet(index);
    const { lat, lon } = world()?.friendSpot(index) ?? friend;
    onVisit({ index, lat, lon, on: friend.on });
    const first = techniques.find(({ id }) => id === friend.teaches)!;
    offer(world()?.friendAt(index)?.asleep ? 'Zzz… mm? Trouble sleeping?' : 'I can’t settle down. Trouble sleeping, too?', [
      ['Yes', () => teach(first)],
      ['Just exploring', () => { offer('Okay. I’ll be right here if you need me.', []); closing = performance.now() + 2800; }],
    ]);
  }

  /** Takes the question back, and doesn't ask again. */
  function hush() {
    ask.hidden = true;
    asker = null;
    times = ASKS;
  }

  find('talk-close').addEventListener('click', close);
  ask.addEventListener('click', () => { if (asker !== null) open(asker); });
  window.addEventListener('keydown', event => { if (event.key === 'Escape' && who !== null) close(); });
  // Moving on is an answer too.
  for (const move of ['pointerdown', 'wheel']) find('canvas').addEventListener(move, () => { if (asker !== null) hush(); since = 0; }, { passive: true });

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
    /** How near to come, in globe radii. */
    get closeness() { return showing ? showing.show ? CLOSE[showing.show] * (page.clientWidth > 720 ? 0.88 : 1) : 0.3 : 0.4; },
    /** Call before each picture. Nobody asks unless you are only `wandering`. */
    update(wandering: boolean) {
      const now = performance.now();
      const globe = world();
      if (closing && now > closing) close();
      if (!globe) return;
      if (who !== null) {
        if (doing) {
          const at = stepAt(doing.technique, (now - doing.since) / 1000);
          if (at) {
            say(words, here(at.step.say));
            say(count, at.step.count ? String(Math.ceil(at.left)) : '');
            bar.style.setProperty('--done', String(1 - at.left / at.step.seconds));
            globe.perform(who, { show: doing.technique.show, breath: at.breath, lids: at.lids, passed: at.passed, numbered: Boolean(at.step.numbered) });
          } else {
            const { technique } = doing;
            doing = showing = null;
            globe.perform(who, null);
            globe.settle(who, true);
            offer(`${here(technique.end)} Sleep tight.`, [['Goodnight', close], ['Again', () => teach(technique)], ['Try another', () => teach(another(technique))]],
              'If sleep or worry stays hard, tell a doctor or someone you trust.');
          }
        }
        const spot = globe.friendAt(who);
        // With your eyes closed there is nothing to point at, so it waits at the bottom.
        const dark = globe.lids > 0.4;
        page.classList.toggle('lids', dark);
        box.classList.toggle('away', !spot && !dark);
        if (dark) box.style.transform = '';
        else if (spot) put(box, spot);
        return;
      }
      page.classList.remove('lids');
      if (!wandering || (asker === null && times >= ASKS)) { ask.hidden = true; asker = null; since = 0; return; }
      if (asker === null) {
        // Whoever is awake, close by and nearest the middle of the view, clear of everything else on the page.
        let best = Infinity;
        let near: number | null = null;
        const corner = panel.getBoundingClientRect();
        friends.forEach((_friend, index) => {
          const spot = globe.friendAt(index);
          if (!spot || spot.asleep || spot.tall < CLOSE_BY || spot.x < 80 || spot.y < 120 || spot.x > page.clientWidth - 80 || spot.y > page.clientHeight - 90) return;
          if (spot.x < corner.right + 80 && spot.y > corner.top - 10) return;
          const off = Math.hypot(spot.x - page.clientWidth / 2, spot.y - page.clientHeight / 2);
          if (off < best) { best = off; near = index; }
        });
        since = near === null ? 0 : since || now;
        if (near === null || now - since < LINGERS || now - asked < ASKS_AGAIN) return;
        asker = near;
        asked = now;
        times++;
      }
      const spot = globe.friendAt(asker);
      if (!spot || now - asked > ASKS_FOR) { ask.hidden = true; asker = null; since = 0; return; }
      ask.hidden = false;
      put(ask, spot);
    },
  };
}
