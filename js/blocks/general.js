// Goal, events and notes.
import { S } from '../db.js';
import { html, A, F, BLOCKS, card, check, ib, icon, empty, addForm, commit, undoable, form, edit, item, add, ui, fmt, time, md, plural, render, col } from '../ui.js';
import { bar } from '../charts.js';
import { today, daysBetween, pct, uid, logCost, splitNote } from '../logic.js';
import { costFields, readCost, costText } from './todo.js';

const remove = (x, msg) => ({ del: () => undoable(msg, () => { S.items = S.items.filter(i => i !== x); }, [x.date].filter(d => d && d <= today())) });

/* goals */
const goalFields = g => [{ name: 'title', label: 'Goal', value: g?.title, required: true }, { name: 'date', label: 'Target date (optional)', type: 'date', value: g?.date }];
A.newGoal = block => form('New goal', goalFields(), v => { if (!v.title) return false; add({ kind: 'goal', block, title: v.title, date: v.date, ms: [] }); commit(); });
A.editGoal = id => { const g = item(id); edit('Edit goal', goalFields(g), v => { if (!v.title) return false; g.title = v.title; g.date = v.date; commit(); }, remove(g, 'Goal deleted')); };
F.ms = (v, id) => { if (v.title) { item(id).ms.push({ id: uid(), title: v.title, done: false }); commit(); return true; } };
A.ms = x => { const [id, m] = x.split('|'), s = item(id).ms.find(i => i.id === m); undoable(`${s.title}: ${s.done ? 'not done' : 'done'}`, () => { s.done = !s.done; }); };
A.delMs = x => { const [id, m] = x.split('|'), g = item(id); undoable('Milestone deleted', () => { g.ms = g.ms.filter(i => i.id !== m); }); };
BLOCKS.goal = { name: 'Goal', desc: 'A target date, milestones and progress', render: b => {
  const l = S.items.filter(x => x.kind === 'goal' && x.block === b.id);
  return card(b, l.length ? l.map(g => {
    const p = pct(g.ms.filter(m => m.done).length, g.ms.length), left = g.date ? daysBetween(today(), g.date) : null;
    return html`<div style="margin-bottom:20px"><div class="ch" style="margin:0"><h3>${g.title}</h3>${ib('edit', `Edit ${g.title}`, 'editGoal', g.id)}</div><p class="mut sm">${left === null ? 'No target date' : `${fmt(g.date, { month: 'short', day: 'numeric', year: 'numeric' })} · ${left > 0 ? plural(left, 'day') + ' to go' : left === 0 ? 'today' : 'date has passed'}`}</p><div class="big num" style="margin:6px 0">${p}%</div>${bar(p, g.title)}
      <ul>${g.ms.map(m => html`<li class="row ${m.done ? 'done' : ''}">${check(m.done, 'ms', `${g.id}|${m.id}`, m.title)}<span class="t"><span class="tx">${m.title}</span></span>${ib('x', `Delete ${m.title}`, 'delMs', `${g.id}|${m.id}`)}</li>`)}</ul>${addForm('ms', g.id, 'Add a milestone')}</div>`;
  }) : empty('No goals yet. Tap + Goal to add one.'), html`<button class="btn" data-a="newGoal" data-x="${b.id}">${icon('plus')}Goal</button>`);
} };

/* events */
export const eventRow = (e, color) => html`<li class="row ev ${e.done ? 'done' : ''}" style="${col(color)}"><span class="dt">${fmt(e.date, { month: 'short' })}<b>${+e.date.slice(8)}</b></span><button class="t" data-a="editEvent" data-x="${e.id}"><span class="tx">${e.title}</span><small>${fmt(e.date, { weekday: 'short' })}${e.time ? ' · ' + time(e.time) : ''}</small></button></li>`;
const eventFields = (e, plain) => [{ name: 'title', label: 'Title', value: e.title, required: true }, { name: 'date', label: 'Date', type: 'date', value: e.date, required: true }, { name: 'time', label: 'Time (optional)', type: 'time', value: e.time }, ...costFields(e), { name: 'note', label: 'Note (optional)', type: 'area', value: e.note }, ...(plain ? [{ name: 'cat', label: 'Category', type: 'select', value: e.cat, options: [['personal', 'Personal'], ['work', 'Work']] }] : [])];
const readEvent = (e, v) => ({ title: v.title, date: v.date || e.date, time: v.time.slice(0, 5), cat: v.cat || e.cat, note: v.note });
export const newEventItem = o => add({ kind: 'event', block: '', time: '', cat: 'personal', done: '', note: '', ...o });
A.event = id => { const e = item(id), d = ui.sel > today() ? today() : ui.sel; undoable(`${e.title}: ${e.done ? 'not done' : `done${costText(e)}`}`, () => { e.done = e.done ? '' : d; logCost(S, e); }, [e.date, d].filter(k => k <= today())); };
export function newEvent(date, block = '') { const e = { title: '', date, time: '', cat: 'personal', note: '' }; form('New event', eventFields(e, !block), v => { if (!v.title) return false; readCost(newEventItem({ block, ...readEvent(e, v) }), v); commit(v.date <= today() && v.date); }); }
A.newEvent = block => newEvent(ui.sel, block);
A.editEvent = id => { const e = item(id); edit('Edit event', eventFields(e, !e.block), v => { if (!v.title) return false; const old = e.date; Object.assign(e, readEvent(e, v)); readCost(e, v); commit(old, e.date); }, remove(e, 'Event deleted')); };
BLOCKS.events = { name: 'Events', desc: 'Dated items, also shown in Calendar', render: (b, t) => {
  const l = S.items.filter(x => x.kind === 'event' && x.block === b.id && x.date >= today()).sort((a, c) => (a.date + a.time).localeCompare(c.date + c.time)).slice(0, 8);
  return card(b, l.length ? html`<ul>${l.map(e => eventRow(e, t.color))}</ul>` : empty('Nothing coming up. Tap + Event to add one.'), html`<button class="btn" data-a="newEvent" data-x="${b.id}">${icon('plus')}Event</button>`);
} };

/* notes: ones written by the logger have no block and appear in the first Notes block */
const firstNotes = () => S.tabs.flatMap(t => t.blocks).find(b => b.type === 'notes')?.id;
// Either one is enough: details with no title lend it their first line.
export const readNote = (title, text) => (title ? { title, text } : splitNote(text));
const noteFields = n => [{ name: 'title', label: 'Title', value: n?.title, focus: !n }, { name: 'text', label: 'Details', type: 'area', value: n?.text }, { name: 'date', label: 'Date', type: 'date', value: n?.date || today() }];
A.newNote = block => form('New note', noteFields(), v => { if (!v.title && !v.text) return false; add({ kind: 'note', block, ...readNote(v.title, v.text), date: v.date || today() }); commit(); });
export const noteRow = (cut = '') => n => html`<li class="row"><button class="t" data-a="editNote" data-x="${n.id}">${n.title ? html`<span class="tx nt">${n.title}</span>` : ''}${n.text ? html`<span class="note ${n.title ? 'nd' : ''} ${cut}">${n.text}</span>` : ''}<small>${md(n.date)}</small></button></li>`;
A.editNote = id => { const n = item(id); edit('Edit note', noteFields(n), v => { if (!v.title && !v.text) return false; n.title = v.title; n.text = v.text; n.date = v.date || n.date; commit(); }, remove(n, 'Note deleted')); };
A.moreNotes = id => { ui['n' + id] = !ui['n' + id]; render(); };
BLOCKS.notes = { name: 'Notes', desc: 'A title and the details', render: (b, t) => {
  const l = S.items.filter(x => x.kind === 'note' && (x.block === b.id || (!x.block && firstNotes() === b.id))).reverse(), all = ui['n' + b.id];
  if (!l.length && t.id === 'today') return ''; // + adds a note
  return card(b, html`${l.length ? html`<ul>${(all ? l : l.slice(0, 5)).map(noteRow('two'))}</ul>` : empty('No notes yet. Tap + Note to add one.')}${l.length > 5 ? html`<button class="btn" data-a="moreNotes" data-x="${b.id}">${all ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}`, html`<button class="btn" data-a="newNote" data-x="${b.id}">${icon('plus')}Note</button>`);
} };
