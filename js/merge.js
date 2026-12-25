// Joins what two devices changed since they last agreed. `base` is the last copy both had.
import { SPECIAL, tidy } from './state.js';
import { saveScore, costId } from './logic.js';

const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Databases reorder keys and drop empty ones, so neither counts as a change.
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!plain(a) || !plain(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => same(a[k], b[k]));
}
const records = l => Array.isArray(l) && l.every(x => plain(x) && typeof x.id === 'string');
const WHOLE = new Set(['timer', 'next', 'manual']); // these only make sense as one piece

function list(b, m, t) {
  const at = l => new Map(l.map(x => [x.id, x])), B = at(b), M = at(m), T = at(t), both = l => l.map(x => x.id).filter(id => B.has(id) && M.has(id) && T.has(id));
  const moved = !same(both(m), both(b)), [first, then] = moved ? [m, t] : [t, m]; // the side that changed the order decides it
  return [...new Set([...first, ...then].map(x => x.id))].map(id => merge(B.get(id), M.get(id), T.get(id))).filter(x => x !== undefined);
}
// Three-way: a side that did not change gives way. If both changed the same value, `m` wins; an edit beats a deletion.
export function merge(b, m, t, key = '') {
  if (same(m, t) || same(t, b)) return m;
  if (same(m, b) || m === undefined) return t;
  if (t === undefined || WHOLE.has(key)) return m;
  if (records(m) && records(t)) return list(records(b) ? b : [], m, t);
  if (!plain(m) || !plain(t)) return m;
  const o = {}; for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const v = merge(plain(b) ? b[k] : undefined, m[k], t[k], k); if (v !== undefined) o[k] = v; }
  return o;
}

// What is compared and sent: cleaned, and without what belongs to one device.
export function shared(S) { const { undo, rev, ...rest } = tidy(structuredClone(S)); return rest; }
export const isEmpty = S => !S.items.length && !S.entries.length && !S.manual;

const once = e => ({ did: `did|${e.itemId}|${e.date}`, count: `count|${e.ref}|${e.date}`, rate: `rate|${e.ref}|${e.date}`, track: `track|${e.ref}|${e.date}`, paid: `paid|${e.ref}|${e.month}` }[e.kind]);
export function join(base, mine, theirs, now) {
  const out = structuredClone(merge(base, mine, theirs)), old = new Set([...base.entries, ...base.tabs.flatMap(t => t.blocks)].map(x => x.id));
  // The same activity ticked on both devices is one tick. The longer time and any note are kept.
  const got = new Map(theirs.entries.filter(e => !old.has(e.id) && once(e)).map(e => [once(e), e.id])), byId = new Map(out.entries.map(e => [e.id, e])), mineNew = new Set(mine.entries.filter(e => !old.has(e.id)).map(e => e.id));
  const gone = new Set();
  out.entries = out.entries.filter(e => {
    const id = mineNew.has(e.id) && got.get(once(e)), k = id && id !== e.id && byId.get(id); if (!k) return true;
    byId.set(id, Object.assign(k, e.mins > (k.mins || 0) ? { mins: e.mins } : {}, e.note && !k.note ? { note: e.note } : {}, e.n > (k.n || 0) ? { n: e.n } : {}));
    if (e.cost) { const paid = byId.get(costId(e.id)); if (k.cost) gone.add(costId(e.id)); else { Object.assign(k, { cost: e.cost, costCat: e.costCat }); if (paid) paid.id = costId(k.id); } } // and its price once
    return false;
  }).filter(e => !gone.has(e.id));
  // A planner block belongs on a tab once, even if both devices added it.
  for (const t of out.tabs) { const seen = new Set(); t.blocks = t.blocks.filter(b => !SPECIAL.includes(b.type) || (!seen.has(b.type) && seen.add(b.type))); }
  // The same thing added to a list on both devices is on it once, and a list has one day.
  const on = new Set(), twice = x => { const k = x.kind === 'want' ? `${x.list}|${x.title.toLowerCase()}` : x.kind === 'todo' && x.list && !x.done ? x.list : ''; return k && (on.has(k) || !on.add(k)); };
  out.items = out.items.filter(x => !twice(x));
  // Scores are worked out from the day, so days both sides changed are scored again.
  const S = tidy({ ...out, rev: 0 });
  for (const d of Object.keys(S.days)) { const [b, m, t] = [base, mine, theirs].map(x => x.days[d]?.score); if (d <= now && !same(m, t) && !same(m, b) && !same(t, b)) saveScore(S, d, now); }
  return shared(S);
}
