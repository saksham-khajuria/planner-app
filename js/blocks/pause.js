// "On purpose": a small designed note that asks for a choice before drifting into something. A tap opens Plan today.
// Each theme has its own paper, drawing and words, with one line a day. The part in the middle is the one that stands out.
import { html, BLOCKS, ui, icon } from '../ui.js';
import { theme } from '../looks.js';
import { today, daysBetween } from '../logic.js';

const LINES = [['Choose your boulder. ', 'On purpose.', ''], ['Is this the hill I ', 'meant', ' to climb?'], ['Stop. Breathe. ', 'Then push.', ''], ['Not the nearest rock. ', 'The right one.', ''], ['My hill, ', 'my choice.', '']];
export const line = () => { const l = theme()?.pause || LINES; return l[Math.abs(daysBetween('2026-01-01', today())) % l.length]; };

const HILL = html`<svg class="art" viewBox="0 0 120 80" aria-hidden="true"><path d="M0 76Q58 74 84 46T120 24V80H0z" fill="var(--pc)" opacity=".28"/><path d="M0 76Q58 74 84 46T120 24" fill="none" stroke="var(--pc)" stroke-width="2.200" stroke-linecap="round"/><circle cx="73" cy="38" r="15" fill="var(--pc)"/><path d="M66 29l5 6 -3 6M71 35l8 1M80 45l-5 3" fill="none" stroke="var(--pp)" stroke-width="1.800" stroke-linecap="round"/></svg>`;
const POW = html`<svg class="art" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l9 19 18 -12 -2 21 22 0 -14 17 14 15 -21 3 4 21 -19 -9 -9 18 -10 -18 -19 10 3 -21 -22 -2 15 -16 -15 -17 22 -1 -3 -21 19 12z" fill="#19C2AE" stroke="#24104A" stroke-width="4" stroke-linejoin="round"/><path d="M45 27h13l-3 29h-7zM51.500 63a6 6 0 11-.1 0z" fill="#FFF6F0" stroke="#24104A" stroke-width="3" stroke-linejoin="round"/></svg>`;
const CLOUD = html`<svg class="art" viewBox="0 0 120 80" aria-hidden="true"><path d="M20 70Q60 58 118 72L112 79Q60 68 24 78z" fill="#14262B" opacity=".2"/><path d="M26 48a13 13 0 014 -25a21 21 0 0139 -5a15 15 0 0123 11a10 10 0 012 19z" fill="#FBF9EC" stroke="#28444A" stroke-width="2.200" stroke-linejoin="round"/><path d="M44 36q7 -8 14 0M64 38q6 -6 11 0" fill="none" stroke="#28444A" stroke-width="1.800" stroke-linecap="round" opacity=".5"/></svg>`;
const art = () => ({ hero: POW, shade: CLOUD }[document.documentElement.dataset.theme] || HILL);

BLOCKS.pause = { name: 'On purpose', desc: 'A note that asks you to choose, not drift', render: b => {
  if (ui.sel !== today()) return ''; const [a, m, z] = line();
  return html`<section class="card pause" data-b="${b.id}"><button data-a="planDay" aria-haspopup="dialog">${art()}<span class="say">${a}<em>${m}</em>${z}</span><span class="cta">Choose my day${icon('r')}</span></button></section>`;
} };
