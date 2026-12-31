// Writes in clay: each letter is a picture from the sheet that scripts/balldrop-party.mjs rolls, coloured by
// multiplying a pigment into pale clay. The real words stay in the page beside it for screen readers.
import sheet from '../../data/clay-letters.json';

const spots = sheet.spots as unknown as Record<string, [x: number, y: number, width: number]>;
const PIGMENTS = ['#2f8cf0', '#55ad59', '#b67c64', '#fbc02d', '#e5504a', '#ab51c6'];
const CREAM = '#f3e6cb';
const em = (pixels: number) => `${(pixels / sheet.tall).toFixed(4)}em`;

function draw(span: HTMLElement, letter: string, colour: string, even: boolean) {
  if (span.dataset.letter === letter) return;
  span.dataset.letter = letter;
  const spot = spots[letter];
  if (!spot) {
    // Not on the sheet, so it is written plainly.
    span.removeAttribute('style');
    span.className = 'plain';
    span.textContent = letter;
    return;
  }
  const [x, y, width] = spot;
  span.className = '';
  span.textContent = '';
  // Numbers that tick all take the same room, so the rest stay still.
  const spare = even && letter !== ':' ? (spots['8']![2] - width) / 2 : 0;
  Object.assign(span.style, {
    width: em(width), backgroundColor: colour, backgroundPosition: `-${em(x)} -${em(y)}`,
    margin: `0 ${em(spare - sheet.pad * 1.1)}`,
  });
  span.style.setProperty('-webkit-mask-position', `-${em(x)} -${em(y)}`);
  span.style.setProperty('mask-position', `-${em(x)} -${em(y)}`);
}

/** Points the page's clay letters at their sheet. Resolves once it can be drawn. */
export async function prepareLetters(page: HTMLElement, base: string) {
  const url = new URL(`${base}clay-letters.webp`, location.href).href;
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  page.style.setProperty('--letters', `url("${url}")`);
  page.style.setProperty('--letters-size', `${em(sheet.width)} ${em(sheet.height)}`);
}

/** Shows `text` in `element` in clay. `even` keeps ticking numbers from shuffling about. */
export function writeClay(element: HTMLElement, text: string, even = false) {
  if (element.dataset.text === text) return;
  element.dataset.text = text;
  const words = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ').filter(Boolean);
  let n = 0;
  words.forEach((word, w) => {
    const holder = (element.children[w] ?? element.appendChild(document.createElement('span'))) as HTMLElement;
    holder.className = 'word';
    [...word].forEach((letter, i) => {
      const span = (holder.children[i] ?? holder.appendChild(document.createElement('span'))) as HTMLElement;
      draw(span, letter, letter === ':' ? CREAM : PIGMENTS[n++ % PIGMENTS.length]!, even);
    });
    while (holder.children.length > word.length) holder.lastChild!.remove();
  });
  while (element.children.length > words.length) element.lastChild!.remove();
}
