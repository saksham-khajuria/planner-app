import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, tidy } from '../js/state.js';
import { merge, join, shared, same } from '../js/merge.js';
import { createSync } from '../js/sync.js';
import { today, uid, settleTimer } from '../js/logic.js';

const eq = assert.deepEqual, now = today();
const todo = (id, o = {}) => ({ id, kind: 'todo', title: id, block: '', due: '', pri: 0, done: '', note: '', top: '', topAt: 0, ...o });
// jsonb hands objects back with their keys in another order.
const jsonb = v => (Array.isArray(v) ? v.map(jsonb) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().reverse().map(k => [k, jsonb(v[k])])) : v);

function server() {
  const db = { row: null, writes: 0, down: false, tokens: new Set(), refresh: new Set(), before: null, loseReply: false };
  const reply = (code, data) => ({ ok: code < 300, status: code, json: async () => data });
  const grant = () => { const a = uid(), r = uid(); db.tokens.add(a); db.refresh.add(r); return reply(200, { access_token: a, refresh_token: r, expires_in: 3600, user: { id: 'u1', email: 'me@example.com' } }); };
  db.fetch = async (url, o) => {
    if (db.down) throw new TypeError('no network');
    const u = new URL(url), body = o.body && JSON.parse(o.body);
    if (u.pathname.endsWith('/token')) { if (u.searchParams.get('grant_type') === 'password') return body.password === 'right' ? grant() : reply(400, { msg: 'Invalid login credentials' }); return db.refresh.delete(body.refresh_token) ? grant() : reply(400, {}); }
    if (u.pathname.endsWith('/logout')) return reply(204, null);
    if (!db.tokens.has(o.headers.Authorization?.slice(7))) return reply(401, {});
    if (o.method === 'GET') return reply(200, db.row ? [u.searchParams.get('select') === 'rev' ? { rev: db.row.rev } : jsonb(db.row)] : []);
    const hook = db.before; db.before = null; await hook?.();
    if (o.method === 'POST') { if (db.row) return reply(409, {}); db.row = { rev: body.rev, data: body.data }; db.writes++; return reply(201, null); }
    if (!db.row || String(db.row.rev) !== u.searchParams.get('rev').slice(3)) return reply(200, []);
    db.row = { rev: body.rev, data: body.data }; db.writes++; if (db.loseReply) { db.loseReply = false; throw new TypeError('lost'); } return reply(200, [{ rev: body.rev }]);
  };
  return db;
}
function device(db, S = blank()) {
  const d = { S, cloud: null, session: null, busy: false, copies: 0, time: Date.now() };
  d.sync = createSync({ url: 'https://x.test', key: 'k', today, fetcher: db.fetch, clock: () => d.time, busy: () => d.busy, store: {
    state: () => d.S, cloud: () => d.cloud, setCloud: async c => { d.cloud = c; }, apply: async (n, c) => { d.S = { ...tidy(structuredClone(n)), rev: d.S.rev + 1 }; d.cloud = c; }, keepCopy: async () => { d.copies++; }, getSession: async () => d.session, setSession: async s => { d.session = s; } } });
  d.in = () => d.sync.signIn('me@example.com', 'right'); d.go = () => d.sync.sync(); d.ids = () => d.S.items.map(x => x.id).sort();
  return d;
}
async function pair(...items) { const db = server(), S = blank(); S.items.push(...items); const a = device(db, S), b = device(db); eq(await a.in(), 'ok'); eq(await b.in(), 'ok'); return { db, a, b }; }

test('the first device uploads, an empty second one receives everything, and then nothing more is sent', async () => {
  const { db, a, b } = await pair(todo('one'), todo('two')); eq(b.ids(), ['one', 'two']); eq(b.copies, 0);
  assert.ok(same(shared(a.S), shared(b.S))); await a.go(); await b.go(); await a.go(); eq(db.writes, 1);
});
test('changes to different things on both devices all survive', async () => {
  const { a, b } = await pair(todo('one'), todo('two'), todo('three'));
  a.S.items[0].title = 'edited on phone'; a.S.items.push(todo('phone')); a.S.items[1].note = 'from phone';
  b.S.items = b.S.items.filter(x => x.id !== 'three'); b.S.items.push(todo('laptop')); b.S.items.find(x => x.id === 'two').done = now;
  await a.go(); await b.go(); await a.go();
  eq(a.ids(), ['laptop', 'one', 'phone', 'two']); eq(b.ids(), a.ids()); assert.ok(same(shared(a.S), shared(b.S)));
  const two = a.S.items.find(x => x.id === 'two'); eq([two.note, two.done], ['from phone', now]); eq(b.S.items.find(x => x.id === 'one').title, 'edited on phone');
});
test('the same field on both: the later sync wins; an edit beats a deletion', async () => {
  const { a, b } = await pair(todo('one'), todo('two'));
  a.S.items[0].title = 'A'; b.S.items[0].title = 'B'; a.S.items.pop(); b.S.items[1].title = 'still needed';
  await a.go(); await b.go(); await a.go(); eq(a.S.items.map(x => x.title).sort(), ['B', 'still needed']);
});
test('a write that lands in between is joined, not overwritten', async () => {
  const { db, a, b } = await pair(todo('one')); a.S.items.push(todo('a')); b.S.items.push(todo('b'));
  db.before = () => b.go(); await a.go(); await b.go(); eq(a.ids(), ['a', 'b', 'one']); eq(b.ids(), a.ids());
});
test('a change made while a save is on its way is sent next, not lost', async () => {
  const { db, a, b } = await pair(todo('one')); a.S.items.push(todo('a')); db.before = () => { a.S.items.push(todo('late')); };
  await a.go(); await a.go(); await b.go(); eq(b.ids(), ['a', 'late', 'one']);
});
test('offline work is kept and joined later, and a lost reply does no harm', async () => {
  const { db, a, b } = await pair(todo('one')); db.down = true; a.S.items.push(todo('a')); eq(await a.go(), 'offline'); db.down = false;
  b.S.items.push(todo('b')); await b.go(); db.loseReply = true; eq(await a.go(), 'offline'); a.S.items = a.S.items.filter(x => x.id !== 'one'); eq(await a.go(), 'ok'); await b.go(); eq(b.ids(), ['a', 'b']);
});
test('nothing is replaced while a dialog is open', async () => {
  const { a, b } = await pair(todo('one')); a.S.items.push(todo('a')); await a.go(); b.busy = true; const was = b.S; eq(await b.go(), 'later'); assert.equal(b.S, was); b.busy = false; eq(await b.go(), 'ok'); eq(b.ids(), ['a', 'one']);
});
test('two devices that both have data ask first, and keep a safety copy', async () => {
  for (const cloud of [true, false]) {
    const db = server(), S = blank(), T = blank(); S.items.push(todo('phone')); T.items.push(todo('laptop')); const a = device(db, S), b = device(db, T);
    await a.in(); eq(await b.in(), 'choose'); eq(b.ids(), ['laptop']); eq(db.row.data.items.map(x => x.id), ['phone']);
    eq(await b.sync.choose(cloud), 'ok'); await a.go(); eq(b.copies, 1); eq([a.ids(), b.ids()], cloud ? [['phone'], ['phone']] : [['laptop'], ['laptop']]);
  }
});
test('sign-in: a wrong password is refused, keys renew, and an ended session keeps the data', async () => {
  const db = server(), a = device(db); await assert.rejects(a.sync.signIn('me@example.com', 'wrong'), { kind: 'password' }); eq(a.session, null);
  await a.in(); const first = a.session.access; a.time += 36e5; eq(await a.go(), 'ok'); assert.notEqual(a.session.access, first);
  db.tokens.clear(); eq(await a.go(), 'ok'); db.tokens.clear(); db.refresh.clear(); a.S.items.push(todo('x')); eq(await a.go(), 'signin'); eq(a.ids(), ['x']); eq(await a.in(), 'ok'); eq(db.row.data.items.length, 1);
});
test('a copy from a newer version is left alone, and an older cloud copy does not undo this device', async () => {
  const { db, a } = await pair(todo('one'), todo('two')); const old = structuredClone(db.row); a.S.items.push(todo('three')); await a.go(); old.data.items.pop(); old.rev = 1; db.row = old; eq(await a.go(), 'ok'); eq(a.ids(), ['one', 'three', 'two']); eq(db.row.data.items.length, 3);
  db.row = { rev: 9, data: { ...db.row.data, v: 999 } }; const w = db.writes; eq(await a.go(), 'update'); eq(db.writes, w);
});
test('one tick, one timer and one block each, even when both devices record them', async () => {
  const { a, b } = await pair({ id: 'gym', kind: 'rhythm', title: 'Gym', block: '', per: 'any', n: 1, from: '' }); const end = Date.now() - 1000;
  for (const [d, mins] of [[a, 30], [b, 45]]) { d.S.entries.push({ id: uid(), kind: 'did', itemId: 'gym', date: now, note: '', mins }); d.S.timer = { st: 'run', mins: 25, left: 0, end }; settleTimer(d.S, Date.now()); d.S.tabs.find(t => t.id === 'life').blocks.push({ id: uid(), type: 'coming', title: 'Coming up', today: false }); }
  await a.go(); await b.go(); await a.go(); eq(a.S.entries.map(e => [e.kind, e.mins]).sort(), [['did', 45], ['session', 25]]); eq(a.S.tabs.find(t => t.id === 'life').blocks.filter(x => x.type === 'coming').length, 1); assert.ok(same(shared(a.S), shared(b.S)));
});
test('a new order is kept, along with what the other side added', () => {
  const l = s => [...s].map(id => ({ id })), ids = r => r.map(x => x.id).join(''); eq(ids(merge(l('abc'), l('cab'), l('abcd'))), 'cabd'); eq(ids(merge(l('abc'), l('abcx'), l('cba'))), 'cbax');
});
test('undo after another device synced takes back only this change', () => {
  const before = blank(); before.items.push(todo('one'), todo('two')); const after = structuredClone(before); after.items.shift(); const current = structuredClone(after); current.items.push(todo('other'));
  eq(merge(after, before, current).items.map(x => x.id).sort(), ['one', 'other', 'two']);
});
test('joining works on a real shape with days, scores and money', () => {
  const base = blank(); base.days[now] = { score: [{ name: 'Work', color: 'amber', done: 0, all: 1 }] }; const b = shared(base), m = structuredClone(b), t = structuredClone(b);
  m.days[now].schedule = [{ id: 'm', time: '09:00', title: 'M', done: false }]; t.days[now].schedule = [{ id: 't', time: '10:00', title: 'T', done: true }]; m.settings.currency = 'INR';
  const o = join(b, m, t, now); eq(o.days[now].schedule.map(x => x.id).sort(), ['m', 't']); eq(o.settings.currency, 'INR'); assert.ok(o.days[now].score);
});
