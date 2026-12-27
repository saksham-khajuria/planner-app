// Pure rules. Nothing here touches the page or storage, so all of it can be tested in Node.

/* ---------- dates: always local 'YYYY-MM-DD' strings ---------- */
const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => iso(new Date());
// Noon keeps date arithmetic clear of daylight-saving changes.
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(toDate(s)) === s;
export const isMonth = s => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const weekStart = s => addDays(s, -toDate(s).getDay()); // weeks run Sunday to Saturday
export const weekOf = s => { const m = weekStart(s); return Array.from({ length: 7 }, (_, i) => addDays(m, i)); };
export const monthOf = s => s.slice(0, 7);
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); return iso(new Date(y, mo - 1 + n, 1, 12)).slice(0, 7); };
export const daysInMonth = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0, 12).getDate(); };
export const monthDays = m => Array.from({ length: daysInMonth(m) }, (_, i) => `${m}-${p2(i + 1)}`);
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- rhythms ---------- */
export const periodStart = (per, date) => (per === 'week' ? weekStart(date) : monthOf(date) + '-01');
export const nextPeriod = (per, date) => (per === 'week' ? addDays(weekStart(date), 7) : addMonths(monthOf(date), 1) + '-01');
export const didDates = (S, id) => [...new Set(S.entries.filter(e => e.kind === 'did' && e.itemId === id).map(e => e.date))].sort();

// The day a rhythm is next due, given the dates it was done. null means never done: due now.
export function nextDue(r, dates) {
  if (!dates.length) return null;
  const last = dates[dates.length - 1];
  if (r.per === 'days') return addDays(last, r.n);
  const len = r.per === 'week' ? 7 : daysInMonth(monthOf(last));
  const step = addDays(last, Math.max(1, Math.floor(len / r.n)));
  const start = periodStart(r.per, last);
  if (dates.filter(d => d >= start).length < r.n) return step;
  const next = nextPeriod(r.per, last);
  return next > step ? next : step;
}
// Was it due on this date, judging only by what had been done before it?
export function dueOn(r, dates, date, now) {
  if (r.per === 'any' || date < (r.from || '')) return false; // no target: never due
  const due = nextDue(r, dates.filter(d => d < date));
  if (date > now) return due === date;
  return due === null || due <= date;
}
export const rhythmText = r => r.per === 'any' ? 'no target' : r.per === 'days' ? (r.n === 1 ? 'every day' : `every ${r.n} days`)
  : `${r.n === 1 ? 'once' : r.n === 2 ? 'twice' : r.n + ' times'} a ${r.per}`;

// Turn a one-time to-do into an activity with its own tick on every date. The day it was finished stays recorded.
export function makeActivity(S, id, now) {
  const i = S.items.findIndex(x => x.id === id), x = S.items[i];
  S.items[i] = { id: x.id, kind: 'rhythm', title: x.title, block: x.block, per: 'any', n: 1, from: x.done && x.done < now ? x.done : now };
  if (x.done) { const e = { id: uid(), kind: 'did', itemId: x.id, date: x.done, note: x.note || '', mins: 0 }; S.entries.push(e); moveCost(S, x, e); }
}

export const sameName = (a, b) => { const k = s => s.toLowerCase().replace(/[?!.\s]+$/, '').replace(/\s+/g, ' ').trim(); return k(a) === k(b); };
/* ---------- lengths of time ---------- */
// 45 -> "45 min", 60 -> "1h", 90 -> "1h 30m"
export const hm = n => (n < 60 ? `${n} min` : `${Math.floor(n / 60)}h${n % 60 ? ` ${n % 60}m` : ''}`);
const H = '(?:hours|hour|hrs|hr|h)', M = '(?:minutes|minute|mins|min|m)';
const SPAN = new RegExp(`^(\\+|another\\s+|plus\\s+)?\\s*(?:(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*${H}(?:\\s*(?:and\\s+)?(\\d{1,2})\\s*${M}?)?|(\\d{1,4})\\s*${M}|(half an|an|one)\\s+hour)$`, 'i');
// "2 hours", "1.5h", "1h 30m", "45 min", "+2 hours", "2 more hours". Returns { mins, more }, or null when it is not a length of time.
export function spanOf(text) {
  const bare = text.trim().replace(/(\s)more(\s)/i, '$1').replace(/\s+more$/i, ''), m = SPAN.exec(bare); if (!m) return null;
  const n = m[5] ? (/half/i.test(m[5]) ? 30 : 60) : m[4] ? +m[4] : Math.round(+m[2].replace(',', '.') * 60) + (+m[3] || 0);
  return n > 0 ? { mins: Math.min(1440, n), more: !!m[1] || bare !== text.trim() } : null;
}
// Time per activity over some days, longest first.
export function timeOn(S, ids, days) {
  const by = new Map(); for (const e of S.entries) if (e.kind === 'did' && e.mins && ids.has(e.itemId) && days.includes(e.date)) by.set(e.itemId, (by.get(e.itemId) || 0) + e.mins);
  return by;
}

// One record per activity and day. A new time replaces the day's total, or adds to it with `more`. Returns false if nothing changed.
export function logDid(S, r, date, note = '', mins = 0, more = false, n = 0) {
  const e = S.entries.find(x => x.kind === 'did' && x.itemId === r.id && x.date === date);
  if (!e) { S.entries.push({ id: uid(), kind: 'did', itemId: r.id, date, note, mins, ...(n ? { n } : {}) }); return true; }
  const old = JSON.stringify(e);
  if (note && !e.note.toLowerCase().includes(note.toLowerCase())) e.note = [e.note, note].filter(Boolean).join(', ');
  if (mins) e.mins = Math.min(1440, more ? e.mins + mins : mins);
  if (n) e.n = more ? round2((e.n || 0) + n) : n;
  return JSON.stringify(e) !== old;
}
// A planned activity is a to-do with the activity's name in the same area.
export const activityFor = (S, x) => S.items.find(r => r.kind === 'rhythm' && r.block === x.block && sameName(r.title, x.title));

/* ---------- quick log ---------- */
// What it asks for: 'mins', 'count' (of a `unit`, like pages), 'both' or 'none'. Until `ask` is set it is minutes, and km too for a run or a ride.
const FAR = /\brun(ning)?\b|\bjog|\bwalk|\bhik(e|ing)\b|\bcycl(e|ing)\b|\bbik(e|ing)\b/;
const far = r => FAR.test((r.title || '').toLowerCase());
export const askOf = r => r.ask || (far(r) ? 'both' : 'mins');
export const counts = r => ['count', 'both'].includes(askOf(r)), times = r => ['mins', 'both'].includes(askOf(r));
export const unitOf = r => r.unit || (far(r) ? 'km' : 'times');
export function setAsk(r, ask, unit = '') { // '' goes back to what fits the name
  delete r.ask; delete r.unit; const u = unit.trim().slice(0, 20); if (!ask) return;
  if (ask !== askOf(r) || (counts(r) && u && u !== unitOf(r))) { r.ask = ask; if (counts(r)) r.unit = u || unitOf(r); }
}
export const round2 = n => Math.round(n * 100) / 100;
const units = (n, u = 'times') => `${n} ${n === 1 ? u.replace(/([^s])s$/, '$1') : u}`;
// "20 min", "20 pages", or nothing when it was only ticked.
export const amountText = (r, e) => [e.mins && hm(e.mins), e.n && units(e.n, unitOf(r))].filter(Boolean).join(', ');
// "20 pages", "+20 pages", "20 more pages" or just "20", for something that counts pages. null when it is anything else.
export function countOf(text, r) {
  if (!counts(r)) return null; const m = /^(\+|another\s+)?\s*(\d{1,6}(?:\.\d{1,2})?)(\s+more)?(?:\s*([a-z].*))?$/i.exec(text.trim()), one = u => u.toLowerCase().trim().replace(/^(kms|kilomet(er|re)s?)$/, 'km').replace(/s$/, '');
  return m && +m[2] && (!m[4] || one(m[4]) === one(unitOf(r))) ? { n: +m[2], more: !!(m[1] || m[3]) } : null;
}
// The question that goes with it, like "What did you cook?". Guessed from the name until `what` is set; '' asks nothing.
// Only for things where the name leaves out the interesting part. Laundry, a run or meditating say it all already.
const WHATS = [[/\bcook|\bmeal|\bbak(e|ing)\b/, 'What did you cook?'], [/\bps\s?\d|xbox|nintendo|\bgam(e|es|ing)\b/, 'What did you play?'], [/\bedit(ing)?\b|\bcoding\b|side project/, 'What did you work on?'], [/\bmovies?\b|\bfilms?\b|\bshows?\b|\bseries\b|\btv\b|youtube|anime|\bwatch/, 'What did you watch?'], [/\bread(ing)?\b|\bbooks?\b/, 'What did you read?'],
  [/\bgym\b|workout|\bweights?\b|\blift|strength/, 'What did you train?'], [/guitar|piano|drums|violin|\bsing/, 'What did you play?'], [/\bdraw|paint|sketch|\bcraft/, 'What did you make?'], [/\bstudy|\blearn|\bcourse\b|\bclass\b/, 'What did you study?'], [/\bclean(ing)?\b|\btidy|^chores?$/, 'What did you clean?']];
export const whatOf = r => r.what ?? (askOf(r) === 'none' ? '' : WHATS.find(([k]) => k.test((r.title || '').toLowerCase()))?.[1] || '');
// More than one thing to fill in, so a tick opens the sheet.
export const asksMore = r => !!whatOf(r) || askOf(r) === 'both';
export function setWhat(r, text) { delete r.what; const t = text.trim().slice(0, 80); if (t !== whatOf(r)) r.what = t; }
// What was answered lately, newest first, to pick with one tap.
export const lately = (S, r, n = 4) => [...new Set(S.entries.filter(e => e.kind === 'did' && e.itemId === r.id && e.note && e.note.length <= 40 && !e.note.includes('\n')).sort((a, b) => b.date.localeCompare(a.date)).map(e => e.note))].slice(0, n);
// Amounts to offer: the last few used, then common ones, smallest first.
export function amountsFor(S, r, count = askOf(r) === 'count', max = 8) {
  const got = S.entries.filter(e => e.kind === 'did' && e.itemId === r.id).sort((a, b) => b.date.localeCompare(a.date)).map(e => (count ? e.n : e.mins)).filter(Boolean);
  return [...new Set([...[...new Set(got)].slice(0, 3), ...(!count ? [15, 30, 45, 60, 10, 20, 90, 120] : unitOf(r) === 'km' ? [3, 5, 10, 2, 1, 4, 8, 15] : [1, 5, 10, 20, 2, 3, 30, 50])])].slice(0, max).sort((a, b) => a - b);
}
// The tiles: the ones done most lately, until someone picks. Then `ql` is each one's place, and 0 or nothing keeps it off.
export function quickTiles(S, date) {
  const all = S.items.filter(x => x.kind === 'rhythm'), of = new Map(all.map(r => [r.id, didDates(S, r.id)]));
  if (all.some(r => r.ql !== undefined)) return all.filter(r => r.ql).sort((a, b) => a.ql - b.ql);
  const from = addDays(date, -30), often = r => of.get(r.id).filter(d => d >= from && d < date).length, l = all.toSorted((a, b) => often(b) - often(a));
  return [...l.slice(0, 6), ...l.slice(6).filter(r => of.get(r.id).includes(date))];
}
export function setTiles(S, ids) { for (const r of S.items) if (r.kind === 'rhythm') r.ql = ids.indexOf(r.id) + 1; }
export function showTile(S, id, date) { const l = quickTiles(S, date).map(r => r.id); setTiles(S, l.includes(id) ? l : [...l, id]); }
export const hideTile = (S, id, date) => setTiles(S, quickTiles(S, date).map(r => r.id).filter(k => k !== id));

/* ---------- to-dos ---------- */
export const PRI = ['', 'low', 'medium', 'high'];
// `due` is a deadline. `plan` is the day picked for doing it, with an optional time in `at`. With neither, it can be done anytime.
export const dayOf = x => (x.plan && x.due ? (x.plan < x.due ? x.plan : x.due) : x.plan || x.due || '');
// Pick a day for it, or no day at all. A day after the due date moves the due date too; returns true when it did.
export function planFor(x, day, at = '') {
  delete x.plan; delete x.at; if (!day) { x.due = ''; delete x.from; return false; }
  const late = !!x.due && day > x.due; if (late) { x.due = day; delete x.from; } else if (day !== x.due) x.plan = day;
  if (at) x.at = at; return late;
}
/* ---------- lists: things to buy or do one day ---------- */
// Lists hold `want` items, which are never due and never scored. A list with `trip` is finished in one go, like groceries: it is given a day by a
// to-do that names it in `list`. In the others each thing is finished alone, and becomes a to-do that remembers its list in `want`.
export const listOf = (S, id) => S.lists.find(l => l.id === id);
export const wantsIn = (S, id) => S.items.filter(x => x.kind === 'want' && x.list === id);
// A list by its name. "Grocery list" finds Groceries, unless a list has exactly that name.
const listKey = s => sameKey(s).replace(/[?!.]+$/, '').replace(/^my /, '').replace(/ lists?$/, '').replace(/ies$/, 'y').replace(/s$/, '');
export const findList = (S, name) => { const k = listKey(name); return S.lists.find(l => sameName(l.title, name)) || (k && S.lists.find(l => listKey(l.title) === k)) || undefined; };
// The id comes from the name, so the same new list made on two devices is one list.
export function newList(S, title, trip = false) { const id = `list-${sameKey(title)}`, l = { id: S.lists.some(k => k.id === id) ? uid() : id, title, trip }; S.lists.push(l); return l; }
export const tripFor = (S, id) => S.items.find(x => x.kind === 'todo' && x.list === id && !x.done);
const homeFor = S => { const l = (S.tabs.find(t => t.id === 'life')?.blocks || []).filter(b => ['area', 'todo'].includes(b.type)); return (l.find(b => /^admin$/i.test(b.title)) || l[0])?.id || ''; };
const plainTodo = (S, o) => { const x = { id: uid(), kind: 'todo', block: homeFor(S), due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o }; S.items.push(x); return x; };
const dropItem = (S, x) => { S.items = S.items.filter(i => i !== x); S.entries = S.entries.filter(e => e.id !== costId(x.id)); };
// "milk, eggs" is two things on a list like groceries. Something already there is not added again.
export function addWants(S, l, text, more = {}) {
  const names = (l.trip ? text.split(/[,;\n]+/) : [text]).map(t => t.trim()).filter(Boolean), added = [], had = [];
  for (const title of names) { const old = wantsIn(S, l.id).find(x => sameName(x.title, title)); if (old) { if (more.note && !old.note) old.note = more.note; delete old.got; had.push(old); } else { const x = { id: uid(), kind: 'want', title, list: l.id, note: '', ...more }; S.items.push(x); added.push(x); } }
  return { added, had };
}
export function planTrip(S, l, day, at = '') {
  let t = tripFor(S, l.id); if (!day) { if (t) dropItem(S, t); return; }
  t ??= plainTodo(S, { title: l.title, list: l.id }); planFor(t, day, at); return t;
}
// What finishing now would take off the list: the ticked things, or everything when nothing is ticked.
export const tripTakes = (S, id) => { const l = wantsIn(S, id), got = l.filter(x => x.got); return got.length ? got : l; };
export function finishTrip(S, l, date, amount, cat) {
  const out = tripTakes(S, l.id), t = tripFor(S, l.id) || plainTodo(S, { title: l.title, list: l.id });
  t.done = date; t.note = out.map(x => (x.note ? `${x.title} (${x.note})` : x.title)).join('\n'); if (amount) setCost(t, amount, cat); logCost(S, t);
  const gone = new Set(out); S.items = S.items.filter(x => !gone.has(x)); return { trip: t, n: out.length };
}
// One thing leaves its list: finished today, or given a day.
export function takeWant(S, w, { done = '', day = '', at = '' }) {
  const x = plainTodo(S, { title: w.title, note: w.note, want: w.list, done, ...(w.cost ? { cost: w.cost, costCat: w.costCat } : {}) });
  S.items = S.items.filter(i => i !== w); if (day) planFor(x, day, at); logCost(S, x); return x;
}
// Not done after all, or no day after all: what came from a list goes back to it. Returns false for any other to-do.
export function backToList(S, x) {
  const l = listOf(S, x.list || x.want); if (!l) return false;
  if (x.want) { addWants(S, { ...l, trip: false }, x.title, { note: x.note, ...(x.cost ? { cost: x.cost, costCat: x.costCat } : {}) }); dropItem(S, x); return true; }
  for (const line of x.done ? x.note.split('\n').filter(Boolean) : []) { const m = /^(.*\S) \((.*)\)$/.exec(line); addWants(S, { ...l, trip: false }, m ? m[1] : line, m ? { note: m[2] } : {}); }
  if (!dayOf(x) || S.items.some(t => t !== x && t.kind === 'todo' && t.list === l.id && !t.done)) dropItem(S, x); else { x.done = ''; x.note = ''; logCost(S, x); }
  return true;
}

export const byTodo = (a, b) => (!!a.done - !!b.done) || (dayOf(a) || '9').localeCompare(dayOf(b) || '9') || (a.at || '99').localeCompare(b.at || '99') || (b.pri || 0) - (a.pri || 0);
// Counts towards the day's score: due that day, overdue today, or finished that day.
export function todoDue(x, date, now) {
  const d = dayOf(x); if (!d) return false;
  return d === date || (d < date && (x.done ? x.done === date : date === now)) || (!!(x.from || x.plan) && x.done === date);
}
// On the day's list: also every day after that until it is done, up to today. Never before its day.
export const todoOn = (x, date, now) => todoDue(x, date, now) || (!!dayOf(x) && !x.done && dayOf(x) <= date && date <= now);

/* ---------- work: project > task > steps ---------- */
export const isTask = x => x.kind === 'todo' && x.project !== undefined;
export const openTasks = (S, project) => S.items.filter(x => isTask(x) && !x.done && (project === undefined || x.project === project));
export const projectOf = (S, x) => S.items.find(p => p.kind === 'project' && p.id === x.project)?.title || x.was || '';
export const progress = x => (x.done ? 1 : x.subs?.length ? x.subs.filter(s => s.done).length / x.subs.length : 0);
export const projectProgress = (S, id) => { const l = S.items.filter(x => isTask(x) && x.project === id); return l.length ? l.reduce((a, x) => a + progress(x), 0) / l.length : 0; };
// The share of a task done on one day. Finishing a task also counts the steps that were still open.
export const madeOn = (x, date) => (x.subs?.length ? x.subs.filter(s => (s.done || x.done) === date).length / x.subs.length : x.done === date ? 1 : 0);
export const workOn = (S, date) => S.items.filter(isTask).map(x => ({ x, made: madeOn(x, date), finished: x.done === date, steps: (x.subs || []).filter(s => s.done === date).map(s => s.title) })).filter(w => w.made || w.finished);
export const share = n => `+${Math.max(1, Math.round(n * 100))}%`;
// "1 done, +10%": finished tasks, then progress on the ones still open.
export function workText(l) {
  const f = l.filter(w => w.finished).length, p = l.filter(w => !w.finished).reduce((a, w) => a + w.made, 0);
  return [f && `${f} done`, p && share(p)].filter(Boolean).join(', ');
}
// A day's work goal is one task's worth of progress, or more when more tasks are due. Extra work never lowers it.
export function workScore(S, date, now) {
  const l = workOn(S, date), due = S.items.filter(x => isTask(x) && todoDue(x, date, now)).length;
  if (!l.length && !due && !(date === now && openTasks(S).length && !isOff(S, date, 'work'))) return null;
  const all = Math.max(1, due), sum = l.reduce((a, w) => a + (w.finished ? 1 : w.made), 0);
  return { done: Math.round(Math.min(all, sum) * 100) / 100, all };
}
// A project goes away with its last open task. Finished tasks remember its name for the day they were done.
export function pruneProject(S, id) {
  const p = S.items.find(x => x.kind === 'project' && x.id === id); if (!p || openTasks(S, id).length) return false;
  for (const x of S.items) if (isTask(x) && x.project === id) x.was = p.title;
  S.items = S.items.filter(x => x !== p); return true;
}
export function finishTask(S, x, date) { x.done = date; logCost(S, x); if (S.focus === x.id) S.focus = ''; return pruneProject(S, x.project); }
export function reopenTask(S, x) {
  x.done = ''; logCost(S, x);
  if (x.project && !S.items.some(p => p.id === x.project)) S.items.push({ id: x.project, kind: 'project', title: x.was || 'Project' });
}

/* ---------- day score ---------- */
export const tripText = (S, x) => { const n = wantsIn(S, x.list).length; return n ? `${n} thing${n > 1 ? 's' : ''} on the list` : 'Nothing on the list yet'; };
const itemOf = (S, x, wait = false) => ({ wait, key: x.id, kind: 'todo', task: isTask(x), title: x.title, on: !!x.done, a: 'todo', x: x.id, day: dayOf(x), due: x.due, plan: x.plan, at: x.at, from: x.from, done: x.done, note: x.note, ...(x.mins && !x.done ? { sub: `${hm(x.mins)} planned` } : x.list && !x.done ? { sub: tripText(S, x) } : {}) });
export const countFor = (S, ref, date) => S.entries.find(e => e.kind === 'count' && e.ref === ref && e.date === date)?.n || 0;
export const rateFor = (S, ref, date) => S.entries.find(e => e.kind === 'rate' && e.ref === ref && e.date === date)?.n || 0;
export const trackOn = (S, ref, date) => S.entries.some(e => e.kind === 'track' && e.ref === ref && e.date === date);
export const topFor = (S, date) => S.items.filter(x => x.kind === 'todo' && x.top === date).sort((a, b) => (a.topAt || 0) - (b.topAt || 0)).slice(0, 3);

export function blockItems(S, b, date, now) {
  const todos = f => S.items.filter(x => x.kind === 'todo' && f(x)).sort(byTodo).map(x => itemOf(S, x, !!dayOf(x) && !todoDue(x, date, now))); // wait: listed, but not scored
  const rhythms = () => S.items.filter(x => x.kind === 'rhythm' && x.block === b.id).flatMap(r => {
    const dates = didDates(S, r.id), on = dates.includes(date);
    return on || (dueOn(r, dates, date, now) && !isOff(S, date, r.id) && !planOf(S, r, date) && !(date === now && planOf(S, r, '9999'))) ? [{ key: r.id, kind: 'rhythm', title: r.title, on, a: 'did', x: r.id, sub: rhythmText(r) }] : [];
  });
  const extra = x => !dayOf(x) && x.done === date; // no date: only counts on the day it was done
  switch (b.type) {
    case 'top3': return topFor(S, date).map(x => itemOf(S, x));
    case 'projects': return todos(x => x.project !== undefined && todoOn(x, date, now));
    case 'rhythm': return rhythms();
    case 'area': return [...rhythms(), ...todos(x => x.block === b.id && (todoOn(x, date, now) || extra(x)))];
    case 'todo': return todos(x => x.block === b.id && (todoOn(x, date, now) || extra(x)));
    case 'counter': { const n = countFor(S, b.id, date); return [{ key: b.id, kind: 'counter', title: b.title, on: n >= b.goal, a: 'count1', x: b.id, sub: `${n} of ${b.goal}` }]; }
    case 'rating': { const n = rateFor(S, b.id, date); return [{ key: b.id, kind: 'rating', title: b.title, on: n > 0, a: 'rateAsk', x: b.id, sub: n ? `${n} of 5` : 'Not rated' }]; }
    case 'tracker': return [{ key: b.id, kind: 'tracker', title: b.title, on: trackOn(S, b.id, date), a: 'track', x: b.id }];
    default: return [];
  }
}
export function tabItems(S, tab, date, now) {
  const seen = new Set();
  return tab.blocks.filter(b => b.today).flatMap(b => blockItems(S, b, date, now)).filter(i => !seen.has(i.key) && seen.add(i.key));
}
// New days start from the template; past days show only what was saved.
export const scheduleFor = (S, date, now) => S.days[date]?.schedule || (date < now ? [] : S.template.map(t => ({ ...t, done: false })));
export const eventsOn = (S, date) => S.items.filter(x => x.kind === 'event' && x.date === date);
export function scoreGroups(S, date, now) {
  const seen = new Set();
  const out = S.tabs.map(t => {
    const items = tabItems(S, t, date, now).filter(i => !i.task && !i.wait && !seen.has(i.key) && seen.add(i.key));
    const w = (t.id === 'work' && t.blocks.some(b => b.type === 'projects' && b.today) && workScore(S, date, now)) || { done: 0, all: 0 };
    return { name: t.name, color: t.color, done: items.filter(i => i.on).length + w.done, all: items.length + w.all };
  }).filter(g => g.all);
  const sched = [...scheduleFor(S, date, now), ...eventsOn(S, date)];
  if (sched.length) out.push({ name: 'Schedule', color: 'slate', done: sched.filter(s => s.done).length, all: sched.length });
  return out;
}
export const scoreOf = groups => { const all = groups.reduce((a, g) => a + g.all, 0); return all ? pct(groups.reduce((a, g) => a + g.done, 0), all) : null; };
// Past days keep the score that was saved on the day.
export const dayGroups = (S, date, now) => (date < now && S.days[date]?.score) || (date < now && date < S.started ? [] : scoreGroups(S, date, now));
export function saveScore(S, date, now) {
  if (date > now) return;
  if (date === now && S.template.length && !S.days[now]?.schedule) (S.days[now] ??= {}).schedule = scheduleFor(S, now, now);
  const g = scoreGroups(S, date, now);
  if (g.length || S.days[date]) (S.days[date] ??= {}).score = g;
}

// Recording something on an earlier day can change what was due after it, so those days are scored again.
export const scoredSince = (S, date, now) => [date, ...Object.keys(S.days).filter(d => d > date && d <= now && S.days[d].score)];

/* ---------- choosing what to do today ---------- */
// `S.days[date].off` holds what was put aside for that day: ids, or 'work' for a day off. Nothing in it is suggested; tomorrow it is back.
export const isOff = (S, date, id) => !!S.days[date]?.off?.includes(id);
export function putOff(S, date, id) { const d = (S.days[date] ??= {}); if (!d.off?.includes(id)) d.off = [...(d.off || []), id]; }
export function putBack(S, date, id) { const d = S.days[date]; if (d?.off) { d.off = d.off.filter(k => k !== id); if (!d.off.length) delete d.off; } }
// The one picked to do now. Finishing it, or moving it to a later day, lets go of it.
export const focusOf = (S, now) => S.items.find(x => x.id === S.focus && x.kind === 'todo' && !x.done && !(dayOf(x) > now));
// An activity planned for a day is an open to-do with its name. Doing the activity uses the plan up, and one planned for later is not due today.
export const planOf = (S, r, date) => S.items.find(x => x.kind === 'todo' && !x.done && x.block === r.block && !isTask(x) && dayOf(x) && dayOf(x) <= date && sameName(x.title, r.title));
export function usePlan(S, r, date) {
  const x = planOf(S, r, date); if (!x) return false; const e = S.entries.find(k => k.kind === 'did' && k.itemId === r.id && k.date === date);
  S.items = S.items.filter(i => i !== x); if (S.focus === x.id) S.focus = ''; if (e && !e.cost) moveCost(S, x, e); return true;
}
// Put anything on today: a to-do, a task, an activity, a thing on a list, or a whole list. Returns the to-do that stands for it.
export function forToday(S, id, now) {
  const l = listOf(S, id); if (l) { const t = tripFor(S, id); return t && dayOf(t) && dayOf(t) <= now ? t : planTrip(S, l, now); }
  let x = S.items.find(i => i.id === id); if (!x) return; putBack(S, now, id);
  if (x.kind === 'want') return takeWant(S, x, { day: now });
  if (x.kind === 'rhythm') { const r = x; x = planOf(S, r, now) || S.items.find(i => i.kind === 'todo' && !i.done && i.block === r.block && !isTask(i) && sameName(i.title, r.title)) || plainTodo(S, { title: r.title, block: r.block }); }
  if (!dayOf(x) || dayOf(x) > now) planFor(x, now); return x;
}
// Do this now. Whatever would still come before it steps aside for today.
export function choose(S, id, now, at) {
  const x = forToday(S, id, now); if (!x) return; S.focus = x.id;
  for (let i = 0, k; i < 50 && (k = nextUp(S, now, at)[0]) && k.id !== x.id; i++) putOff(S, now, k.id);
  return x;
}
// Take it off today again. A deadline stays a deadline, so something due needs another day instead: that returns false.
export function notToday(S, id, now) {
  const x = S.items.find(i => i.id === id); if (!x) return false;
  if (x.kind === 'rhythm') { putOff(S, now, id); return true; }
  if (x.due && x.due <= now) return false; if (S.focus === id) S.focus = '';
  if (listOf(S, x.list || x.want)) { planFor(x, ''); return backToList(S, x); }
  const r = S.items.find(k => k.kind === 'rhythm' && k.block === x.block && sameName(k.title, x.title));
  if (r) { dropItem(S, x); if (dueOn(r, didDates(S, r.id), now, now)) putOff(S, now, r.id); return true; } // the activity itself stays
  if (x.due) { delete x.plan; delete x.at; } else planFor(x, ''); return true;
}
// A day off: every task for today or before moves to `to`, and work is not suggested today.
export const workToday = (S, now) => openTasks(S).filter(x => dayOf(x) && dayOf(x) <= now);
export function workLater(S, now, to) { const l = workToday(S, now); for (const x of l) { if (S.focus === x.id) S.focus = ''; planFor(x, to); } const f = focusOf(S, now); if (f && isTask(f)) S.focus = ''; putOff(S, now, 'work'); return l.length; }
export const nextMonday = d => addDays(d, (8 - toDate(d).getDay()) % 7 || 7);
// A to-do or a task becomes a thing on a list. Steps that were open go into its note.
export function toList(S, x, l) {
  const steps = (x.subs || []).filter(s => !s.done).map(s => s.title).join(', ');
  addWants(S, { ...l, trip: false }, x.title, { note: [x.note, steps].filter(Boolean).join('\n'), ...(x.cost ? { cost: x.cost, costCat: x.costCat } : {}) });
  if (S.focus === x.id) S.focus = ''; dropItem(S, x); if (x.project) pruneProject(S, x.project);
}
// What is on today and still open, in the order it would be offered. Things put aside come last.
export function todayList(S, now, at) {
  const seen = new Set(), l = S.tabs.flatMap(t => tabItems(S, t, now, now)).filter(i => !i.on && ['todo', 'rhythm'].includes(i.kind) && !seen.has(i.key) && seen.add(i.key)), order = nextUp(S, now, at).map(k => k.id), rank = i => (order.indexOf(i.x) + 1 || 1e4);
  return l.sort((a, b) => rank(a) - rank(b)).map(i => S.items.find(x => x.id === i.x));
}
// Everything else there is to pick from.
export function choices(S, now, at) {
  const on = new Set(todayList(S, now, at).map(x => x.id)), open = S.items.filter(x => x.kind === 'todo' && !x.done && !on.has(x.id)).sort(byTodo);
  const planned = r => planOf(S, r, now), often = r => didDates(S, r.id).filter(d => d > addDays(now, -30)).length;
  return { acts: S.items.filter(x => x.kind === 'rhythm' && !on.has(x.id) && !planned(x)).sort((a, b) => often(b) - often(a)), todos: open.filter(x => !isTask(x) && !x.list && !S.items.some(r => r.kind === 'rhythm' && r.block === x.block && sameName(r.title, x.title))), tasks: open.filter(isTask).sort((a, b) => projectOf(S, a).localeCompare(projectOf(S, b)) || byTodo(a, b)),
    lists: S.lists.flatMap(l => (l.trip ? (wantsIn(S, l.id).length && !on.has(tripFor(S, l.id)?.id) ? [{ id: l.id, title: l.title, sub: `${wantsIn(S, l.id).length} on the list` }] : []) : wantsIn(S, l.id).map(w => ({ id: w.id, title: w.title, sub: l.title })))) };
}

/* ---------- one thing at a time ---------- */
// What could be done now, best first: something at this time, the current task, what is due, what is pinned, then anything without a date.
export function nextUp(S, now, at) {
  const off = new Set(S.days[now]?.off), out = [], seen = new Set(), min = t => +t.slice(0, 2) * 60 + +t.slice(3), near = t => t && min(t) - min(at) <= 30 && min(at) - min(t) <= 60;
  const put = (kind, item, why) => { if (item && !item.done && !seen.has(item.id) && (why === 'focus' || !(off.has(item.id) || (kind === 'task' && off.has('work'))))) { seen.add(item.id); out.push({ kind, id: item.id, item, why }); } };
  const todo = (x, why) => put(isTask(x) ? 'task' : 'todo', x, why), open = S.items.filter(x => x.kind === 'todo' && !x.done).sort(byTodo);
  const due = S.tabs.flatMap(t => tabItems(S, t, now, now)).filter(i => !i.on), dated = due.filter(i => i.kind === 'todo').map(i => S.items.find(x => x.id === i.x)).sort(byTodo);
  // A time later today is not for now, so it waits its turn at the end.
  const wait = x => x.at && dayOf(x) === now && min(x.at) - min(at) > 30;
  for (const s of scheduleFor(S, now, now)) if (near(s.time)) put('slot', s, 'soon');
  for (const e of eventsOn(S, now)) if (near(e.time)) put('event', e, 'soon');
  for (const x of dated) if (dayOf(x) === now && near(x.at)) todo(x, 'soon');
  const f = focusOf(S, now); if (f) todo(f, 'focus');
  for (const x of dated) if (dayOf(x) && !wait(x)) todo(x, x.due && x.due < now ? 'late' : 'due');
  for (const i of due) if (i.kind === 'rhythm') put('habit', S.items.find(x => x.id === i.x), 'habit');
  for (const x of open.filter(k => k.pin && !(dayOf(k) > now) && !wait(k)).sort((a, b) => a.pin - b.pin)) todo(x, 'pin');
  for (const x of open) if (!dayOf(x)) todo(x, 'any');
  for (const x of dated) if (wait(x)) todo(x, 'due');
  return out;
}
// The things done on a day that leave a stone on the path. Spending and notes are records, not something done.
export const CARRIED = ['work', 'todo', 'event', 'slot', 'did', 'session', 'count', 'rate', 'track'];
export const carried = (S, date) => doneOn(S, date).filter(x => CARRIED.includes(x.kind)).map(x => ({ ...x, id: x.id || x.kind }));

/* ---------- history ---------- */
// Everything finished or logged on a date, whichever screen it came from.
export function doneOn(S, date) {
  const item = id => S.items.find(x => x.id === id), block = id => S.tabs.flatMap(t => t.blocks).find(b => b.id === id), out = [];
  for (const w of workOn(S, date)) out.push({ kind: 'work', id: w.x.id, title: w.x.title, finished: w.finished, ...(w.finished && w.x.cost ? { amount: w.x.cost } : {}), sub: [w.finished ? 'Task finished' : `${share(w.made)} of the task`, projectOf(S, w.x)].filter(Boolean).join(' · '), note: w.steps.join(', ') });
  for (const x of S.items) if (!isTask(x) && (x.kind === 'todo' || x.kind === 'event') && x.done === date) out.push({ kind: x.kind, id: x.id, title: x.title, sub: x.kind === 'event' ? 'Event' : block(x.block)?.title || 'To-do', note: x.note, ...(x.mins ? { mins: x.mins } : {}), ...(x.cost ? { amount: x.cost } : {}) });
  for (const s of S.days[date]?.schedule || []) if (s.done) out.push({ kind: 'slot', id: s.id, title: s.title, sub: 'Time block' });
  const es = S.entries.filter(e => e.date === date), of = k => es.filter(e => e.kind === k);
  for (const e of of('did')) if (item(e.itemId)) out.push({ kind: 'did', id: e.id, title: item(e.itemId).title, sub: ['Activity', e.n && amountText(item(e.itemId), { n: e.n })].filter(Boolean).join(' · '), note: e.note, mins: e.mins, ...(e.cost ? { amount: e.cost } : {}) });
  const n = of('session').length; if (n) out.push({ kind: 'session', id: '', title: `${n} Pomodoro${n > 1 ? 's' : ''}`, sub: `${of('session').reduce((a, e) => a + e.mins, 0)} min`, note: [...new Set(of('session').map(e => e.label).filter(Boolean))].join(', ') });
  for (const k of ['count', 'rate', 'track']) for (const e of of(k)) if (block(e.ref)) out.push({ kind: k, id: e.ref, title: block(e.ref).title, sub: k === 'count' ? `${e.n} of ${block(e.ref).goal}` : k === 'rate' ? `${e.n} of 5` : 'Marked' });
  const said = new Set(out.filter(x => x.amount).map(x => costId(x.id))); // its price is on its own row already
  for (const e of of('expense')) if (!said.has(e.id)) out.push({ kind: 'expense', id: e.id, title: e.title, sub: e.cat, amount: e.amount });
  for (const e of of('paid')) out.push({ kind: 'paid', id: e.ref, title: e.title, sub: 'Bill paid', amount: e.amount });
  for (const x of S.items) if (x.kind === 'note' && x.date === date) out.push({ kind: 'note', id: x.id, title: noteName(x), sub: 'Note', note: x.title ? x.text : '' });
  return out;
}
// Everything done from one date to another, one row per thing with how many times, grouped by tab. Work and Life both count.
export function doneIn(S, from, to) {
  const rows = new Map(), tabOf = id => S.tabs.find(t => t.blocks.some(b => b.id === id)), item = new Map(S.items.map(x => [x.id, x]));
  const put = (tab, kind, id, title, date, o = {}) => {
    const key = `${tab}|${o.once ? sameKey(title) : id}`, r = rows.get(key) || { tab, kind, id, title, n: 0, mins: 0, last: '', dates: new Set(), ...o };
    r.n += o.add ?? 1; r.mins += o.time || 0; r.dates.add(date); if (date >= r.last) { r.last = date; r.id = id; } rows.set(key, r);
  };
  const within = d => !!d && d >= from && d <= to, life = tabOf(S.items.find(x => x.kind === 'rhythm')?.block)?.id || 'life';
  for (const x of S.items) {
    if (isTask(x)) { // a task is one thing, however many days its steps took
      const days = [...(x.subs || []).map(s => s.done), x.done].filter(within).sort(); if (!days.length) continue;
      put('work', 'work', x.id, x.title, days.at(-1), { finished: within(x.done), part: progress(x), block: '' }); for (const d of days) rows.get(`work|${x.id}`).dates.add(d);
    } else if (x.kind === 'todo' && within(x.done)) put(tabOf(x.block)?.id || life, 'todo', x.id, x.title, x.done, { once: true, block: x.block });
    else if (x.kind === 'event' && within(x.done)) put(tabOf(x.block)?.id || (x.cat === 'work' ? 'work' : life), 'event', x.id, x.title, x.done, { once: true });
  }
  for (const [d, v] of Object.entries(S.days)) if (within(d)) for (const s of v.schedule || []) if (s.done) put('plans', 'slot', s.id, s.title, d, { once: true });
  for (const e of S.entries) if (within(e.date)) {
    if (e.kind === 'did' && item.has(e.itemId)) { const x = item.get(e.itemId); put(tabOf(x.block)?.id || life, 'did', x.id, x.title, e.date, { time: e.mins, block: x.block }); }
    else if (e.kind === 'session') put('work', 'session', 'session', 'Pomodoros', e.date, { time: e.mins });
    else if (['count', 'track'].includes(e.kind) && tabOf(e.ref)) put(tabOf(e.ref).id, e.kind, e.ref, S.tabs.flatMap(t => t.blocks).find(b => b.id === e.ref).title, e.date, e.kind === 'count' ? { add: e.n } : {});
  }
  // Things with a number first, the most often done at the top; then the ones done once, newest first.
  const many = r => ['did', 'session', 'count', 'track'].includes(r.kind) || r.n > 1, all = [...rows.values()].map(r => ({ ...r, many: many(r) }));
  all.sort((a, b) => b.many - a.many || (a.many ? b.n - a.n || b.mins - a.mins : 0) || b.last.localeCompare(a.last) || a.title.localeCompare(b.title));
  const groups = [...S.tabs.map(t => [t.id, t.name, t.color]), ['plans', 'Time blocks', 'slate']].map(([id, name, color]) => ({ id, name, color, rows: all.filter(r => r.tab === id) })).filter(g => g.rows.length);
  // Pomodoros and counters are amounts, not things, so they stay out of the total, as does a task still in progress.
  return { groups, total: all.filter(r => !['session', 'count'].includes(r.kind) && r.finished !== false).reduce((a, r) => a + r.n, 0), mins: all.filter(r => r.kind === 'did').reduce((a, r) => a + r.mins, 0), days: new Set(all.flatMap(r => [...r.dates])).size };
}
const sameKey = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
// How often a rhythm was done against its target, for the week starting on `mon`.
export function tally(r, dates, mon) {
  const end = addDays(mon, 6), within = from => dates.filter(d => d >= from && d <= end).length;
  if (r.per === 'any') return { n: within(mon), of: 0, span: '' };
  if (r.per === 'week') return { n: within(mon), of: r.n, span: '' };
  if (r.per === 'month') return { n: dates.filter(d => monthOf(d) === monthOf(end) && d <= end).length, of: r.n, span: 'this month' };
  return r.n <= 7 ? { n: within(mon), of: Math.floor(7 / r.n), span: '' } : { n: within(addDays(end, 1 - r.n)), of: 1, span: `in ${r.n} days` };
}
export function markers(S, date) {
  const l = onDay(S, date);
  return { events: l.filter(x => x.kind === 'event' || x.kind === 'goal').length, tasks: l.filter(x => x.kind === 'todo' || x.kind === 'bill').length };
}

/* ---------- chart data ---------- */
export const lastDays = (date, n) => Array.from({ length: n }, (_, i) => addDays(date, i - n + 1));
export const lastWeeks = (date, n) => Array.from({ length: n }, (_, i) => addDays(weekStart(date), 7 * (i - n + 1)));
export const perWeek = (entries, date, n) => lastWeeks(date, n).map(m => ({ from: m, n: entries.filter(e => e.date >= m && e.date <= addDays(m, 6)).length }));
export function streak(dates, now) {
  const set = new Set(dates); let d = set.has(now) ? now : addDays(now, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- money ---------- */
// Suggested categories. Any other name works too, and is offered again once it has been used.
export const BILLS = 'Bills & rent';
export const CATS = { Groceries: 'sage', Food: 'coral', [BILLS]: 'slate', Wants: 'rose', Needs: 'peach', Transport: 'amber', Home: 'peach', Health: 'sage', Shopping: 'rose', Fun: 'plum', Bills: 'slate', Other: 'sand' };
const SUGGEST = ['Groceries', 'Food', BILLS, 'Wants', 'Needs', 'Transport', 'Health', 'Other']; // the rest of CATS only keeps its colours
const PAINT = [...new Set(Object.values(CATS))];
export const catColor = c => (Object.hasOwn(CATS, c) ? CATS[c] : PAINT[[...c.toLowerCase()].reduce((a, k) => (a * 31 + k.codePointAt(0)) % 9973, 7) % PAINT.length]);
// Categories already used, most recent first, then the unused suggestions.
export function catsOf(S) {
  const used = S.entries.filter(e => e.kind === 'expense').reverse().map(e => e.cat);
  return [...new Set([...used, ...SUGGEST])];
}
// "amazon" and "Amazon" are one category.
export function catName(S, name) { const n = (name || '').trim().replace(/\s+/g, ' ').slice(0, 30).trim(); return knownCat(S, n) || n; }
// The category this text names, if there is one: "bills and rent" and "Rent" both mean Bills & rent.
export const knownCat = (S, name) => { const k = s => s.toLowerCase().replace(/\band\b/g, '&').replace(/\s+/g, ' ').trim(), n = k(name || ''); return catsOf(S).find(c => k(c) === n) || (/^(bills?|rent|bills? & rents?|rent & bills?)$/.test(n) ? BILLS : ''); };
// A to-do, task, event or logged activity can carry a price. Once it is done, the price is an expense whose id names what it was for,
// so there is only ever one, on every device.
export const costId = id => `cost-${id}`;
export const costOwner = (S, e) => (e.id.startsWith('cost-') ? [...S.items, ...S.entries].find(x => x.cost && costId(x.id) === e.id) : undefined);
const GUESS = [[/grocer|supermarket/, 'Groceries'], [/lunch|dinner|breakfast|brunch|coffee|pizza|restaurant|food|snack|takeout/, 'Food'], [/\brent\b|electric|internet|phone bill|utilit|\bbills?\b/, 'Bills & rent'], [/uber|lyft|taxi|\bbus\b|train|flight|\bgas\b|fuel|parking|metro/, 'Transport'], [/doctor|dentist|pharmac|medicine|therap|\bgym\b|vitamin|clinic/, 'Health'], [/hair\s?cut|barber|salon|laundry|toiletr|soap|shampoo|repair/, 'Needs'], [/movie|game|ps\s?5|concert|cinema|clothes|shoes|shirt/, 'Wants']];
// The category used last time for the same thing, or one that fits its name.
export function guessCat(S, title) {
  const old = S.entries.findLast(e => e.kind === 'expense' && sameName(e.title, title)); if (old) return old.cat;
  const hit = GUESS.find(([k]) => k.test(title.toLowerCase())); return (hit && knownCat(S, hit[1])) || 'Other';
}
export function setCost(x, amount, cat = '') { const n = Math.min(1e9, Math.max(0, cents(amount))); if (n) { x.cost = n; x.costCat = cat; } else { delete x.cost; delete x.costCat; } }
// Bring Money in line with one thing: add, change or take away its expense.
export function logCost(S, x) {
  const id = costId(x.id), old = S.entries.find(e => e.id === id), date = x.kind === 'did' ? x.date : x.done, title = x.kind === 'did' ? S.items.find(i => i.id === x.itemId)?.title : x.title;
  if (!x.cost || !date) { if (old) S.entries = S.entries.filter(e => e !== old); return; }
  const v = { date, title: title || 'Untitled', amount: x.cost, cat: x.costCat || old?.cat || guessCat(S, title || '') };
  if (old) Object.assign(old, v); else S.entries.push({ id, kind: 'expense', ...v });
}
// A planned activity becomes a record; its price goes with it and adds to that day's.
export function moveCost(S, from, to) {
  if (!from.cost || !to) return; const cat = to.costCat || from.costCat || ''; S.entries = S.entries.filter(e => e.id !== costId(from.id));
  setCost(to, cents((to.cost || 0) + from.cost), cat); logCost(S, to);
}
export const cents = n => Math.round((Number(n) || 0) * 100) / 100;
// A month uses its own income and budget, or the latest earlier month's.
export function budgetFor(S, m) {
  const k = Object.keys(S.money.months).filter(x => x <= m).sort().pop();
  return k ? S.money.months[k] : { income: 0, budget: 0 };
}
export const billPaid = (S, id, m) => S.entries.find(e => e.kind === 'paid' && e.ref === id && e.month === m);
export const billDue = (b, m) => `${m}-${p2(Math.min(b.day, daysInMonth(m)))}`;
export function moneyFor(S, m) {
  const expenses = S.entries.filter(e => e.kind === 'expense' && monthOf(e.date) === m).reverse().sort((a, b) => b.date.localeCompare(a.date));
  const by = Object.create(null);
  for (const e of expenses) by[e.cat] = cents((by[e.cat] || 0) + e.amount);
  for (const e of S.entries) if (e.kind === 'paid' && e.month === m) by[BILLS] = cents((by[BILLS] || 0) + e.amount);
  const spent = cents(Object.values(by).reduce((a, b) => a + b, 0)), { income, budget } = budgetFor(S, m);
  return { expenses, by: Object.entries(by).sort((a, b) => b[1] - a[1]), spent, income, budget, left: cents(income - spent) };
}

// Spending over a week (Sunday to Saturday), a month or a year. `date` is any day in it.
export function spanRange(span, date) {
  if (span === 'week') return { from: weekStart(date), to: addDays(weekStart(date), 6) };
  if (span === 'year') return { from: `${date.slice(0, 4)}-01-01`, to: `${date.slice(0, 4)}-12-31` };
  return { from: `${monthOf(date)}-01`, to: monthDays(monthOf(date)).at(-1) };
}
// The next or previous one. Coming back to the current one lands on today.
export function spanMove(span, date, n, now) {
  const d = span === 'week' ? addDays(date, 7 * n) : addMonths(monthOf(date), n * (span === 'year' ? 12 : 1)) + '-01', r = spanRange(span, d);
  return now >= r.from && now <= r.to ? now : d;
}
export function spentIn(S, span, date, cat = '') {
  const { from, to } = spanRange(span, date), all = S.entries.filter(e => (e.kind === 'expense' || e.kind === 'paid') && e.date >= from && e.date <= to).map(e => (e.kind === 'paid' ? { ...e, cat: BILLS } : e)).reverse().sort((a, b) => b.date.localeCompare(a.date));
  const sum = l => cents(l.reduce((a, e) => a + e.amount, 0)), by = new Map(); for (const e of all) by.set(e.cat, cents((by.get(e.cat) || 0) + e.amount)); if (cat && !by.has(cat)) by.set(cat, 0);
  const list = cat ? all.filter(e => e.cat === cat) : all, part = (a, b, label) => ({ from: a, to: b, label, n: sum(list.filter(e => e.date >= a && e.date <= b)) }), parts = [];
  if (span === 'week') for (const d of weekOf(from)) parts.push(part(d, d, 'SMTWTFS'[toDate(d).getDay()]));
  else if (span === 'year') for (let m = 1; m <= 12; m++) { const k = `${from.slice(0, 4)}-${p2(m)}`; parts.push(part(`${k}-01`, monthDays(k).at(-1), 'JFMAMJJASOND'[m - 1])); }
  else for (let a = from; a <= to;) { const end = addDays(weekStart(a), 6), b = end > to ? to : end; parts.push(part(a, b, a === b ? `${+a.slice(8)}` : `${+a.slice(8)}–${+b.slice(8)}`)); a = addDays(b, 1); }
  return { from, to, list, total: sum(list), all: sum(all), by: [...by].sort((a, b) => b[1] - a[1]), parts };
}

/* ---------- calendar ---------- */
export function onDay(S, date) {
  const colorOf = id => S.tabs.find(t => t.blocks.some(b => b.id === id))?.color;
  const m = monthOf(date);
  const out = [];
  for (const x of S.items) {
    if (x.kind === 'event' && x.date === date) out.push({ ...x, a: 'editEvent', color: x.block ? colorOf(x.block) || 'peach' : x.cat === 'work' ? 'amber' : 'rose' });
    else if (x.kind === 'todo' && (x.due === date || x.plan === date)) out.push({ ...x, ...(x.at && dayOf(x) === date ? { time: x.at } : {}), a: 'editTodo', color: x.block ? colorOf(x.block) || 'sage' : 'amber' });
    else if (x.kind === 'goal' && x.date === date) out.push({ ...x, a: 'editGoal', color: colorOf(x.block) || 'plum' });
    else if (x.kind === 'bill' && m >= x.from && billDue(x, m) === date) out.push({ ...x, a: 'editBill', done: !!billPaid(S, x.id, m), color: 'slate' });
  }
  return out.sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title));
}

/* ---------- focus timer ---------- */
// The timer stores when it ends, so it stays right while the phone is locked.
export function timerLeft(t, nowMs) { return t.st === 'run' ? Math.max(0, (t.end - nowMs) / 1000) : t.st === 'done' ? 0 : t.left; }
export function settleTimer(S, nowMs) {
  const t = S.timer, day = iso(new Date(nowMs)), old = () => t.end > 0 && iso(new Date(t.end)) < day, fresh = () => { t.st = 'idle'; t.left = t.mins * 60; };
  if ((t.st === 'done' || t.st === 'pause') && old()) { fresh(); return true; } // each day starts with a fresh timer
  if (t.st !== 'run' || nowMs < t.end) return false;
  const id = `s${t.end}`; // the same on every device, so one timer is counted once
  if (!S.entries.some(e => e.id === id)) S.entries.push({ id, kind: 'session', date: iso(new Date(t.end)), mins: t.mins, label: '' });
  if (old()) fresh(); else t.st = 'done'; // one that ended on an earlier day is counted there
  return true;
}

/* ---------- Pomodoros: one session record each, whether timed here or logged by hand ---------- */
export const pomosOn = (S, date) => S.entries.filter(e => e.kind === 'session' && e.date === date).length;
export function setPomos(S, date, n, label = '') {
  const l = S.entries.filter(e => e.kind === 'session' && e.date === date), extra = new Set(l.slice(n));
  S.entries = S.entries.filter(e => !extra.has(e));
  for (let i = l.length; i < n; i++) S.entries.push({ id: uid(), kind: 'session', date, mins: 25, label });
}

// From the logger: "5" is the day's total and "+2" adds. A total never takes any away, so pasting it twice is safe.
export function logPomos(S, date, text, label = '') {
  const m = /^(\+?)\s*(\d{1,2})$/.exec(text || ''), had = pomosOn(S, date); if (!m || +m[2] < 1 || +m[2] > 30) return null;
  const n = Math.min(50, m[1] ? had + +m[2] : Math.max(had, +m[2])); setPomos(S, date, n, label); return { n, added: n - had };
}

/* ---------- notes: a title, and the note itself in `text` ---------- */
// A note from before titles: its first line is the title, unless that is a paragraph.
export function splitNote(text) { const [first, ...rest] = text.trim().split('\n'); return first.length <= 120 ? { title: first.trim(), text: rest.join('\n').trim() } : { title: '', text: text.trim() }; }
export const noteName = n => n.title || n.text;
// The same title on the same day is the same note: new details are added to it, and ones it has change nothing.
export function logNote(S, title, text, date) {
  const x = S.items.find(i => i.kind === 'note' && i.date === date && sameName(noteName(i), title));
  if (!x) { S.items.push({ id: uid(), kind: 'note', block: '', title, text, date }); return 'Note'; }
  if (!text || x.text.includes(text)) return 'Already there'; x.text = [x.text, text].filter(Boolean).join('\n'); return 'Added to the note';
}

/* ---------- undo: the difference between two states ---------- */
const PARTS = ['items', 'entries', 'lists'];
export function diff(before, after) {
  const out = { parts: {}, next: JSON.stringify(before.next) === JSON.stringify(after.next) ? undefined : before.next };
  for (const k of PARTS) {
    const old = new Map(before[k].map(x => [x.id, x])), now = new Map(after[k].map(x => [x.id, x]));
    out.parts[k] = {
      added: after[k].filter(x => !old.has(x.id)).map(x => x.id),
      restore: before[k].filter(x => JSON.stringify(now.get(x.id)) !== JSON.stringify(x)),
    };
  }
  return out;
}
export function revert(S, d) {
  for (const k of PARTS) {
    if (!d.parts[k]) continue; // a run from before lists were kept here
    const { added, restore } = d.parts[k], gone = new Set(added);
    S[k] = S[k].filter(x => !gone.has(x.id));
    for (const x of restore) { const i = S[k].findIndex(y => y.id === x.id); if (i < 0) S[k].push(x); else S[k][i] = x; }
  }
  if (d.next !== undefined) S.next = d.next;
}

/* ---------- layout ---------- */
// Three sizes: S is a square, M is full width with the first few rows, L shows everything. These lists say which fit a block.
const LISTS = ['due', 'schedule', 'donelist', 'coming', 'latest', 'projects', 'worklog', 'monthlist', 'expenses', 'bills', 'todo', 'rhythm', 'events', 'notes', 'area', 'grid', 'anytime', 'lists'];
export const TILES = ['area', 'grid', 'anytime', 'lists']; // small unless someone makes them bigger
export const sizesOf = type => (['week', 'tasks'].includes(type) ? ['L'] : LISTS.includes(type) ? ['S', 'M', 'L'] : ['S', 'L']);
// The phone and the laptop each keep their own size and order.
export const sizeKey = wide => (wide ? 'wsize' : 'size');
export const sizeOf = (b, wide) => (sizesOf(b.type).includes(b[sizeKey(wide)]) ? b[sizeKey(wide)] : TILES.includes(b.type) ? 'S' : 'L');
export function setSize(b, wide, z) { if (z === 'L' && !TILES.includes(b.type)) delete b[sizeKey(wide)]; else b[sizeKey(wide)] = z; }
// Two columns for the laptop. `side` places what nobody has moved, and anything added since.
export function columns(tab, side) {
  const left = new Map(tab.blocks.map((b, i) => [b.id, [b, i]])), out = [0, 1].map(k => (tab.wide?.[k] || []).flatMap(id => { const hit = left.get(id); left.delete(id); return hit ? [hit[0]] : []; }));
  for (const [b, i] of left.values()) out[side(b, i) ? 1 : 0].push(b);
  return out;
}
// Widths out of six. Small ones next to each other share a row. `free` ones, never resized, stretch to fill it.
export function spans(list, wide) {
  const out = list.map(() => 6);
  for (let i = 0; i < list.length; i++) {
    if (!list[i].small) continue; let n = i; while (list[n + 1]?.small) n++;
    const run = list.slice(i, n + 1), free = run.every(x => x.free), w = run.length === 1 && free ? 6 : wide && (run.length > 2 || !free) ? 2 : 3;
    for (let k = i; k <= n; k++) out[k] = w; i = n;
  }
  return out;
}
// Pulling a corner by dx, dy picks the nearest size that the block has. `step` is a quarter of the column.
export function pullTo(from, sizes, dx, dy, step) {
  let z = from;
  if (from === 'S') { if (dx > step || dy > 60) z = dy > 150 ? 'L' : 'M'; } else if (dx < -step) z = 'S'; else if (dy < -60) z = from === 'L' ? 'M' : 'S'; else if (dy > 60) z = 'L';
  return sizes.includes(z) ? z : z === 'M' ? (from === 'S' ? 'L' : 'S') : from;
}
