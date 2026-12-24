import { S } from '../db.js';
import { html, A, F, $, BLOCKS, card, check, ib, icon, empty, addForm, commit, undoable, edit, item, add, ui, md, col, fmt, short } from '../ui.js';
import { bar, bars, ring } from '../charts.js';
import { today, topFor, pct, lastDays, timerLeft, settleTimer } from '../logic.js';
import { todoList, newTodo } from './todo.js';

BLOCKS.next = { name: 'Next step', desc: 'One line for tomorrow-you', render: b => card(b, html`${S.next ? html`<p class="note" style="font-size:17px">${S.next.text}</p><p class="mut sm">Saved ${S.next.date === today() ? 'today' : md(S.next.date)}</p>` : html`<p class="mut">Before you stop for the day, write the next small step.</p>`}${addForm('next', b.id, S.next ? 'Replace with a new next step' : 'Next: …')}`) };
F.next = v => { if (v.title) { S.next = { text: v.title, date: today() }; commit(); return true; } };

BLOCKS.top3 = { name: 'Top 3', desc: 'Up to three tasks for the day', render: (b, t) => {
  const l = topFor(S, ui.sel);
  return card(b, html`<ol class="top3">${[0, 1, 2].map(i => { const x = l[i]; return x ? html`<li class="row ${x.done ? 'done' : ''}"><span class="n">${i + 1}</span>${check(x.done, 'todo', x.id, x.title)}<button class="t" data-a="editTodo" data-x="${x.id}"><span class="tx">${x.title}</span></button>${ib('x', `Remove ${x.title} from top 3`, 'star', x.id)}</li>` : ''; })}</ol>
    ${l.length ? bar(pct(l.filter(x => x.done).length, l.length), 'Top 3') : ''}${l.length < 3 ? html`${addForm('top', b.id, `Priority ${l.length + 1}`)}<p class="mut sm" style="margin-top:8px">Or tap the star on a task${t.id === 'work' ? ' below' : ' in Work'}.</p>` : ''}`);
} };
F.top = v => { if (v.title) { newTodo({ title: v.title, project: '', top: ui.sel, topAt: Date.now() }); commit(ui.sel); return true; } };

/* focus timer */
const clock = s => { s = Math.ceil(s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
let audio;
const chime = () => { try { [523, 659, 784].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .2; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .8); }); } catch { /* sound is optional */ } };
export function tick() {
  if (S.timer.st !== 'run') return;
  if (settleTimer(S, Date.now())) { if (document.visibilityState === 'visible') chime(); return commit(); }
  const left = timerLeft(S.timer, Date.now()), t = $('#clock'), f = $('.pom .f');
  if (t) { t.textContent = clock(left); f.style.opacity = 1; f.setAttribute('stroke-dashoffset', f.getAttribute('stroke-dasharray') * (1 - left / (S.timer.mins * 60))); }
}
A.timer = x => {
  const t = S.timer;
  if (x === 'start') { try { audio ??= new AudioContext(); audio.resume(); } catch { /* optional */ } if (t.st !== 'pause') t.left = t.mins * 60; t.end = Date.now() + t.left * 1000; t.st = 'run'; }
  else if (x === 'pause') { t.left = timerLeft(t, Date.now()); t.st = 'pause'; }
  else { if (x !== 'reset') t.mins = +x; t.st = 'idle'; t.left = t.mins * 60; }
  commit();
};
BLOCKS.timer = { name: 'Focus timer', desc: 'Sessions of 15 to 60 minutes', render: b => {
  const t = S.timer, left = timerLeft(t, Date.now()), n = d => S.entries.filter(e => e.kind === 'session' && e.date === d).length, busy = t.st === 'run' || t.st === 'pause';
  const week = lastDays(today(), 7).map((d, i) => ({ n: n(d), label: fmt(d, { weekday: 'short' }), on: i === 6 }));
  return card(b, html`<div class="pom">${ring(t.st === 'done' ? 1 : left / (t.mins * 60), html`<b class="num" id="clock">${t.st === 'done' ? 'Done' : clock(left)}</b><span class="mut sm">${{ idle: 'Ready when you are', run: 'Focusing', pause: 'Paused', done: 'Session logged' }[t.st]}</span>`)}
    ${busy ? '' : html`<div class="seg" role="group" aria-label="Minutes">${[15, 25, 45, 60].map(m => html`<button data-a="timer" data-x="${m}" aria-pressed="${t.mins === m}">${m}</button>`)}</div>`}
    <div class="acts">${t.st === 'run' ? html`<button class="btn p" data-a="timer" data-x="pause">Pause</button>` : html`<button class="btn p" data-a="timer" data-x="start">${{ pause: 'Resume', done: 'Start another' }[t.st] || 'Start'}</button>`}${busy || t.st === 'done' ? html`<button class="btn" data-a="timer" data-x="reset">Reset</button>` : ''}</div></div>
    ${week.some(d => d.n) ? bars(week, 'Focus sessions, last 7 days') : ''}`, html`<span class="mut sm num">${n(today())} today</span>`);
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
