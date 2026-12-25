// Notifications on this device: turning them on, the settings, and keeping the sign-up alive. When they come is in js/remind.js.
import { S } from './db.js';
import { html, A, $, show, edit, close, commit, toast, icon, flush } from './ui.js';
import { api, signedIn, onLeave, canSync } from './cloud.js';
import { tidyNotify, GAPS, LEADS } from './remind.js';

const MARK = 'planner-push', mark = () => { try { return JSON.parse(localStorage.getItem(MARK)); } catch { return null; } };
const setMark = v => { try { if (v) localStorage.setItem(MARK, JSON.stringify(v)); else localStorage.removeItem(MARK); } catch { /* checked again next time */ } };
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const phone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const on = () => able() && Notification.permission === 'granted' && !!mark();
export const pushText = () => (on() ? 'On for this device' : 'Off for this device');

const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no worker')), 8000))]);
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const same = (a, b) => !!a && a.byteLength === b.length && new Uint8Array(a).every((n, i) => n === b[i]);
const row = e => `/push_devices?endpoint=eq.${encodeURIComponent(e)}`;
let key = ''; // the public half of the sending key
const getKey = async () => (key ||= (await api('/rpc/push_key', { method: 'POST', body: {} })).data || '');

async function signUp(more = {}) {
  const m = (await worker()).pushManager, k = bytes(await getKey()); let sub = await m.getSubscription();
  if (sub && !same(sub.options?.applicationServerKey, k)) { await sub.unsubscribe(); sub = null; }
  sub ||= await m.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  const j = sub.toJSON(), old = mark(), next = { endpoint: j.endpoint, tz: zone(), hide: !!old?.hide };
  if (old && old.endpoint !== j.endpoint) await api(row(old.endpoint), { method: 'DELETE' });
  await api('/push_devices?on_conflict=endpoint', { method: 'POST', body: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, tz: next.tz, hide: next.hide, ...more }, prefer: 'resolution=merge-duplicates,return=minimal' });
  setMark(next);
}
// A phone can drop its sign-up, and people travel. Checked when the app opens.
export async function keepPush() {
  if (!canSync || !signedIn() || !on()) return;
  const m = mark(), sub = await (await worker()).pushManager.getSubscription();
  if (sub?.endpoint === m.endpoint && m.tz === zone() && (await api(`${row(m.endpoint)}&select=id`)).data?.length) return;
  await signUp();
}
async function leave() {
  const m = mark(); setMark(null); if (!m) return;
  await api(row(m.endpoint), { method: 'DELETE' }).catch(() => {}); // the next message finds nobody and removes it anyway
  try { await (await (await worker()).pushManager.getSubscription())?.unsubscribe(); } catch { /* already gone */ }
}
onLeave(leave);

const say = (text, button = '') => show('Notifications', html`<p>${text}</p>${button ? html`<div class="fa">${button}</div>` : ''}`);
const SETUP = 'The sender in Supabase is not set up yet, or is still starting. Try again in a minute.';
A.notify = async () => {
  if (on() && signedIn()) return settings();
  if (!able()) return say(phone() ? 'On iPhone, notifications work only in the Home Screen app. In Safari, tap Share, then Add to Home Screen, and open Planner from its icon.' : 'This browser cannot show notifications.');
  if (!signedIn()) return say('Notifications are sent from your synced planner, so sign in first.', html`<button class="btn p" data-a="sync">Sign in</button>`);
  if (Notification.permission === 'denied') return say(phone() ? 'Notifications are blocked for Planner. Turn them on in the iPhone Settings app, under Notifications, then Planner.' : 'Notifications are blocked for this page. Allow them in the browser’s site settings, then come back.');
  say('A summary in the morning, a nudge while things are still open, and a reminder before anything with a time.', html`<button class="btn p" data-a="pushOn" id="pushon" disabled>Turn on</button>`);
  // The key is fetched first, so the tap leads straight to the phone's own question.
  try { if (!await getKey()) throw 0; if ($('#pushon')) $('#pushon').disabled = false; } catch (e) { if ($('#pushon')) say(e?.kind === 'offline' ? 'You are offline. Try again when you are connected.' : SETUP, html`<button class="btn" data-a="notify">Try again</button>`); }
};
A.pushOn = async () => {
  const b = $('#pushon'); if (b) b.disabled = true;
  try {
    if (await Notification.requestPermission() !== 'granted') return A.notify();
    if (b) b.textContent = 'Turning on…'; await signUp({ test_at: new Date().toISOString() }); settings(); toast('On. A first one is on its way.');
  } catch (e) { console.error(e); say('That did not work. Check your connection and try again.', html`<button class="btn" data-a="notify">Try again</button>`); }
};
A.pushTest = async () => { try { flush(); await signUp({ test_at: new Date().toISOString() }); toast('Sent. It should arrive in a few seconds.'); } catch { toast('Could not send it. Check your connection.'); } };
A.pushOff = async () => { close(); await leave(); toast('Notifications are off on this device.'); };
function settings() {
  const c = tidyNotify(S.settings.notify), min = n => (n === 60 ? '1 hour' : `${n} min`);
  edit('Notifications', [{ name: 'sum', label: 'Morning summary', type: 'check', value: c.sum }, { name: 'am', label: 'Day starts at', type: 'time', value: c.am },
    { name: 'gap', label: 'Nudge while things are open', type: 'select', value: c.gap, options: GAPS.map(n => [n, n ? `Every ${n} hours` : 'Never']) }, { name: 'pm', label: 'No nudges after', type: 'time', value: c.pm },
    { name: 'lead', label: 'Things with a time', type: 'select', value: c.lead, options: LEADS.map(n => [n, n ? `${min(n)} before and on time` : 'Only at the time']) }, { name: 'hide', label: 'Hide details on this device’s lock screen', type: 'check', value: !!mark()?.hide }], v => {
    const was = tidyNotify(S.settings.notify), next = tidyNotify({ sum: !!v.sum, am: v.am?.slice(0, 5) || was.am, pm: v.pm?.slice(0, 5) || was.pm, gap: +v.gap, lead: +v.lead });
    if (JSON.stringify(next) !== JSON.stringify(was)) { S.settings.notify = next; commit(); }
    const m = mark(); if (m && !!v.hide !== !!m.hide) { setMark({ ...m, hide: !!v.hide }); api(row(m.endpoint), { method: 'PATCH', body: { hide: !!v.hide } }).catch(() => { setMark(m); toast('Hiding details was not saved. Check your connection.'); }); }
  }, { extra: html`<div class="add" style="flex-wrap:wrap;margin-top:14px"><button type="button" class="btn" data-a="pushTest">Send a test</button><button type="button" class="btn d" data-a="pushOff">Turn off</button></div>` });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mark() && mark().tz !== zone()) keepPush().catch(() => {}); });
