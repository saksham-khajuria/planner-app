// Goal, events and notes.
import { S } from '../db.js';
import { html, A, F, BLOCKS, card, check, ib, icon, empty, addForm, commit, undoable, form, item, add, ui, fmt, time, md, plural, render, col } from '../ui.js';
import { bar } from '../charts.js';
import { today, daysBetween, pct, uid } from '../logic.js';

const remove = (x, msg) => ({ del: () => undoable(msg, () => { S.items = S.items.filter(i => i !== x); }) });

/* goals */
const goalFields = g => [{ name: 'title', label: 'Goal', value: g?.title, required: true }, { name: 'date', label: 'Target date (optional)', type: 'date', value: g?.date }];
A.newGoal = block => form('New goal', goalFields(), v => { if (!v.title) return false; add({ kind: 'goal', block, title: v.title, date: v.date, ms: [] }); commit(); });
A.editGoal = id => { const g = item(id); form('Edit goal', goalFields(g), v => { if (!v.title) return false; g.title = v.title; g.date = v.date; commit(); }, remove(g, 'Goal deleted')); };
F.ms = (v, id) => { if (v.title) { item(id).ms.push({ id: uid(), title: v.title, done: false }); commit(); return true; } };
A.ms = x => { const [id, m] = x.split('|'), s = item(id).ms.find(i => i.id === m); s.done = !s.done; commit(); };
A.delMs = x => { const [id, m] = x.split('|'), g = item(id); undoable('Milestone deleted', () => { g.ms = g.ms.filter(i => i.id !== m); }); };
BLOCKS.goal = { name: 'Goal', desc: 'A target date, milestones and progress', render: b => {
  const l = S.items.filter(x => x.kind === 'goal' && x.block === b.id);
  return card(b, l.length ? l.map(g => {
    const p = pct(g.ms.filter(m => m.done).length, g.ms.length), left = g.date ? daysBetween(today(), g.date) : null;
    return html`<div style="margin-bottom:20px"><div class="ch" style="margin:0"><h3>${g.title}</h3>${ib('edit', `Edit ${g.title}`, 'editGoal', g.id)}</div><p class="mut sm">${left === null ? 'No target date' : `${fmt(g.date, { month: 'short', day: 'numeric', year: 'numeric' })} · ${left > 0 ? plural(left, 'day') + ' to go' : left === 0 ? 'today' : 'date has passed'}`}</p><div class="big num" style="margin:6px 0">${p}%</div>${bar(p, g.title)}
      <ul>${g.ms.map(m => html`<li class="row ${m.done ? 'done' : ''}">${check(m.done, 'ms', `${g.id}|${m.id}`, m.title)}<span class="t"><span class="tx">${m.title}</span></span>${ib('x', `Delete ${m.title}`, 'delMs', `${g.id}|${m.id}`)}</li>`)}</ul>${addForm('ms', g.id, 'Add a milestone')}</div>`;
  }) : empty('No goals yet.'), html`<button class="btn" data-a="newGoal" data-x="${b.id}">${icon('plus')}Goal</button>`);
} };

/* events */
export const eventRow = (e, color) => html`<li class="row ev" style="${col(color)}"><span class="dt">${fmt(e.date, { month: 'short' })}<b>${+e.date.slice(8)}</b></span><button class="t" data-a="editEvent" data-x="${e.id}">${e.title}<small>${fmt(e.date, { weekday: 'short' })}${e.time ? ' · ' + time(e.time) : ''}</small></button></li>`;
const eventFields = (e, plain) => [{ name: 'title', label: 'Title', value: e.title, required: true }, { name: 'date', label: 'Date', type: 'date', value: e.date, required: true }, { name: 'time', label: 'Time (optional)', type: 'time', value: e.time }, ...(plain ? [{ name: 'cat', label: 'Category', type: 'select', value: e.cat, options: [['personal', 'Personal'], ['work', 'Work']] }] : [])];
const readEvent = (e, v) => ({ title: v.title, date: v.date || e.date, time: v.time.slice(0, 5), cat: v.cat || e.cat });
export function newEvent(date, block = '') { const e = { title: '', date, time: '', cat: 'personal' }; form('New event', eventFields(e, !block), v => { if (!v.title) return false; add({ kind: 'event', block, ...readEvent(e, v) }); commit(); }); }
A.newEvent = block => newEvent(ui.sel, block);
A.editEvent = id => { const e = item(id); form('Edit event', eventFields(e, !e.block), v => { if (!v.title) return false; Object.assign(e, readEvent(e, v)); commit(); }, remove(e, 'Event deleted')); };
BLOCKS.events = { name: 'Events', desc: 'Dated items, also shown in Calendar', render: (b, t) => {
  const l = S.items.filter(x => x.kind === 'event' && x.block === b.id && x.date >= today()).sort((a, c) => (a.date + a.time).localeCompare(c.date + c.time)).slice(0, 8);
  return card(b, l.length ? html`<ul>${l.map(e => eventRow(e, t.color))}</ul>` : empty('Nothing coming up.'), html`<button class="btn" data-a="newEvent" data-x="${b.id}">${icon('plus')}Event</button>`);
} };

/* notes: ones written by the logger have no block and appear in the first Notes block */
const firstNotes = () => S.tabs.flatMap(t => t.blocks).find(b => b.type === 'notes')?.id;
A.newNote = block => form('New note', [{ name: 'text', label: 'Note', type: 'area', required: true }], v => { if (!v.text) return false; add({ kind: 'note', block, text: v.text, date: today() }); commit(); });
A.editNote = id => { const n = item(id); form('Edit note', [{ name: 'text', label: 'Note', type: 'area', value: n.text, required: true }], v => { if (!v.text) return false; n.text = v.text; commit(); }, remove(n, 'Note deleted')); };
A.moreNotes = id => { ui['n' + id] = !ui['n' + id]; render(); };
BLOCKS.notes = { name: 'Notes', desc: 'Free text', render: b => {
  const l = S.items.filter(x => x.kind === 'note' && (x.block === b.id || (!x.block && firstNotes() === b.id))).reverse(), all = ui['n' + b.id];
  return card(b, html`${l.length ? html`<ul>${(all ? l : l.slice(0, 5)).map(n => html`<li class="row"><button class="t" data-a="editNote" data-x="${n.id}"><span class="note">${n.text}</span><small>${md(n.date)}</small></button></li>`)}</ul>` : empty('No notes yet.')}${l.length > 5 ? html`<button class="btn" data-a="moreNotes" data-x="${b.id}">${all ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}`, html`<button class="btn" data-a="newNote" data-x="${b.id}">${icon('plus')}Note</button>`);
} };
