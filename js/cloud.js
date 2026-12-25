// The page's side of syncing: when to sync, the Sync screen, and what is said about it.
import { S, cloud, setCloud, applySynced, keepCopy, getSession, setSession, onSaved } from './db.js';
import { html, A, F, $, show, render, toast, ui } from './ui.js';
import { CLOUD } from './config.js';
import { createSync } from './sync.js';
import { today } from './logic.js';

export const canSync = !!(CLOUD.url && CLOUD.key);
const TEXT = { off: ['Not signed in', 'Sign in to use the same planner on your phone and laptop.'], busy: ['Syncing…', ''], ok: ['Synced', 'This device and the cloud have the same planner.'], later: ['Syncing…', ''], choose: ['Choose which planner to keep', ''], signin: ['Sign in again', 'Your sign-in ended. Everything is still saved on this device.'], offline: ['Offline, saved on this device', 'The cloud could not be reached. Your changes are saved here and will sync by themselves.'], update: ['Update the app to sync', 'Your other device uses a newer version. Use Check for updates in the menu.'], error: ['Could not sync', 'Everything is still saved on this device. It will try again.'] };
let sync = null, soon, account = '';
export const syncText = () => TEXT[sync?.status || 'off'][0];
export const signedIn = () => !!account && !['off', 'signin'].includes(sync?.status || 'off');
export const api = (path, o) => sync.api(path, o);
let leaving = async () => {};
export const onLeave = f => { leaving = f; }; // runs while still signed in
export const synced = () => !!cloud && sync?.status !== 'off';

const locked = f => (navigator.locks ? navigator.locks.request('planner-session', f) : f());
export async function startSync() {
  if (!canSync) return;
  sync = createSync({ ...CLOUD, today, lock: locked, busy: () => $('#dlg').open || !!ui.drag, onStatus: s => { for (const e of document.querySelectorAll('[data-sync]')) e.textContent = TEXT[s][0]; if (s === 'choose') setTimeout(choose); if (s === 'signin') render(); if ($('#dlg [data-syncbox]') && !['busy', 'choose'].includes(s)) A.sync(); },
    store: { state: () => S, cloud: () => cloud, setCloud, keepCopy, getSession, setSession: s => { account = s?.email || ''; return setSession(s); }, apply: async (n, c) => { const p = applySynced(n, c); render(); await p; } } });
  account = (await getSession())?.email || '';
  onSaved(() => later(1500));
  $('#dlg').addEventListener('close', () => later(300)); // an open dialog holds changes back
  addEventListener('online', () => later(0));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' && soon) later(0); }); // send before the phone puts the app to sleep
  setInterval(() => { if (document.visibilityState === 'visible') run(); }, 15000);
  ui.askSync = !account && !dismissed(); await run(); render();
}
const run = () => { soon = clearTimeout(soon); if (account && sync.status !== 'choose') return sync.sync(); };
export const later = ms => { if (!sync || !account) return; clearTimeout(soon); soon = setTimeout(run, ms); };

const dismissed = () => { try { return localStorage.getItem('planner-nosync') === '1'; } catch { return false; } };
A.noSync = () => { ui.askSync = false; try { localStorage.setItem('planner-nosync', '1'); } catch { /* asked again next time */ } render(); };
export const syncNotice = () => (!canSync ? '' : sync?.status === 'signin' ? html`<div class="notice"><span>Sign in again to keep syncing.</span><button class="btn" data-a="sync">Sign in</button></div>` : ui.askSync ? html`<div class="notice"><span>Use this planner on your phone and laptop.</span><button class="btn" data-a="sync">Sign in</button><button class="ib" data-a="noSync" aria-label="Not now">✕</button></div>` : '');

const FORM = () => html`<form data-f="signIn"><div class="ff"><label>Email<input class="fi" name="email" type="email" value="${account}" required autocomplete="username" autocapitalize="off"></label><label>Password<input class="fi" name="password" type="password" required autocomplete="current-password"></label></div><p id="syncerr" role="alert" class="sm" style="color:var(--bad);margin-top:8px"></p><div class="fa"><button class="btn p">Sign in</button></div></form>`;
A.sync = () => {
  const s = sync?.status || 'off'; if (s === 'choose') return choose();
  show('Sync', ['off', 'signin'].includes(s) ? html`<p class="mut sm">${TEXT[s][1]}</p>${FORM()}` : html`<div data-syncbox><p>${TEXT[s][0]}</p><p class="mut sm" style="margin-top:4px">${TEXT[s][1]}</p><p class="mut sm" style="margin-top:12px">Signed in as ${account}</p></div><div class="fa"><button class="btn d" data-a="signOut">Sign out</button><button class="btn p" data-a="close">Done</button></div>`);
};
F.signIn = async () => {
  const f = $('#dlg form'), d = new FormData(f), b = f.querySelector('button'), say = t => { if ($('#syncerr')) $('#syncerr').textContent = t; }; // read directly: a password may start or end with a space
  say(''); b.disabled = true; b.textContent = 'Signing in…';
  try {
    await sync.signIn(d.get('email').trim(), d.get('password')); ui.askSync = false; if (sync.status === 'choose') return; // its own screen opens
    $('#dlg').close(); toast(['ok', 'later', 'busy'].includes(sync.status) ? 'Signed in. Your planner now syncs.' : TEXT[sync.status][0]); render();
  } catch (e) { say(e.kind === 'password' ? 'That email and password do not match.' : 'Could not reach the cloud. Check your connection and try again.'); b.disabled = false; b.textContent = 'Sign in'; }
};
A.signOut = async () => { await leaving(); await sync.signOut(); account = ''; $('#dlg').close(); render(); toast('Signed out. Your planner is still on this device.'); };
function choose() {
  show('Which planner should be kept?', html`<p class="mut sm">This device and the cloud both have entries. The one you pick is used on every device. A safety copy of this device is kept first.</p><button class="opt" data-a="syncPick" data-x="cloud">Use the cloud planner<small>Replaces what is on this device</small></button><button class="opt" data-a="syncPick" data-x="here">Use this device's planner<small>Replaces what is in the cloud and on your other devices</small></button>`);
}
A.syncPick = async x => { $('#dlg').close(); await sync.choose(x === 'cloud'); render(); toast(sync.status === 'ok' ? 'Your planner now syncs.' : TEXT[sync.status][0]); };
