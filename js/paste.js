// Reads checklist lines such as "- [x] Work - Fix login - Time: Dec 22, 2026 at 11:00 AM". Plain rules: no AI, no network.
import { logPomos, logNote, uid, isDate, isTime, addDays, daysBetween, isTask, openTasks, projectOf, cents, catsOf, catName, knownCat, PRI, sameName, logDid, spanOf, hm, dayOf, planFor, setCost, logCost, moveCost, listOf, wantsIn, tripFor, addWants, planTrip, finishTrip, takeWant, findList, newList, setAsk, askOf, counts, times, unitOf, setWhat, whatOf, countOf, amountText, quickTiles, showTile, hideTile } from './logic.js';

export class Problem extends Error { constructor(m, where) { super(m); this.where = where; } }
export const fail = (m, where) => { throw new Problem(m, where); };

/* ---------- dates as people and notes apps write them ---------- */
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], p2 = n => String(n).padStart(2, '0');
const CLOCK = '(\\d{1,2})(?::(\\d{2}))?(?::\\d{2})?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?';
function clock(h, m, ap) { // null when it is not a time of day
  if (h === undefined || (m === undefined && !ap)) return null;
  let n = +h; if (ap) { if (n < 1 || n > 12) return null; n = (n % 12) + (ap[0] === 'p' ? 12 : 0); }
  const t = `${p2(n)}:${m ?? '00'}`; return isTime(t) ? t : null;
}
export const parseTime = t => { const m = new RegExp(`^${CLOCK}$`, 'i').exec(t.trim().toLowerCase()); return m && clock(m[1], m[2], m[3]); };
// { date, time, sure }. `sure` means it could not be anything but a date. null means it is not one.
export function parseWhen(text, now) {
  const s = text.trim().toLowerCase().replace(/^(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+(?=[\da-z])/, '');
  const end = `(?:(?:,|\\s|t|at)+${CLOCK})?$`, near = (m, d) => { const y = +now.slice(0, 4), k = n => `${n}-${p2(m)}-${p2(d)}`; return isDate(k(y)) && daysBetween(k(y), now) > 183 ? k(y + 1) : isDate(k(y)) && daysBetween(now, k(y)) > 183 ? k(y - 1) : k(y); };
  const year = y => (y.length === 2 ? '20' + y : y);
  let m, date, tail, sure = true;
  if ((m = new RegExp(`^(today|tomorrow|yesterday)${end}`).exec(s))) { date = addDays(now, { today: 0, tomorrow: 1, yesterday: -1 }[m[1]]); tail = m.slice(2); }
  else if ((m = new RegExp(`^(\\d{4})-(\\d{1,2})-(\\d{1,2})${end}`).exec(s))) { date = `${m[1]}-${p2(m[2])}-${p2(m[3])}`; tail = m.slice(4); }
  else if ((m = new RegExp(`^(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?${end}`).exec(s))) { date = m[3] ? `${year(m[3])}-${p2(m[1])}-${p2(m[2])}` : near(m[1], m[2]); sure = !!m[3]; tail = m.slice(4); }
  else if ((m = new RegExp(`^([a-z]{3,9})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?${end}`).exec(s)) && MON.includes(m[1].slice(0, 3))) { const k = MON.indexOf(m[1].slice(0, 3)) + 1; date = m[3] ? `${m[3]}-${p2(k)}-${p2(m[2])}` : near(k, m[2]); tail = m.slice(4); }
  else if ((m = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+([a-z]{3,9})\\.?(?:,?\\s+(\\d{4}))?${end}`).exec(s)) && MON.includes(m[2].slice(0, 3))) { const k = MON.indexOf(m[2].slice(0, 3)) + 1; date = m[3] ? `${m[3]}-${p2(k)}-${p2(m[1])}` : near(k, m[1]); tail = m.slice(4); }
  else if ((m = new RegExp(`^${CLOCK}$`).exec(s)) && clock(m[1], m[2], m[3])) return { date: now, time: clock(m[1], m[2], m[3]), sure: true };
  else return null;
  const time = clock(...tail); if (!isDate(date) || (tail[0] !== undefined && !time)) return null;
  return { date, time: time || '', sure };
}

/* ---------- one line ---------- */
const SEP = /\s+[-–—]+\s+/, LABEL = /^(?:time|due|by|date|when|plan|planned)\s*:\s*(.*)$/i;
const WORDS = [['work', 'work'], ['life', 'life'], ['activity', 'activity'], ['event', 'event'], ['money', 'money'], ['expense', 'money'], ['spent', 'money'], ['pomodoros', 'pomodoro'], ['pomodoro', 'pomodoro'], ['note', 'note'], ['lists', 'store'], ['list', 'store']];
const lists = S => S.tabs.flatMap(t => t.blocks.filter(b => ['area', 'todo'].includes(b.type)).map(b => ({ id: b.id, title: b.title, tab: t })));
const rhythms = S => S.items.filter(i => i.kind === 'rhythm');
// Does the text open with this name, followed by a separator or nothing? Returns what comes after.
function after(text, name) {
  if (!name || !text.toLowerCase().startsWith(name.toLowerCase())) return null;
  const m = /^\s*[?!.]*\s*(?:[-–—:>]+\s*|$)/.exec(text.slice(name.length)); return m ? text.slice(name.length + m[0].length) : null;
}
function word(text) { for (const [w, kind] of WORDS) { const rest = after(text, w); if (rest !== null) return { kind, rest }; } return null; }
// A place that already exists in the app. The longest name wins.
function known(S, text) {
  const all = [...lists(S).map(x => ({ kind: 'list', x })), ...rhythms(S).map(x => ({ kind: 'did', x })), ...S.items.filter(i => i.kind === 'project').map(x => ({ kind: 'project', x }))].sort((a, b) => b.x.title.length - a.x.title.length);
  for (const k of all) { const rest = after(text, k.x.title); if (rest !== null) return { ...k, rest };
    const m = k.kind === 'did' && text.toLowerCase().startsWith(k.x.title.toLowerCase()) && /^\s+(?:for\s+)?(.*)$/i.exec(text.slice(k.x.title.length)); if (m && (spanOf(m[1].split(SEP)[0]) || countOf(m[1].split(SEP)[0], k.x))) return { ...k, rest: m[1] }; // "Guitar 2 hours"
  }
  for (const x of S.lists) { const rest = after(text, x.title); if (rest) return { kind: 'store', x, rest }; }
  return null;
}
// "Work", "Work:" or "## Work" alone on a line covers the lines under it.
export function heading(line) { const w = word(line.replace(/^#+\s*/, '').replace(/\*\*/g, '')); return w && !w.rest && ['work', 'life'].includes(w.kind) ? w.kind : ''; }

// "Price: 35", "$35" or "35 dollars" on something done; "Category:" and "Note:" go with it.
const PRICE = /^(?:(price|cost|paid)\s*:\s*)?([$€£₹]?)\s*(\d[\d,]*(?:\.\d{1,2})?)(\s*(?:dollars?|bucks|usd))?$/i;
const short = (d, now) => (d === now ? 'today' : `${MON[+d.slice(5, 7) - 1].replace(/^./, c => c.toUpperCase())} ${+d.slice(8)}${d.slice(0, 4) === now.slice(0, 4) ? '' : `, ${d.slice(0, 4)}`}`);
const h12 = t => `${+t.slice(0, 2) % 12 || 12}:${t.slice(3)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}`;
const dueMsg = (x, now) => (!dayOf(x) ? ', no date' : `${x.plan && x.plan !== x.due ? `, planned for ${short(x.plan, now)}` : ''}${x.due ? `, ${x.due === now ? (x.from ? 'due today' : 'for today') : `due ${short(x.due, now)}${x.due < now ? ' (overdue)' : ''}`}` : ''}${x.at ? ` at ${h12(x.at)}` : ''}`);

export function readLine(S, line, now, head, prune) {
  let text = line.replace(/[\u00a0\u202f\u2007]/g, ' ').replace(/\*\*/g, '').trim(), box = null, m;
  if ((m = /(^|\s|[-–—:])\s*(?:[-*•]\s*)?\[\s*([xX✓✔]?)\s*\]\s*/.exec(text))) { box = !!m[2]; text = (text.slice(0, m.index) + (text.slice(0, m.index).trim() ? ' - ' : '') + text.slice(m.index + m[0].length)).trim(); }
  else if ((m = /^(✅|☑️?|✔️?|☐|⬜️?|○|◯)\s*/.exec(text))) { box = !/☐|⬜|○|◯/.test(m[1]); text = text.slice(m[0].length); }
  text = text.replace(/^[-–—\s]+/, '').replace(/([-–—:])\s*[-–—]\s+/g, '$1 ');
  text = text.replace(/(\S)\s+((?:time|due|plan|planned)\s*:\s*)(?=\S)/gi, (all, c, l, k, t) => (!/[-–—]/.test(c) && parseWhen(t.slice(k + all.length).split(/\s+[-–—]+\s+|\s+(?:time|due|plan|planned)\s*:/i)[0], now) ? `${c} - ${l}` : all)); // "Title Time: Dec 22" without the dash

  // "Title 12/26/26, 1:01 AM" and "Title- 12/26/26": a full date at the end of a part counts even without " - " before it.
  text = text.replace(/(\S)\s*[-–—]?\s+(\d{1,2}\/\d{1,2}\/\d{2,4}(?:,?\s+(?:at\s+)?\d{1,2}:\d{2}(?:\s*[ap]\.?m\.?)?)?)(?=\s+[-–—]+\s|$)/gi, (all, c, d) => (!/[-–—:]/.test(c) && parseWhen(d, now) ? `${c} - ${d}` : all));

  const at = word(text) || (head ? { kind: head, rest: text } : known(S, text));
  if (!at) fail('Start it with Work, Life, or the name of an activity', true);

  // Take the dates out. "Time:" is the day it was opened or done. "Due:", or a date with no label, is the deadline. "Plan:" is the day to do it.
  let when = null, aim = null, stamp = null, dead = null, pri = 0, span = null, price = 0, cat = '', memo = ''; const segs = [], plain = ['note', 'pomodoro'].includes(at.kind), life = ['did', 'activity', 'life', 'list'].includes(at.kind);
  // "Guitar 2 hours" and "Guitar for 2 hours" read like "Guitar - 2 hours", when Guitar is an activity.
  const apart = p => { const k = life && /^(.*?\S)\s+(?:for\s+)?(\+?\s*(?:\d|half an|an hour|one hour|another ).*)$/i.exec(p); const r = k && rhythms(S).find(x => sameName(x.title, k[1].split('>').at(-1).trim())); return k && ((spanOf(k[2]) && (at.kind === 'activity' || r)) || (r && countOf(k[2], r))) ? [k[1], k[2]] : [p]; };
  for (const p of at.rest.split(SEP).map(x => x.trim()).filter(Boolean).flatMap(apart)) {
    const tag = !plain && segs.length && /^(category|note)\s*:\s*(.+)$/i.exec(p), c = !plain && PRICE.exec(p);
    if (at.kind === 'money' && (tag || c?.[1])) { segs.push(tag ? tag[2] : c[3]); continue; }
    if (tag) { if (/^c/i.test(tag[1])) cat = tag[2]; else memo = tag[2]; continue; }
    if (c && at.kind !== 'money' && (segs.length || at.x) && (c[1] || c[2] || c[4])) { price = cents(c[3].replace(/,/g, '')); if (!(price > 0)) fail('The price must be more than 0'); continue; }
    if (!plain && segs.length && /^(price|cost)\s*:/i.test(p)) fail(`"${p.replace(/^\w+\s*:\s*/, '')}" is not an amount like 12.50`);
    const l = LABEL.exec(p), w = parseWhen(l ? l[1] : p.replace(/^(?:on|by)\s+/i, ''), now);
    if (l && !w && !segs.length && /^plan/i.test(p)) segs.push(p); // a title such as "Plan: team offsite"
    else if (l) { if (!w) fail(`"${l[1]}" is not a date like Dec 24, 2026 at 3:00 PM`); if (/^(due|by)/i.test(p)) dead = w; else if (/^plan/i.test(p)) aim = w; else when = w; }
    else if (w?.sure) { if (/^by\s/i.test(p)) dead = w; else stamp = w; }
    else if (/^(low|medium|high)(\s+priority)?$/i.test(p)) pri = PRI.indexOf(p.toLowerCase().split(/\s/)[0]);
    else if (life && spanOf(p)) span = { ...spanOf(p), text: p };
    else segs.push(p);
  }
  if (at.kind === 'event') when ??= dead ?? aim;
  if (stamp && (box === false || (box === null && ['work', 'project', 'life', 'list', 'store'].includes(at.kind)))) dead ??= stamp; else when ??= stamp;
  const given = !!(when || dead), day = when?.date || now, start = day, past = day > now ? now : day;
  // An open item with no date in its line gets none: it waits under Anytime.
  const plan = box !== true && aim ? aim.date : '', planAt = plan ? aim.time : '';
  const due = dead && (box !== true || !when) ? dead.date : box === true || (when && !plan) ? day : '', from = due > day ? day : '';
  const need = (v, what) => v || fail(`Missing ${what}`);

  // A price goes with what it was for. Once that is done it is an expense, and pasting the line again changes nothing.
  const priced = x => { if (price) setCost(x, price, cat ? catName(S, cat) : x.costCat || ''); logCost(S, x); return price ? `, ${price.toFixed(2)}${x.done || x.kind === 'did' ? ' in Money' : ''}` : ''; };
  const emptied = (l, r) => [`${l.title}: done${r.n ? `, ${r.n} off the list` : ''}${priced(r.trip)}, ${short(past, now)}`, past];

  // Add a to-do, or bring the one that is already there up to date, so pasting a list twice never doubles it.
  const put = (o, same, where) => {
    const l = S.items.filter(x => x.kind === 'todo' && sameName(x.title, o.title) && same(x)).sort((a, b) => (dayOf(a) || '9').localeCompare(dayOf(b) || '9'));
    const on = x => !x.due || x.due === due || x.due === day || x.from === day, was = l.find(x => x.done && (x.done === past || (given && x.due === due)));
    // Finishing something clears the open one with that name, even if the days differ.
    const open = l.find(x => !x.done && (!given || on(x))) || (box && !was ? l.find(x => !x.done) : undefined);
    if (!open && was) return price && was.cost !== price ? [`${was.title}: done${priced(was)}, ${short(was.done, now)}`, was.done] : [`Already done: ${was.title}`];
    if (open && memo && !open.list && !open.note.includes(memo)) open.note = [open.note, memo].filter(Boolean).join('\n');
    if (open && box && listOf(S, open.list)) return emptied(listOf(S, open.list), finishTrip(S, listOf(S, open.list), past));
    if (open && !box) {
      if (price) priced(open); if (pri) open.pri = pri; if (o.mins) open.mins = o.mins; const moved = dead && open.due !== due;
      if (due && (!open.due || moved)) { open.due = due; if (from) open.from = from; else delete open.from; if (!dead) { delete open.plan; delete open.at; } }
      const aimed = plan && (dayOf(open) !== plan || (open.at || '') !== planAt); if (aimed) planFor(open, plan, planAt);
      return [`${aimed ? 'Planned' : 'Already there'}: ${open.title}${open.mins ? `, ${hm(open.mins)}` : ''}${price ? `, ${price.toFixed(2)}` : ''}${dueMsg(open, now)}`, moved && day <= now ? day : aimed && plan <= now ? plan : undefined];
    }
    const x = open || { id: uid(), kind: 'todo', title: o.title, block: '', due, ...(from && !box ? { from } : {}), pri, done: '', note: [o.note, memo].filter(Boolean).join('\n'), top: '', topAt: 0, ...(o.mins ? { mins: o.mins } : {}), ...o.home() };
    if (!open) S.items.push(x); if (!open && plan) planFor(x, plan, planAt);
    if (box) { x.done = past; if (S.focus === x.id) S.focus = ''; if (x.project) prune.add(x.project); return [`${where(x)}: ${x.title}${priced(x)}, done ${short(past, now)}`, past]; }
    return [`${where(x)}: ${x.title}${x.mins ? `, ${hm(x.mins)}` : ''}${priced(x)}${dueMsg(x, now)}`, dayOf(x) && dayOf(x) <= now ? dayOf(x) : undefined];
  };

  const work = (parts, pr) => {
    const path = parts.join(' - ').split(/\s*>\s*/).filter(Boolean); let name = pr?.title || '';
    if (!name && path.length > 1) name = path.shift();
    if (!name && parts.length > 1) { const p = S.items.find(i => i.kind === 'project' && sameName(i.title, parts[0])); if (p) { name = p.title; path.splice(0, 1, parts.slice(1).join(' - ')); } }
    if (path.length > 2) fail('Use Work - Project > Task > Step');
    const title = need(path[0], 'task title'), p0 = name && S.items.find(i => i.kind === 'project' && sameName(i.title, name));
    const project = () => { if (!name) return ''; if (p0) return p0.id; const p = { id: uid(), kind: 'project', title: name }; S.items.push(p); return p.id; };
    const same = x => isTask(x) && (!name || sameName(projectOf(S, x), name)), where = x => `Work${projectOf(S, x) ? ` > ${projectOf(S, x)}` : ''}${name && !p0 ? ' (new project)' : ''}`;
    if (path.length === 1) return put({ title, home: () => ({ project: project() }) }, same, where);
    if (price) fail('A step has no price. Put it on the task');
    // Project > Task > Step
    let t = openTasks(S).find(x => same(x) && sameName(x.title, title)), made = '';
    if (!t) { t = { id: uid(), kind: 'todo', title, block: '', project: project(), due: '', pri, done: '', note: '', top: '', topAt: 0 }; S.items.push(t); made = ' (new task)'; }
    let s = (t.subs ??= []).find(k => sameName(k.title, path[1])); const had = !!s;
    if (had && (s.done || !box)) return [`Already ${s.done ? 'done' : 'there'}: ${s.title}`];
    if (!s) t.subs.push(s = { id: uid(), title: path[1], done: '' });
    if (box) s.done = past;
    else if (plan) planFor(t, plan, planAt); else if (due && !t.due) { t.due = due; if (from) t.from = from; }
    return [`${where(t)} > ${t.title}${made}: step ${s.title}${box ? `, done ${short(past, now)}`  : given || plan ? dueMsg(t, now) : ''}`, box ? past : undefined];
  };
  const activity = (r, notes) => {
    // "Ask: pages", "Also ask: What did you cook?" and "Quick log: yes" set up its tile. On an open line with nothing else, that is all the line does.
    const old = JSON.stringify([askOf(r), unitOf(r), whatOf(r), quickTiles(S, now).includes(r)]); let set = false;
    notes = notes.filter(p => {
      const k = /^(ask|also ask|quick log)\s*:\s*(.+)$/i.exec(p); if (!k) return true; const v = k[2].trim(); set = true;
      if (/^al/i.test(k[1])) setWhat(r, /^(no|none|nothing|off)$/i.test(v) ? '' : v);
      else if (/^a/i.test(k[1])) { // "minutes", "pages", "km and minutes" or "nothing"
        const l = v.split(/\s*(?:,|\+|&|\band\b)\s*/i).filter(Boolean), t = l.filter(w => /^(min|mins|minutes|time|how long)$/i.test(w)), u = l.filter(w => !t.includes(w)).join(' ');
        if (/^(nothing|none|tick|just tick)$/i.test(v)) setAsk(r, 'none'); else setAsk(r, !u ? 'mins' : t.length ? 'both' : 'count', u);
      }
      else if (/^(yes|on|show|keep)$/i.test(v)) showTile(S, r.id, now); else if (/^(no|off|hide)$/i.test(v)) hideTile(S, r.id, now); else fail(`Quick log is yes or no, not "${v}"`);
      return false;
    });
    if (set && box !== true && !plan && !given && !span && !price && !notes.length && !memo) {
      const on = quickTiles(S, now).includes(r); return [`${JSON.stringify([askOf(r), unitOf(r), whatOf(r), on]) === old ? 'Already set: ' : ''}${r.title}, ${[counts(r) && unitOf(r), times(r) && 'minutes'].filter(Boolean).map((w, i) => (i ? w : `asks for ${w}`)).join(' and ') || 'no amount'}${whatOf(r) ? `, and "${whatOf(r)}"` : ''}, ${on ? 'on' : 'not on'} Quick log`];
    }
    const day = plan || (box !== false && !when && dead ? dead.date : start), past = day > now ? now : day;
    const planned = notes.join(', '); let num = null; notes = notes.filter(p => { const c = !num && countOf(p, r); if (c) num = c; return !c; });
    const note = [...notes, memo].filter(Boolean).join(', '), had = S.entries.find(e => e.kind === 'did' && e.itemId === r.id && e.date === day);
    const plans = S.items.filter(x => x.kind === 'todo' && !x.done && x.block === r.block && sameName(x.title, r.title)).sort((a, b) => (dayOf(a) || '9').localeCompare(dayOf(b) || '9'));
    if (box === false || (box === null && (plan || day > now))) return had && (given || plan) ? [`Already logged: ${r.title}, ${short(day, now)}`] : put({ title: r.title, note: planned, mins: span?.mins, home: () => ({ block: r.block }) }, x => x.block === r.block, () => 'Planned');
    const same = plans.find(x => dayOf(x) === day || x.due === day), late = same || plans.find(x => dayOf(x) <= past); // no date counts as open
    const was = S.entries.find(e => e.kind === 'did' && e.itemId === r.id && e.date === past)?.mins || 0, seen = S.entries.some(e => e.kind === 'did' && e.itemId === r.id && e.date === past);
    const mins = span?.mins || (!seen && late?.mins) || 0, timed = logDid(S, r, past, note, mins, span?.more), fresh = (!!num && logDid(S, r, past, '', 0, num.more, num.n)) || timed, gone = fresh ? late : same; // done as planned: keep the planned time
    const e = S.entries.find(k => k.kind === 'did' && k.itemId === r.id && k.date === past), paid = price && e.cost !== price;
    if (gone) { S.items = S.items.filter(x => x !== gone); if (!price) moveCost(S, gone, e); } // the plan becomes the record
    const cost = paid ? priced(e) : ''; if (paid && !fresh) return [`${r.title}${cost}, ${short(past, now)}`, past];
    const total = Math.min(1440, span?.more ? was + mins : mins), time = !mins ? '' : was && span?.more ? `, +${hm(mins)}, ${hm(total)} in total` : `, ${hm(total)}${was && was !== total ? ` instead of ${hm(was)}` : ''}`;
    return [fresh ? `Did ${r.title}${note ? `: ${note}` : ''}${time}${num ? `, ${num.more ? '+' : ''}${amountText(r, { n: num.n })}` : ''}${cost}, ${short(past, now)}` : `Already logged: ${r.title}${was ? `, ${hm(was)}` : ''}, ${short(past, now)}`, past];
  };
  const list = (b, parts) => {
    const r = parts.length && rhythms(S).find(x => x.block === b.id && sameName(x.title, parts[0])); if (r) return activity(r, parts.slice(1));
    return put({ title: need(parts.join(' - '), 'title'), note: span?.text, home: () => ({ block: b.id }) }, x => x.block === b.id, () => `${b.tab.name} > ${b.title}`);
  };
  // "Fitness > Swim" and "Fitness - Swim" mean the same.
  const split = l => { const [a, ...r] = l; const k = (a || '').split(/\s*>\s*/).filter(Boolean); return [...k, ...r]; };
  const area = name => lists(S).find(b => sameName(b.title, name || ''));

  switch (at.kind) {
    case 'work': return work(segs);
    case 'project': return work(segs, at.x);
    case 'did': return activity(at.x, segs);
    case 'list': return list(at.x, split(segs));
    case 'life': {
      const l = split(segs), b = l.length > 1 && area(l[0]); if (b) return list(b, l.slice(1));
      const r = rhythms(S).find(x => sameName(x.title, l[0] || '')); if (r) return activity(r, l.slice(1));
      const life = lists(S).filter(k => k.tab.id === 'life'), to = life.find(k => sameName(k.title, 'Admin')) || life[0] || fail('Life has no list to add to');
      return list(to, segs);
    }
    case 'activity': {
      const l = split(segs), r = rhythms(S).find(x => sameName(x.title, l[0] || '')); if (r) return activity(r, l.slice(1));
      const b = area(l[0]); need(l[0], 'activity name');
      if (!b || !l[1]) fail(`No activity called "${l[0]}". To add it: Activity - ${lists(S)[0]?.title || 'Fitness'} > ${l[0]}`);
      let k = rhythms(S).find(x => x.block === b.id && sameName(x.title, l[1])), made = '';
      if (!k) { k = { id: uid(), kind: 'rhythm', title: l[1], block: b.id, per: 'any', n: 1, from: past }; S.items.push(k); made = `New activity in ${b.title}. `; }
      const [msg, d] = activity(k, l.slice(2)); return [made + msg, d];
    }
    case 'event': {
      const kind = segs.find(p => /^(work|personal)$/i.test(p)), title = need(segs.filter(p => p !== kind).join(' - '), 'event title'), old = S.items.find(x => x.kind === 'event' && x.date === day && sameName(x.title, title));
      if (old) { if (box && !old.done) { old.done = past; return [`Event done: ${old.title}${priced(old)}`, past]; } if (price && old.cost !== price) return [`${old.title}${priced(old)}, ${short(day, now)}`]; return [`Already there: ${old.title}, ${short(day, now)}`]; }
      const ev = { id: uid(), kind: 'event', title, date: day, time: when?.time || '', cat: (kind || 'personal').toLowerCase(), block: '', done: box ? past : '', note: memo }; S.items.push(ev);
      return [`Event: ${title}${priced(ev)}, ${short(day, now)}${when?.time ? ` at ${when.time}` : ''}`, day <= now ? day : undefined];
    }
    // Things to buy or do one day. [ ] adds them or picks the day, and makes the list if it is new; [x] with only the list's name finishes the whole list.
    case 'store': {
      let trip = null; const left = segs.filter(p => { const k = /^one trip\s*:\s*(yes|no)$/i.exec(p); if (k) trip = /^y/i.test(k[1]); return !k; }), parts = at.x ? left : split(left), name = (parts[0] || '').slice(0, 40);
      let l = at.x || findList(S, name), made = '';
      if (!l && !name) fail('Missing a list name');
      if (!l && box) fail(`No list called "${name}". Yours: ${S.lists.map(k => k.title).join(', ') || 'none yet'}`);
      if (!l) { l = newList(S, name, trip ?? (parts.length < 2 && !!(aim || dead || when))); made = `New list ${l.title}. `; }
      else if (trip !== null && trip !== l.trip) { l.trip = trip; if (!trip) { planTrip(S, l, ''); for (const x of wantsIn(S, l.id)) delete x.got; } made = `${l.title}: ${trip ? 'done in one trip' : 'one thing at a time'}. `; }
      const thing = (at.x ? parts : parts.slice(1)).join(' - '), pick = aim || dead || when, on = pick?.date || '', same = t => x => sameName(x.title, t);
      const was = f => S.items.find(x => x.kind === 'todo' && x.done === past && f(x));
      if (box && !thing) {
        const old = !wantsIn(S, l.id).length && !tripFor(S, l.id) && was(x => x.list === l.id); if (old) return price && old.cost !== price ? [`${l.title}: done${priced(old)}`, past] : [`Already done: ${l.title}`];
        return emptied(l, finishTrip(S, l, past));
      }
      if (box && l.trip && !price) { const names = thing.split(/[,;]/).map(t => t.trim()).filter(Boolean); for (const t of names) (wantsIn(S, l.id).find(same(t)) || addWants(S, l, t).added[0]).got = true; return [`${l.title}: ticked ${names.join(', ')}`]; }
      if (box) {
        const w = wantsIn(S, l.id).find(same(thing)), old = !w && was(x => x.want === l.id && same(thing)(x)); if (old) return price && old.cost !== price ? [`${old.title}: done${priced(old)}`, past] : [`Already done: ${old.title}`];
        const open = !w && S.items.find(x => x.kind === 'todo' && !x.done && x.want === l.id && same(thing)(x)), x = open || takeWant(S, w || addWants(S, { ...l, trip: false }, thing).added[0], { done: past }); x.done = past; if (memo && !x.note) x.note = memo;
        return [`${l.title}: ${x.title}, done${priced(x)}, ${short(past, now)}`, past];
      }
      if (!thing && !on) return [made.trim() || `Already there: ${l.title}`];
      if (!l.trip && on) { if (!thing) fail(`Say which thing on ${l.title} the day is for`); const out = S.items.find(x => x.kind === 'todo' && !x.done && x.want === l.id && same(thing)(x)), w = out || addWants(S, l, thing, memo ? { note: memo } : {}), x = out || takeWant(S, w.added[0] || w.had[0], {}); planFor(x, on, pick.time); return [`${made}${l.title}: ${x.title}${priced(x)}${dueMsg(x, now)}`, on <= now ? on : undefined]; }
      const r = thing ? addWants(S, l, thing, memo ? { note: memo } : {}) : null; if (r && price) for (const x of [...r.added, ...r.had]) setCost(x, price, cat ? catName(S, cat) : '');
      if (on) planTrip(S, l, on, pick.time);
      return [made + [r?.added.length && `Added to ${l.title}: ${r.added.map(x => x.title).join(', ')}`, r?.had.length && `Already on ${l.title}: ${r.had.map(x => x.title).join(', ')}`, on && `${l.title}: ${dueMsg(tripFor(S, l.id), now).slice(2)}`].filter(Boolean).join('. '), on && on <= now ? on : undefined];
    }
    case 'money': {
      if (box === false) fail('Money is for what you already spent, so it needs [x]. To remember to buy something, use List - Shopping > Name');
      const i = segs.findIndex(p => /^[$€£₹]?\s*\d[\d,]*(\.\d{1,2})?(\s*(dollars?|bucks|usd))?$/i.test(p)); if (i < 0) fail('Missing an amount like 12.50');
      const amount = cents(segs[i].replace(/[^\d.]/g, '')); if (!(amount > 0)) fail('Missing an amount like 12.50');
      // Amount - Category - What. With the amount later, as in "Pizza - 27 - Food", the part that is a known category is the category.
      const parts = segs.filter((_, k) => k !== i); need(parts[0], 'category');
      const at = parts.length === 1 ? (knownCat(S, parts[0]) ? 0 : -1) : i === 0 || knownCat(S, parts[0]) ? 0 : Math.max(1, parts.findIndex(p => knownCat(S, p)));
      const c = at < 0 ? 'Other' : catName(S, parts[at]), title = parts.filter((_, k) => k !== at).join(' - ') || c, fresh = !catsOf(S).includes(c);
      if (S.entries.some(e => e.kind === 'expense' && e.date === past && e.amount === amount && e.cat === c && sameName(e.title, title))) return [`Already logged: ${title}, ${amount.toFixed(2)}`];
      S.entries.push({ id: uid(), kind: 'expense', date: past, title, amount, cat: c }); return [`Spent ${amount.toFixed(2)} on ${title} (${c}${fresh ? ', new category' : ''}), ${short(past, now)}`];
    }
    case 'pomodoro': {
      const r = logPomos(S, past, segs[0], segs.slice(1).join(', ')); if (!r) fail('Pomodoro needs a number from 1 to 30, like 5 or +2');
      const said = `${r.n} Pomodoro${r.n > 1 ? 's' : ''}, ${short(past, now)}`; return r.added ? [said, past] : [`Already logged: ${said}`];
    }
    default: {
      if (!S.tabs.some(t => t.blocks.some(b => b.type === 'notes'))) fail('Add a Notes block to a tab first');
const title = need(segs[0], 'note title'), text = segs.slice(1).join(' - ').replace(/^(?:details?|note)\s*:\s*/i, '').replace(/\s*\\n\s*/g, '\n');
      return [`${logNote(S, title, text, past)}: ${title}`];
    }
  }
}
