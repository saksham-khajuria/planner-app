import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { runLog, instructions } from '../js/logger.js';
import { blank, tidy } from '../js/state.js';

const eq = assert.deepEqual, now = '2026-12-24', mon = '2026-12-28', at = '10:00', life = (S, n) => S.tabs.find(t => t.id === 'life').blocks.find(b => b.title === n).id;
const up = S => L.nextUp(S, now, at).map(k => k.item.title), list = S => L.todayList(S, now, at).map(x => x.title), I = (S, t) => S.items.find(x => x.title === t);
function make() {
  const S = blank(), t = (title, o) => S.items.push({ id: title, kind: 'todo', title, block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });
  t('PR merge', { project: '', plan: now }); t('Report', { project: '', due: now }); t('Someday task', { project: '' }); t('Bill', { block: life(S, 'Admin'), due: now });
  for (const [title, b] of [['Gym', 'Fitness'], ['PS5', 'Fun']]) S.items.push({ id: title, kind: 'rhythm', title, block: life(S, b), per: 'any', n: 1, from: '2026-12-01' });
  S.focus = 'PR merge'; return tidy(S);
}
test('a day off: work moves to Monday, and what was picked instead takes its place', () => {
  const S = make(); eq(up(S)[0], 'PR merge'); eq(L.nextMonday(now), mon); eq(L.workLater(S, now, mon), 2); eq([L.dayOf(I(S, 'PR merge')), I(S, 'Report').due, S.focus], [mon, mon, '']); eq(up(S), ['Bill']);
  L.forToday(S, 'Gym', now); L.forToday(S, 'PS5', now); L.forToday(S, 'Gym', now); eq(list(S).sort(), ['Bill', 'Gym', 'PS5']); const x = L.choose(S, 'PS5', now, at); eq([up(S)[0], list(S)[0], x.kind], ['PS5', 'PS5', 'todo']); eq(tidy(S), S);
  L.logDid(S, S.items.find(r => r.id === 'PS5'), now, 'FIFA', 60); eq(L.usePlan(S, S.items.find(r => r.id === 'PS5'), now), true); eq([S.focus, list(S).includes('PS5'), S.items.filter(i => i.title === 'PS5').length], ['', false, 1]);
});
test('what is picked stays until it is done or moved to a later day', () => {
  const S = make(); L.planFor(I(S, 'PR merge'), '2026-12-25'); eq(L.focusOf(S, now), undefined); assert.ok(!up(S).slice(0, 2).includes('PR merge'));
  S.items.push({ id: 'ev', kind: 'event', title: 'Call', date: now, time: '10:10', cat: 'work', done: '', note: '' }); eq(up(S)[0], 'Call'); L.choose(S, 'Bill', now, at); eq(up(S)[0], 'Bill'); // a pick wins over what is coming up
  L.choose(S, 'Someday task', now, at); eq([up(S)[0], L.dayOf(I(S, 'Someday task'))], ['Someday task', now]);
});
test('taking something off today: plans go, deadlines stay, activities rest until tomorrow', () => {
  const S = make(); eq(L.notToday(S, 'Bill', now), false); eq(L.notToday(S, 'PR merge', now), true); eq([L.dayOf(I(S, 'PR merge')), S.focus], ['', '']);
  const x = L.forToday(S, 'Gym', now); L.notToday(S, x.id, now); eq(S.items.filter(i => i.title === 'Gym').map(i => i.kind), ['rhythm']);
  Object.assign(S.items.find(i => i.id === 'Gym'), { per: 'days', n: 1 }); assert.ok(list(S).includes('Gym')); const all = L.scoreGroups(S, now, now).find(g => g.name === 'Life').all; L.notToday(S, 'Gym', now); assert.ok(!list(S).includes('Gym')); eq(L.scoreGroups(S, now, now).find(g => g.name === 'Life').all, all - 1); eq(tidy(S).days[now].off, ['Gym']);
  assert.ok(L.todayList(S, '2026-12-25', at).some(i => i.id === 'Gym')); L.forToday(S, 'Gym', now); eq(list(S).filter(t => t === 'Gym').length, 1); eq(S.days[now].off, undefined);
});
test('an activity that is due stays away once it is moved to another day or taken off', () => {
  const S = make(); Object.assign(S.items.find(i => i.id === 'Gym'), { per: 'week', n: 3 }); assert.ok(list(S).includes('Gym'));
  const x = L.forToday(S, 'Gym', now); L.planFor(x, '2026-12-25'); assert.ok(!list(S).includes('Gym')); const c = L.choices(S, now, at); eq([c.acts.some(i => i.title === 'Gym'), c.todos.some(i => i.title === 'Gym')], [true, false]);
  L.forToday(S, 'Gym', now); eq(list(S).filter(t => t === 'Gym').length, 1); L.notToday(S, x.id, now); assert.ok(!list(S).includes('Gym')); assert.ok(L.todayList(S, '2026-12-25', at).some(i => i.id === 'Gym'));
  L.forToday(S, 'Gym', now); assert.ok(list(S).includes('Gym'));
});
test('lists: to one, from one, and a whole one for today', () => {
  const S = make(); I(S, 'PR merge').subs = [{ id: 's', title: 'Tests', done: '' }]; L.toList(S, I(S, 'PR merge'), L.listOf(S, 'list-someday')); const w = I(S, 'PR merge'); eq([w.kind, w.note, S.focus], ['want', 'Tests', '']);
  L.addWants(S, L.listOf(S, 'list-groceries'), 'Milk, eggs'); const c = L.choices(S, now, at); eq(c.lists.map(x => x.title), ['Groceries', 'PR merge']); eq([c.acts.length, c.todos.length, c.tasks.map(x => x.title)], [2, 0, ['Someday task']]);
  eq(L.choose(S, 'list-groceries', now, at).list, 'list-groceries'); eq(up(S)[0], 'Groceries'); const x = L.choose(S, w.id, now, at); eq([up(S)[0], x.want], ['PR merge', 'list-someday']); L.notToday(S, x.id, now); eq(L.wantsIn(S, 'list-someday').length, 1); eq(tidy(S), S);
});
test('the logger can do all of it, and pasting twice changes nothing', () => {
  let S = make(); for (const l of ['later | work | Dec 28, 2026', 'now | Gym', 'later | Bill | Dec 26, 2026', 'move | Someday task | Want to do', 'skip | PS5', '- [ ] Life - PS5 - Plan: Dec 24, 2026']) { const r = runLog(l, S, now); eq(r.results.map(x => x.ok), [true], `${l}: ${r.results[0].msg}`); eq(runLog(l, r.state, now).state, r.state, `twice: ${l}`); S = r.state; }
  eq([up(S)[0], L.dayOf(I(S, 'Bill')), L.dayOf(I(S, 'PR merge')), I(S, 'Someday task').kind], ['Gym', '2026-12-26', mon, 'want']); assert.ok(list(S).includes('PS5')); eq(tidy(S), S);
  eq(runLog('later | work | Dec 1, 2026\nmove | Bill | Nowhere\nnow | Nothing like this', S, now).results.map(x => x.ok), [false, false, false]);
  const text = instructions(S, now); for (const w of ['now | Gym', 'later | work | Dec 28, 2026', 'skip | Gym', 'move | ']) assert.ok(text.includes(w), w);
});
test('the note joins Today once, above Right now, the same on two devices', () => {
  const old = blank(), t = old.tabs[0]; old.v = 18; t.blocks = t.blocks.filter(b => b.type !== 'pause'); const id = k => t.blocks.find(b => b.type === k).id; t.wide = [[id('summary'), id('cards')], [id('due')]];
  const S = tidy(old), d = S.tabs[0]; eq(d.blocks.map(b => b.type).slice(0, 4), ['summary', 'week', 'pause', 'cards']); eq(d.wide[0], [id('summary'), 'pause-note', id('cards')]); eq(tidy(old).tabs, S.tabs); eq(tidy(S), S);
  d.blocks = d.blocks.filter(b => b.type !== 'pause'); assert.ok(!tidy(S).tabs[0].blocks.some(b => b.type === 'pause')); // taken off, it stays off
});
