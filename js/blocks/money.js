import { S } from '../db.js';
import { html, A, BLOCKS, card, check, ib, icon, empty, commit, undoable, form, edit, item, add, ui, cash, md, col, fmt, render, $ } from '../ui.js';
import { bar } from '../charts.js';
import { today, monthOf, addMonths, moneyFor, budgetFor, billPaid, billDue, cents, pct, catColor, catsOf, catName, uid } from '../logic.js';

A.month = n => { ui.month = addMonths(ui.month, +n); render(); };
A.budget = () => { const v0 = budgetFor(S, ui.month); edit(`${fmt(ui.month + '-01', { month: 'long' })} income and budget`, [{ name: 'income', label: 'Income', type: 'number', min: 0, step: '0.01', value: v0.income || '' }, { name: 'budget', label: 'Budget', type: 'number', min: 0, step: '0.01', value: v0.budget || '' }], v => { S.money.months[ui.month] = { income: Math.max(0, cents(v.income)), budget: Math.max(0, cents(v.budget)) }; commit(); }, { extra: html`<p class="mut sm" style="margin-top:10px">Later months use the same numbers until you change them.</p>` }); };
BLOCKS.money = { name: 'Money summary', desc: 'Left, income, spent and budget', render: () => {
  const m = moneyFor(S, ui.month), used = pct(m.spent, m.budget);
  return html`<section class="card" style="${col(used > 100 ? 'coral' : 'sage')}"><span class="lab">Left this month</span><div class="big num" style="font-size:44px;margin:2px 0 14px;overflow-wrap:anywhere">${cash(m.left)}</div><div class="stats"><div><span class="lab">Income</span><div class="big num">${cash(m.income)}</div></div><div><span class="lab">Spent</span><div class="big num">${cash(m.spent)}</div></div></div>${m.budget ? bar(used, 'Budget used') : ''}
    <div class="ch" style="margin:12px 0 0"><span class="mut sm">${m.budget ? `${used}% of ${cash(m.budget)} budget used${used > 100 ? `, over by ${cash(m.spent - m.budget)}` : ''}` : 'No budget set'}</span><button class="btn" data-a="budget">Edit</button></div></section>`;
} };
/* expenses: amount, reason, category, date */
const expFields = e => [{ name: 'amount', label: 'Amount', type: 'number', min: 0.01, step: '0.01', value: e?.amount, required: true, focus: !e }, { name: 'title', label: 'What was it for?', value: e?.title, required: true }, { name: 'cat', label: 'Category', type: 'cats', value: e?.cat, options: catsOf(S) }, { name: 'date', label: 'Date', type: 'date', value: e?.date || (ui.month === monthOf(today()) ? today() : ui.month + '-01'), required: true }];
const readExp = v => ({ title: v.title, amount: cents(v.amount), cat: catName(S, v.newcat || v.cat), date: v.date });
const valid = v => cents(v.amount) > 0 && v.title && v.date;
A.newExpense = () => form('New expense', expFields(), v => {
  if (!valid(v)) return false;
  const x = readExp(v); if (!x.cat) { $('#caterr').textContent = 'Pick a category, or type a new one.'; return false; }
  ui.month = monthOf(x.date); undoable(`${cash(x.amount)} for ${x.title}: logged`, () => { S.entries.push({ id: uid(), kind: 'expense', ...x }); });
});
A.editExpense = id => { const e = S.entries.find(x => x.id === id); edit('Edit expense', expFields(e), v => { if (!valid(v)) return false; const x = readExp(v); Object.assign(e, x, { cat: x.cat || e.cat }); commit(); }, { del: () => undoable('Expense deleted', () => { S.entries = S.entries.filter(x => x !== e); }) }); };
// Renaming to a name that exists joins the two.
A.editCat = c => form(`Rename ${c}`, [{ name: 'name', label: 'Category name', value: c, required: true }], v => { const n = v.name.toLowerCase() === c.toLowerCase() ? v.name.slice(0, 30) : catName(S, v.name); if (!n) return false; if (n !== c) undoable(`${c} is now ${n}`, () => { for (const e of S.entries) if (e.kind === 'expense' && e.cat === c) e.cat = n; }); }, { ok: 'Rename' });
A.moreExp = () => { ui.allExp = !ui.allExp; render(); };
BLOCKS.expenses = { name: 'Expenses', desc: 'Log what you spent, on what and when', render: b => {
  const l = moneyFor(S, ui.month).expenses;
  return card(b, html`${l.length ? html`<div class="big num" style="overflow-wrap:anywhere">${cash(l.reduce((a, e) => a + e.amount, 0))}</div><p class="mut sm">spent in ${fmt(ui.month + '-01', { month: 'long' })}</p><ul>${(ui.allExp ? l : l.slice(0, 10)).map(e => html`<li class="row" style="${col(catColor(e.cat))}"><button class="t" data-a="editExpense" data-x="${e.id}">${e.title}<small>${md(e.date)}</small></button><span class="tag cut"><i class="dot"></i><span>${e.cat}</span></span><span class="num">${cash(e.amount)}</span></li>`)}</ul>` : empty('No expenses this month. Tap + Expense to add one.')}${l.length > 10 ? html`<button class="btn" data-a="moreExp">${ui.allExp ? 'Show fewer' : `Show all ${l.length}`}</button>` : ''}`, html`<button class="btn" data-a="newExpense">${icon('plus')}Expense</button>`);
} };
BLOCKS.spending = { name: 'By category', desc: 'Spending by category', render: b => {
  const m = moneyFor(S, ui.month);
  return card(b, m.by.length ? m.by.map(([c, n]) => html`<div style="margin-bottom:13px;${col(catColor(c))}"><div class="ch" style="margin:0">${m.expenses.some(e => e.cat === c) ? html`<button class="t" data-a="editCat" data-x="${c}" aria-label="Rename ${c}">${c}</button>` : html`<span>${c}</span>`}<span class="mut num">${cash(n)} · ${pct(n, m.spent)}%</span></div>${bar(pct(n, m.spent), c)}</div>`) : empty('Nothing spent yet.'));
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
