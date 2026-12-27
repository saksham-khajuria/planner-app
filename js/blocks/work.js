import { S } from '../db.js';
import { html, A, F, $, BLOCKS, PAGES, card, check, tile, ib, icon, empty, addForm, commit, undoable, form, edit, item, add, ui, md, col, fmt, short, show, plural } from '../ui.js';
import { bar, bars, ring } from '../charts.js';
import { today, topFor, pct, byTodo, lastDays, timerLeft, settleTimer, pomosOn, setPomos, weekOf, isTask, openTasks, projectOf, progress, projectProgress, madeOn, workOn, workText, share, finishTask, reopenTask, pruneProject, uid, dayOf, choose } from '../logic.js';
import { newTodo, actDay, whenText } from './todo.js';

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
BLOCKS.pomos = { name: 'Pomodoros', desc: 'How many you did each day, by tap or by number', render: b => {
  const n = pomosOn(S, ui.sel), off = ui.sel > today(), days = weekOf(ui.sel).map(d => ({ n: pomosOn(S, d), label: fmt(d, { weekday: 'short' }), on: d === ui.sel })), week = days.reduce((a, d) => a + d.n, 0);
  return card(b, html`<div class="pomos"><button class="t" data-a="editPomos" ${off ? html`disabled` : ''} aria-label="${plural(n, 'Pomodoro')}. Tap to type a number"><span class="big num">${n}</span><small>done ${ui.sel === today() ? 'today' : md(ui.sel)}</small></button>${ib('minus', 'One less Pomodoro', 'pomo', -1, off || !n)}<button class="btn p" data-a="pomo" data-x="1" ${off ? html`disabled` : ''}>+1</button></div>${week ? bars(days, 'Pomodoros this week') : ''}`, html`<span class="mut sm num">${week} this week</span>`);
} };

/* focus timer: a small button that opens the timer */
export const clock = s => { s = Math.ceil(s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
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

/* project > task > steps */
const task = id => S.items.find(x => x.id === id && isTask(x));
const now = () => { const x = task(S.focus); return x && !x.done && !(dayOf(x) > today()) ? x : null; };
const steps = x => x.subs || [];
const stepText = x => [steps(x).length ? `${steps(x).filter(s => s.done).length} of ${plural(steps(x).length, 'step')}` : 'No steps yet', whenText(x)].filter(Boolean).join(' · ');
const taskTile = x => tile(`task|${x.id}`, x.title, stepText(x), progress(x), x.id === S.focus ? 'Working on' : '');
const dates = (...l) => l.filter(d => d && d <= today());

A.finish = id => {
  const x = task(id), d = actDay(), name = projectOf(S, x), last = x.project && openTasks(S, x.project).length === 1;
  undoable(`${x.title}: finished${last ? `. ${name} is complete` : ''}`, () => finishTask(S, x, d), dates(d, dayOf(x)));
};
A.reopen = id => { const x = task(id), d = x.done; undoable(`${x.title}: open again`, () => reopenTask(S, x), dates(d, dayOf(x))); };
A.focusOn = id => { close(); undoable(`Working on ${task(id).title}`, () => { choose(S, id, today(), new Date().toTimeString().slice(0, 5)); }, dates(today(), dayOf(task(id)))); };
A.step = x => { const [id, k] = x.split('|'), s = steps(task(id)).find(i => i.id === k), d = actDay(), was = s.done; undoable(`${s.title}: ${was ? 'not done' : 'done'}`, () => { s.done = was ? '' : d; }, dates(d, was)); };
A.editStep = x => { const [id, k] = x.split('|'), t = task(id), s = steps(t).find(i => i.id === k); edit('Edit step', [{ name: 'title', label: 'Step', value: s.title, required: true }], v => { if (!v.title) return false; s.title = v.title; commit(); }, { del: () => undoable('Step deleted', () => { t.subs = t.subs.filter(i => i !== s); }, dates(s.done)) }); };
F.step = (v, id) => { if (v.title) { (task(id).subs ??= []).push({ id: uid(), title: v.title, done: '' }); commit(); return true; } };

const NONE = 'No project';
A.newTask = pid => {
  const here = ui.pages.at(-1), from = S.items.find(p => p.kind === 'project' && p.id === (pid || (here?.k === 'project' ? here.id : ''))), ps = S.items.filter(p => p.kind === 'project').reverse();
  form('New task', [{ name: 'title', label: 'What is the task?', required: true, focus: true }, { name: 'cat', label: 'Project', type: 'cats', value: from?.title || NONE, options: [NONE, ...new Set(ps.map(p => p.title))], hint: 'Or type a new project' }, { name: 'due', label: 'Due date (optional)', type: 'date' }], v => {
    const name = v.newcat || (v.cat === NONE ? '' : v.cat); if (!v.title) return false;
    if (!name) return undoable(`${v.title}: added`, () => newTodo({ title: v.title, project: '', due: v.due }));
    let p = ps.find(k => k.title.toLowerCase() === name.toLowerCase()), x;
    undoable(`${v.title}: added to ${p?.title || name}`, () => { p ??= add({ kind: 'project', title: name }); x = newTodo({ title: v.title, project: p.id, due: v.due }); if (openTasks(S).length === 1) S.focus = x.id; });
    if (!(ui.tab === 'work' && !ui.pages.length && S.focus === x.id)) A.page(`task|${x.id}`);
  });
};
A.pickTask = () => {
  const l = openTasks(S), groups = [...new Set(l.map(x => x.project))];
  show('What are you working on?', html`${groups.map(g => html`<h3 style="margin-top:14px">${projectOf(S, l.find(x => x.project === g)) || 'Simple tasks'}</h3>${l.filter(x => x.project === g).map(x => html`<button class="opt ${x.id === S.focus ? 'on' : ''}" data-a="focusOn" data-x="${x.id}">${x.title}<small>${stepText(x)}</small></button>`)}`)}<div class="fa"><button class="btn" data-a="newTask">${icon('plus')}New task</button></div>`);
};

// Progress, steps and the finish button: the same on the Work tab and on a task's own page.
function taskBody(x) {
  const l = steps(x), all = l.length > 0 && l.every(s => s.done), made = madeOn(x, ui.sel), off = !!x.done;
  return html`<div class="prog">${bar(Math.round(progress(x) * 100), x.title)}<span class="sm num">${Math.round(progress(x) * 100)}%</span></div><p class="mut sm">${stepText(x)}${made ? ` · ${share(made)} ${ui.sel === today() ? 'today' : `on ${md(ui.sel)}`}` : ''}</p>
    ${l.length ? html`<ul class="steps">${l.map(s => html`<li class="row ${s.done || off ? 'done' : ''}">${off ? html`<span class="tickd">${icon('check')}</span>` : check(s.done, 'step', `${x.id}|${s.id}`, s.title)}<button class="t" data-a="editStep" data-x="${x.id}|${s.id}" ${off ? html`disabled` : ''}><span class="tx">${s.title}</span>${s.done && s.done !== today() ? html`<small>Done ${md(s.done)}</small>` : ''}</button></li>`)}</ul>` : ''}
    ${off ? html`<p class="mut sm" style="margin:12px 0">Finished ${md(x.done)}</p><button class="btn" data-a="reopen" data-x="${x.id}">Open it again</button>` : html`${addForm('step', x.id, l.length ? 'Add a step' : 'Break it into steps')}
    ${all ? html`<p class="sm" style="margin-top:14px">Every step is done. Finish the task to clear it.</p>` : ''}<button class="btn wide ${all ? 'p' : ''}" data-a="finish" data-x="${x.id}">${icon('check')}Finish task</button>`}`;
}
BLOCKS.focus = { name: 'Working on', desc: 'Your current task and its steps', render: b => {
  const x = now(), l = openTasks(S);
  if (x) return html`<section class="card cur" data-b="${b.id}"><div class="ch"><span class="lab">${b.title}</span><button class="btn" data-a="pickTask">Switch</button></div>
    ${projectOf(S, x) ? html`<button class="crumb" data-a="page" data-x="project|${x.project}"><i class="dot"></i>${projectOf(S, x)}</button>` : ''}<h2><button data-a="page" data-x="task|${x.id}">${x.title}</button></h2>${taskBody(x)}</section>`;
  return html`<section class="card cur" data-b="${b.id}"><span class="lab">${b.title}</span><h2>${l.length ? 'What are you working on?' : 'Start with one task'}</h2>${l.length ? html`${l.slice(0, 3).map(k => html`<button class="opt" data-a="focusOn" data-x="${k.id}">${k.title}<small>${[projectOf(S, k), stepText(k)].filter(Boolean).join(' · ')}</small></button>`)}` : html`<p class="mut sm">Break it into steps you can tick off.</p>`}
    <div class="add">${l.length > 3 ? html`<button class="btn" data-a="pickTask">See all ${l.length}</button>` : ''}<button class="btn ${l.length ? '' : 'p'}" data-a="newTask">${icon('plus')}New task</button></div></section>`;
} };

F.ptask = (v, id) => { if (v.title) { const x = newTodo({ title: v.title, project: id }); if (openTasks(S).length === 1) S.focus = x.id; commit(); return true; } };
A.editProject = id => { const p = item(id), n = S.items.filter(x => x.project === id).length; edit('Edit project', [{ name: 'title', label: 'Name', value: p.title, required: true }], v => { if (!v.title) return false; p.title = v.title; commit(); }, { del: () => undoable(n ? 'Project deleted. Its tasks are now simple tasks.' : 'Project deleted', () => { S.items = S.items.filter(i => i !== p); S.items.forEach(i => { if (i.project === id) i.project = ''; }); }) }); };
// Every open task, and every project, each on its own page.
const projects = () => S.items.filter(x => x.kind === 'project'), workColor = () => S.tabs.find(t => t.id === 'work').color;
const simple = () => { const ids = new Set(projects().map(p => p.id)); return openTasks(S).filter(x => !ids.has(x.project)); };
BLOCKS.tasks = { name: 'Tasks and projects', desc: 'Two tiles: every task, and every project', render: () => {
  const n = openTasks(S).length, p = projects().length;
  return html`<div class="tiles">${tile('tasks|', 'Tasks', n ? `${n} open` : 'None open', null, '', 'list')}${tile('projects|', 'Projects', p ? `${p} open` : 'None yet', null, '', 'case', 'plum')}</div>`;
} };
// Hold a row to move the task to a project.
const taskRow = (x, all) => html`<li class="row" data-hold="${x.id}">${check(false, 'finish', x.id, x.title)}<button class="t" data-a="page" data-x="task|${x.id}"><span class="tx">${x.title}</span>${all || steps(x).length || dayOf(x) ? html`<small>${[all && (projectOf(S, x) || 'No project'), (steps(x).length || dayOf(x)) && stepText(x).replace('No steps yet · ', '')].filter(Boolean).join(' · ')}</small>` : ''}</button>${icon('r')}</li>`;
BLOCKS.projects = { name: 'Simple tasks', desc: 'Tasks that are not in a project', render: b => {
  const l = simple().sort(byTodo);
  return card(b, html`${l.length ? html`<ul>${l.map(x => taskRow(x))}</ul>` : ''}${addForm('simple', b.id, 'Add a simple task')}`, l.length ? html`<span class="mut sm num">${l.length}</span>` : '');
} };
F.simple = v => { if (v.title) { newTodo({ title: v.title, project: '' }); commit(); return true; } };
A.hold = id => {
  const x = task(id); if (!x || x.done) return; const ps = projects().reverse(), from = ps.find(p => p.id === x.project);
  const move = (p, name) => undoable(name ? `${x.title}: moved to ${name}` : `${x.title}: now a simple task`, () => { p ??= name ? add({ kind: 'project', title: name }) : null; x.project = p ? p.id : ''; if (from) pruneProject(S, from.id); });
  form(from ? 'Move to another project' : 'Add to a project', [{ name: 'cat', label: x.title, type: 'cats', value: from?.title, options: [...new Set(ps.map(p => p.title))], hint: ps.length ? 'Or type a new project' : 'Name the project' }], v => {
    const name = v.newcat || v.cat; if (!name) { $('#caterr').textContent = 'Pick a project, or type a new one.'; return false; }
    const p = ps.find(k => k.title.toLowerCase() === name.toLowerCase()); if (p !== from || !p) move(p, p?.title || name);
  }, { ok: from ? 'Move' : 'Add', extra: from ? html`<button type="button" class="btn" style="margin-top:12px" data-a="unproject">Make it a simple task</button>` : '' });
  A.unproject = () => { close(); move(null, ''); };
};
PAGES.tasks = () => {
  const l = openTasks(S).sort(byTodo);
  return { title: 'Tasks', color: workColor(), body: html`<section class="card">${l.length ? html`<ul>${l.map(x => taskRow(x, true))}</ul>` : empty('No open tasks. Tap + to add one.')}</section>` };
};
PAGES.projects = () => {
  const ps = projects();
  return { title: 'Projects', color: workColor(), body: ps.length ? html`<div class="tiles">${ps.map(p => tile(`project|${p.id}`, p.title, `${plural(openTasks(S, p.id).length, 'task')} open`, projectProgress(S, p.id)))}</div>` : html`<section class="card">${empty('No projects yet. Tap + to add a task with a project, or hold a simple task.')}</section>` };
};
PAGES.project = id => {
  const p = S.items.find(x => x.kind === 'project' && x.id === id); if (!p) return;
  const l = openTasks(S, id), n = S.items.filter(x => isTask(x) && x.project === id && x.done).length;
  const q = Math.round(projectProgress(S, id) * 100);
  return { title: p.title, color: workColor(), edit: ib('edit', `Edit ${p.title}`, 'editProject', id), body: html`<section class="card"><div class="prog">${bar(q, p.title)}<span class="sm num">${q}%</span></div><p class="mut sm">${plural(l.length, 'task')} open${n ? ` · ${n} finished` : ''}</p>${addForm('ptask', id, 'Add a task')}</section><div class="tiles">${l.map(taskTile)}</div>` };
};
PAGES.task = id => {
  const x = task(id); if (!x) return;
  return { title: x.title, color: S.tabs.find(t => t.id === 'work').color, nav: !x.done, edit: x.done ? '' : ib('edit', `Edit ${x.title}`, 'editTodo', id), body: html`<section class="card cur">${projectOf(S, x) ? html`<p class="crumb"><i class="dot"></i>${projectOf(S, x)}</p>` : ''}${x.note ? html`<p class="note" style="margin-bottom:12px">${x.note}</p>` : ''}${taskBody(x)}</section>${x.done ? '' : html`<button class="btn" style="justify-self:center" data-a="plan" data-x="${id}">${icon('cal')}${dayOf(x) ? 'Change the day' : 'Pick a day'}</button>`}${x.done || x.id === S.focus ? '' : html`<button class="btn" style="justify-self:center" data-a="focusOn" data-x="${id}">${icon('target')}Work on this now</button>`}${x.done || projectOf(S, x) ? '' : html`<button class="btn" style="justify-self:center" data-a="hold" data-x="${id}">${icon('plus')}Add to a project</button>`}` };
};

/* work log: how much of a task each day moved */
BLOCKS.worklog = { name: 'Work log', desc: 'Task progress for each day of the week', render: b => {
  const days = weekOf(ui.sel).map(d => ({ d, l: workOn(S, d) })), got = days.filter(k => k.l.length);
  const done = got.reduce((a, k) => a + k.l.filter(w => w.finished).length, 0);
  return card(b, got.length ? html`<p class="mut sm">How much of a task you got through each day, in %</p>${bars(days.map(k => ({ n: Math.round(k.l.reduce((a, w) => a + w.made, 0) * 100), label: fmt(k.d, { weekday: 'short' }), on: k.d === ui.sel })), 'Percent of a task each day')}
    <ul style="margin-top:10px">${got.reverse().map(k => html`<li class="row"><button class="t" data-a="openDay" data-x="${k.d}">${k.d === today() ? 'Today' : short(k.d)} · ${workText(k.l) || 'worked'}<small>${k.l.map(w => w.x.title).join(', ')}</small></button>${icon('r')}</li>`)}</ul>` : empty('Tick a step and it is logged here, day by day.'), done ? html`<span class="mut sm num">${plural(done, 'task')} finished this week</span>` : html`<span class="mut sm">This week</span>`);
} };
