// Keeps this device and the cloud copy the same. It never touches the page, so it can be tested with a made-up server.
// The cloud holds one row: the planner and a number that goes up by one with each save. A save names the number it
// started from, so it can never overwrite one it has not seen; it joins the two and tries again.
import { join, shared, same, isEmpty } from './merge.js';

const fail = (kind, msg) => Object.assign(new Error(msg || kind), { kind });

/* store: { state, cloud, setCloud, apply, keepCopy, getSession, setSession }, busy: true while a dialog is open */
export function createSync({ url, key, store, today, busy = () => false, onStatus = () => {}, fetcher = (...a) => fetch(...a), clock = Date.now, lock = f => f() }) {
  let status = 'off', running = null, again = false, waiting = null;
  const set = s => { if (s !== status) { status = s; onStatus(s); } return s; };

  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    let r; try { r = await fetcher(url + path, { method, cache: 'no-store', signal: AbortSignal.timeout(20000), headers: { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...(prefer ? { Prefer: prefer } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); } catch { throw fail('offline'); }
    if (r.status >= 500 || r.status === 429) throw fail('offline');
    const data = await r.json().catch(() => null);
    return { ok: r.ok, code: r.status, data };
  }
  const keep = async (d, email) => { const s = { access: d.access_token, refresh: d.refresh_token, exp: clock() + d.expires_in * 1000, user: d.user.id, email: d.user.email || email }; await store.setSession(s); return s; };
  // Renewing swaps the old key for a new one, so only one open copy of the app may do it at a time.
  const session = force => lock(async () => {
    const s = await store.getSession(); if (!s) throw fail('off'); if (!s.refresh) throw fail('signin');
    if (s.exp - clock() > 6e4 && s.access !== force) return s;
    const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } });
    if (!r.ok) { await store.setSession({ email: s.email, user: s.user }); throw fail('signin'); }
    return keep(r.data, s.email);
  });
  async function api(path, o) {
    let s = await session(), r = await call('/rest/v1' + path, { ...o, token: s.access });
    if (r.code === 401) { s = await session(s.access); r = await call('/rest/v1' + path, { ...o, token: s.access }); if (r.code === 401) throw fail('signin'); }
    if (!r.ok && r.code !== 409) throw fail('error', r.data?.message);
    return r;
  }
  const rest = (path, o) => api('/planner' + path, o);
  const open = raw => { try { return shared(raw); } catch (e) { throw fail(/newer version/.test(e.message) ? 'update' : 'error', e.message); } };

  async function round() {
    const { user } = await session();
    for (let i = 0; i < 6; i++) {
      const known = () => (store.cloud()?.user === user ? store.cloud() : null);
      const head = (await rest('?select=rev')).data[0];
      if (!head) {
        const data = shared(store.state()), r = await rest('', { method: 'POST', body: { user_id: user, rev: 1, data }, prefer: 'return=minimal' });
        if (r.code === 409) continue; // the other device got there first
        await store.setCloud({ user, rev: 1, base: data }); return 'ok';
      }
      if (known()?.rev !== head.rev) {
        const row = (await rest('?select=rev,data')).data[0]; if (!row) continue;
        const theirs = open(row.data), c = known(), next = { user, rev: row.rev, base: theirs }, mine = shared(store.state());
        if (busy()) return 'later'; // an open dialog is editing the current copy
        if (!c) {
          if (same(mine, theirs)) await store.setCloud(next);
          else if (isEmpty(mine)) await store.apply(theirs, next);
          else { waiting = next; return 'choose'; }
        } else if (row.rev < c.rev) await store.setCloud(next); // the cloud went back to an older copy: this device is ahead
        else { const out = join(c.base, mine, theirs, today()); if (same(out, mine)) await store.setCloud(next); else await store.apply(out, next); }
      }
      const c = known(), data = shared(store.state()); if (same(data, c.base)) return 'ok';
      const r = await rest(`?user_id=eq.${user}&rev=eq.${c.rev}&select=rev`, { method: 'PATCH', body: { rev: c.rev + 1, data, updated_at: new Date(clock()).toISOString() }, prefer: 'return=representation' });
      if (r.data?.length) { await store.setCloud({ user, rev: c.rev + 1, base: data }); return 'ok'; }
    }
    throw fail('offline');
  }
  function sync() {
    if (running) { again = true; return running; }
    return running = (async () => {
      try { do { again = false; if (status === 'off') set('busy'); set(await round()); } while (again); } catch (e) { if (!e.kind) console.error(e); set(e.kind || 'error'); } finally { running = null; }
      return status;
    })();
  }
  return {
    sync, api, get status() { return status; },
    async signIn(email, password) {
      const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
      if (!r.ok) throw fail('password', r.data?.msg || r.data?.error_description);
      await keep(r.data, email); return sync();
    },
    // Both places had a planner on the first sign-in: use the cloud's, or put this device's there.
    async choose(cloud) {
      const w = waiting; waiting = null; if (!w) return sync();
      await store.keepCopy(); if (cloud) await store.apply(w.base, w); else await store.setCloud(w);
      return sync();
    },
    async signOut() { const s = await store.getSession(); if (s?.access) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {}); await store.setSession(null); waiting = null; set('off'); },
  };
}
