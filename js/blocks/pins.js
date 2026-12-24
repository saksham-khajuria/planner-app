// Things pinned by hand: up to three in Life, two small ones under "Working on" in Work. Also the latest notes.
import { S } from '../db.js';
import { html, A, F, $, BLOCKS, PAGES, card, check, tile, icon, ib, empty, addForm, commit, show, item, ui, md } from '../ui.js';
import { today, weekOf, didDates, isTask, projectOf, byTodo, timeOn, hm } from '../logic.js';
import { newTodo, dueText } from './todo.js';

const MAX = { work: 2, life: 3 }, kindOf = t => (t.id === 'work' ? 'work' : 'life');
const areaName = x => S.tabs.flatMap(t => t.blocks).find(b => b.id === x.block)?.title || '';
const pool = k => S.items.filter(x => (k === 'work' ? isTask(x) && !x.done && x.id !== S.focus : x.kind === 'rhythm' || (x.kind === 'todo' && !isTask(x) && !x.done)));
const pinned = k => pool(k).filter(x => x.pin).sort((a, b) => a.pin - b.pin).slice(0, MAX[k]);
const due = x => (x.due ? `${x.due < today() ? 'overdue, ' : 'due '}${dueText(x.due)}` : '');
function about(x) {
  if (isTask(x)) return [projectOf(S, x) || 'No project', due(x)];
  if (x.kind === 'todo') return [areaName(x), x.mins && `${hm(x.mins)} planned`, due(x)];
  const time = timeOn(S, new Set([x.id]), weekOf(ui.sel)).get(x.id); return [areaName(x), time && `${hm(time)} this week`];
}
const sub = x => about(x).filter(Boolean).join(' · ');

A.pins = k => {
  const on = pinned(k), full = on.length >= MAX[k], rest = pool(k).filter(x => !on.includes(x)).sort((a, b) => (a.kind === 'rhythm') - (b.kind === 'rhythm') || byTodo(a, b)), y = $('#dlg').open ? $('#dlg').scrollTop : 0;
  const row = (x, is) => html`<button class="opt ${is ? 'on' : ''}" data-a="pin" data-x="${k}|${x.id}" aria-pressed="${is}" ${!is && full ? html`disabled` : ''}>${x.title}<small>${sub(x)}</small></button>`;
  const group = (name, l) => (l.length ? html`<h3 style="margin-top:16px">${name}</h3>${l.map(x => row(x, false))}` : '');
  show(k === 'work' ? 'Pin 2 tasks' : 'Pin your top 3', html`<p class="mut sm">${full ? `That is ${MAX[k]}. Tap a pinned one to take it off.` : 'Tap to pin. Tap a pinned one to take it off.'}</p>${on.map(x => row(x, true))}
    ${full ? '' : addForm('pinNew', k, k === 'work' ? 'Or type a new task' : 'Or type a new to-do')}${k === 'work' ? group('Open tasks', rest) : html`${group('To-dos', rest.filter(x => x.kind === 'todo'))}${group('Activities', rest.filter(x => x.kind === 'rhythm'))}`}
    <div class="fa"><button class="btn p" data-a="close">Done</button></div>`);
  $('#dlg').scrollTop = y;
};
A.pin = v => { const [k, id] = v.split('|'), x = item(id), on = pinned(k).includes(x); if (on) delete x.pin; else if (pinned(k).length < MAX[k]) x.pin = Date.now(); commit(); A.pins(k); };
A.unpin = id => { delete item(id).pin; commit(); };
// A new to-do goes to Admin, like one from the logger without an area.
F.pinNew = (v, k) => {
  if (!v.title || pinned(k).length >= MAX[k]) return;
  const areas = S.tabs.find(t => t.id === 'life').blocks.filter(b => ['area', 'todo'].includes(b.type)), to = areas.find(b => /^admin$/i.test(b.title)) || areas[0]; if (k === 'life' && !to) return;
  newTodo({ title: v.title, pin: Date.now(), ...(k === 'work' ? { project: '' } : { block: to.id }) }); commit(); A.pins(k);
};

BLOCKS.pins = { name: 'Pinned', desc: 'The few things you want in front of you', render: (b, t) => {
  const k = kindOf(t), l = pinned(k), open = pool(k).length;
  if (k === 'work') {
    const slot = text => html`<button class="card tile slot" data-a="pins" data-x="work">${icon('plus')}${text}</button>`;
    if (!l.length) return open ? html`<div class="tiles mini">${slot('Pin up to 2 other tasks')}</div>` : '';
    return html`<div class="sec"><span class="lab">${b.title}</span><button class="btn" data-a="pins" data-x="work">Change</button></div><div class="tiles mini">${l.map(x => tile(`task|${x.id}`, x.title, sub(x)))}${l.length < 2 ? slot('Pin one more') : ''}</div>`;
  }
  const off = ui.sel > today();
  return card(b, l.length ? html`<ul>${l.map(x => { const act = x.kind === 'rhythm', on = act && didDates(S, x.id).includes(ui.sel); return html`<li class="row ${on ? 'done' : ''}">${act && off ? html`<span class="ck" style="opacity:.35"></span>` : check(on, act ? 'did' : 'todo', x.id, x.title)}<button class="t" data-a="${act ? 'page' : 'editTodo'}" data-x="${act ? `area|${x.block}` : x.id}"><span class="tx">${x.title}</span><small>${sub(x)}</small></button>${ib('x', `Unpin ${x.title}`, 'unpin', x.id)}</li>`; })}</ul>` : empty('Pin up to 3 things you want to do.'),
    html`<button class="btn" data-a="pins" data-x="life">${l.length ? 'Change' : html`${icon('plus')}Pin`}</button>`);
} };

/* the latest notes from everywhere, with the rest on a page */
const notes = () => S.items.filter(x => x.kind === 'note').map((n, i) => ({ n, i })).sort((a, b) => b.n.date.localeCompare(a.n.date) || b.i - a.i).map(x => x.n);
const noteRow = clamp => n => html`<li class="row"><button class="t" data-a="editNote" data-x="${n.id}"><span class="note ${clamp ? 'two' : ''}">${n.text}</span><small>${md(n.date)}</small></button></li>`;
const plus = html`<button class="btn" data-a="newNote" data-x="">${icon('plus')}Note</button>`;
BLOCKS.latest = { name: 'Latest notes', desc: 'Your three newest notes', render: b => {
  const l = notes();
  return card(b, html`${l.length ? html`<ul>${l.slice(0, 3).map(noteRow(true))}</ul>` : empty('No notes yet. Tap + Note, or log one.')}${l.length > 3 ? html`<button class="btn" data-a="page" data-x="notes|">See all ${l.length}</button>` : ''}`, plus);
} };
PAGES.notes = () => { const l = notes(); return { title: 'Notes', color: S.tabs.find(t => t.id === 'life').color, body: html`<section class="card"><div class="ch"><span class="mut sm">Newest first</span>${plus}</div>${l.length ? html`<ul>${l.map(noteRow())}</ul>` : empty('No notes yet.')}</section>` }; };
