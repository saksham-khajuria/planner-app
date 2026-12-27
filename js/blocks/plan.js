// Choosing what to do: "Do something else" under Right now, and "Plan today" for the whole day. The rules are in js/logic.js.
import { S } from '../db.js';
import { html, A, F, $, show, close, undoable, change, icon, ib, item, col, md, plural, areaColor, ui, short } from '../ui.js';
import { today, isTask, projectOf, dayOf, listOf, sameName, rhythmText, todayList, choices, choose, forToday, notToday, putOff, workToday, workLater, nextMonday, toList, nextUp } from '../logic.js';
import { newTodo, whenText, adminOf } from './todo.js';
import { makeList } from './lists.js';

export const hhmm = () => new Date().toTimeString().slice(0, 5);
const past = (...l) => l.filter(d => d && d <= today()), block = id => S.tabs.flatMap(t => t.blocks).find(b => b.id === id)?.title;
const hue = x => (isTask(x) ? S.tabs.find(t => t.id === 'work').color : x.block ? areaColor(x.block) : 'sand');
const about = x => x.sub || [isTask(x) ? projectOf(S, x) || 'Work' : block(x.block), x.kind === 'rhythm' ? rhythmText(x) : whenText(x).replace(/^planned today$/, '')].filter(Boolean).join(' · ');

// Everything there is to pick from, in one order: activities, to-dos, tasks, lists. `a` is what a tap does.
const MAX = 5;
function groups(a) {
  const c = choices(S, today(), hhmm()), row = x => html`<button class="opt choice" style="${col(hue(x))}" data-a="${a}" data-x="${x.id}"><i class="dot"></i><span>${x.title}<small>${about(x)}</small></span></button>`;
  const group = (key, name, l) => { const all = ui.pickAll === key; return l.length ? html`<h3>${name}</h3>${(all ? l : l.slice(0, MAX)).map(row)}${l.length > MAX && !all ? html`<button class="btn" style="margin-top:8px" data-a="pickAll" data-x="${key}">Show all ${l.length}</button>` : ''}` : ''; };
  return html`${c.acts.length ? html`<h3>Activities</h3><div class="amts wrap">${c.acts.map(r => html`<button class="btn" data-a="${a}" data-x="${r.id}">${r.title}</button>`)}</div>` : ''}${group('todos', 'To-dos', c.todos)}${group('tasks', 'Work', c.tasks)}${group('lists', 'From your lists', c.lists)}`;
}
let again = () => {};
const stay = f => { const y = $('#dlg').scrollTop; f(); $('#dlg').scrollTop = y; };
A.pickAll = k => { ui.pickAll = k; stay(again); };

/* right now */
A.nowPick = () => { ui.pickAll = ''; nowSheet(); };
function nowSheet() {
  again = nowSheet; const x = nextUp(S, today(), hhmm())[0], l = todayList(S, today(), hhmm()).filter(k => k.id !== x?.id), todo = x?.item.kind === 'todo';
  show('What now?', html`${x ? html`<p class="mut sm">Now: ${x.item.title}</p><div class="amts wrap"><button class="btn" data-a="nowNot" data-x="${x.id}">Not today</button>${todo ? html`<button class="btn" data-a="plan" data-x="${x.id}">Another day</button>${!x.item.list ? html`<button class="btn" data-a="nowList" data-x="${x.id}">Move to a list</button>` : ''}` : ''}</div>` : ''}
    ${l.length ? html`<h3>Today</h3>${l.map(k => html`<button class="opt choice" style="${col(hue(k))}" data-a="nowDo" data-x="${k.id}"><i class="dot"></i><span>${k.title}<small>${about(k)}</small></span></button>`)}` : ''}${groups('nowDo')}
    <div class="fa stick"><button class="btn" data-a="planDay">Plan today</button><button class="btn p" data-a="close">Close</button></div>`);
}
const name = id => (item(id) || listOf(S, id))?.title;
A.nowDo = id => { const t = name(id); close(); ui.swap = true; undoable(`Right now: ${t}`, () => { choose(S, id, today(), hhmm()); }, past(today(), item(id) && dayOf(item(id)))); };
// Off the card for today. What has a deadline stays in Up next.
A.nowNot = id => { const x = item(id), t = x?.title || nextUp(S, today(), hhmm()).find(k => k.id === id)?.item.title; close(); ui.swap = true; undoable(`${t}: not today`, () => { if (S.focus === id) S.focus = ''; if (!x || !['todo', 'rhythm'].includes(x.kind) || !notToday(S, id, today())) putOff(S, today(), id); else if (item(id)) putOff(S, today(), id); }, [today()]); };
A.nowList = id => { const x = item(id); show('Move to a list', html`<p class="mut sm">${x.title}</p>${S.lists.map(l => html`<button class="opt" data-a="nowTo" data-x="${id}|${l.id}">${l.title}</button>`)}<button class="btn" style="margin-top:12px" data-a="nowNew" data-x="${id}">${icon('plus')}New list</button><div class="fa"><button class="btn" data-a="nowPick">Back</button></div>`); };
A.nowNew = id => { const x = item(id); makeList({ title: x.title, put: l => toList(S, item(id), l), dates: past(today(), dayOf(x)) }); };
A.nowTo = v => { const [id, to] = v.split('|'), x = item(id), l = listOf(S, to); close(); undoable(`${x.title}: on ${l.title}`, () => { toList(S, item(id), listOf(S, to)); }, past(today(), dayOf(x))); };

/* plan today: what is on it, and what could be */
let back = null; // the last change, to take back from inside the window
A.planDay = () => { back = null; ui.pickAll = ''; daySheet(); };
function daySheet() {
  again = daySheet; const l = todayList(S, today(), hhmm()), first = nextUp(S, today(), hhmm())[0]?.id, work = workToday(S, today()).length, to = nextMonday(today());
  show('Plan today', html`${back ? html`<div class="notice" style="margin:0 0 12px"><span role="status">${back.msg}</span><button class="btn" data-a="dayUndo">Undo</button></div>` : ''}
    ${l.length ? html`<p class="mut sm">Tap one to do it first.</p><ul>${l.map(x => html`<li class="row" style="${col(hue(x))}"><i class="dot"></i><button class="t" data-a="dayFirst" data-x="${x.id}" aria-pressed="${x.id === first}"><span class="tx">${x.title}</span><small>${x.id === first ? 'Right now · ' : ''}${about(x)}</small></button>${x.kind === 'todo' ? ib('cal', `Pick another day for ${x.title}`, 'dayMove', x.id) : ''}${x.due && x.due <= today() ? '' : ib('x', `Take ${x.title} off today`, 'dayOff', x.id)}</li>`)}</ul>` : html`<p class="mut">Nothing on today yet. Pick what you want from below.</p>`}
    ${work ? html`<button class="btn" style="margin-top:12px" data-a="dayWork">Move work to Monday, ${md(to)}</button>` : ''}
    <form class="add" data-f="dayNew"><input class="fi" name="title" maxlength="300" placeholder="Add something for today" aria-label="Add something for today" autocomplete="off" enterkeyhint="done"><button class="btn" aria-label="Add">${icon('plus')}</button></form>
    ${groups('dayAdd')}<div class="fa stick"><button class="btn p" data-a="close">Done</button></div>`);
}
const did = (msg, fn, dates = []) => stay(() => { back = { msg, undo: change(fn, past(today(), ...dates)) }; daySheet(); });
const day = id => item(id) && dayOf(item(id));
A.dayUndo = () => stay(() => { back?.undo(); back = null; daySheet(); });
A.dayAdd = id => did(`${name(id)}: on today`, () => { forToday(S, id, today()); }, [day(id)]);
A.dayFirst = id => did(`${name(id)}: first`, () => { choose(S, id, today(), hhmm()); }, [day(id)]);
A.dayOff = id => did(`${name(id)}: not today`, () => { notToday(S, id, today()); }, [day(id)]);
A.dayMove = id => { A.plan(id); ui.keep = did; }; // and back here
A.dayWork = () => { const l = workToday(S, today()), to = nextMonday(today()); did(`${plural(l.length, 'task')} moved to ${short(to)}`, () => { workLater(S, today(), to); }, l.map(dayOf)); };
F.dayNew = v => {
  if (!v.title) return; const r = S.items.find(x => x.kind === 'rhythm' && sameName(x.title, v.title)), home = adminOf();
  did(`${v.title}: on today`, () => { if (r) forToday(S, r.id, today()); else newTodo({ title: v.title, plan: today(), ...(home ? { block: home.id } : { project: '' }) }); }); $('#dlg [name=title]')?.focus();
};
