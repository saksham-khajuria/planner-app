// Shared page helpers: safe HTML, icons, dialogs, messages, and the action tables blocks add to.
import { S, save, replace } from './db.js';
import { COLORS } from './state.js';
import { toDate, today, uid, scoredSince } from './logic.js';
import { merge } from './merge.js';

/* html`...` escapes every value unless it is itself html`...`, so typed or imported text can never become markup.
   A plain false is left out, except as a whole attribute value: aria-checked="false". */
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const put = v => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : v === null || v === undefined || v === false ? '' : esc(v));
export const html = (p, ...v) => new Safe(p.reduce((a, s, i) => a + s + (i < v.length ? (v[i] === false && s.endsWith('="') ? 'false' : put(v[i])) : ''), ''));
export const $ = s => document.querySelector(s);

const PATHS = {
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1 1M17.400 17.400l1 1M18.400 5.600l-1 1M6.600 17.400l-1 1',
  case: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', heart: 'M12 20C6 16 4 13 4 9.500A4 4 0 0112 8a4 4 0 018 1.500c0 3.500-2 6.500-8 10.500z',
  coin: 'M12 4a8 8 0 100 16 8 8 0 000-16zM14.500 9.500c-1-1.300-5-1.300-5 .6s5 1.700 5 3.700-4 2-5 .6M12 7v10', list: 'M9 7h11M9 12h11M9 17h11M4.500 7h.01M4.500 12h.01M4.500 17h.01',
  star: 'M12 4l2.500 5.200 5.500.7-4 3.900 1 5.600-5-2.800-5 2.800 1-5.600-4-3.900 5.500-.7z', drop: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 01-12 0C6 11.500 8 9 12 4z', book: 'M5 5h6a1 1 0 011 1v14a1 1 0 00-1-1H5zM19 5h-6a1 1 0 00-1 1v14a1 1 0 011-1h6z',
  leaf: 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14zM5 19l7-7', target: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 9a3 3 0 100 6 3 3 0 000-6z', music: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z',
  plus: 'M12 5v14M5 12h14', move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', cloud: 'M7 18a4 4 0 01-.5-8A6 6 0 0118 10.500a3.800 3.800 0 01-.5 7.500z', phone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2', screen: 'M3 5h18v12H3zM9 21h6M12 17v4', minus: 'M5 12h14', l: 'M15 6l-6 6 6 6', r: 'M9 6l6 6-6 6', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', x: 'M6 6l12 12M18 6L6 18', edit: 'M5 19l1-4L16 5l3 3L9 18z', check: 'M5 12.500l4.500 4.500L19 7.500', menu: 'M4 7h16M4 12h16M4 17h16', pen: 'M4 20h16M6 15l9-9 3 3-9 9H6z',
  play: 'M8 5.500v13l10.500-6.500z', swap: 'M4 9h14l-4-4M20 15H6l4 4', gym: 'M3 12h18M6 7v10M18 7v10M3.500 9.500v5M20.500 9.500v5', run: 'M14 4.500a1.500 1.500 0 103 0 1.500 1.500 0 00-3 0M7 9l4-2 4 2-3 5 3 2v5M12 14l-2 3-5 1M15 10l2 2h3', game: 'M8 8h8a5 5 0 015 5c0 5-3 6-5 3H8c-2 3-5 2-5-3a5 5 0 015-5zM8 11v3M6.500 12.500h3M15.500 11.500h.01M17.500 13.500h.01',
  cook: 'M5 10h14v6a4 4 0 01-4 4H9a4 4 0 01-4-4zM3 10h18M9 4v3M12 3v4M15 4v3', clean: 'M12 3v9M7 12h10l2 8H5zM10 16v4M14 16v4', brush: 'M14 4l6 6-8 7-5-5zM7 12c-3 1-2 5-4 7 4 1 8 0 9-2', film: 'M4 5h16v14H4zM10 9l5 3-5 3z', call: 'M6 4h3l2 5-2 1.500a10 10 0 004.500 4.500L15 13l5 2v3a2 2 0 01-2 2A14 14 0 014 6a2 2 0 012-2z', moon: 'M19 14.500A8 8 0 019.500 5a8 8 0 109.500 9.500z', bag: 'M5 8h14l-1 12H6zM9 8a3 3 0 016 0',
};
export const icon = n => html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n] || PATHS.list}"/></svg>`;
// A picture that fits an activity's name, so it can be found without reading.
const LOOKS = [[/gym|\blift|weights?|workout|strength|push|pull|legs/, 'gym'], [/\brun|walk|jog|cardio|steps|football|cricket|swim|cycl|\bsport|ball\b|tennis|fitness/, 'run'], [/ps\s?\d|xbox|gam(e|ing)|play|fun/, 'game'], [/read|book|study|learn|course|journal/, 'book'], [/cook|meal|food|dinner|lunch|breakfast|\beat/, 'cook'], [/clean|laundry|dish|chore|vacuum|tidy|trash|wash/, 'clean'], [/draw|paint|design|\bart\b|creativ|sketch|photo|craft/, 'brush'], [/movie|film|show|\btv\b|video|youtube|watch|\bedit/, 'film'], [/call|phone|family|friend|mom|dad/, 'call'], [/sleep|\bnap|\brest\b|\bbed/, 'moon'], [/shop|grocer|errand/, 'bag'], [/music|guitar|piano|sing/, 'music'], [/water|drink|shower|skin/, 'drop'], [/meditat|yoga|breath|stretch|therapy|garden/, 'leaf'], [/write|writing|email|admin|paper|\bform/, 'pen'], [/money|bill|bank|budget|tax/, 'coin']];
export const lookFor = (...names) => { for (const n of names) { const hit = LOOKS.find(([k]) => k.test(String(n).toLowerCase())); if (hit) return hit[1]; } return 'star'; };
// Each area of life keeps its own colour everywhere.
const HUES = ['coral', 'plum', 'slate', 'rose', 'sage', 'peach', 'amber', 'sand'];
export const areaColor = id => { const i = S.tabs.flatMap(t => t.blocks).filter(b => ['area', 'rhythm'].includes(b.type)).findIndex(b => b.id === id); return i < 0 ? 'sage' : HUES[i % HUES.length]; };
// The drawn themes have their own version of each colour.
const INKS = {
  hero: { amber: '#FFC53D', sage: '#3CC9A7', rose: '#FF8FB8', coral: '#FF7A66', peach: '#FFA45C', plum: '#B48CFF', slate: '#5CC4E8', sand: '#E6D25A' },
  shade: { amber: '#E0AE52', sage: '#86AE84', rose: '#CF949B', coral: '#D3825F', peach: '#DFA67C', plum: '#9A92C0', slate: '#78A0B4', sand: '#C9B983' },
};
export const col = c => { const l = INKS[document.documentElement.dataset.theme] || COLORS; return `--c:${l[c] || l.amber}`; };
export const ib = (n, label, a, x = '', off = false) => html`<button class="ib" type="button" data-a="${a}" data-x="${x}" aria-label="${label}" ${off ? html`disabled` : ''}>${icon(n)}</button>`;
export const check = (on, a, x, label) => html`<button class="ck" type="button" role="checkbox" aria-checked="${!!on}" data-a="${a}" data-x="${x}" aria-label="${label}">${icon('check')}</button>`;
export const empty = t => html`<p class="emp">${t}</p>`;
export const card = (b, body, right = '') => html`<section class="card" data-b="${b.id}"><div class="ch"><h2>${b.title}</h2>${right}</div>${body}</section>`;
export const addForm = (f, x, placeholder) => html`<form class="add" data-f="${f}" data-x="${x}"><input class="fi" name="title" maxlength="300" placeholder="${placeholder}" aria-label="${placeholder}" autocomplete="off" enterkeyhint="done"><button class="btn" aria-label="Add">${icon('plus')}</button></form>`;

export const fmt = (d, o) => toDate(d).toLocaleDateString('en-US', o);
export const short = d => fmt(d, { weekday: 'short', month: 'short', day: 'numeric' });
export const md = d => fmt(d, { month: 'short', day: 'numeric' });
export const time = t => { if (!t) return ''; const [h, m] = t.split(':'); return `${+h % 12 || 12}:${m} ${+h < 12 ? 'AM' : 'PM'}`; };
export const cash = n => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: S.settings.currency }).format(n); } catch { return n.toFixed(2); } };
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Laptop layout: a sidebar and two columns. theme.js decides, from the window's width and the saved choice.
export const wide = () => document.documentElement.dataset.view === 'wide';
export const ui = { tab: 'today', sel: today(), span: 'month', at: today(), cat: '', get month() { return this.at.slice(0, 7); }, calMonth: today().slice(0, 7), calView: 'month', enter: true, grid: '', type: 'task', list: '', pages: [] };
// A tile opens a page inside the tab: x is 'kind|id'.
export const tile = (x, title, sub, p = null, over = '', ic = '', c = '') => html`<button class="card tile" data-a="page" data-x="${x}" ${c ? html`style="${col(c)}"` : ''}>${ic ? html`<span class="ico">${icon(ic)}</span>` : ''}${over ? html`<span class="lab">${over}</span>` : ''}<b>${title}</b><small>${sub}</small>${p === null ? '' : html`<span class="bar" aria-hidden="true"><i style="width:${Math.round(p * 100)}%"></i></span>`}</button>`;
export const PAGES = {};              // page kind -> id => { title, body, edit, nav }, or nothing if it is gone
export const A = {}, F = {};          // actions for taps, and for submitted forms
export const BLOCKS = {};             // block type -> { name, desc, render, stat }
let draw = () => {};
export const onRender = f => { draw = f; };
export const render = () => draw();
export function commit(...dates) { save(...dates.filter(Boolean)); hush(); draw(); }
export const since = d => scoredSince(S, d, today());

let timer;
export const hush = () => { clearTimeout(timer); $('#toast').className = ''; };
export function toast(msg, label, fn, ms = 6000, also) {
  const t = $('#toast'), acts = [...(also ? [also] : []), ...(label ? [[label, fn]] : [])]; t.innerHTML = html`<span>${msg}</span>${acts.map(([l]) => html`<button type="button">${l}</button>`)}`;
  t.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { hush(); acts[i][1](); }; });
  t.className = 'on'; clearTimeout(timer); if (ms) timer = setTimeout(hush, ms);
}
// Make a change that can be taken back until the next change. `also` adds a second button, as [label, action].
export function undoable(msg, fn, dates = [], also) { toast(msg, 'Undo', change(fn, dates), 6000, also); }
// The same without the message: returns what takes it back.
export function change(fn, dates = []) {
  const before = structuredClone(S); fn(); commit(...dates); const after = structuredClone(S);
  // Only this change is taken back: another device's changes may have arrived since.
  return () => { const rev = S.rev; replace({ ...merge(after, before, S), undo: before.undo, rev }); commit(...dates); };
}

/* ---------- dialogs ---------- */
let onSubmit = null, live = null, back = null, wait; // live: an edit form that saves while you type
const dlg = () => $('#dlg');
export function show(title, body) {
  const d = dlg(); flush(); onSubmit = live = back = null;
  d.innerHTML = html`<div class="ch"><h2 id="dlg-title">${title}</h2>${ib('x', 'Close', 'close')}</div>${body}`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
export const flush = () => { if (!wait) return; clearTimeout(wait); wait = 0; const f = $('#dlg form'); if (live && f) live(values(f)); };
export const typed = () => { if (!live) return; clearTimeout(wait); wait = setTimeout(flush, 350); };
export const close = () => { flush(); onSubmit = live = back = null; if (dlg().open) dlg().close(); };
A.close = close;
const field = f => {
  if (f.type === 'check') return html`<label class="chk"><input type="checkbox" name="${f.name}" ${f.value ? html`checked` : ''}>${f.label}</label>`;
  if (f.type === 'icons' || f.type === 'colors') return html`<fieldset class="pick"><legend>${f.label}</legend>${f.options.map(o => html`<label><input type="radio" name="${f.name}" value="${o}" aria-label="${o}" ${o === f.value ? html`checked` : ''}>${f.type === 'icons' ? html`<span>${icon(o)}</span>` : html`<span class="sw" style="${col(o)}"></span>`}</label>`)}</fieldset>`;
  if (f.type === 'cats') return html`<fieldset class="cats"><legend>${f.label}</legend><div class="chips">${f.options.map(o => html`<label><input type="radio" name="${f.name}" value="${o}" data-c="cat" ${o === f.value ? html`checked` : ''}><span class="chip">${o}</span></label>`)}</div><input class="fi" name="newcat" maxlength="30" placeholder="${f.hint || 'Or type a new category'}" aria-label="${f.hint || 'New category'}" autocomplete="off"><p id="caterr" role="alert"></p></fieldset>`;
  if (f.type === 'select') return html`<label>${f.label}<select class="fi" name="${f.name}">${f.options.map(([v, l]) => html`<option value="${v}" ${String(v) === String(f.value) ? html`selected` : ''}>${l}</option>`)}</select></label>`;
  if (f.type === 'area') return html`<label>${f.label}<textarea class="fi" name="${f.name}" ${f.required ? html`required` : ''}>${'\n' + (f.value ?? '')}</textarea></label>`;
  return html`<label>${f.label}<input class="fi" name="${f.name}" type="${f.type || 'text'}" value="${f.value ?? ''}" ${f.required ? html`required` : ''} ${f.min !== undefined ? html`min="${f.min}"` : ''} ${f.max !== undefined ? html`max="${f.max}"` : ''} ${f.step ? html`step="${f.step}" inputmode="decimal"` : f.type === 'number' ? html`inputmode="numeric"` : ''} maxlength="300" ${f.hint ? html`placeholder="${f.hint}"` : ''} autocomplete="off" ${f.focus ? html`autofocus` : ''}></label>`;
};
export const fields = list => html`<div class="ff">${list.map(field)}</div>`;
export function form(title, list, save, { del, extra = '', ok = 'Add', edit = false, then = null } = {}) {
  show(title, html`<form data-f="dialog">${fields(list)}${extra}<div class="fa">${del ? html`<button type="button" class="btn d" data-a="dlgDelete">Delete</button>` : ''}<button class="btn p">${edit ? 'Done' : ok}</button></div></form>`);
  if (edit) live = save; else onSubmit = save; back = then; // then: where Done goes, if not out
  A.dlgDelete = () => { clearTimeout(wait); wait = 0; close(); del(); };
}
// Editing something that exists: every change is saved as it is made.
export const edit = (title, list, save, o = {}) => form(title, list, save, { ...o, edit: true });
F.dialog = v => { if (live) { clearTimeout(wait); wait = 0; live(v); const go = back; close(); return go?.(); } const f = onSubmit; if (f && f(v) !== false) close(); };
export function ask(title, text, yes, fn) {
  show(title, html`<p class="mut">${text}</p><div class="fa"><button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="askYes">${yes}</button></div>`);
  A.askYes = () => { close(); fn(); };
}
export const values = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v).trim()]));
export const add = o => { const x = { id: uid(), ...o }; S.items.push(x); return x; };
export const item = id => S.items.find(x => x.id === id);
export const findBlock = id => { for (const t of S.tabs) { const b = t.blocks.find(x => x.id === id); if (b) return b; } };
