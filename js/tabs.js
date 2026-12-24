// Draws any tab from its saved list of blocks, and holds the + and Edit tab screens.
import { S } from './db.js';
import { html, A, F, BLOCKS, ui, ib, icon, col, show, close, ask, form, fields, commit, undoable, render, fmt, short, plural, values, $ } from './ui.js';
import { TEMPLATES, ICONS, COLORS, GENERAL, SPECIAL, CAN_TODAY, block } from './state.js';
import { today, addDays, uid } from './logic.js';

export const current = () => S.tabs.find(t => t.id === ui.tab) || S.tabs[0];
export const tabRow = () => html`<nav aria-label="Tabs">${S.tabs.map(t => html`<button data-a="tab" data-x="${t.id}" ${t === current() ? html`aria-current="page"` : ''}>${icon(t.icon)}${t.name}</button>`)}<button class="plus" data-a="newTab" aria-label="Add a tab">${icon('plus')}</button></nav>`;
A.tab = id => { ui.tab = id; ui.enter = true; render(); scrollTo(0, 0); };

function heading(t) {
  const edit = ib('edit', `Edit ${t.name} tab`, 'editTab', t.id);
  if (t.id === 'today') return '';
  const nav = t.id === 'calendar' ? '' : t.id === 'money'
    ? html`<div class="nav">${ib('l', 'Previous month', 'month', -1)}<b>${fmt(ui.month + '-01', { month: 'long', year: 'numeric' })}</b>${ib('r', 'Next month', 'month', 1)}</div>`
    : html`<div class="nav">${ib('l', 'Previous day', 'day', addDays(ui.sel, -1))}<b>${ui.sel === today() ? 'Today' : short(ui.sel)}</b>${ib('r', 'Next day', 'day', addDays(ui.sel, 1))}${ui.sel !== today() ? html`<button class="btn" data-a="day" data-x="${today()}">Today</button>` : ''}</div>`;
  return html`<div class="th"><div class="r"><h1>${t.name}</h1>${edit}</div>${nav}</div>`;
}
export function tabView() {
  const t = current();
  return html`${heading(t)}${t.blocks.map(b => html`<div style="display:contents;${col(t.color)}">${BLOCKS[b.type].render(b, t)}</div>`)}
    ${t.blocks.length ? '' : html`<section class="card"><p class="mut">This tab is empty.</p></section>`}
    <button class="btn" style="justify-self:center" data-a="${t.id === 'today' ? 'editTab' : 'addBlock'}" data-x="${t.id}">${icon(t.id === 'today' ? 'edit' : 'plus')}${t.id === 'today' ? 'Edit this tab' : 'Add a block'}</button>`;
}

/* + : name, icon, colour, template */
const look = t => [{ name: 'name', label: 'Name', value: t?.name, required: true }, { name: 'icon', label: 'Icon', type: 'icons', options: ICONS, value: t?.icon || 'list' }, { name: 'color', label: 'Color', type: 'colors', options: Object.keys(COLORS), value: t?.color || 'plum' }];
A.newTab = () => form('New tab', [...look(), { name: 'template', label: 'Start with', type: 'select', value: 'todo', options: Object.entries(TEMPLATES).map(([k, t]) => [k, t.name]) }, { name: 'today', label: 'Show on Today and count in the day score', type: 'check' }], v => {
  if (!v.name) return false;
  const t = { id: uid(), name: v.name.slice(0, 40), icon: v.icon, color: v.color, builtin: false, blocks: TEMPLATES[v.template].blocks().map(b => ({ ...b, today: !!v.today && CAN_TODAY.includes(b.type) })) };
  S.tabs.push(t); ui.tab = t.id; ui.enter = true; commit(); scrollTo(0, 0);
}, { ok: 'Create tab' });

/* Edit tab */
const tabOf = id => S.tabs.find(t => t.id === id);
// Everything stored under a block, so deleting it leaves nothing behind.
function owned(blocks) {
  const ids = new Set(blocks.map(b => b.id)), items = S.items.filter(x => x.block && ids.has(x.block)); items.forEach(x => ids.add(x.id));
  return { items, entries: S.entries.filter(e => ids.has(e.ref)) };
}
const drop = o => { const x = new Set([...o.items, ...o.entries]); S.items = S.items.filter(i => !x.has(i)); S.entries = S.entries.filter(e => !x.has(e)); };
A.editTab = id => {
  const t = tabOf(id), i = S.tabs.indexOf(t), act = (n, l, a, x, off) => ib(n, l, a, `${id}|${x}`, off);
  show(`Edit ${t.name}`, html`<form data-f="look" data-x="${id}" data-c="look">${fields(look(t))}</form>
    <h3 style="margin-top:18px">Blocks</h3>${t.blocks.map((b, n) => html`<div class="edb"><div class="r"><input class="fi" value="${b.title}" maxlength="60" aria-label="Block name" data-c="blockName" data-x="${id}|${b.id}">${act('up', `Move ${b.title} up`, 'blockUp', b.id, !n)}${act('down', `Move ${b.title} down`, 'blockDown', b.id, n === t.blocks.length - 1)}${act('x', `Remove ${b.title}`, 'blockDel', b.id)}</div>
      <div class="ff" style="margin:8px 0 0"><span class="mut sm">${BLOCKS[b.type].name}</span>${CAN_TODAY.includes(b.type) ? html`<label class="chk"><input type="checkbox" data-c="blockToday" data-x="${id}|${b.id}" ${b.today ? html`checked` : ''}>Show on Today</label>` : ''}</div></div>`)}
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
  const t = tabOf(id), have = new Set(S.tabs.flatMap(k => k.blocks).map(b => b.type)), missing = SPECIAL.filter(k => !have.has(k));
  const list = types => types.map(k => html`<button class="opt" data-a="pickBlock" data-x="${id}|${k}">${BLOCKS[k].name}<small>${BLOCKS[k].desc}</small></button>`);
  show(`Add to ${t.name}`, html`${list(GENERAL)}${missing.length ? html`<h3 style="margin-top:18px">Removed from other tabs</h3>${list(missing)}` : ''}`);
};
A.pickBlock = x => {
  const [id, type] = x.split('|'), t = tabOf(id), can = CAN_TODAY.includes(type);
  const put = v => { t.blocks.push(block(type, (v.title || BLOCKS[type].name).slice(0, 60), { today: can && !!v.today, ...(type === 'counter' ? { goal: Math.max(1, +v.goal || 8) } : {}) })); commit(); };
  if (SPECIAL.includes(type)) { close(); return put({ today: can }); }
  form(`New ${BLOCKS[type].name.toLowerCase()}`, [{ name: 'title', label: 'Name', value: '', required: true }, ...(type === 'counter' ? [{ name: 'goal', label: 'Goal per day', type: 'number', min: 1, max: 100000, value: 8 }] : []), ...(can ? [{ name: 'today', label: 'Show on Today and count in the day score', type: 'check' }] : [])], v => (v.title ? put(v) : false), { ok: 'Add' });
};
