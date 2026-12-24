import { S } from '../db.js';
import { html, A, F, $, BLOCKS, card, check, ib, icon, empty, addForm, commit, undoable, edit, item, add, ui, md, col, fmt, short, show, plural } from '../ui.js';
import { bar, bars, ring } from '../charts.js';
import { today, topFor, pct, lastDays, timerLeft, settleTimer, pomosOn, setPomos, weekOf } from '../logic.js';
import { todoList, newTodo } from './todo.js';

BLOCKS.next = { name: 'Next step', desc: 'One line for tomorrow-you', render: b => card(b, html`${S.next ? html`<p class="note" style="font-size:17px">${S.next.text}</p><p class="mut sm">Saved ${S.next.date === today() ? 'today' : md(S.next.date)}</p>` : html`<p class="mut">Before you stop for the day, write the next small step.</p>`}${addForm('next', b.id, S.next ? 'Replace with a new next step' : 'Next: …')}`) };
F.next = v => { if (v.title) { S.next = { text: v.title, date: today() }; commit(); return true; } };

BLOCKS.top3 = { name: 'Top 3', desc: 'Up to three tasks for the day', render: (b, t) => {
  const l = topFor(S, ui.sel);
  return card(b, html`<ol class="top3">${[0, 1, 2].map(i => { const x = l[i]; return x ? html`<li class="row ${x.done ? 'done' : ''}"><span class="n">${i + 1}</span>${check(x.done, 'todo', x.id, x.title)}<button class="t" data-a="editTodo" data-x="${x.id}"><span class="tx">${x.title}</span></button>${ib('x', `Remove ${x.title} from top 3`, 'star', x.id)}</li>` : ''; })}</ol>
    ${l.length ? bar(pct(l.filter(x => x.done).length, l.length), 'Top 3') : ''}${l.length < 3 ? html`${addForm('top', b.id, `Priority ${l.length + 1}`)}<p class="mut sm" style="margin-top:8px">Or tap the star on a task${t.id === 'work' ? ' below' : ' in Work'}.</p>` : ''}`);
} };
F.top = v => { if (v.title) { newTodo({ title: v.title, project: '', top: ui.sel, topAt: Date.now() }); commit(ui.sel); return true; } };

/* Pomodoros done on the selected day, usually counted on a clock elsewhere */
const setCount = (d, n) => undoable(`${plural(n, 'Pomodoro')}${d === today() ? ' today' : ` on ${md(d)}`}`, () => setPomos(S, d, n), [d]);
A.pomo = n => setCount(ui.sel, Math.min(50, Math.max(0, pomosOn(S, ui.sel) + +n)));
A.editPomos = () => { const d = ui.sel; edit(`Pomodoros, ${d === today() ? 'today' : short(d)}`, [{ name: 'n', label: 'How many did you do?', type: 'number', min: 0, max: 50, value: pomosOn(S, d) || '', focus: true }], v => { if (v.n === '') return; /* an emptied box is not zero */ setPomos(S, d, Math.min(50, Math.max(0, Math.round(+v.n) || 0))); commit(d); }); };
BLOCKS.pomos = { name: 'Pomodoros', desc: 'How many you did, by tap or by number', render: b => {
  const n = pomosOn(S, ui.sel), off = ui.sel > today(), week = weekOf(ui.sel).reduce((a, d) => a + pomosOn(S, d), 0);
  return card(b, html`<div class="pomos"><button class="t" data-a="editPomos" ${off ? html`disabled` : ''} aria-label="${plural(n, 'Pomodoro')}. Tap to type a number"><span class="big num">${n}</span><small>done ${ui.sel === today() ? 'today' : md(ui.sel)}</small></button>${ib('minus', 'One less Pomodoro', 'pomo', -1, off || !n)}<button class="btn p" data-a="pomo" data-x="1" ${off ? html`disabled` : ''}>+1</button></div>`, html`<span class="mut sm num">${week} this week</span>`);
} };

/* focus timer: a small button that opens the timer */
const clock = s => { s = Math.ceil(s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
let audio;
const chime = () => { try { [523, 659, 784].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .2; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .8); }); } catch { /* sound is optional */ } };
export function tick() {
  if (S.timer.st !== 'run') return;
  if (settleTimer(S, Date.now())) { if (document.visibilityState === 'visible') chime(); commit(); return again(); }
  const left = timerLeft(S.timer, Date.now()), f = $('.pom .f');
  document.querySelectorAll('.clock').forEach(t => { t.textContent = clock(left); });
  if (f) { f.style.opacity = 1; f.setAttribute('stroke-dashoffset', f.getAttribute('stroke-dasharray') * (1 - left / (S.timer.mins * 60))); }
}
export const again = () => { if ($('#dlg').open && $('#dlg .pom')) A.openTimer(); };
A.timer = x => {
  const t = S.timer;
  if (x === 'start') { try { audio ??= new AudioContext(); audio.resume(); } catch { /* optional */ } if (t.st !== 'pause') t.left = t.mins * 60; t.end = Date.now() + t.left * 1000; t.st = 'run'; }
  else if (x === 'pause') { t.left = timerLeft(t, Date.now()); t.st = 'pause'; }
  else { if (x !== 'reset') t.mins = +x; t.st = 'idle'; t.left = t.mins * 60; }
  commit(); again();
};
A.openTimer = () => {
  const t = S.timer, left = timerLeft(t, Date.now()), busy = t.st === 'run' || t.st === 'pause';
  const week = lastDays(today(), 7).map((d, i) => ({ n: pomosOn(S, d), label: fmt(d, { weekday: 'short' }), on: i === 6 }));
  show('Focus timer', html`<div style="${col(S.tabs.find(k => k.id === 'work').color)}"><div class="pom">${ring(t.st === 'done' ? 1 : left / (t.mins * 60), html`<b class="num ${t.st === 'done' ? '' : 'clock'}">${t.st === 'done' ? 'Done' : clock(left)}</b><span class="mut sm">${{ idle: 'Ready when you are', run: 'Focusing', pause: 'Paused', done: 'Added to your count' }[t.st]}</span>`)}
    ${busy ? '' : html`<div class="seg" role="group" aria-label="Minutes">${[15, 25, 45, 60].map(m => html`<button data-a="timer" data-x="${m}" aria-pressed="${t.mins === m}">${m}</button>`)}</div>`}
    <div class="acts">${t.st === 'run' ? html`<button class="btn p" data-a="timer" data-x="pause">Pause</button>` : html`<button class="btn p" data-a="timer" data-x="start">${{ pause: 'Resume', done: 'Start another' }[t.st] || 'Start'}</button>`}${busy || t.st === 'done' ? html`<button class="btn" data-a="timer" data-x="reset">Reset</button>` : ''}</div></div>
    ${week.some(d => d.n) ? bars(week, 'Pomodoros, last 7 days') : ''}</div>`);
};
BLOCKS.timer = { name: 'Focus timer', desc: 'A small button that opens a 15 to 60 minute timer', render: () => {
  const t = S.timer, busy = t.st === 'run' || t.st === 'pause';
  return html`<button class="btn" style="justify-self:center" data-a="openTimer">${icon('target')}Focus timer${busy ? html` <span class="num clock">${clock(timerLeft(t, Date.now()))}</span>` : ''}</button>`;
} };

/* projects */
F.project = v => { if (v.title) { add({ kind: 'project', title: v.title }); commit(); return true; } };
F.ptask = (v, id) => { if (v.title) { newTodo({ title: v.title, project: id }); commit(); return true; } };
A.editProject = id => { const p = item(id), n = S.items.filter(x => x.project === id).length; edit('Edit project', [{ name: 'title', label: 'Name', value: p.title, required: true }], v => { if (!v.title) return false; p.title = v.title; commit(); }, { del: () => undoable(n ? 'Project deleted. Its tasks moved to No project.' : 'Project deleted', () => { S.items = S.items.filter(i => i !== p); S.items.forEach(i => { if (i.project === id) i.project = ''; }); }) }); };
BLOCKS.projects = { name: 'Projects', desc: 'Work projects with their own tasks', render: b => {
  const ps = S.items.filter(x => x.kind === 'project'), ids = new Set(ps.map(p => p.id)), tasks = S.items.filter(x => x.kind === 'todo' && x.project !== undefined), loose = tasks.filter(x => !ids.has(x.project));
  return html`${card(b, html`${ps.length ? '' : empty('No projects yet. Name your first one.')}${addForm('project', b.id, 'New project')}`)}${[...ps, ...(loose.length ? [{ id: '', title: 'No project' }] : [])].map(p => {
    const l = p.id ? tasks.filter(x => x.project === p.id) : loose, n = l.filter(x => x.done).length;
    return html`<section class="card"><div class="ch"><h2>${p.title}</h2><span class="nav"><span class="mut sm num">${n} of ${l.length}</span>${p.id ? ib('edit', `Edit ${p.title}`, 'editProject', p.id) : ''}</span></div>${bar(pct(n, l.length), p.title)}${todoList(l, 'p' + p.id, true)}${addForm('ptask', p.id, 'Add a task')}</section>`;
  })}`;
} };
