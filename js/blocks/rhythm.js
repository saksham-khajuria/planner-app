import { S } from '../db.js';
import { html, A, F, BLOCKS, card, check, ib, icon, empty, addForm, commit, undoable, since, form, edit, item, add, ui, md, short, close, render as redraw } from '../ui.js';
import { bars } from '../charts.js';
import { today, didDates, nextDue, rhythmText, weekOf, perWeek, tally, monday, daysBetween, pct, uid, makeDaily } from '../logic.js';
import { todoList, actDay, newTodo } from './todo.js';

const did = id => S.entries.filter(e => e.kind === 'did' && e.itemId === id);
const latest = id => did(id).sort((a, b) => a.date.localeCompare(b.date)).pop();
function rhythmRow(r) {
  const dates = didDates(S, r.id), last = latest(r.id), due = nextDue(r, dates), now = today();
  const next = due === null || due <= now ? 'due now' : `next ${md(due)}`;
  const t = tally(r, dates, monday(ui.sel));
  return html`<li class="row">${ui.sel > now ? html`<span class="ck" style="opacity:.35"></span>` : check(dates.includes(ui.sel), 'did', r.id, r.title)}<button class="t" data-a="editRhythm" data-x="${r.id}">${r.title}<small>${rhythmText(r)} · ${next}</small>${last ? html`<small>Last ${md(last.date)}${last.note ? `: ${last.note}` : ''}${last.mins ? ` (${last.mins} min)` : ''}</small>` : ''}</button><span class="mut sm num">${t.n}/${t.of}</span>${last ? ib('pen', `Note for ${r.title}`, 'didNote', last.id) : ''}</li>`;
}
function toggle(id, d) {
  const old = did(id).filter(e => e.date === d);
  const name = item(id).title, on = d === today() ? '' : ` on ${md(d)}`;
  if (old.length) return undoable(`${name}${on}: removed`, () => { S.entries = S.entries.filter(e => !old.includes(e)); }, since(d));
  const e = { id: uid(), kind: 'did', itemId: id, date: d, note: '', mins: 0 };
  undoable(`${name}${on}: done`, () => { S.entries.push(e); }, since(d), ['Add note', () => A.didNote(e.id)]);
}
A.did = id => toggle(id, actDay());
A.didNote = id => { const e = S.entries.find(x => x.id === id); if (!e) return; edit(`${item(e.itemId).title}, ${short(e.date)}`, [{ name: 'note', label: 'What did you do?', value: e.note }, { name: 'mins', label: 'Minutes (optional)', type: 'number', min: 0, max: 1440, value: e.mins || '' }], v => { e.note = v.note; e.mins = Math.min(1440, Math.max(0, Math.round(+v.mins || 0))); commit(e.date); }); };
const per = [['day', 'Every day'], ['week', 'times a week'], ['month', 'times a month'], ['days', 'days apart']];
const rhythmFields = r => [{ name: 'title', label: 'Activity', value: r?.title, required: true }, { name: 'per', label: 'Repeats', type: 'select', value: !r || (r.per === 'days' && r.n === 1) ? 'day' : r.per, options: per }, { name: 'n', label: 'How many (not used for every day)', type: 'number', min: 1, max: 365, value: r?.n ?? 3, required: true }];
const read = v => (v.per === 'day' ? { title: v.title, per: 'days', n: 1 } : { title: v.title, per: v.per, n: Math.max(1, Math.min({ week: 7, month: 28, days: 365 }[v.per], Math.round(+v.n) || 1)) });
const areas = () => S.tabs.flatMap(t => t.blocks.filter(b => ['area', 'rhythm'].includes(b.type)).map(b => [b.id, `${t.name}: ${b.title}`]));
A.newRhythm = block => form('New activity', [...rhythmFields(), ...(block ? [] : [{ name: 'home', label: 'Area', type: 'select', options: areas() }])], v => { if (!v.title) return false; add({ kind: 'rhythm', block: block || v.home, from: today(), ...read(v) }); commit(); });
// The box at the foot of an area: daily unless "One time" is chosen.
A.areaKind = x => { const [id, k] = x.split('|'); ui['once' + id] = k === 'once'; redraw(); };
F.area = (v, id) => {
  if (!v.title) return;
  if (ui['once' + id]) { const d = ui.sel; newTodo({ title: v.title, block: id, due: d }); commit(d <= today() ? d : ''); } else { add({ kind: 'rhythm', block: id, title: v.title, per: 'days', n: 1, from: today() }); commit(); }
  return true;
};
A.daily = id => { close(); const x = item(id); undoable(`${x.title}: now on every day's list`, () => makeDaily(S, id, today()), since(x.done || today())); };
A.editRhythm = id => { const r = item(id); edit('Edit activity', rhythmFields(r), v => { if (!v.title) return false; Object.assign(r, read(v)); commit(); }, { del: () => undoable('Activity deleted', () => { S.items = S.items.filter(i => i !== r); S.entries = S.entries.filter(e => e.itemId !== id); }) }); };

function render(b, todos) {
  const rs = S.items.filter(x => x.kind === 'rhythm' && x.block === b.id), ids = new Set(rs.map(r => r.id)), week = weekOf(ui.sel);
  const list = todos ? S.items.filter(x => x.kind === 'todo' && x.block === b.id) : [];
  const es = S.entries.filter(e => e.kind === 'did' && ids.has(e.itemId)), inWeek = es.filter(e => week.includes(e.date));
  const touched = [...es.map(e => e.date), ...list.filter(x => x.done).map(x => x.done)].filter(d => d <= today()).sort(), last = touched.at(-1);
  const status = !last ? '' : last >= weekOf(today())[0] ? 'Touched this week' : 'Not touched this week';
  const ago = last ? daysBetween(last, today()) : 0;
  const weekly = rs.filter(r => r.per === 'week'), goal = weekly.reduce((a, r) => a + r.n, 0), got = weekly.reduce((a, r) => a + Math.min(r.n, new Set(inWeek.filter(e => e.itemId === r.id).map(e => e.date)).size), 0);
  const chart = b.chart || !todos;
  return card(b, html`${last ? html`<p class="mut sm">${status} · ${ago === 0 ? 'last active today' : ago === 1 ? '1 day since last' : `${ago} days since last`}</p>` : ''}
    ${chart && es.length ? html`<div class="stats"><div><span class="lab">Minutes this week</span><div class="big num">${inWeek.reduce((a, e) => a + e.mins, 0)}</div></div>${goal ? html`<div><span class="lab">Week's goal</span><div class="big num">${pct(got, goal)}%</div></div>` : ''}</div>` : ''}
    ${rs.length ? html`<ul>${rs.map(rhythmRow)}</ul>` : empty(todos ? 'Nothing repeating yet. Add something you do often below.' : 'No activities yet. Tap + Activity to add something you repeat.')}
    ${chart && es.length ? html`<h3>Per week</h3>${bars(perWeek(es, ui.sel, 8).map((w, i) => ({ n: w.n, label: `${+w.from.slice(5, 7)}/${+w.from.slice(8)}`, on: i === 7 })), `${b.title} per week`)}` : ''}
    ${todos ? html`${list.length ? html`<h3>One-time to-dos</h3>` : ''}${todoList(list, b.id)}<div class="seg" style="margin-top:14px" role="group" aria-label="What to add">${[['daily', 'Every day'], ['once', 'One time']].map(([k, n]) => html`<button data-a="areaKind" data-x="${b.id}|${k}" aria-pressed="${(k === 'once') === !!ui['once' + b.id]}">${n}</button>`)}</div>${addForm('area', b.id, ui['once' + b.id] ? 'Add a one-time to-do' : 'Add an activity')}` : ''}`, html`<button class="btn" data-a="newRhythm" data-x="${b.id}">${icon('plus')}Activity</button>`);
}
BLOCKS.rhythm = { name: 'Rhythm', desc: 'Things you repeat, like 3 times a week', render: b => render(b, false) };
BLOCKS.area = { name: 'Area', desc: 'Repeating activities and to-dos together', render: b => render(b, true) };
