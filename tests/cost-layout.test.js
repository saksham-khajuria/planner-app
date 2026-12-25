import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { blank, block, tidy } from '../js/state.js';
import { join, shared } from '../js/merge.js';

const eq = assert.deepEqual, now = L.today(), before = L.addDays(now, -1);
const todo = o => ({ id: L.uid(), kind: 'todo', title: 'Haircut', block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });
const spent = S => S.entries.filter(e => e.kind === 'expense').map(e => [e.title, e.amount, e.cat, e.date]);

test('a price becomes one expense when the thing is done, follows it, and leaves when it is not done', () => {
  const S = blank(), x = todo({ cost: 35, costCat: '' }); S.items.push(x); L.logCost(S, x); eq(spent(S), []);
  x.done = now; L.logCost(S, x); L.logCost(S, x); eq(spent(S), [['Haircut', 35, 'Needs', now]]);
  L.setCost(x, 40, 'Health'); x.done = before; L.logCost(S, x); eq(spent(S), [['Haircut', 40, 'Health', before]]); eq(L.costOwner(S, S.entries[0]), x);
  x.done = ''; L.logCost(S, x); eq(spent(S), []); eq(x.cost, 40);
  x.done = now; L.logCost(S, x); L.setCost(x, '', ''); L.logCost(S, x); eq(spent(S), []); eq('cost' in x, false);
});
test('tasks, activities and planned activities carry prices too', () => {
  const S = blank(), t = todo({ title: 'Domain', project: '', cost: 12, costCat: 'Other' }); S.items.push(t); L.finishTask(S, t, now); eq(spent(S).length, 1); L.reopenTask(S, t); eq(spent(S), []);
  const gym = { id: 'gym', kind: 'rhythm', title: 'Gym', block: 'a', per: 'any', n: 1, from: now }, plan = todo({ title: 'Gym', cost: 10, costCat: '' }); S.items.push(gym, plan);
  L.logDid(S, gym, now); const e = S.entries.find(k => k.kind === 'did'); L.setCost(e, 5); L.logCost(S, e); L.moveCost(S, plan, e); eq(spent(S), [['Gym', 15, 'Health', now]]);
});
test('a day lists something with a price once', () => {
  const S = blank(), x = todo({ done: now, cost: 35, costCat: '' }); S.items.push(x); L.logCost(S, x); S.entries.push({ id: 'e', kind: 'expense', date: now, title: 'Pizza', amount: 9, cat: 'Food' });
  eq(L.doneOn(S, now).map(k => [k.kind, k.amount]), [['todo', 35], ['expense', 9]]);
  S.items = []; eq(L.doneOn(S, now).map(k => k.kind), ['expense', 'expense']); // the spending outlives the to-do
});
test('the same category is offered again for the same thing', () => {
  const S = blank(); eq(L.guessCat(S, 'Something'), 'Other'); eq(L.guessCat(S, 'Uber home'), 'Transport');
  S.entries.push({ id: 'e', kind: 'expense', date: now, title: 'haircut', amount: 9, cat: 'Looks' }); eq(L.guessCat(S, 'Haircut'), 'Looks');
});
test('prices, sizes and columns survive a save; nonsense does not', () => {
  const S = blank(), day = S.tabs[0], [a, b, c] = day.blocks; S.items.push(todo({ cost: 35, costCat: 'Needs' }), todo({ cost: -4 }), todo({ cost: 'x' }));
  a.size = 'S'; b.wsize = 'S'; c.size = 'XL'; day.wide = [[b.id, 7], [a.id]]; S.tabs[1].wide = 'no';
  const T = tidy(JSON.parse(JSON.stringify(S))), d = T.tabs[0]; eq(T.items.map(x => x.cost), [35, undefined, undefined]);
  eq([d.blocks[0].size, d.blocks[1].wsize, d.blocks[2].size], ['S', undefined, undefined]); eq(d.wide, [[b.id], [a.id]]); eq(T.tabs[1].wide, undefined); eq(tidy(T), T);
});
test('two devices that priced the same thing end with one expense', () => {
  const S = blank(); S.items.push({ id: 'gym', kind: 'rhythm', title: 'Gym', block: '', per: 'any', n: 1, from: now }, todo({ id: 'h', cost: 35, costCat: '' })); const base = shared(S);
  const go = (id, cost) => { const D = structuredClone(base), h = D.items.find(x => x.id === 'h'); h.done = now; L.logCost(D, h); L.logDid(D, D.items[0], now); const e = D.entries.find(x => x.kind === 'did'); e.id = id; if (cost) { L.setCost(e, cost); L.logCost(D, e); } return shared(D); };
  for (const [m, t, sum] of [[5, 5, 40], [5, 0, 40], [0, 5, 40]]) { const J = join(base, go('a', m), go('b', t), now); eq(spent(J).length, 2); eq(spent(J).reduce((n, e) => n + e[1], 0), sum); for (const e of J.entries.filter(k => k.kind === 'expense')) assert.ok(L.costOwner(J, e), 'linked'); }
});
test('columns keep the chosen places and find room for new blocks', () => {
  const t = { blocks: ['a', 'b', 'c', 'd'].map(id => ({ id })) }, side = b => b.id === 'd', ids = l => l.map(c => c.map(b => b.id).join(''));
  eq(ids(L.columns(t, side)), ['abc', 'd']); t.wide = [['d', 'gone', 'b'], ['a', 'd']]; eq(ids(L.columns(t, side)), ['dbc', 'a']);
});
test('small ones share a row; the rest take the full width', () => {
  const s = { small: true }, f = { small: true, free: true }, l = { small: false };
  eq(L.spans([l, f, l, f, f], false), [6, 6, 6, 3, 3]); eq(L.spans([s], false), [3]); eq(L.spans([s, f, l], true), [2, 2, 6]); eq(L.spans([f, f, f], true), [2, 2, 2]); eq(L.spans([f, f], true), [3, 3]);
});
test('pulling a corner lands on a size the block has, never below a square', () => {
  const all = ['S', 'M', 'L'], two = ['S', 'L'];
  eq(L.pullTo('L', all, -200, 0, 90), 'S'); eq(L.pullTo('L', all, 0, -80, 90), 'M'); eq(L.pullTo('L', two, 0, -80, 90), 'S'); eq(L.pullTo('S', all, -900, -900, 90), 'S');
  eq(L.pullTo('S', all, 120, 0, 90), 'M'); eq(L.pullTo('S', two, 120, 0, 90), 'L'); eq(L.pullTo('S', all, 0, 200, 90), 'L'); eq(L.pullTo('L', ['L'], -900, -900, 90), 'L'); eq(L.pullTo('M', all, 5, 5, 90), 'M');
  const b = block('due', 'x'); eq(L.sizeOf(b, true), 'L'); L.setSize(b, true, 'S'); eq([L.sizeOf(b, true), L.sizeOf(b, false)], ['S', 'L']); L.setSize(b, true, 'L'); eq('wsize' in b, false); eq(L.sizeOf(block('area', 'x'), false), 'S');
});
