// One saved record in the phone's own IndexedDB. The name is unique because all of this account's Pages sites share an origin.
import { blank, tidy } from './state.js';
import { today, saveScore, focusOf } from './logic.js';

const NAME = 'planner-app-v1', STORE = 'data';
export let S = blank();
// What the cloud last had: { user, rev, base }. Always saved together with S, because changes are worked out by comparing them.
export let cloud = null;
let onSave = () => {};
export const onSaved = f => { onSave = f; };
let db, queue = Promise.resolve(), onFail = () => {};
export const onSaveError = f => { onFail = f; };

const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (mode, f) => {
  for (let i = 0; ; i++) {
    try {
      db ??= await open();
      return await new Promise((ok, no) => {
        const t = db.transaction(STORE, mode), r = f(t.objectStore(STORE));
        t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
      });
    } catch (e) { db = null; if (i) throw e; } // iOS can drop the connection in the background: reopen once.
  }
};
const get = k => run('readonly', s => s.get(k));
const put = (k, v) => run('readwrite', s => (v === null ? s.delete(k) : s.put(v, k)));
const both = () => { const a = structuredClone(S), b = cloud; queue = queue.then(() => run('readwrite', s => { s.put(b, 'cloud'); return s.put(a, 'state'); })).catch(e => onFail(e)); return queue; };

export async function load() { const raw = await get('state'); if (raw) { S = tidy(raw); cloud = await get('cloud') || null; } }
// Pick up changes made in another open copy of the app.
export async function refresh() { await queue; const raw = await get('state'), c = await get('cloud'); if (raw && raw.rev > S.rev) { S = tidy(raw); cloud = c || null; return true; } return false; }
export function save(...dates) {
  const now = today(); if (S.focus && !focusOf(S, now)) S.focus = '';
  for (const d of new Set([...dates, now])) saveScore(S, d, now);
  S.rev++; onSave();
  return both();
}
export const setCloud = c => { cloud = c; return both(); };
// Take in a copy joined with the cloud's. The last logger run can still be undone.
export const applySynced = (next, c) => { S = { ...tidy(structuredClone(next)), rev: S.rev + 1, undo: S.undo }; cloud = c; return both(); };
export const getSession = () => get('session');
export const setSession = s => put('session', s);
export const replace = next => { S = next; };
export const keepCopy = () => put('before-import', structuredClone(S));
export const exportText = () => { const { undo, ...rest } = S; return JSON.stringify({ app: 'planner', exported: today(), ...rest }, null, 1); };
