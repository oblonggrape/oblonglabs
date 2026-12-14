import { combinations, nextCombination, storageKey, themeTokens, validState, type ColorState } from '../brand/colors';
let state: ColorState = { remaining: [], last: 0 };
try {
  const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
  if (validState(saved)) state = saved;
} catch { /* Storage is optional; interaction works in memory. */ }
function apply(index: number) {
  const theme = combinations[index]!;
  for (const [role, value] of Object.entries(themeTokens(theme))) document.documentElement.style.setProperty(role, value);
  document.documentElement.dataset.siteTheme = String(index);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeTokens(theme)['--surface']!);
}
function save() {
  try { sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* No storage required. */ }
}
function change() {
  const next = nextCombination(state);
  state = next.state;
  apply(next.index);
  save();
  document.querySelectorAll('[data-theme-status]').forEach(status => {
    status.textContent = `${combinations[next.index]!.name} colors selected.`;
  });
}
const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
if (navigation?.type === 'reload') change();
else { apply(state.last ?? 0); save(); }
// Enable transitions only after the restored theme has painted.
requestAnimationFrame(() => requestAnimationFrame(() => { document.documentElement.dataset.themeReady = ''; }));

const interactive = 'a,area,button,input,textarea,select,option,label,form,nav,summary,details,dialog,audio,video,iframe,object,embed,[draggable="true"],[onclick],[onpointerdown],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="link"],[role="slider"],[role="switch"],[role="checkbox"],[role="radio"],[role="textbox"],[role="combobox"],[role="menu"],[role="tab"],[role="tree"],[role="treeitem"],[role="listbox"],[role="option"],[role="menuitem"],[role="menuitemcheckbox"],[role="menuitemradio"],[role="spinbutton"],[role="scrollbar"],[role="grid"],[role="gridcell"],[tabindex],[data-no-theme-switch]';
const hasSelection = () => Boolean(window.getSelection()?.toString());
let gesture: { id: number; x: number; y: number; cancelled: boolean; started: number; target: Element } | null = null;
let tap: { target: Element; ended: number } | null = null;
let pending: ReturnType<typeof setTimeout> | undefined;
const cancelPending = () => { clearTimeout(pending); pending = undefined; };
document.addEventListener('pointerdown', event => {
  cancelPending();
  tap = null;
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element) || event.target.closest(interactive)) {
    gesture = null;
    return;
  }
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, cancelled: hasSelection(), started: performance.now(), target: event.target };
}, { passive: true });
document.addEventListener('pointermove', event => {
  if (gesture && gesture.id === event.pointerId && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8) gesture.cancelled = true;
}, { passive: true });
document.addEventListener('pointercancel', () => { gesture = null; tap = null; }, { passive: true });
document.addEventListener('scroll', () => { if (gesture) gesture.cancelled = true; tap = null; }, { passive: true, capture: true });
document.addEventListener('selectionchange', () => { if (hasSelection()) { cancelPending(); if (gesture) gesture.cancelled = true; tap = null; } });
document.addEventListener('pointerup', event => {
  if (gesture && gesture.id === event.pointerId && !gesture.cancelled && !hasSelection() &&
      Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <= 8 && performance.now() - gesture.started < 600) {
    tap = { target: gesture.target, ended: performance.now() };
  }
  gesture = null;
}, { passive: true });
document.addEventListener('click', event => {
  cancelPending();
  const completedTap = tap;
  tap = null;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || hasSelection() || !(event.target instanceof Element)) return;
  // Explicit controls provide native Enter/Space activation. They switch exactly once.
  if (event.target.closest('[data-change-theme],[data-change-logo]')) { change(); return; }
  if (event.target.closest(interactive) || !completedTap || performance.now() - completedTap.ended > 500 ||
      !(completedTap.target === event.target || event.target.contains(completedTap.target))) return;
  // Allow double/triple-click text selection to finish before treating a click as a tap.
  if (event.detail > 1) return;
  pending = setTimeout(() => { if (!hasSelection()) change(); }, 280);
});
// Restoring a cached page retains its active theme; returning to a tab never advances it.
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (validState(saved)) { state = saved; apply(state.last ?? 0); }
  } catch { /* Retain the in-memory theme. */ }
});
