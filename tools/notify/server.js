// The sender. The database wakes it only when something is due or the planner changed.
import { dueNow, wallNow, wallToMs } from '../../js/remind.js';
import { newKeys, seal, signedBy } from './webpush.js';

// Only the real push services may be called, whatever an address in the table says.
export const pushHost = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(x.hostname); } catch { return false; } };

export async function tick({ api, post, keys, contact, now = Date.now() }) {
  const report = { sent: 0, gone: 0, failed: 0 }, iso = ms => new Date(ms).toISOString(), planners = new Map();
  const devices = await api('/push_devices?select=*');
  for (const d of devices) {
    const at = `/push_devices?id=eq.${d.id}`;
    try {
      if (!planners.has(d.user_id)) planners.set(d.user_id, (await api(`/planner?user_id=eq.${d.user_id}&select=rev,data`))[0] || null);
      const p = planners.get(d.user_id), wall = wallNow(d.tz, now), { send, next } = p ? dueNow(p.data, wall, wallNow(d.tz, Date.parse(d.created_at))) : { send: [], next: wall + 1440 };
      const young = now - Date.parse(d.created_at) < 6e5; // a sign-up can take a few minutes to be known everywhere
      const test = d.test_at && now - Date.parse(d.test_at) < 6e5 && !(Date.parse(d.tested_at) >= Date.parse(d.test_at));
      // Claim first: a key can be taken only once, so two runs at the same time never send the same thing twice.
      const mine = send.length ? new Set((await api('/push_sent?on_conflict=device_id,key', { method: 'POST', body: send.map(r => ({ device_id: d.id, key: r.key })), prefer: 'resolution=ignore-duplicates,return=representation' })).map(r => r.key)) : new Set();
      const out = [...(test ? [{ test, text: () => ({ title: 'Notifications are on', body: 'This is how they will look.', hidden: 'Notifications are on' }) }] : []), ...send.filter(r => mine.has(r.key))];
      let gone = !pushHost(d.endpoint), again = false, tested = !!d.test_at;
      for (const r of gone ? [] : out) {
        const t = r.text(wall); if (!t) continue; // nothing to say, and that is fine
        const msg = JSON.stringify(d.hide ? { title: 'Planner', body: t.hidden, tag: r.tag } : { title: t.title.slice(0, 200), body: t.body.slice(0, 800), tag: r.tag });
        let code = 0; try { code = await post(d.endpoint, { method: 'POST', headers: { Authorization: await signedBy(keys, d.endpoint, contact, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(r.test ? 300 : Math.max(60, (r.until - wall) * 60)), Urgency: 'high' }, body: await seal(msg, d) }); } catch { /* no answer: try again */ }
        if (code >= 200 && code < 300) report.sent++;
        else if ((code === 404 || code === 410) && !young) { gone = true; break; } // turned off on the device
        else { report.failed++; console.error('push answered', code); if (!code || [404, 410, 429].includes(code) || code >= 500) { again = true; if (r.test) tested = false; if (r.key) await api(`/push_sent?device_id=eq.${d.id}&key=eq.${encodeURIComponent(r.key)}`, { method: 'DELETE' }); } }
      }
      if (gone) { report.gone++; await api(at, { method: 'DELETE' }); continue; }
      await api(at, { method: 'PATCH', body: { next_at: iso(again ? now + 6e4 : Math.max(now + 1000, wallToMs(d.tz, next))), seen_rev: p?.rev ?? null, ...(tested ? { tested_at: d.test_at } : {}) } });
    } catch (e) { report.failed++; console.error('device skipped', e.message); await api(at, { method: 'PATCH', body: { next_at: iso(now + 3e5), seen_rev: planners.get(d.user_id)?.rev ?? null } }).catch(() => {}); }
  }
  await api(`/push_sent?at=lt.${iso(now - 3 * 864e5)}`, { method: 'DELETE' });
  return report;
}

export async function serve(req, { env, fetcher = fetch }) {
  const say = (code, o) => new Response(JSON.stringify(o), { status: code, headers: { 'Content-Type': 'application/json' } });
  const url = env('SUPABASE_URL'); let key = ''; try { const l = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); key = l.default || Object.values(l)[0] || ''; } catch { /* older projects have one key */ } key ||= env('SUPABASE_SERVICE_ROLE_KEY');
  const api = async (path, { method = 'GET', body, prefer } = {}) => {
    const r = await fetcher(`${url}/rest/v1${path}`, { method, headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}), 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const t = await r.text(); if (!r.ok) throw new Error(`database ${r.status} on ${path.split('?')[0]}`); return t ? JSON.parse(t) : null;
  };
  try {
    let [k] = await api('/push_keys?select=*'); if (!k || req.headers.get('x-planner-key') !== k.secret) return say(401, { error: 'Not allowed' });
    // The first run makes the sending key. It never leaves this project.
    if (!k.pub) { await api('/push_keys?pub=is.null', { method: 'PATCH', body: await newKeys() }); [k] = await api('/push_keys?select=*'); }
    return say(200, await tick({ api, keys: k, contact: url, post: async (u, o) => { const r = await fetcher(u, { ...o, signal: AbortSignal.timeout(10000) }); await r.body?.cancel(); return r.status; } }));
  } catch (e) { console.error(e.message); return say(500, { error: 'Could not run' }); }
}
