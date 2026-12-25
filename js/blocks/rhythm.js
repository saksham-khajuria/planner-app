import { S } from '../db.js';
import { lookFor, areaColor, html, A, F, BLOCKS, PAGES, card, check, tile, plural, ib, icon, empty, addForm, commit, undoable, since, form, edit, item, add, ui, md, short, close, render as redraw } from '../ui.js';
import { bars } from '../charts.js';
import { today, didDates, nextDue, rhythmText, weekOf, perWeek, tally, weekStart, daysBetween, pct, uid, makeActivity, hm, timeOn, costId, amountText, counts, unitOf, round2, whatOf, setWhat, asksMore, usePlan } from '../logic.js';
import { todoList, actDay, newTodo, timeFields, readTime, costFields, readCost, askFields, readAsk } from './todo.js';

const did = id => S.entries.filter(e => e.kind === 'did' && e.itemId === id);
const latest = id => did(id).sort((a, b) => a.date.localeCompare(b.date)).pop();
function rhythmRow(r) {
  const dates = didDates(S, r.id), last = latest(r.id), due = nextDue(r, dates), now = today();
  const next = r.per === 'any' ? '' : due === null || due <= now ? ' · due now' : ` · next ${md(due)}`;
  const t = tally(r, dates, weekStart(ui.sel));
  return html`<li class="row">${ui.sel > now ? html`<span class="ck" style="opacity:.35"></span>` : check(dates.includes(ui.sel), 'did', r.id, r.title)}<button class="t" data-a="editRhythm" data-x="${r.id}">${r.title}<small>${rhythmText(r)}${next}</small>${last ? html`<small>Last ${md(last.date)}${last.note ? `: ${last.note}` : ''}${amountText(r, last) ? ` (${amountText(r, last)})` : ''}</small>` : ''}</button><span class="mut sm num">${t.of ? `${t.n}/${t.of}` : t.n}</span>${last ? ib('pen', `Note for ${r.title}`, 'didNote', last.id) : ''}</li>`;
}
export function tick(id) {
  const d = actDay(); ui.justDid = id;
  const old = did(id).filter(e => e.date === d);
  const name = item(id).title, on = d === today() ? '' : ` on ${md(d)}`;
  if (old.length) return undoable(`${name}${on}: removed`, () => { const gone = new Set(old.flatMap(e => [e.id, costId(e.id)])); S.entries = S.entries.filter(e => !gone.has(e.id)); }, since(d));
  const e = { id: uid(), kind: 'did', itemId: id, date: d, note: '', mins: 0 };
  undoable(`${name}${on}: done`, () => { S.entries.push(e); usePlan(S, item(id), d); }, since(d), ['Add details', () => A.didNote(e.id)]);
}
// Ticking something with more to fill in opens its sheet, wherever the tick is.
A.did = id => (asksMore(item(id)) && !did(id).some(e => e.date === actDay()) ? A.tile(id) : tick(id));
A.didNote = id => { const e = S.entries.find(x => x.id === id); if (!e) return; const r = item(e.itemId), count = counts(r) || e.n; edit(`${r.title}, ${short(e.date)}`, [...(count ? [{ name: 'n', label: `How many ${unitOf(r)} (optional)`, type: 'number', min: 0, max: 1e6, step: '0.01', value: e.n || '' }] : []), { name: 'note', label: whatOf(r) || 'What did you do?', type: 'area', value: e.note }, ...timeFields(e.mins), ...costFields(e)], v => { e.note = v.note; e.mins = readTime(v); if (count) { if (round2(+v.n) > 0) e.n = round2(+v.n); else delete e.n; } readCost(e, v); commit(e.date); }); };
const per = [['any', 'No target, just track it'], ['day', 'Every day'], ['week', 'times a week'], ['month', 'times a month'], ['days', 'days apart']];
const rhythmFields = r => [{ name: 'title', label: 'Activity', value: r?.title, required: true }, { name: 'per', label: 'Target', type: 'select', value: !r ? 'any' : r.per === 'days' && r.n === 1 ? 'day' : r.per, options: per }, { name: 'n', label: 'How many', type: 'number', min: 1, max: 365, value: r?.n ?? 3, required: true }, ...askFields(r)];
const read = v => (v.per === 'day' ? { title: v.title, per: 'days', n: 1 } : { title: v.title, per: v.per, n: v.per === 'any' ? 1 : Math.max(1, Math.min({ week: 7, month: 28, days: 365 }[v.per], Math.round(+v.n) || 1)) });
export const areas = () => S.tabs.flatMap(t => t.blocks.filter(b => ['area', 'rhythm'].includes(b.type)).map(b => [b.id, `${t.name}: ${b.title}`]));
A.newRhythm = block => form('New activity', [...rhythmFields(), ...(block ? [] : [{ name: 'home', label: 'Area', type: 'select', options: areas() }])], v => { if (!v.title) return false; readAsk(add({ kind: 'rhythm', block: block || v.home, from: today(), ...read(v) }), v); commit(); });
// The box at the foot of an area: an activity unless "One time" is chosen.
A.areaKind = x => { const [id, k] = x.split('|'); ui['once' + id] = k === 'once'; redraw(); };
F.area = (v, id) => {
  if (!v.title) return;
  if (ui['once' + id]) { newTodo({ title: v.title, block: id }); commit(); } else { add({ kind: 'rhythm', block: id, title: v.title, per: 'any', n: 1, from: today() }); commit(); }
  return true;
};
A.daily = id => { close(); const x = item(id); undoable(`${x.title}: now tracked by day`, () => makeActivity(S, id, today()), since(x.done || today())); };
A.editRhythm = (id, then) => { const r = item(id), had = { ask: r.ask, unit: r.unit, what: r.what }, ask = askFields(r), asked = whatOf(r); edit('Edit activity', [...rhythmFields(r), { name: 'what', label: 'Also ask (leave empty for nothing)', value: asked, hint: 'What did you cook?' }], v => {
  if (!v.title) return false; Object.assign(r, read(v), had);
  // What was not touched stays open, so a new name can still bring its own questions.
  const other = v.ask !== ask[0].value || v.unit !== (ask[1].value || ''); if (other) readAsk(r, v); if (v.what !== asked || v.ask !== ask[0].value) setWhat(r, v.what);
  for (const k of Object.keys(had)) if (r[k] === undefined) delete r[k];
  commit(); }, { then: typeof then === 'function' ? then : null, del: () => undoable('Activity deleted', () => { S.items = S.items.filter(i => i !== r); S.entries = S.entries.filter(e => e.itemId !== id); }) }); };

const inBlock = b => S.items.filter(x => x.kind === 'rhythm' && x.block === b.id);
const logs = rs => { const ids = new Set(rs.map(r => r.id)); return S.entries.filter(e => e.kind === 'did' && ids.has(e.itemId)); };
function stats(b, rs) {
  const es = logs(rs); if (!es.length) return '';
  const week = weekOf(ui.sel), inWeek = es.filter(e => week.includes(e.date)), mins = inWeek.reduce((a, e) => a + e.mins, 0), weekly = rs.filter(r => r.per === 'week'), goal = weekly.reduce((a, r) => a + r.n, 0);
  const got = weekly.reduce((a, r) => a + Math.min(r.n, new Set(inWeek.filter(e => e.itemId === r.id).map(e => e.date)).size), 0);
  return html`${mins || goal ? html`<div class="stats">${mins ? html`<div><span class="lab">Time this week</span><div class="big num">${hm(mins)}</div></div>` : ''}${goal ? html`<div><span class="lab">Week's goal</span><div class="big num">${pct(got, goal)}%</div></div>` : ''}</div>` : ''}
    <h3>Times per week</h3>${bars(perWeek(es, ui.sel, 8).map((w, i) => ({ n: w.n, label: `${+w.from.slice(5, 7)}/${+w.from.slice(8)}`, on: i === 7 })), `${b.title} per week`)}`;
}
BLOCKS.rhythm = { name: 'Rhythm', desc: 'Things you repeat, like 3 times a week', render: b => {
  const rs = inBlock(b);
  return card(b, html`${rs.length ? html`<ul>${rs.map(rhythmRow)}</ul>` : empty('No activities yet. Tap + Activity to add something you repeat.')}${stats(b, rs)}`, html`<button class="btn" data-a="newRhythm" data-x="${b.id}">${icon('plus')}Activity</button>`);
} };

/* an area, such as Fitness: a tile on the tab, and a page with its trackers and to-dos */
BLOCKS.area = { name: 'Area', desc: 'A tile that opens activities and to-dos', render: b => {
  const rs = inBlock(b), week = weekOf(ui.sel), n = r => new Set(did(r.id).map(e => e.date).filter(d => week.includes(d))).size, l = rs.filter(n), time = timeOn(S, new Set(rs.map(r => r.id)), week), open = S.items.filter(x => x.kind === 'todo' && x.block === b.id && !x.done).length;
  return tile(`area|${b.id}`, b.title, l.length ? `${l.map(r => `${r.title} ${time.has(r.id) ? hm(time.get(r.id)) : `${n(r)}×`}`).join(', ')} this week` : rs.length ? 'Nothing yet this week' : open ? `${plural(open, 'to-do')} open` : 'Nothing here yet', null, '', lookFor(b.title, ...rs.map(r => r.title)), areaColor(b.id));
} };
// Bigger on the tab: its activities and to-dos, ready to tick.
BLOCKS.area.full = b => {
  const rs = inBlock(b), todos = S.items.filter(x => x.kind === 'todo' && x.block === b.id && !x.done);
  return card(b, rs.length || todos.length ? html`${todos.length ? todoList(todos, b.id) : ''}${rs.length ? html`<ul>${rs.map(rhythmRow)}</ul>` : ''}` : empty('Nothing here yet.'), html`<button class="btn" data-a="page" data-x="area|${b.id}">Open</button>`);
};
PAGES.area = id => {
  const t = S.tabs.find(k => k.blocks.some(b => b.id === id)), b = t?.blocks.find(k => k.id === id); if (!b) return;
  const rs = inBlock(b), todos = S.items.filter(x => x.kind === 'todo' && x.block === id), last = logs(rs).map(e => e.date).filter(d => d <= today()).sort().at(-1), ago = last ? daysBetween(last, today()) : 0, once = !!ui['once' + id], st = stats(b, rs);
  return { title: b.title, color: areaColor(id), nav: true, body: html`${BLOCKS.grid.rows({ id, title: 'Tracker' }, rs, last ? `Last active ${ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`}` : '')}
    ${todos.length ? html`<section class="card"><h2>To-dos</h2>${todoList(todos, id)}</section>` : ''}
    <section class="card"><h2>Add to ${b.title}</h2><div class="seg" style="margin-top:12px" role="group" aria-label="What to add">${[['daily', 'Activity'], ['once', 'One-time to-do']].map(([k, n]) => html`<button data-a="areaKind" data-x="${id}|${k}" aria-pressed="${(k === 'once') === once}">${n}</button>`)}</div>${addForm('area', id, once ? 'Something to do once' : 'Something you do often')}</section>
    ${st ? html`<section class="card">${st}</section>` : ''}` };
};
