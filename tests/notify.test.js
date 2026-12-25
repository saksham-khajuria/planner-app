import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as wc } from 'node:crypto';
import * as R from '../js/remind.js';
import { blank, tidy } from '../js/state.js';
import { runLog, instructions } from '../js/logger.js';
import { seal, from64, to64, newKeys, signedBy } from '../tools/notify/webpush.js';
import { tick, serve, pushHost } from '../tools/notify/server.js';
import { built } from '../tools/notify/build.js';

const eq = assert.deepEqual, D = '2026-12-24', T = '2026-12-25', at = (d, t) => Date.parse(`${d}T${t}Z`) / 6e4;
const life = S => S.tabs.find(t => t.id === 'life').blocks.find(b => b.title === 'Admin').id;
const make = (...l) => { const S = blank(); for (const x of l) S.items.push({ id: x.title, kind: 'todo', block: life(S), due: '', pri: 0, done: '', note: '', ...x }); return tidy(S); };
const texts = (S, d, t, since) => R.dueNow(S, at(d, t), since).send.map(r => r.text(at(d, t))).filter(Boolean).map(x => `${x.title} / ${x.body}`);

test('morning summary: times first, then what is due; nothing to say means nothing is sent', () => {
  const S = make({ title: 'Bill', due: D }, { title: 'Dentist', plan: D, at: '15:00' }, { title: 'Later', due: T }, { title: 'Someday' });
  eq(texts(S, D, '08:00'), ['Today: 2 things / 3:00 PM Dentist\nBill']); eq(texts(S, D, '07:59'), []); eq(texts(S, D, '10:01'), []); eq(texts(make({ title: 'Someday' }), D, '08:00'), []);
  eq(texts(S, D, '08:30', at(D, '08:20')), []); // turned on after it was due
  S.settings.notify.sum = false; eq(texts(S, D, '08:00'), []);
});
test('nudges come every few hours, only while something is open, and never at night', () => {
  const S = make({ title: 'Bill', due: D }, { title: 'Call', due: D }, { title: 'Dinner', plan: D, at: '19:00' }); eq(texts(S, D, '12:00'), ['Next: Bill / and 1 more open today']); eq(texts(S, D, '14:00'), []); eq(texts(S, D, '20:00'), ['Next: Dinner / and 2 more open today']); eq(texts(S, '2026-12-24', '23:59'), []);
  S.items[0].done = D; eq(texts(S, D, '12:00'), ['Next: Call / The last one for today']); S.items[1].done = D; eq(texts(S, D, '12:00'), []); S.settings.notify.gap = 0; eq(texts(S, D, '20:00'), []);
  const n = make({ title: 'Bill', due: D }); eq(R.remindersOn(n, D).map(r => R.wallTime(r.at)), ['08:00', '12:00', '16:00', '20:00']); eq(texts(n, T, '12:00'), ['Next: Bill / The last one for today']); // overdue still counts
});
test('something with a time: before it and at it, once each, and not when it is done', () => {
  const S = make({ title: 'Dentist', plan: D, at: '15:00' }), e = { id: 'ev', kind: 'event', title: 'Flight', date: T, time: '00:03', cat: 'personal', done: '', note: '' };
  eq(texts(S, D, '14:55'), ['Dentist / In 5 minutes, at 3:00 PM']); eq(texts(S, D, '14:57'), ['Dentist / In 3 minutes, at 3:00 PM']); eq(texts(S, D, '15:00'), ['Dentist / Now, 3:00 PM']); eq(texts(S, D, '15:05'), []);
  S.items.push(e); eq(texts(tidy(S), D, '23:58'), ['Flight / In 5 minutes, at 12:03 AM']); S.items[0].done = D; eq(texts(S, D, '15:00'), []);
  S.settings.notify.lead = 0; eq(texts(S, D, '23:58'), []); eq(R.dueNow(S, at(D, '21:00')).next, at(T, '00:03'));
  S.template = [{ id: 's', time: '09:00', title: 'Plan the day' }]; eq(texts(S, D, '09:00'), ['Plan the day / Now, 9:00 AM']);
});
test('clocks: time zones, and the days they change', () => {
  const Z = 'America/Chicago'; eq(R.wallNow(Z, Date.parse('2026-12-24T14:00Z')), at(D, '08:00')); eq(R.wallToMs(Z, at(D, '08:00')), Date.parse('2026-12-24T14:00Z')); eq(R.wallToMs('Asia/Kolkata', at(D, '08:00')), Date.parse('2026-12-24T02:30Z'));
  for (const d of ['2027-03-14', '2027-11-07']) eq(R.wallNow(Z, R.wallToMs(Z, at(d, '08:00'))), at(d, '08:00')); eq(R.wallNow('Nowhere/Land', 0), 0);
});
test('settings are kept, repaired, and can be changed by the logger', () => {
  eq(blank().settings.notify, R.NOTIFY); eq(R.tidyNotify({ am: 'x', gap: 5, lead: 0, sum: false }), { ...R.NOTIFY, lead: 0, sum: false });
  let S = blank(); for (const l of ['notify | morning | 7:30 AM', 'notify | nudge | 3 hours', 'notify | evening | 9:00 PM', 'notify | before | 15']) { const r = runLog(l, S, D); eq(r.results.map(x => x.ok), [true], l); eq(runLog(l, r.state, D).state, r.state); S = r.state; }
  eq(tidy(S).settings.notify, { sum: true, am: '07:30', pm: '21:00', gap: 3, lead: 15 }); eq(runLog('notify | nudge | off\nnotify | morning | off', S, D).state.settings.notify, { sum: false, am: '07:30', pm: '21:00', gap: 0, lead: 15 });
  eq(runLog('notify | nudge | 5\nnotify | morning | soon\nnotify | x | 1', S, D).results.map(x => x.ok), [false, false, false]); assert.ok(instructions(S, D).includes('notify | nudge | 4'));
});
test('messages are sealed as in the published example, and signed with the key the device knows', async () => {
  const jwk = (x, d) => { const p = from64(x); return { kty: 'EC', crv: 'P-256', x: to64(p.slice(1, 33)), y: to64(p.slice(33)), ...(d ? { d } : {}), ext: true }; }, pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', ec = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = { publicKey: await wc.subtle.importKey('jwk', jwk(pub), ec, true, []), privateKey: await wc.subtle.importKey('jwk', jwk(pub, 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), ec, true, ['deriveBits']) };
  const out = await seal('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { pair, salt: from64('DGv6ra1nlYgDCS1FRnbzlw') });
  eq(to64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  const k = await newKeys(), [, h, b, s] = /t=([^.]+)\.([^.]+)\.([^,]+), k=/.exec(await signedBy(k, 'https://web.push.apple.com/abc', 'https://x.example', 0)), v = await wc.subtle.importKey('raw', from64(k.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await wc.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, v, from64(s), new TextEncoder().encode(`${h}.${b}`))); eq(JSON.parse(atob(b)).aud, 'https://web.push.apple.com');
});
test('the sender: once per message, retries when the service is down, forgets devices that are gone', async () => {
  const S = make({ title: 'Dentist', plan: D, at: '15:00' }), keys = await newKeys(), dev = { p256dh: (await newKeys()).pub, auth: to64(new Uint8Array(16)), tz: 'UTC', user_id: 'u', created_at: '2026-12-01T00:00Z' }, ms = Date.parse(`${D}T15:00:20Z`);
  const db = { d: [{ ...dev, id: 'a', endpoint: 'https://web.push.apple.com/a' }, { ...dev, id: 'b', endpoint: 'https://fcm.googleapis.com/b' }, { ...dev, id: 'c', endpoint: 'https://evil.example/c' }], sent: new Set() }, codes = { a: 201, b: 503 }, got = [];
  const api = async (p, { method = 'GET', body } = {}) => {
    const id = /id=eq\.(\w)/.exec(p)?.[1]; if (p.startsWith('/planner')) return [{ rev: 7, data: S }];
    if (p.startsWith('/push_sent')) { if (method === 'POST') return body.filter(r => !db.sent.has(r.device_id + r.key) && db.sent.add(r.device_id + r.key)); if (id) db.sent.delete(id + decodeURIComponent(/key=eq\.(.*)/.exec(p)[1])); return null; }
    if (method === 'GET') return structuredClone(db.d); if (method === 'DELETE') db.d = db.d.filter(x => x.id !== id); else Object.assign(db.d.find(x => x.id === id), body); return null;
  };
  const go = now => tick({ api, keys, contact: 'https://x.example', now, post: async u => { got.push(u.at(-1)); return codes[u.at(-1)]; } });
  eq(await go(ms), { sent: 1, gone: 1, failed: 1 }); eq(got, ['a', 'b']); eq(db.d.map(x => x.id), ['a', 'b']); eq(db.d[0].seen_rev, 7); eq(db.d[1].next_at, new Date(ms + 6e4).toISOString()); eq(db.d[0].next_at, `${D}T16:00:00.000Z`);
  codes.b = 201; eq((await go(ms + 6e4)).sent, 1); eq((await go(ms + 12e4)).sent, 0); codes.a = 410; db.d[0].test_at = `${D}T15:03:00Z`; eq((await go(ms + 18e4)).gone, 1); eq(db.d.map(x => x.id), ['b']);
  eq([pushHost('https://web.push.apple.com/x'), pushHost('https://wns2-by3p.notify.windows.com/x'), pushHost('https://updates.push.services.mozilla.com/x'), pushHost('https://push.apple.com.evil.example/'), pushHost('http://web.push.apple.com/'), pushHost('https://evilpush.apple.com.co/')], [true, true, true, false, false, false]);
  db.d = [{ ...dev, id: 'n', endpoint: 'https://fcm.googleapis.com/n', created_at: `${D}T15:10:00Z`, test_at: `${D}T15:10:00Z` }]; codes.n = 410; const n = Date.parse(`${D}T15:10:02Z`); await go(n); eq([db.d.length, db.d[0].tested_at], [1, undefined]); codes.n = 201; eq((await go(n + 6e4)).sent, 1); eq((await go(n + 12e4)).sent, 0); codes.n = 410; db.d[0].test_at = `${D}T15:30:00Z`; await go(n + 1200e3); eq(db.d, []); // a brand new sign-up gets some time
  const r = await serve(new Request('https://x.example', { headers: { 'x-planner-key': 'wrong' } }), { env: () => 'https://x.example', fetcher: async () => new Response('[{"secret":"right"}]') }); eq(r.status, 401);
});
test('the file for Supabase is current and holds no secret (run: npm run stamp)', () => { const b = built(); assert.equal(b.now, b.next); assert.equal(b.sql, b.sqlNext); assert.ok(!/sb_secret_\w|eyJ[A-Za-z0-9]{10}/.test(b.now + b.sql)); assert.ok(!/^(import|export) /m.test(b.now)); });
