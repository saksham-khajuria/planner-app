// The square version of every block: what it is, the one thing worth knowing, and a tap to open the rest.
import { S } from '../db.js';
import { html, icon, col, check, cash, time, md, fmt, ui, item, plural, ib } from '../ui.js';
import { today, noteName, topFor, scoreOf, dayGroups, carried, scheduleFor, eventsOn, doneOn, pomosOn, workOn, workText, timerLeft, openTasks, byTodo, progress, spentIn, moneyFor, billPaid, billDue, didDates, nextDue, weekOf, streak, trackOn, countFor, rateFor, pct, daysBetween, addDays, monthOf, isTask, listOf, tripText } from '../logic.js';
import { line } from './pause.js';
import { pick } from './now.js';
import { dueList } from './day.js';
import { pinnedFor } from './pins.js';
import { clock } from './work.js';
import { actDay } from './todo.js';

const events = (from, to = '9', block) => S.items.filter(x => x.kind === 'event' && x.date >= from && x.date <= to && (!block || x.block === block)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
const inBlock = (b, kind) => S.items.filter(x => x.kind === kind && x.block === b.id);
const more = (n, w = 'more') => (n > 0 ? `+${n} ${w}` : '');
const notes = b => S.items.filter(x => x.kind === 'note' && (b.type === 'latest' || x.block === b.id || (!x.block && S.tabs.flatMap(t => t.blocks).find(k => k.type === 'notes')?.id === b.id))).sort((a, c) => a.date.localeCompare(c.date));
const note = b => { const l = notes(b), n = l.at(-1); return { ic: 'pen', ...(n ? { text: noteName(n), sub: more(l.length - 1) } : { text: 'No notes yet' }), act: ib('plus', 'New note', 'newNote', b.type === 'notes' ? b.id : '') }; };
const coming = (b, l) => { const e = l[0]; return { ic: 'cal', c: 'rose', ...(e ? { big: md(e.date), sub: [e.title, e.time && time(e.time)].filter(Boolean).join(', ') } : { text: 'Nothing coming up' }) }; };
const list = (ic, l, none, c) => ({ ic, c, ...(l.length ? { big: l.length, sub: l[0].title } : { text: none }) });

// big: a number or short word. text: a sentence. Either way `sub` is the line below. go: what a tap opens, if not the block itself.
export const SMALL = {
  summary: () => { const n = carried(S, ui.sel).length; return { ic: 'sun', c: 'coral', big: `${scoreOf(dayGroups(S, ui.sel, today())) || 0}%`, sub: n ? `${plural(n, 'thing')} done` : 'Nothing done yet', go: ['dayScore', ''] }; },
  pause: () => (ui.sel !== today() ? null : { ic: 'target', text: line().join(''), go: ['planDay', ''] }),
  cards: () => { if (ui.sel !== today()) return null; const x = pick(); if (!x) return { ic: 'target', text: 'All clear' }; const act = { task: 'finish', todo: 'todo', habit: 'did', slot: 'slot', event: 'event' }[x.kind], trip = x.item.list && listOf(S, x.item.list), step = x.kind === 'task' && x.item.subs?.find(s => !s.done); return { ic: 'target', text: step ? step.title : x.item.title, sub: trip ? tripText(S, x.item) : step ? x.item.title : '', ...(trip ? { go: ['page', `lists|${trip.id}`] } : {}), act: trip ? '' : step ? check(false, 'step', `${x.id}|${step.id}`, step.title) : check(false, act, x.id, x.item.title) }; },
  due: () => list('list', dueList().rest, 'Nothing else due', 'amber'),
  didrow: () => { const n = S.entries.filter(e => e.kind === 'did' && e.date === ui.sel).length; return { ic: 'check', big: n, sub: ui.sel === today() ? 'logged today' : 'logged', act: ib('plus', 'Add to Quick log', 'tileNew') }; },
  schedule: () => { const l = [...scheduleFor(S, ui.sel, today()), ...eventsOn(S, ui.sel)].filter(s => !s.done).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')), s = l[0]; return { ic: 'cal', c: 'slate', ...(s ? { ...(s.time ? { big: time(s.time) } : { big: l.length }), sub: s.title } : { text: 'Nothing planned' }), act: ib('plus', 'New time block', 'newSlot') }; },
  donelist: () => { const l = doneOn(S, ui.sel); return list('check', l.toReversed(), 'Nothing yet', 'sage'); },
  coming: b => coming(b, events(addDays(today(), 1))),
  top3: () => { const l = topFor(S, ui.sel), left = l.filter(x => !x.done); return { ic: 'star', ...(l.length ? { big: `${l.length - left.length}/${l.length}`, sub: left[0]?.title || 'All done' } : { text: 'Pick your top 3' }) }; },
  focus: () => { const x = S.items.find(k => k.id === S.focus && isTask(k) && !k.done), n = openTasks(S).length; return { ic: 'target', ...(x ? { text: x.title, sub: x.subs?.length ? `${x.subs.filter(s => s.done).length} of ${plural(x.subs.length, 'step')}` : 'No steps yet', bar: progress(x), go: ['page', `task|${x.id}`] } : { text: n ? 'Pick a task' : 'Start with one task', go: n ? ['pickTask', ''] : ['newTask', ''] }) }; },
  pins: (b, t) => { const l = pinnedFor(t); return { ic: 'star', ...(l.length ? { text: l[0].title, sub: more(l.length - 1, 'pinned') } : { text: 'Nothing pinned', go: ['pins', t.id === 'work' ? 'work' : 'life'] }) }; },
  latest: note, notes: note,
  projects: () => { const ids = new Set(S.items.filter(x => x.kind === 'project').map(p => p.id)); return list('list', openTasks(S).filter(x => !ids.has(x.project)).sort(byTodo), 'No simple tasks'); },
  pomos: () => ({ ic: 'target', c: 'coral', big: pomosOn(S, ui.sel), sub: ui.sel === today() ? 'today' : md(ui.sel), go: ['editPomos', ''], act: ui.sel > today() ? '' : ib('plus', 'One more Pomodoro', 'pomo', 1) }),
  worklog: () => { const l = workOn(S, ui.sel), n = weekOf(ui.sel).reduce((a, d) => a + workOn(S, d).filter(w => w.finished).length, 0); return { ic: 'case', big: n, sub: [`${n === 1 ? 'task' : 'tasks'} this week`, l.length && workText(l)].filter(Boolean).join(' · ') }; },
  timer: () => { const t = S.timer, busy = t.st === 'run' || t.st === 'pause'; return { ic: 'target', c: 'coral', big: html`<span class="${busy ? 'clock' : ''}">${clock(busy ? timerLeft(t, Date.now()) : t.mins * 60)}</span>`, sub: { run: 'Focusing', pause: 'Paused' }[t.st] || 'Tap to start', go: ['openTimer', ''] }; },
  next: () => ({ ic: 'r', text: S.next?.text || 'Write the next small step' }),
  calendar: () => { const e = events(ui.sel)[0]; return { ic: 'cal', c: 'peach', big: +ui.sel.slice(8), sub: e ? `${e.date === ui.sel ? '' : `${md(e.date)}: `}${e.title}` : fmt(ui.sel, { weekday: 'long' }) }; },
  monthlist: b => coming(b, events(monthOf(ui.calMonth) === monthOf(today()) ? today() : `${ui.calMonth}-01`, `${ui.calMonth}-31`)),
  money: () => ({ ic: 'coin', c: 'sage', big: cash(moneyFor(S, ui.month).left), sub: 'left this month' }),
  expenses: () => { const m = spentIn(S, 'month', today()); return { ic: 'coin', c: 'slate', big: cash(m.total), sub: m.by[0] ? `Most on ${m.by[0][0]}` : 'this month', act: ib('plus', 'New expense', 'newExpense') }; },
  bills: () => { const l = S.items.filter(x => x.kind === 'bill' && x.from <= ui.month && !billPaid(S, x.id, ui.month)).sort((a, b) => a.day - b.day); return { ic: 'coin', ...(l.length ? { big: l.length, sub: `${l[0].title}, ${md(billDue(l[0], ui.month))}` } : { text: 'All paid' }) }; },
  todo: b => list('list', inBlock(b, 'todo').filter(x => !x.done).sort(byTodo), 'All done'),
  rhythm: b => { const l = inBlock(b, 'rhythm'), due = l.find(r => r.per !== 'any' && (nextDue(r, didDates(S, r.id)) || '') <= today()), n = l.filter(r => didDates(S, r.id).includes(ui.sel)).length; return { ic: 'run', big: `${n}/${l.length}`, sub: due ? `${due.title} is due` : ui.sel === today() ? 'done today' : 'done' }; },
  tracker: b => { const d = actDay(); return { ic: 'cal', big: streak(S.entries.filter(e => e.kind === 'track' && e.ref === b.id).map(e => e.date), today()), sub: 'day streak', act: check(trackOn(S, b.id, d), 'track', b.id, b.title) }; },
  counter: b => { const n = countFor(S, b.id, actDay()); return { ic: 'drop', big: n, sub: `of ${b.goal}`, bar: Math.min(1, n / b.goal), act: ib('plus', `One more, ${b.title}`, 'count', `${b.id}|1`) }; },
  rating: b => { const n = rateFor(S, b.id, actDay()); return { ic: 'heart', big: n ? `${n}/5` : '–', sub: n ? 'today' : 'Tap to rate', go: ['rateAsk', b.id] }; },
  goal: b => { const g = inBlock(b, 'goal')[0]; if (!g) return { ic: 'star', text: 'No goal yet' }; const p = pct(g.ms.filter(m => m.done).length, g.ms.length), left = g.date ? daysBetween(today(), g.date) : 0; return { ic: 'star', big: `${p}%`, sub: left > 0 ? `${g.title}, ${plural(left, 'day')}` : g.title }; },
  events: b => coming(b, events(today(), '9', b.id)),
};
export function small(b, t) {
  const s = SMALL[b.type](b, t); if (!s) return '';
  const [a, x] = s.go || ['page', `block|${b.id}`];
  return html`<section class="card tile small" ${s.c ? html`style="${col(s.c)}"` : ''}><button class="fill" data-a="${a}" data-x="${x}" aria-label="Open ${b.title}"></button><div class="top1"><span class="ico">${icon(s.ic)}</span>${s.act || ''}</div><span class="lab">${b.title}</span>${s.big === undefined ? html`<p class="say">${s.text}</p>` : html`<p class="big num">${s.big}</p>`}${s.sub ? html`<small>${s.sub}</small>` : ''}${s.bar === undefined ? '' : html`<span class="bar" aria-hidden="true"><i style="width:${Math.round(s.bar * 100)}%"></i></span>`}</section>`;
}
