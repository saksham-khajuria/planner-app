import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { runLog, instructions } from '../js/logger.js';
import { blank, tidy } from '../js/state.js';
import { join, shared } from '../js/merge.js';

const eq = assert.deepEqual, now = '2026-12-27', ms = (d, h) => +new Date(`${d}T${h}`), notes = S => S.items.filter(i => i.kind === 'note').map(n => [n.title, n.text, n.date]);
const log = (S, t) => { const r = runLog(t, S, now); eq(r.results.map(x => x.ok), r.results.map(() => true), r.results.map(x => x.msg).join()); return r; };

test('the focus timer starts fresh each day, and what was finished stays on its own day', () => {
  const S = blank(), T = o => { S.timer = { st: 'idle', mins: 25, left: 1500, end: 0, ...o }; };
  T({ st: 'done', end: ms('2026-12-26', '21:00') }); eq(L.settleTimer(S, ms('2026-12-26', '23:59')), false); eq(S.timer.st, 'done'); eq(L.settleTimer(S, ms(now, '00:01')), true); eq([S.timer.st, S.timer.left], ['idle', 1500]); eq(L.settleTimer(S, ms(now, '00:02')), false);
  T({ st: 'pause', left: 600, end: ms('2026-12-26', '21:00') }); L.settleTimer(S, ms('2026-12-26', '22:00')); eq([S.timer.st, S.timer.left], ['pause', 600]); L.settleTimer(S, ms(now, '08:00')); eq([S.timer.st, S.timer.left], ['idle', 1500]);
  T({ st: 'run', end: ms('2026-12-26', '23:50') }); eq(L.settleTimer(S, ms(now, '08:00')), true); eq([S.timer.st, L.pomosOn(S, '2026-12-26'), L.pomosOn(S, now)], ['idle', 1, 0]);
  T({ st: 'run', end: ms(now, '00:10') }); L.settleTimer(S, ms(now, '00:10')); eq([S.timer.st, L.pomosOn(S, now)], ['done', 1]); eq(tidy(S), S);
});
test('Pomodoros by logger: a total for the day, more with a plus, and twice changes nothing', () => {
  const S = blank(), a = log(S, '- [x] Pomodoro - 5').state; eq(L.pomosOn(a, now), 5); eq(log(a, '- [x] Pomodoro - 5\npomodoro | 5').state, a); eq(log(a, '- [x] Pomodoro - 3').state, a);
  eq(L.pomosOn(log(a, '- [x] Pomodoro - +2').state, now), 7); const y = log(a, '- [x] Pomodoro - 4 - Time: Dec 26, 2026').state; eq([L.pomosOn(y, '2026-12-26'), L.pomosOn(y, now)], [4, 5]); eq(L.doneOn(y, '2026-12-26')[0].title, '4 Pomodoros');
  eq(runLog('- [x] Pomodoro - 0\n- [x] Pomodoro - many', S, now).results.map(r => r.ok), [false, false]);
});
test('a note has a title and details, and an older note gets its title from its first line', () => {
  const long = 'word '.repeat(40).trim(), old = blank(); old.v = 19; old.items = ['Wifi code', 'Trip ideas\nLisbon\n\nPorto', long, ''].map((text, i) => ({ id: `n${i}`, kind: 'note', block: '', text, date: now }));
  const S = tidy(old); eq(notes(S).map(n => n.slice(0, 2)), [['Wifi code', ''], ['Trip ideas', 'Lisbon\n\nPorto'], ['', long], ['', '']]); eq(tidy(S), S); eq(shared(tidy(old)), shared(tidy(old))); eq(join(shared(S), shared(S), shared(S), now).items.length, 4);
  eq(L.doneOn(S, now).slice(0, 3).map(x => [x.title, x.note]), [['Wifi code', ''], ['Trip ideas', 'Lisbon\n\nPorto'], [long, '']]);
});
test('notes by logger: title and details, once', () => {
  const l = '- [x] Note - App idea - Details: a map of quiet cafes - with ratings\\nask Sam', S = log(blank(), l).state; eq(notes(S), [['App idea', 'a map of quiet cafes - with ratings\nask Sam', now]]); eq(log(S, l).state, S); eq(tidy(S), S);
  const more = log(S, '- [x] Note - app idea - start small').state; eq(notes(more), [['App idea', 'a map of quiet cafes - with ratings\nask Sam\nstart small', now]]); eq(log(more, '- [x] Note - App idea').state, more);
  eq(notes(log(blank(), '- [x] Note - Just a line\nnote | Old way | more').state), [['Just a line', '', now], ['Old way', 'more', now]]);
  const t = instructions(S, now); for (const w of ['Note - Title - the details', 'Write \\n where', 'write +2']) assert.ok(t.includes(w), w); assert.ok(!t.includes('App idea'));
});
test('undoing the last run also takes back a list it made, and an undo saved before that still works', () => {
  const S = blank(), r = log(S, '- [ ] List - Costco > Towels'), d = L.diff(S, r.state), T = structuredClone(r.state); L.revert(T, d); eq([T.lists, T.items], [S.lists, S.items]);
  const O = structuredClone(r.state); delete d.parts.lists; L.revert(O, d); eq(O.items, []);
});
