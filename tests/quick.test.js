import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { runLog, instructions } from '../js/logger.js';
import { blank, tidy } from '../js/state.js';
import { join, shared } from '../js/merge.js';

const eq = assert.deepEqual, now = L.today(), past = L.addDays(now, -1), names = S => L.quickTiles(S, now).map(r => r.title), R = (S, t) => S.items.find(x => x.title === t);
const log = (S, ...l) => l.reduce((s, t) => { const r = runLog(t, s, now); eq(r.results.filter(x => !x.ok), [], t); return r.state; }, S);
const make = (...t) => { const S = blank(), b = S.tabs.find(k => k.id === 'life').blocks.find(k => k.title === 'Fitness').id; for (const x of t) S.items.push({ id: x.toLowerCase(), kind: 'rhythm', title: x, block: b, per: 'any', n: 1, from: past }); return tidy(S); };
const did = (S, t) => S.entries.filter(e => e.kind === 'did' && e.itemId === R(S, t).id);

test('the most used six show until someone picks; then exactly the picked ones, in their order', () => {
  const S = make('A', 'B', 'C', 'D', 'E', 'F', 'G'); L.logDid(S, R(S, 'G'), past); eq(names(S), ['G', 'A', 'B', 'C', 'D', 'E']);
  L.hideTile(S, 'a', now); eq(names(S), ['G', 'B', 'C', 'D', 'E']); L.showTile(S, 'f', now); L.showTile(S, 'f', now); eq(names(S), ['G', 'B', 'C', 'D', 'E', 'F']);
  L.setTiles(S, ['c', 'g', 'a']); eq(names(S), ['C', 'G', 'A']); L.logDid(S, R(S, 'F'), now); eq(names(S), ['C', 'G', 'A']); eq(tidy(S), S); eq(did(S, 'G').length, 1);
  L.setTiles(S, []); eq(names(tidy(S)), []); // none is a choice too
});
test('amounts: minutes and numbers add up in the day, and the ones used lately are offered', () => {
  const S = make('Guitar', 'Reading'), g = R(S, 'Guitar'), r = R(S, 'Reading'); L.setAsk(r, 'count', 'pages');
  L.logDid(S, g, now, '', 25, true); L.logDid(S, g, now, '', 10, true); L.logDid(S, r, now, '', 0, true, 12); L.logDid(S, r, now, '', 0, true, 1);
  eq(L.amountText(g, did(S, 'Guitar')[0]), '35 min'); eq(L.amountText(r, did(S, 'Reading')[0]), '13 pages'); eq(L.amountText(r, { n: 1 }), '1 page'); eq(L.amountText(r, { mins: 0 }), '');
  assert.ok(L.amountsFor(S, g).includes(35)); eq(L.amountsFor(S, g).length, 8); eq(L.amountsFor(S, r), L.amountsFor(S, r).toSorted((a, b) => a - b)); eq(tidy(S), S);
  eq(L.doneOn(S, now).map(x => [x.title, x.sub, x.mins]), [['Guitar', 'Activity', 35], ['Reading', 'Activity · 13 pages', 0]]);
  L.setAsk(r, 'mins'); eq([r.ask, r.unit], [undefined, undefined]); eq(did(tidy(S), 'Reading')[0].n, 13);
});
test('the logger sets up tiles and logs numbers, and pasting twice changes nothing', () => {
  const S = make('Gym'), T = ['- [ ] Activity - Creativity > Reading - Ask: pages - Quick log: yes', '- [x] Life - Reading - 20 pages', '- [x] Activity - Fitness > Meditate - 10 min - Ask: minutes - Quick log: yes', '- [ ] Activity - Gym - Quick log: no', '- [x] Activity - Fitness > Pushups - 40 - Ask: reps'];
  let a = S; for (const t of T) { a = log(a, t); eq(log(a, t), a, `twice: ${t}`); }
  eq(names(a), ['Reading', 'Meditate']); eq([R(a, 'Reading').ask, R(a, 'Reading').unit], ['count', 'pages']); eq(did(a, 'Reading').map(e => [e.n, e.note]), [[20, '']]); eq(did(a, 'Meditate')[0].mins, 10); eq(did(a, 'Pushups')[0].n, 40); eq(did(a, 'Gym'), []); eq(a.items.some(x => x.kind === 'todo'), false); eq(tidy(a), a);
  eq(did(log(a, '- [x] Life - Reading - +5 pages - Note: Dune'), 'Reading').map(e => [e.n, e.note]), [[25, 'Dune']]); eq(did(log(a, '- [x] Life - Reading 30 pages'), 'Reading')[0].n, 30); eq(did(log(a, 'Reading 7 pages'), 'Reading')[0].n, 7);
  // Without a count, a number stays part of what was done, and these words are free to use in titles.
  eq(did(log(S, '- [x] Life - Gym - 20 pushups'), 'Gym')[0].note, '20 pushups'); eq(log(S, '- [ ] Work - Email - Ask: a raise').items.at(-1).title, 'Email - Ask: a raise');
  eq(log(a, '- [ ] Life - Reading - 20 pages - Plan: tomorrow').items.at(-1).note, '20 pages'); eq(runLog('- [ ] Activity - Gym - Quick log: maybe', S, now).results[0].ok, false);
  const text = instructions(a, now); for (const w of ['Ask: pages', 'Quick log: yes', 'Quick log: no', 'Reading (counts pages)', 'Quick log: Reading, Meditate']) assert.ok(text.includes(w), w);
});
test('two devices: tiles and amounts from both are kept', () => {
  const base = shared(make('Gym', 'Run', 'Reading')), a = structuredClone(base), b = structuredClone(base);
  L.setTiles(a, ['run', 'gym']); L.setAsk(b.items.find(x => x.id === 'reading'), 'count', 'pages'); b.entries.push({ id: 'x1', kind: 'did', itemId: 'reading', date: now, note: '', mins: 0, n: 20 }); a.entries.push({ id: 'x2', kind: 'did', itemId: 'reading', date: now, note: '', mins: 0 });
  for (const S of [join(base, a, b, now), join(base, b, a, now)]) { eq(names(S), ['Run', 'Gym']); eq(R(S, 'Reading').unit, 'pages'); eq(did(S, 'Reading').map(e => e.n), [20]); }
});
