import { S, load, refresh, onSaveError } from './db.js';
import { html, $, A, F, ui, ib, icon, onRender, render, toast, values, commit, close, flush, typed, wide } from './ui.js';
import { today, addDays, monthOf, settleTimer } from './logic.js';
import { tabRow, tabView, current, C } from './tabs.js';
import { backupDue, saveSettings } from './more.js';
import './blocks/todo.js'; import './blocks/rhythm.js'; import './blocks/quick.js'; import './blocks/trackers.js'; import './blocks/general.js';
import { tick, again } from './blocks/work.js';
import { keepPush } from './push.js';
import { canSync, startSync, syncNotice, syncText } from './cloud.js';
import { chips, roll } from './climb.js';
import { theme } from './looks.js';
import { hold, keys } from './arrange.js';
import './blocks/pins.js'; import './blocks/anytime.js'; import './blocks/lists.js'; import './blocks/now.js'; import './blocks/plan.js'; import './blocks/pause.js'; import './blocks/day.js'; import './blocks/money.js';

const keyOf = i => `${i.form?.dataset.f}|${i.form?.dataset.x}|${i.name}`;
onRender(() => {
  if (ui.drag) return; // drawn when it is let go
  const head = $('#head'), view = $('#view'), nav = $('#tabs'), x = nav.scrollLeft, el = document.activeElement;
  // Keep half-typed text and the cursor when something else on the page changes.
  const typed = new Map([...view.querySelectorAll('form input')].filter(i => i.value).map(i => [keyOf(i), i.value])), focus = view.contains(el) && (el.form ? { form: keyOf(el) } : el.dataset?.a ? { a: el.dataset.a, x: el.dataset.x } : null);
  head.innerHTML = html`<div class="top"><b>Planner</b>${!wide() && plannerView.room ? ib('screen', 'Laptop view', 'view') : ''}${ib('pen', 'Log', 'logger')}${ib('menu', 'Menu', 'menu')}</div>${ui.update ? html`<div class="notice upd" role="status"><span>A new version is ready.</span><button class="btn" data-a="update">Update</button></div>` : ''}`;
  const [what, name] = { money: ['newExpense', 'New expense'], work: ['newTask', 'New task'] }[ui.tab] || ['quick', 'Quick add'], foot = (i, n, a, extra = '') => html`<button data-a="${a}">${icon(i)}<span>${n}</span>${extra}</button>`;
  nav.innerHTML = wide() ? html`<b class="brand">Planner</b><button class="btn p" data-a="${what}">${icon('plus')}${name}</button>${tabRow()}<div class="foot">${canSync ? html`<button data-a="sync">${icon('cloud')}<span data-sync>${syncText()}</span></button>` : ''}${foot('pen', 'Logger', 'logger')}${foot('phone', 'Phone view', 'view')}${foot('menu', 'Menu', 'menu')}</div>` : tabRow();
  $('#fab').innerHTML = html`<button data-a="${what}" aria-label="${name}">${icon('plus')}</button>`;
  view.className = ui.enter ? `enter ${ui.slide || ''}` : ''; ui.slide = '';
  view.dataset.tab = ui.pages.length ? 'page' : current().id;
  view.innerHTML = html`${syncNotice() || (backupDue() ? html`<div class="notice"><span>It is time to back up your planner.</span><button class="btn" data-a="backup">Back up</button>${ib('x', 'Remind me tomorrow', 'snooze')}</div>` : '')}${tabView()}`;
  for (const i of view.querySelectorAll('form input')) { const k = keyOf(i); if (typed.has(k)) i.value = typed.get(k); if (focus?.form === k) i.focus({ preventScroll: true }); }
  if (focus?.a) [...view.querySelectorAll(`[data-a="${focus.a}"]`)].find(b => b.dataset.x === focus.x)?.focus({ preventScroll: true });
  nav.scrollLeft = x; roll(); theme()?.move();
  if (ui.enter) nav.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  ui.enter = false; document.title = `${current().name} · Planner`;
});

// Press and hold on anything with data-hold. The tap that ends a hold is ignored.
let press = null, held = false;
const letGo = () => { clearTimeout(press?.t); press = null; };
document.addEventListener('pointerdown', e => { held = false; letGo(); const on = e.target, el = on.closest('[data-hold]') || (!ui.arr && !on.closest('input,textarea,select') && on.closest('.blk')), x = e.clientX, y = e.clientY; if (el && !e.button) press = { x: e.clientX, y: e.clientY, t: setTimeout(() => { press = null; held = true; if (el.dataset.hold) A.hold(el.dataset.hold); else hold(el, x, y, on); }, 500) }; });
document.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) letGo(); });
for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, () => { letGo(); setTimeout(() => { held = false; }, 400); }); // never swallow a later tap
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold]') || ui.drag || (e.target.closest('.blk') && matchMedia('(pointer:coarse)').matches)) e.preventDefault(); });
document.addEventListener('click', e => { if (held) { held = false; e.preventDefault(); e.stopPropagation(); } }, true);

// Swipe left for the next tab, right for the one before. On a page inside a tab, right goes back.
// Only a quick, clearly sideways swipe counts. The screen's edges belong to the phone's own gestures.
let swipe = null;
const EDGE = 24, FAR = 60, QUICK = 700;
// Stop a page that is still gliding from a scroll, so the next one starts at its top.
let scrolled = -1e4; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
const halt = () => { const r = document.documentElement; r.style.overflow = 'hidden'; setTimeout(() => { r.style.overflow = ''; scrollTo(0, 0); }, 400); };
const scrolls = el => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true; return false; };
document.addEventListener('touchstart', e => {
  const t = e.touches[0], el = e.target; swipe = null;
  if (ui.arr || e.touches.length > 1 || $('#dlg').open || t.clientX < EDGE || t.clientX > innerWidth - EDGE || (visualViewport?.scale || 1) > 1.05) return;
  if (el.closest('input,textarea,select,#toast') || document.activeElement?.matches('input,textarea,select') || scrolls(el)) return;
  swipe = { x: t.clientX, y: t.clientY, at: e.timeStamp, gliding: performance.now() - scrolled < 300 };
}, { passive: true });
// Once it is clearly sideways, the page must not scroll as well.
document.addEventListener('touchmove', e => { const t = e.touches[0]; if (swipe && e.cancelable && Math.abs(t.clientX - swipe.x) > 8 && Math.abs(t.clientX - swipe.x) > 2 * Math.abs(t.clientY - swipe.y)) e.preventDefault(); }, { passive: false });
document.addEventListener('touchcancel', () => { swipe = null; });
document.addEventListener('touchend', e => {
  const s = swipe, t = e.changedTouches[0]; swipe = null; if (!s || held || $('#dlg').open) return;
  const dx = t.clientX - s.x, dy = t.clientY - s.y; if (Math.abs(dx) < FAR || Math.abs(dx) < 2 * Math.abs(dy) || e.timeStamp - s.at > QUICK) return;
  const to = S.tabs[S.tabs.indexOf(current()) + (dx < 0 ? 1 : -1)];
  held = true; // the swipe is not also a tap
  if (ui.pages.length) { if (dx > 0) { ui.slide = 'prev'; A.back(); } } else if (to) { ui.slide = dx < 0 ? 'next' : 'prev'; if (s.gliding) halt(); A.tab(to.id); }
});

document.addEventListener('click', e => {
  if (e.target.id === 'dlg') { const r = e.target.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); return; }
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  if ((el.matches('[data-push]') && el.getAttribute('aria-pressed') !== 'true') || el.matches('[role=checkbox][aria-checked=false]')) { const r = el.getBoundingClientRect(); chips(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); }
  A[el.dataset.a]?.(el.dataset.x ?? '', el);
});
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; if (F[f.dataset.f]?.(values(f), f.dataset.x) === true) { // saved: empty the box, keep the keyboard up
  const i = [...document.querySelectorAll('#view form')].find(n => n.dataset.f === f.dataset.f && n.dataset.x === f.dataset.x)?.querySelector('input'); if (i) { i.value = ''; i.focus({ preventScroll: true }); } } });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el) C[el.dataset.c]?.(el.dataset.c === 'settings' ? e.target : el, el.dataset.x); if ($('#dlg').contains(e.target)) typed(); });
document.addEventListener('input', e => { if ($('#dlg').contains(e.target)) typed(); });
$('#dlg').addEventListener('close', flush);
C.settings = saveSettings;
C.cat = el => { el.form.elements.newcat.value = ''; $('#caterr').textContent = ''; }; // picking a category replaces a typed one

// Keys for the laptop. They wait while something is being typed or a dialog is open.
A.view = () => { close(); plannerView.set(!plannerView.wide); };
plannerView.changed = () => { ui.enter = true; render(); scrollTo(0, 0); };
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('#dlg').open || e.target.closest?.('input,textarea,select')) return;
  if (keys(e)) return e.preventDefault();
  const move = ui.arr ? 0 : { ArrowLeft: -1, ArrowRight: 1 }[e.key], tab = /^[1-9]$/.test(e.key) && S.tabs[e.key - 1];
  if (tab) A.tab(tab.id); else if (e.key === 'n') $('#fab button').click(); else if (e.key === 't') A.day(today()); else if (e.key === 'l') A.logger(); else if (e.key === 'Escape' && ui.pages.length) A.back(); else if (move && wide() && !ui.pages.length && ['today', 'work', 'life', 'calendar'].includes(ui.tab)) A.day(addDays(ui.sel, move)); else return;
  e.preventDefault();
});

let day = today(), left = Date.now();
function newDay() { const now = today(); if (now === day) return false; if (ui.sel === day) ui.sel = now; if (ui.at === day) ui.at = now; if (ui.calMonth === monthOf(day)) ui.calMonth = monthOf(now); day = now; return true; }
setInterval(() => { tick(); if (newDay()) { settleTimer(S, Date.now()); commit(); again(); } }, 500);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') { flush(); left = Date.now(); return; }
  const changed = await refresh().catch(() => false); const settled = settleTimer(S, Date.now()), turned = newDay();
  // Coming back after a while counts as opening the app: start on today.
  const home = !$('#dlg').open && (turned || Date.now() - left > 15 * 6e4);
  if (home) { ui.sel = today(); ui.grid = ''; ui.calMonth = monthOf(ui.sel); ui.tab = 'today'; ui.pages = []; scrollTo(0, 0); }
  if (settled || turned) { commit(); again(); } else if (changed || home) render();
  registration?.update().catch(() => {});
});

let registration, asked = false, touched = false;
for (const k of ['pointerdown', 'keydown']) document.addEventListener(k, () => { touched = true; }, { once: true, capture: true });
const install = w => { asked = true; flush(); w.postMessage('activate'); }; // the page reloads once the new version takes over
async function offline() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && asked) { try { sessionStorage.setItem('planner-updated', '1'); } catch { /* optional */ } location.reload(); } });
  registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  // One that was already waiting goes in straight away, unless something has been touched since opening.
  if (registration.waiting && had && !touched) return install(registration.waiting);
  const offer = w => { if (w && navigator.serviceWorker.controller) { ui.update = true; render(); } }, watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); });
  offer(registration.waiting); watch(registration.installing);
  registration.addEventListener('updatefound', () => watch(registration.installing));
}
A.update = async () => {
  close(); if (registration?.waiting) return install(registration.waiting);
  toast('Checking for updates…', '', null, 0);
  try { if (!registration) throw 0; await registration.update(); } catch { return toast('Could not check. Make sure you are online, then try again.'); }
  const w = registration.installing; if (!w && !registration.waiting) return toast('You have the latest version.');
  if (w) { toast('Downloading the new version…', '', null, 0); w.addEventListener('statechange', () => { if (w.state === 'installed') toast('Downloaded. Tap Update at the top.'); else if (w.state === 'redundant') toast('The download did not finish. Try again.'); }); }
};

onSaveError(() => toast('Could not save. Export a backup now, then reopen the app.', 'Export', () => A.export(), 0));
try {
  await load();
  if (settleTimer(S, Date.now())) commit(); else render();
  navigator.storage?.persist?.().catch(() => {});
  startSync().then(keepPush).catch(e => console.error('Sync did not start', e));
} catch (e) {
  console.error(e); // Never start empty over data that failed to open.
  $('#view').innerHTML = html`<section class="card"><h2>Planner could not open your data</h2><p class="mut" style="margin:8px 0">Nothing has been changed. Close the app fully and open it again.</p></section>`;
}
try { if (sessionStorage.getItem('planner-updated')) { sessionStorage.removeItem('planner-updated'); toast('Planner is up to date.'); } } catch { /* optional */ }
offline().catch(e => console.warn('Offline mode is not available', e));
