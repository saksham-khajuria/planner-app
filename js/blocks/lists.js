// Lists: things to buy, or to do one day. A tile near the end of Life and one page. Nothing here is due, scored or on Today until it gets a day.
import { S } from '../db.js';
import { html, A, F, BLOCKS, PAGES, tile, card, check, ib, icon, empty, addForm, commit, undoable, form, edit, item, ui, col, cash, plural, short, toast, render } from '../ui.js';
import { today, uid, listOf, wantsIn, tripFor, tripTakes, addWants, planTrip, finishTrip, takeWant, setCost, dayOf, sameName } from '../logic.js';
import { costFields, costText, actDay } from './todo.js';

const HUE = ['sage', 'peach', 'plum', 'slate', 'rose', 'amber'], hue = l => HUE[S.lists.indexOf(l) % HUE.length];
const day = d => (d === today() ? 'Today' : short(d));
const shown = id => listOf(S, id) || listOf(S, ui.listAt) || S.lists[0];

BLOCKS.lists = { name: 'Lists', desc: 'A tile for things to buy, or to do one day', render: b => tile('lists|', b.title, S.lists.map(l => [l, wantsIn(S, l.id).length]).filter(([, n]) => n).map(([l, n]) => `${l.title} ${n}`).join(' · ') || 'Nothing on them yet', null, '', 'bag', 'sand'),
  full: b => card(b, html`<ul>${S.lists.map(l => { const w = wantsIn(S, l.id), t = tripFor(S, l.id); return html`<li class="row" style="${col(hue(l))}"><i class="dot"></i><button class="t" data-a="page" data-x="lists|${l.id}"><span class="tx">${l.title}</span><small class="one">${[t && day(dayOf(t)), w.map(x => x.title).join(', ') || 'Empty'].filter(Boolean).join(' · ')}</small></button><span class="mut sm num">${w.length || ''}</span></li>`; })}</ul>`, html`<button class="btn" data-a="page" data-x="lists|">Open</button>`) };

const wantRow = l => x => html`<li class="row ${x.got ? 'done' : ''}" style="${col(hue(l))}">${check(x.got, l.trip ? 'wantTick' : 'wantGot', x.id, x.title)}<button class="t" data-a="editWant" data-x="${x.id}"><span class="tx">${x.title}</span>${x.cost ? html`<small>${cash(x.cost)}</small>` : ''}${x.note ? html`<small class="note">${x.note}</small>` : ''}</button>${l.trip ? '' : ib('cal', `Pick a day for ${x.title}`, 'wantDay', x.id)}</li>`;
PAGES.lists = id => {
  const l = shown(id); if (l) ui.listAt = l.id;
  const w = l ? wantsIn(S, l.id) : [], t = l && tripFor(S, l.id), n = w.filter(x => x.got).length;
  return { title: 'Lists', color: l ? hue(l) : 'sand', body: html`<div class="chips lst" role="group" aria-label="Lists">${S.lists.map(k => { const c = wantsIn(S, k.id).length; return html`<button class="chip" data-a="listAt" data-x="${k.id}" aria-pressed="${k === l}">${k.title}${c ? html`<span class="mut num">${c}</span>` : ''}</button>`; })}<button class="chip new" data-a="newList">${icon('plus')}New list</button></div>
    ${l ? card(l, html`${l.trip ? html`<div class="add trip"><button class="btn" data-a="tripDay" data-x="${l.id}">${icon('cal')}${t ? day(dayOf(t)) : 'Pick a day'}</button><button class="btn p" data-a="tripDone" data-x="${l.id}" ${w.length || t ? '' : html`disabled`}>${icon('check')}${n && n < w.length ? `Done with ${n}` : 'Done'}</button></div>` : ''}${addForm('want', l.id, l.trip ? 'Milk, eggs, bread' : /want|idea|some/i.test(l.title) ? 'Something to do one day' : 'Something to buy one day')}
      ${w.length ? html`<ul>${w.map(wantRow(l))}</ul>` : empty(l.trip ? 'Empty. Add things as you think of them.' : 'Nothing here yet.')}`, ib('edit', `Edit ${l.title}`, 'editList', l.id)) : html`<section class="card">${empty('No lists yet. Tap New list to make one.')}</section>`}` };
};
A.listAt = id => { const p = ui.pages.at(-1); if (p?.k === 'lists') p.id = id; ui.listAt = id; render(); };
F.want = (v, id) => { const l = listOf(S, id); if (!v.title || !l) return; const { had, added } = addWants(S, l, v.title); commit(); if (had.length && !added.length) toast(`${had.map(x => x.title).join(', ')}: already on the list`); return true; };
A.wantTick = id => { const x = item(id); if (x.got) delete x.got; else x.got = true; commit(); };
A.wantGot = id => { const w = item(id), d = actDay(); let x; undoable(`${w.title}: done${costText(w)}`, () => { x = takeWant(S, item(id), { done: d }); }, [d], w.cost ? null : ['Add price', () => A.price(x.id)]); };
A.wantDay = id => form('When will you do it?', [{ name: 'day', label: item(id).title, type: 'date', value: today(), required: true }], v => { if (!v.day) return false; undoable(`${item(id).title}: ${day(v.day).toLowerCase() === 'today' ? 'today' : day(v.day)}. It is a to-do now`, () => { takeWant(S, item(id), { day: v.day }); }, v.day <= today() ? [v.day] : []); }, { ok: 'Save' });
A.editWant = id => { const x = item(id); edit(x.title, [{ name: 'title', label: 'What', value: x.title, required: true }, { name: 'note', label: 'Note (optional)', type: 'area', value: x.note }, ...costFields(x), { name: 'list', label: 'List', type: 'select', value: x.list, options: S.lists.map(l => [l.id, l.title]) }],
  v => { if (!v.title) return false; x.title = v.title; x.note = v.note; setCost(x, v.cost, v.costCat); if (x.list !== v.list) { x.list = v.list; delete x.got; } commit(); }, { del: () => undoable(`${x.title}: deleted`, () => { S.items = S.items.filter(i => i !== x); }) }); };

/* a list that is finished in one go */
A.tripDay = id => { const l = listOf(S, id), t = tripFor(S, id), was = t && dayOf(t), set = d => undoable(d ? `${l.title}: ${d === today() ? 'today' : day(d)}` : `${l.title}: no day`, () => { planTrip(S, listOf(S, id), d); }, [was, d].filter(k => k && k <= today()));
  form(`When: ${l.title}`, [{ name: 'day', label: 'Day', type: 'date', value: was || today(), required: true }], v => (v.day ? set(v.day) : false), { ok: 'Save', extra: html`<p class="mut sm" style="margin-top:10px">It shows on Today that day.</p>${t ? html`<button type="button" class="btn" style="margin-top:12px" data-a="tripOff">No day</button>` : ''}` });
  A.tripOff = () => { A.close(); set(''); }; };
A.tripDone = id => {
  const l = listOf(S, id), all = wantsIn(S, id), n = tripTakes(S, id).length, d = actDay(), was = tripFor(S, id);
  form(`${l.title}: done`, costFields(was, { focus: true }), v => { let x; undoable(`${l.title}: done${+v.cost > 0 ? `, ${cash(+v.cost)} logged in Money` : ''}`, () => { x = finishTrip(S, listOf(S, id), d, +v.cost > 0 ? v.cost : 0, v.costCat).trip; }, [d, was && dayOf(was)].filter(k => k && k <= today()), +v.cost > 0 || was?.cost ? null : ['Add price', () => A.price(x.id)]); },
    { ok: 'Done', extra: all.length ? html`<p class="mut sm" style="margin-top:12px">${n < all.length ? `Takes off the ${n} ticked. ${all.length - n} ${all.length - n === 1 ? 'stays' : 'stay'} for next time.` : `Empties the list: ${plural(n, 'thing')}.`}</p>` : '' });
};

/* the lists themselves */
const listFields = l => [{ name: 'title', label: 'Name', value: l?.title, required: true, focus: !l }, { name: 'trip', label: 'How it gets done', type: 'select', value: l?.trip ? '1' : '', options: [['', 'One thing at a time, like shopping'], ['1', 'All in one go, like groceries']] }];
// From the Lists page, the + window and Add a block. It opens the new list. `first` is what was already typed for it, or a to-do that moves there.
export const makeList = first => form('New list', listFields(), v => {
  if (!v.title) return false; const title = v.title.slice(0, 40), had = S.lists.find(l => sameName(l.title, title)), l = had || { id: uid(), title, trip: !!v.trip };
  if (!had || first) undoable(had ? `${first.title}: on ${l.title}` : `${l.title}: list added`, () => { if (!had) S.lists.push(l); if (first) (first.put || (k => addWants(S, k, first.title, first.note ? { note: first.note } : {})))(listOf(S, l.id)); }, first?.dates); else toast(`You already have ${l.title}`);
  if (ui.pages.at(-1)?.k === 'lists') A.listAt(l.id); else A.page(`lists|${l.id}`);
}, { extra: first ? html`<p class="mut sm" style="margin-top:12px">${first.title} goes on it.</p>` : '' });
A.newList = () => makeList();
A.editList = id => { const l = listOf(S, id), n = wantsIn(S, id).length; edit('Edit list', listFields(l), v => { if (!v.title) return false; const t = tripFor(S, id); l.title = v.title.slice(0, 40); l.trip = !!v.trip; if (t) { if (l.trip) t.title = l.title; else planTrip(S, l, ''); } if (!l.trip) for (const x of wantsIn(S, id)) delete x.got; commit(); },
  { del: () => undoable(`${l.title}: deleted${n ? `, with ${plural(n, 'thing')}` : ''}`, () => { planTrip(S, l, ''); S.items = S.items.filter(x => !(x.kind === 'want' && x.list === id)); S.lists = S.lists.filter(k => k.id !== id); }) }); };
