import { S, load, refresh, onSaveError } from './db.js';
import { html, $, A, F, ui, ib, icon, onRender, render, toast, values, commit, close } from './ui.js';
import { today, monthOf, settleTimer } from './logic.js';
import { tabRow, tabView, current, C } from './tabs.js';
import { backupDue } from './more.js';
import './blocks/todo.js'; import './blocks/rhythm.js'; import './blocks/trackers.js'; import './blocks/general.js';
import { tick } from './blocks/work.js';
import './blocks/day.js'; import './blocks/money.js';

const keyOf = i => `${i.form?.dataset.f}|${i.form?.dataset.x}|${i.name}`;
onRender(() => {
  const head = $('#head'), view = $('#view'), x = head.querySelector('nav')?.scrollLeft || 0, el = document.activeElement;
  // Keep half-typed text and the cursor when something else on the page changes.
  const typed = new Map([...view.querySelectorAll('form input')].filter(i => i.value).map(i => [keyOf(i), i.value])), focus = view.contains(el) && (el.form ? { form: keyOf(el) } : el.dataset?.a ? { a: el.dataset.a, x: el.dataset.x } : null);
  head.innerHTML = html`<div class="top"><b>Planner</b><button class="btn" data-a="logger">${icon('pen')}Log</button>${ib('menu', 'Menu', 'menu')}</div>${tabRow()}`;
  view.className = ui.enter ? 'enter' : '';
  view.innerHTML = html`${backupDue() ? html`<div class="notice"><span>It is time to back up your planner.</span><button class="btn" data-a="backup">Back up</button>${ib('x', 'Remind me tomorrow', 'snooze')}</div>` : ''}${tabView()}`;
  for (const i of view.querySelectorAll('form input')) { const k = keyOf(i); if (typed.has(k)) i.value = typed.get(k); if (focus?.form === k) i.focus({ preventScroll: true }); }
  if (focus?.a) [...view.querySelectorAll(`[data-a="${focus.a}"]`)].find(b => b.dataset.x === focus.x)?.focus({ preventScroll: true });
  const nav = head.querySelector('nav'); nav.scrollLeft = x;
  if (ui.enter) nav.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  ui.enter = false; document.title = `${current().name} · Planner`;
});

document.addEventListener('click', e => {
  if (e.target.id === 'dlg') { const r = e.target.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); return; }
  const el = e.target.closest('[data-a]'); if (el && !el.disabled) A[el.dataset.a]?.(el.dataset.x ?? '', el);
});
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (F[f.dataset.f]?.(values(f), f.dataset.x) === true) { // saved: empty the box, keep the keyboard up
  const i = [...document.querySelectorAll('#view form')].find(n => n.dataset.f === f.dataset.f && n.dataset.x === f.dataset.x)?.querySelector('input'); if (i) { i.value = ''; i.focus({ preventScroll: true }); } } });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el) C[el.dataset.c]?.(el, el.dataset.x); });

let day = today();
function newDay() { const now = today(); if (now === day) return false; if (ui.sel === day) ui.sel = now; if (ui.month === monthOf(day)) ui.month = monthOf(now); if (ui.calMonth === monthOf(day)) ui.calMonth = monthOf(now); day = now; return true; }
setInterval(() => { tick(); if (newDay()) commit(); }, 500);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  const changed = await refresh().catch(() => false); if (settleTimer(S, Date.now()) | newDay()) commit(); else if (changed) render();
  registration?.update().catch(() => {});
});

let registration;
async function offline() {
  if (!('serviceWorker' in navigator)) return;
  let asked = false; const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && asked) location.reload(); });
  registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const offer = w => { if (w && navigator.serviceWorker.controller) toast('Update ready', 'Update', () => { asked = true; w.postMessage('activate'); }, 0); };
  offer(registration.waiting);
  registration.addEventListener('updatefound', () => { const w = registration.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
}

onSaveError(() => toast('Could not save. Export a backup now, then reopen the app.', 'Export', () => A.export(), 0));
try {
  await load();
  if (settleTimer(S, Date.now())) commit(); else render();
  navigator.storage?.persist?.().catch(() => {});
} catch (e) {
  console.error(e); // Never start empty over data that failed to open.
  $('#view').innerHTML = html`<section class="card"><h2>Planner could not open your data</h2><p class="mut" style="margin:8px 0">Nothing has been changed. Close the app fully and open it again.</p></section>`;
}
offline().catch(e => console.warn('Offline mode is not available', e));
