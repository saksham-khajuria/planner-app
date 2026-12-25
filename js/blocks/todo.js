import { S } from '../db.js';
import { html, A, F, BLOCKS, card, check, ib, icon, time, empty, addForm, commit, undoable, toast, edit, form, cash, close, item, add, ui, col, md, plural, render } from '../ui.js';
import { bar } from '../charts.js';
import { today, byTodo, PRI, pct, topFor, isTask, pruneProject, activityFor, logDid, hm, dayOf, catsOf, setCost, logCost, moveCost, guessCat, askOf, setAsk, counts, unitOf, costId, listOf, backToList, asksMore } from '../logic.js';

const PCOL = ['', 'sage', 'peach', 'coral'];
export const actDay = () => (ui.sel > today() ? today() : ui.sel); // ticks on a future day count for today
// Hours and minutes side by side, for the time spent on an activity or planned for it.
export const timeFields = (n = 0) => [{ name: 'hours', label: 'Hours (optional)', type: 'number', min: 0, max: 24, value: Math.floor(n / 60) || '' }, { name: 'mins', label: 'Minutes (optional)', type: 'number', min: 0, max: 1440, value: n % 60 || '' }];
export const readTime = v => Math.min(1440, Math.max(0, Math.round((+v.hours || 0) * 60 + (+v.mins || 0))));
// What a quick log tile asks for. The unit only shows for a number.
export const askFields = r => [{ name: 'ask', label: 'When I tap it, ask for', type: 'select', value: r ? askOf(r) : '', options: [...(r ? [] : [['', 'Pick for me']]), ['mins', 'Minutes'], ['count', 'A number, like pages'], ['both', 'Minutes and a number'], ['none', 'Nothing, just tick it']] }, { name: 'unit', label: 'What do you count?', value: r && counts(r) ? unitOf(r) : '', hint: 'pages' }];
export const readAsk = (r, v) => setAsk(r, v.ask, v.unit);
// What it cost. The category only shows once there is a price, and can be left to the planner.
export const costFields = (x, o = {}) => [{ name: 'cost', label: 'Price (optional)', type: 'number', min: 0, step: '0.01', value: x?.cost || '', hint: '0.00', ...o }, { name: 'costCat', label: 'Money category', type: 'select', value: x?.costCat || '', options: [['', 'Pick for me'], ...catsOf(S).map(c => [c, c])] }];
export const readCost = (x, v) => { if ('cost' in v) { setCost(x, v.cost, v.costCat); if (x.id) logCost(S, x); } };
export const costText = x => (x.cost ? `, ${cash(x.cost)} logged in Money` : '');
A.price = id => { // from the message after ticking something off
  const x = item(id) || S.entries.find(e => e.id === id); if (!x) return;
  form('What did it cost?', costFields(x, { label: 'Price', required: true, focus: true, min: 0.01 }), v => { if (!(+v.cost > 0)) return false; undoable(`${cash(+v.cost)} logged in Money`, () => { const k = item(id) || S.entries.find(e => e.id === id); if (k) readCost(k, v); }); }, { ok: 'Log it' });
};
export const dueText = d => (!d ? '' : d === today() ? 'today' : md(d));
// When it is planned and due, for any row: "planned Dec 26 · due Dec 28 · 3:00 PM". Nothing when it has no date.
export const whenText = x => [x.plan && x.plan !== x.due && `planned ${dueText(x.plan)}`, x.due && `${!x.done && x.due < today() ? 'overdue,' : 'due'} ${dueText(x.due)}`, x.at && dayOf(x) && time(x.at)].filter(Boolean).join(' · ');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// Where a Life to-do goes when no area is named.
export const adminOf = () => { const l = S.tabs.find(t => t.id === 'life').blocks.filter(b => ['area', 'todo'].includes(b.type)); return l.find(b => /^admin$/i.test(b.title)) || l[0]; };

export const todoRow = (x, star = false) => html`<li class="row ${x.done ? 'done' : ''}">${check(x.done, 'todo', x.id, x.title)}
  <button class="t" data-a="editTodo" data-x="${x.id}"><span class="tx">${x.title}</span>${dayOf(x) || star ? html`<small>${cap(whenText(x)) || 'Anytime'}</small>` : ''}${(x.mins && !x.done) || x.cost ? html`<small>${[x.mins && !x.done && `${hm(x.mins)} planned`, x.cost && cash(x.cost)].filter(Boolean).join(' · ')}</small>` : ''}${x.done && x.done !== ui.sel ? html`<small>Done ${md(x.done)}</small>` : ''}${x.note ? html`<small class="note">${x.note}</small>` : ''}</button>
  ${x.pri ? html`<span class="tag" style="${col(PCOL[x.pri])}"><i class="dot"></i>${PRI[x.pri]}</span>` : ''}
  ${x.done ? '' : ib('cal', `Pick a day for ${x.title}`, 'plan', x.id)}${star && !x.done ? html`<button class="ib star" data-a="star" data-x="${x.id}" aria-pressed="${x.top === ui.sel}" aria-label="Top 3: ${x.title}">${icon('star')}</button>` : ''}</li>`;

// Open items, then finished ones behind a button so lists stay short.
export function todoList(list, key, star) {
  const open = list.filter(x => !x.done).sort(byTodo), done = list.filter(x => x.done).sort((a, b) => b.done.localeCompare(a.done));
  const recent = done.filter(x => x.done === ui.sel), old = done.filter(x => x.done !== ui.sel), shown = ui['open' + key];
  return html`<ul>${[...open, ...recent, ...(shown ? old : [])].map(x => todoRow(x, star))}</ul>${old.length ? html`<button class="btn" data-a="showDone" data-x="${key}">${shown ? 'Hide' : 'Show'} ${old.length} finished</button>` : ''}`;
}
A.showDone = k => { ui['open' + k] = !ui['open' + k]; render(); };
A.todo = id => { const x = item(id), from = listOf(S, x.list || x.want);
  if (from && x.list && !x.done) return A.tripDone(x.list); // a grocery day: ask what it cost, then empty the list
  if (from && x.done) return undoable(`${x.title}: not done${x.want ? `, back on ${from.title}` : ''}`, () => { backToList(S, item(id)); }, [x.done, dayOf(x)].filter(k => k && k <= today()));
   if (isTask(x)) return A[x.done ? 'reopen' : 'finish'](id); const d = actDay(), was = x.done, r = !was && activityFor(S, x);
  if (r && asksMore(r) && !x.mins && !x.note && !x.cost && dayOf(x) && dayOf(x) <= d) return A.tile(r.id); // it has questions of its own
  if (r) return undoable(`${x.title}: done${x.mins ? `, ${hm(x.mins)}` : ''}${costText(x)}`, () => { S.items = S.items.filter(i => i !== x); logDid(S, r, d, x.note, x.mins, true); moveCost(S, x, S.entries.find(e => e.kind === 'did' && e.itemId === r.id && e.date === d)); }, [d, dayOf(x)].filter(k => k && k <= today()), ['Add details', () => A.didNote(S.entries.find(e => e.kind === 'did' && e.itemId === r.id && e.date === d)?.id)]); // a planned activity becomes a record
  undoable(was ? `${x.title}: not done` : `${x.title}: done${costText(x)}`, () => { x.done = was ? '' : d; logCost(S, x); }, [d, was, dayOf(x)].filter(k => k && k <= today()), was || x.cost ? null : ['Add price', () => A.price(id)]); };
A.didIt = id => { close(); A.todo(id); }; // the button in the editor
A.star = id => {
  const x = item(id);
  if (x.top === ui.sel) x.top = '';
  else { if (topFor(S, ui.sel).length >= 3) return toast('The top 3 is full. Remove one first.'); x.top = ui.sel; x.topAt = Date.now(); }
  commit(ui.sel);
};
A.editTodo = id => {
  if (item(id).list && !item(id).done && listOf(S, item(id).list)) return A.page(`lists|${item(id).list}`);
  const x = item(id), lists = S.tabs.flatMap(t => t.blocks.filter(b => ['todo', 'area'].includes(b.type)).map(b => ['b:' + b.id, `${t.name}: ${b.title}`]));
  const projects = [['p:', 'Work: no project'], ...S.items.filter(i => i.kind === 'project').map(p => ['p:' + p.id, 'Work: ' + p.title])];
  edit(isTask(x) ? 'Edit task' : 'Edit to-do', [{ name: 'title', label: 'Title', value: x.title, required: true }, { name: 'plan', label: 'Day to do it (optional)', type: 'date', value: x.plan }, { name: 'at', label: 'Time (optional)', type: 'time', value: x.at }, { name: 'due', label: 'Due date (optional)', type: 'date', value: x.due }, ...costFields(x), { name: 'note', label: 'Note or list (optional)', type: 'area', value: x.note }, ...(activityFor(S, x) ? timeFields(x.mins) : []),
    { name: 'pri', label: 'Priority', type: 'select', value: x.pri, options: [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']] },
    { name: 'home', label: 'List', type: 'select', value: x.project !== undefined ? 'p:' + x.project : 'b:' + x.block, options: [...projects, ...lists] }],
  v => {
    if (!v.title) return false;
    const old = dayOf(x); x.title = v.title; x.due = v.due; if (v.plan) x.plan = v.plan; else delete x.plan; if (v.at) x.at = v.at.slice(0, 5); else delete x.at; x.note = v.note; x.pri = +v.pri; readCost(x, v); if ('hours' in v) { if (readTime(v)) x.mins = readTime(v); else delete x.mins; }
    if (v.home[0] === 'p') { x.project = v.home.slice(2); x.block = ''; } else { delete x.project; x.block = v.home.slice(2); }
    commit(...[old, dayOf(x)].filter(k => k && k <= today()));
  }, { extra: html`<div class="add" style="flex-wrap:wrap">${x.done ? '' : html`<button type="button" class="btn" data-a="didIt" data-x="${id}">${icon('check')}I did it</button>`}${S.tabs.some(t => t.blocks.some(b => b.type === 'area' && b.id === x.block)) && x.project === undefined ? html`<button type="button" class="btn" data-a="daily" data-x="${id}">Track it as an activity</button>` : ''}</div>`, del: () => undoable(`${x.title}: deleted${S.entries.some(e => e.id === costId(id)) ? '. Its price stays in Money' : ''}`, () => { S.items = S.items.filter(i => i !== x); if (isTask(x)) pruneProject(S, x.project); }, [dayOf(x), x.done].filter(k => k && k <= today())) });
};
export const newTodo = o => add({ kind: 'todo', block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });
F.todo = (v, id) => { if (v.title) { newTodo({ title: v.title, block: id }); commit(); return true; } };

BLOCKS.todo = { name: 'To-do list', desc: 'Items to tick off, with optional dates', render: b => {
  const l = S.items.filter(x => x.kind === 'todo' && x.block === b.id), n = l.filter(x => x.done).length;
  return card(b, html`${l.length ? bar(pct(n, l.length), b.title) : empty('Nothing here yet. Add your first to-do below.')}${todoList(l, b.id)}${addForm('todo', b.id, 'Add a to-do')}`, l.length ? html`<span class="mut sm num">${n} of ${l.length}</span>` : '');
}, stat: b => { const n = S.items.filter(x => x.kind === 'todo' && x.block === b.id && !x.done).length; return plural(n, 'item') + ' left'; } };
