import test from 'node:test';
import assert from 'node:assert/strict';
import { runLog, instructions } from '../js/logger.js';
import { blank, block } from '../js/state.js';
import { diff, revert, countFor } from '../js/logic.js';

const now = '2026-12-23', eq = assert.deepEqual;
function setup() {
  const S = blank(), life = S.tabs.find(t => t.id === 'life').blocks;
  S.tabs.push({ id: 'h', name: 'Health', icon: 'drop', color: 'slate', blocks: [block('counter', 'Water'), block('rating', 'Mood'), block('tracker', 'Vitamins'), block('todo', 'List')] });
  S.tabs[0].blocks.push(block('top3', 'Top 3'));
  S.items.push({ id: 'gym', kind: 'rhythm', title: 'Gym', per: 'week', n: 3, block: life[0].id, from: '' }, { id: 'rent', kind: 'bill', title: 'Rent', amount: 900, day: 1, from: '2026-01' });
  return S;
}
test('every command from the spec and plan works', () => {
  const S = setup(), r = runLog(`\`\`\`
pomodoro 5 | Work
task | App | Fix CI failures | due 2026-12-26 | high
top3 | fix ci failures
done | Fix CI failures
did | gym | legs | 45 min
todo | Admin | Renew ID | due 2027-01-10
event | 2026-12-24 11:00 | Team standup | work
next | Extract the resolve function
note | Free text
spent | $12.50 | food | Lunch
paid | Rent
add | Health | Buy vitamins | due 2027-01-10
log | Health | Water | 3
- log | Health | Water | 2 | on 2026-12-22
log | Health | Mood | 4
log | Health | Vitamins
\`\`\``, S, now);
  eq(r.results.filter(x => !x.ok), []); eq(r.results.length, 16); eq(r.dates.sort(), ['2026-12-22', now]);
  const n = r.state, k = x => n.entries.filter(e => e.kind === x);
  eq(k('session').length, 5); eq([k('did')[0].note, k('did')[0].mins], ['legs', 45]); eq([k('expense')[0].amount, k('expense')[0].cat, k('expense')[0].title], [12.5, 'Food', 'Lunch']);
  const t = n.items.find(i => i.title === 'Fix CI failures'); eq([t.due, t.pri, t.top, t.done], ['2026-12-26', 3, now, now]);
  eq(countFor(n, n.tabs[5].blocks[0].id, now), 3); eq(n.next.text, 'Extract the resolve function');
  eq(S.entries.length, 0);
  const d = diff(S, n); revert(n, d); eq([n.items, n.entries, n.next], [S.items, S.entries, null]);
});
test('bad lines are explained and do not stop good ones', () => {
  const S = setup(); S.items.push({ id: 'a', kind: 'rhythm', title: 'Run long', per: 'week', n: 1 }, { id: 'b', kind: 'rhythm', title: 'Run short', per: 'week', n: 1 });
  const r = runLog(['hello there', 'did | run', 'did | chess', 'spent | abc | Food', 'spent | 5', 'event | 2026-02-30 | X', 'event | 2026-12-24 25:00 | X', 'log | Health | Mood | 9', 'did | gym | on 2027-01-01',
    'add | Life | X', 'add | Money | X', 'task | App', 'constructor | x', 'pomodoro 0', 'task | App | X | due soon', 'note | ok'].join('\n'), S, now);
  eq(r.results.map(x => x.ok), [...Array(15).fill(false), true]);
  assert.match(r.results[1].msg, /matches 2/); assert.match(r.results[2].msg, /No activity/); eq(r.state.entries.length, 0);
});
test('top 3 stops at three', () => {
  const S = setup(), r = runLog([1, 2, 3, 4].flatMap(i => [`task | P | T${i}`, `top3 | T${i}`]).join('\n'), S, now);
  eq(r.results.filter(x => !x.ok).map(x => x.line), ['top3 | T4']);
});
test('an exact name beats a partial match', () => {
  const S = setup(); S.items.push({ id: 'g2', kind: 'rhythm', title: 'Gym stretch', per: 'week', n: 1 });
  eq(runLog('did | GYM', S, now).state.entries[0].itemId, 'gym');
});
test('instructions carry names but no amounts or notes', () => {
  const S = setup(); S.items.push({ id: 'n', kind: 'note', text: 'SECRET' }); const t = instructions(S, now);
  assert.match(t, /Gym/); assert.match(t, /Health/); assert.doesNotMatch(t, /900|SECRET/);
});
test('steps can be added and done by command, and the last finished task clears its project', () => {
  const S = setup(), r = runLog('task | App | Login\nstep | login | Build form\nstep | login | Test it\nstepdone | login | build | on 2026-12-22\nstepdone | login | nope', S, now);
  eq(r.results.map(x => x.ok), [true, true, true, true, false]); const t = r.state.items.find(i => i.title === 'Login'); eq(t.subs.map(s => s.done), ['2026-12-22', '']); eq(r.dates, ['2026-12-22']);
  const n = runLog('done | login', r.state, now).state; eq(n.items.some(i => i.kind === 'project'), false);
});
