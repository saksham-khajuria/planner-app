import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { blank, block, tidy, TEMPLATES } from '../js/state.js';

const eq = assert.deepEqual;
const did = (S, ref, ...dates) => dates.forEach(date => S.entries.push({ id: L.uid(), kind: 'did', ref, date, note: '', mins: 0 }));
const todo = o => ({ id: L.uid(), kind: 'todo', title: 'x', block: '', due: '', pri: 0, done: '', top: '', topAt: 0, ...o });

test('dates cross daylight saving, months and years', () => {
  eq(L.addDays('2026-03-07', 2), '2026-03-09'); eq(L.addDays('2026-10-31', 2), '2026-11-02');
  eq(L.daysBetween('2026-03-07', '2026-03-09'), 2); eq(L.daysBetween('2026-10-31', '2026-11-02'), 2);
  eq(L.monday('2026-12-27'), '2026-12-21'); eq(L.monday('2027-01-01'), '2026-12-28');
  eq(L.addMonths('2026-12', 1), '2027-01'); eq(L.daysInMonth('2028-02'), 29);
  eq(L.isDate('2026-02-30'), false); eq(L.isDate('2026-12-24'), true);
});
test('three times a week: every 2 days, then hidden until Monday', () => {
  const r = { per: 'week', n: 3 };
  eq(L.nextDue(r, []), null);
  eq(L.nextDue(r, ['2026-12-21']), '2026-12-23');
  eq(L.nextDue(r, ['2026-12-21', '2026-12-22', '2026-12-23']), '2026-12-28');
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
test('day score counts top 3, rhythms, dated to-dos and schedule; not events; no double count', () => {
  const S = blank(), now = '2026-12-23'; S.started = '2026-12-01';
  eq(L.scoreOf(L.dayGroups(S, now, now)), null);
  const fit = S.tabs.find(t => t.id === 'life').blocks[0];
  S.items.push(todo({ project: 'p', due: now, top: now, done: now }), todo({ project: 'p', due: '2026-12-20' }), todo({ project: 'p' }),
    { id: 'gym', kind: 'rhythm', title: 'Gym', per: 'week', n: 3, block: fit.id, from: '' }, { id: 'e', kind: 'event', title: 'E', date: now, time: '', cat: 'work', block: '' });
  S.days[now] = { schedule: [{ id: 's', time: '09:00', title: 'Plan', done: true }] };
  const g = L.dayGroups(S, now, now);
  eq(g.map(x => [x.name, x.done, x.all]), [['Work', 1, 2], ['Life', 0, 1], ['Schedule', 1, 1]]);
  eq(L.scoreOf(g), 50);
  did(S, 'gym', now); eq(L.scoreOf(L.dayGroups(S, now, now)), 75);
});
test('past scores stay as saved, and overdue items follow today', () => {
  const S = blank(); S.started = '2026-12-01'; const t = todo({ project: 'p', due: '2026-12-22' }); S.items.push(t);
  L.saveScore(S, '2026-12-22', '2026-12-22'); S.items = [];
  eq(L.scoreOf(L.dayGroups(S, '2026-12-22', '2026-12-23')), 0);
  eq(L.todoOn(t, '2026-12-23', '2026-12-23'), true); eq(L.todoOn(t, '2026-12-24', '2026-12-23'), false);
  t.done = '2026-12-23'; eq(L.todoOn(t, '2026-12-23', '2026-12-23'), true); eq(L.todoOn(t, '2026-12-22', '2026-12-23'), false);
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
  const m = L.moneyFor(S, '2026-12'); eq([m.spent, m.left, m.by[0], m.by[1]], [900.3, 2099.7, ['Bills', 900], ['Food', 0.3]]);
  eq(L.moneyFor(S, '2026-10').income, 0); eq(L.billDue({ day: 31 }, '2027-02'), '2027-02-28');
});
test('chart data and streaks', () => {
  const w = L.perWeek([{ date: '2026-12-21' }, { date: '2026-12-27' }, { date: '2026-12-20' }], '2026-12-23', 8);
  eq(w.length, 8); eq(w.slice(-2).map(x => x.n), [1, 2]);
  eq(L.streak(['2026-12-21', '2026-12-22'], '2026-12-23'), 2); eq(L.streak(['2026-12-20'], '2026-12-23'), 0);
});
test('timer finishes while the phone was locked, and logs once', () => {
  const S = blank(), end = new Date(2026, 11, 23, 23, 50).getTime(); S.timer = { st: 'run', mins: 25, left: 0, end };
  eq(L.settleTimer(S, end - 1), false); eq(L.settleTimer(S, end + 36e5), true); eq(L.settleTimer(S, end + 36e5), false);
  eq(S.entries.map(e => [e.date, e.mins]), [['2026-12-23', 25]]);
});
test('backup round trip keeps custom tabs; bad files are refused or cleaned', () => {
  const S = blank(); S.tabs.push({ id: 'h', name: 'Health', icon: 'drop', color: 'slate', builtin: false, blocks: TEMPLATES.daily.blocks() });
  S.items.push(todo({ block: 'k', due: '2026-12-26' }), { id: 'n', kind: 'note', block: '', text: '<b>x</b>', date: '2026-12-23' });
  S.entries.push({ id: 'c', kind: 'count', date: '2026-12-23', ref: S.tabs[5].blocks[0].id, n: 4 }); S.manual = { text: '# Hi', date: '2026-12-23' };
  L.saveScore(S, L.today(), L.today());
  eq(tidy(JSON.parse(JSON.stringify(S))), S); eq(tidy(tidy(S)), tidy(S));
  assert.throws(() => tidy({})); assert.throws(() => tidy(null)); assert.throws(() => tidy({ ...S, v: 99 }));
  const bad = tidy({ v: 1, tabs: [{ id: 'z', color: 'red;x', blocks: [{ type: 'nope' }] }], items: [{ kind: '__proto__' }, { kind: 'event', date: 'soon' }, null], entries: [{ kind: 'constructor' }] });
  eq([bad.items.length, bad.entries.length, bad.tabs[0].color, bad.tabs[0].blocks.length, bad.tabs.length], [0, 0, 'amber', 0, 6]);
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
