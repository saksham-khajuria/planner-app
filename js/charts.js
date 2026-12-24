// Small drawings. Each chart shows one series and prints its values, so colour is never the only cue.
import { html, col, fmt } from './ui.js';
import { today, monthDays, weekStart, toDate } from './logic.js';

export const bar = (p, label = 'Progress') => html`<div class="bar" role="img" aria-label="${label}: ${p}%"><i style="width:${Math.min(100, p)}%"></i></div>`;
export function bars(data, label, max = 0, high = 88) {
  const top = Math.max(1, max, ...data.map(d => d.n));
  return html`<div class="bars" style="height:${high + 44}px" role="img" aria-label="${label}: ${data.map(d => `${d.label} ${d.text ?? d.n}`).join(', ')}">${data.map(d => html`<div class="${d.on ? 'on' : ''}"><b>${d.n ? d.text ?? d.n : ''}</b><i style="height:${Math.round((d.n / top) * high)}px"></i><span>${d.label}</span></div>`)}</div>`;
}
export function ring(p, body, w = 8, cls = '') {
  const r = 100 - w, c = 2 * Math.PI * r;
  return html`<div class="ring ${cls}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="${r}" stroke-width="${w}"/><circle class="f" cx="100" cy="100" r="${r}" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" ${p <= 0 ? html`style="opacity:0"` : ''}/></svg><div>${body}</div></div>`;
}
export const weekHead = () => html`${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => html`<span class="lab" aria-hidden="true">${d}</span>`)}`;
export function monthGrid(month, on, a, x) {
  const days = monthDays(month), lead = toDate(days[0]).getDay(), now = today();
  return html`<div class="cal mini">${weekHead()}${Array.from({ length: lead }, () => html`<span></span>`)}${days.map(d => html`<button type="button" class="cd" aria-pressed="${on.has(d)}" aria-label="${fmt(d, { month: 'long', day: 'numeric' })}" data-a="${a}" data-x="${x}|${d}" ${d > now ? html`disabled` : ''}>${+d.slice(8)}</button>`)}</div>`;
}
