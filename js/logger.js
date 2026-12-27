// Turns pasted commands into changes. Plain code: no AI, no network. It works on a copy, so a preview changes nothing.
import { logPomos, logNote, sameName, choose, focusOf, workLater, planFor, dayOf, planOf, notToday, putOff, findList, toList, counts, unitOf, whatOf, quickTiles, isTask, finishTask, logCost, finishTrip, listOf, wantsIn, isDate, isTime, today as realToday, uid, topFor, countFor, billPaid, cents, catsOf, catName, PRI, monthOf, pruneProject, spanOf, hm } from './logic.js';
import { Problem, fail, heading, readLine, parseTime, parseWhen } from './paste.js';
import { tidyNotify, GAPS, LEADS } from './remind.js';


export function find(list, name, what) {
  if (!name) fail(`Missing ${what} name`);
  const q = name.toLowerCase(), t = x => (x.title ?? x.name).toLowerCase();
  let hit = list.filter(x => t(x) === q);
  if (!hit.length) hit = list.filter(x => t(x).includes(q));
  if (hit.length === 1) return hit[0];
  fail(hit.length ? `"${name}" matches ${hit.length} ${what}s: ${hit.slice(0, 3).map(x => x.title ?? x.name).join(', ')}` : `No ${what} called "${name}"`);
}

function extras(parts, allow, now) {
  const out = { date: now, due: '', pri: 0, mins: 0, rest: [] };
  for (const p of parts) {
    let m;
    if (allow.includes('on') && (m = /^on\s+(\S+)$/i.exec(p))) { if (!isDate(m[1])) fail(`"${m[1]}" is not a date like 2026-12-26`); if (m[1] > now) fail('That date is in the future'); out.date = m[1]; }
    else if (allow.includes('due') && (m = /^due\s+(\S+)$/i.exec(p))) { if (!isDate(m[1])) fail(`"${m[1]}" is not a date like 2026-12-26`); out.due = m[1]; }
    else if (allow.includes('pri') && PRI.indexOf(p.toLowerCase()) > 0) out.pri = PRI.indexOf(p.toLowerCase());
    else if (allow.includes('mins') && spanOf(p)) out.mins = spanOf(p).mins;
    else if (p) out.rest.push(p);
  }
  return out;
}
const none = rest => { if (rest.length) fail(`Did not understand "${rest[0]}"`); };
const when = (d, now) => (d === now ? '' : ` on ${d}`);
const amount = s => { const v = String(s ?? '').replace(/[$€£₹,\s]/g, ''); if (!/^\d+(\.\d{1,2})?$/.test(v) || +v <= 0) fail(`"${s ?? ''}" is not an amount`); return cents(v); };
const whole = (s, hi, what) => { if (!/^\d+$/.test(s ?? '') || +s < 1 || +s > hi) fail(`${what} must be a number from 1 to ${hi}`); return +s; };
const need = (s, what) => s || fail(`Missing ${what}`);
const listBlocks = S => S.tabs.flatMap(t => t.blocks).filter(b => ['todo', 'area'].includes(b.type));
const newTodo = o => ({ id: uid(), kind: 'todo', block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });

const COMMANDS = {
  pomodoro(S, [n, ...p], now) {
    const x = extras(p, ['on'], now), r = logPomos(S, x.date, n, x.rest.join(', ')); if (!r) fail('Sessions must be a number from 1 to 30');
    const said = `${r.n} focus session${r.n > 1 ? 's' : ''} of 25 min${when(x.date, now)}`; return r.added ? [said, x.date] : [`Already logged: ${said}`];
  },
  done(S, [name, ...p], now) {
    const x = extras(p, ['on'], now); none(x.rest);
    const t = find(S.items.filter(i => i.kind === 'todo' && !i.done), name, 'open task');
    if (isTask(t)) finishTask(S, t, x.date); else if (listOf(S, t.list)) finishTrip(S, listOf(S, t.list), x.date); else { t.done = x.date; logCost(S, t); }
    return [`Done: ${t.title}${when(x.date, now)}`, x.date];
  },
  task(S, [project, title, ...p], now) {
    need(project, 'project'); need(title, 'task title');
    const x = extras(p, ['due', 'pri'], now); none(x.rest);
    let pr = S.items.filter(i => i.kind === 'project').find(i => i.title.toLowerCase() === project.toLowerCase()), made = '';
    if (!pr) { pr = { id: uid(), kind: 'project', title: project }; S.items.push(pr); made = ' (new project)'; }
    S.items.push(newTodo({ title, project: pr.id, due: x.due, pri: x.pri }));
    return [`Task in ${pr.title}${made}: ${title}${x.due ? `, due ${x.due}` : ''}${x.pri ? `, ${PRI[x.pri]}` : ''}`];
  },
  step(S, [task, title, ...p]) {
    none(p); need(title, 'step'); const t = find(S.items.filter(i => isTask(i) && !i.done), task, 'open task');
    (t.subs ??= []).push({ id: uid(), title, done: '' }); return [`Step in ${t.title}: ${title}`];
  },
  stepdone(S, [task, title, ...p], now) {
    const x = extras(p, ['on'], now); none(x.rest); const t = find(S.items.filter(i => isTask(i) && !i.done), task, 'open task'), s = find((t.subs || []).filter(i => !i.done), title, 'open step');
    s.done = x.date; return [`Step done in ${t.title}: ${s.title}${when(x.date, now)}`, x.date];
  },
  top3(S, [name, ...p], now) {
    none(p); if (!S.tabs.some(t => t.blocks.some(b => b.type === 'top3'))) fail('Add a Top 3 block to a tab first');
    const t = find(S.items.filter(i => i.kind === 'todo' && !i.done), name, 'open task');
    if (t.top === now) fail(`"${t.title}" is already in today's top 3`);
    if (topFor(S, now).length >= 3) fail("Today's top 3 is full");
    t.top = now; t.topAt = Math.max(Date.now(), ...S.items.map(i => (i.topAt || 0) + 1)); return [`Top 3 today: ${t.title}`];
  },
  did(S, [name, ...p], now) {
    const x = extras(p, ['on', 'mins'], now), r = find(S.items.filter(i => i.kind === 'rhythm'), name, 'activity'), note = x.rest.join(', ');
    S.entries.push({ id: uid(), kind: 'did', itemId: r.id, date: x.date, note, mins: x.mins });
    return [`Did ${r.title}${note ? `: ${note}` : ''}${x.mins ? `, ${hm(x.mins)}` : ''}${when(x.date, now)}`, x.date];
  },
  todo(S, [area, title, ...p], now) {
    need(title, 'to-do title');
    const x = extras(p, ['due', 'pri'], now); none(x.rest);
    const b = find(listBlocks(S), area, 'list');
    S.items.push(newTodo({ title, block: b.id, due: x.due, pri: x.pri })); return [`To-do in ${b.title}: ${title}${x.due ? `, due ${x.due}` : ''}`];
  },
  add(S, [tab, title, ...p], now) {
    need(title, 'item title');
    const x = extras(p, ['due', 'pri'], now); none(x.rest);
    const t = find(S.tabs, tab, 'tab'), b = t.blocks.filter(k => ['todo', 'area'].includes(k.type));
    if (!b.length) fail(`${t.name} has no to-do list`);
    if (b.length > 1) fail(`${t.name} has several lists. Use: todo | ${b[0].title} | ${title}`);
    S.items.push(newTodo({ title, block: b[0].id, due: x.due, pri: x.pri })); return [`Added to ${t.name}: ${title}${x.due ? `, due ${x.due}` : ''}`];
  },
  event(S, [at, title, cat, ...p]) {
    none(p); need(title, 'event title');
    const [d, time = ''] = (at || '').split(/\s+/);
    if (!isDate(d)) fail(`"${at || ''}" is not a date like 2026-12-24 11:00`);
    const tm = time && time.padStart(5, '0'); if (tm && !isTime(tm)) fail(`"${time}" is not a time like 11:00`);
    const c = (cat || 'personal').toLowerCase(); if (!['work', 'personal'].includes(c)) fail('The category must be work or personal');
    S.items.push({ id: uid(), kind: 'event', title, date: d, time: tm, cat: c, block: '', done: '', note: '' }); return [`Event ${d}${tm ? ' ' + tm : ''}: ${title} (${c})`];
  },
  next(S, p, now) { const text = need(p.join(' | '), 'next step'); S.next = { text, date: now }; return [`Next step: ${text}`]; },
  note(S, [title, ...p], now) { need(title, 'note title'); if (!S.tabs.some(t => t.blocks.some(b => b.type === 'notes'))) fail('Add a Notes block to a tab first'); return [`${logNote(S, title, p.join(' | '), now)}: ${title}`]; },
  spent(S, [amt, cat, ...p], now) {
    const a = amount(amt), x = extras(p, ['on'], now), c = catName(S, need(cat, 'category')), made = catsOf(S).includes(c) ? '' : ', new category';
    S.entries.push({ id: uid(), kind: 'expense', date: x.date, title: x.rest.join(', ') || c, amount: a, cat: c });
    return [`Spent ${a.toFixed(2)} on ${x.rest.join(', ') || c} (${c}${made})${when(x.date, now)}`];
  },
  now(S, [name, ...p], now) {
    none(p); if (/^(off|none|nothing)$/i.test(need(name, 'what to do now'))) { S.focus = ''; return ['Right now: nothing picked']; }
    const x = find(S.items.filter(i => (i.kind === 'todo' && !i.done) || (i.kind === 'rhythm' && !S.items.some(t => t.kind === 'todo' && !t.done && t.block === i.block && sameName(t.title, i.title)))), name, 'to-do, task or activity'); if (S.focus === x.id && focusOf(S, now)) return [`Already right now: ${x.title}`];
    choose(S, x.id, now, new Date().toTimeString().slice(0, 5)); return [`Right now: ${x.title}`, now];
  },
  later(S, [name, date, ...p], now) {
    none(p); const w = parseWhen(need(date, 'day'), now); if (!w || w.date <= now) fail(`"${date}" is not a later day like Dec 28, 2026`);
    if (/^(all )?work$/i.test(need(name, 'what to move'))) { const n = workLater(S, now, w.date); return [n ? `${n} work task${n > 1 ? 's' : ''} moved to ${w.date}` : 'No work left on today', now]; }
    const x = find(S.items.filter(i => i.kind === 'todo' && !i.done), name, 'open to-do or task'); if (dayOf(x) === w.date) return [`Already there: ${x.title}, ${w.date}`]; planFor(x, w.date, w.time); return [`${x.title}: moved to ${w.date}`, now];
  },
  skip(S, [name, ...p], now) { none(p); const x = find(S.items.filter(i => i.kind === 'rhythm'), name, 'activity'), t = planOf(S, x, now); if (t) notToday(S, t.id, now); putOff(S, now, x.id); return [`${x.title}: not today`, now]; },
  move(S, [name, to, ...p], now) {
    none(p); const l = findList(S, need(to, 'list')) || fail(`No list called "${to}". Yours: ${S.lists.map(k => k.title).join(', ') || 'none yet'}`), open = S.items.filter(i => i.kind === 'todo' && !i.done && !i.list);
    if (!open.some(x => sameName(x.title, need(name, 'to-do'))) && wantsIn(S, l.id).some(x => sameName(x.title, name))) return [`Already on ${l.title}: ${name}`];
    const x = find(open, name, 'open to-do or task'); toList(S, x, l); return [`${x.title}: on ${l.title}`, now];
  },
  notify(S, [what, value, ...p]) {
    none(p); const k = need(what, 'what to set: morning, nudge, evening or before').toLowerCase(), v = need(value, 'value').toLowerCase(), c = tidyNotify(S.settings.notify), off = /^(off|no|never|none)$/.test(v);
    const clock = () => { const t = parseTime(v); return t || fail(`"${value}" is not a time like 8:00 AM`); }, pick = (l, unit) => { const n = off ? 0 : +(/^\d+/.exec(v)?.[0] ?? NaN); return l.includes(n) ? n : fail(`Choose ${l.filter(Boolean).join(', ')} ${unit}, or off`); };
    if (k === 'morning') { if (off) c.sum = false; else { c.am = clock(); c.sum = true; } } else if (k === 'evening') c.pm = clock(); else if (k === 'nudge') c.gap = pick(GAPS, 'hours'); else if (k === 'before') c.lead = pick(LEADS, 'minutes'); else fail('Set morning, nudge, evening or before');
    S.settings.notify = c; return [`Notifications: ${{ morning: c.sum ? `summary at ${c.am}` : 'no morning summary', evening: `no nudges after ${c.pm}`, nudge: c.gap ? `a nudge every ${c.gap} hours while things are open` : 'no nudges', before: c.lead ? `${c.lead} minutes before, and at the time` : 'only at the time' }[k]}`];
  },
  paid(S, [name, ...p], now) {
    none(p); const b = find(S.items.filter(i => i.kind === 'bill'), name, 'bill'), m = monthOf(now);
    if (billPaid(S, b.id, m)) fail(`${b.title} is already paid this month`);
    S.entries.push({ id: uid(), kind: 'paid', ref: b.id, month: m, date: now, title: b.title, amount: b.amount }); return [`Paid ${b.title} for ${m}`];
  },
  log(S, [tab, name, ...p], now) {
    const x = extras(p, ['on'], now), t = find(S.tabs, tab, 'tab'), b = find(t.blocks.filter(k => ['counter', 'rating', 'tracker'].includes(k.type)), name, 'tracker'), [n, ...more] = x.rest;
    none(more);
    const at = (kind, v) => { const e = S.entries.find(i => i.kind === kind && i.ref === b.id && i.date === x.date); if (e) Object.assign(e, v); else S.entries.push({ id: uid(), kind, ref: b.id, date: x.date, ...v }); };
    if (b.type === 'counter') { const add = whole(n, 100000, 'The count'), total = countFor(S, b.id, x.date) + add; at('count', { n: total }); return [`${b.title}: +${add}, now ${total} of ${b.goal}${when(x.date, now)}`, x.date]; }
    if (b.type === 'rating') { const v = whole(n, 5, 'The rating'); at('rate', { n: v }); return [`${b.title}: ${v} of 5${when(x.date, now)}`, x.date]; }
    if (n) fail(`${b.title} only marks a day, so leave out "${n}"`);
    at('track', {}); return [`${b.title}: marked${when(x.date, now)}`, x.date];
  },
};

// Copying from notes and chat apps can add invisible characters, escaped brackets and quote marks.
const clean = t => t.replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]/g, '').replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/\\([[\]\-*>#_.])/g, '$1');
// A long line can arrive cut in two. A piece that is only a date belongs to the line above it.
const PIECE = /^(?:[-–—*•]\s*)?(?:(?:time|due|by)\s*:|\d{1,2}\/\d{1,2}\/\d{2,4}\b(?!.*\[))/i;
const tidyLine = l => l.trim().replace(/^(?:>\s*)+/, '').replace(/^(?:[-*•◦▪‣●·]|\d+[.)])\s+/, '').replace(/^`+|`+$/g, '').trim();
export function runLog(text, state, now = realToday()) {
  const S = structuredClone(state), dates = new Set(), prune = new Set(), results = [];
  let head = '';
  const rows = clean(text).split(/\r\n|[\n\r\u2028\u2029]/);
  for (let k = 0, up = -1; k < rows.length; k++) { // `at` still counts the lines as pasted
    if (up >= 0 && PIECE.test(rows[k].trim())) { rows[up] = `${rows[up].trim().replace(/\s*[-–—]+$/, '')} - ${rows[k].trim().replace(/^[-–—*•]\s*/, '')}`; rows[k] = ''; } else if (rows[k].trim()) up = k;
  }
  rows.forEach((raw, at) => {
    const line = tidyLine(raw); if (!line || /^(text|plaintext|markdown)$/i.test(line)) return;
    const h = heading(line); if (h) { head = h; return; }
    const parts = line.replace(/^(pomodoro)\s+(\d+)(?=\s*(?:\||$))/i, '$1 | $2').split('|').map(s => s.trim()), key = parts[0].toLowerCase();
    const old = parts.length > 1 && Object.hasOwn(COMMANDS, key), before = structuredClone(S);
    try {
      const [msg, d] = old ? COMMANDS[key](S, parts.slice(1), now) : readLine(S, line, now, head, prune);
      if (d) dates.add(d);
      results.push({ line, at, ok: true, msg });
    } catch (e) { if (!(e instanceof Problem)) throw e; Object.assign(S, before); results.push({ line, at, ok: false, msg: e.message, where: !!e.where, keep: head && !old ? `${head[0].toUpperCase()}${head.slice(1)} - ${line}` : line }); }
  });
  for (const id of prune) pruneProject(S, id); // after the whole list, so a project is not dropped halfway through it
  return { state: S, results, dates: [...dates] };
}

export const isInstructions = t => /^\s*You are the logger for my planner app\./.test(t);
// Names only: no amounts, notes or history. Written so any assistant can follow it.
export function instructions(S, now = realToday()) {
  const names = k => S.items.filter(i => i.kind === k).map(i => i.title), or = (l, none) => l.join(', ') || none;
  const blocks = types => S.tabs.flatMap(t => t.blocks.filter(b => types.includes(b.type)).map(b => ({ t, b })));
  const areas = blocks(['area', 'todo']).map(({ b }) => b.title), acts = blocks(['area', 'rhythm']).map(({ b }) => [b.title, S.items.filter(i => i.kind === 'rhythm' && i.block === b.id).map(i => `${i.title}${counts(i) ? ` (counts ${unitOf(i)})` : ''}${whatOf(i) ? ` (asks: ${whatOf(i)})` : ''}`)]).filter(([, l]) => l.length);
  const open = S.items.filter(i => isTask(i) && !i.done), pr = id => S.items.find(p => p.kind === 'project' && p.id === id)?.title, trackers = blocks(['counter', 'rating', 'tracker']), bills = names('bill');
  const on = n => { const d = new Date(`${now}T12:00`); d.setDate(d.getDate() + n); return d; }, say = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const day = on(0).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }), tuesday = say(on(-((on(0).getDay() + 5) % 7 || 7))), tomorrow = say(on(1));
  const fun = areas.find(a => /^fun$/i.test(a)), play = fun || areas[0] || 'Fun', admin = areas.find(a => /^admin$/i.test(a)) || areas.at(-1) || 'Admin';
  const trip = S.lists.find(l => l.trip), one = S.lists.find(l => !l.trip), exLists = `${one ? `- [ ] List - ${one.title} > Good sunglasses\n` : ''}${trip ? `- [ ] List - ${trip.title} > Milk, eggs\n- [ ] List - ${trip.title} - Plan: ${tomorrow}\n` : ''}`;
  return `You are the logger for my planner app. I tell you what I did or need to do, in my own words or as a pasted list. You reply with lines that I paste into the app. The app reads them literally, so follow the format exactly.
Today is ${day}.

HOW TO REPLY
- If something is unclear, ask first: all questions in one short message, with choices. Do not write any lines yet.
- Otherwise reply with one code block, one item per line, and nothing else. The one exception is under NOT IN THE PLANNER.
- I may speak Hindi, English or both, and it may be dictated. Ask in the language I use. Write the lines in English, and fix words that were clearly misheard, using MY NAMES.
- Each reply holds only what is new since your last one. Never repeat lines I already have.

FORMAT
- [ ] Place - Title - Plan: ${tomorrow} at 3:00 PM - Due: ${say(on(4))}
- [x] Place - Title - Time: ${say(on(0))}
[ ] is still to do. [x] is done. Separate the parts with " - ".
Time: only for [x], the day I did it. Leave it out if that is today.
Plan: only for [ ], the day I say I will do it, with the time if I give one. "I'll do it today" is Plan: ${say(on(0))}.
Due: only for [ ], a deadline or reminder date.
No date: if I do not give a day for a [ ] item, write no Plan and no Due. It waits in my Anytime list until I pick a day. Never add today's date yourself and do not ask me for a date.
Always write dates like ${tomorrow}, never "tomorrow" or "Friday". If this chat has run into a later day, ask me the date first.

WHICH LINE TO USE
Work: job, code, tickets, meeting prep
- [ ] Work - Task   (no project)
- [ ] Work - Project > Task
- [ ] Work - Project > Task > Step
Activity: something I do again and again, such as the ones under MY NAMES
- [x] Life - Activity - what I did - 1h 30m
- [x] Life - Activity - +2 hours   (more time on a day that already has some)
- [ ] Life - Activity - 3 hours - Plan: ${tomorrow}   (not done yet)
- [x] Activity - Area > New activity - what I did - 1 hour   (the first time, when it is not under MY NAMES)
- [x] Life - Cooking - pasta with pesto - 45 min   (what I did is the answer to what it "asks" under MY NAMES)
- [x] Life - Run - 5.2 km - 30 min   (a number and a time together)
- [x] Life - Reading - 20 pages   (only for an activity marked "counts" under MY NAMES; use its word)
Quick log: tiles on Today for activities I tap. Only when I ask to add, change or remove one:
- [ ] Activity - Area > Meditate - Ask: minutes - Quick log: yes   (adds the tile, logs nothing)
- [ ] Activity - Area > Reading - Ask: pages - Quick log: yes   (Ask is what the tile asks for: minutes, a word for what I count, both as "km and minutes", or nothing)
- [ ] Activity - Area > Cooking - Also ask: What did you cook?   (its own question, on top of the amount; "Also ask: no" removes it)
- [ ] Activity - Gym - Quick log: no   (takes the tile off; the history stays)
To-do: something to finish once: home, health, errands, travel, paperwork, or something I want to get to one day
- [ ] Life - To-do
- [ ] Life - Area > To-do
- [x] Life - Area > What I did   (something I did once: a haircut, a repair, a hike)
List: things I want to buy, or do some day, that I just do not want to forget. My lists are under MY NAMES.
- [ ] List - Shopping > Running shoes
- [ ] List - Groceries > Milk, eggs, bread   (several at once, only on a list marked "one trip")
- [ ] List - Costco > Paper towels - One trip: yes   (a new list, only when I ask for one. "One trip: yes" if I get everything in one go; leave it out if I get things one at a time, and then write one line per thing)
- [ ] List - Birthday gifts   (a new list with nothing on it yet)
- [ ] List - Groceries - Plan: ${tomorrow}   (the day I will go)
- [x] List - Groceries - Price: 54.20   (I went: the whole list is emptied)
- [x] List - Groceries > Milk, eggs   (I got only these; the rest stays)
- [x] List - Shopping > Running shoes - Price: 90   (bought that one)
Note: something to keep, not to do: an idea, a fact, a code, or when I say "note this" or "write this down"
- [x] Note - Title - the details   (a short title of a few words, then everything else I said about it. Write \\n where a new line should start. The same title on the same day adds to that note)
Event: happens at a fixed time, such as an appointment, meeting or flight
- [ ] Event - Title - Time: ${say(on(4))} at 3:00 PM   (an event always needs its date; ask if I leave it out)
Money: a purchase that is not on a list and is not something I did, one line each
- [x] Money - 12.50 - Category - What it was - Time: ${say(on(-1))}
Focus sessions
- [x] Pomodoro - 5   (the total for that day. For more on top of what is logged, write +2. Another day: add its Time)
Planning today: Today shows one thing right now and what is up next. To put something on today, write its [ ] line with Plan and today's date, also for an activity such as Gym. Other changes, only when I ask:
now | Gym   (do this one now; "now | off" lets the app pick)
later | work | ${say(on((8 - on(0).getDay()) % 7 || 7))}   (a day off: moves every work task on today to that day)
later | Renew passport | ${tomorrow}   (one thing to another day)
skip | Gym   (an activity that is due, but not today)
move | Renew passport | Want to do   (off my to-dos and onto one of my lists)
Notifications: my phone gets a summary in the morning, nudges while things are open, and a reminder before and at the time of anything that has one. So "remind me at 3 PM" is a [ ] line with Plan and that time. Only when I ask to change them:
notify | morning | 7:30 AM   (or off)
notify | nudge | 4   (every 2, 3, 4 or 6 hours, or off)
notify | evening | 10:00 PM   (no nudges after this)
notify | before | 5   (minutes before: 5, 10, 15, 30 or 60, or off)
${trackers.length ? 'log | Tab | Tracker | number\n' : ''}${bills.length ? 'paid | Bill name\n' : ''}
NOT IN THE PLANNER
If I ask for something that no line here can do, never write a line that only looks right: the app may take it and save the wrong thing. Tell me in 3 short lines, in the language I use:
You asked for: what I wanted
Not possible: why, in a few words
Instead: the closest thing that works, or where to do it in the app
Then give the code block for everything else I said, if there is anything.
Only by hand in the app: renaming or deleting something, undoing lines I already ran, a weekly target for an activity, a new life area, tab or tracker, adding a bill, income and budgets, themes and moving blocks.
Not in the planner at all: to-dos or events that repeat by themselves (instead: one line per date), photos and files, sharing with other people.
You cannot see my history or totals: those are in the app. If something is not mentioned anywhere here, say you do not see it, and do not guess.

SOMETHING I DID THAT IS NOT UNDER MY NAMES
If I give a price, or it is plainly an errand such as a haircut, it is a one-off: do not ask. Otherwise ask: "Is X a one-off, or something you will do again?" One-off: a finished to-do, [x] Life - Area > Title. Again: a new Activity in the area that fits best. Skip the question if I already said, or if I ask you to add it as an activity.${fun ? `
Games, movies, shows and other play belong in ${fun}. Do not ask about these: log them as an activity there, adding it if it is new.` : ''}
If I did an activity marked "asks" and left out the answer or how long it took, ask me for what is missing, once. All of it is optional: if I do not know or do not care, write the line without it.
Keep activity names short and general (Guitar, Movie). Put the details in "what I did": the song, the film, the name of the game.
Once you have added an activity, treat it as one of MY NAMES for the rest of this chat.

PRICES
When something I did cost money, put the price on its own line and the app logs it in Money for me:
- [x] Life - ${admin} > Haircut - Price: 35
- [x] Life - ${admin} > Shopping - Note: shoes, socks - Price: 80 - Category: Wants
Price, Category and Note work on Work, Life, Activity, Event and List lines. Category is optional. Note holds details or what I bought.
Never write a Money line for the same purchase as well: that would count it twice.
If I say "log it" about something I paid for and give no price, ask for the price once.

LISTS
"I want to buy X", "add X to my shopping list", "we are out of X" go on a List, not Life. Food and household things go on ${S.lists.find(l => l.trip)?.title || 'Groceries'}; other things to buy on ${S.lists.find(l => /shop/i.test(l.title))?.title || 'Shopping'}.
"One day I would like to X" and ideas go on ${S.lists.find(l => /want|some/i.test(l.title))?.title || 'a list'}. Things I should or must do are a To-do, even without a date.
If I bought something that is on a list, use the List line, spelled as it is there.
Put things on the lists I have. When I name a list I do not have, or ask for a new one, just use its new name in a [ ] line and the app makes it. Never make up a list yourself.

MONEY
Always in the order amount, category, what it was. Write the amount as a plain number, and never guess it: ask.
Category: if I name one, use it, even if it is new. Otherwise pick the closest one under MY NAMES, and ask only if it is really unclear. Never invent one yourself.
Groceries is food to cook at home. Food is eating out and delivery. Bills & rent is rent, insurance, phone, utilities and subscriptions. Needs is something necessary that fits nowhere else. Wants is something nice to have.
The store goes in "what it was", not in the category: "Groceries - HEB", "Wants - Headphones from Amazon".
Something I still have to buy goes on a List. Something I still have to pay is a To-do.

TIME SPENT
Include it whenever I mention it: "45 min", "2 hours" or "1h 30m". Do not guess it.
A time replaces that day's total. If I did more later the same day, write only the extra with a plus: "+2 hours". Numbers work the same way: "20 pages" is the day's total, "+10 pages" is more.
If I planned an activity and then did it, write one [x] line with the real time. It clears the plan.

RULES
0. Start from what happened: did it cost money? Is it on a list? Is it planned already? Then pick the line.
1. "I did" is [x]. "I need to", "I want to", "remind me to" and "I will" are [ ].
2. To mark something as finished, use the same place and title as before, with [x].
3. To give a task I already have a day, write its line again with the same place and title, plus the Plan or Due.
4. In a pasted list, keep every item, in the same order, with [x] and [ ] as I had them. Keep my titles; only fix clear typos.
5. If the list already has "Time: ...", copy it unchanged. A date with no label, such as "12/28/26, 6:48 PM", is a reminder: on a [ ] item write it as "Due: Dec 28, 2026"; on an [x] item leave it out if there is also a Time.
6. Use the names under MY NAMES exactly. Create a project only if I name one, and never make up an area.
7. A to-do with a deadline is not an Event.
8. Add " - high", " - medium" or " - low" to a to-do only if I give a priority.

EXAMPLE
Me: finished the PR for Sam on Tuesday, chest at the gym for 50 minutes, watched a movie for 2 hours, went for a hike, ordered pizza for 27 dollars yesterday, bought a desk lamp on Amazon for 35 and that goes in a new category called Home office, renew my passport by Jan 10, I should sort out my savings at some point, I want to go to the gym for an hour tomorrow, got a haircut for 35, I want to buy good sunglasses some day, we need milk and eggs, and I will do the groceries tomorrow
You: Is hiking a one-off, or something you will do again?
Me: one-off
You:
- [x] Work - PR for Sam - Time: ${tuesday}
- [x] Life - Gym - chest - 50 min
- [x] Activity - ${play} > Movie - 2 hours
- [x] Life - ${play} > Hike
- [x] Money - 27 - Food - Pizza - Time: ${say(on(-1))}
- [x] Money - 35 - Home office - Desk lamp from Amazon
- [ ] Life - ${admin} > Renew passport - Due: Jan 10, ${+now.slice(0, 4) + (now.slice(5) > '01-10' ? 1 : 0)}
- [ ] Life - ${admin} > Sort out savings
- [ ] Life - Gym - 1 hour - Plan: ${tomorrow}
- [x] Life - ${admin} > Haircut - Price: 35
${exLists}
MY NAMES
Projects: ${or(names('project'), 'none yet')}
Open tasks: ${or(open.map(i => (pr(i.project) ? `${pr(i.project)} > ${i.title}` : i.title)), 'none yet')}
Open to-dos: ${or(blocks(['area', 'todo']).flatMap(({ b }) => S.items.filter(i => i.kind === 'todo' && !isTask(i) && !i.done && i.block === b.id).map(i => `${b.title} > ${i.title}`)), 'none yet')}
Lists: ${S.lists.map(l => `${l.title}${l.trip ? ' (one trip)' : ''}: ${wantsIn(S, l.id).map(x => x.title).join(', ') || 'empty'}`).join('; ') || 'none yet'}
Life areas: ${or(areas, 'none yet')}
Activities: ${acts.map(([a, l]) => `${a}: ${l.join(', ')}`).join('; ') || 'none yet'}
Quick log: ${or(quickTiles(S, now).map(r => r.title), 'none yet')}
Spending categories: ${catsOf(S).join(', ')}${trackers.length ? `\nTrackers: ${trackers.map(({ t, b }) => `${t.name} > ${b.title}`).join(', ')}` : ''}${bills.length ? `\nBills: ${bills.join(', ')}` : ''}`;
}
