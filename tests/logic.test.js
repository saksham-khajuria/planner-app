import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { blank, block, tidy, TEMPLATES } from '../js/state.js';

const eq = assert.deepEqual;
const did = (S, ref, ...dates) => dates.forEach(date => S.entries.push({ id: L.uid(), kind: 'did', itemId: ref, date, note: '', mins: 0 }));
const todo = o => ({ id: L.uid(), kind: 'todo', title: 'x', block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });
const areas = S => S.tabs.find(t => t.id === 'life').blocks.filter(b => b.type === 'area');
const DAY = ['summary', 'week', 'pause', 'cards', 'due', 'didrow', 'schedule', 'donelist', 'coming', 'anytime', 'grid', 'notes'];

test('dates cross daylight saving, months and years', () => {
  eq(L.addDays('2026-03-07', 2), '2026-03-09'); eq(L.addDays('2026-10-31', 2), '2026-11-02');
  eq(L.daysBetween('2026-03-07', '2026-03-09'), 2); eq(L.daysBetween('2026-10-31', '2026-11-02'), 2);
  eq(L.weekStart('2026-12-27'), '2026-12-27'); eq(L.weekStart('2026-12-26'), '2026-12-20'); eq(L.weekStart('2027-01-01'), '2026-12-27');
  eq(L.addMonths('2026-12', 1), '2027-01'); eq(L.daysInMonth('2028-02'), 29);
  eq(L.isDate('2026-02-30'), false); eq(L.isDate('2026-12-24'), true);
});
test('three times a week: every 2 days, then hidden until Sunday', () => {
  const r = { per: 'week', n: 3 };
  eq(L.nextDue(r, []), null);
  eq(L.nextDue(r, ['2026-12-21']), '2026-12-23');
  eq(L.nextDue(r, ['2026-12-21', '2026-12-22', '2026-12-23']), '2026-12-27');
  eq(L.nextDue(r, ['2026-12-23', '2026-12-25', '2026-12-27']), '2026-12-29');
});
test('monthly and every-N-days rhythms', () => {
  eq(L.nextDue({ per: 'month', n: 2 }, ['2026-12-03']), '2026-12-18');
  eq(L.nextDue({ per: 'month', n: 2 }, ['2026-12-03', '2026-12-10']), '2027-01-01');
  eq(L.nextDue({ per: 'days', n: 10 }, ['2026-12-25']), '2027-01-04');
  eq(L.nextDue({ per: 'week', n: 7 }, ['2026-12-21']), '2026-12-22');
});
test('due-on looks only at earlier days, and marks a future day once', () => {
  const r = { per: 'days', n: 3, from: '2026-12-01' }, d = ['2026-12-20', '2026-12-23'], now = '2026-12-23';
  eq(L.dueOn(r, d, '2026-12-23', now), true); eq(L.dueOn(r, d, '2026-12-22', now), false);
  eq(L.dueOn(r, d, '2026-12-26', now), true); eq(L.dueOn(r, d, '2026-12-27', now), false);
  eq(L.dueOn(r, [], '2026-11-30', now), false);
});
test('day score counts top 3, rhythms, dated to-dos, schedule and events; no double count', () => {
  const S = blank(), now = '2026-12-23'; S.started = '2026-12-01';
  eq(L.scoreOf(L.dayGroups(S, now, now)), null);
  const fit = S.tabs.find(t => t.id === 'life').blocks.find(b => b.type === 'area');
  S.items.push(todo({ project: 'p', due: now, top: now, done: now }), todo({ project: 'p', due: '2026-12-20' }), todo({ project: 'p' }),
    { id: 'gym', kind: 'rhythm', title: 'Gym', per: 'week', n: 3, block: fit.id, from: '' }, { id: 'e', kind: 'event', title: 'E', date: now, time: '', cat: 'work', block: '' });
  S.days[now] = { schedule: [{ id: 's', time: '09:00', title: 'Plan', done: true }] };
  const g = L.dayGroups(S, now, now);
  eq(g.map(x => [x.name, x.done, x.all]), [['Work', 1, 2], ['Life', 0, 1], ['Schedule', 1, 2]]);
  eq(L.scoreOf(g), 40);
  did(S, 'gym', now); eq(L.scoreOf(L.dayGroups(S, now, now)), 60);
  S.items.find(x => x.id === 'e').done = now; eq(L.scoreOf(L.dayGroups(S, now, now)), 80);
});
test('past scores stay as saved, and overdue items follow today', () => {
  const S = blank(); S.started = '2026-12-01'; const t = todo({ project: 'p', due: '2026-12-22' }); S.items.push(t);
  L.saveScore(S, '2026-12-22', '2026-12-22'); S.items = [];
  eq(L.scoreOf(L.dayGroups(S, '2026-12-22', '2026-12-23')), 0);
  eq(L.todoOn(t, '2026-12-23', '2026-12-23'), true); eq(L.todoOn(t, '2026-12-24', '2026-12-23'), false);
  t.done = '2026-12-23'; eq(L.todoOn(t, '2026-12-23', '2026-12-23'), true); eq(L.todoOn(t, '2026-12-22', '2026-12-23'), true);
});
test('custom blocks count only when shown on Today', () => {
  const S = blank(), now = L.today(), b = block('counter', 'Water', { goal: 3 });
  S.tabs.push({ id: 'h', name: 'Health', icon: 'drop', color: 'slate', blocks: [b] });
  eq(L.scoreGroups(S, now, now).length, 0); b.today = true; eq(L.scoreGroups(S, now, now)[0].all, 1);
});
test('money: bills, months and rounding', () => {
  const S = blank(); S.money.months = { '2026-11': { income: 3000, budget: 2000 } };
  const e = (date, amount, cat) => S.entries.push({ id: L.uid(), kind: 'expense', date, amount, cat, title: '' });
  e('2026-12-01', 0.1, 'Food'); e('2026-12-31', 0.2, 'Food'); e('2027-01-01', 50, 'Food');
  S.entries.push({ id: 'p', kind: 'paid', ref: 'b', month: '2026-12', date: '2027-01-02', amount: 900, title: 'Rent' });
  const m = L.moneyFor(S, '2026-12'); eq([m.spent, m.left, m.by[0], m.by[1]], [900.3, 2099.7, ['Bills & rent', 900], ['Food', 0.3]]);
  eq(L.moneyFor(S, '2026-10').income, 0); eq(L.billDue({ day: 31 }, '2027-02'), '2027-02-28');
});
test('chart data and streaks', () => {
  const w = L.perWeek([{ date: '2026-12-21' }, { date: '2026-12-27' }, { date: '2026-12-20' }], '2026-12-23', 8);
  eq(w.length, 8); eq(w.slice(-2).map(x => x.n), [0, 2]);
  eq(L.streak(['2026-12-21', '2026-12-22'], '2026-12-23'), 2); eq(L.streak(['2026-12-20'], '2026-12-23'), 0);
});
test('timer finishes while the phone was locked, and logs once', () => {
  const S = blank(), end = new Date(2026, 11, 23, 23, 50).getTime(); S.timer = { st: 'run', mins: 25, left: 0, end };
  eq(L.settleTimer(S, end - 1), false); eq(L.settleTimer(S, end + 36e5), true); eq(L.settleTimer(S, end + 36e5), false);
  eq(S.entries.map(e => [e.date, e.mins]), [['2026-12-23', 25]]);
});
test('backup round trip keeps custom tabs; bad files are refused or cleaned', () => {
  const S = blank(); S.tabs.push({ id: 'h', name: 'Health', icon: 'drop', color: 'slate', builtin: false, blocks: TEMPLATES.daily.blocks() });
  S.items.push(todo({ block: 'k', due: '2026-12-26' }), { id: 'n', kind: 'note', block: '', title: '', text: '<b>x</b>', date: '2026-12-23' });
  S.entries.push({ id: 'c', kind: 'count', date: '2026-12-23', ref: S.tabs[5].blocks[0].id, n: 4 }); S.manual = { text: '# Hi', date: '2026-12-23' };
  L.saveScore(S, L.today(), L.today());
  eq(tidy(JSON.parse(JSON.stringify(S))), S); eq(tidy(tidy(S)), tidy(S));
  assert.throws(() => tidy({})); assert.throws(() => tidy(null)); assert.throws(() => tidy({ ...S, v: 99 }));
  const bad = tidy({ v: 1, tabs: [{ id: 'z', color: 'red;x', blocks: [{ type: 'nope' }] }], items: [{ kind: '__proto__' }, { kind: 'event', date: 'soon' }, null], entries: [{ kind: 'constructor' }] });
  eq([bad.items.length, bad.entries.length, bad.tabs.at(-1).color, bad.tabs.at(-1).blocks.length, bad.tabs.length], [1, 0, 'amber', 0, 6]);
});
test('undo restores edits, removes additions, keeps later work', () => {
  const a = blank(); a.items.push(todo({ id: 't' })); const b = structuredClone(a);
  b.items[0].done = '2026-12-23'; b.entries.push({ id: 'n1' }); b.next = { text: 'x', date: '2026-12-23' };
  const d = L.diff(a, b); b.items.push(todo({ id: 'later' })); L.revert(b, d);
  eq([b.items.map(i => i.id), b.items[0].done, b.entries.length, b.next], [['t', 'later'], '', 0, null]);
});
test('calendar gathers dated items', () => {
  const S = blank(), d = '2026-12-31'; S.items.push(todo({ due: d }), { id: 'e', kind: 'event', title: 'E', date: d, time: '08:00', cat: 'work' }, { id: 'b', kind: 'bill', title: 'Rent', day: 31, amount: 1, from: '2026-12' });
  eq(L.onDay(S, d).length, 3); eq(L.onDay(S, '2026-11-30').length, 0);
});

test('records give last done and next due, including on past dates', () => {
  const S = blank(), r = { id: 'gym', kind: 'rhythm', title: 'Gym', per: 'week', n: 3, block: 'b', from: '' }; S.items.push(r);
  did(S, 'gym', '2026-12-30'); eq(L.nextDue(r, L.didDates(S, 'gym')), '2027-01-01');
  did(S, 'gym', '2026-12-28', '2026-12-29'); eq(L.didDates(S, 'gym').at(-1), '2026-12-30'); eq(L.nextDue(r, L.didDates(S, 'gym')), '2027-01-03');
  eq('lastDone' in r, false);
});
test('tracker counts against weekly, monthly and every-N-days targets', () => {
  const d = ['2026-12-19', '2026-12-28', '2026-12-29', '2027-01-02'];
  eq(L.tally({ per: 'week', n: 3 }, d, '2026-12-28'), { n: 3, of: 3, span: '' });
  eq(L.tally({ per: 'week', n: 3 }, d, '2026-12-14').n, 1);
  eq(L.tally({ per: 'month', n: 2 }, d, '2026-12-28').n, 1); eq(L.tally({ per: 'month', n: 2 }, d, '2026-12-14').n, 1);
  eq(L.tally({ per: 'days', n: 10 }, d, '2026-12-21'), { n: 1, of: 1, span: 'in 10 days' }); eq(L.tally({ per: 'days', n: 2 }, d, '2026-12-28').of, 3);
});
test('done this day gathers ticks, activities, sessions and logs for that date only', () => {
  const S = blank(), d = '2026-12-29', w = block('counter', 'Water'); S.tabs[2].blocks.push(w);
  S.items.push(todo({ title: 'T', done: d }), todo({ done: '2026-12-30' }), { id: 'gym', kind: 'rhythm', title: 'Gym' }, { id: 'e', kind: 'event', title: 'E', date: d, done: d, time: '' }, { id: 'n', kind: 'note', text: 'N', date: d });
  S.days[d] = { schedule: [{ id: 's', title: 'B', time: '', done: true }, { id: 's2', title: 'C', time: '', done: false }] };
  S.entries.push({ id: '1', kind: 'did', itemId: 'gym', date: d, note: 'legs', mins: 45 }, { id: '2', kind: 'session', date: d, mins: 25, label: 'Work' }, { id: '3', kind: 'session', date: d, mins: 25, label: 'Work' }, { id: '4', kind: 'count', ref: w.id, date: d, n: 3 }, { id: '5', kind: 'expense', date: d, title: 'Lunch', cat: 'Food', amount: 12 });
  eq(L.doneOn(S, d).map(x => x.kind), ['todo', 'event', 'slot', 'did', 'session', 'count', 'expense', 'note']);
  eq(L.doneOn(S, d).find(x => x.kind === 'did').note, 'legs'); eq(L.markers(S, d), { events: 1, tasks: 0 });
});
test('version 1 data upgrades without losing anything', () => {
  const old = JSON.parse(JSON.stringify(blank())); old.v = 1;
  const T = types => types.map(type => ({ id: type + '1', type, title: type === 'due' ? 'Due today' : 'x', today: false }));
  old.tabs[0].blocks = T(['summary', 'week', 'cards', 'due', 'schedule', 'coming', 'notes']); old.tabs[2].blocks = old.tabs[2].blocks.slice(0, -3);
  old.entries = [{ id: 'd', kind: 'did', date: '2026-12-28', ref: 'gym', note: 'legs', mins: 45 }];
  old.items = [{ id: 'gym', kind: 'rhythm', title: 'Gym', per: 'week', n: 3, block: areas(old)[0].id, from: '2026-12-24' }];
  const S = tidy(old); eq(S.v, 20); eq(S.entries[0].itemId, 'gym'); eq(L.didDates(S, 'gym'), ['2026-12-28']);
  eq(S.tabs[0].blocks.map(b => b.type), DAY);
  eq([S.tabs[0].blocks[1].id, S.tabs[2].blocks.at(-1).type, S.tabs[2].blocks.length], ['week1', 'lists', 8]); eq(tidy(S), S);
  old.tabs[0].blocks = T(['notes', 'due', 'summary']); eq(tidy(old).tabs[0].blocks.slice(0, 3).map(b => b.type), ['notes', 'due', 'summary']);
});
test('version 2 days gain the checklist near the top, unless the order was customised', () => {
  const old = JSON.parse(JSON.stringify(blank())), T = types => types.map(type => ({ id: type + '1', type, title: type === 'didrow' ? 'I did this' : 'x', today: false })); old.v = 2;
  const was = ['summary', 'week', 'top3', 'schedule', 'due', 'didrow', 'cards', 'donelist', 'coming', 'grid', 'notes'];
  old.tabs[0].blocks = T(was); const b = tidy(old).tabs[0].blocks; eq(b.map(x => x.type), DAY); eq(b[5].title, 'Quick log');
  old.tabs[0].blocks = T(was.toReversed()); eq(tidy(old).tabs[0].blocks.map(x => x.type).filter(k => !['anytime', 'pause'].includes(k)), was.toReversed().filter(k => k !== 'top3'));
});
test('a one-time to-do becomes an activity with a separate tick per date, and is never due', () => {
  const S = blank(), a = areas(S)[1].id;
  S.items.push({ ...todo({ id: 'g', title: 'Gym', done: '2026-12-23' }), block: a, due: '' }, { ...todo({ id: 'p', title: 'Passport' }), block: a, due: '2026-12-30' });
  L.makeActivity(S, 'g', '2026-12-24');
  eq(L.didDates(S, 'g'), ['2026-12-23']); eq(tidy(S), S);
  did(S, 'g', '2026-12-15'); S.entries = S.entries.filter(e => e.date !== '2026-12-15'); eq(L.didDates(S, 'g'), ['2026-12-23']);
  for (const d of ['2026-12-24', '2026-12-25']) eq(L.dueOn(S.items[0], L.didDates(S, 'g'), d, '2026-12-25'), false);
});
test('Pomodoros can be set by number for one day without touching another', () => {
  const S = blank(), on = d => L.pomosOn(S, d); L.setPomos(S, '2026-12-23', 5); L.setPomos(S, '2026-12-22', 2); eq([on('2026-12-23'), on('2026-12-22')], [5, 2]);
  S.entries[0].label = 'Report'; L.setPomos(S, '2026-12-23', 3); eq([on('2026-12-23'), on('2026-12-22'), S.entries[0].label], [3, 2, 'Report']);
  L.setPomos(S, '2026-12-23', 0); eq([on('2026-12-23'), on('2026-12-22')], [0, 2]); eq(L.doneOn(S, '2026-12-22')[0].title, '2 Pomodoros'); eq(tidy(S), S);
});
test('version 3 Work tab gains the current task, count and log, with the timer last', () => {
  const old = JSON.parse(JSON.stringify(blank())), w = old.tabs[1], T = l => l.map(type => ({ id: type + '1', type, title: 'x', today: false })); old.v = 3;
  w.blocks = T(['next', 'top3', 'timer', 'projects']); eq(tidy(old).tabs[1].blocks.map(b => b.type), ['focus', 'pins', 'tasks', 'anytime', 'projects', 'pomos', 'worklog', 'timer']);
  w.blocks = T(['projects', 'top3']); eq(tidy(old).tabs[1].blocks.map(b => b.type), ['focus', 'pins', 'tasks', 'anytime', 'projects', 'pomos', 'worklog']);
});
test('expense categories: your own are kept, reused whatever the case, and safe with odd names', () => {
  const S = blank(), e = (id, date, amount, cat) => S.entries.push({ id, kind: 'expense', date, amount, cat, title: 'x' });
  eq(L.catsOf(S).slice(0, 2), ['Groceries', 'Food']); e('1', '2026-12-20', 10, 'Amazon'); e('2', '2026-12-20', 5, 'constructor'); e('3', '2026-12-21', 2.5, 'Amazon');
  eq(L.catsOf(S).slice(0, 3), ['Amazon', 'constructor', 'Groceries']); eq([L.catName(S, ' amazon '), L.catName(S, 'Random'), L.catName(S, '')], ['Amazon', 'Random', '']);
  const m = L.moneyFor(S, '2026-12'); eq([m.spent, m.by], [17.5, [['Amazon', 12.5], ['constructor', 5]]]); eq(m.expenses.map(x => x.id), ['3', '2', '1']);
  for (const c of ['constructor', 'Amazon', '']) eq(typeof L.catColor(c), 'string'); eq(tidy(S), S);
});
test('version 4 Money becomes an expense log; bills stay only if there are any', () => {
  const old = JSON.parse(JSON.stringify(blank())), m = old.tabs[4]; old.v = 4; old.money.months = { '2026-12': { income: 100, budget: 50 } };
  m.blocks = ['money', 'expenses', 'spending', 'bills'].map(type => ({ id: type + '1', type, title: type === 'spending' ? 'Where it went' : 'x', today: false }));
  let S = tidy(old); eq(S.tabs[4].blocks.map(b => b.type), ['expenses']); eq(S.money.months, old.money.months);
  old.items = [{ id: 'r', kind: 'bill', title: 'Rent', amount: 900, day: 1, from: '2026-12' }]; eq(tidy(old).tabs[4].blocks.map(b => b.type), ['expenses', 'bills']);
});
test('the bar runs Today, Work, Life, Calendar, Money, with added tabs after, and later moves are kept', () => {
  const ids = S => S.tabs.map(t => t.id), bar = ['today', 'work', 'life', 'calendar', 'money']; eq(ids(blank()), bar);
  const old = JSON.parse(JSON.stringify(blank())), by = Object.fromEntries(old.tabs.map(t => [t.id, t])); old.v = 5;
  old.tabs = [by.today, { id: 'mine', name: 'Mine', icon: 'list', color: 'plum', builtin: false, blocks: [] }, by.work, by.calendar, by.life, by.money]; eq(ids(tidy(old)), [...bar, 'mine']);
  old.v = 10; eq(ids(tidy(old)), [...bar, 'mine']); old.v = 11; eq(ids(tidy(old))[1], 'mine');
});
const sub = (title, done = '') => ({ id: L.uid(), title, done });
test('work: one step of ten is 10% of a task on that day only', () => {
  const S = blank(), now = '2026-12-23', x = todo({ title: 'Login page', project: 'p', subs: [sub('a', now), sub('b', '2026-12-22'), ...Array.from({ length: 8 }, () => sub('c'))] });
  S.items.push({ id: 'p', kind: 'project', title: 'App' }, x);
  eq([L.madeOn(x, now), L.progress(x), L.workText(L.workOn(S, now))], [0.1, 0.2, '+10%']);
  eq(L.workScore(S, now, now), { done: 0.1, all: 1 }); eq(L.scoreOf(L.scoreGroups(S, now, now)), 10);
  const d = L.doneOn(S, now)[0]; eq([d.kind, d.title, d.sub, d.note], ['work', 'Login page', '+10% of the task · App', 'a']);
  S.items.push(todo({ title: 'Quick', project: 'p', done: now })); eq(L.workText(L.workOn(S, now)), '1 done, +10%'); eq(L.workScore(S, now, now), { done: 1, all: 1 });
  eq(L.workScore(S, '2026-12-21', now), null); eq(L.workScore(blank(), now, now), null); eq(tidy(S), S);
});
test('work: due tasks raise the goal, and finishing one counts even if its steps were done earlier', () => {
  const S = blank(), now = '2026-12-23'; S.items.push(todo({ project: '', due: now }), todo({ project: '', due: now, done: now, subs: [sub('a', '2026-12-20')] }));
  eq(L.workScore(S, now, now), { done: 1, all: 2 }); eq(L.workText(L.workOn(S, now)), '1 done');
});
test('finishing the last task clears its project, keeps the history, and can be reopened', () => {
  const S = blank(), d = '2026-12-23', a = todo({ id: 'a', title: 'A', project: 'p', subs: [sub('s1', '2026-12-22'), sub('s2')] }), b = todo({ id: 'b', project: 'p' }); S.items.push({ id: 'p', kind: 'project', title: 'App' }, a, b); S.focus = 'a';
  eq(L.projectProgress(S, 'p'), 0.25); eq(L.finishTask(S, a, d), false); eq(S.focus, ''); eq(L.madeOn(a, d), 0.5); eq(L.projectProgress(S, 'p'), 0.5);
  eq(L.finishTask(S, b, d), true); eq(S.items.some(x => x.kind === 'project'), false); eq(L.projectOf(S, a), 'App'); eq(L.doneOn(S, d).map(x => x.sub), ['Task finished · App', 'Task finished · App']);
  eq(tidy(S), S); L.reopenTask(S, a); eq([L.projectOf(S, a), S.items.at(-1).id, a.done], ['App', 'p', '']);
});
test('activities with no target only ever add to the day', () => {
  const S = blank(), now = '2026-12-23', a = areas(S)[0].id; S.items.push(...['gym', 'run'].map(id => ({ id, kind: 'rhythm', title: id, per: 'any', n: 1, block: a, from: '' })));
  eq(L.scoreGroups(S, now, now), []); did(S, 'gym', now); eq(L.scoreGroups(S, now, now).map(g => [g.name, g.done, g.all]), [['Life', 1, 1]]); eq(L.tally(S.items[0], [now], '2026-12-20'), { n: 1, of: 0, span: '' });
});
test('version 6 data: every-day defaults lose their target, real targets stay, finished projects go', () => {
  const old = JSON.parse(JSON.stringify(blank())), T = l => l.map(type => ({ id: type + '1', type, title: type === 'didrow' ? 'Daily checklist' : 'x', today: type === 'projects' })); old.v = 6;
  const r = (id, per, n) => ({ id, kind: 'rhythm', title: id, per, n, block: '', from: '' });
  old.tabs[1].blocks = T(['next', 'pomos', 'top3', 'projects', 'timer']); old.items = [r('a', 'days', 1), r('b', 'week', 3), r('c', 'days', 2), { id: 'p', kind: 'project', title: 'Old' }, { id: 'q', kind: 'project', title: 'Empty' }, todo({ id: 't', project: 'p', done: '2026-12-20' })];
  old.items[0].block = old.items[1].block = areas(old)[0].id; old.entries = [{ id: 'e', kind: 'did', itemId: 'b', date: '2026-12-01', note: '', mins: 0 }]; old.days = { '2026-12-01': { score: [{ name: 'Life', color: 'sage', done: 1, all: 2 }] } };
  const S = tidy(old); eq(S.days['2026-12-01'].score, [{ name: 'Life', color: 'sage', done: 1, all: 1 }]); eq(S.items.filter(x => x.kind === 'rhythm').map(x => x.per), ['any', 'week', 'days', 'any']); eq(S.items.filter(x => x.kind === 'project').map(x => x.id), ['q']); eq(S.items.find(x => x.id === 't').was, 'Old');
  eq(S.tabs[1].blocks.map(b => b.type), ['focus', 'pins', 'tasks', 'anytime', 'projects', 'pomos', 'worklog', 'timer']); old.next = { text: 'x', date: '2026-12-20' }; eq(tidy(old).tabs[1].blocks.map(b => b.type), ['focus', 'pins', 'tasks', 'anytime', 'projects', 'pomos', 'next', 'worklog', 'timer']); eq(tidy(S), S);
});

test('version 8: Work gains Tasks and Projects, and the old block lists simple tasks', () => {
  const S = blank(), w = () => S.tabs.find(t => t.id === 'work').blocks, order = w().map(b => b.type); eq(order.slice(0, 3), ['focus', 'pins', 'tasks']);
  const old = structuredClone(S); old.v = 7; const t = old.tabs.find(x => x.id === 'work'); t.blocks = t.blocks.filter(b => b.type !== 'tasks'); t.blocks.find(b => b.type === 'projects').title = 'Projects'; old.items.push(todo({ id: 'a', project: '' }));
  const up = tidy(old), b = up.tabs.find(x => x.id === 'work').blocks; eq(b.map(x => x.type), order); const k = b.find(x => x.type === 'projects'); eq([k.title, k.today], ['Simple tasks', true]); eq(up.items.filter(x => x.kind === 'todo').length, 1); eq(tidy(structuredClone(up)).tabs, up.tabs);
});

test('version 9: Life gains Fun with PS5, once, and keeps everything else', () => {
  const old = blank(), life = o => o.tabs.find(t => t.id === 'life'); old.v = 8; life(old).blocks = life(old).blocks.filter(b => b.title !== 'Fun'); old.items.push({ id: 'g', kind: 'rhythm', title: 'Guitar', per: 'any', n: 1, block: areas(old)[1].id, from: '' });
  const S = tidy(old), names = life(S).blocks.map(b => b.title); eq(names, ['Top 3', 'Notes', 'Fitness', 'Creativity', 'Fun', 'Chores', 'Admin', 'Anytime tasks', 'Lists']); eq(S.items.map(i => [i.title, life(S).blocks.find(b => b.id === i.block).title]), [['Guitar', 'Creativity'], ['PS5', 'Fun']]); eq(tidy(structuredClone(S)), S);
  const mine = structuredClone(S); mine.v = 8; const again = tidy(mine); eq(life(again).blocks.map(b => b.title), names); eq(again.items.length, 2);
});

test('version 10: Work and Life gain their pinned blocks once, and pins are kept', () => {
  const old = blank(), T = (S, id) => S.tabs.find(t => t.id === id).blocks.map(b => b.type); old.v = 9; for (const t of old.tabs) t.blocks = t.blocks.filter(b => !['pins', 'latest'].includes(b.type));
  old.items.push(todo({ id: 'a', project: '', pin: 5 }), { id: 'g', kind: 'rhythm', title: 'Guitar', per: 'any', n: 1, block: areas(old)[1].id, from: '', pin: 6 }, todo({ id: 'b', pin: 'x' }));
  const S = tidy(old); eq(T(S, 'work').slice(0, 5), ['focus', 'pins', 'tasks', 'anytime', 'projects']); eq(T(S, 'life').slice(0, 3), ['pins', 'latest', 'area']); eq(S.items.map(i => i.pin), [5, 6, undefined]);
  const again = structuredClone(S); again.v = 9; eq(tidy(again), S); eq(T(blank(), 'work'), T(S, 'work')); eq(T(blank(), 'life'), T(S, 'life'));
});

test('no date, a deadline and a planned day each land on the right day', () => {
  const now = '2026-12-23', on = (x, d, n = now) => L.todoOn(x, d, n), free = todo({}), due = todo({ due: '2026-12-28', from: '2026-12-20' });
  eq([on(free, now), on(due, now), on(due, '2026-12-28')], [false, false, true]);
  eq(L.planFor(due, '2026-12-26', '15:00'), false); eq([due.plan, due.at, due.due, L.dayOf(due)], ['2026-12-26', '15:00', '2026-12-28', '2026-12-26']);
  eq([on(due, now), on(due, '2026-12-26'), on(due, '2026-12-27', '2026-12-27')], [false, true, true]); // not done on its day: it stays until it is
  eq(L.planFor(due, '2026-12-30'), true); eq([due.due, due.plan, due.at], ['2026-12-30', undefined, undefined]);
  L.planFor(due, ''); eq([L.dayOf(due), due.due], ['', '']);
});
test('a task without a date is on no list and in no score until the day it is done', () => {
  const S = blank(), now = '2026-12-23', x = todo({ block: areas(S)[0].id }); S.items.push(x); const life = S.tabs.find(t => t.id === 'life');
  eq(L.tabItems(S, life, now, now), []); eq(L.scoreOf(L.scoreGroups(S, now, now)), null); eq(L.onDay(S, now), []);
  L.planFor(x, now, '09:30'); eq(L.tabItems(S, life, now, now).map(i => i.on), [false]); eq(L.onDay(S, now)[0].time, '09:30'); eq(tidy(structuredClone(S)), S);
  L.planFor(x, ''); x.done = now; eq(L.tabItems(S, life, now, now).map(i => [i.on, i.day]), [[true, '']]);
});
test('older data gains the Anytime tile once, on three tabs', () => {
  const old = blank(); old.v = 11; for (const t of old.tabs) t.blocks = t.blocks.filter(b => b.type !== 'anytime');
  const S = tidy(old), types = id => S.tabs.find(t => t.id === id).blocks.map(b => b.type); for (const id of ['today', 'work', 'life']) eq(types(id), blank().tabs.find(t => t.id === id).blocks.map(b => b.type)); eq(types('money').includes('anytime'), false);
  S.tabs[1].blocks = S.tabs[1].blocks.filter(b => b.type !== 'anytime'); eq(tidy(S).tabs[1].blocks.some(b => b.type === 'anytime'), false);
});

test('spending adds up by week, month and year, for everything or one category', () => {
  const S = blank(), e = (date, amount, cat) => S.entries.push({ id: L.uid(), kind: 'expense', date, amount, cat, title: 'x' }); e('2026-12-20', 10.1, 'Food'); e('2026-12-26', 20.2, 'Wants'); e('2026-12-19', 5, 'Food'); e('2026-01-31', 7, 'Food'); e('2027-01-01', 99, 'Food'); S.entries.push({ id: 'p', kind: 'paid', ref: 'r', month: '2026-12', date: '2026-12-01', title: 'Rent', amount: 900 });
  const at = (span, cat, d = '2026-12-24') => L.spentIn(S, span, d, cat); eq(['week', 'month', 'year'].map(s => at(s).total), [30.3, 935.3, 942.3]); eq(['week', 'month', 'year'].map(s => at(s, 'Food').total), [10.1, 15.1, 22.1]);
  eq(at('month').by, [['Bills & rent', 900], ['Wants', 20.2], ['Food', 15.1]]); eq(at('week', 'Gifts').by.at(-1), ['Gifts', 0]);
  const m = at('month').parts; eq(m.map(p => p.label), ['1–5', '6–12', '13–19', '20–26', '27–31']); eq(m.map(p => p.n), [900, 0, 5, 30.3, 0]); eq([at('week').parts.length, at('year').parts.length, at('year').parts[0].n], [7, 12, 7]);
  for (const s of ['week', 'month', 'year']) for (const d of ['2026-02-28', '2026-08-31', '2026-12-31']) eq(L.cents(at(s, '', d).parts.reduce((a, p) => a + p.n, 0)), at(s, '', d).total);
  eq([L.spanMove('month', '2026-12-31', -1, '2026-12-24'), L.spanMove('month', '2026-11-01', 1, '2026-12-24'), L.spanMove('year', '2026-12-24', 1, '2026-12-24'), L.spanMove('week', '2026-12-31', -1, '2026-12-22')], ['2026-11-01', '2026-12-24', '2027-12-01', '2026-12-22']);
  eq(['bills and rent', 'Rent', 'wants', 'Gifts'].map(n => L.catName(S, n)), ['Bills & rent', 'Bills & rent', 'Wants', 'Gifts']);
});

test('version 13: Today leads with one thing to do; a chosen order and chosen names stay', () => {
  const was = ['summary', 'week', 'didrow', 'cards', 'due', 'donelist', 'schedule', 'coming', 'anytime', 'grid', 'notes'], old = JSON.parse(JSON.stringify(blank())); old.v = 12;
  const names = { didrow: 'Log an activity', cards: 'Work', due: 'My list' }, T = l => l.map(type => ({ id: type + '1', type, title: names[type] || 'x', today: false })), day = S => S.tabs.find(t => t.id === 'today').blocks;
  old.tabs[0].blocks = T(was); const S = tidy(old); eq(day(S).map(b => b.type), DAY); eq(['didrow', 'cards', 'due'].map(k => day(S).find(b => b.type === k).title), ['Quick log', 'Right now', 'My list']); eq(day(S).length, was.length + 1); eq(tidy(S), S);
  old.tabs[0].blocks = T(was.toReversed()); eq(day(tidy(old)).map(b => b.type).filter(k => k !== 'pause'), was.toReversed());
});
test('right now: timed things, the current task, what is due, pins, then anytime', () => {
  const S = blank(), now = '2026-12-24', ids = at => L.nextUp(S, now, at).map(x => x.id), fit = areas(S)[0].id; eq(ids('10:00'), []);
  S.items.push(todo({ id: 'any', block: fit }), todo({ id: 'pin', block: fit, pin: 1 }), todo({ id: 'due', block: fit, due: now }), todo({ id: 'late', block: fit, due: '2026-12-20' }), todo({ id: 'work', project: '' }), todo({ id: 'eve', block: fit, plan: now, at: '19:00' }), todo({ id: 'next', block: fit, due: '2026-12-26' }), todo({ id: 'gone', block: fit, due: now, done: now }),
    { id: 'gym', kind: 'rhythm', title: 'Gym', per: 'days', n: 1, block: fit, from: '' }, { id: 'call', kind: 'event', title: 'Call', date: now, time: '10:15', cat: 'work', done: '' });
  S.focus = 'work'; eq(ids('10:00'), ['call', 'work', 'late', 'due', 'gym', 'pin', 'any', 'eve']); eq(ids('18:45').slice(0, 2), ['eve', 'work']); eq(ids('12:00').includes('call'), false);
  did(S, 'gym', now); eq(ids('10:00').includes('gym'), false); eq(L.nextUp(S, now, '10:00').map(x => x.why).slice(0, 4), ['soon', 'focus', 'late', 'due']);
});

test('version 14: the tracker leaves Life and stays on Today', () => {
  const old = JSON.parse(JSON.stringify(blank())), T = (S, id) => S.tabs.find(t => t.id === id).blocks.map(b => b.type); old.v = 13; old.tabs.find(t => t.id === 'life').blocks.push(block('grid', 'Tracker'));
  const S = tidy(old); eq(T(S, 'life').includes('grid'), false); eq(T(S, 'today').includes('grid'), true); eq(T(S, 'life'), T(blank(), 'life')); eq(tidy(S), S);
});
test('the tracker lists work and life together, counted, for its dates only', () => {
  const S = blank(), fit = areas(S)[0].id, d = n => `2026-12-${n}`; S.items.push({ id: 'gym', kind: 'rhythm', title: 'Gym', per: 'any', n: 1, block: fit, from: '' }, { id: 'run', kind: 'rhythm', title: 'Run', per: 'any', n: 1, block: fit, from: '' },
    todo({ id: 'a', title: 'Call mom', block: fit, done: d(21) }), todo({ id: 'b', title: 'call Mom', block: fit, done: d(23) }), todo({ id: 'c', title: 'Bank', block: fit, done: d(22) }), todo({ id: 'open', block: fit }),
    todo({ id: 't', title: 'Fix', project: '', done: d(22) }), todo({ id: 'u', title: 'Ship', project: '', subs: [{ id: '1', title: 'x', done: d(21) }, { id: '2', title: 'y', done: '' }] }), todo({ id: 'v', title: 'Old', project: '', done: d(10) }));
  did(S, 'gym', d(20)); did(S, 'gym', d(22)); did(S, 'gym', d(24)); did(S, 'gym', d(19)); S.entries.at(-2).mins = 45; L.setPomos(S, d(22), 2);
  const r = L.doneIn(S, d(20), d(26)), g = id => r.groups.find(k => k.id === id).rows.map(x => [x.title, x.n, x.many]);
  eq(r.groups.map(k => k.id), ['work', 'life']); eq(g('life'), [['Gym', 3, true], ['Call mom', 2, true], ['Bank', 1, false]]); eq(g('work'), [['Pomodoros', 2, true], ['Fix', 1, false], ['Ship', 1, false]]);
  eq([r.total, r.mins, r.days], [7, 45, 5]); eq(r.groups[0].rows.map(x => x.finished), [undefined, true, false]); eq(L.doneIn(S, d(27), d(31)).groups, []);
});
