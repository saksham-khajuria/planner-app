// Draws any tab from its saved list of blocks, and holds the + and Edit tab screens.
import { S } from './db.js';
import { html, A, F, BLOCKS, PAGES, ui, ib, icon, col, show, close, ask, form, fields, commit, undoable, render, fmt, short, plural, values, wide, $ } from './ui.js';
import { theme } from './looks.js';
import { small } from './blocks/small.js';
import { arrBar } from './arrange.js';
import { TEMPLATES, ICONS, COLORS, GENERAL, SPECIAL, CAN_TODAY, block } from './state.js';
import { today, addDays, uid, TILES, sizesOf, sizeOf, sizeKey, columns, spans } from './logic.js';

export const current = () => S.tabs.find(t => t.id === ui.tab) || S.tabs.find(t => t.id === 'today');
export const tabRow = () => html`${S.tabs.map(t => html`<button data-a="tab" data-x="${t.id}" ${t === current() ? html`aria-current="page"` : ''}>${icon(t.icon)}<span>${t.name}</span></button>`)}`;
A.tab = id => { ui.arr = ''; ui.tab = id; ui.pages = []; ui.enter = true; render(); scrollTo(0, 0); };
// Pages open on top of a tab, remember where you were, and go back one step at a time.
A.page = x => { const [k, id] = x.split('|'); close(); ui.arr = ''; ui.pages.push({ k, id, y: scrollY }); ui.grid = ''; if (k === 'grid') ui.trkAt = ui.trkAll = ''; ui.enter = true; render(); scrollTo(0, 0); };
A.back = () => { const p = ui.pages.pop(); ui.enter = true; render(); scrollTo(0, p?.y || 0); };
function pageView() {
  for (;;) {
    const p = ui.pages.at(-1); if (!p) return '';
    const v = PAGES[p.k](p.id); if (!v) { ui.pages.pop(); continue; } // deleted or finished: fall back to the page before
    const under = ui.pages.at(-2), name = (under && PAGES[under.k](under.id)?.title) || current().name;
    return html`<div class="th">${theme()?.banner(sceneOf(p)) || ''}<button class="back" data-a="back">${icon('l')}<span>${name}</span></button><div class="r"><h1>${v.title}</h1>${v.edit || ''}</div>${v.nav ? dayNav() : ''}</div><div style="display:contents;${col(v.color)}">${v.body}</div>`;
  }
}
const dayNav = () => html`<div class="nav">${ib('l', 'Previous day', 'day', addDays(ui.sel, -1))}<b>${ui.sel === today() ? 'Today' : short(ui.sel)}</b>${ib('r', 'Next day', 'day', addDays(ui.sel, 1))}${ui.sel !== today() ? html`<button class="btn" data-a="day" data-x="${today()}">Today</button>` : ''}</div>`;

function heading(t) {
  const edit = ib('edit', `Edit ${t.name} tab`, 'editTab', t.id);
  if (t.id === 'today') return '';
  const nav = t.id === 'calendar' ? '' : t.id === 'money' && t.blocks.some(b => b.type === 'expenses') ? '' : t.id === 'money'
    ? html`<div class="nav">${ib('l', 'Previous month', 'month', -1)}<b>${fmt(ui.month + '-01', { month: 'long', year: 'numeric' })}</b>${ib('r', 'Next month', 'month', 1)}</div>`
    : dayNav();
  return html`<div class="th">${theme()?.banner(sceneFor(t)) || ''}<div class="r"><h1>${t.name}</h1>${edit}</div>${nav}</div>`;
}
const tint = id => S.tabs.find(t => t.id === id).color; // a block keeps its home tab's colour on Today
// Until someone moves them, the laptop puts these on the right, beside what you are doing. Calendar and Money use the full width.
const SIDE = { today: ['didrow', 'donelist', 'coming', 'anytime', 'grid', 'notes'], work: ['pins', 'pomos', 'worklog', 'timer', 'anytime', 'next'], life: ['latest', 'notes', 'anytime', 'lists', 'goal', 'events'] };
const aside = t => (b, i) => (t.id === 'calendar' || t.id === 'money' ? false : SIDE[t.id] ? SIDE[t.id].includes(b.type) : i % 2 === 1);
export const findIn = id => S.tabs.flatMap(t => t.blocks).find(b => b.id === id);
const colorOf = (b, t) => ({ top3: tint('work'), pomos: tint('work'), cards: tint('work'), grid: tint('life') }[b.type] || t.color);
const openOf = (b, t) => ({ area: `area|${b.id}`, grid: `grid|${b.id}`, anytime: `anytime|${t.id}`, lists: 'lists|' }[b.type] || `block|${b.id}`);
const full = (b, t) => (BLOCKS[b.type].full || BLOCKS[b.type].render)(b, t);
// A block at one of its sizes. Medium is the full one, cut to its first rows, with a way to the rest.
export function cellBody(b, t, z, arr) {
  let out = z === 'S' ? (TILES.includes(b.type) ? BLOCKS[b.type].render(b, t) : small(b, t)) : full(b, t), s = String(out);
  if (arr && !s.trim()) return html`<section class="card nil"><h2>${b.title}</h2><p class="mut sm">Hidden while it is empty</p></section>`;
  if (z !== 'M' || !s.trim()) return out;
  const n = (s.match(/<li/g) || []).length, end = s.indexOf('</section>'), see = !TILES.includes(b.type) && (n > 3 || ['expenses', 'worklog'].includes(b.type)); // a tile has its own Open button
  return html`<div class="mid">${see ? html`${html([s.slice(0, end)])}<button class="btn see" data-a="page" data-x="${openOf(b, t)}">See all</button>${html([s.slice(end)])}` : out}</div>`;
}
// One block on its own page: where a small one leads.
PAGES.block = id => {
  const t = S.tabs.find(k => k.blocks.some(b => b.id === id)), b = t && findIn(id); if (!b) return;
  const out = full(b, t); return { title: b.title, color: colorOf(b, t), nav: ['today', 'work', 'life'].includes(t.id), body: String(out).trim() ? out : html`<section class="card"><p class="mut">Nothing here right now.</p></section>` };
};
const sceneOf = p => { const t = p.k === 'block' && S.tabs.find(k => k.blocks.some(b => b.id === p.id)); return t ? sceneFor(t) : p.k; };
const sceneFor = t => (t.id === 'today' ? 'tasks' : t.builtin ? t.id : `own${S.tabs.filter(x => !x.builtin).indexOf(t) % 4}`);
const LETTER = { S: 'Small', M: 'Medium', L: 'Large' };
const handles = (b, z) => { const l = sizesOf(b.type); return html`<div class="ctl">${l.length > 1 ? html`<span class="szs" role="group" aria-label="Size of ${b.title}">${l.map(k => html`<button class="sz" data-a="blkSize" data-x="${b.id}|${k}" aria-pressed="${k === z}" aria-label="${LETTER[k]}">${k}</button>`)}</span>` : html`<span></span>`}<button class="grip" data-a="grip" data-x="${b.id}" aria-label="Move ${b.title}. Drag it, or use the arrow keys.">${icon('move')}</button></div>${l.length > 1 ? html`<span class="rz" aria-hidden="true"></span>` : ''}`; };
export function tabView() {
  const page = pageView(); if (page) return page;
  const t = current(), arr = ui.arr === t.id, w = wide(), list = [...t.blocks];
  // Looking back at a past day, what was done comes first.
  if (!arr && t.id === 'today' && ui.sel < today() && !(w && t.wide)) { const i = list.findIndex(b => b.type === 'donelist'), k = list.findIndex(b => b.type === 'week'); if (i > k + 1) list.splice(k + 1, 0, ...list.splice(i, 1)); }
  const column = l => {
    const cells = l.map(b => { const z = sizeOf(b, w); return { b, z, out: cellBody(b, t, z, arr) }; }).filter(c => String(c.out).trim()), span = spans(cells.map(c => ({ small: c.z === 'S', free: !c.b[sizeKey(w)] })), w);
    return html`<div class="colw"><div class="colm">${cells.map(({ b, z, out }, i) => html`<div class="blk s${span[i]} ${z === 'S' && (b[sizeKey(w)] || !TILES.includes(b.type)) ? 'sq' : ''}" data-blk="${b.id}" data-z="${z}" data-free="${b[sizeKey(w)] ? '' : 1}" style="${col(colorOf(b, t))}"><div class="in" ${arr ? html`inert` : ''}>${out}</div>${arr ? handles(b, z) : ''}</div>`)}</div></div>`;
  };
  const [left, right] = w ? columns({ ...t, blocks: list }, aside(t)) : [list, []], two = w && (arr || (left.length && right.length) || (t.wide && !['calendar', 'money'].includes(t.id)));
  return html`${heading(t)}${two ? html`<div class="cols ${arr ? 'arr' : ''}">${column(left)}${column(right)}</div>` : html`<div class="${arr ? 'arr' : ''}">${column([...left, ...right])}</div>`}
    ${t.blocks.length ? '' : html`<section class="card"><p class="mut">Nothing here yet. Tap + Add a block to start.</p></section>`}
    ${arr ? arrBar() : html`<div class="acts"><button class="btn" data-a="${t.id === 'today' ? 'editTab' : 'addBlock'}" data-x="${t.id}">${icon(t.id === 'today' ? 'edit' : 'plus')}${t.id === 'today' ? 'Edit this tab' : 'Add a block'}</button>${t.blocks.length ? html`<button class="btn" data-a="arrange" data-x="${t.id}">${icon('move')}Arrange</button>` : ''}</div>`}`;
}

/* + : name, icon, colour, template */
const look = t => [{ name: 'name', label: 'Name', value: t?.name, required: true }, { name: 'icon', label: 'Icon', type: 'icons', options: ICONS, value: t?.icon || 'list' }, { name: 'color', label: 'Color', type: 'colors', options: Object.keys(COLORS), value: t?.color || 'plum' }];
A.newTab = () => form('New tab', [...look(), { name: 'template', label: 'Start with', type: 'select', value: 'todo', options: Object.entries(TEMPLATES).map(([k, t]) => [k, t.name]) }, { name: 'today', label: 'Show on Today and count in the day score', type: 'check' }], v => {
  if (!v.name) return false;
  const t = { id: uid(), name: v.name.slice(0, 40), icon: v.icon, color: v.color, builtin: false, blocks: TEMPLATES[v.template].blocks().map(b => ({ ...b, today: !!v.today && CAN_TODAY.includes(b.type) })) };
  S.tabs.push(t); ui.tab = t.id; ui.enter = true; commit(); scrollTo(0, 0);
}, { ok: 'Create tab' });

/* Edit tab */
// Top 3 and Projects always count under Work, so they have no switch when placed on Today.
const counts = (t, b) => CAN_TODAY.includes(b.type) && !(t.id === 'today' && SPECIAL.includes(b.type));
const tabOf = id => S.tabs.find(t => t.id === id);
// Everything stored under a block, so deleting it leaves nothing behind.
function owned(blocks) {
  const ids = new Set(blocks.map(b => b.id)), items = S.items.filter(x => x.block && ids.has(x.block)); items.forEach(x => ids.add(x.id));
  return { items, entries: S.entries.filter(e => ids.has(e.ref) || ids.has(e.itemId)) };
}
const drop = o => { const x = new Set([...o.items, ...o.entries]); S.items = S.items.filter(i => !x.has(i)); S.entries = S.entries.filter(e => !x.has(e)); };
A.editTab = id => {
  const t = tabOf(id), i = S.tabs.indexOf(t), act = (n, l, a, x, off) => ib(n, l, a, `${id}|${x}`, off);
  show(`Edit ${t.name}`, html`<form data-f="look" data-x="${id}" data-c="look">${fields(look(t))}</form>
    <div class="ch" style="margin:18px 0 4px"><h3>Blocks</h3>${t.blocks.length ? html`<button class="btn" data-a="arrange" data-x="${id}">${icon('move')}Move and resize</button>` : ''}</div>${t.blocks.map((b, n) => html`<div class="edb"><div class="r"><input class="fi" value="${b.title}" maxlength="60" aria-label="Block name" data-c="blockName" data-x="${id}|${b.id}">${wide() ? '' : html`${act('up', `Move ${b.title} up`, 'blockUp', b.id, !n)}${act('down', `Move ${b.title} down`, 'blockDown', b.id, n === t.blocks.length - 1)}`}${act('x', `Remove ${b.title}`, 'blockDel', b.id)}</div>
      <div class="ff" style="margin:8px 0 0"><span class="mut sm">${BLOCKS[b.type].name}</span>${counts(t, b) ? html`<label class="chk"><input type="checkbox" data-c="blockToday" data-x="${id}|${b.id}" ${b.today ? html`checked` : ''}>Show on Today</label>` : ''}</div></div>`)}
    <button class="btn" style="margin-top:12px" data-a="addBlock" data-x="${id}">${icon('plus')}Add a block</button>
    <div class="fa"><button class="btn d" data-a="delTab" data-x="${id}" ${t.builtin ? html`hidden` : ''}>Delete tab</button><button class="btn" data-a="tabMove" data-x="${id}|-1" ${i ? '' : html`disabled`}>Move left</button><button class="btn" data-a="tabMove" data-x="${id}|1" ${i < S.tabs.length - 1 ? '' : html`disabled`}>Move right</button><button class="btn p" data-a="close">Done</button></div>`);
};
const again = id => { const y = $('#dlg').scrollTop; commit(); A.editTab(id); $('#dlg').scrollTop = y; };
const saveLook = (v, id) => { const t = tabOf(id); Object.assign(t, { name: v.name.slice(0, 40) || t.name, icon: v.icon, color: v.color }); commit(); };
F.look = (v, id) => { saveLook(v, id); close(); };
const move = (list, i, n) => { const [x] = list.splice(i, 1); list.splice(i + n, 0, x); };
const at = x => { const [id, b] = x.split('|'), t = tabOf(id); return { id, t, i: t.blocks.findIndex(k => k.id === b), b: t.blocks.find(k => k.id === b) }; };
A.blockUp = x => { const { id, t, i } = at(x); move(t.blocks, i, -1); again(id); };
A.blockDown = x => { const { id, t, i } = at(x); move(t.blocks, i, 1); again(id); };
A.tabMove = x => { const [id, n] = x.split('|'); move(S.tabs, S.tabs.indexOf(tabOf(id)), +n); again(id); };
A.blockDel = x => {
  const { t, b } = at(x), o = owned([b]), n = o.items.length + o.entries.length, go = () => { close(); undoable(`${b.title} removed`, () => { drop(o); t.blocks = t.blocks.filter(k => k !== b); }); };
  if (n) ask(`Remove ${b.title}?`, `This also deletes the ${plural(n, 'saved item')} in it.`, 'Remove', go); else go();
};
A.delTab = id => { const t = tabOf(id), o = owned(t.blocks), n = o.items.length + o.entries.length; ask(`Delete ${t.name}?`, n ? `This also deletes the ${plural(n, 'saved item')} in it.` : 'It has nothing saved in it.', 'Delete', () => { undoable(`${t.name} deleted`, () => { drop(o); S.tabs = S.tabs.filter(k => k !== t); }); A.tab('today'); }); };
export const C = {
  look: (el, id) => saveLook(values(el), id), // changes save as they are made
  blockName: (el, x) => { const { b } = at(x); b.title = el.value.trim().slice(0, 60) || b.title; el.value = b.title; commit(); },
  blockToday: (el, x) => { const { b } = at(x); b.today = el.checked; commit(); },
};
A.addBlock = id => {
  const t = tabOf(id), have = new Set(t.blocks.map(b => b.type)), missing = SPECIAL.filter(k => !have.has(k));
  const list = types => types.map(k => html`<button class="opt" data-a="pickBlock" data-x="${id}|${k}">${BLOCKS[k].name}<small>${BLOCKS[k].desc}</small></button>`);
  show(`Add to ${t.name}`, html`<button class="opt" data-a="newList">List<small>Things to buy or do, like groceries. It is kept in Lists</small></button>${list(GENERAL)}${missing.length ? html`<h3 style="margin-top:18px">Planner blocks</h3>${list(missing)}` : ''}`);
};
A.pickBlock = x => {
  const [id, type] = x.split('|'), t = tabOf(id), can = CAN_TODAY.includes(type);
  const put = v => { t.blocks.push(block(type, (v.title || BLOCKS[type].name).slice(0, 60), { today: can && !!v.today, ...(type === 'counter' ? { goal: Math.max(1, +v.goal || 8) } : {}) })); commit(); };
  if (SPECIAL.includes(type)) { close(); return put({ today: can && t.id !== 'today' && !S.tabs.some(k => k.blocks.some(b => b.type === type && b.today)) }); }
  form(`New ${BLOCKS[type].name.toLowerCase()}`, [{ name: 'title', label: 'Name', value: '', required: true }, ...(type === 'counter' ? [{ name: 'goal', label: 'Goal per day', type: 'number', min: 1, max: 100000, value: 8 }] : []), ...(can ? [{ name: 'today', label: 'Show on Today and count in the day score', type: 'check' }] : [])], v => (v.title ? put(v) : false), { ok: 'Add' });
};
