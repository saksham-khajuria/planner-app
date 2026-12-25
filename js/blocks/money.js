import { S } from '../db.js';
import { html, A, BLOCKS, card, check, ib, icon, empty, commit, undoable, form, edit, item, add, ui, cash, md, col, fmt, render, $ } from '../ui.js';
import { bar, bars } from '../charts.js';
import { today, monthOf, moneyFor, budgetFor, spentIn, spanRange, spanMove, billPaid, billDue, cents, pct, catColor, catsOf, catName, uid, costOwner, setCost, logCost } from '../logic.js';

A.month = n => { ui.at = spanMove(ui.span, ui.at, +n, today()); ui.allExp = false; render(); };
A.span = v => { ui.span = v; ui.allExp = false; render(); };
A.cat = c => { ui.cat = ui.cat === c ? '' : c; ui.allExp = false; render(); };
A.budget = () => { const v0 = budgetFor(S, ui.month); edit(`${fmt(ui.month + '-01', { month: 'long' })} income and budget`, [{ name: 'income', label: 'Income', type: 'number', min: 0, step: '0.01', value: v0.income || '' }, { name: 'budget', label: 'Budget', type: 'number', min: 0, step: '0.01', value: v0.budget || '' }], v => { S.money.months[ui.month] = { income: Math.max(0, cents(v.income)), budget: Math.max(0, cents(v.budget)) }; commit(); }, { extra: html`<p class="mut sm" style="margin-top:10px">Later months use the same numbers until you change them.</p>` }); };
BLOCKS.money = { name: 'Money summary', desc: 'Left, income, spent and budget', render: () => {
  const m = moneyFor(S, ui.month), used = pct(m.spent, m.budget);
  return html`<section class="card" style="${col(used > 100 ? 'coral' : 'sage')}"><span class="lab">Left this month</span><div class="big num" style="font-size:44px;margin:2px 0 14px;overflow-wrap:anywhere">${cash(m.left)}</div><div class="stats"><div><span class="lab">Income</span><div class="big num">${cash(m.income)}</div></div><div><span class="lab">Spent</span><div class="big num">${cash(m.spent)}</div></div></div>${m.budget ? bar(used, 'Budget used') : ''}
    <div class="ch" style="margin:12px 0 0"><span class="mut sm">${m.budget ? `${used}% of ${cash(m.budget)} budget used${used > 100 ? `, over by ${cash(m.spent - m.budget)}` : ''}` : 'No budget set'}</span><button class="btn" data-a="budget">Edit</button></div></section>`;
} };
/* expenses: amount, reason, category, date */
const inSpan = d => { const r = spanRange(ui.span, ui.at); return d >= r.from && d <= r.to; };
const expFields = e => [{ name: 'amount', label: 'Amount', type: 'number', min: 0.01, step: '0.01', value: e?.amount, required: true, focus: !e }, { name: 'title', label: 'What was it for?', value: e?.title, required: true }, { name: 'cat', label: 'Category', type: 'cats', value: e ? e.cat : ui.cat, options: catsOf(S) }, { name: 'date', label: 'Date', type: 'date', value: e?.date || (inSpan(today()) ? today() : spanRange(ui.span, ui.at).from), required: true }];
const readExp = v => ({ title: v.title, amount: cents(v.amount), cat: catName(S, v.newcat || v.cat), date: v.date });
const valid = v => cents(v.amount) > 0 && v.title && v.date;
A.newExpense = () => form('New expense', expFields(), v => {
  if (!valid(v)) return false;
  const x = readExp(v); if (!x.cat) { $('#caterr').textContent = 'Pick a category, or type a new one.'; return false; }
  if (!inSpan(x.date)) ui.at = x.date; if (ui.cat !== x.cat) ui.cat = ''; undoable(`${cash(x.amount)} for ${x.title}: logged`, () => { S.entries.push({ id: uid(), kind: 'expense', ...x }); });
});
A.editExpense = id => { const e = S.entries.find(x => x.id === id), from = costOwner(S, e);
  // The price of something done: change it here or there, it is the same number.
  if (from) return edit(e.title, expFields(e).filter(f => ['amount', 'cat'].includes(f.name)), v => { if (!(cents(v.amount) > 0)) return false; from.cost = cents(v.amount); from.costCat = catName(S, v.newcat || v.cat) || e.cat; logCost(S, from); commit(); }, { extra: html`<p class="mut sm" style="margin-top:10px">Logged when you did this on ${md(e.date)}.</p>`, del: () => undoable(`Price removed. ${e.title} is still done.`, () => { const k = costOwner(S, e); setCost(k, 0); logCost(S, k); }) });
  edit('Edit expense', expFields(e), v => { if (!valid(v)) return false; const x = readExp(v); Object.assign(e, x, { cat: x.cat || e.cat }); commit(); }, { del: () => undoable('Expense deleted', () => { S.entries = S.entries.filter(x => x !== e); }) }); };
// Renaming to a name that exists joins the two.
A.editCat = c => form(`Rename ${c}`, [{ name: 'name', label: 'Category name', value: c, required: true }], v => { const n = v.name.toLowerCase() === c.toLowerCase() ? v.name.slice(0, 30) : catName(S, v.name); if (!n) return false; if (n !== c) undoable(`${c} is now ${n}`, () => { for (const e of S.entries) if (e.kind === 'expense' && e.cat === c) e.cat = n; if (ui.cat === c) ui.cat = n; }); }, { ok: 'Rename' });
A.moreExp = () => { ui.allExp = !ui.allExp; render(); };
// One card for the whole picture (total, over time, by category), then the expenses behind it.
const few = n => (n >= 1e4 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${Math.round(n / 100) / 10}k` : `${Math.round(n) || '<1'}`);
const spanName = r => (ui.span === 'year' ? r.from.slice(0, 4) : ui.span === 'month' ? fmt(r.from, { month: 'long', year: 'numeric' }) : `${md(r.from)} – ${md(r.to)}`);
BLOCKS.expenses = { name: 'Expenses', desc: 'Spending by week, month or year, and by category', render: b => {
  const m = spentIn(S, ui.span, ui.at, ui.cat), now = today(), own = ui.cat && S.entries.some(e => e.kind === 'expense' && e.cat === ui.cat);
  const row = e => { const paid = e.kind === 'paid', open = !paid || item(e.ref), body = html`<span class="tx">${e.title}</span><small>${ui.cat ? '' : `${e.cat} · `}${md(e.date)}</small>`; return html`<li class="row" style="${col(catColor(e.cat))}"><i class="dot"></i>${open ? html`<button class="t" data-a="${paid ? 'editBill' : 'editExpense'}" data-x="${paid ? e.ref : e.id}">${body}</button>` : html`<span class="t">${body}</span>`}<span class="num">${cash(e.amount)}</span></li>`; };
  return html`<section class="card" data-b="${b.id}" style="${col(ui.cat ? catColor(ui.cat) : 'slate')}"><div class="seg" role="group" aria-label="Show">${['week', 'month', 'year'].map(v => html`<button data-a="span" data-x="${v}" aria-pressed="${ui.span === v}">${v[0].toUpperCase() + v.slice(1)}</button>`)}</div>
    <div class="pick1">${ib('l', `Previous ${ui.span}`, 'month', -1)}<b>${spanName(m)}</b>${ib('r', `Next ${ui.span}`, 'month', 1)}</div>
    <div class="ch" style="margin:0"><div style="min-width:0"><div class="big num" style="overflow-wrap:anywhere">${cash(m.total)}</div><p class="mut sm">${ui.cat || 'Total spent'}</p></div><button class="btn" data-a="newExpense">${icon('plus')}Expense</button></div>
    ${m.total ? bars(m.parts.map(p => ({ n: p.n, text: few(p.n), label: p.label, on: now >= p.from && now <= p.to })), `Spent, ${spanName(m)}`, 0, 52) : ''}
    ${m.by.length ? html`<div class="catl">${m.by.map(([c, n]) => html`<button data-a="cat" data-x="${c}" aria-pressed="${c === ui.cat}" class="${ui.cat && c !== ui.cat ? 'dim' : ''}" style="${col(catColor(c))}"><i class="dot"></i><span class="t">${c}</span><span class="num">${cash(n)}</span><span class="mut sm num pc1">${pct(n, m.all)}%</span></button>`)}</div>` : ''}
    ${ui.cat ? html`<div class="add"><button class="btn" data-a="cat" data-x="${ui.cat}">Show all</button>${own ? html`<button class="btn" data-a="editCat" data-x="${ui.cat}">Rename</button>` : ''}</div>` : ''}</section>
    ${card({ ...b, title: ui.cat || b.title }, html`${m.list.length ? html`<ul>${(ui.allExp ? m.list : m.list.slice(0, 10)).map(row)}</ul>` : empty(`Nothing spent${ui.cat ? ' on this' : ''} in ${spanName(m)}.`)}${m.list.length > 10 ? html`<button class="btn" data-a="moreExp">${ui.allExp ? 'Show fewer' : `Show all ${m.list.length}`}</button>` : ''}`, m.list.length ? html`<span class="mut sm num">${m.list.length}</span>` : '')}`;
} };
const billFields = b => [{ name: 'title', label: 'Name', value: b?.title, required: true }, { name: 'amount', label: 'Amount', type: 'number', min: 0, step: '0.01', value: b?.amount, required: true }, { name: 'day', label: 'Due on day of the month', type: 'number', min: 1, max: 31, value: b?.day ?? 1, required: true }];
const readBill = v => ({ title: v.title, amount: Math.max(0, cents(v.amount)), day: Math.min(31, Math.max(1, Math.round(+v.day) || 1)) });
A.newBill = () => form('New bill', billFields(), v => { if (!v.title) return false; add({ kind: 'bill', from: ui.month, ...readBill(v) }); commit(); });
A.editBill = id => { const b = item(id); edit('Edit bill', billFields(b), v => { if (!v.title) return false; Object.assign(b, readBill(v)); commit(); }, { del: () => undoable('Bill deleted. Past payments are kept.', () => { S.items = S.items.filter(i => i !== b); }) }); };
A.bill = id => { const b = item(id), p = billPaid(S, id, ui.month); undoable(`${b.title}: ${p ? 'not paid' : 'paid'}`, () => { if (p) S.entries = S.entries.filter(e => e !== p); else S.entries.push({ id: uid(), kind: 'paid', ref: id, month: ui.month, date: today(), title: b.title, amount: b.amount }); }); };
BLOCKS.bills = { name: 'Bills', desc: 'Monthly bills and subscriptions', render: b => {
  const l = S.items.filter(x => x.kind === 'bill' && x.from <= ui.month).sort((x, y) => x.day - y.day);
  return card(b, l.length ? html`<ul>${l.map(x => { const p = billPaid(S, x.id, ui.month), d = billDue(x, ui.month); return html`<li class="row ${p ? 'done' : ''}">${check(p, 'bill', x.id, `${x.title} paid`)}<button class="t" data-a="editBill" data-x="${x.id}"><span class="tx">${x.title}</span><small>${p ? `Paid ${md(p.date)}` : `${d < today() ? 'Overdue, was due' : 'Due'} ${md(d)}`}</small></button><span class="num">${cash(p ? p.amount : x.amount)}</span></li>`; })}</ul>` : empty('No bills yet. Tap + Bill to add one.'), html`<button class="btn" data-a="newBill">${icon('plus')}Bill</button>`);
} };
