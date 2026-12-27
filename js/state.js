// The shape of the saved data, the starting tabs, and the check applied to every load and import.
import { uid, today, isDate, isMonth, isTime, cents, pruneProject, scoreGroups, sizesOf, round2, splitNote } from './logic.js';
import { tidyNotify } from './remind.js';

export const VERSION = 20; // 2: activity records name their item as itemId; day view and tracker blocks. 3: daily checklist near the top of the day. 4: Pomodoro count in Work, timer at the end. 5: Money is an expense log, with your own categories. 6: tab order. 7: tasks have steps, activities can have no target. 8: Work opens with Tasks and Projects, and lists simple tasks. 9: a Fun area in Life. 10: pinned items in Work and Life, latest notes in Life. 11: Today first in the bar. 12: tasks can wait without a date, or be planned for a day. 13: Today leads with one thing to do; Work with the current task. 14: one tracker, on Today. 15: prices on things done, a layout of your own, and lists for things to buy or do one day. 16: quick log tiles you choose, and what each one asks for. 17: a question of its own for an activity, like what you cooked, and minutes and a number together, like time and km. 18: when notifications come. 19: things put aside for a day, and the note above Right now. 20: notes have a title
export const COLORS = { amber: '#D98E4A', sage: '#8DA585', rose: '#D9A0A6', coral: '#E58872', peach: '#F0B893', plum: '#A58AA8', slate: '#8A9FB0', sand: '#C9B58E' };
export const ICONS = ['sun', 'case', 'cal', 'heart', 'coin', 'list', 'star', 'drop', 'book', 'leaf', 'target', 'music'];
export const GENERAL = ['todo', 'rhythm', 'area', 'tracker', 'counter', 'rating', 'goal', 'events', 'notes'];
export const SPECIAL = ['summary', 'week', 'top3', 'schedule', 'due', 'didrow', 'cards', 'donelist', 'coming', 'grid', 'tasks', 'focus', 'pins', 'latest', 'anytime', 'projects', 'pomos', 'worklog', 'timer', 'next', 'calendar', 'monthlist', 'money', 'expenses', 'bills', 'lists', 'pause'];
export const CAN_TODAY = ['todo', 'rhythm', 'area', 'tracker', 'counter', 'rating', 'top3', 'projects'];

export const block = (type, title, extra = {}) => ({ id: uid(), type, title, today: false, ...(type === 'counter' ? { goal: 8 } : {}), ...extra });

const DAY_V6 = ['summary', 'week', 'didrow', 'top3', 'schedule', 'due', 'cards', 'donelist', 'coming', 'grid', 'notes'];
const DAY = ['summary', 'week', 'didrow', 'cards', 'due', 'donelist', 'schedule', 'coming', 'grid', 'notes'];
const DAY_V2 = ['summary', 'week', 'top3', 'schedule', 'due', 'didrow', 'cards', 'donelist', 'coming', 'grid', 'notes'];
const DAY_V1 = ['summary', 'week', 'cards', 'due', 'schedule', 'coming', 'notes'];
const NEW = { top3: 'Top 3', didrow: 'Quick log', donelist: 'Done this day', grid: 'Tracker' };
// Version 1 tabs gain the new blocks. The order changes only if it was never customised.
function upgrade(tabs) {
  const day = tabs.find(t => t.id === 'today'), life = tabs.find(t => t.id === 'life');
  if (day) {
    const at = day.blocks.map(b => DAY_V1.indexOf(b.type)), plain = at.every((n, i) => n >= 0 && (!i || n > at[i - 1]));
    for (const [k, v] of Object.entries(NEW)) if (!day.blocks.some(b => b.type === k)) day.blocks.push(block(k, v));
    if (plain) day.blocks.sort((a, b) => DAY_V6.indexOf(a.type) - DAY_V6.indexOf(b.type));
    for (const b of day.blocks) if (b.type === 'due' && b.title === 'Due today') b.title = 'Due';
  }
  if (life && !life.blocks.some(b => b.type === 'grid')) life.blocks.unshift(block('grid', NEW.grid));
}
// Version 2 kept the activities far down the page as "I did this". A customised order is left alone.
function upgrade3(tabs) {
  const day = tabs.find(t => t.id === 'today'); if (!day) return;
  if (day.blocks.map(b => b.type).join() === DAY_V2.join()) day.blocks.sort((a, b) => DAY_V6.indexOf(a.type) - DAY_V6.indexOf(b.type));
  for (const b of day.blocks) if (b.type === 'didrow' && b.title === 'I did this') b.title = NEW.didrow;
}
// Version 3 had a large timer card in the middle of Work.
function upgrade4(tabs) {
  const work = tabs.find(t => t.id === 'work'); if (!work) return;
  if (!work.blocks.some(b => b.type === 'pomos')) work.blocks.splice(work.blocks[0]?.type === 'next' ? 1 : 0, 0, block('pomos', 'Pomodoros'));
  work.blocks.sort((a, b) => (a.type === 'timer') - (b.type === 'timer'));
}
// Version 4 had income, budget and bills in Money. Bills stay for anyone who has some; saved amounts are never dropped.
function upgrade5(tabs, raw) {
  const money = tabs.find(t => t.id === 'money'); if (!money) return;
  const bills = raw.items.some(x => x?.kind === 'bill') || raw.entries.some(x => x?.kind === 'paid');
  money.blocks = money.blocks.filter(b => b.type !== 'money' && (b.type !== 'bills' || bills));
}
// Work becomes project > task > steps; Today drops the top 3 and leads with what was done. A customised Today keeps its order.
const RANK = ['focus', 'projects', 'pomos', '', 'next', 'worklog', 'timer'], rank = b => (RANK.includes(b.type) ? RANK.indexOf(b.type) : 3);
const trackerLast = life => { const i = life.blocks.findIndex(b => b.type === 'grid'), n = life.blocks.findLastIndex(b => b.type === 'area'); if (i >= 0 && i < n) life.blocks.splice(n, 0, ...life.blocks.splice(i, 1)); };
function upgrade7(tabs, raw) {
  const get = id => tabs.find(t => t.id === id), work = get('work'), day = get('today'), life = get('life');
  if (work) {
    work.blocks = work.blocks.filter(b => b.type !== 'top3' && (b.type !== 'next' || raw.next));
    for (const [k, v, on] of [['focus', 'Working on'], ['projects', 'Projects', true], ['worklog', 'Work log']]) if (!work.blocks.some(b => b.type === k)) work.blocks.push(block(k, v, { today: !!on }));
    work.blocks.sort((a, b) => rank(a) - rank(b));
  }
  if (day) {
    const plain = day.blocks.map(b => b.type).join() === DAY_V6.join(); day.blocks = day.blocks.filter(b => b.type !== 'top3');
    if (plain) day.blocks.sort((a, b) => DAY.indexOf(a.type) - DAY.indexOf(b.type));
    for (const b of day.blocks) if (b.type === 'didrow' && b.title === 'Daily checklist') b.title = NEW.didrow; else if (b.type === 'cards' && b.title === 'Areas') b.title = 'Work';
  }
  if (life) trackerLast(life);
}
// Projects moved to their own page. Their block now lists the tasks without a project.
function upgrade8(tabs) {
  const work = tabs.find(t => t.id === 'work'); if (!work) return;
  if (!work.blocks.some(b => b.type === 'tasks')) work.blocks.unshift(block('tasks', 'Tasks and projects'));
  for (const b of work.blocks) if (b.type === 'projects' && b.title === 'Projects') b.title = 'Simple tasks';
}
// Fun joins the areas in Life, with PS5 in it.
function upgrade9(S) {
  const life = S.tabs.find(t => t.id === 'life'); if (!life) return;
  const named = n => x => x.title.trim().toLowerCase() === n; let fun = life.blocks.find(b => b.type === 'area' && named('fun')(b));
  if (!fun) { const l = life.blocks, i = l.findIndex(b => b.type === 'area' && named('creativity')(b)); l.splice((i < 0 ? l.findLastIndex(b => b.type === 'area') : i) + 1, 0, fun = block('area', 'Fun', { today: true })); }
  if (!S.items.some(x => x.kind === 'rhythm' && named('ps5')(x))) S.items.push({ id: uid(), kind: 'rhythm', title: 'PS5', block: fun.id, per: 'any', n: 1, from: today() });
}
// Pinned things: under the current task in Work, and first in Life with the latest notes.
function upgrade10(tabs) {
  const get = id => tabs.find(t => t.id === id), work = get('work'), life = get('life'), has = (t, k) => t.blocks.some(b => b.type === k);
  if (work && !has(work, 'pins')) work.blocks.splice(work.blocks.findIndex(b => b.type === 'focus') + 1, 0, block('pins', 'Pinned'));
  if (life) life.blocks.unshift(...[['pins', 'Top 3'], ['latest', 'Notes']].filter(([k]) => !has(life, k)).map(([k, v]) => block(k, v)));
}
// A tile for the tasks without a date: above the simple tasks in Work, after the areas in Life, near the end of Today.
function upgrade12(tabs) {
  const put = (id, at) => { const t = tabs.find(k => k.id === id); if (!t || t.blocks.some(b => b.type === 'anytime')) return; const i = at(t.blocks); t.blocks.splice(i < 0 ? t.blocks.length : i, 0, block('anytime', 'Anytime tasks')); };
  put('today', l => l.findIndex(b => b.type === 'grid')); put('work', l => l.findIndex(b => b.type === 'projects')); put('life', l => l.findLastIndex(b => b.type === 'area') + 1 || -1);
}
// Today: what to do now, then what is next, then the quick log. An order someone chose, and names they gave, stay.
const TODAY = ['summary', 'week', 'cards', 'due', 'didrow', 'schedule', 'donelist', 'coming', 'anytime', 'grid', 'notes'];
const TODAY_V12 = ['summary', 'week', 'didrow', 'cards', 'due', 'donelist', 'schedule', 'coming', 'anytime', 'grid', 'notes'];
const NAMES = { didrow: ['Log an activity', NEW.didrow], cards: ['Work', 'Right now'], due: ['Due', 'Up next'] };
function upgrade13(tabs) {
  const day = tabs.find(t => t.id === 'today'), work = tabs.find(t => t.id === 'work');
  if (day) {
    if (day.blocks.map(b => b.type).join() === TODAY_V12.join()) day.blocks.sort((a, b) => TODAY.indexOf(a.type) - TODAY.indexOf(b.type));
    for (const b of day.blocks) if (NAMES[b.type]?.[0] === b.title) b.title = NAMES[b.type][1];
  }
  if (work && work.blocks.slice(0, 3).map(b => b.type).join() === 'tasks,focus,pins') work.blocks.splice(2, 0, work.blocks.shift());
}
// The tracker covers Work and Life together, so Life no longer has its own. It holds no data itself.
function upgrade14(tabs) { const life = tabs.find(t => t.id === 'life'); if (life) life.blocks = life.blocks.filter(b => b.type !== 'grid'); }
// Lists sit after the anytime tasks in Life. The three to start with have fixed ids, so two devices that update do not end up with six.
const starterLists = () => [{ id: 'list-groceries', title: 'Groceries', trip: true }, { id: 'list-shopping', title: 'Shopping', trip: false }, { id: 'list-someday', title: 'Want to do', trip: false }];
function upgrade15(tabs) { const l = tabs.find(t => t.id === 'life')?.blocks; if (l && !l.some(b => b.type === 'lists')) l.splice(l.findIndex(b => b.type === 'anytime') + 1 || l.length, 0, block('lists', 'Lists')); }
// The note goes just above Right now, on the laptop too. Its id is fixed, so two devices that update end up with one.
const pause = () => ({ ...block('pause', 'On purpose'), id: 'pause-note' });
function upgrade19(tabs) {
  const t = tabs.find(x => x.id === 'today'); if (!t || t.blocks.some(b => b.type === 'pause')) return;
  const i = t.blocks.findIndex(b => b.type === 'cards'); if (i < 0) return; const at = t.blocks[i].id; t.blocks.splice(i, 0, pause());
  for (const l of t.wide || []) if (l.includes(at)) l.splice(l.indexOf(at), 0, 'pause-note');
}
// The bottom bar, left to right. Tabs someone added come after these.
const BAR = ['today', 'work', 'life', 'calendar', 'money'], place = t => (BAR.indexOf(t.id) + 1 || 9);
const inOrder = tabs => tabs.sort((a, b) => place(a) - place(b));

export function starter() {
  const on = { today: true }, B = block;
  return inOrder([
    { id: 'today', name: 'Today', icon: 'sun', color: 'coral', builtin: true, blocks: [B('summary', 'Day summary'), B('week', 'Week'), pause(), B('cards', 'Right now'), B('due', 'Up next'), B('didrow', NEW.didrow), B('schedule', 'Schedule'), B('donelist', NEW.donelist), B('coming', 'Coming up'), B('anytime', 'Anytime tasks'), B('grid', NEW.grid), B('notes', 'Notes')] },
    { id: 'work', name: 'Work', icon: 'case', color: 'amber', builtin: true, blocks: [B('focus', 'Working on'), B('pins', 'Pinned'), B('tasks', 'Tasks and projects'), B('anytime', 'Anytime tasks'), B('projects', 'Simple tasks', on), B('pomos', 'Pomodoros'), B('worklog', 'Work log'), B('timer', 'Focus timer')] },
    { id: 'calendar', name: 'Calendar', icon: 'cal', color: 'peach', builtin: true, blocks: [B('calendar', 'Calendar'), B('monthlist', 'This month')] },
    { id: 'life', name: 'Life', icon: 'heart', color: 'sage', builtin: true, blocks: [B('pins', 'Top 3'), B('latest', 'Notes'), B('area', 'Fitness', { ...on, chart: true }), B('area', 'Creativity', on), B('area', 'Fun', on), B('area', 'Chores', on), B('area', 'Admin', on), B('anytime', 'Anytime tasks'), B('lists', 'Lists')] },
    { id: 'money', name: 'Money', icon: 'coin', color: 'slate', builtin: true, blocks: [B('expenses', 'Expenses')] },
  ]);
}
export function blank() {
  const now = today();
  return { v: VERSION, rev: 0, started: now, tabs: starter(), items: [], lists: starterLists(), entries: [], days: {}, template: [], next: null, focus: '', money: { months: {} },
    timer: { st: 'idle', mins: 25, left: 1500, end: 0 }, settings: { currency: 'USD', lastBackup: '', asked: false, notify: tidyNotify() }, manual: null, undo: null };
}

export const TEMPLATES = {
  blank: { name: 'Blank', desc: 'Start empty and add blocks', blocks: () => [] },
  todo: { name: 'To-do list', desc: 'Items to tick off, with optional dates', blocks: () => [block('todo', 'To-dos')] },
  tracker: { name: 'Calendar tracker', desc: 'Tap the days you did something', blocks: () => [block('tracker', 'Days done')] },
  daily: { name: 'Daily trackers', desc: 'A daily count, plus mood and energy', blocks: () => [block('counter', 'Water', { goal: 8 }), block('rating', 'Mood'), block('rating', 'Energy')] },
  goal: { name: 'Goal', desc: 'Milestones and days to go', blocks: () => [block('goal', 'Goals')] },
  routine: { name: 'Routine', desc: 'Morning and evening steps', blocks: () => [block('rhythm', 'Morning'), block('rhythm', 'Evening')] },
};

/* Fills gaps and drops anything malformed, so a damaged or hand-edited file cannot break the app. */
const str = (v, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : '');
const num = (v, lo, hi, d) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const arr = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const date = v => (isDate(v) ? v : '');
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));

const cost = x => { const n = cents(num(x.cost, 0, 1e9, 0)); return n ? { cost: n, costCat: str(x.costCat, 30).trim() } : {}; };

const ITEM = {
  want: x => ({ list: str(x.list, 80), note: str(x.note, 2000), ...(x.got === true ? { got: true } : {}), ...cost(x) }),
  todo: x => ({ block: str(x.block), ...cost(x), ...(x.list ? { list: str(x.list, 80) } : x.want ? { want: str(x.want, 80) } : {}), ...(x.project !== undefined ? { project: str(x.project) } : {}), due: date(x.due), ...(date(x.plan) ? { plan: x.plan } : {}), ...(isTime(x.at) && (date(x.plan) || date(x.due)) ? { at: x.at } : {}), ...(date(x.from) ? { from: x.from } : {}), ...(int(x.mins, 0, 1440, 0) ? { mins: int(x.mins, 0, 1440, 0) } : {}), pri: int(x.pri, 0, 3, 0), done: date(x.done), note: str(x.note, 2000), ...(num(x.pin, 0, 1e15, 0) ? { pin: num(x.pin, 0, 1e15, 0) } : {}), top: date(x.top), topAt: num(x.topAt, 0, 1e15, 0), ...(x.was ? { was: str(x.was, 300) } : {}), ...(arr(x.subs).length ? { subs: arr(x.subs).map(s => ({ id: str(s.id, 80) || uid(), title: str(s.title, 300) || 'Untitled', done: date(s.done) })) } : {}) }),
  rhythm: x => { const per = ['any', 'week', 'month', 'days'].includes(x.per) ? x.per : 'week'; return { block: str(x.block), per, n: int(x.n, 1, { any: 1, week: 7, month: 28, days: 365 }[per], 1), from: date(x.from), ...(['mins', 'count', 'both', 'none'].includes(x.ask) ? { ask: x.ask } : {}), ...(['count', 'both'].includes(x.ask) ? { unit: str(x.unit, 20).trim() || 'times' } : {}), ...(typeof x.what === 'string' ? { what: str(x.what, 80).trim() } : {}), ...(Number.isFinite(x.ql) ? { ql: int(x.ql, 0, 1e4, 0) } : {}), ...(num(x.pin, 0, 1e15, 0) ? { pin: num(x.pin, 0, 1e15, 0) } : {}) }; },
  event: x => (date(x.date) ? { block: str(x.block), date: x.date, time: isTime(x.time) ? x.time : '', cat: x.cat === 'work' ? 'work' : 'personal', done: date(x.done), note: str(x.note, 2000), ...cost(x) } : null),
  goal: x => ({ block: str(x.block), date: date(x.date), ms: arr(x.ms).map(m => ({ id: str(m.id) || uid(), title: str(m.title, 300), done: !!m.done })) }),
  note: x => ({ block: str(x.block), ...(typeof x.title === 'string' ? { title: str(x.title, 300), text: str(x.text, 50000) } : splitNote(str(x.text, 50000))), date: date(x.date) || today() }),
  project: () => ({}),
  bill: x => ({ amount: cents(num(x.amount, 0, 1e9, 0)), day: int(x.day, 1, 31, 1), from: isMonth(x.from) ? x.from : today().slice(0, 7) }),
};
const ENTRY = {
  did: x => ({ itemId: str(x.itemId ?? x.ref), note: str(x.note, 2000), mins: int(x.mins, 0, 1440, 0), ...(round2(num(x.n, 0, 1e6, 0)) ? { n: round2(num(x.n, 0, 1e6, 0)) } : {}), ...cost(x) }),
  track: x => ({ ref: str(x.ref) }),
  count: x => ({ ref: str(x.ref), n: num(x.n, 0, 1e6, 0) }),
  rate: x => ({ ref: str(x.ref), n: int(x.n, 1, 5, 3) }),
  session: x => ({ mins: int(x.mins, 1, 600, 25), label: str(x.label, 200) }),
  expense: x => ({ title: str(x.title, 300), amount: cents(num(x.amount, 0, 1e9, 0)), cat: str(x.cat, 30).trim() || 'Other' }),
  paid: x => (isMonth(x.month) ? { ref: str(x.ref), month: x.month, title: str(x.title, 300), amount: cents(num(x.amount, 0, 1e9, 0)) } : null),
};
export const KINDS = [...Object.keys(ITEM), ...Object.keys(ENTRY)];
const sched = v => arr(v).map(s => ({ id: str(s.id) || uid(), time: isTime(s.time) ? s.time : '', title: str(s.title, 300), done: !!s.done }));

export function tidy(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tabs) || !Array.isArray(raw.items) || !Array.isArray(raw.entries)) throw new Error('This is not a Planner backup.');
  if (raw.v > VERSION) throw new Error('This backup is from a newer version of the app. Update the app first.');
  const S = blank(), ids = new Set();
  const fresh = v => { let id = str(v, 80); if (!id || ids.has(id)) id = uid(); ids.add(id); return id; };
  const tabs = arr(raw.tabs).map(t => ({
    id: fresh(t.id), name: str(t.name, 40) || 'Tab', icon: ICONS.includes(t.icon) ? t.icon : 'list', color: Object.hasOwn(COLORS, t.color) ? t.color : 'amber', builtin: ['today', 'work', 'calendar', 'life', 'money'].includes(t.id),
    blocks: arr(t.blocks).filter(b => GENERAL.includes(b.type) || SPECIAL.includes(b.type)).map(b => ({
      id: fresh(b.id), type: b.type, title: str(b.title, 60) || 'Untitled', today: CAN_TODAY.includes(b.type) && !!b.today,
      ...(b.type === 'counter' ? { goal: num(b.goal, 1, 1e6, 8) } : {}), ...(b.chart ? { chart: true } : {}),
      ...Object.fromEntries(['size', 'wsize'].filter(k => sizesOf(b.type).includes(b[k])).map(k => [k, b[k]])),
    })),
    ...(Array.isArray(t.wide) && t.wide.length === 2 && t.wide.every(Array.isArray) ? { wide: t.wide.map(l => l.filter(id => typeof id === 'string').slice(0, 200)) } : {}),
  }));
  if (!(raw.v >= 2)) upgrade(tabs);
  if (!(raw.v >= 3)) upgrade3(tabs);
  if (!(raw.v >= 4)) upgrade4(tabs);
  if (!(raw.v >= 5)) upgrade5(tabs, raw);
  if (!(raw.v >= 7)) upgrade7(tabs, raw);
  if (!(raw.v >= 8)) upgrade8(tabs);
  for (const t of starter()) if (!tabs.some(x => x.id === t.id)) tabs.push(t);
  const clean = (list, kinds, base) => arr(list).flatMap(x => {
    const rest = Object.hasOwn(kinds, x.kind) ? kinds[x.kind](x) : null;
    return rest ? [{ id: fresh(x.id), kind: x.kind, ...base(x), ...rest }] : [];
  });
  S.tabs = tabs;
  S.items = clean(raw.items, ITEM, x => (x.kind === 'note' ? {} : { title: str(x.title, 300) || 'Untitled' }));
  if (Array.isArray(raw.lists)) S.lists = arr(raw.lists).map(l => ({ id: fresh(l.id), title: str(l.title, 40).trim() || 'List', trip: l.trip === true }));
  for (const x of S.items) if (x.kind === 'want' && !S.lists.some(l => l.id === x.list) && S.lists.length) x.list = S.lists[0].id; // its list was deleted on another device
  if (!(raw.v >= 9)) upgrade9(S);
  if (!(raw.v >= 10)) upgrade10(tabs);
  if (!(raw.v >= 11)) inOrder(tabs);
  if (!(raw.v >= 12)) upgrade12(tabs);
  if (!(raw.v >= 13)) upgrade13(tabs);
  if (!(raw.v >= 14)) upgrade14(tabs);
  if (!(raw.v >= 15)) upgrade15(tabs);
  if (!(raw.v >= 19)) upgrade19(tabs);
  S.entries = clean(raw.entries, ENTRY, x => ({ date: date(x.date) || today() }));
  for (const [k, v] of Object.entries(obj(raw.days))) if (isDate(k) && v && typeof v === 'object') {
    S.days[k] = {};
    if (Array.isArray(v.off) && v.off.length) S.days[k].off = [...new Set(v.off.filter(id => typeof id === 'string').map(id => id.slice(0, 80)))].slice(0, 200);
    if (Array.isArray(v.schedule)) S.days[k].schedule = sched(v.schedule);
    if (Array.isArray(v.score)) S.days[k].score = arr(v.score).map(g => ({ name: str(g.name, 40), color: Object.hasOwn(COLORS, g.color) ? g.color : 'amber', done: num(g.done, 0, 1e4, 0), all: int(g.all, 0, 1e4, 0) }));
  }
  let rescore = false;
  S.focus = str(raw.focus, 80);
  if (!(raw.v >= 7)) { // "every day" was the default, not a choice; and finished projects used to stay
    const free = S.items.filter(x => x.kind === 'rhythm' && x.per === 'days' && x.n === 1); for (const x of free) x.per = 'any';
    rescore = free.length > 0;
    for (const p of S.items.filter(x => x.kind === 'project' && S.items.some(t => t.project === x.id))) pruneProject(S, p.id);
  }
  // Saved scores marked those activities as missed, so earlier days are scored again without that.
  if (rescore) for (const [k, v] of Object.entries(S.days)) if (v.score && k < today()) v.score = scoreGroups(S, k, today());
  S.template = sched(raw.template).map(({ id, time, title }) => ({ id, time, title }));
  if (raw.next && isDate(raw.next.date)) S.next = { text: str(raw.next.text, 500), date: raw.next.date };
  for (const [k, v] of Object.entries(obj(obj(raw.money).months))) if (isMonth(k)) S.money.months[k] = { income: cents(num(v?.income, 0, 1e9, 0)), budget: cents(num(v?.budget, 0, 1e9, 0)) };
  const t = obj(raw.timer), mins = int(t.mins, 1, 600, 25);
  S.timer = { st: ['idle', 'run', 'pause', 'done'].includes(t.st) ? t.st : 'idle', mins, left: num(t.left, 0, mins * 60, mins * 60), end: num(t.end, 0, 1e15, 0) };
  S.settings = { currency: /^[A-Z]{3}$/.test(raw.settings?.currency) ? raw.settings.currency : 'USD', lastBackup: date(raw.settings?.lastBackup), asked: raw.settings?.asked === true, notify: tidyNotify(raw.settings?.notify) };
  if (raw.manual && typeof raw.manual.text === 'string') S.manual = { text: str(raw.manual.text, 200000), date: date(raw.manual.date) || today() };
  S.started = date(raw.started) || S.started;
  S.rev = int(raw.rev, 0, 1e12, 0);
  return S;
}
