// Calendar tracker, counter and rating: one value per day each.
import { S } from '../db.js';
import { html, A, BLOCKS, card, ib, undoable, commit, edit, show, close, ui, fmt, short, findBlock, render } from '../ui.js';
import { bars, monthGrid } from '../charts.js';
import { today, monthOf, addMonths, streak, lastDays, countFor, rateFor, trackOn, uid, cents } from '../logic.js';
import { actDay } from './todo.js';

function setDay(kind, ref, date, n, quiet) {
  const go = () => {
    S.entries = S.entries.filter(e => !(e.kind === kind && e.ref === ref && e.date === date));
    if (n) S.entries.push({ id: uid(), kind, ref, date, ...(kind === 'track' ? {} : { n }) });
  };
  if (quiet) { go(); return commit(date); }
  undoable(`${findBlock(ref).title}: ${!n ? 'cleared' : kind === 'track' ? 'marked' : n}`, go, [date]);
}
const days = (b, f) => lastDays(actDay(), 7).map((d, i) => ({ n: f(S, b.id, d), label: fmt(d, { weekday: 'short' }), on: i === 6 }));
const dayName = () => (actDay() === today() ? 'today' : short(actDay()));

A.trackDay = x => { const [id, d] = x.split('|'); setDay('track', id, d, trackOn(S, id, d) ? 0 : 1); };
A.track = id => A.trackDay(`${id}|${actDay()}`);
A.trackMonth = x => { const [id, n] = x.split('|'); ui['m' + id] = addMonths(ui['m' + id] || monthOf(actDay()), +n); render(); };
BLOCKS.tracker = { name: 'Calendar tracker', desc: 'Tap the days you did something', render: b => {
  const m = ui['m' + b.id] || monthOf(actDay()), all = S.entries.filter(e => e.kind === 'track' && e.ref === b.id).map(e => e.date), on = new Set(all);
  return card(b, html`<div class="stats"><div><span class="lab">Streak</span><div class="big num">${streak(all, today())}</div></div><div><span class="lab">Days in ${fmt(m + '-01', { month: 'short' })}</span><div class="big num">${all.filter(d => monthOf(d) === m).length}</div></div></div>${monthGrid(m, on, 'trackDay', b.id)}`,
    html`<div class="nav">${ib('l', 'Previous month', 'trackMonth', `${b.id}|-1`)}${ib('r', 'Next month', 'trackMonth', `${b.id}|1`, m >= monthOf(today()))}</div>`);
} };

A.count1 = id => { const b = findBlock(id), n = countFor(S, id, actDay()); setDay('count', id, actDay(), n >= b.goal ? n - 1 : n + 1); };
A.count = x => { const [id, n] = x.split('|'); setDay('count', id, actDay(), Math.max(0, countFor(S, id, actDay()) + +n)); };
A.editCounter = id => { const b = findBlock(id); edit('Edit counter', [{ name: 'title', label: 'Name', value: b.title, required: true }, { name: 'goal', label: 'Goal per day', type: 'number', min: 1, max: 100000, value: b.goal, required: true }, { name: 'n', label: `Count for ${dayName()}`, type: 'number', min: 0, max: 100000, value: countFor(S, id, actDay()) }], v => { b.title = v.title.slice(0, 60) || b.title; b.goal = Math.max(1, cents(v.goal) || 1); setDay('count', id, actDay(), Math.max(0, cents(v.n)), true); }); };
BLOCKS.counter = { name: 'Counter', desc: 'A daily number with a goal, like water or pages', render: b => {
  const n = countFor(S, b.id, actDay());
  return card(b, html`<div class="cnt">${ib('minus', `One less, ${b.title}`, 'count', `${b.id}|-1`, !n)}<div><div class="big num">${n}<span class="mut" style="font-size:20px"> of ${b.goal}</span></div><span class="mut sm">${dayName()}</span></div>${ib('plus', `One more, ${b.title}`, 'count', `${b.id}|1`)}</div>${bars(days(b, countFor), `${b.title}, last 7 days`, b.goal)}`, ib('edit', `Edit ${b.title}`, 'editCounter', b.id));
} };

const scale = (b, a) => html`<div class="scale" role="group" aria-label="${b.title}">${[1, 2, 3, 4, 5].map(n => html`<button type="button" aria-pressed="${rateFor(S, b.id, actDay()) === n}" aria-label="${n} of 5" data-a="${a}" data-x="${b.id}|${n}">${n}</button>`)}</div>`;
A.rate = x => { const [id, n] = x.split('|'); setDay('rate', id, actDay(), rateFor(S, id, actDay()) === +n ? 0 : +n); };
A.ratePick = x => { close(); A.rate(x); };
A.rateAsk = id => { const b = findBlock(id); show(`${b.title}, ${dayName()}`, html`${scale(b, 'ratePick')}<p class="mut sm" style="margin-top:10px">1 is low, 5 is high.</p>`); };
BLOCKS.rating = { name: 'Rating', desc: '1 to 5 each day, like mood or energy', render: b => {
  const data = days(b, rateFor), got = data.filter(d => d.n), avg = got.length ? (got.reduce((a, d) => a + d.n, 0) / got.length).toFixed(1) : '';
  return card(b, html`${scale(b, 'rate')}${bars(data, `${b.title}, last 7 days`, 5)}`, avg ? html`<span class="mut sm num">7-day average ${avg}</span>` : '');
} };
