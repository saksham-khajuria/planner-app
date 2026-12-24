// One saved record in the phone's own IndexedDB. The name is unique because all of this account's Pages sites share an origin.
import { blank, tidy } from './state.js';
import { today, saveScore } from './logic.js';

const NAME = 'planner-app-v1', STORE = 'data';
export let S = blank();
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
const put = (k, v) => run('readwrite', s => s.put(v, k));

export async function load() { const raw = await get('state'); if (raw) S = tidy(raw); }
// Pick up changes made in another open copy of the app.
export async function refresh() { await queue; const raw = await get('state'); if (raw && raw.rev > S.rev) { S = tidy(raw); return true; } return false; }
export function save(...dates) {
  const now = today();
  for (const d of new Set([...dates, now])) saveScore(S, d, now);
  S.rev++;
  const copy = structuredClone(S);
  queue = queue.then(() => put('state', copy)).catch(e => onFail(e));
  return queue;
}
export const replace = next => { S = next; };
export const keepCopy = () => put('before-import', structuredClone(S));
export const exportText = () => { const { undo, ...rest } = S; return JSON.stringify({ app: 'planner', exported: today(), ...rest }, null, 1); };
