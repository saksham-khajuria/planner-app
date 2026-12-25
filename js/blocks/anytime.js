// Tasks without a date: a tile on Today, Work and Life, the page it opens, and the window that picks a day.
import { S } from '../db.js';
import { html, $, A, F, BLOCKS, PAGES, tile, card, check, ib, empty, addForm, commit, undoable, show, close, values, fields, item, ui, col, md, time, render } from '../ui.js';
import { today, addDays, byTodo, isTask, projectOf, dayOf, planFor, hm, listOf, backToList, daysBetween, nextMonday } from '../logic.js';
import { newTodo, whenText, adminOf } from './todo.js';

const home = x => (isTask(x) ? S.tabs.find(t => t.id === 'work') : S.tabs.find(t => t.blocks.some(b => b.id === x.block)));
// Today lists them all; any other tab lists its own.
const pool = id => S.items.filter(x => x.kind === 'todo' && !x.done && (id === 'today' || home(x)?.id === id)).sort(byTodo);
const free = id => pool(id).filter(x => !dayOf(x)), later = id => pool(id).filter(x => dayOf(x) > today());
const dates = (...l) => l.filter(d => d && d <= today());

BLOCKS.anytime = { name: 'Anytime tasks', desc: 'A tile that opens the tasks without a date', render: (b, t) => {
  const n = free(t.id).length, m = later(t.id).length;
  return tile(`anytime|${t.id}`, b.title, [n ? `${n} waiting` : 'Empty', m && `${m} for later`].filter(Boolean).join(' · '), null, '', 'leaf', 'rose');
} };
const row = (all, late) => x => {
  const t = home(x), place = isTask(x) ? projectOf(S, x) : t?.blocks.find(b => b.id === x.block)?.title;
  return html`<li class="row" style="${col(t?.color)}" ${isTask(x) ? html`data-hold="${x.id}"` : ''}>${check(false, 'todo', x.id, x.title)}<button class="t" data-a="${isTask(x) ? 'page' : 'editTodo'}" data-x="${isTask(x) ? 'task|' : ''}${x.id}"><span class="tx">${x.title}</span><small>${[all && t?.name, place, x.mins && `${hm(x.mins)} planned`, late && whenText(x)].filter(Boolean).join(' · ')}</small>${x.note ? html`<small class="note">${x.note}</small>` : ''}</button>${late ? '' : html`<button class="btn" data-a="planOn" data-x="${x.id}|0" aria-label="Do ${x.title} today">Today</button>`}${ib('cal', `Pick a day for ${x.title}`, 'plan', x.id)}</li>`;
};
BLOCKS.anytime.full = (b, t) => { const l = free(t.id); return card(b, l.length ? html`<ul>${l.map(row(t.id === 'today'))}</ul>` : empty('Nothing here. Add things you want to do one day.'), html`<button class="btn" data-a="page" data-x="anytime|${t.id}">Open</button>`); };
A.anyKind = k => { ui.anyKind = k; render(); };
PAGES.anytime = id => {
  const t = S.tabs.find(k => k.id === id); if (!t) return;
  const all = id === 'today', l = free(id), m = later(id), kind = all ? ui.anyKind || 'life' : id, can = kind === 'work' || (kind === 'life' && adminOf());
  return { title: t.blocks.find(b => b.type === 'anytime')?.title || 'Anytime tasks', color: t.color, body: html`${card({ id: 'free', title: 'No date' }, html`${l.length ? html`<ul>${l.map(row(all))}</ul>` : empty('Nothing here. Add things you want to do one day.')}
    ${all ? html`<div class="seg" style="margin-top:12px" role="group" aria-label="Add to">${[['life', 'Life'], ['work', 'Work']].map(([k, n]) => html`<button data-a="anyKind" data-x="${k}" aria-pressed="${k === kind}">${n}</button>`)}</div>` : ''}${can ? addForm('anytime', kind, 'Add a task with no date') : ''}`, l.length ? html`<span class="mut sm num">${l.length}</span>` : '')}
    ${m.length ? card({ id: 'later', title: 'Later' }, html`<ul>${m.map(row(all, true))}</ul>`, html`<span class="mut sm num">${m.length}</span>`) : ''}` };
};
F.anytime = (v, k) => { if (v.title) { newTodo({ title: v.title, ...(k === 'work' ? { project: '' } : { block: adminOf().id }) }); commit(); return true; } };

/* pick a day */
const name = d => (d === today() ? 'today' : d === addDays(today(), 1) ? 'tomorrow' : md(d));
// Saving says so with Undo, unless the window that asked for the day (Plan today) shows that itself.
const keep = (...a) => { const f = ui.keep || undoable; ui.keep = null; f(...a); };
function put(x, day, at, due = x.due) {
  const y = { ...x, due }, moved = planFor(y, day, at), was = dayOf(x), had = x.due && x.due !== today();
  const l = !day && listOf(S, x.want); keep(l ? `${x.title}: back on ${l.title}` : day ? `${x.title}: ${name(day)}${at ? ` at ${time(at)}` : ''}${moved && had ? '. Its due date moved too' : ''}` : `${x.title}: no date`, () => { const k = item(x.id); k.due = due; planFor(k, day, at); if (!day) backToList(S, k); }, dates(was, dayOf(y)));
}
const monday = () => daysBetween(today(), nextMonday(today()));
A.plan = id => {
  ui.keep = null; const x = item(id), d = dayOf(x);
  show('When will you do it?', html`<p>${x.title}</p>${d ? html`<p class="mut sm">Now: ${whenText(x)}</p>` : ''}
    <div class="add" style="flex-wrap:wrap">${[['0', 'Today'], ['1', 'Tomorrow'], ...(monday() > 1 ? [[monday(), 'Monday']] : [])].map(([n, t]) => html`<button class="btn" data-a="planOn" data-x="${id}|${n}">${t}</button>`)}${d ? html`<button class="btn" data-a="planOn" data-x="${id}|">No date</button>` : ''}</div>
    <form data-f="plan" data-x="${id}" style="margin-top:14px">${fields([{ name: 'day', label: 'Another day', type: 'date', value: x.plan }, { name: 'at', label: 'Time (optional)', type: 'time', value: x.at }, { name: 'due', label: 'Due date (optional)', type: 'date', value: x.due }])}<div class="fa"><button class="btn p">Save</button></div></form>`);
};
A.planOn = v => { const [id, n] = v.split('|'), f = $('#dlg').open && $('#dlg form[data-f=plan]'), at = f ? values(f).at.slice(0, 5) : ''; close(); put(item(id), n === '' ? '' : addDays(today(), +n), at); };
F.plan = (v, id) => {
  const x = item(id), at = v.at.slice(0, 5); close();
  if (v.day) return void put(x, v.day, at, v.due);
  const was = dayOf(x); keep(v.due ? `${x.title}: due ${name(v.due)}${at ? ` at ${time(at)}` : ''}` : `${x.title}: no date`, () => { const k = item(id); planFor(k, ''); if (v.due) { k.due = v.due; if (at) k.at = at; } }, dates(was, v.due));
};
