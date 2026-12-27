import test from 'node:test';
import assert from 'node:assert/strict';
import { runLog, instructions, oneReply, isInstructions } from '../js/logger.js';
import { blank, block, tidy } from '../js/state.js';
import { diff, revert, countFor, todoOn, todoDue, spanOf, hm, timeOn } from '../js/logic.js';

const now = '2026-12-23', eq = assert.deepEqual;
function setup() {
  const S = blank(), life = S.tabs.find(t => t.id === 'life').blocks.filter(b => b.type === 'area');
  S.tabs.push({ id: 'h', name: 'Health', icon: 'drop', color: 'slate', blocks: [block('counter', 'Water'), block('rating', 'Mood'), block('tracker', 'Vitamins'), block('todo', 'List')] });
  S.tabs[1].blocks.push(block('top3', 'Top 3'));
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

/* ---------- checklist lines ---------- */
const list = `- [x] Work - Report for Alex - Time: Dec 22, 2026 at 11:00 AM
- [x] Work - Fixing - 12/20/26, 9:53 PM - Time: Dec 19, 2026 at 3:00 PM
- [ ] Life - Pack and check bag - 12/24/26, 6:48 PM - Time: Dec 19, 2026 at 4:00 PM
- [ ] Life - Cook - Time: Dec 28, 2026 at 8:00 PM
- [ ] Life - Gym? - Time: Dec 20, 2026 at 3:00 PM
- [ ] Work - No date`;
const todos = S => S.items.filter(i => i.kind === 'todo').map(i => [i.title, i.due, i.done]);
const want = [['Report for Alex', '2026-12-22', '2026-12-22'], ['Fixing', '2026-12-19', '2026-12-19'], ['Pack and check bag', '2026-12-24', ''], ['Cook', '2026-12-28', ''], ['Gym', '2026-12-20', ''], ['No date', '', '']];
test('a pasted checklist goes to the right day, with Time winning over a timestamp', () => {
  const S = setup(), r = runLog(list, S, now); eq(r.results.filter(x => !x.ok), []); eq(todos(r.state), want);
  const u = structuredClone(r.state); revert(u, diff(S, r.state)); eq(todos(u), []);
  const items = r.state.items, life = S.tabs.find(t => t.id === 'life').blocks.filter(b => b.type === 'area'); eq(items.find(i => i.title === 'Gym' && i.kind === 'todo').block, life[0].id); eq(items.find(i => i.title === 'Cook').block, life.find(b => b.title === 'Admin').id); eq(items.find(i => i.title === 'Fixing').block, '');
});
test('prefix before the box, headings, odd spaces and a missing dash read the same', () => {
  const front = list.replace(/- (\[.\]) (Work|Life) - /g, '$2 - $1 '), heads = `Work\n${list.split('\n').filter(l => l.includes('Work')).join('\n')}\n\n## Life:\n${list.split('\n').filter(l => l.includes('Life')).join('\n')}`.replace(/(\[.\]) (Work|Life) - /g, '$1 ');
  const sorted = t => todos(runLog(t, setup(), now).state).sort(), w = [...want].sort();
  for (const t of [front, heads, list.replace(/ (AM|PM)/g, '\u202f$1'), list.replace(/ - Time:/g, ' Time:'), list.replace(/ - /g, ' – ')]) eq(sorted(t), w);
});
test('pasting a list twice adds nothing, and ticking it later completes the same items', () => {
  const a = runLog(list, setup(), now).state, b = runLog(list, a, now); eq(todos(b.state), todos(a)); eq(b.state.entries, a.entries);
  const c = runLog(list.replaceAll('[ ]', '[x]').replace('Gym?', 'Gym - legs - 45 min'), a, now).state;
  eq(todos(c).map(x => x[0]), ['Report for Alex', 'Fixing', 'Pack and check bag', 'Cook', 'No date']); eq(todos(c).every(x => x[2] && x[2] <= now), true);
  eq(c.entries.filter(e => e.kind === 'did').map(e => [e.itemId, e.date, e.note, e.mins]), [['gym', '2026-12-20', 'legs', 45]]);
});
test('lines with no place or a bad date are refused and change nothing', () => {
  const S = setup(), r = runLog('- [ ] Call Sam\n- [ ] Work - Plan - Time: soon', S, now); eq(r.results.map(x => [x.ok, x.where]), [[false, true], [false, false]]); eq(r.state, S);
});
test('projects, steps, events, money and new activities work as checklist lines', () => {
  const r = runLog('[ ] Work - Portal > Login > Build form\n[ ] Event - Flight - Time: Dec 28, 2026 at 3:00 PM\n[x] Money - 14 - Food - Lunch\n[x] Pomodoro - 5\n[x] Activity - Fitness > Swim - 10 laps\n[x] Note - Hello', setup(), now), it = r.state.items;
  eq(r.results.slice(0, 5).map(x => x.ok), [true, true, true, true, true]); eq(it.find(i => i.title === 'Login').subs[0].title, 'Build form'); eq(it.find(i => i.kind === 'event').time, '15:00');
  const e = r.state.entries; eq(e.filter(x => x.kind === 'session').length, 5); eq(e.find(x => x.kind === 'expense').amount, 14); eq(e.find(x => x.kind === 'did').itemId, it.find(i => i.title === 'Swim').id);
});
test('the example in the AI instructions is accepted by the logger', () => {
  const S = setup(), t = instructions(S, now), ex = t.slice(t.lastIndexOf('You:\n') + 5, t.lastIndexOf('MY NAMES')).trim(), r = runLog(ex, S, now); eq(r.results.map(x => x.ok), Array(13).fill(true)); eq(r.state.entries.find(e => e.title === 'Haircut').amount, 35); eq(r.state.items.filter(i => i.kind === 'want').map(i => i.title), ['Good sunglasses', 'Milk', 'eggs']); const g = t => r.state.items.find(i => i.title === t && i.kind === 'todo'); eq([g('Gym').mins, g('Gym').plan, g('Sort out savings').due, g('Sort out savings').plan], [60, '2026-12-24', '', undefined]);
});

test('an unlabelled date on an open item is its deadline, and it is listed on that day', () => {
  const S = setup(), a = runLog('- [ ] Life - Pack bag - 12/24/26, 6:48 PM - Time: Dec 19, 2026 at 4:00 PM', S, now).state, x = a.items.find(i => i.title === 'Pack bag');
  eq([x.from, x.due, x.done], ['2026-12-19', '2026-12-24', '']);
  const day = n => `2026-12-${n}`; eq([18, 19, 20, 23, 24, 25].map(n => todoOn(x, day(n), now)), [false, false, false, false, true, false]); eq([19, 23, 24].map(n => todoDue(x, day(n), now)), [false, false, true]);
  eq([24, 27].map(n => todoOn(x, day(n), day(27))), [true, true]); // late: still there until done
  for (const l of ['- [ ] Life - Pack bag - Due: Dec 24, 2026 - Time: Dec 19, 2026', 'Life - Pack bag Due: Dec 24, 2026 Time: Dec 19, 2026 at 4:00 PM', '[ ] Life - Pack bag - Time: Dec 19, 2026 - by Dec 24']) { const y = runLog(l, S, now).state.items.find(i => i.title === 'Pack bag'); eq([y?.from, y?.due], [x.from, x.due], l); }
  const only = runLog('- [ ] Work - App > Login - Due: Jan 10, 2027', S, now).state.items.find(i => i.title === 'Login'); eq([only.from, only.due], [now, '2027-01-10']);
  const moved = runLog('- [ ] Life - Pack bag - Due: Dec 26, 2026 - Time: Dec 19, 2026', a, now).state.items.filter(i => i.title === 'Pack bag'); eq(moved.map(i => i.due), ['2026-12-26']);
  const fin = runLog('- [x] Life - Pack bag - Time: Dec 22, 2026', a, now), f = fin.state.items.filter(i => i.title === 'Pack bag'); eq(f.map(i => i.done), ['2026-12-22']); eq(todoOn(f[0], day(23), now), false); eq(runLog('- [x] Life - Pack bag - Time: Dec 22, 2026', fin.state, now).state, fin.state);
  eq(tidy(structuredClone(a)).items.find(i => i.title === 'Pack bag').from, '2026-12-19');
});
test('saying an activity was done clears the earlier plan for it once', () => {
  const S = setup(), a = runLog('- [ ] Life - Gym - Time: Dec 20, 2026', S, now).state, b = runLog('- [x] Life - Gym - legs', a, now).state;
  eq(b.items.some(i => i.kind === 'todo'), false); eq(b.entries.filter(e => e.kind === 'did').map(e => [e.date, e.note]), [[now, 'legs']]); eq(runLog('Gym - Dec 20', S, now).state.entries[0].date, '2026-12-20');
});

test('messy pastes read the same: hidden characters, escapes, bullets, quotes, cut lines, missing dashes', () => {
  const l = '- [ ] Work - Start ticket and send plan - 12/26/26, 1:01 AM - Time: Dec 22, 2026 at 11:00 AM', get = t => { const r = runLog(t, setup(), now); return [r.results.length, r.state.items.filter(i => i.kind === 'todo').map(i => [i.title, i.from, i.due])]; };
  const want = [1, [['Start ticket and send plan', '2026-12-22', '2026-12-26']]];
  for (const t of [l, '\u200b' + l, l.replace('Time', '\u2068Time'), l.replace('[ ]', '\\[ \\]'), l.replace('- [', '◦ ['), l.replace('- [ ]', '○'), '> ' + l, l.replace(' - Time', '\n- Time'), l.replace(' - 12/26', ' -\n12/26'), l.replace(' - 12/26', ' 12/26'), l.replace(' - 12/26', '- 12/26'), l.replace(/ /g, '\u00a0')]) eq(get(t), want, t);
  eq(runLog('- [ ] Life - 👨‍👩‍👧 dinner\n- [ ] Life - Read 24/7 guide', setup(), now).state.items.filter(i => i.kind === 'todo').map(i => i.title), ['👨‍👩‍👧 dinner', 'Read 24/7 guide']);
});

/* ---------- time spent ---------- */
test('lengths of time are read, and other text is not', () => {
  const m = t => spanOf(t)?.mins; eq(['2 hours', '1.5h', '1h 30m', '1 hour 30 minutes', '1 hr and 15 min', '45 min', '90m', 'half an hour', 'an hour'].map(m), [120, 90, 90, 90, 75, 45, 90, 30, 60]);
  eq(['GTA 6', '2', '0 min', 'hour', '3 PM', '2 hours of chords', 'h'].map(m), Array(7).fill(undefined)); eq(['+2 hours', '2 more hours', '2 hours more', 'another 30 min'].map(t => spanOf(t)?.more), [true, true, true, true]); eq([45, 60, 90, 605].map(hm), ['45 min', '1h', '1h 30m', '10h 5m']);
});
const run = (S, ...l) => l.reduce((s, t) => { const r = runLog(t, s, now); eq(r.results.filter(x => !x.ok), [], t); return r.state; }, S), mins = S => S.entries.filter(e => e.kind === 'did').map(e => e.mins);
test('a day has one total: a new time replaces it, a plus adds to it', () => {
  const a = run(setup(), '- [x] Activity - Creativity > Guitar - 1 hour'); eq(mins(a), [60]);
  eq(mins(run(a, '- [x] Life - Guitar - 1 hour')), [60]); eq(mins(run(a, '- [x] Life - Guitar - 2 hours')), [120]); const b = run(a, '- [x] Life - Guitar - scales - +2 hours'); eq([mins(b), b.entries[0].note], [[180], 'scales']);
  assert.match(runLog('- [x] Life - Guitar - +2 hours', a, now).results[0].msg, /\+2h, 3h in total/); assert.match(runLog('- [x] Life - Guitar - 30 min', a, now).results[0].msg, /30 min instead of 1h/);
  const u = structuredClone(b); revert(u, diff(a, b)); eq(mins(u), [60]); eq(mins(run(a, 'Guitar 2 hours - Time: Dec 22, 2026')), [60, 120]); eq(mins(run(a, 'Life - Guitar for 45 min')), [45]);
  eq(mins(run(a, '- [x] Life - Guitar - +30 hours'))[0], 1440);
});
test('new activities can be added under Fun, and named again later', () => {
  const S = run(setup(), '- [x] Activity - Fun > Movie - Alien - 2 hours', '- [x] Life - Movie - 1h 30m - Time: Dec 22, 2026', '- [x] Activity - Fun > Movie - +10 min'), l = S.items.filter(i => i.title === 'Movie'); eq(l.length, 1); eq(mins(S), [130, 90]);
  eq([...timeOn(S, new Set([l[0].id]), ['2026-12-22', now]).values()], [220]);
});
test('a planned activity keeps its hours until it is done', () => {
  const S = run(setup(), '- [x] Activity - Fun > PS5 - Time: Dec 1, 2026', '- [ ] Life - PS5 - GTA 6 - 3 hours - Time: Dec 24, 2026'), p = S.items.find(i => i.kind === 'todo'); eq([p.title, p.note, p.mins, p.due], ['PS5', 'GTA 6', 180, '2026-12-24']); eq(mins(S), [0]);
  eq(tidy(structuredClone(S)).items.find(i => i.kind === 'todo').mins, 180); eq(run(S, '- [ ] Life - PS5 - 2 hours - Time: Dec 24, 2026').items.filter(i => i.kind === 'todo').map(i => i.mins), [120]);
  const next = t => { const r = runLog(t, S, '2026-12-24').state; return [r.items.filter(i => i.kind === 'todo').length, r.entries.at(-1).mins, r.entries.at(-1).date]; }; eq(next('- [x] Life - PS5 - 2 hours'), [0, 120, '2026-12-24']); eq(next('- [x] Life - PS5'), [0, 180, '2026-12-24']);
  eq(run(setup(), '- [ ] Life - Call Sam - 20 min').items.find(i => i.title === 'Call Sam').note, '20 min');
});

test('a line without a date makes a task without a date, and Plan gives it a day and time', () => {
  const day = (S, t) => { const x = S.items.find(i => i.kind === 'todo' && i.title === t); return [x.due, x.plan, x.at]; };
  const a = run(setup(), '- [ ] Life - Paint the fence', '- [ ] Work - App > Tidy docs', '- [ ] Life - Gym - 1 hour', '- [ ] Work - Plan: team offsite'); for (const t of ['Paint the fence', 'Tidy docs', 'Gym', 'Plan: team offsite']) eq(day(a, t), ['', undefined, undefined], t);
  assert.match(runLog('- [ ] Life - Call Sam', setup(), now).results[0].msg, /no date/); eq(runLog('- [ ] Life - Call Sam', setup(), now).dates, []);
  eq(run(a, '- [ ] Life - Paint the fence').items, a.items); // pasting it again changes nothing
  const b = run(a, '- [ ] Life - Paint the fence - Plan: Dec 26, 2026 at 3:00 PM'); eq(day(b, 'Paint the fence'), ['', '2026-12-26', '15:00']); eq(b.items.length, a.items.length);
  assert.match(runLog('- [ ] Life - Paint the fence - Plan: Dec 26, 2026 at 3:00 PM', a, now).results[0].msg, /^Planned: .*planned for Dec 26 at 3:00 PM/);
  eq(run(b, '- [ ] Life - Paint the fence - Plan: Dec 26, 2026 at 3:00 PM').items, b.items);
  eq(day(run(setup(), '- [ ] Life - Pack - Due: Dec 28, 2026 - Plan: Dec 24, 2026'), 'Pack'), ['2026-12-28', '2026-12-24', undefined]);
  eq(day(run(setup(), '- [ ] Life - Pack - Time: today'), 'Pack')[0], now);
  eq(run(b, '- [x] Life - Paint the fence').items.find(i => i.title === 'Paint the fence').done, now);
  eq(run(a, '- [x] Life - Gym - 30 min').items.some(i => i.kind === 'todo' && i.title === 'Gym'), false); // doing it clears the open one
});
test('doing an activity today leaves a plan for a later day alone', () => {
  const S = run(setup(), '- [ ] Life - Gym - 6 hours - Due: Dec 27, 2026', '- [x] Life - Gym'); eq(S.items.filter(i => i.kind === 'todo').length, 1); eq(mins(S), [0]);
});

test('expenses read in either order, with a date, a known or a new category', () => {
  const got = l => { const r = runLog(l, setup(), now), e = r.state.entries[0]; return e ? [e.amount, e.cat, e.title, e.date] : r.results[0].msg; };
  eq(got('- [x] Money - 27 - Food - Pizza - Time: Dec 22, 2026'), [27, 'Food', 'Pizza', '2026-12-22']); eq(got('- [x] Money - Pizza - $27 - Food - yesterday'), [27, 'Food', 'Pizza', '2026-12-22']); eq(got('- [x] Money - Pizza - Food - 27 dollars'), [27, 'Food', 'Pizza', now]);
  eq(got('- [x] Money - 35 - Home office - Lamp from Amazon'), [35, 'Home office', 'Lamp from Amazon', now]); eq(got('- [x] Money - Lamp - 35 - Home office'), [35, 'Home office', 'Lamp', now]); eq(got('- [x] Money - Food - 9 - Bagel'), [9, 'Food', 'Bagel', now]);
  eq(got('- [x] Money - $1,450.00 - bills and rent - Rent'), [1450, 'Bills & rent', 'Rent', now]); eq(got('- [x] Money - 27 - Pizza'), [27, 'Other', 'Pizza', now]); eq(got('- [x] Money - 64.2 - groceries'), [64.2, 'Groceries', 'Groceries', now]);
  assert.match(got('- [ ] Money - 50 - Wants - Shoes'), /already spent/); assert.match(got('- [x] Money - Food - Pizza'), /amount/);
});
test('the instructions for a shortcut fit one answer and any later day', () => {
  const S = setup(), t = oneReply(S, now), full = instructions(S, now);
  assert.ok(!/^Today is/m.test(t) && t.includes('given at the end')); assert.ok(t.includes(full.slice(full.lastIndexOf('MY NAMES')))); assert.ok(t.indexOf('ONE REPLY ONLY') > t.lastIndexOf('\nMY NAMES\n'));
  eq([isInstructions(t), isInstructions(full), isInstructions('- [x] Life - Gym')], [true, true, false]);
  eq(runLog('- [x] Life - Desk lamp\n- [ ] Life - Dentist', S, now).results.map(x => x.ok), [true, true]); // what it falls back to
});
