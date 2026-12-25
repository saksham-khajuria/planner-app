// "Right now": one thing to do, picked for you. Done, start a timer, or see something else.
import { S } from '../db.js';
import { html, A, BLOCKS, icon, ui, col, time, render } from '../ui.js';
import { theme } from '../looks.js';
import { bar } from '../charts.js';
import { today, nextUp, timerLeft, tabItems, pct, progress, listOf, tripText } from '../logic.js';
import { clock } from './work.js';
import { whenText, adminOf } from './todo.js';

const hhmm = () => new Date().toTimeString().slice(0, 5);
const skipped = new Set();
// The first one not passed over. Once all have been, start again.
export function pick() {
  const l = nextUp(S, today(), hhmm()); if (!l.length) return null;
  let x = l.find(i => !skipped.has(i.id)); if (!x) { skipped.clear(); x = l[0]; }
  return { ...x, more: l.length > 1 };
}
// What the card shows, so the list below does not repeat it.
export const showing = () => ui.sel === today() && S.tabs.find(t => t.id === 'today').blocks.some(b => b.type === 'cards') && pick()?.id;
A.skip = id => { skipped.add(id); ui.swap = true; render(); };
A.focusGo = () => A.timer(S.timer.st === 'run' ? 'pause' : 'start');

const tab = id => S.tabs.find(t => t.id === id);
const WHY = { soon: 'Coming up', focus: 'Working on', due: 'For today', late: 'Overdue', habit: 'Due today', pin: 'Pinned', any: 'Anytime' };
function nowCard(b) {
  const x = pick(), t = S.timer, busy = t.st === 'run' || t.st === 'pause';
  if (!x) return html`<section class="card nowc" data-b="${b.id}"><span class="lab">${b.title}</span><h2>All clear</h2><p class="mut">${theme()?.clear || 'No boulder waiting. Rest, or pick one up.'}</p><div class="nowb"><button class="btn p" data-a="${adminOf() ? 'quick' : 'newTask'}">${icon('plus')}Add something</button></div></section>`;
  const task = x.kind === 'task', step = task && x.item.subs?.find(s => !s.done), done = step ? ['step', `${x.id}|${step.id}`] : [{ task: 'finish', todo: 'todo', habit: 'did', slot: 'slot', event: 'event' }[x.kind], x.id];
  const open = { task: ['page', `task|${x.id}`], todo: ['editTodo', x.id], habit: ['editRhythm', x.id], slot: ['editSlot', x.id], event: ['editEvent', x.id] }[x.kind];
  const color = task || x.item.cat === 'work' ? tab('work').color : x.kind === 'slot' ? 'slate' : tab('life').color;
  const trip = x.item.list && listOf(S, x.item.list), sub = trip ? tripText(S, x.item) : step ? x.item.title : task || x.kind === 'todo' ? whenText(x.item).replace(/^./, c => c.toUpperCase()) : x.item.time ? time(x.item.time) : '';
  return html`<section class="card nowc ${ui.swap ? 'swap' : ''} ${t.st === 'run' ? 'locked' : ''}" data-b="${b.id}" style="${col(color)}"><div class="ch"><span class="lab">${b.title} · ${(t.st === 'run' && theme()?.focus) || WHY[x.why]}</span>${busy ? html`<button class="tag num" data-a="openTimer" aria-label="Open the focus timer">${icon('target')}<span class="clock">${clock(timerLeft(t, Date.now()))}</span></button>` : ''}</div>
    <h2><button data-a="${open[0]}" data-x="${open[1]}">${step ? step.title : x.item.title}</button></h2>${sub ? html`<p class="mut">${sub}</p>` : ''}${task && x.item.subs?.length ? bar(Math.round(progress(x.item) * 100), x.item.title) : ''}
    <div class="nowb">${trip ? html`<button class="btn p" data-a="page" data-x="lists|${trip.id}">${icon('list')}Open the list</button>` : html`<button class="btn p" data-push data-a="${done[0]}" data-x="${done[1]}">${icon('check')}Done</button>`}<button class="btn" data-a="focusGo">${t.st === 'run' ? 'Pause' : t.st === 'pause' ? 'Resume' : html`${icon('play')}${t.mins} min`}</button>${x.more ? html`<button class="ib" data-a="skip" data-x="${x.id}" aria-label="Show something else">${icon('swap')}</button>` : ''}</div></section>`;
}
BLOCKS.cards = { name: 'Right now', desc: 'One thing to do, picked for you', render: b => {
  if (ui.sel !== today()) return '';
  const extra = S.tabs.filter(t => !t.builtin && t.blocks.some(k => k.today)), out = nowCard(b); ui.swap = false;
  return html`${out}${extra.length ? html`<div class="tiles">${extra.map(t => { const l = tabItems(S, t, ui.sel, today()), k = l.filter(i => i.on).length; return html`<section class="card go" style="${col(t.color)}"><button data-a="tab" data-x="${t.id}"><b>${t.name}</b><span class="mut sm">${l.length ? `${k} of ${l.length} done` : 'Nothing due'}</span>${bar(pct(k, l.length), t.name)}</button></section>`; })}</div>` : ''}`;
} };
