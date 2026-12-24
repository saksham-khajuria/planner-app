// Small drawings. Each chart shows one series and prints its values, so colour is never the only cue.
import { html, col, fmt } from './ui.js';
import { today, weekOf, monthDays, monday, toDate } from './logic.js';

export const bar = (p, label = 'Progress') => html`<div class="bar" role="img" aria-label="${label}: ${p}%"><i style="width:${Math.min(100, p)}%"></i></div>`;
export function bars(data, label, max = 0) {
  const top = Math.max(1, max, ...data.map(d => d.n));
  return html`<div class="bars" role="img" aria-label="${label}: ${data.map(d => `${d.label} ${d.n}`).join(', ')}">${data.map(d => html`<div class="${d.on ? 'on' : ''}"><b>${d.n || ''}</b><i style="height:${Math.round((d.n / top) * 88)}px"></i><span>${d.label}</span></div>`)}</div>`;
}
export function ring(p, body, w = 8, cls = '') {
  const r = 100 - w, c = 2 * Math.PI * r;
  return html`<div class="ring ${cls}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="${r}" stroke-width="${w}"/><circle class="f" cx="100" cy="100" r="${r}" stroke-width="${w}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" ${p <= 0 ? html`style="opacity:0"` : ''}/></svg><div>${body}</div></div>`;
}
export const weekGrid = (date, on, a, x, name) => html`<div class="hab">${weekOf(date).map(d => html`<button type="button" data-d="${fmt(d, { weekday: 'narrow' })}" aria-pressed="${on.has(d)}" aria-label="${name}, ${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}" data-a="${a}" data-x="${x}|${d}" ${d > today() ? html`disabled` : ''}></button>`)}</div>`;
export const weekHead = () => html`${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => html`<span class="lab" aria-hidden="true">${d}</span>`)}`;
export function monthGrid(month, on, a, x) {
  const days = monthDays(month), lead = (toDate(days[0]).getDay() + 6) % 7, now = today();
  return html`<div class="cal mini">${weekHead()}${Array.from({ length: lead }, () => html`<span></span>`)}${days.map(d => html`<button type="button" class="cd" aria-pressed="${on.has(d)}" aria-label="${fmt(d, { month: 'long', day: 'numeric' })}" data-a="${a}" data-x="${x}|${d}" ${d > now ? html`disabled` : ''}>${+d.slice(8)}</button>`)}</div>`;
}
// Five stones; each fills in as the score passes another 20%.
export function pebbles(p) {
  const stones = [[196, 46, 'sage', 0], [160, 42, 'peach', -7], [132, 38, 'sand', 6], [100, 33, 'coral', -5], [66, 27, 'rose', 4]];
  let y = 214;
  const out = stones.map(([w, h, c, dx], i) => {
    y -= h - 2; const x = 130 - w / 2 + dx, f = Math.max(0, Math.min(1, (p - i * 20) / 20)), rx = w / 2, ry = h * .54;
    return html`<g transform="rotate(${[0, -2, 2, -3, 3][i]} 130 ${y + h / 2})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${ry}" fill="#E4DFD7"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${ry}" style="fill:var(--c);${col(c)}" opacity="${f}"/><path d="M${x + w * .24} ${y + h * .27}q${w * .18} ${-h * .14} ${w * .36} ${-h * .04}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/></g>`;
  });
  return html`<svg viewBox="0 0 260 225" role="img" aria-label="${p}% of the day done"><ellipse cx="130" cy="214" rx="104" ry="6" fill="#5B4030" opacity=".1"/>${out}</svg>`;
}
