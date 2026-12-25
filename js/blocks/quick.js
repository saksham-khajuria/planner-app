// Quick log: a tile for each thing you do again and again. A tap asks how much, logs it, and the tile shows it for the day.
import { S } from '../db.js';
import { html, A, F, $, BLOCKS, icon, ib, lookFor, areaColor, col, show, close, fields, values, item, add, commit, undoable, since, ui, md } from '../ui.js';
import { pebble } from '../climb.js';
import { today, weekOf, didDates, hm, sameName, logDid, askOf, amountText, amountsFor, quickTiles, setTiles, showTile, hideTile } from '../logic.js';
import { actDay, askFields, readAsk, timeFields, readTime, costFields } from './todo.js';
import { areas } from './rhythm.js';
import { didOther } from './day.js';

const all = () => S.items.filter(x => x.kind === 'rhythm'), tiles = () => quickTiles(S, actDay()), off = () => { const on = new Set(tiles()); return all().filter(r => !on.has(r)); };
const areaName = r => S.tabs.flatMap(t => t.blocks).find(b => b.id === r.block)?.title || '';
const onDay = (id, d) => S.entries.find(e => e.kind === 'did' && e.itemId === id && e.date === d);

BLOCKS.didrow = { name: 'Quick log', desc: 'One tap for what you did', render: b => {
  if (ui.sel > today() || !areas().length) return '';
  const week = weekOf(ui.sel), l = tiles(), act = r => {
    const e = onDay(r.id, ui.sel), n = didDates(S, r.id).filter(d => week.includes(d)).length, name = areaName(r);
    return html`<button class="act" data-push data-a="tile" data-x="${r.id}" aria-pressed="${!!e}" style="${col(areaColor(r.block))}"><span class="ico">${icon(e ? 'check' : lookFor(r.title, name))}</span>${pebble(ui.justDid === r.id && !!e)}<b>${r.title}</b><small>${(e && amountText(r, e)) || (n ? `${n}× this week` : name)}</small></button>`;
  }, out = l.map(act); ui.justDid = '';
  return html`<section class="log" data-b="${b.id}"><div class="ch"><h2>${ui.sel === today() ? b.title : 'Did something else?'}</h2><div class="acts"><button class="btn" data-a="tileNew">${icon('plus')}Add</button>${all().length ? html`<button class="btn" data-a="tileEdit">Edit</button>` : ''}</div></div>
    ${l.length ? html`<div class="actg">${out}</div>` : html`<div class="actg"><button class="act add1" data-a="tileNew">${icon('plus')}<small>Something you do often</small></button></div>`}</section>`;
} };

/* a tap */
A.tile = id => {
  const r = item(id); if (!r) return; if (askOf(r) === 'none') return A.did(id);
  const d = actDay(), e = onDay(id, d), had = e && amountText(r, e), count = askOf(r) === 'count';
  show(`${r.title}${d === today() ? '' : `, ${md(d)}`}`, html`<p class="mut sm">${had ? `${had} so far. Did more?` : count ? `How many ${r.unit}?` : 'How long?'}</p>
    <div class="amts">${amountsFor(S, r).map(n => html`<button class="btn" data-a="tileAmt" data-x="${id}|${n}">${had ? '+' : ''}${count ? n : hm(n)}</button>`)}</div>
    <form class="add" data-f="tileAmt" data-x="${id}"><input class="fi" name="n" type="number" inputmode="numeric" min="1" max="${count ? 100000 : 1440}" step="1" placeholder="${count ? 'Another number' : 'Other minutes'}" aria-label="${count ? `Number of ${r.unit}` : 'Minutes'}" autocomplete="off" required><button class="btn">Log</button></form>
    <div class="fa">${e ? html`<button class="btn d" data-a="tileTick" data-x="${id}">Not done</button><button class="btn" data-a="didNote" data-x="${e.id}">Edit details</button>` : html`<button class="btn" data-a="tileTick" data-x="${id}">${icon('check')}Just tick it</button>`}</div>`);
};
function log(id, n) {
  const r = item(id), d = actDay(), count = askOf(r) === 'count'; n = Math.min(count ? 1e5 : 1440, Math.round(+n)); if (!(n > 0)) return;
  close(); ui.justDid = id;
  undoable(`${r.title}: ${amountText(r, count ? { n } : { mins: n })}${d === today() ? '' : ` on ${md(d)}`}`, () => { logDid(S, item(id), d, '', count ? 0 : n, true, count ? n : 0); }, since(d), ['Add details', () => A.didNote(onDay(id, d)?.id)]);
}
A.tileAmt = x => log(...x.split('|'));
F.tileAmt = (v, id) => { log(id, v.n); };
A.tileTick = id => { close(); A.did(id); };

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
const says = r => ({ mins: 'minutes', count: r.unit, none: 'just a tick' }[askOf(r)]);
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
