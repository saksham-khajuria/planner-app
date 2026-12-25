// The day view (Today tab), the tracker grid and the Calendar. All of them follow one shared date: ui.sel.
import { S } from '../db.js';
import { lookFor, areaColor, html, $, A, F, BLOCKS, PAGES, tile, card, check, icon, ib, empty, commit, undoable, form, edit, show, close, values, fields, item, add, ui, col, fmt, time, md, cash, render, toast, plural, wide } from '../ui.js';
import { bar, weekHead } from '../charts.js';
import { scene, pebble, slope, phaseOf } from '../climb.js';
import { theme } from '../looks.js';
import { today, addDays, weekOf, weekStart, monthOf, addMonths, monthDays, pct, dayGroups, scoreOf, tabItems, scheduleFor, eventsOn, onDay, doneOn, tally, markers, didDates, rhythmText, pomosOn, isTask, openTasks, projectOf, progress, workOn, workText, todoOn, byTodo, hm, timeOn, dayOf, carried, doneIn, spanRange, spanMove, daysBetween, uid, activityFor, logDid, setCost, logCost, cents, listOf, addWants } from '../logic.js';
import { newTodo, costFields, readCost, costText, actDay } from './todo.js';
import { showing } from './now.js';
import { eventRow, newEvent, newEventItem } from './general.js';

const NONE = 'Nothing planned yet. Tap + to add.';
const score = d => scoreOf(dayGroups(S, d, today()));
const future = () => ui.sel > today();
const rhythms = () => S.items.filter(x => x.kind === 'rhythm');
const ok = (...ds) => ds.filter(d => d && d <= today()); // only days up to today have a score
A.day = d => { ui.sel = d; ui.grid = ''; ui.calMonth = monthOf(d); render(); };
A.openDay = d => { close(); ui.sel = d; ui.grid = ''; ui.calMonth = monthOf(d); A.tab('today'); };

// Work is a share of a task; everything else is a count, with a total only when something is left.
const amount = (x, work) => (x.name === work && (workOn(S, ui.sel).length || (ui.sel === today() && openTasks(S).length)) ? workText(workOn(S, ui.sel)) || '0%' : !x.all ? '–' : x.done >= x.all ? `${x.done} done` : `${x.done}/${x.all}`);
const hueOf = x => { const i = x.kind === 'did' ? item(S.entries.find(e => e.id === x.id)?.itemId) : item(x.id); return x.kind === 'work' ? S.tabs.find(t => t.id === 'work').color : i?.block ? areaColor(i.block) : { session: 'coral', slot: 'slate', event: 'rose' }[x.kind] || 'plum'; };
const MOTTO = [[100, 'Made it to the top'], [60, 'Nearly up there'], [1, 'Doing my best'], [0, 'One small push to start']];
BLOCKS.summary = { name: 'The climb', desc: 'The day as a boulder and a hill', render: () => {
  const l = carried(S, ui.sel), p = score(ui.sel) || 0, now = ui.sel === today(), h = new Date().getHours(), n = l.length, k = theme();
  const hello = !now ? fmt(ui.sel, { weekday: 'long' }) : h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening', date = fmt(ui.sel, { ...(now ? { weekday: 'long' } : {}), month: 'long', day: 'numeric' });
  const line = now ? (p || !n ? MOTTO.find(([k]) => p >= k)[1] : 'Doing my best') : ui.sel > today() ? 'Another hill, another day' : n ? `${plural(n, 'thing')} carried` : 'A day of rest';
  const say = k && (now ? k.pace.find(([at]) => p >= at)[1] : ui.sel > today() ? k.ahead : n ? `${plural(n, 'thing')} ${k.past}` : k.rest);
  return html`<section class="card climb">${(k?.day || scene)(Math.min(100, p), l.map(hueOf), now ? phaseOf(h) : 'dusk')}<div class="gt"><h1>${hello}</h1><p>${date}</p><p class="motto">${say || line}</p></div><button data-a="dayScore" aria-label="${p}% of the day done, ${plural(n, 'thing')} finished. See the details"></button></section>`;
} };
A.dayScore = () => {
  const g = dayGroups(S, ui.sel, today()), tab = id => S.tabs.find(t => t.id === id);
  // Work and Life are always listed; time blocks and events only when there are some.
  const rows = [...g]; for (const [name, color] of [[tab('life').name, tab('life').color], [tab('work').name, tab('work').color]]) if (!rows.some(x => x.name === name)) rows.unshift({ name, color, done: 0, all: 0 });
  const order = [tab('work').name, tab('life').name]; rows.sort((a, b) => (order.indexOf(a.name) + 1 || (a.name === 'Schedule' ? 9 : 5)) - (order.indexOf(b.name) + 1 || (b.name === 'Schedule' ? 9 : 5)));
  show(`${scoreOf(g) || 0}% of ${ui.sel === today() ? 'today' : fmt(ui.sel, { weekday: 'long' })}`, html`<ul class="brk">${rows.map(x => html`<li style="${col(x.color)}"><span>${x.name === 'Schedule' ? 'Plans' : x.name}</span>${bar(pct(x.done, x.all), x.name === 'Schedule' ? 'Plans' : x.name)}<span class="num">${amount(x, tab('work').name)}</span></li>`)}<li><span>Pomodoros</span><span></span><span class="num">${pomosOn(S, ui.sel)}</span></li></ul>`);
};
BLOCKS.week = { name: 'Week strip', desc: 'Move between days', render: () => html`<div><div class="week">${ib('l', 'Previous week', 'day', addDays(ui.sel, -7))}${weekOf(ui.sel).map(d => { const p = score(d); return html`<button data-a="day" data-x="${d}" aria-pressed="${d === ui.sel}" class="${d === today() ? 'now' : ''}" aria-label="${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}${p === null ? '' : `, ${p}%`}">${fmt(d, { weekday: 'short' }).slice(0, 1)}<b class="num">${+d.slice(8)}</b>${slope(p)}</button>`; })}${ib('r', 'Next week', 'day', addDays(ui.sel, 7))}</div>${ui.sel === today() ? '' : html`<button class="btn totoday" data-a="day" data-x="${today()}">Back to today</button>`}</div>` };

/* what is due */
const onToday = type => S.tabs.find(t => t.id === 'today').blocks.some(b => b.type === type);
// Why it is on this day's list: overdue, left over from a planned day, or due.
const dayText = i => {
  const due = !i.due ? '' : i.due < ui.sel ? `overdue, ${md(i.due)}` : i.due > ui.sel ? `due ${md(i.due)}` : i.from || i.plan ? (i.due === today() ? 'due today' : 'due this day') : '';
  const l = i.on ? [i.done !== i.day && `done ${md(i.done)}`] : [i.at && i.day === ui.sel && time(i.at), i.plan && i.plan < ui.sel && `planned ${md(i.plan)}`, due];
  return l.filter(Boolean).map(t => ` · ${t}`).join('');
};
A.allDue = () => { ui.allDue = !ui.allDue; render(); };
// What is still open on the day, without the one shown under Right now.
export function dueList() {
  const seen = new Set(), l = S.tabs.flatMap(t => tabItems(S, t, ui.sel, today()).map(i => ({ ...i, color: t.color, tab: t.name }))).filter(i => !seen.has(i.key) && seen.add(i.key));
  // The top 3 has its own card, and anything finished is listed under Done, where it can be unticked.
  const list = l.filter(i => (i.kind === 'todo' ? i.day && (!onToday('top3') || item(i.x).top !== ui.sel) : i.kind !== 'rhythm' || (!i.on && ui.sel >= today()))), top = showing();
  return { rest: list.filter(i => i.x !== top && !i.on) };
}
BLOCKS.due = { name: 'Due', desc: 'Tasks, to-dos and activities due on the day', render: b => {
  const { rest } = dueList(), cut = ui.allDue ? rest : rest.slice(0, 4); // the card above already shows one
  if (!rest.length && !(S.next && ui.sel === today() && S.next.date < today())) return ''; // nothing due: no empty card
  const step = S.next && ui.sel === today() && S.next.date < today() ? html`<div class="notice" style="margin-bottom:8px;padding:12px 16px"><span><b class="lab">Start here</b><br>${S.next.text}</span></div>` : '';
  const tick = i => (future() && i.kind !== 'todo' ? html`<span class="ck" style="opacity:.35"></span>` : check(i.on, i.a, i.x, i.title));
  return card(b, html`${step}${rest.length ? html`<ul>${cut.map(i => html`<li class="row ${i.on ? 'done' : ''}" style="${col(i.color)}">${tick(i)}<button class="t" data-a="${i.task ? 'page' : i.kind === 'todo' ? 'editTodo' : i.kind === 'rhythm' ? 'editRhythm' : i.a}" data-x="${i.task ? 'task|' : ''}${i.x}" ${future() && ['counter', 'rating', 'tracker'].includes(i.kind) ? html`disabled` : ''}><span class="tx">${i.title}</span><small>${i.tab}${i.sub ? ' · ' + i.sub : ''}${i.kind === 'todo' ? dayText(i) : ''}</small>${i.note ? html`<small class="note">${i.note}</small>` : ''}</button>${i.kind === 'todo' && !i.on ? ib('cal', `Pick another day for ${i.title}`, 'plan', i.x) : ''}</li>`)}</ul>${rest.length > 4 ? html`<button class="btn" data-a="allDue">${ui.allDue ? 'Show fewer' : `Show ${rest.length - 4} more`}</button>` : ''}` : ''}`, rest.length ? html`<span class="mut sm num">${rest.length}</span>` : '');
} };

/* quick log: one tap for what you did. The ones done most lately come first, and the order holds still all day. */
A.allLog = () => { ui.allLog = !ui.allLog; render(); };
BLOCKS.didrow = { name: 'Quick log', desc: 'One tap for what you did', render: b => {
  if (future()) return '';
  const areas = S.tabs.flatMap(t => t.blocks.filter(k => ['area', 'rhythm'].includes(k.type)).map(k => ({ k, l: rhythms().filter(r => r.block === k.id) }))), all = areas.flatMap(a => a.l); if (!areas.length) return '';
  const from = addDays(ui.sel, -30), w = weekOf(ui.sel), dates = new Map(all.map(r => [r.id, didDates(S, r.id)])), on = r => dates.get(r.id).includes(ui.sel), often = r => dates.get(r.id).filter(d => d >= from && d < ui.sel).length;
  const act = r => { const yes = on(r), n = dates.get(r.id).filter(d => w.includes(d)).length, c = areaColor(r.block), name = areas.find(a => a.k.id === r.block).k.title, e = yes && S.entries.find(x => x.kind === 'did' && x.itemId === r.id && x.date === ui.sel); return html`<button class="act" data-push data-a="did" data-x="${r.id}" aria-pressed="${yes}" style="${col(c)}"><span class="ico">${icon(yes ? 'check' : lookFor(r.title, name))}</span>${pebble(ui.justDid === r.id && yes)}<b>${r.title}</b><small>${e?.mins ? hm(e.mins) : n ? `${n}× this week` : name}</small></button>`; };
  const ranked = all.toSorted((x, y) => often(y) - often(x)), few = [...ranked.slice(0, 6), ...ranked.slice(6).filter(on)], open = ui.allLog || !all.length, out = open ? areas.map(({ k, l }) => html`<h3>${k.title}</h3><div class="actg">${l.map(act)}<button class="act add1" data-a="newRhythm" data-x="${k.id}" style="${col(areaColor(k.id))}" aria-label="New activity in ${k.title}">${icon('plus')}<small>New</small></button></div>`) : html`<div class="actg">${few.map(act)}</div>`; ui.justDid = '';
  return html`<section class="log" data-b="${b.id}"><div class="ch"><h2>${ui.sel === today() ? b.title : 'Did something else?'}</h2><div class="acts"><button class="btn" data-a="quick" data-x="did">${icon('plus')}Other</button>${all.length ? html`<button class="btn" data-a="allLog" aria-expanded="${open}">${open ? 'Less' : 'All'}</button>` : ''}</div></div>
    ${out}</section>`;
} };

/* schedule: time blocks and events, both tickable */
const own = () => ((S.days[ui.sel] ??= {}).schedule ??= scheduleFor(S, ui.sel, today()));
A.slot = id => { const s = scheduleFor(S, ui.sel, today()).find(x => x.id === id); undoable(`${s.title}: ${s.done ? 'not done' : 'done'}`, () => { const x = own().find(k => k.id === id); x.done = !x.done; }, ok(ui.sel)); };
A.newSlot = () => A.quick('block');
A.editSlot = id => { const day = ui.sel, s = own().find(x => x.id === id); edit('Edit time block', [{ name: 'title', label: 'What', value: s.title, required: true }, { name: 'time', label: 'Time (optional)', type: 'time', value: s.time }], v => { if (!v.title) return false; s.title = v.title; s.time = v.time.slice(0, 5); commit(...ok(day)); }, { del: () => undoable('Time block deleted', () => { S.days[day].schedule = S.days[day].schedule.filter(x => x.id !== id); }, ok(day)) }); };
A.template = () => { const l = scheduleFor(S, ui.sel, today()); undoable(l.length ? 'New days will start with these blocks' : 'New days will start empty', () => { S.template = l.map(({ time, title }) => ({ id: uid(), time, title })); }); };
BLOCKS.schedule = { name: 'Time blocks', desc: 'A button to add one, and the day\'s blocks and events', render: b => {
  const slots = scheduleFor(S, ui.sel, today()), l = [...slots, ...eventsOn(S, ui.sel).map(e => ({ ...e, ev: true }))].sort((x, y) => (x.time || '').localeCompare(y.time || ''));
  const more = html`<button class="btn" data-a="newSlot">${icon('plus')}Time block</button>`;
  if (!l.length) return ui.sel < today() || !S.template.length ? '' : html`<button class="btn" style="justify-self:center" data-a="template">Start new days empty</button>`; // + adds a time block
  return html`<section class="card" data-b="${b.id}" aria-label="Time blocks and events"><ul class="tl">${l.map(s => html`<li class="row ${s.done ? 'done' : ''}" style="${col(!s.ev ? 'slate' : s.cat === 'work' ? 'amber' : 'rose')}"><span class="tm num">${s.time ? time(s.time) : 'Any time'}</span>${check(s.done, s.ev ? 'event' : 'slot', s.id, s.title)}<button class="t" data-a="${s.ev ? 'editEvent' : 'editSlot'}" data-x="${s.id}"><span class="tx">${s.title}</span>${s.ev ? html`<small>Event${s.note ? ` · ${s.note}` : ''}</small>` : ''}</button></li>`)}</ul><div class="add">${more}${slots.length ? html`<button class="btn" data-a="template">Use for new days</button>` : ''}</div></section>`;
} };

/* everything recorded on the day */
const OPEN = { work: 'page', todo: 'editTodo', event: 'editEvent', slot: 'editSlot', did: 'didNote', expense: 'editExpense', paid: 'editBill', note: 'editNote', count: 'editCounter', rate: 'rateAsk', track: 'track' };
BLOCKS.donelist = { name: 'Done this day', desc: 'Everything finished or logged', render: b => {
  const l = doneOn(S, ui.sel); if (!l.length && ui.sel >= today()) return '';
  return card(b, l.length ? html`<ul>${l.map(x => { const can = OPEN[x.kind] && !(x.kind === 'paid' && !item(x.id)); const body = html`<span class="${x.kind === 'note' ? 'note' : ''}">${x.title}</span><small>${[x.sub, x.mins ? hm(x.mins) : '', x.amount ? cash(x.amount) : ''].filter(Boolean).join(' · ')}</small>${x.note ? html`<small class="note">${x.note}</small>` : ''}`; return html`<li class="row" style="${col(hueOf(x))}">${['todo', 'event', 'slot'].includes(x.kind) ? check(true, x.kind, x.id, x.title) : html`<span class="tickd">${icon(x.kind === 'note' ? 'pen' : 'check')}</span>`}${can ? html`<button class="t" data-a="${OPEN[x.kind]}" data-x="${x.kind === 'work' ? 'task|' : ''}${x.id}">${body}</button>` : html`<span class="t">${body}</span>`}</li>`; })}</ul>` : empty('Nothing recorded on this day.'), l.length ? html`<span class="mut sm num">${l.length}</span>` : '');
} };

const upcoming = (from, to = '9') => S.items.filter(x => x.kind === 'event' && x.date >= from && x.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const evColor = e => onDay(S, e.date).find(x => x.id === e.id)?.color;
BLOCKS.coming = { name: 'Coming up', desc: 'The next few events, shown only on today', render: b => { if (ui.sel !== today()) return ''; const l = upcoming(addDays(today(), 1)).slice(0, 5); return l.length ? card(b, html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>`) : ''; } };

/* an area's week: one row per activity, one dot per day, read straight from the records */
A.gridWeek = n => { ui.grid = addDays(ui.grid || weekStart(ui.sel), 7 * n); render(); };
// With `line` it is an area's own tracker, and each row can be ticked for the selected day.
const gridCard = (b, l, line) => {
  const mon = ui.grid || weekStart(ui.sel), days = weekOf(mon), tick = line !== undefined, spent = timeOn(S, new Set(l.map(r => r.id)), days);
  return card(b, html`${line ? html`<p class="mut sm">${line}</p>` : ''}${l.length ? html`<div class="grid"><div class="gd">${weekHead()}</div>${l.map(r => { const dates = didDates(S, r.id), on = new Set(dates), t = tally(r, dates, mon), e = on.has(ui.sel) && S.entries.find(x => x.kind === 'did' && x.itemId === r.id && x.date === ui.sel); return html`<div class="gn">${!tick ? '' : future() ? html`<span class="ck" style="opacity:.35"></span>` : check(on.has(ui.sel), 'did', r.id, r.title)}<button class="t" data-a="editRhythm" data-x="${r.id}">${r.title}${r.per === 'any' ? '' : html`<small>${rhythmText(r)}</small>`}${spent.has(r.id) ? html`<small>${hm(spent.get(r.id))} ${mon === weekStart(today()) ? 'this week' : 'that week'}</small>` : ''}</button><span class="num mut sm">${t.of ? `${t.n}/${t.of}` : `${t.n}×`}${t.span ? ` ${t.span}` : ''}</span>${tick && e ? ib('pen', `Note for ${r.title}`, 'didNote', e.id) : ''}</div><div class="gd">${days.map(d => html`<button class="gdot ${d === today() ? 'now' : ''}" data-a="openDay" data-x="${d}" data-on="${on.has(d) ? 1 : 0}" aria-label="${r.title}, ${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}, ${on.has(d) ? 'done' : 'not done'}. Open day"></button>`)}</div>`; })}</div>` : empty(tick ? 'No activities yet. Add one below.' : 'No activities yet. Open an area in Life to add one.')}`,
    html`<div class="nav">${ib('l', 'Earlier week', 'gridWeek', -1)}<b class="sm">${md(days[0])} – ${md(days[6])}</b>${ib('r', 'Later week', 'gridWeek', 1, mon >= weekStart(today()))}</div>`);
};
/* the tracker: a list of what was done, with how many times. It opens on now, whatever day is selected. */
const span = () => ui.trk || 'week', trkRange = () => spanRange(span(), ui.trkAt || today());
A.trkSpan = v => { ui.trk = v; ui.trkAt = ''; ui.trkAll = ''; render(); };
A.trkMove = n => { ui.trkAt = spanMove(span(), ui.trkAt || today(), +n, today()); ui.trkAll = ''; render(); };
A.trkMore = id => { ui.trkAll = ui.trkAll === id ? '' : id; render(); };
BLOCKS.grid = { name: 'Tracker', desc: 'A tile that opens everything you did, with counts', rows: gridCard, render: b => {
  const r = spanRange('week', today()), n = doneIn(S, r.from, r.to).total;
  return tile(`grid|${b.id}`, b.title, n ? `${plural(n, 'thing')} this week` : 'Nothing yet this week', null, '', 'cal', 'slate');
} };
const FEW = 8, blockName = id => S.tabs.flatMap(t => t.blocks).find(b => b.id === id)?.title || '';
const trkRow = (r, g, top) => {
  const c = r.block ? areaColor(r.block) : g.color, day = r.last === today() ? 'today' : r.last === addDays(today(), -1) ? 'yesterday' : md(r.last), x = r.kind === 'work' && item(r.id);
  const sub = [x ? projectOf(S, x) : blockName(r.block), r.many ? `last ${day}` : x && !r.finished ? `${Math.round(r.part * 100)}% done` : day].filter(Boolean).join(' · ').replace(/^./, k => k.toUpperCase());
  const go = r.kind === 'did' ? ['page', `area|${r.block}`] : x ? ['page', `task|${r.id}`] : ['openDay', r.last], look = { session: 'target', slot: 'cal', event: 'cal', work: 'case' }[r.kind] || lookFor(r.title, blockName(r.block));
  return html`<li style="${col(c)}"><button class="trk" data-a="${go[0]}" data-x="${go[1]}"><span class="ico">${icon(look)}</span><span class="t"><b>${r.title}</b><small>${sub}</small>${r.many ? html`<span class="bar" aria-hidden="true"><i style="width:${Math.max(6, pct(r.n, top))}%"></i></span>` : ''}</span>${r.many ? html`<span class="cnt1 num"><b>${r.n}×</b>${r.mins ? html`<small>${hm(r.mins)}</small>` : ''}</span>` : x && !r.finished ? '' : html`<span class="tickd">${icon('check')}</span>`}</button></li>`;
};
// On the tab itself, when it is made bigger: this week, most often first.
BLOCKS.grid.full = b => {
  const r = spanRange('week', today()), d = doneIn(S, r.from, r.to), l = d.groups.flatMap(g => g.rows.map(x => [x, g])).sort(([a], [c]) => c.many - a.many || c.n - a.n || c.last.localeCompare(a.last));
  return card(b, l.length ? html`<ul>${l.map(([x, g]) => trkRow(x, g, Math.max(...l.filter(([k]) => k.many).map(([k]) => k.n), 1)))}</ul>` : empty('Nothing yet this week.'), html`<button class="btn" data-a="page" data-x="grid|${b.id}">Open</button>`);
};
PAGES.grid = id => {
  const b = S.tabs.flatMap(t => t.blocks).find(k => k.id === id); if (!b) return;
  const { from, to } = trkRange(), d = doneIn(S, from, to), here = today() >= from && today() <= to, len = here ? daysBetween(from, today()) + 1 : daysBetween(from, to) + 1;
  return { title: b.title, color: 'slate', body: html`<section class="card"><div class="seg" role="group" aria-label="Show">${['week', 'month'].map(v => html`<button data-a="trkSpan" data-x="${v}" aria-pressed="${span() === v}">${v === 'week' ? 'Week' : 'Month'}</button>`)}</div>
    <div class="pick1">${ib('l', `Previous ${span()}`, 'trkMove', -1)}<b>${here ? `This ${span()}` : span() === 'month' ? fmt(from, { month: 'long', year: 'numeric' }) : `${md(from)} – ${md(to)}`}</b>${ib('r', `Next ${span()}`, 'trkMove', 1, here)}</div>
    <div class="trks"><div><b class="big num">${d.total}</b><small>${d.total === 1 ? 'thing done' : 'things done'}</small></div><div><b class="big num">${d.days}<i>/${len}</i></b><small>active days</small></div>${d.mins ? html`<div><b class="big num">${hm(d.mins)}</b><small>logged</small></div>` : ''}</div></section>
    ${d.groups.length ? d.groups.map(g => { const open = ui.trkAll === g.id, top = Math.max(...g.rows.filter(r => r.many).map(r => r.n), 1); return card({ id: g.id, title: g.name }, html`<ul>${(open ? g.rows : g.rows.slice(0, FEW)).map(r => trkRow(r, g, top))}</ul>${g.rows.length > FEW ? html`<button class="btn" data-a="trkMore" data-x="${g.id}">${open ? 'Show fewer' : `Show ${g.rows.length - FEW} more`}</button>` : ''}`); }) : html`<section class="card">${empty(here ? 'Nothing yet. The first thing you finish shows up here.' : 'Nothing recorded then.')}</section>`}` };
};

/* quick add: title and Add are enough; everything else is optional */
const TYPES = [['task', 'Task'], ['todo', 'To-do'], ['event', 'Event'], ['block', 'Block'], ['note', 'Note'], ['want', 'List']];
const lists = () => S.tabs.flatMap(t => t.blocks.filter(b => ['todo', 'area'].includes(b.type)).map(b => [b.id, `${t.name}: ${b.title}`]));
function sheet(v = {}) {
  const t = ui.type, can = ['task', 'todo'].includes(t), did = can && ui.did, l = lists(), list = l.some(([id]) => id === ui.list) ? ui.list : (l.find(([, n]) => n.endsWith(': Admin')) || l[0])?.[0];
  const pri = { name: 'pri', label: 'Priority', type: 'select', value: v.pri ?? 0, options: [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']] };
  const date = { name: 'date', label: 'Date', type: 'date', value: did && (v.date || ui.sel) > today() ? today() : v.date || ui.sel }, cost = costFields(v), note = { name: 'note', label: can ? 'Note or list (optional)' : 'Note (optional)', type: 'area', value: v.note }, at = { name: 'time', label: 'Time (optional)', type: 'time', value: v.time };
  const none = { name: 'none', label: 'No date, do it anytime', type: 'check', value: 'title' in v ? v.none : ui.pages.at(-1)?.k === 'anytime' };
  const place = { name: 'project', label: 'Project', type: 'select', value: v.project || '', options: [['', 'No project'], ...S.items.filter(i => i.kind === 'project').map(p => [p.id, p.title])] }, where = { name: 'list', label: 'List', type: 'select', value: list, options: l }, home = t === 'task' ? place : where;
  const more = did ? [...cost, date, home, note] : can ? [none, date, home, ...cost, pri, note] : { event: [date, at, ...cost, { name: 'cat', label: 'Category', type: 'select', value: v.cat || 'personal', options: [['personal', 'Personal'], ['work', 'Work']] }, note], block: [date, at], note: [], want: [{ name: 'wlist', label: 'List', type: 'select', value: v.wlist || ui.listAt || S.lists[0]?.id, options: S.lists.map(k => [k.id, k.title]) }, note] }[t];
  const was = $('#dlg').open;
  show(did ? 'What did you do?' : t === 'want' ? 'Add to a list' : `Add to ${ui.sel === today() ? 'today' : fmt(ui.sel, { weekday: 'short', month: 'short', day: 'numeric' })}`, html`<form data-f="quick"><div class="add" style="margin:0 0 12px"><input class="fi" name="title" maxlength="300" value="${v.title ?? ''}" placeholder="${{ task: did ? 'Work, like Fixed the login' : 'Work task', todo: did ? 'Haircut, groceries, laundry…' : 'Life to-do', event: 'Event', block: 'Time block', note: 'Write it down', want: 'Milk, eggs, running shoes…' }[t]}" aria-label="Title" autocomplete="off" enterkeyhint="done" required autofocus><button class="btn p">Add</button></div>
    <div class="seg" role="group" aria-label="Type">${(did ? [['task', 'Work'], ['todo', 'Life']] : TYPES).filter(([k]) => (k !== 'todo' || l.length) && (k !== 'want' || S.lists.length)).map(([k, n]) => html`<button type="button" data-a="quickType" data-x="${k}" aria-pressed="${k === t}">${n}</button>`)}</div>${can ? html`<div class="seg two" role="group" aria-label="Is it done?">${[['', 'To do'], ['1', 'Did it']].map(([k, n]) => html`<button type="button" data-a="quickDid" data-x="${k}" aria-pressed="${!!k === did}">${k ? icon('check') : ''}${n}</button>`)}</div>` : ''}${fields(more)}</form>`);
  if (was) $('#dlg [name=title]').focus();
}
// Something already done is a Life thing, like a haircut, unless this is the Work tab or a type was picked.
const asDid = () => { ui.did = true; if (ui.tab !== 'work' && !ui.picked && lists().length) ui.type = 'todo'; };
A.quick = t => { ui.did = ui.picked = false; if (t === 'did' || (!t && ui.sel < today())) asDid(); if (t === 'did' || (!t && ui.tab === 'life' && ui.type === 'task')) ui.type = 'todo'; if (TYPES.some(([k]) => k === t)) ui.type = t; else if (!t && ui.pages.at(-1)?.k === 'lists' && S.lists.length) ui.type = 'want'; else if (ui.type === 'want') ui.type = ui.tab === 'life' ? 'todo' : 'task'; if (ui.type === 'todo' && !lists().length) ui.type = 'task'; sheet(); };
A.quickDid = k => { const v = values($('#dlg form')); if (k) asDid(); else ui.did = false; sheet(v); };
A.quickType = t => { const v = values($('#dlg form')); ui.type = t; ui.picked = true; sheet(v); };
// Something already done: it is ticked on its day and its price goes to Money, in one go.
function didOther(v) {
  const work = ui.type === 'task', d = !v.date || v.date > today() ? actDay() : v.date, x = { title: v.title, note: v.note, ...(work ? { project: v.project } : { block: v.list }) }, r = !work && activityFor(S, { ...x, block: v.list }), p = {}, nid = uid(); setCost(p, v.cost, v.costCat); close();
  undoable(`${v.title}: done${d === today() ? '' : ` on ${md(d)}`}${costText(p)}`, () => {
    if (!work) ui.list = v.list;
    if (!r) return logCost(S, newTodo({ id: nid, ...x, ...p, done: d }));
    logDid(S, r, d, v.note); const e = S.entries.find(k => k.kind === 'did' && k.itemId === r.id && k.date === d); if (p.cost) { setCost(e, cents((e.cost || 0) + p.cost), p.costCat); logCost(S, e); } // it has a tile already
  }, ok(d), p.cost ? null : ['Add price', () => { const e = r && S.entries.find(k => k.kind === 'did' && k.itemId === r.id && k.date === d); A.price(e ? e.id : nid); }]);
}
F.quick = v => {
  if (!v.title) return;
  if (ui.type === 'note') { close(); return undoable('Note saved', () => { add({ kind: 'note', block: '', text: v.title, date: today() }); }); }
  if (ui.type === 'want') { const l = listOf(S, v.wlist); if (!l) return; ui.listAt = l.id; close(); return undoable(`${v.title}: on ${l.title}`, () => { addWants(S, l, v.title, v.note ? { note: v.note } : {}); }); }
  if (ui.did && ['task', 'todo'].includes(ui.type)) return didOther(v);
  const t = ui.type, free = !!v.none && ['task', 'todo'].includes(t), d = free ? '' : v.date || ui.sel; close();
  undoable(`${v.title}: added${free ? ' to Anytime tasks' : d === ui.sel ? '' : ` to ${md(d)}`}`, () => {
    if (t === 'task') readCost(newTodo({ title: v.title, project: v.project, due: d, pri: +v.pri, note: v.note }), v);
    else if (t === 'todo') { ui.list = v.list; readCost(newTodo({ title: v.title, block: v.list, due: d, pri: +v.pri, note: v.note }), v); }
    else if (t === 'event') readCost(newEventItem({ title: v.title, date: d, time: v.time.slice(0, 5), cat: v.cat, note: v.note }), v);
    else ((S.days[d] ??= {}).schedule ??= scheduleFor(S, d, today())).push({ id: uid(), title: v.title, time: v.time.slice(0, 5), done: false });
  }, ok(d));
};

/* calendar */
A.calMove = n => { if (ui.calView === 'week') return A.day(addDays(ui.sel, 7 * n)); ui.calMonth = addMonths(ui.calMonth, +n); render(); };
A.calView = v => { ui.calView = v; ui.calMonth = monthOf(ui.sel); render(); };
// One tap picks a date and lists it below; a second quick tap on the same date opens the day view.
let tap = { d: '', at: 0 };
A.calTap = d => { const twice = tap.d === d && Date.now() - tap.at < 450; tap = twice ? { d: '', at: 0 } : { d, at: Date.now() }; if (twice) A.openDay(d); else { ui.sel = d; ui.grid = ''; render(); } };
A.addOn = d => newEvent(d);
const line = (x, late) => html`<li class="row ${x.done ? 'done' : ''}" style="${col(x.color)}"><i class="dot"></i><button class="t" data-a="${x.kind === 'todo' && isTask(x) ? 'page' : x.a}" data-x="${x.kind === 'todo' && isTask(x) ? 'task|' : ''}${x.id}"><span class="tx">${x.title}</span><small>${[x.time && time(x.time), { event: '', todo: 'To-do', goal: 'Goal', bill: 'Bill' }[x.kind], late === true && (x.due && x.due === dayOf(x) ? `due ${md(x.due)}` : `planned ${md(x.plan)}`), x.mins && !x.done && `${hm(x.mins)} planned`].filter(Boolean).join(' · ') || 'Event'}</small></button></li>`;
const marks = m => [['ev', m.events], ['tk', m.tasks]].filter(([, n]) => n).map(([k]) => html`<i class="mk ${k}"></i>`);
const said = m => [[m.events, 'event'], [m.tasks, 'task']].filter(([n]) => n).map(([n, w]) => `, ${n} ${w}`).join('');
// On a laptop there is room for the names themselves.
const names = d => { const l = onDay(S, d), n = l.length > 3 ? 2 : 3; return html`<span class="evs">${l.slice(0, n).map(x => html`<i class="${x.done ? 'done' : ''}" style="${col(x.color)}">${x.time ? html`<small>${time(x.time).replace(':00', '')}</small> ` : ''}${x.title}</i>`)}${l.length > n ? html`<small>${l.length - n} more</small>` : ''}</span>`; };
BLOCKS.calendar = { name: 'Calendar', desc: 'Month and week views', render: () => {
  const mo = ui.calView === 'month', m = ui.calMonth, w = weekOf(ui.sel), end = addDays(weekStart(monthDays(m).at(-1)), 6), cells = [];
  for (let d = weekStart(m + '-01'); d <= end; d = addDays(d, 1)) cells.push(d);
  const day = d => { const l = onDay(S, d), still = S.items.filter(x => x.kind === 'todo' && !x.done && x.due !== d && x.plan !== d && todoOn(x, d, today())).sort(byTodo).map(x => ({ ...x, a: 'editTodo', color: S.tabs.find(t => t.blocks.some(b => b.id === x.block))?.color || 'amber' })), extra = doneOn(S, d).filter(x => x.kind === 'did' || (x.kind === 'work' && !(x.finished && l.some(i => i.id === x.id))) || (x.kind === 'todo' && !l.some(i => i.id === x.id))); return html`<div class="dayl" style="margin-top:8px"><div class="ch" style="margin:0"><button class="t" style="min-height:44px" data-a="openDay" data-x="${d}" aria-label="Open ${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}"><h3>${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })} →</h3></button>${ib('plus', `Add event on ${md(d)}`, 'addOn', d)}</div>${l.length ? html`<ul>${l.map(x => line(x))}</ul>` : ''}${still.length ? html`<p class="lab" style="margin-top:12px">Still open</p><ul>${still.map(x => line(x, true))}</ul>` : ''}${extra.length ? html`<ul>${extra.map(x => html`<li class="row"><span class="tickd">${icon('check')}</span><span class="t">${x.title}<small>${[x.sub, x.note].filter(Boolean).join(' · ')}</small></span></li>`)}</ul>` : ''}${mo && !l.length && !still.length && !extra.length ? empty(d < today() ? 'Nothing recorded on this day.' : NONE) : ''}</div>`; };
  return html`<section class="card calw ${mo ? 'mo' : 'wk'}"><div class="ch"><h2>${mo ? fmt(m + '-01', { month: 'long', year: 'numeric' }) : `${md(w[0])} – ${md(w[6])}`}</h2><div class="nav">${ib('l', 'Previous', 'calMove', -1)}${ib('r', 'Next', 'calMove', 1)}</div></div>
    <div class="seg" style="margin-bottom:12px" role="group" aria-label="View">${['month', 'week'].map(v => html`<button data-a="calView" data-x="${v}" aria-pressed="${ui.calView === v}">${v === 'month' ? 'Month' : 'Week'}</button>`)}</div>
    ${mo ? html`<div class="cal">${weekHead()}${cells.map(d => { const k = markers(S, d); return html`<button class="cd ${monthOf(d) !== m ? 'out' : ''} ${d === today() ? 'now' : ''}" aria-pressed="${d === ui.sel}" data-a="calTap" data-x="${d}" aria-label="${fmt(d, { month: 'long', day: 'numeric' })}${said(k)}"><b class="num">${+d.slice(8)}</b>${wide() ? names(d) : html`<span class="dots">${marks(k)}</span>`}</button>`; })}</div>
      <div class="legend mut sm"><span><i class="mk ev"></i>Event</span><span><i class="mk tk"></i>Task</span></div>${day(ui.sel)}` : html`<div class="wkd">${w.map(day)}</div>`}</section>`;
} };
BLOCKS.monthlist = { name: "This month's events", desc: 'A list of the month', render: b => { const l = upcoming(ui.calMonth + '-01', ui.calMonth + '-31'); return card({ ...b, title: `Events in ${fmt(ui.calMonth + '-01', { month: 'long' })}` }, l.length ? html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>` : empty('No events this month. Tap + to add one.'), html`<span class="mut sm num">${l.length}</span>`); } };
