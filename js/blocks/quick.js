// Quick log: a tile for each thing you do again and again. A tap asks how much, logs it, and the tile shows it for the day.
import { S } from '../db.js';
import { html, A, F, $, BLOCKS, icon, ib, lookFor, areaColor, col, show, close, fields, values, item, add, commit, undoable, since, ui, md } from '../ui.js';
import { pebble } from '../climb.js';
import { today, weekOf, didDates, hm, sameName, logDid, askOf, counts, times, unitOf, round2, asksMore, usePlan, planOf, amountText, amountsFor, whatOf, lately, quickTiles, setTiles, showTile, hideTile } from '../logic.js';
import { actDay, askFields, readAsk, timeFields, readTime, costFields } from './todo.js';
import { areas, tick } from './rhythm.js';
import { didOther } from './day.js';

const all = () => S.items.filter(x => x.kind === 'rhythm'), tiles = () => quickTiles(S, actDay()), off = () => { const on = new Set(tiles()); return all().filter(r => !on.has(r)); };
const areaName = r => S.tabs.flatMap(t => t.blocks).find(b => b.id === r.block)?.title || '';
const onDay = (id, d) => S.entries.find(e => e.kind === 'did' && e.itemId === id && e.date === d);

BLOCKS.didrow = { name: 'Quick log', desc: 'One tap for what you did', render: b => {
  if (ui.sel > today() || !areas().length) return '';
  const week = weekOf(ui.sel), l = tiles(), act = r => {
    const e = onDay(r.id, ui.sel), n = didDates(S, r.id).filter(d => week.includes(d)).length, name = areaName(r);
    return html`<button class="act" data-push data-a="tile" data-x="${r.id}" aria-pressed="${!!e}" style="${col(areaColor(r.block))}"><span class="ico">${icon(e ? 'check' : lookFor(r.title, name))}</span>${pebble(ui.justDid === r.id && !!e)}<b>${r.title}</b><small>${(e && [amountText(r, e), e.note].filter(Boolean).join(' · ')) || (n ? `${n}× this week` : name)}</small></button>`;
  }, out = l.map(act); ui.justDid = '';
  return html`<section class="log" data-b="${b.id}"><div class="ch"><h2>${ui.sel === today() ? b.title : 'Did something else?'}</h2><div class="acts"><button class="btn" data-a="tileNew">${icon('plus')}Add</button>${all().length ? html`<button class="btn" data-a="tileEdit">Edit</button>` : ''}</div></div>
    ${l.length ? html`<div class="actg">${out}</div>` : html`<div class="actg"><button class="act add1" data-a="tileNew">${icon('plus')}<small>Something you do often</small></button></div>`}</section>`;
} };

/* a tap: every field can be left empty, and Done is enough */
const said = (r, e) => [amountText(r, e), e.note].filter(Boolean).join(', '), box = n => $(`#dlg [name=${n}]`);
A.tile = id => {
  const r = item(id); if (!r) return; const what = whatOf(r); if (askOf(r) === 'none' && !what) return tick(id);
  const d = actDay(), e = onDay(id, d), had = e && said(r, e), many = asksMore(r), old = what ? lately(S, r) : [];
  // One question: a tap on an amount logs it. More than one: it fills the box, and Done logs them together.
  const amount = (name, label, count) => html`<div class="qf"><label for="q-${name}">${label}</label><div class="amts">${amountsFor(S, r, count, many ? 4 : 8).map(n => html`<button type="button" class="btn" data-a="${many ? 'tilePick' : 'tileAmt'}" data-x="${many ? name : id}|${n}" ${many ? html`aria-pressed="false"` : ''}>${had ? '+' : ''}${count ? n : hm(n)}</button>`)}</div>
    <input class="fi" id="q-${name}" name="${name}" type="number" inputmode="${count ? 'decimal' : 'numeric'}" min="0" max="${count ? 100000 : 1440}" step="${count ? '0.01' : '1'}" placeholder="${count ? `Other ${unitOf(r)}` : 'Other minutes'}" autocomplete="off"></div>`;
  show(`${r.title}${d === today() ? '' : `, ${md(d)}`}`, html`${had ? html`<p class="mut sm">${had} so far. Did more?</p>` : ''}<form data-f="tileLog" data-x="${id}">
    ${what ? html`<div class="qf"><label for="q-note">${what}</label><input class="fi" id="q-note" name="note" maxlength="300" autocomplete="off" enterkeyhint="done">${old.length ? html`<div class="amts wrap">${old.map(t => html`<button type="button" class="btn" data-a="tileSay" data-x="${t}">${t}</button>`)}</div>` : ''}</div>` : ''}
    ${counts(r) ? amount('n', `How many ${unitOf(r)}?`, true) : ''}${times(r) ? amount('mins', 'How long?', false) : ''}
    <div class="fa stick">${e ? html`<button type="button" class="btn d" data-a="tileTick" data-x="${id}">Not done</button><button type="button" class="btn" data-a="didNote" data-x="${e.id}">Edit details</button>` : ''}<button class="btn p">${icon('check')}Done</button></div></form>`);
  // Return on the keyboard only puts it away, so nothing is logged before the amount.
  for (const i of document.querySelectorAll('#dlg .qf input')) { i.onkeydown = k => { if (k.key === 'Enter' && many) { k.preventDefault(); i.blur(); } }; i.oninput = marks; }
};
const marks = () => { for (const b of document.querySelectorAll('#dlg [data-a=tilePick]')) { const [k, n] = b.dataset.x.split('|'); b.setAttribute('aria-pressed', !!box(k).value && +box(k).value === +n); } };
A.tilePick = x => { const [k, n] = x.split('|'), i = box(k); i.value = +i.value === +n ? '' : n; marks(); };
A.tileSay = t => { const i = box('note'), v = i.value.trim(); i.value = v && !v.includes(t) ? `${v}, ${t}` : t; };
function log(id, v) {
  const r = item(id), d = actDay(), e = onDay(id, d), note = v.note || '', n = round2(Math.min(1e5, Math.max(0, +v.n || 0))), mins = Math.min(1440, Math.max(0, Math.round(+v.mins || 0)));
  close(); if (!n && !mins && !note) return !e ? tick(id) : planOf(S, r, d) ? undoable(`${r.title}: done`, () => { usePlan(S, item(id), d); }, since(d)) : undefined;
  ui.justDid = id; undoable(`${r.title}: ${said(r, { n, mins, note })}${d === today() ? '' : ` on ${md(d)}`}`, () => { logDid(S, item(id), d, note, mins, true, n); usePlan(S, item(id), d); }, since(d), ['Add details', () => A.didNote(onDay(id, d)?.id)]);
}
A.tileAmt = x => { const [id, n] = x.split('|'); log(id, { [counts(item(id)) ? 'n' : 'mins']: n }); };
F.tileLog = (v, id) => { log(id, v); };
A.tileTick = id => { close(); tick(id); };

/* + Add: a tile that stays, or something done just this once */
function sheet(v = {}) {
  const once = ui.once, homes = once ? S.tabs.flatMap(t => t.blocks.filter(b => ['area', 'todo'].includes(b.type)).map(b => [b.id, `${t.name}: ${b.title}`])) : areas(), rest = off(), was = $('#dlg').open;
  const home = { name: 'home', label: 'Area', type: 'select', value: v.home || ui.tileHome, options: homes };
  show(once ? 'What did you do?' : 'Add to Quick log', html`<form data-f="tileNew"><div class="add" style="margin:0 0 12px"><input class="fi" name="title" maxlength="300" value="${v.title ?? ''}" placeholder="${once ? 'Hike, museum, haircut…' : 'Meditate, read, stretch…'}" aria-label="Name" autocomplete="off" enterkeyhint="done" required autofocus><button class="btn p">${once ? 'Log' : 'Add'}</button></div>
    <div class="seg two" role="group" aria-label="Keep a tile for it?">${[['', 'Keep it'], ['1', 'Just this once']].map(([k, n]) => html`<button type="button" data-a="tileOnce" data-x="${k}" aria-pressed="${!!k === once}">${n}</button>`)}</div>
    ${fields(once ? [home, ...timeFields(readTime(v)), ...costFields(v), { name: 'note', label: 'Note (optional)', type: 'area', value: v.note }] : [home, ...askFields(v.ask ? v : null)])}</form>
    ${!once && rest.length ? html`<h3 style="margin-top:18px">Or bring one back</h3><div class="amts wrap">${rest.map(r => html`<button class="btn" data-a="tileShow" data-x="${r.id}">${r.title}</button>`)}</div>` : ''}`);
  if (was) $('#dlg [name=title]').focus();
}
A.tileNew = () => { ui.once = false; sheet(); };
A.tileOnce = k => { const v = values($('#dlg form')); ui.once = !!k; sheet(v); };
A.tileShow = id => { close(); undoable(`${item(id).title}: on Quick log`, () => showTile(S, id, actDay()), [], ['Log it now', () => A.tile(id)]); };
F.tileNew = v => {
  if (!v.title) return; ui.tileHome = v.home;
  if (ui.once) return didOther({ ...v, list: v.home, spent: readTime(v), date: ui.sel }, false);
  const old = all().find(r => sameName(r.title, v.title)); if (old) return A.tileShow(old.id); // it has a history already
  let r; close(); undoable(`${v.title}: on Quick log`, () => { const l = tiles().map(k => k.id); r = add({ kind: 'rhythm', title: v.title, block: v.home, per: 'any', n: 1, from: today() }); readAsk(r, v); setTiles(S, [...l, r.id]); }, [], ['Log it now', () => A.tile(r.id)]);
};

/* Edit: every activity, on Quick log or off it */
const says = r => [whatOf(r) && 'what', counts(r) && unitOf(r), times(r) && 'minutes'].filter(Boolean).join(', ') || 'just a tick';
A.tileEdit = () => {
  const on = tiles(), rest = off(), y = $('#dlg').open ? $('#dlg').scrollTop : 0;
  const row = (r, i) => html`<li class="row" style="${col(areaColor(r.block))}"><i class="dot"></i><button class="t" data-a="tileSet" data-x="${r.id}"><span class="tx">${r.title}</span><small>${areaName(r)} · ${says(r)}</small></button>${i < 0 ? ib('plus', `Show ${r.title}`, 'tileOn', r.id) : html`${ib('up', `Move ${r.title} up`, 'tileUp', r.id, !i)}${ib('x', `Take ${r.title} off`, 'tileOff', r.id)}`}</li>`;
  show('Quick log', html`<p class="mut sm" style="margin-bottom:8px">Tap a name to change what it asks. Taking one off keeps its history.</p>
    ${on.length ? html`<ul>${on.map(row)}</ul>` : ''}${rest.length ? html`<h3 style="margin-top:18px">Not shown</h3><ul>${rest.map(r => row(r, -1))}</ul>` : ''}
    <div class="fa stick"><button class="btn" data-a="tileNew">${icon('plus')}Add</button><button class="btn p" data-a="close">Done</button></div>`);
  $('#dlg').scrollTop = y;
};
const change = fn => { fn(); commit(); A.tileEdit(); };
A.tileOn = id => change(() => showTile(S, id, actDay()));
A.tileOff = id => change(() => hideTile(S, id, actDay()));
A.tileUp = id => change(() => { const l = tiles().map(r => r.id), i = l.indexOf(id); if (i > 0) l.splice(i - 1, 2, id, l[i - 1]); setTiles(S, l); });
A.tileSet = id => A.editRhythm(id, A.tileEdit);
