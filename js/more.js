// Logger, Manual, Backup and Settings.
import { S, replace, keepCopy, exportText } from './db.js';
import { html, A, F, $, show, close, ask, commit, since, toast, undoable, render, ui, ib, fields, md, plural } from './ui.js';
import { scene } from './climb.js';
import { LOOKS, theme } from './looks.js';
import { runLog, instructions, isInstructions } from './logger.js';
import { today, diff, revert, daysBetween } from './logic.js';
import { tidy } from './state.js';
import { RELEASE } from './version.js';
import { canSync, synced, syncText } from './cloud.js';
import { pushText } from './push.js';

/* logger */
const results = r => html`<ul class="res">${r.map(x => html`<li><span class="${x.ok ? '' : 'bad'}" aria-label="${x.ok ? 'OK' : 'Problem'}">${x.ok ? '✓' : '!'}</span><span class="${x.ok ? '' : 'bad'}">${x.msg}${x.ok ? '' : html`<small>${x.line}</small>`}</span></li>`)}</ul>`;
let draft = '';
// Opens the person's own Apple shortcut, which starts a voice chat with Claude. The name must match the shortcut's exactly.
const SHORTCUT = 'talk to claude', iPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
A.logger = () => {
  show('Logger', html`<p class="mut sm">One thing per line. Start with Work, Life or an activity.</p><div class="chips" style="margin-top:10px">${iPhone ? html`<a class="chip" style="color:inherit;text-decoration:none" href="shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}">Talk to Claude</a>` : ''}<button class="chip go" data-a="logPaste">Paste and run</button></div><textarea class="fi" id="logbox" style="margin-top:10px;font-family:ui-monospace,Menlo,monospace;font-size:16px" aria-label="Commands" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="- [ ] Work - Fix login - Due: Dec 28, 2026">${'\n' + draft}</textarea><div id="logout"></div>
    <div class="fa stick">${S.undo ? html`<button class="btn d" data-a="logUndo">Undo last run</button>` : ''}<button class="btn" data-a="logCopy">Copy AI instructions</button><button class="btn p" data-a="logRun" id="logrun" disabled>Run</button></div>`);
  $('#logbox').oninput = preview; preview();
};
function preview() {
  draft = $('#logbox').value; const r = runLog(draft, S).results, n = r.filter(x => x.ok).length;
  const lost = r.filter(x => x.where).length;
  $('#logout').innerHTML = r.length ? html`${lost ? html`<div class="ask"><p class="sm">${plural(lost, 'line')} ${lost === 1 ? 'does' : 'do'} not say where to go. Put ${lost === 1 ? 'it' : 'them'} in:</p><div class="chips" style="margin-top:8px">${['Work', 'Life'].map(w => html`<button class="chip" data-a="logTo" data-x="${w}">${w}</button>`)}</div></div>` : ''}<p class="lab" style="margin-top:12px">Preview</p>${results(r)}` : '';
  $('#logrun').disabled = !n; $('#logrun').textContent = n ? `Run ${plural(n, 'line')}` : 'Run';
}
A.logTo = place => { // put the name in front of the lines that had none
  const at = new Set(runLog(draft, S).results.filter(x => x.where).map(x => x.at));
  $('#logbox').value = draft.split(/\r?\n/).map((l, i) => (at.has(i) ? l.trim().replace(/^((?:[-*•]\s+)?(?:\[[^\]]?\]\s*)?)/, (_, box) => `${box}${place} - `) : l)).join('\n'); preview();
};
// One tap: what was copied is run straight away, with Undo in the message. Whatever cannot run waits in the box.
let ran = '';
A.logPaste = async () => {
  const say = t => { const o = $('#logout'); if (!o) return; o.querySelector('.said')?.remove(); o.insertAdjacentHTML('afterbegin', String(html`<p class="notice said" role="status" style="margin-top:12px">${t}</p>`)); };
  let t = ''; try { t = (await navigator.clipboard.readText()).trim(); } catch { return say('Could not read what you copied. Press and hold in the box, then choose Paste.'); }
  const box = $('#logbox'); if (!box) return; // closed in the meantime
  if (!t) return say('Nothing copied yet.');
  if (isInstructions(t)) return say('Those are the AI instructions. Copy the lines from Claude first.');
  const r = runLog(t, S), ok = r.results.filter(x => x.ok), keep = m => { box.value = [box.value.trim(), t].filter((x, i, l) => x && l.indexOf(x) === i).join('\n'); preview(); say(m); };
  if (!ok.length) return keep('None of this could run. See below.');
  if (t === ran) return keep('You ran exactly this a moment ago. Tap Run to do it again.');
  ran = t; const bad = r.results.length - ok.length; r.state.undo = { ...diff(S, r.state), dates: r.dates };
  close(); undoable(ok.length === 1 ? ok[0].msg : `${plural(ok.length, 'line')} logged`, () => replace(r.state), r.dates.length ? since(r.dates.toSorted()[0]) : []);
  if (bad) { draft = r.results.filter(x => !x.ok).map(x => x.keep).join('\n'); A.logger(); say(`${plural(ok.length, 'line')} logged. ${plural(bad, 'line')} could not run: fix ${bad === 1 ? 'it' : 'them'} here.`); }
};
A.logRun = () => {
  const r = runLog($('#logbox').value, S), bad = r.results.filter(x => !x.ok); if (bad.length === r.results.length) return;
  r.state.undo = { ...diff(S, r.state), dates: r.dates }; replace(r.state); commit(...(r.dates.length ? since(r.dates.toSorted()[0]) : []));
  draft = bad.map(x => x.keep).join('\n');
  show('Logged', html`${results(r.results)}${bad.length ? html`<p class="mut sm" style="margin-top:10px">${plural(bad.length, 'line')} not logged. Kept in the box so you can fix ${bad.length === 1 ? 'it' : 'them'}.</p>` : ''}<div class="fa"><button class="btn" data-a="logUndo">Undo</button>${bad.length ? html`<button class="btn" data-a="logger">Fix</button>` : ''}<button class="btn p" data-a="close">Done</button></div>`);
};
A.logUndo = () => { const u = S.undo; if (!u) return; revert(S, u); S.undo = null; close(); commit(...(u.dates?.length ? since(u.dates.toSorted()[0]) : [])); toast('Last run undone'); };
A.logCopy = async () => { const t = instructions(S); try { await navigator.clipboard.writeText(t); toast('Copied. Paste it at the start of a chat with Claude or any AI.'); } catch { show('AI instructions', html`<p class="mut sm">Select all and copy.</p><textarea class="fi" style="height:50dvh" readonly>${'\n' + t}</textarea>`); } };

/* menu */
const fade = go => {
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(go); else go(); // a soft fade between the two
};
A.theme = () => fade(() => { plannerTheme.set(!plannerTheme.dark); $('#dlg [data-a=theme]')?.setAttribute('aria-checked', plannerTheme.dark); });
const darkRow = () => html`<button class="opt swt" role="switch" data-a="theme" aria-checked="${plannerTheme.dark}"><span>Dark mode<small>Easier on the eyes at night</small></span><span class="knob" aria-hidden="true"></span></button>`;
const now = () => (theme() ? document.documentElement.dataset.theme : 'climb');
A.looks = () => show('Theme', html`<div class="looks">${[['climb', 'Sisyphus', 'One boulder, one hill a day. Light or dark.', scene(40, ['coral', 'amber', 'plum'], 'dusk')], ...Object.entries(LOOKS).map(([k, l]) => [k, l.name, l.about, l.banner('own0', `k${k}`)])].map(([k, name, about, art]) => html`<button class="look" data-a="look" data-x="${k}" aria-pressed="${k === (now())}"><span class="pic">${art}</span><b>${name}</b><small>${about}</small></button>`)}</div>${theme() ? '' : darkRow()}<p class="mut sm" style="margin-top:12px">Saved on this device only.</p>`);
A.look = k => { if (k !== now()) fade(() => { plannerTheme.look(k); render(); A.looks(); }); };
A.menu = () => show('Menu', html`<button class="opt" data-a="looks">Theme<small>${theme()?.name || 'Sisyphus'}</small></button>${theme() ? '' : darkRow()}${plannerView.room ? html`<button class="opt swt" role="switch" data-a="view" aria-checked="${plannerView.wide}"><span>Laptop view<small>Sidebar and two columns</small></span><span class="knob" aria-hidden="true"></span></button>` : ''}${canSync ? html`<button class="opt" data-a="sync">Sync<small data-sync>${syncText()}</small></button><button class="opt" data-a="notify">Notifications<small>${pushText()}</small></button>` : ''}${[['manual', 'Manual', S.manual ? 'Your work manual' : 'Not imported yet'], ['backup', 'Backup', S.settings.lastBackup ? `Last export ${md(S.settings.lastBackup)}` : 'Never exported'], ['newTab', 'New tab', 'Add your own tab to the bar'], ['settings', 'Settings', `Currency: ${S.settings.currency}`], ['update', ui.update ? 'Install the update' : 'Check for updates', `This version: ${RELEASE}`], ...(plannerView.wide ? [['keys', 'Keyboard shortcuts', 'N, T, L, 1 to 9 and the arrows']] : [])].map(([a, t, d]) => html`<button class="opt" data-a="${a}">${t}<small>${d}</small></button>`)}`);
A.keys = () => show('Keyboard shortcuts', html`<ul class="keys">${[['N', 'Add something new'], ['L', 'Open the logger'], ['T', 'Go to today'], ['← →', 'Day before, day after'], ['1 – 9', 'Open a tab'], ['Esc', 'Go back, or close']].map(([k, t]) => html`<li class="row"><kbd>${k}</kbd><span class="t">${t}</span></li>`)}</ul>`);
A.settings = () => { show('Settings', html`<form data-f="settings" data-c="settings">${fields([{ name: 'currency', label: 'Currency', type: 'select', value: S.settings.currency, options: [['USD', 'US dollar ($)'], ['INR', 'Indian rupee (₹)'], ['EUR', 'Euro (€)'], ['GBP', 'British pound (£)'], ['CAD', 'Canadian dollar (CA$)']] }])}<p class="mut sm" style="margin-top:10px">This changes the symbol only. Amounts are not converted.</p><div class="fa"><button class="btn p">Done</button></div></form>`); };
F.settings = close;
export const saveSettings = el => { S.settings.currency = el.value; commit(); };

/* backup */
export const backupDue = () => { const last = S.settings.lastBackup || S.started; return S.items.length + S.entries.length > 0 && daysBetween(last, today()) >= (synced() ? 30 : 7) && ui.snooze !== today(); };
A.snooze = () => { ui.snooze = today(); render(); };
A.backup = () => show('Backup', html`<p>${synced() ? 'Your planner is on this device and in the cloud. A deletion syncs too, so export a copy now and then and save it somewhere private:' : 'Your planner exists only on this device. Export it weekly and save the file somewhere private:'} it is not encrypted, and it includes your money entries and manual.</p><p class="mut sm" style="margin-top:8px">${S.settings.lastBackup ? `Last export: ${md(S.settings.lastBackup)}` : 'Never exported'} · ${plural(S.items.length + S.entries.length, 'saved item')}</p><div class="fa"><button class="btn" data-a="pickFile" data-x="backup">Import</button><button class="btn p" data-a="export">Export</button></div>`);
A.export = async () => {
  const name = `planner-backup-${today()}.json`, file = new File([exportText()], name, { type: 'application/json' });
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
  } catch (e) { return toast(e.name === 'AbortError' ? 'Export cancelled' : 'Export failed. Please try again.'); }
  S.settings.lastBackup = today(); close(); commit(); toast('Backup exported');
};
A.pickFile = kind => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = kind === 'backup' ? '.json,application/json' : '.md,.txt,text/plain,text/markdown'; i.id = 'filepick'; i.hidden = true; $('#filepick')?.remove(); document.body.append(i);
  i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; if (f.size > 5e7) return toast('That file is too large.'); (kind === 'backup' ? importBackup : importManual)(await f.text()); };
  i.click();
};
function importBackup(text) {
  let n; try { n = tidy(JSON.parse(text)); } catch (e) { return toast(e instanceof SyntaxError ? 'That file is not a Planner backup.' : e.message); }
  ask('Import this backup?', `It has ${plural(n.tabs.length, 'tab')}, ${plural(n.items.length, 'item')} and ${plural(n.entries.length, 'log entry').replace('entrys', 'entries')}${n.manual ? ', plus your manual' : ''}. It replaces everything in the app now${synced() ? ', on all your devices' : ''}.`, 'Replace', async () => {
    try { await keepCopy(); } catch { return toast('Import stopped: this device could not save a safety copy.'); }
    n.rev = S.rev; replace(n); ui.tab = 'today'; ui.pages = []; ui.sel = today(); commit(); toast('Backup imported');
  });
}

/* manual: a small reader for headings, lists, tables and bold. Tables become cards. */
const bold = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').split(/\*\*(.+?)\*\*/g).map((t, i) => (i % 2 ? html`<b style="font-weight:600;display:inline">${t}</b>` : t));
export function markdown(text) {
  const out = [], L = text.split(/\r?\n/), cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  for (let i = 0; i < L.length; i++) {
    const l = L[i].trim(); let m; if (!l) continue;
    if ((m = /^(#{1,3})\s+(.*)/.exec(l))) out.push([html`<h1>${bold(m[2])}</h1>`, html`<h2>${bold(m[2])}</h2>`, html`<h3>${bold(m[2])}</h3>`][m[1].length - 1]);
    else if (l[0] === '|' && /^\|[\s:|-]+\|?$/.test(L[i + 1]?.trim() || '')) { const h = cells(l); i += 2; for (; L[i]?.trim()[0] === '|'; i++) { const c = cells(L[i]); out.push(html`<div class="mc"><b>${bold(c[0])}</b>${c.slice(1).map((x, k) => html`<p><small>${h[k + 1]}</small>${bold(x)}</p>`)}</div>`); } i--; }
    else if (/^([-*]|\d+\.)\s+/.test(l)) { const num = /^\d/.test(l), it = []; for (; /^([-*]|\d+\.)\s+/.test(L[i]?.trim() || ''); i++) it.push(html`<li>${bold(L[i].trim().replace(/^([-*]|\d+\.)\s+/, ''))}</li>`); i--; out.push(num ? html`<ol>${it}</ol>` : html`<ul>${it}</ul>`); }
    else out.push(html`<p>${bold(l)}</p>`);
  }
  return html`<div class="md">${out}</div>`;
}
A.manual = () => show('Manual', S.manual ? html`${markdown(S.manual.text)}<div class="fa"><button class="btn" data-a="pickFile" data-x="manual">Replace file</button></div>` : html`<p>Import your manual as a text or Markdown file. It is kept with the rest of your planner.</p><div class="fa"><button class="btn p" data-a="pickFile" data-x="manual">Choose file</button></div>`);
function importManual(text) { if (!text.trim() || text.includes('\u0000')) return toast('Choose a text or Markdown file, not a PDF.'); S.manual = { text: text.slice(0, 200000), date: today() }; commit(); A.manual(); }
