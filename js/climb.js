// The climb: one man, one boulder, one hill a day. The day's score is how far up it is, and each thing done leaves a stone on the path.
import { html, col, $ } from './ui.js';
import { theme } from './looks.js';

export const phaseOf = h => (h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 16 ? 'day' : h >= 16 && h < 20 ? 'dusk' : 'night');
// The top of every sky is dark enough for white text.
const SKY = {
  dawn: { sky: ['#4B3F86', '#B0769F', '#FBC79C'], far: '#A07CAB', mid: '#74609A', hill: '#4A3A72', edge: '#F3B79A', orb: '#FFE6B8' },
  day: { sky: ['#3C5FA6', '#7C9FD6', '#F5D9C6'], far: '#97A6CF', mid: '#7480B4', hill: '#4C4C86', edge: '#F2D3BE', orb: '#FFF0BF' },
  dusk: { sky: ['#3C2F78', '#A35F96', '#FBA97C'], far: '#8A5F98', mid: '#614780', hill: '#38265C', edge: '#FFB48A', orb: '#FFD489' },
  night: { sky: ['#120E36', '#322665', '#70508F'], far: '#483873', mid: '#33285C', hill: '#201640', edge: '#9C86D6', orb: '#F4EDD8' },
};
/* the slope: a curve from the foot of the hill to the top */
const A0 = [88, 214], A1 = [215, 200], A2 = [318, 112], R = 25;
const on = t => [0, 1].map(i => (1 - t) ** 2 * A0[i] + 2 * t * (1 - t) * A1[i] + t * t * A2[i]);
const lean = t => { const [x, y] = [0, 1].map(i => 2 * (1 - t) * (A1[i] - A0[i]) + 2 * t * (A2[i] - A1[i])); return Math.atan2(y, x); };
const places = p => {
  const t = p / 100, [x, y] = on(t), a = lean(t), back = p >= 100 ? 62 : 45 - a * 17, r = v => Math.round(v * 10) / 10;
  return { rock: `translate(${r(x + Math.sin(a) * R)} ${r(y - Math.cos(a) * R)})`, man: `translate(${r(x - Math.cos(a) * back)} ${r(y - Math.sin(a) * back)}) rotate(${r(p >= 100 ? 0 : a * 57.3 * .6)})`, spin: `rotate(${r(p * 5.4)})` };
};
const MAN = html`<g class="push" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-1 -19L-7 -9L-15 1" stroke="#D99E78" stroke-width="5"/><path d="M1 -19L10 -12L5 1" stroke="#F0BD98" stroke-width="5"/><path d="M0 -20L11 -32" stroke="#FFF1DD" stroke-width="10"/><path d="M-3 -17L4 -13" stroke="#FFF1DD" stroke-width="8"/><path d="M11 -33L19 -25L27 -29" stroke="#F0BD98" stroke-width="4"/><circle cx="17" cy="-41" r="5.500" fill="#F0BD98"/><path d="M12 -42a5.500 5.500 0 019 -4M20 -37q-2 3 -5 1" stroke="#4A2F3C" stroke-width="3.500"/></g>`;
const TOP = html`<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-1 -20L-6 1M1 -20L6 1" stroke="#F0BD98" stroke-width="5"/><path d="M0 -19V-33" stroke="#FFF1DD" stroke-width="11"/><path d="M-4 -34L-13 -47M4 -34L13 -47" stroke="#F0BD98" stroke-width="4"/><circle cx="0" cy="-44" r="5.500" fill="#F0BD98"/><path d="M-5 -46a5.500 5.500 0 0110 0" stroke="#4A2F3C" stroke-width="3.500"/></g>`;
const star = (x, y, i) => html`<circle class="star${i % 3}" cx="${x}" cy="${y}" r="${1 + (i % 2) * .5}" fill="#fff" opacity=".75"/>`;

// done: the colours of what was finished, in order
export function scene(p, done, phase) {
  const s = SKY[phase], night = phase === 'night', at = places(p), top = p >= 100, stones = done.slice(-9), sun = phase === 'day' ? 104 : 150, line = `M0 222Q60 216 ${A0.join(' ')}Q${A1.join(' ')} ${A2.join(' ')}Q340 98 362 108Q386 122 400 120`;
  return html`<svg class="scene" data-to="${p}" viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x2="0" y2="1"><stop offset=".08" stop-color="${s.sky[0]}"/><stop offset=".45" stop-color="${s.sky[1]}"/><stop offset=".85" stop-color="${s.sky[2]}"/></linearGradient><radialGradient id="glow"><stop stop-color="${s.orb}" stop-opacity=".75"/><stop offset="1" stop-color="${s.orb}" stop-opacity="0"/></radialGradient><linearGradient id="hill" x2="0" y2="1"><stop stop-color="${s.hill}"/><stop offset="1" stop-color="#150D29"/></linearGradient><radialGradient id="stone" cx=".35" cy=".28" r=".85"><stop stop-color="#FFE2BD"/><stop offset=".5" stop-color="#E0A47C"/><stop offset="1" stop-color="#8E5868"/></radialGradient></defs>
    <rect width="400" height="250" fill="url(#sky)"/>${night ? [[16, 140], [384, 60], [196, 122], [188, 30], [214, 84], [258, 26], [300, 52], [366, 74], [386, 18], [238, 112]].map(([x, y], i) => star(x, y, i)) : ''}
    ${night ? html`<circle cx="350" cy="46" r="44" fill="url(#glow)" opacity=".5"/><path d="M356 33a15 15 0 100 26a18 18 0 010 -26z" fill="${s.orb}"/>` : html`<circle cx="150" cy="${sun}" r="${top ? 110 : 74}" fill="url(#glow)"/><circle cx="150" cy="${sun}" r="19" fill="${s.orb}"/>`}
    <g class="cloud" fill="#fff" opacity="${night ? .09 : .34}"><path d="M262 40a10 10 0 0117 -8a14 14 0 0126 2a9 9 0 0111 6z"/><path d="M212 74a8 8 0 0114 -6a11 11 0 0121 1a7 7 0 018 5z"/></g>
    <path d="M0 176L46 146L78 166L124 134L176 172L226 142L300 176L400 140V250H0z" fill="${s.far}"/><path d="M0 200L60 172L112 192L170 164L240 196L400 170V250H0z" fill="${s.mid}"/>
    <path d="${line}V250H0z" fill="url(#hill)"/><path d="${line}" fill="none" stroke="${s.edge}" stroke-width="2" opacity=".7"/><path d="M344 101v-24" stroke="${s.edge}" stroke-width="2" stroke-linecap="round"/><path class="flag" d="M345 77l15 5l-15 6z" fill="${top ? '#FFD489' : s.edge}"/>
    ${stones.map((c, i) => { const t = Math.max(0, p / 100 - .24) * (i + 1) / (stones.length + 1), [x, y] = p > 30 ? on(t) : [10 + i * 6.5, 221 - i * .6]; return html`<ellipse cx="${x.toFixed(1)}" cy="${(y - 3).toFixed(1)}" rx="5.500" ry="4" style="fill:var(--c);${col(c)}"/>`; })}
    <g id="man" transform="${at.man}">${top ? TOP : MAN}</g><g id="rock" transform="${at.rock}"><circle r="${R}" fill="url(#stone)"/><g id="spin" transform="${at.spin}" fill="none" stroke="#6E4152" stroke-width="1.800" stroke-linecap="round" opacity=".45"><path d="M-19 -6l7 3l2 7M12 -18l-3 6l5 4M4 20l2 -6l8 -1M-10 15l-4 -3"/></g><text y="5" text-anchor="middle">${p}%</text></g></svg>`;
}
// Push the boulder from where it was last seen to where it is now.
let last = 0, run = 0;
export function roll() {
  const s = $('#view .scene:has(#rock)'); if (!s) return; const from = last, to = +s.dataset.to; last = to; cancelAnimationFrame(run);
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const start = performance.now(), long = Math.min(1600, 700 + Math.abs(to - from) * 12), [man, rock, spin] = ['#man', '#rock', '#spin'].map(k => s.querySelector(k));
  const put = p => { const a = places(p); man.setAttribute('transform', a.man); rock.setAttribute('transform', a.rock); spin.setAttribute('transform', a.spin); };
  const step = now => { const k = Math.min(1, Math.max(0, (now - start) / long)), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; put(from + (to - from) * e); if (k < 1 && s.isConnected) run = requestAnimationFrame(step); else s.classList.remove('going'); };
  s.classList.add('going'); put(from); run = requestAnimationFrame(step);
}
// The stone in the corner of a tile, and one day of the week: the higher the stone, the more was done.
export const pebble = fresh => theme() ? theme().mark(fresh) : html`<svg class="pebble ${fresh ? 'new' : ''}" viewBox="0 0 40 30" aria-hidden="true"><path d="M3 21q-1 -13 12 -17q15 -4 21 9q4 14 -13 15q-18 1 -20 -7z"/><path d="M11 12q4 -5 10 -4" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".45"/></svg>`;
export const slope = p => { if (theme()) return theme().week(p); const t = Math.min(100, p || 0) / 100; return html`<svg class="slope" viewBox="0 0 28 20" aria-hidden="true"><path d="M2 18L26 9" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" opacity=".4"/><circle cx="${(5 + 17 * t).toFixed(1)}" cy="${(12.4 - 6.4 * t).toFixed(1)}" r="4" class="${p ? 'up' : ''}"/></svg>`; };

// A few chips fly from the thing just ticked.
export function chips(x, y) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const l = theme(); if (l) l.cheer(x, y); if (l && !l.chips) return;
  ['coral', 'peach', 'plum', 'amber', 'rose', 'sand', 'coral', 'amber', 'plum', 'peach'].forEach((c, i, l) => {
    const n = document.createElement('i'), a = (i / l.length) * 6.28 + .3, far = 44 + (i % 3) * 20, dx = Math.cos(a) * far, dy = Math.sin(a) * far; n.className = 'chipfly'; n.style.cssText = `left:${x}px;top:${y}px;${col(c)}`; document.body.append(n);
    n.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(${dx}px,${dy - 18}px) rotate(${a * 90}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${dx * 1.2}px,${dy + 34}px) rotate(${a * 160}deg) scale(.7)`, opacity: 0 }], { duration: 850, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => n.remove();
  });
}
