// The Today and Calendar blocks.
import { S } from '../db.js';
import { html, A, BLOCKS, card, check, ib, icon, empty, commit, undoable, form, ui, col, fmt, time, md, render } from '../ui.js';
import { bar, pebbles, weekHead } from '../charts.js';
import { today, addDays, weekOf, monday, monthOf, addMonths, monthDays, pct, dayGroups, scoreOf, tabItems, scheduleFor, onDay, uid } from '../logic.js';
import { eventRow, newEvent } from './general.js';

const score = d => scoreOf(dayGroups(S, d, today()));
A.day = d => { ui.sel = d; ui.calMonth = monthOf(d); render(); };

BLOCKS.summary = { name: 'Day summary', desc: 'Day score and pebbles', render: () => {
  const g = dayGroups(S, ui.sel, today()), p = scoreOf(g);
  return html`<section class="card hero"><h1 class="day">${fmt(ui.sel, { weekday: 'long' })}</h1><p class="mut">${fmt(ui.sel, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
    <div class="mid">${pebbles(p || 0)}<div class="pc num">${p === null ? html`<span class="mut" style="font:400 15px/1.4 var(--sans);letter-spacing:0;display:block">${ui.sel < today() ? 'Nothing was planned' : 'Nothing planned yet'}</span>` : html`${p}<small>%</small>`}</div></div>
    <ul class="brk">${g.map(x => html`<li style="${col(x.color)}"><span>${x.name}</span>${bar(pct(x.done, x.all), x.name)}<span class="num">${x.done}/${x.all}</span></li>`)}</ul></section>`;
} };
BLOCKS.week = { name: 'Week strip', desc: 'Move between days', render: () => html`<div><div class="week">${weekOf(ui.sel).map(d => { const p = score(d); return html`<button data-a="day" data-x="${d}" aria-pressed="${d === ui.sel}" class="${d === today() ? 'now' : ''}" aria-label="${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}${p === null ? '' : `, ${p}%`}">${fmt(d, { weekday: 'short' })}<b class="num">${+d.slice(8)}</b><div class="bar" style="${col('coral')}"><i style="width:${p || 0}%"></i></div></button>`; })}</div>
  <div class="wnav">${ib('l', 'Previous week', 'day', addDays(ui.sel, -7))}${ui.sel !== today() ? html`<button class="btn" data-a="day" data-x="${today()}">Today</button>` : ''}${ib('r', 'Next week', 'day', addDays(ui.sel, 7))}</div></div>` };
const shown = () => S.tabs.filter(t => t.blocks.some(b => b.today));
BLOCKS.cards = { name: 'Area cards', desc: 'A percentage for each area', render: () => html`<div class="pair">${shown().map(t => { const i = tabItems(S, t, ui.sel, today()), n = i.filter(x => x.on).length; return html`<button class="card" data-a="tab" data-x="${t.id}" style="${col(t.color)}"><span class="lab">${t.name}</span><div class="big num" style="margin:6px 0 8px">${i.length ? pct(n, i.length) + '%' : '–'}</div>${bar(pct(n, i.length), t.name)}<p class="mut sm" style="margin-top:8px">${i.length ? `${n} of ${i.length} done` : 'Nothing due'}</p></button>`; })}</div>` };
BLOCKS.due = { name: 'Due today', desc: 'Everything that needs doing', render: b => {
  const seen = new Set(), l = shown().flatMap(t => tabItems(S, t, ui.sel, today()).map(i => ({ ...i, color: t.color, tab: t.name }))).filter(i => !seen.has(i.key) && seen.add(i.key)).sort((x, y) => x.on - y.on);
  const step = S.next && ui.sel === today() && S.next.date < today() ? html`<div class="notice" style="margin-bottom:8px;padding:12px 16px"><span><b class="lab">Start here</b><br>${S.next.text}</span></div>` : '';
  return card({ ...b, title: ui.sel === today() ? b.title : `Due ${md(ui.sel)}` }, html`${step}${l.length ? html`<ul>${l.map(i => html`<li class="row ${i.on ? 'done' : ''}" style="${col(i.color)}">${check(i.on, i.a, i.x, i.title)}<button class="t" data-a="${i.kind === 'todo' ? 'editTodo' : i.kind === 'rhythm' ? 'editRhythm' : i.a}" data-x="${i.x}"><span class="tx">${i.title}</span><small>${i.tab}${i.sub ? ' · ' + i.sub : ''}${i.due && i.due < today() && !i.on ? ` · overdue, ${md(i.due)}` : ''}</small></button></li>`)}</ul>` : empty('Nothing due.')}`, l.length ? html`<span class="mut sm num">${l.filter(i => i.on).length} of ${l.length}</span>` : '');
} };

/* schedule: tickable time blocks, with the day's events alongside */
const own = () => ((S.days[ui.sel] ??= {}).schedule ??= scheduleFor(S, ui.sel, today()));
A.slot = id => { const s = own().find(x => x.id === id); s.done = !s.done; commit(ui.sel); };
const slotForm = (title, s, save, o) => form(title, [{ name: 'title', label: 'What', value: s.title, required: true }, { name: 'time', label: 'Time', type: 'time', value: s.time, required: true }], v => { if (!v.title || !v.time) return false; save({ title: v.title, time: v.time.slice(0, 5) }); commit(ui.sel); }, o);
A.newSlot = () => slotForm('New time block', { title: '', time: scheduleFor(S, ui.sel, today()).at(-1)?.time || '09:00' }, v => own().push({ id: uid(), done: false, ...v }));
A.editSlot = id => { const s = own().find(x => x.id === id); slotForm('Edit time block', s, v => Object.assign(s, v), { del: () => undoable('Time block deleted', () => { S.days[ui.sel].schedule = own().filter(x => x.id !== id); }, ui.sel) }); };
A.template = () => undoable(own().length ? 'New days will start with this schedule' : 'New days will start empty', () => { S.template = own().map(({ time, title }) => ({ id: uid(), time, title })); });
BLOCKS.schedule = { name: 'Schedule', desc: 'Time blocks and events for the day', render: b => {
  const slots = scheduleFor(S, ui.sel, today()), ev = S.items.filter(x => x.kind === 'event' && x.date === ui.sel);
  const l = [...slots, ...ev.map(e => ({ ...e, ev: true }))].sort((x, y) => (x.time || '').localeCompare(y.time || ''));
  return card(b, html`${l.length ? html`<ul class="tl" style="${col('sage')}">${l.map(s => html`<li class="row ${s.done ? 'done' : ''}"><span class="tm num">${s.time ? time(s.time) : 'All day'}</span>${s.ev ? html`<span style="width:24px;display:grid;place-items:center;${col(s.cat === 'work' ? 'amber' : 'rose')}"><i class="dot"></i></span>` : check(s.done, 'slot', s.id, s.title)}<button class="t" data-a="${s.ev ? 'editEvent' : 'editSlot'}" data-x="${s.id}"><span class="tx">${s.title}</span>${s.ev ? html`<small>Event</small>` : ''}</button></li>`)}</ul>` : empty('No time blocks yet.')}
    <div class="add"><button class="btn" data-a="newSlot">${icon('plus')}Time block</button>${slots.length || S.template.length ? html`<button class="btn" data-a="template">Use for new days</button>` : ''}</div>`, slots.length ? html`<span class="mut sm num">${slots.filter(s => s.done).length} of ${slots.length}</span>` : '');
} };
const upcoming = (from, to = '9') => S.items.filter(x => x.kind === 'event' && x.date >= from && x.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const evColor = e => onDay(S, e.date).find(x => x.id === e.id)?.color;
BLOCKS.coming = { name: 'Coming up', desc: 'The next few events', render: b => { const l = upcoming(ui.sel).slice(0, 5); return card(b, l.length ? html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>` : empty('No events coming up.'), html`<button class="btn" data-a="newEvent">${icon('plus')}Event</button>`); } };

/* calendar */
A.calMove = n => { if (ui.calView === 'week') return A.day(addDays(ui.sel, 7 * n)); ui.calMonth = addMonths(ui.calMonth, +n); render(); };
A.calView = v => { ui.calView = v; ui.calMonth = monthOf(ui.sel); render(); };
A.addOn = d => newEvent(d);
const line = x => html`<li class="row ${x.done ? 'done' : ''}" style="${col(x.color)}"><i class="dot"></i><button class="t" data-a="${x.a}" data-x="${x.id}"><span class="tx">${x.title}</span><small>${[x.time && time(x.time), { event: '', todo: 'To-do', goal: 'Goal', bill: 'Bill' }[x.kind]].filter(Boolean).join(' · ') || 'Event'}</small></button></li>`;
BLOCKS.calendar = { name: 'Calendar', desc: 'Month and week views', render: () => {
  const mo = ui.calView === 'month', m = ui.calMonth, first = monday(m + '-01'), last = monthDays(m).at(-1), w = weekOf(ui.sel);
  const cells = []; for (let d = first; d <= addDays(monday(last), 6); d = addDays(d, 1)) cells.push(d);
  const day = d => { const l = onDay(S, d); return html`<div style="margin-top:14px"><div class="ch" style="margin:0"><h3>${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h3>${ib('plus', `Add event on ${md(d)}`, 'addOn', d)}</div>${l.length ? html`<ul>${l.map(line)}</ul>` : mo ? empty('Nothing on this day.') : ''}</div>`; };
  return html`<section class="card"><div class="ch"><h2>${mo ? fmt(m + '-01', { month: 'long', year: 'numeric' }) : `${md(w[0])} – ${md(w[6])}`}</h2><div class="nav">${ib('l', 'Previous', 'calMove', -1)}${ib('r', 'Next', 'calMove', 1)}</div></div>
    <div class="seg" style="margin-bottom:12px" role="group" aria-label="View">${['month', 'week'].map(v => html`<button data-a="calView" data-x="${v}" aria-pressed="${ui.calView === v}">${v === 'month' ? 'Month' : 'Week'}</button>`)}</div>
    ${mo ? html`<div class="cal">${weekHead()}${cells.map(d => { const l = onDay(S, d); return html`<button class="cd ${monthOf(d) !== m ? 'out' : ''} ${d === today() ? 'now' : ''}" aria-pressed="${d === ui.sel}" data-a="day" data-x="${d}" aria-label="${fmt(d, { month: 'long', day: 'numeric' })}, ${l.length} items"><b class="num">${+d.slice(8)}</b><span class="dots">${l.slice(0, 4).map(x => html`<i class="dot" style="${col(x.color)}"></i>`)}</span></button>`; })}</div>${day(ui.sel)}` : w.map(day)}</section>`;
} };
BLOCKS.monthlist = { name: "This month's events", desc: 'A list of the month', render: b => { const l = upcoming(ui.calMonth + '-01', ui.calMonth + '-31'); return card({ ...b, title: `Events in ${fmt(ui.calMonth + '-01', { month: 'long' })}` }, l.length ? html`<ul>${l.map(e => eventRow(e, evColor(e)))}</ul>` : empty('No events.'), html`<span class="mut sm num">${l.length}</span>`); } };
