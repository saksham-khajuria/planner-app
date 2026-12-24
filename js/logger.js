// Turns pasted commands into changes. Plain code: no AI, no network. It works on a copy, so a preview changes nothing.
import { isTask, finishTask, isDate, isTime, today as realToday, uid, topFor, countFor, billPaid, cents, catsOf, catName, PRI, monthOf } from './logic.js';

class Problem extends Error {}
const fail = m => { throw new Problem(m); };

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
    else if (allow.includes('mins') && (m = /^(\d{1,4})\s*(m|min|mins|minutes)$/i.exec(p))) out.mins = Math.min(1440, +m[1]);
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
    const c = whole(n, 30, 'Sessions'), x = extras(p, ['on'], now);
    for (let i = 0; i < c; i++) S.entries.push({ id: uid(), kind: 'session', date: x.date, mins: 25, label: x.rest.join(', ') });
    return [`${c} focus session${c > 1 ? 's' : ''} of 25 min${when(x.date, now)}`, x.date];
  },
  done(S, [name, ...p], now) {
    const x = extras(p, ['on'], now); none(x.rest);
    const t = find(S.items.filter(i => i.kind === 'todo' && !i.done), name, 'open task');
    if (isTask(t)) finishTask(S, t, x.date); else t.done = x.date;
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
    return [`Did ${r.title}${note ? `: ${note}` : ''}${x.mins ? `, ${x.mins} min` : ''}${when(x.date, now)}`, x.date];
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
  note(S, p, now) { const text = need(p.join(' | '), 'note text'); if (!S.tabs.some(t => t.blocks.some(b => b.type === 'notes'))) fail('Add a Notes block to a tab first'); S.items.push({ id: uid(), kind: 'note', block: '', text, date: now }); return [`Note: ${text}`]; },
  spent(S, [amt, cat, ...p], now) {
    const a = amount(amt), x = extras(p, ['on'], now), c = catName(S, need(cat, 'category')), made = catsOf(S).includes(c) ? '' : ', new category';
    S.entries.push({ id: uid(), kind: 'expense', date: x.date, title: x.rest.join(', ') || c, amount: a, cat: c });
    return [`Spent ${a.toFixed(2)} on ${x.rest.join(', ') || c} (${c}${made})${when(x.date, now)}`];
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

export function runLog(text, state, now = realToday()) {
  const S = structuredClone(state);
  const lines = text.split(/\r?\n/).map(l => l.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').replace(/^`+|`+$/g, '').trim()).filter(l => l && !/^(text|plaintext)$/i.test(l));
  const dates = new Set();
  const results = lines.map(line => {
    const [cmd, ...parts] = line.replace(/^(pomodoro)\s+(\d+)/i, '$1 | $2').split('|').map(s => s.trim()), key = cmd.toLowerCase();
    try {
      if (!Object.hasOwn(COMMANDS, key)) fail(`Unknown command "${cmd.slice(0, 40)}"`);
      const [msg, d] = COMMANDS[key](S, parts, now);
      if (d) dates.add(d);
      return { line, ok: true, msg };
    } catch (e) { if (!(e instanceof Problem)) throw e; return { line, ok: false, msg: e.message }; }
  });
  return { state: S, results, dates: [...dates] };
}

// Names only: no amounts, notes or history.
export function instructions(S, now = realToday()) {
  const names = k => S.items.filter(i => i.kind === k).map(i => i.title).join(', ') || 'none yet';
  const blocks = types => S.tabs.flatMap(t => t.blocks.filter(b => types.includes(b.type)).map(b => `${t.name} > ${b.title}`)).join(', ') || 'none yet';
  return `You turn what I say into commands for my planner app. Today is ${now}.
Reply with one code block only: one command per line, no other text. Use | between parts. Dates are YYYY-MM-DD, times are 24-hour. Use my existing names exactly. If something is unclear, ask me instead of guessing.

pomodoro | number of 25-minute sessions | what on
done | open task title
task | Project | Task title | due 2026-12-26 | high
step | open task title | step
stepdone | open task title | step title
${S.tabs.some(t => t.blocks.some(b => b.type === 'top3')) ? 'top3 | open task title\n' : ''}did | activity | short note | 45 min
todo | List | Title | due 2027-01-10
add | Tab | Title | due 2027-01-10
event | 2026-12-24 11:00 | Title | work
next | my next step
note | free text
spent | 12.50 | Food | what it was
paid | bill name
log | Tab | Tracker | number

Optional: due and low/medium/high on task, todo and add. Add "| on 2026-12-22" to did, done, stepdone, pomodoro, spent or log for a past day. Events are work or personal. Spending categories: ${catsOf(S).join(', ')}, or a new one if none fits.

Tabs: ${S.tabs.map(t => t.name).join(', ')}
Projects: ${names('project')}
Open tasks: ${S.items.filter(i => i.kind === 'todo' && !i.done).map(i => i.title).join(', ') || 'none yet'}
Activities for did: ${names('rhythm')}
Lists for todo: ${blocks(['todo', 'area'])}
Trackers for log: ${blocks(['counter', 'rating', 'tracker'])}
Bills: ${names('bill')}`;
}
