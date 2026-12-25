import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { runLog, instructions } from '../js/logger.js';
import { blank, tidy, KINDS, block } from '../js/state.js';
import { join, shared } from '../js/merge.js';

const eq = assert.deepEqual, now = L.today(), next = L.addDays(now, 1), past = L.addDays(now, -1);
const say = d => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const on = (S, id) => L.wantsIn(S, id).map(x => x.title), G = 'list-groceries', P = 'list-shopping';
const spent = S => S.entries.filter(e => e.kind === 'expense').map(e => [e.title, e.amount, e.cat, e.date]);
const log = (S, ...l) => l.reduce((s, t) => { const r = runLog(t, s, now); eq(r.results.filter(x => !x.ok), [], t); return r.state; }, S);
const add = (S, id, t, more) => L.addWants(S, L.listOf(S, id), t, more);

test('things on a list are stored, not due: they never reach a day, a score or the anytime tasks', () => {
  const S = blank(), base = JSON.stringify(L.scoreGroups(S, now, now)); add(S, G, 'Milk, eggs\nbread'); add(S, G, 'milk'); add(S, P, 'Glasses, the round ones');
  eq(on(S, G), ['Milk', 'eggs', 'bread']); eq(on(S, P), ['Glasses, the round ones']); eq(L.nextUp(S, now, '10:00'), []); eq(JSON.stringify(L.scoreGroups(S, now, now)), base); eq(S.items.some(x => x.kind === 'todo'), false); eq(tidy(S), S);
});
test('a grocery day is one to-do on that day; finishing it logs the price and empties the list', () => {
  const S = blank(), l = L.listOf(S, G); add(S, G, 'Milk, eggs'); L.planTrip(S, l, next); L.planTrip(S, l, now); eq(S.items.filter(x => x.list === G && x.kind === 'todo').length, 1);
  const i = L.tabItems(S, S.tabs.find(t => t.id === 'life'), now, now); eq(i.map(x => [x.title, x.sub]), [['Groceries', '2 things on the list']]); eq(L.nextUp(S, now, '10:00').length, 1);
  const { trip, n } = L.finishTrip(S, l, now, 54.2, ''); eq([n, trip.note, on(S, G)], [2, 'Milk\neggs', []]); eq(spent(S), [['Groceries', 54.2, 'Groceries', now]]); eq(L.doneOn(S, now).map(x => [x.title, x.amount]), [['Groceries', 54.2]]);
  L.backToList(S, trip); eq([on(S, G), spent(S), L.tripFor(S, G) === trip, trip.note], [['Milk', 'eggs'], [], true, '']); eq(tidy(S), S);
});
test('only what was ticked leaves the list, and the rest waits for next time', () => {
  const S = blank(); add(S, G, 'Milk, eggs, bread'); L.wantsIn(S, G)[0].got = true; L.finishTrip(S, L.listOf(S, G), now); eq(on(S, G), ['eggs', 'bread']); eq(L.tripFor(S, G), undefined); eq(spent(S), []);
});
test('one thing bought leaves only itself, and not done or no day puts it back', () => {
  const S = blank(); add(S, P, 'Glasses', { note: 'round', cost: 120, costCat: '' }); add(S, P, 'Shoes'); const x = L.takeWant(S, L.wantsIn(S, P)[0], { done: now });
  eq([on(S, P), x.note, spent(S).map(e => e.slice(0, 2))], [['Shoes'], 'round', [['Glasses', 120]]]); eq(L.backToList(S, x), true); eq(L.wantsIn(S, P).map(w => [w.title, w.note, w.cost]), [['Shoes', '', undefined], ['Glasses', 'round', 120]]); eq(spent(S), []);
  const y = L.takeWant(S, L.wantsIn(S, P)[0], { day: next }); eq([y.plan, on(S, P)], [next, ['Glasses']]); assert.ok(L.todoOn(y, next, now)); eq(tidy(S), S);
});
test('two devices: the same thing added twice is there once, one day per list, and old data gains the lists once', () => {
  const base = shared(blank()), go = t => { const D = structuredClone(base); add(D, G, t); L.planTrip(D, D.lists[0], now); return shared(D); }, J = join(base, go('Milk, eggs'), go('milk, bread'), now);
  eq(on(J, G).map(t => t.toLowerCase()).sort(), ['bread', 'eggs', 'milk']); eq(J.items.filter(x => x.list === G && x.kind === 'todo').length, 1);
  const old = JSON.parse(JSON.stringify(blank())); old.v = 14; delete old.lists; for (const t of old.tabs) t.blocks = t.blocks.filter(b => b.type !== 'lists');
  const A = shared(old), B = shared(old); eq(A.lists, B.lists); eq(join(shared(old), A, B, now).lists.length, 3); eq(tidy(old).tabs.find(t => t.id === 'life').blocks.at(-1).type, 'lists');
  const S = blank(); add(S, P, 'Shoes'); S.lists = S.lists.filter(l => l.id !== P); eq(on(tidy(S), G), ['Shoes']); S.lists = []; eq(tidy(S).lists, []);
});

/* ---------- the logger ---------- */
test('lists by logger: add, give a day, finish, and buy one thing', () => {
  let S = log(blank(), '- [ ] List - Groceries > Milk, eggs, bread\n- [ ] List - Shopping > Expensive glasses - Note: round ones\n- [ ] List - Want to do > Learn to surf\n- [ ] List - Groceries - Plan: ' + say(next));
  eq([on(S, G), on(S, P), on(S, 'list-someday'), L.tripFor(S, G).plan], [['Milk', 'eggs', 'bread'], ['Expensive glasses'], ['Learn to surf'], next]); eq(L.wantsIn(S, P)[0].note, 'round ones'); eq(log(S, '- [ ] List - Groceries > milk').items.length, S.items.length);
  const some = log(S, '- [x] List - Groceries > Milk, eggs', '- [x] List - Groceries - Price: 12'); eq([on(some, G), spent(some)], [['bread'], [['Groceries', 12, 'Groceries', now]]]);
  const line = '- [x] List - Groceries - Price: 54.20 - Time: ' + say(past); S = log(S, line); eq([on(S, G), L.tripFor(S, G), spent(S)], [[], undefined, [['Groceries', 54.2, 'Groceries', past]]]); eq(log(S, line), S);
  const buy = '- [x] List - Shopping > Expensive glasses - Price: $120 - Category: Wants'; S = log(S, buy); eq([on(S, P), spent(S).at(-1)], [[], ['Expensive glasses', 120, 'Wants', now]]); eq(log(S, buy), S);
  const r = runLog('- [x] List - Costco > Milk\n- [ ] List - > \n- [ ] List - Shopping - Plan: ' + say(next), S, now); eq(r.results.map(x => x.ok), [false, false, false]); assert.match(r.results[0].msg, /Yours: Groceries/); eq(r.state, S);
});
test('a list the planner does not have yet is made, once, and a near name finds the one that is there', () => {
  const T = ['- [ ] List - Needs Shopping List > Cetaphil face wash', '- [ ] List - Needs Shopping List > Body wash', '- [ ] List - Groceries > Tortillas (3 packs), Onions, Apples'], S = log(blank(), ...T), of = (s, t) => s.lists.find(l => l.title === t);
  eq(S.lists.map(l => [l.title, l.trip]), [['Groceries', true], ['Shopping', false], ['Want to do', false], ['Needs Shopping List', false]]); eq(on(S, of(S, 'Needs Shopping List').id), ['Cetaphil face wash', 'Body wash']); eq(on(S, G), ['Tortillas (3 packs)', 'Onions', 'Apples']);
  for (const t of T) eq(log(S, t), S, `twice: ${t}`); eq(tidy(S), S); eq(runLog(T.join('\n'), blank(), now).results.map(r => r.msg.startsWith('New list')), [true, false, false]);
  let a = log(blank(), '- [ ] List - Costco > Milk, eggs - One trip: yes', '- [ ] List - Gifts', '- [ ] List - Gifts'); eq([of(a, 'Costco').trip, on(a, of(a, 'Costco').id), of(a, 'Gifts').trip, a.lists.length], [true, ['Milk', 'eggs'], false, 5]);
  a = log(a, '- [ ] List - Grocery list > Rice', '- [ ] List - my shopping list > Socks', '- [ ] List - Costco - One trip: no'); eq([a.lists.length, on(a, G), on(a, P), of(a, 'Costco').trip], [5, ['Rice'], ['Socks'], false]);
  const p = log(blank(), `- [ ] List - Ikea - Plan: ${say(next)}`); eq([of(p, 'Ikea').trip, L.tripFor(p, of(p, 'Ikea').id).plan], [true, next]); eq(log(p, `- [ ] List - Ikea - Plan: ${say(next)}`), p);
  const base = shared(blank()), A = shared(log(base, T[0])), B = shared(log(base, T[1])), J = join(base, A, B, now); eq(J.lists.length, 4); eq(on(J, J.lists[3].id).sort(), ['Body wash', 'Cetaphil face wash']); // the same new list on two devices
  const text = instructions(blank(), now); for (const w of ['One trip: yes', 'the app makes it']) assert.ok(text.includes(w), w); assert.ok(!text.includes('Use only the lists I have'));
});
test('a day for one thing on a shopping list makes it a to-do; finishing a planned trip by any name empties the list', () => {
  const S = log(blank(), '- [ ] List - Shopping > Shoes', '- [ ] List - Shopping > Shoes - Plan: ' + say(next)), x = S.items.find(i => i.title === 'Shoes'); eq([x.kind, x.plan, on(S, P)], ['todo', next, []]); eq(spent(log(S, '- [x] List - Shopping > Shoes - Price: 60')).length, 1);
  for (const l of ['- [x] Life - Groceries - Price: 20', '- [x] List - Groceries - 20 dollars', 'done | Groceries']) { const T = log(blank(), '- [ ] List - Groceries > Milk\n- [ ] List - Groceries - Plan: ' + say(now)), D = log(T, l); eq([on(D, G), D.items.filter(i => i.kind === 'todo' && !i.done).length], [[], 0], l); if (!l.startsWith('done')) eq(spent(D)[0].slice(0, 2), ['Groceries', 20], l); }
});
test('a price on something done goes to Money once, on every kind of line', () => {
  const S = blank(), fit = S.tabs.find(t => t.id === 'life').blocks.find(b => b.title === 'Fitness'); S.items.push({ id: 'gym', kind: 'rhythm', title: 'Gym', block: fit.id, per: 'any', n: 1, from: past });
  const T = [['- [x] Life - Haircut - Price: 35', 'Haircut', 35, 'Needs'], ['- [x] Life - Admin > Shopping - Note: shoes, socks - Price: 80 - Category: Wants', 'Shopping', 80, 'Wants'], ['- [x] Life - Gym - legs - 45 min - Price: 15', 'Gym', 15, 'Health'], ['- [x] Work - Domain renewal - Price: $1,200.50', 'Domain renewal', 1200.5, 'Other'], [`- [x] Event - Concert - Time: ${say(past)} at 8:00 PM - Price: 60`, 'Concert', 60, 'Wants'], ['- [x] Activity - Fitness > Swim - Price: 8', 'Swim', 8, 'Other']];
  for (const [l, title, n, cat] of T) { const a = log(S, l); eq(spent(a).map(e => e.slice(0, 3)), [[title, n, cat]], l); eq(log(a, l), a, `twice: ${l}`); eq(spent(log(a, l.replace(/Price: [$\d,.]+/, 'Price: 99'))).map(e => e[1]), [99], `changed: ${l}`); eq(tidy(a), a); }
  const b = log(S, T[1][0]); eq(b.items.find(x => x.title === 'Shopping').note, 'shoes, socks');
  // Planned with a price, then done: logged then, not before. A price can also come later.
  const p = log(S, '- [ ] Life - Haircut - Price: 35'); eq(spent(p), []); eq(spent(log(p, '- [x] Life - Haircut')).map(e => e[1]), [35]); eq(spent(log(S, '- [x] Life - Haircut', '- [x] Life - Haircut - Price: 40')).map(e => e[1]), [40]);
  const g = log(S, '- [ ] Life - Gym - Price: 12', '- [x] Life - Gym'); eq(spent(g).map(e => e.slice(0, 2)), [['Gym', 12]]);
  eq(runLog('- [x] Life - Haircut - Price: lots\n- [x] Life - Haircut - Price: 0', S, now).results.map(x => x.ok), [false, false]); eq(log(S, '- [ ] Work - Price: compare plans').items.at(-1).title, 'Price: compare plans');
  eq(spent(log(S, '- [x] Money - Price: 9 - Category: Food - Tacos')).map(e => e.slice(0, 3)), [['Tacos', 9, 'Food']]);
});
// The standing rule: anything the app can store, the logger can log and the AI instructions explain.
// A new kind of record fails here until it has a line, or a reason why it is only set up by hand.
test('every kind of record can be logged, and the instructions say how', () => {
  const S = blank(), life = S.tabs.find(t => t.id === 'life'); life.blocks.push(block('counter', 'Water'), block('rating', 'Mood'), block('tracker', 'Vitamins')); S.items.push({ id: 'rent', kind: 'bill', title: 'Rent', amount: 9, day: 1, from: '2026-01' });
  const LINES = { want: ['- [ ] List - Groceries > Milk', 'List -'], todo: ['- [ ] Life - Call Sam', 'Life -'], rhythm: ['- [x] Activity - Fitness > Swim', 'Activity -'], did: ['- [x] Activity - Fitness > Swim', 'Activity -'], event: [`- [ ] Event - Flight - Time: ${say(next)}`, 'Event -'], note: ['- [x] Note - Hi', 'Note -'], project: ['- [ ] Work - App > Fix', 'Work - Project > Task'],
    track: ['log | Life | Vitamins', 'log |'], count: ['log | Life | Water | 2', 'log |'], rate: ['log | Life | Mood | 4', 'log |'], session: ['- [x] Pomodoro - 1', 'Pomodoro -'], expense: ['- [x] Money - 5 - Food - Taco', 'Money -'], paid: ['paid | Rent', 'paid |'], goal: null, bill: null }; // goals and bills are set up in the app
  const text = instructions(S, now); eq(Object.keys(LINES).sort(), [...new Set(KINDS)].sort());
  for (const [kind, x] of Object.entries(LINES)) if (x) { const r = runLog(x[0], S, now); eq(r.results.map(k => k.ok), [true], x[0]); assert.ok([...r.state.items, ...r.state.entries].some(k => k.kind === kind), kind); assert.ok(text.includes(x[1]), `instructions: ${kind}`); }
  for (const w of ['Price: 35', 'Category: Wants', 'Note: shoes', 'one trip']) assert.ok(text.includes(w), w); assert.match(text, /Lists: Groceries \(one trip\): empty/); eq(/undefined|\[object/.test(text), false);
});
