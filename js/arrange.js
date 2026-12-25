// Arranging a tab: hold a block and drag it, or pull its corner. On a phone it moves up and down; on a laptop, between two columns too.
import { S } from './db.js';
import { html, A, $, ui, commit, undoable, render, close, wide } from './ui.js';
import { current, findIn, cellBody } from './tabs.js';
import { sizesOf, setSize, sizeKey, spans, pullTo } from './logic.js';

const on = () => ui.arr && ui.arr === current().id && !ui.pages.length;
A.arrange = id => { close(); if (id) ui.tab = id; ui.pages = []; ui.arr = current().id; render(); scrollTo(0, 0); };
A.arrDone = () => { ui.arr = ''; render(); };
A.grip = () => {}; // it is dragged, or moved with the arrow keys
export const arrBar = () => html`<div class="arrbar" role="toolbar" aria-label="Arrange"><span>Drag to move. Pull a corner to resize.</span><button class="btn" data-a="arrReset">Reset</button><button class="btn p" data-a="arrDone">Done</button></div>`;
A.arrReset = () => { const id = current().id, w = wide(); undoable('Sizes are back to normal', () => { const t = S.tabs.find(k => k.id === id); if (w) delete t.wide; for (const b of t.blocks) delete b[sizeKey(w)]; }); };
A.blkSize = x => { const [id, z] = x.split('|'); resized(id, z); };
function resized(id, z) { const w = wide(), b = findIn(id); if (!b || b[sizeKey(w)] === z) return render(); undoable(`${b.title}: ${{ S: 'small', M: 'medium', L: 'large' }[z]}`, () => setSize(findIn(id), w, z)); }

const cols = () => [...document.querySelectorAll('#view .colm')], cells = c => [...c.children].filter(e => e.classList.contains('blk')), cell = id => document.querySelector(`#view .blk[data-blk="${id}"]`);
// Where a block sits once nothing is moving, so an animation never confuses the aim.
const spot = e => { const c = e.parentElement.getBoundingClientRect(), x = c.left + e.offsetLeft, y = c.top + e.offsetTop; return { left: x, top: y, right: x + e.offsetWidth, bottom: y + e.offsetHeight }; };
function respan() {
  for (const c of cols()) { const l = cells(c), w = spans(l.map(e => ({ small: e.dataset.z === 'S', free: e.dataset.free === '1' })), wide()); l.forEach((e, i) => { e.classList.remove('s2', 's3', 's6'); e.classList.add(`s${w[i]}`); }); }
}
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Change the page, and slide everything from where it was to where it is now.
function flow(change) {
  const was = new Map(cols().flatMap(cells).map(e => [e, spot(e)])); change(); respan(); if (still()) return;
  for (const [e, a] of was) { if (!e.isConnected || e.classList.contains('hole')) continue; const b = spot(e), dx = a.left - b.left, dy = a.top - b.top; if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
}
const order = () => cols().map(c => cells(c).map(e => e.dataset.blk));
function keep(name) {
  const got = order(), w = wide();
  undoable(`${name} moved`, () => { const t = current(); if (w) t.wide = got; else { const at = new Map(got.flat().map((id, i) => [id, i])); t.blocks.sort((a, b) => at.get(a.id) - at.get(b.id)); } });
}

let wait = null, drag = null, loop = 0; // wait: pressed, not moving yet
const drop = () => { clearTimeout(wait?.t); wait = null; };
export function pickUp(id, x, y) {
  drop(); const el = cell(id); if (!el || drag) return;
  const r = el.getBoundingClientRect(), high = Math.min(r.height, 260), ghost = el.cloneNode(true);
  ghost.classList.add('ghost'); ghost.removeAttribute('data-blk'); ghost.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${high}px`; document.body.append(ghost);
  const dy = Math.min(y - r.top, high - 20); drag = { kind: 'move', el, ghost, x, y, dx: x - r.left, dy, left: !wide() && el.classList.contains('s6') ? r.left : null, start: JSON.stringify(order()) }; ui.drag = true;
  flow(() => { el.classList.add('hole'); el.style.height = `${Math.min(r.height, 180)}px`; }); carry(x, y); loop = requestAnimationFrame(edge);
  navigator.vibrate?.(10);
}
function carry(x, y) { Object.assign(drag, { x, y }); drag.ghost.style.left = `${drag.left ?? x - drag.dx}px`; drag.ghost.style.top = `${y - drag.dy}px`; aim(); }
function aim() {
  const { el, x, y } = drag, far = c => { const r = c.getBoundingClientRect(); return Math.max(r.left - x, x - r.right, 0); };
  const c = cols().reduce((a, b) => (far(b) < far(a) ? b : a)), l = cells(c).filter(e => e !== el), inside = r => x >= r.left - 9 && x <= r.right + 9 && y >= r.top - 9 && y <= r.bottom + 9;
  if (el.parentElement === c && inside(spot(el))) return;
  let over = l.find(e => inside(spot(e))), first;
  if (over) { const r = spot(over); first = over.classList.contains('s6') ? y < (r.top + r.bottom) / 2 : x < (r.left + r.right) / 2; }
  else { over = l.find(e => spot(e).bottom > y && (spot(e).right > x || over?.classList.contains('s6'))); first = true; }
  const next = over ? (first ? over : l[l.indexOf(over) + 1] || null) : null, now = el.parentElement === c ? l.find(e => el.compareDocumentPosition(e) & 4) || null : undefined;
  if (next !== now) flow(() => c.insertBefore(el, next));
}
// Near the top or bottom of the screen, the page scrolls by itself.
function edge() {
  if (drag?.kind !== 'move') return; const top = 90, low = innerHeight - (wide() ? 70 : 150), n = drag.y < top ? (drag.y - top) / 7 : drag.y > low ? (drag.y - low) / 7 : 0;
  if (n) { const was = scrollY; scrollBy(0, Math.max(-16, Math.min(16, n))); if (scrollY !== was) aim(); } loop = requestAnimationFrame(edge);
}
function pull(el, x, y) {
  drop(); const r = el.getBoundingClientRect(), b = findIn(el.dataset.blk), box = document.createElement('div'); box.className = 'rzbox'; el.append(box);
  drag = { kind: 'size', el, b, box, x, y, w: r.width, h: r.height, from: el.dataset.z, z: el.dataset.z, step: el.parentElement.clientWidth / 4 }; ui.drag = true; el.classList.add('pulling');
}
function stretch(x, y) {
  const { el, b, box, w, h, from, step } = drag, dx = x - drag.x, dy = y - drag.y, z = pullTo(from, sizesOf(b.type), dx, dy, step);
  box.style.width = `${Math.max(130, Math.min(step * 4, w + dx))}px`; box.style.height = `${Math.max(130, h + dy)}px`;
  if (z === drag.z) return; drag.z = z;
  flow(() => { el.dataset.z = z; el.dataset.free = ''; el.classList.toggle('sq', z === 'S'); el.querySelector('.in').innerHTML = cellBody(b, current(), z, true); });
  el.querySelectorAll('.sz').forEach(k => k.setAttribute('aria-pressed', k.dataset.x.endsWith(`|${z}`)));
}
function end(done) {
  drop(); if (!drag) return; const d = drag; drag = null; cancelAnimationFrame(loop);
  if (d.kind === 'size') { ui.drag = false; return done && d.z !== d.from ? resized(d.b.id, d.z) : render(); }
  const finish = () => { d.ghost.remove(); ui.drag = false; const b = findIn(d.el.dataset.blk); if (done && b && d.start !== JSON.stringify(order())) keep(b.title); else render(); };
  const r = spot(d.el), g = d.ghost.getBoundingClientRect(); if (still()) return finish();
  d.ghost.animate([{ transform: 'scale(1.02)' }, { transform: `translate(${r.left - g.left}px,${r.top - g.top}px)` }], { duration: 150, easing: 'ease-out', fill: 'forwards' }); setTimeout(finish, 150);
}

document.addEventListener('pointerdown', e => {
  if (drag || !on() || e.button) return; const el = e.target.closest('.blk'); if (!el || e.target.closest('.sz')) return;
  if (e.target.closest('.rz')) return pull(el, e.clientX, e.clientY);
  const id = el.dataset.blk, x = e.clientX, y = e.clientY; if (e.target.closest('.grip') && e.pointerType !== 'mouse') return pickUp(id, x, y);
  // A finger may be scrolling, so it has to rest for a moment. A mouse only has to move.
  wait = { id, x, y, touch: e.pointerType !== 'mouse', t: e.pointerType === 'mouse' ? 0 : setTimeout(() => pickUp(id, x, y), 220) };
});
document.addEventListener('pointermove', e => {
  if (wait && Math.hypot(e.clientX - wait.x, e.clientY - wait.y) > (wait.touch ? 10 : 4)) { const w = wait; drop(); if (!w.touch) pickUp(w.id, w.x, w.y); }
  if (drag) (drag.kind === 'move' ? carry : stretch)(e.clientX, e.clientY);
});
document.addEventListener('pointerup', () => end(true)); document.addEventListener('pointercancel', () => end(false));
export const hush = e => { if (ui.drag && e.cancelable) e.preventDefault(); }; // no scrolling while something is carried
document.addEventListener('touchmove', hush, { passive: false });
document.addEventListener('selectstart', e => { if (ui.drag || (on() && e.target.parentElement?.closest('.blk'))) e.preventDefault(); });

// Hold a block on any tab to start. The finger that held it carries it straight away.
export function hold(el, x, y, target) {
  const id = el.dataset.blk, was = el.getBoundingClientRect().top; if (ui.pages.length || $('#dlg').open) return;
  target.addEventListener('touchmove', hush, { passive: false }); // the page is drawn again, but the touch still belongs to the old element
  getSelection()?.removeAllRanges(); ui.arr = current().id; render(); const now = cell(id); if (!now) return;
  scrollBy(0, now.getBoundingClientRect().top - was); pickUp(id, x, y);
}
// Keys: Esc leaves; arrows move the block whose handle has the focus.
export function keys(e) {
  if (!on()) return false; if (e.key === 'Escape') { if (drag) end(false); else A.arrDone(); return true; }
  const el = e.target.closest?.('.grip')?.closest('.blk'), all = cols(), c = el?.parentElement; if (!el || drag) return false;
  const l = cells(c), i = l.indexOf(el), at = all.indexOf(c), to = { ArrowLeft: all[at - 1], ArrowRight: all[at + 1] }[e.key];
  if (e.key === 'ArrowUp' && i) c.insertBefore(el, l[i - 1]); else if (e.key === 'ArrowDown' && l[i + 1]) c.insertBefore(l[i + 1], el); else if (to) to.insertBefore(el, cells(to)[i] || null); else return e.key.startsWith('Arrow');
  el.querySelector('.grip').focus(); keep(findIn(el.dataset.blk).title); return true;
}
