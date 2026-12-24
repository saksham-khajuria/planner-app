// The day view (Today tab), the tracker grid and the Calendar. All of them follow one shared date: ui.sel.
import { S } from '../db.js';
import { html, $, A, F, BLOCKS, PAGES, tile, card, check, icon, ib, empty, commit, undoable, form, edit, show, close, values, fields, item, ui, col, fmt, time, md, cash, render, toast, plural } from '../ui.js';
import { bar, pebbles, weekHead } from '../charts.js';
import { today, addDays, weekOf, weekStart, monthOf, addMonths, monthDays, pct, dayGroups, scoreOf, tabItems, scheduleFor, eventsOn, onDay, doneOn, tally, markers, didDates, rhythmText, pomosOn, isTask, openTasks, projectOf, progress, workOn, workText, todoOn, byTodo, hm, timeOn, dayOf, uid } from '../logic.js';
import { newTodo } from './todo.js';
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
BLOCKS.summary = { name: 'Day summary', desc: 'The date, day score and pebbles', render: () => {
  const g = dayGroups(S, ui.sel, today()), p = scoreOf(g), tab = id => S.tabs.find(t => t.id === id);
  // Work and Life are always listed; time blocks and events only when there are some.
  const rows = [...g]; for (const [name, color] of [[tab('life').name, tab('life').color], [tab('work').name, tab('work').color]]) if (!rows.some(x => x.name === name)) rows.unshift({ name, color, done: 0, all: 0 });
  const order = [tab('work').name, tab('life').name]; rows.sort((a, b) => (order.indexOf(a.name) + 1 || (a.name === 'Schedule' ? 9 : 5)) - (order.indexOf(b.name) + 1 || (b.name === 'Schedule' ? 9 : 5)));
  return html`<section class="card hero"><h1 class="day">${fmt(ui.sel, { weekday: 'long' })}</h1><p class="mut">${fmt(ui.sel, { month: 'long', day: 'numeric', year: 'numeric' })}${ui.sel === today() ? ' · Today' : ''}</p>
    <div class="mid">${pebbles(p || 0)}<div class="pc num">${p || 0}<small>%</small></div></div>
    <ul class="brk">${rows.map(x => html`<li style="${col(x.color)}"><span>${x.name === 'Schedule' ? 'Plans' : x.name}</span>${bar(pct(x.done, x.all), x.name === 'Schedule' ? 'Plans' : x.name)}<span class="num">${amount(x, tab('work').name)}</span></li>`)}<li><span>Pomodoros</span><span></span><span class="num">${pomosOn(S, ui.sel)}</span></li></ul></section>`;
} };
BLOCKS.week = { name: 'Week strip', desc: 'Move between days', render: () => html`<div><div class="week">${weekOf(ui.sel).map(d => { const p = score(d); return html`<button data-a="day" data-x="${d}" aria-pressed="${d === ui.sel}" class="${d === today() ? 'now' : ''}" aria-label="${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}${p === null ? '' : `, ${p}%`}">${fmt(d, { weekday: 'short' })}<b class="num">${+d.slice(8)}</b><div class="bar" style="${col('coral')}"><i style="width:${p || 0}%"></i></div></button>`; })}</div>
  <div class="wnav">${ib('l', 'Previous week', 'day', addDays(ui.sel, -7))}<button class="btn" data-a="day" data-x="${today()}" ${ui.sel === today() ? html`disabled` : ''}>Today</button>${ib('r', 'Next week', 'day', addDays(ui.sel, 7))}</div></div>` };

/* what is due */
const onToday = type => S.tabs.find(t => t.id === 'today').blocks.some(b => b.type === type);
// Why it is on this day's list: overdue, left over from a planned day, or due.
const dayText = i => {
  const due = !i.due ? '' : i.due < ui.sel ? `overdue, ${md(i.due)}` : i.due > ui.sel ? `due ${md(i.due)}` : i.from || i.plan ? (i.due === today() ? 'due today' : 'due this day') : '';
  const l = i.on ? [i.done !== i.day && `done ${md(i.done)}`] : [i.at && i.day === ui.sel && time(i.at), i.plan && i.plan < ui.sel && `planned ${md(i.plan)}`, due];
  return l.filter(Boolean).map(t => ` · ${t}`).join('');
};
BLOCKS.due = { name: 'Due', desc: 'Tasks, to-dos and activities due on the day', render: b => {
  const seen = new Set(), l = S.tabs.flatMap(t => tabItems(S, t, ui.sel, today()).map(i => ({ ...i, color: t.color, tab: t.name }))).filter(i => !seen.has(i.key) && seen.add(i.key));
  // The top 3 has its own card, and activities already done are listed under Done.
  const list = l.filter(i => (i.kind === 'todo' ? i.day && (!onToday('top3') || item(i.x).top !== ui.sel) : i.kind !== 'rhythm' || (!i.on && ui.sel >= today())));
  if (!list.length && !(S.next && ui.sel === today() && S.next.date < today())) return ''; // nothing due: no empty card
  const step = S.next && ui.sel === today() && S.next.date < today() ? html`<div class="notice" style="margin-bottom:8px;padding:12px 16px"><span><b class="lab">Start here</b><br>${S.next.text}</span></div>` : '';
  const tick = i => (future() && i.kind !== 'todo' ? html`<span class="ck" style="opacity:.35"></span>` : check(i.on, i.a, i.x, i.title));
  return card(b, html`${step}${list.length ? html`<ul>${list.map(i => html`<li class="row ${i.on ? 'done' : ''}" style="${col(i.color)}">${tick(i)}<button class="t" data-a="${i.task ? 'page' : i.kind === 'todo' ? 'editTodo' : i.kind === 'rhythm' ? 'editRhythm' : i.a}" data-x="${i.task ? 'task|' : ''}${i.x}" ${future() && ['counter', 'rating', 'tracker'].includes(i.kind) ? html`disabled` : ''}><span class="tx">${i.title}</span><small>${i.tab}${i.sub ? ' · ' + i.sub : ''}${i.kind === 'todo' ? dayText(i) : ''}</small>${i.note ? html`<small class="note">${i.note}</small>` : ''}</button>${i.kind === 'todo' && !i.on ? ib('cal', `Pick another day for ${i.title}`, 'plan', i.x) : ''}</li>`)}</ul>` : empty(l.length ? 'Nothing else due.' : NONE)}`, list.length ? html`<span class="mut sm num">${list.filter(i => i.on).length} of ${list.length}</span>` : '');
} };

/* record an activity: pick an area, then tap what you did. Nothing here reads as undone. */
A.logArea = id => { ui.logArea = ui.logArea === id ? '' : id; render(); };
BLOCKS.didrow = { name: 'Log an activity', desc: 'Pick an area, then tap what you did', render: b => {
  if (future()) return '';
  const areas = S.tabs.flatMap(t => t.blocks.filter(k => ['area', 'rhythm'].includes(k.type)).map(k => ({ t, k, l: rhythms().filter(r => r.block === k.id) }))), on = r => didDates(S, r.id).includes(ui.sel), open = areas.find(a => a.k.id === ui.logArea);
  return card({ ...b, title: ui.sel === today() ? b.title : 'Did something else?' }, html`<div class="chips">${areas.map(({ k, l }) => { const n = l.filter(on).length; return html`<button class="chip" data-a="logArea" data-x="${k.id}" aria-expanded="${k.id === ui.logArea}">${k.title}${n ? html`<span class="mut num">${n}</span>` : ''}</button>`; })}</div>
    ${open ? html`<div class="pickd" style="${col(open.t.color)}"><p class="mut sm">Tap what you did ${ui.sel === today() ? 'today' : `on ${md(ui.sel)}`}</p><div class="chips">${open.l.map(r => html`<button class="chip" data-a="did" data-x="${r.id}" aria-pressed="${on(r)}">${on(r) ? icon('check') : ''}${r.title}</button>`)}<button class="chip" data-a="newRhythm" data-x="${open.k.id}">${icon('plus')}New</button></div></div>` : ''}`);
} };

/* today's work at a glance, plus any added tab that shows on Today */
BLOCKS.cards = { name: 'Work', desc: 'Your current task and progress today', render: b => {
  if (ui.sel !== today()) return '';
  const x = S.items.find(i => i.id === S.focus && isTask(i) && !i.done), n = pomosOn(S, ui.sel), more = [workText(workOn(S, ui.sel)) && `${workText(workOn(S, ui.sel))} today`, n && plural(n, 'Pomodoro')].filter(Boolean).join(' · ');
  const extra = S.tabs.filter(t => !t.builtin && t.blocks.some(k => k.today));
  return html`<section class="card go" data-b="${b.id}"><button data-a="tab" data-x="work"><span class="ch"><span class="lab">${b.title}</span>${icon('r')}</span>${x ? html`<b>${x.title}</b><span class="mut sm">${projectOf(S, x)}</span>${bar(Math.round(progress(x) * 100), x.title)}` : html`<b>${openTasks(S).length ? 'Pick a task to work on' : 'Add your first task'}</b>`}${more ? html`<span class="mut sm">${more}</span>` : ''}</button></section>
    ${extra.length ? html`<div class="tiles">${extra.map(t => { const l = tabItems(S, t, ui.sel, today()), k = l.filter(i => i.on).length; return html`<section class="card go" style="${col(t.color)}"><button data-a="tab" data-x="${t.id}"><b>${t.name}</b><span class="mut sm">${l.length ? `${k} of ${l.length} done` : 'Nothing due'}</span>${bar(pct(k, l.length), t.name)}</button></section>`; })}</div>` : ''}`;
} };

/* schedule: time blocks and events, both tickable */
const own = () => ((S.days[ui.sel] ??= {}).schedule ??= scheduleFor(S, ui.sel, today()));
A.slot = id => { const s = scheduleFor(S, ui.sel, today()).find(x => x.id === id); undoable(`${s.title}: ${s.done ? 'not done' : 'done'}`, () => { const x = own().find(k => k.id === id); x.done = !x.done; }, ok(ui.sel)); };
A.newSlot = () => A.quick('block');
A.editSlot = id => { const day = ui.sel, s = own().find(x => x.id === id); edit('Edit time block', [{ name: 'title', label: 'What', value: s.title, required: true }, { name: 'time', label: 'Time (optional)', type: 'time', value: s.time }], v => { if (!v.title) return false; s.title = v.title; s.time = v.time.slice(0, 5); commit(...ok(day)); }, { del: () => undoable('Time block deleted', () => { S.days[day].schedule = S.days[day].schedule.filter(x => x.id !== id); }, ok(day)) }); };
A.template = () => { const l = scheduleFor(S, ui.sel, today()); undoable(l.length ? 'New days will start with these blocks' : 'New days will start empty', () => { S.template = l.map(({ time, title }) => ({ id: uid(), time, title })); }); };
BLOCKS.schedule = { name: 'Time blocks', desc: 'A button to add one, and the day\'s blocks and events', render: b => {
  const slots = scheduleFor(S, ui.sel, today()), l = [...slots, ...eventsOn(S, ui.sel).map(e => ({ ...e, ev: true }))].sort((x, y) => (x.time || '').localeCompare(y.time || ''));
  const add = html`<button class="btn" data-a="newSlot">${icon('plus')}Time block</button>`;
  if (!l.length) return ui.sel < today() ? '' : html`<div class="add" style="margin:0">${add}${S.template.length ? html`<button class="btn" data-a="template">Start new days empty</button>` : ''}</div>`; // an empty day is only a button
  return html`<section class="card" data-b="${b.id}" aria-label="Time blocks and events"><ul class="tl">${l.map(s => html`<li class="row ${s.done ? 'done' : ''}" style="${col(!s.ev ? 'slate' : s.cat === 'work' ? 'amber' : 'rose')}"><span class="tm num">${s.time ? time(s.time) : 'Any time'}</span>${check(s.done, s.ev ? 'event' : 'slot', s.id, s.title)}<button class="t" data-a="${s.ev ? 'editEvent' : 'editSlot'}" data-x="${s.id}"><span class="tx">${s.title}</span>${s.ev ? html`<small>Event${s.note ? ` · ${s.note}` : ''}</small>` : ''}</button></li>`)}</ul><div class="add">${add}${slots.length ? html`<button class="btn" data-a="template">Use for new days</button>` : ''}</div></section>`;
} };

/* everything recorded on the day */
const OPEN = { work: 'page', todo: 'editTodo', event: 'editEvent', slot: 'editSlot', did: 'didNote', expense: 'editExpense', paid: 'editBill', note: 'editNote', count: 'editCounter', rate: 'rateAsk', track: 'track' };
BLOCKS.donelist = { name: 'Done this day', desc: 'Everything finished or logged', render: b => {
  const l = doneOn(S, ui.sel); if (!l.length && ui.sel >= today()) return '';
  return card(b, l.length ? html`<ul>${l.map(x => { const can = OPEN[x.kind] && !(x.kind === 'paid' && !item(x.id)); const body = html`<span class="${x.kind === 'note' ? 'note' : ''}">${x.title}</span><small>${[x.sub, x.mins ? hm(x.mins) : '', x.amount ? cash(x.amount) : ''].filter(Boolean).join(' · ')}</small>${x.note ? html`<small class="note">${x.note}</small>` : ''}`; return html`<li class="row"><span class="tickd">${icon(x.kind === 'note' ? 'pen' : 'check')}</span>${can ? html`<button class="t" data-a="${OPEN[x.kind]}" data-x="${x.kind === 'work' ? 'task|' : ''}${x.id}">${body}</button>` : html`<span class="t">${body}</span>`}</li>`; })}</ul>` : empty('Nothing recorded on this day.'), l.length ? html`<span class="mut sm num">${l.length}</span>` : '');
} };

const upcoming = (from, to = '9') => S.items.filter(x => x.kind === 'event' && x.date >= from && x.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const evColor = e => onDay(S, e.date).find(x => x.id === e.id)?.color;
BLOCKS.coming = { name: 'Coming up', desc: 'The next few events, shown only on today', render: b => { if (ui.sel !== today()) return ''; const l = upcoming(addDays(today(), 1)).slice(0, 5); return l.length ? card(b, html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>`) : ''; } };

/* tracker: one row per activity, one dot per day, read straight from the records */
A.gridWeek = n => { ui.grid = addDays(ui.grid || weekStart(ui.sel), 7 * n); render(); };
// With `line` it is an area's own tracker, and each row can be ticked for the selected day.
const gridCard = (b, l, line) => {
  const mon = ui.grid || weekStart(ui.sel), days = weekOf(mon), tick = line !== undefined, spent = timeOn(S, new Set(l.map(r => r.id)), days);
  return card(b, html`${line ? html`<p class="mut sm">${line}</p>` : ''}${l.length ? html`<div class="grid"><div class="gd">${weekHead()}</div>${l.map(r => { const dates = didDates(S, r.id), on = new Set(dates), t = tally(r, dates, mon), e = on.has(ui.sel) && S.entries.find(x => x.kind === 'did' && x.itemId === r.id && x.date === ui.sel); return html`<div class="gn">${!tick ? '' : future() ? html`<span class="ck" style="opacity:.35"></span>` : check(on.has(ui.sel), 'did', r.id, r.title)}<button class="t" data-a="editRhythm" data-x="${r.id}">${r.title}${r.per === 'any' ? '' : html`<small>${rhythmText(r)}</small>`}${spent.has(r.id) ? html`<small>${hm(spent.get(r.id))} ${mon === weekStart(today()) ? 'this week' : 'that week'}</small>` : ''}</button><span class="num mut sm">${t.of ? `${t.n}/${t.of}` : `${t.n}×`}${t.span ? ` ${t.span}` : ''}</span>${tick && e ? ib('pen', `Note for ${r.title}`, 'didNote', e.id) : ''}</div><div class="gd">${days.map(d => html`<button class="gdot ${d === today() ? 'now' : ''}" data-a="openDay" data-x="${d}" data-on="${on.has(d) ? 1 : 0}" aria-label="${r.title}, ${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}, ${on.has(d) ? 'done' : 'not done'}. Open day"></button>`)}</div>`; })}</div>` : empty(tick ? 'No activities yet. Add one below.' : 'No activities yet. Open an area in Life to add one.')}`,
    html`<div class="nav">${ib('l', 'Earlier week', 'gridWeek', -1)}<b class="sm">${md(days[0])} – ${md(days[6])}</b>${ib('r', 'Later week', 'gridWeek', 1, mon >= weekStart(today()))}</div>`);
};
BLOCKS.grid = { name: 'Tracker', desc: 'A tile that opens every activity, day by day', rows: gridCard, render: b => {
  const w = weekOf(ui.sel), n = S.entries.filter(e => e.kind === 'did' && w.includes(e.date) && item(e.itemId)).length;
  return tile(`grid|${b.id}`, b.title, n ? `${plural(n, 'activity').replace('activitys', 'activities')} this week` : 'Everything, day by day');
} };
PAGES.grid = id => { const b = S.tabs.flatMap(t => t.blocks).find(k => k.id === id); return b && { title: b.title, color: S.tabs.find(t => t.id === 'life').color, body: gridCard({ id, title: 'By week' }, rhythms()) }; };

/* quick add: title and Add are enough; everything else is optional */
const TYPES = [['task', 'Task'], ['todo', 'To-do'], ['event', 'Event'], ['block', 'Block']];
const lists = () => S.tabs.flatMap(t => t.blocks.filter(b => ['todo', 'area'].includes(b.type)).map(b => [b.id, `${t.name}: ${b.title}`]));
function sheet(v = {}) {
  const t = ui.type, l = lists(), list = l.some(([id]) => id === ui.list) ? ui.list : (l.find(([, n]) => n.endsWith(': Admin')) || l[0])?.[0];
  const pri = { name: 'pri', label: 'Priority', type: 'select', value: v.pri ?? 0, options: [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']] };
  const date = { name: 'date', label: 'Date', type: 'date', value: v.date || ui.sel }, note = { name: 'note', label: 'Note (optional)', value: v.note }, at = { name: 'time', label: 'Time (optional)', type: 'time', value: v.time };
  const none = { name: 'none', label: 'No date, do it anytime', type: 'check', value: 'title' in v ? v.none : ui.pages.at(-1)?.k === 'anytime' };
  const more = { task: [none, date, { name: 'project', label: 'Project', type: 'select', value: v.project || '', options: [['', 'No project'], ...S.items.filter(i => i.kind === 'project').map(p => [p.id, p.title])] }, pri, note], todo: [none, date, { name: 'list', label: 'List', type: 'select', value: list, options: l }, pri, note], event: [date, at, { name: 'cat', label: 'Category', type: 'select', value: v.cat || 'personal', options: [['personal', 'Personal'], ['work', 'Work']] }, note], block: [date, at] }[t];
  const was = $('#dlg').open;
  show(`Add to ${ui.sel === today() ? 'today' : fmt(ui.sel, { weekday: 'short', month: 'short', day: 'numeric' })}`, html`<form data-f="quick"><div class="add" style="margin:0 0 12px"><input class="fi" name="title" maxlength="300" value="${v.title ?? ''}" placeholder="${{ task: 'Work task', todo: 'Life to-do', event: 'Event', block: 'Time block' }[t]}" aria-label="Title" autocomplete="off" enterkeyhint="done" required autofocus><button class="btn p">Add</button></div>
    <div class="seg" role="group" aria-label="Type">${TYPES.filter(([k]) => k !== 'todo' || l.length).map(([k, n]) => html`<button type="button" data-a="quickType" data-x="${k}" aria-pressed="${k === t}">${n}</button>`)}</div>${fields(more)}</form>`);
  if (was) $('#dlg [name=title]').focus();
}
A.quick = t => { if (TYPES.some(([k]) => k === t)) ui.type = t; if (ui.type === 'todo' && !lists().length) ui.type = 'task'; sheet(); };
A.quickType = t => { const v = values($('#dlg form')); ui.type = t; sheet(v); };
F.quick = v => {
  if (!v.title) return;
  const t = ui.type, free = !!v.none && ['task', 'todo'].includes(t), d = free ? '' : v.date || ui.sel; close();
  undoable(`${v.title}: added${free ? ' to Anytime tasks' : d === ui.sel ? '' : ` to ${md(d)}`}`, () => {
    if (t === 'task') newTodo({ title: v.title, project: v.project, due: d, pri: +v.pri, note: v.note });
    else if (t === 'todo') { ui.list = v.list; newTodo({ title: v.title, block: v.list, due: d, pri: +v.pri, note: v.note }); }
    else if (t === 'event') newEventItem({ title: v.title, date: d, time: v.time.slice(0, 5), cat: v.cat, note: v.note });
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
BLOCKS.calendar = { name: 'Calendar', desc: 'Month and week views', render: () => {
  const mo = ui.calView === 'month', m = ui.calMonth, w = weekOf(ui.sel), end = addDays(weekStart(monthDays(m).at(-1)), 6), cells = [];
  for (let d = weekStart(m + '-01'); d <= end; d = addDays(d, 1)) cells.push(d);
  const day = d => { const l = onDay(S, d), still = S.items.filter(x => x.kind === 'todo' && !x.done && x.due !== d && x.plan !== d && todoOn(x, d, today())).sort(byTodo).map(x => ({ ...x, a: 'editTodo', color: S.tabs.find(t => t.blocks.some(b => b.id === x.block))?.color || 'amber' })), extra = doneOn(S, d).filter(x => x.kind === 'did' || (x.kind === 'work' && !(x.finished && l.some(i => i.id === x.id))) || (x.kind === 'todo' && !l.some(i => i.id === x.id))); return html`<div style="margin-top:8px"><div class="ch" style="margin:0"><button class="t" style="min-height:44px" data-a="openDay" data-x="${d}" aria-label="Open ${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}"><h3>${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })} →</h3></button>${ib('plus', `Add event on ${md(d)}`, 'addOn', d)}</div>${l.length ? html`<ul>${l.map(x => line(x))}</ul>` : ''}${still.length ? html`<p class="lab" style="margin-top:12px">Still open</p><ul>${still.map(x => line(x, true))}</ul>` : ''}${extra.length ? html`<ul>${extra.map(x => html`<li class="row"><span class="tickd">${icon('check')}</span><span class="t">${x.title}<small>${[x.sub, x.note].filter(Boolean).join(' · ')}</small></span></li>`)}</ul>` : ''}${mo && !l.length && !still.length && !extra.length ? empty(d < today() ? 'Nothing recorded on this day.' : NONE) : ''}</div>`; };
  return html`<section class="card"><div class="ch"><h2>${mo ? fmt(m + '-01', { month: 'long', year: 'numeric' }) : `${md(w[0])} – ${md(w[6])}`}</h2><div class="nav">${ib('l', 'Previous', 'calMove', -1)}${ib('r', 'Next', 'calMove', 1)}</div></div>
    <div class="seg" style="margin-bottom:12px" role="group" aria-label="View">${['month', 'week'].map(v => html`<button data-a="calView" data-x="${v}" aria-pressed="${ui.calView === v}">${v === 'month' ? 'Month' : 'Week'}</button>`)}</div>
    ${mo ? html`<div class="cal">${weekHead()}${cells.map(d => { const k = markers(S, d); return html`<button class="cd ${monthOf(d) !== m ? 'out' : ''} ${d === today() ? 'now' : ''}" aria-pressed="${d === ui.sel}" data-a="calTap" data-x="${d}" aria-label="${fmt(d, { month: 'long', day: 'numeric' })}${said(k)}"><b class="num">${+d.slice(8)}</b><span class="dots">${marks(k)}</span></button>`; })}</div>
      <div class="legend mut sm"><span><i class="mk ev"></i>Event</span><span><i class="mk tk"></i>Task</span></div><p class="mut sm">Double-tap a date to open that day.</p>${day(ui.sel)}` : w.map(day)}</section>`;
} };
BLOCKS.monthlist = { name: "This month's events", desc: 'A list of the month', render: b => { const l = upcoming(ui.calMonth + '-01', ui.calMonth + '-31'); return card({ ...b, title: `Events in ${fmt(ui.calMonth + '-01', { month: 'long' })}` }, l.length ? html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>` : empty('No events this month. Tap + to add one.'), html`<span class="mut sm num">${l.length}</span>`); } };
