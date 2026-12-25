// Sidetrack, the hero of the second theme: an original character who splits into echoes to do everything at once,
// then pulls them together and locks on to one thing. Every page has its own scene. All of it is drawn here.
import { html, col, $ } from './ui.js';

const INK = '#24104A', VIOLET = '#7B3FF2', SUN = '#FFD02E', TEAL = '#19C2AE', CORAL = '#FF6B57', PINK = '#FF9CCB', PAPER = '#FFF0E4', SKIN = '#B9784E';
const pts = l => l.map(p => p.join(' ')).join('L');

/* the figure: joints in, drawing out. y goes up as it gets smaller and the feet are near 0. `flat` draws an echo. */
const POSE = {
  run: { hip: [0, -30], neck: [7, -52], head: [12, -63], af: [[17, -43], [27, -51]], ab: [[-7, -46], [-13, -34]], lf: [[15, -26], [19, -9]], lb: [[-5, -15], [-20, -13]] },
  leap: { hip: [0, -34], neck: [12, -53], head: [19, -62], af: [[25, -58], [38, -67]], ab: [[-2, -60], [-15, -66]], lf: [[17, -33], [29, -23]], lb: [[-11, -25], [-28, -21]] },
  win: { hip: [0, -30], neck: [0, -53], head: [1, -65], af: [[14, -62], [17, -79]], ab: [[-15, -43], [-5, -33]], lf: [[7, -15], [10, -2]], lb: [[-7, -15], [-11, -2]] },
  sit: { hip: [0, -18], neck: [3, -41], head: [7, -52], af: [[12, -29], [25, -31]], ab: [[8, -27], [21, -27]], lf: [[17, -19], [16, -2]], lb: [[13, -16], [9, -2]] },
  lift: { hip: [0, -27], neck: [0, -50], head: [1, -61], af: [[15, -56], [15, -75]], ab: [[-15, -56], [-15, -75]], lf: [[10, -15], [11, -2]], lb: [[-10, -15], [-12, -2]] },
  float: { hip: [0, -15], neck: [0, -39], head: [1, -50], af: [[15, -29], [21, -16]], ab: [[-15, -29], [-21, -16]], lf: [[19, -9], [0, -3]], lb: [[-19, -9], [3, -4]] },
  toss: { hip: [0, -30], neck: [0, -53], head: [1, -64], af: [[15, -48], [25, -60]], ab: [[-15, -48], [-25, -60]], lf: [[8, -16], [12, -2]], lb: [[-6, -15], [-10, -2]] },
  skate: { hip: [-3, -21], neck: [8, -40], head: [14, -50], af: [[21, -38], [33, -43]], ab: [[-5, -43], [-18, -47]], lf: [[13, -20], [14, -4]], lb: [[-13, -14], [-12, -3]] },
  reach: { hip: [0, -30], neck: [5, -52], head: [9, -63], af: [[18, -53], [30, -56]], ab: [[-9, -43], [-3, -32]], lf: [[9, -16], [13, -2]], lb: [[-5, -15], [-11, -2]] },
};
function figure(name, flat) {
  const p = POSE[name], c = k => flat || k, limb = (a, l, w, k) => { const d = `M${pts([a, ...l])}`; return html`<path d="${d}" stroke="${c(INK)}" stroke-width="${w + 3.4}"/><path d="${d}" stroke="${c(k)}" stroke-width="${w}"/>`; };
  const shoe = ([x, y], k) => limb([x - 1, y], [[x + 6, y + .5]], 4.4, k), [nx, ny] = p.neck, [hx, hy] = p.hip, [ax, ay] = p.af[1], [bx, by] = p.ab[1];
  const shoulder = d => [nx + d, ny + 4], hand = (x, y) => html`<circle cx="${x}" cy="${y}" r="3.200" fill="${c(SKIN)}" stroke="${c(INK)}" stroke-width="1.600"/>`;
  return html`<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path class="scarf" d="M${nx - 2} ${ny}q-12 -7 -21 0t-17 -3l3 7q9 5 17 1t18 0z" fill="${c(TEAL)}" stroke="${c(INK)}" stroke-width="1.700"/>
    ${limb(shoulder(-3), p.ab, 6, '#5B28C4')}${hand(bx, by)}${limb(p.hip, p.lb, 6.6, '#3A2470')}${shoe(p.lb[1], CORAL)}${limb(p.hip, p.lf, 6.6, '#4B3090')}${shoe(p.lf[1], SUN)}
    <path d="M${nx - 8} ${ny + 2}Q${nx} ${ny - 4} ${nx + 8} ${ny + 2}L${hx + 7} ${hy + 1}Q${hx} ${hy + 5} ${hx - 8} ${hy + 1}z" fill="${c(VIOLET)}" stroke="${c(INK)}" stroke-width="2"/>
    ${flat ? '' : html`<path d="M${nx + 1} ${ny + 1}L${hx} ${hy + 2}" stroke="${SUN}" stroke-width="2.400"/><path d="M${(nx + hx) / 2} ${(ny + hy) / 2 + 2}l5 -6" stroke="${SUN}" stroke-width="2.400"/>`}
    ${limb(shoulder(3), p.af, 6, VIOLET)}${hand(ax, ay)}${flat ? '' : html`<path d="M${(p.af[0][0] + ax * 3) / 4 - 2.4} ${(p.af[0][1] + ay * 3) / 4}h4.800" stroke="#F4F1FF" stroke-width="2"/>`}
    <g transform="translate(${p.head.join(' ')})"><path d="M-7 -2Q-8 -10 0 -10Q8 -10 8 -2Q8 5 2.500 9Q-5 8 -7 -2z" fill="${c(SKIN)}" stroke="${c(INK)}" stroke-width="1.800"/>
    <path d="M-7 1Q-13 -5 -9 -12Q-8 -18 -1 -16Q5 -20 10 -14Q15 -11 11 -6Q7 -9 3 -7Q-2 -9 -5 -4Q-5 0 -7 1z" fill="${c(INK)}" stroke="${c(INK)}"/>
    ${flat ? '' : html`<path d="M-5 -12q3 -3 7 -1M5 -13q3 0 4 3" stroke="#6D4BD0" stroke-width="1.500"/><path d="M-6.500 -4L9.500 -4.500L8.500 1.200L-5.500 1.500z" fill="${SUN}" stroke="${INK}" stroke-width="1.500"/><path d="M1 -3l-2 3.500" stroke="#fff" stroke-width="1.600"/><path d="M2.500 5q2 .8 3.800 -.8" stroke="${INK}" stroke-width="1.400"/>`}</g></g>`;
}
const at = (x, y, s, body, turn = 0, o = 1) => html`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" opacity="${o}">${body}</g>`;
// The hero with two misprinted echoes behind him.
const trio = (name, x, y, s, gap = 13) => html`<g class="echo2">${at(x - gap * 2, y, s, figure(name, TEAL), 0, .55)}</g><g class="echo1">${at(x - gap, y, s, figure(name, CORAL), 0, .7)}</g>${at(x, y, s, figure(name))}`;

/* props */
const burst = (x, y, r, k = SUN, n = 9) => html`<path d="M${pts(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI + .2, d = i % 2 ? r * .62 : r; return [(x + Math.cos(a) * d * 1.2).toFixed(1), (y + Math.sin(a) * d).toFixed(1)]; }))}z" fill="${k}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>`;
const word = (x, y, t, size = 17, turn = -8) => html`<text class="pow" transform="translate(${x} ${y}) rotate(${turn})" text-anchor="middle" font-size="${size}">${t}</text>`;
const bolt = (x, y, s, k = SUN, turn = 0) => html`<path transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" d="M3 -14L-8 2H-1L-4 14L8 -3H1z" fill="${k}" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/>`;
const sheet = (x, y, turn, k = PAPER, s = 1) => html`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"><path d="M-10 -13H10V13H-10z" fill="${k}"/><path d="M-6 -7H6M-6 -2H6M-6 3H2" stroke-width="1.500" stroke-linecap="round"/></g>`;
const coin = (x, y, r = 8) => html`<g stroke="${INK}" stroke-width="1.800"><circle cx="${x}" cy="${y}" r="${r}" fill="${SUN}"/><path d="M${x} ${y - r * .5}v${r}" stroke-linecap="round"/></g>`;
const panel = (d, k) => html`<path d="${d}" fill="${k}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
const rays = (x, y, k, o = .5) => html`<g fill="${k}" opacity="${o}">${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283, b = a + .16; return html`<path d="M${x} ${y}L${(x + Math.cos(a) * 1500).toFixed()} ${(y + Math.sin(a) * 1500).toFixed()}L${(x + Math.cos(b) * 1500).toFixed()} ${(y + Math.sin(b) * 1500).toFixed()}z"/>`; })}</g>`;
const splat = (x, y, k, s = 1) => html`<g fill="${k}" transform="translate(${x} ${y}) scale(${s})" opacity=".8"><path d="M-30 4Q-38 -16 -16 -20Q-6 -36 12 -24Q36 -26 32 -4Q42 14 18 20Q2 34 -12 20Q-30 22 -30 4z"/><circle cx="44" cy="-18" r="4"/><circle cx="-42" cy="20" r="3"/><circle cx="38" cy="24" r="2.500"/><circle cx="-34" cy="-28" r="2.500"/></g>`;
const skyline = (y, k, seed) => html`<path d="M-1400 400V${y}${Array.from({ length: 76 }, (_, i) => `H${-1400 + i * 40}V${y - (i * seed % 7) * 8}`).join('')}V400z" fill="${k}"/>`;
const floor = (y, k) => html`<path d="M-1500 ${y}H1500V400H-1500z" fill="${k}" stroke="${INK}" stroke-width="3"/>`;

/* one scene per page, drawn in a 400 by 150 box with the title on the left. [top colour, bottom colour, drawing] */
const ART = {
  // Hyperfocus: everything else hangs still and goes quiet around one lit desk.
  work: ['#5A3BC4', '#C77BE0', () => html`${skyline(128, '#4A2CA8', 5)}${[[150, 30, -18], [186, 62, 12], [228, 24, 24], [352, 28, -14], [384, 70, 18], [214, 100, -8], [136, 84, 10]].map(([x, y, r]) => sheet(x, y, r, '#B79BE8', .9))}<circle cx="296" cy="84" r="64" fill="${SUN}" opacity=".35"/><circle cx="296" cy="84" r="52" fill="${SUN}" stroke="${INK}" stroke-width="2.500"/>${floor(136, '#3A2470')}${at(276, 136, 1.35, figure('sit'))}<g stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"><path d="M298 98H352V104H298z" fill="${CORAL}"/><path d="M344 104V136"/><path d="M322 70H350L346 97H318z" fill="${TEAL}"/></g>`],
  // Echoes: lifting, skating and playing, all at the same time.
  life: ['#FF8E72', '#FFD27A', () => html`${splat(300, 60, PINK, 2.2)}${skyline(118, '#E8649A', 3)}${floor(134, '#7B3FF2')}${at(196, 134, 1.15, html`${figure('lift', TEAL)}<g stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M-30 -77H30"/><path d="M-27 -86V-68M27 -86V-68" stroke-width="7"/></g>`)}${at(350, 134, 1.15, html`${figure('float', CORAL)}<path d="M-9 -20h18q6 0 6 6t-6 4h-18q-6 2 -6 -4t6 -6z" fill="${SUN}" stroke="${INK}" stroke-width="1.800"/>`)}${at(272, 124, 1.3, html`${figure('skate')}<path d="M-24 0H26l5 -4M-29 -4l5 4" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="-15" cy="5" r="3" fill="${SUN}" stroke="${INK}" stroke-width="1.500"/><circle cx="17" cy="5" r="3" fill="${SUN}" stroke="${INK}" stroke-width="1.500"/>`)}`],
  // Days as panels: he jumps across the gutters and leaves an echo in each.
  calendar: ['#19B5A5', '#A6E3C4', () => html`${rays(300, 80, '#fff', .16)}${panel('M140 12L212 18L204 134L132 140z', PINK)}${panel('M222 18L300 10L306 138L214 134z', SUN)}${panel('M310 10L388 16L394 136L316 138z', '#B48CFF')}${at(172, 122, 1.1, figure('run', '#E0569A'), 0, .9)}${at(258, 112, 1.2, figure('leap', CORAL), 0, .9)}${at(334, 126, 1.3, figure('leap'))}`],
  // Keeping every coin in the air while receipts fly.
  money: ['#F4569B', '#FFB26B', () => html`${rays(290, 90, SUN, .4)}${floor(138, '#5A28C8')}${[[180, 40, -20], [206, 98, 16], [366, 46, 22], [386, 104, -12], [150, 92, 8]].map(([x, y, r]) => sheet(x, y, r))}${at(290, 138, 1.4, figure('toss'))}${coin(246, 38)}${coin(262, 18, 7)}${coin(290, 10, 9)}${coin(318, 18, 7)}${coin(336, 40)}`],
  // The mess, before: jumping clear of the pile.
  tasks: ['#3B2AA8', '#FF7F8E', () => html`${rays(286, 130, CORAL, .5)}${[[180, 132, 30], [206, 124, -20], [232, 134, 70], [258, 126, 12], [284, 136, -40], [312, 126, 24], [340, 134, -14], [368, 128, 50], [220, 142, 5], [330, 144, 80]].map(([x, y, r], i) => sheet(x, y, r, [PAPER, PINK, SUN, TEAL][i % 4], 1.25))}${trio('leap', 300, 108, 1.35, 16)}`],
  // One thing, broken into steps.
  task: ['#7B3FF2', '#FFA06B', () => html`${splat(330, 50, SUN, 1.7)}${[0, 1, 2, 3].map(i => panel(`M${196 + i * 50} ${136 - i * 20}H1600V400H${196 + i * 50}z`, [CORAL, PINK, TEAL, SUN][i]))}${at(318, 96, 1.05, figure('run', CORAL), 0, .8)}${at(364, 76, .95, figure('win'))}`],
  projects: ['#1E8FA8', '#F7B9D4', () => html`${skyline(104, '#2B6FA0', 5)}${floor(134, '#3A2470')}${[[184, 60, CORAL], [226, 88, SUN], [350, 100, PINK], [384, 52, '#B48CFF']].map(([x, h, k]) => panel(`M${x - 17} 134V${134 - h}H${x + 17}V134z`, k))}${at(280, 134, 1.45, figure('reach'))}${burst(334, 34, 16, PAPER)}`],
  project: ['#FFB13D', '#FF6F91', () => html`${panel('M178 24H388V128H178z', PAPER)}<path d="M200 104Q230 30 262 78T330 50L368 38" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/>${[[200, 104, TEAL], [262, 78, CORAL], [368, 38, SUN]].map(([x, y, k]) => html`<circle cx="${x}" cy="${y}" r="7" fill="${k}" stroke="${INK}" stroke-width="2.200"/>`)}${at(304, 138, 1.25, figure('reach'))}`],
  area: ['#0FA894', '#FFE07A', () => html`${splat(290, 66, CORAL, 2.3)}${floor(136, '#0B6B78')}${at(290, 136, 1.4, html`${figure('lift')}<g stroke="${INK}" stroke-width="3.500" stroke-linecap="round"><path d="M-36 -77H36"/><path d="M-32 -90V-64M32 -90V-64" stroke-width="8"/></g>`)}${bolt(220, 48, 1.1, SUN, -14)}${bolt(364, 44, 1.1, SUN, 14)}`],
  grid: ['#4A34C9', '#7FD8D0', () => html`${[0, 1, 2, 3, 4, 5].map(c => [0, 1, 2, 3].map(r => html`<rect x="${166 + c * 38}" y="${8 + r * 33}" width="30" height="26" rx="5" fill="${(c * 3 + r * 5) % 4 ? [CORAL, SUN, PINK][(c + r) % 3] : '#37259B'}" stroke="${INK}" stroke-width="2.200"/>`))}${trio('run', 304, 140, 1.4, 17)}`],
  // The recharge: legs over the edge, nothing to do.
  notes: ['#2F2390', '#F08BC0', () => html`<circle cx="330" cy="50" r="34" fill="${SUN}" stroke="${INK}" stroke-width="2.500"/>${skyline(126, '#5B35B8', 3)}${panel('M206 112H1600V400H206z', '#3A2470')}${at(290, 126, 1.4, figure('sit'))}${sheet(326, 84, 12, PAPER, .8)}`],
  anytime: ['#FF7A66', '#C9A3FF', () => html`${splat(300, 70, SUN, 2)}${at(294, 128, 1.4, figure('float'))}<ellipse cx="294" cy="138" rx="42" ry="6" fill="${INK}" opacity=".3"/>${[[222, 40], [366, 36], [212, 100], [378, 96]].map(([x, y], i) => bolt(x, y, .9, [TEAL, PINK, PINK, TEAL][i], i * 25))}`],
  // The long wishlist: he rides over it and the bags come along.
  lists: ['#5B3FD6', '#FF9FB2', () => html`${splat(306, 62, SUN, 1.9)}${floor(136, '#2A1A66')}<path d="M176 -10H232V96q-7 8 -14 0t-14 0t-14 0t-14 0z" fill="${PAPER}" stroke="${INK}" stroke-width="2.500" stroke-linejoin="round"/>${[14, 34, 54, 74].map((y, i) => html`<rect x="185" y="${y - 5}" width="10" height="10" rx="2" fill="${[TEAL, TEAL, SUN, PINK][i]}" stroke="${INK}" stroke-width="1.800"/><path d="M201 ${y}h${[22, 16, 20, 14][i]}" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/>`)}${at(304, 125, 1.4, html`${figure('skate')}<path d="M-24 0H26l5 -4M-29 -4l5 4" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="-15" cy="5" r="3" fill="${SUN}" stroke="${INK}" stroke-width="1.500"/><circle cx="17" cy="5" r="3" fill="${SUN}" stroke="${INK}" stroke-width="1.500"/>`)}${[[352, 66, CORAL], [276, 60, TEAL]].map(([x, y, k]) => html`<path d="M${x - 5} ${y + 2}q0 -9 5 -9t5 9" fill="none" stroke="${INK}" stroke-width="2.200"/><path d="M${x - 12} ${y}h24l3 26h-30z" fill="${k}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/>`)}`],
  // Tabs you add take turns with these.
  own0: ['#2D7BD1', '#FFC1A0', () => html`${rays(300, 70, '#fff', .2)}${skyline(130, '#3D3FA8', 5)}${trio('leap', 306, 118, 1.5, 18)}`],
  own1: ['#8A3FE0', '#7FE0C2', () => html`${splat(300, 74, PINK, 2.3)}${floor(136, INK)}${at(236, 136, 1.1, figure('toss', TEAL), 0, .9)}${at(362, 136, 1.1, figure('reach', CORAL), 0, .9)}${at(298, 136, 1.45, figure('win'))}`],
  own2: ['#E8508A', '#FFD85C', () => html`${burst(300, 76, 78, SUN, 13)}${at(296, 136, 1.45, figure('win'))}${bolt(214, 60, 1.2, TEAL, -10)}${bolt(384, 64, 1.2, TEAL, 10)}`],
  own3: ['#16A39A', '#C7B0FF', () => html`${skyline(120, '#2A5FA8', 3)}${floor(134, '#5A28C8')}${at(300, 125, 1.45, html`${figure('skate')}<path d="M-24 0H26l5 -4M-29 -4l5 4" stroke="${INK}" stroke-width="4" stroke-linecap="round" fill="none"/>`)}${bolt(226, 54, 1.1, CORAL)}`],
};
export const scenes = Object.keys(ART);
// Dots, as in cheap print. `id` keeps two drawings on one page apart.
const print = (id, a, b) => html`<defs><linearGradient id="${id}s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><pattern id="${id}d" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="3.500" cy="3.500" r="1.500" fill="${INK}"/></pattern><linearGradient id="${id}f" x2="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>`;
export function banner(kind, id = 'b') {
  const [a, b, draw] = ART[kind] || ART.own0;
  return html`<svg class="art" viewBox="0 0 400 150" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${print(id, a, b)}<rect x="-1500" y="-400" width="3000" height="600" fill="url(#${id}s)"/><rect x="-1500" y="-400" width="3000" height="600" fill="url(#${id}d)" opacity=".16"/>${draw()}</svg>`;
}

/* Today: the day's score carries him over the rooftops, and each thing done lights a window. */
const ROOF = [[-20, 80, 214], [96, 162, 192], [178, 244, 168], [260, 316, 142], [332, 420, 114]], MID = [44, 129, 211, 288, 362];
const SKY = { dawn: ['#6B45C8', '#FF9A8B', '#FFE09A'], day: ['#4B3FC4', '#B779E6', '#FFC4A3'], dusk: ['#5A2BB0', '#F0569A', '#FFB45E'], night: ['#23146B', '#6A34C4', '#F07AB8'] };
const place = p => { const t = Math.min(4, p / 25); if (t < 0) return `translate(${(MID[0] + t * 90).toFixed(1)} 212) scale(.86)`; const i = Math.min(3, Math.floor(t)), f = t - i, x = MID[i] + (MID[i + 1] - MID[i]) * f, y = ROOF[i][2] + (ROOF[i + 1][2] - ROOF[i][2]) * f - Math.sin(f * Math.PI) * 13; return `translate(${x.toFixed(1)} ${(y - 2).toFixed(1)}) scale(.86)`; };
const MOVES = [['#e2', -9], ['#e1', -4.5], ['#hero', 0]];
export function rooftops(p, done, phase, id = 'r') {
  const [a, b, c] = SKY[phase], win = p >= 100, lit = done.slice(-20), slots = ROOF.flatMap(([l, r, y], i) => [0, 1, 2, 3].flatMap(row => [0, 1, 2].map(k => [(Math.max(0, l) + Math.min(400, r)) / 2 - 22 + k * 16.5, y + 14 + row * 21])).filter(([x, wy]) => wy < 238 && !(i === 4 && wy < 172)));
  return html`<svg class="scene skyl" data-to="${p}" viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}s" x2="0" y2="1"><stop offset=".1" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset=".9" stop-color="${c}"/></linearGradient><pattern id="${id}d" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="3.500" cy="3.500" r="1.500" fill="${INK}"/></pattern></defs>
    <rect width="400" height="250" fill="url(#${id}s)"/><circle cx="262" cy="96" r="38" fill="${phase === 'night' ? '#FFE9B8' : SUN}" opacity=".9"/><rect width="400" height="250" fill="url(#${id}d)" opacity=".13"/>${skyline(196, a, 5)}<g opacity=".75">${skyline(222, '#4A2CA8', 3)}</g>
    ${ROOF.map(([l, r, y], i) => html`<path d="M${l} 260V${y}H${r}V260z" fill="${['#4B2A9E', '#5B34B8', '#4B2A9E', '#5B34B8', '#43248F'][i]}" stroke="${INK}" stroke-width="3"/><path d="M${l - 3} ${y}H${r + 3}" stroke="${[CORAL, TEAL, PINK, SUN, CORAL][i]}" stroke-width="5" stroke-linecap="round"/>`)}
    ${slots.map(([x, y], i) => html`<rect x="${x}" y="${y}" width="11" height="13" rx="1.500" stroke="${INK}" stroke-width="1.500" ${lit[i] ? html`style="fill:var(--c);${col(lit[i])}"` : html`fill="#2C1670"`}/>`)}
    <g transform="translate(362 148)">${burst(0, 0, 27, win ? TEAL : SUN, 10)}<text class="pow" y="7" text-anchor="middle" font-size="19">${p}%</text></g>
    ${MOVES.map(([k, d]) => html`<g id="${k.slice(1)}" transform="${place(p + d)}" opacity="${{ '#e2': .5, '#e1': .7 }[k] || 1}">${figure(win && !d ? 'win' : p && !(p % 25) && !d ? 'reach' : 'run', { '#e2': TEAL, '#e1': CORAL }[k])}</g>`)}</svg>`;
}
let last = 0, run = 0;
export function dash() {
  const s = $('#view .skyl'); if (!s) return; const from = last, to = +s.dataset.to; last = to; cancelAnimationFrame(run);
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const start = performance.now(), long = Math.min(1800, 700 + Math.abs(to - from) * 14), who = MOVES.map(([k, d]) => [s.querySelector(k), d]);
  const put = p => { for (const [g, d] of who) g.setAttribute('transform', place(p + d)); };
  const step = now => { const k = Math.min(1, Math.max(0, (now - start) / long)), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; put(from + (to - from) * e); if (k < 1 && s.isConnected) run = requestAnimationFrame(step); };
  put(from); run = requestAnimationFrame(step);
}

/* small marks */
export const spark = fresh => html`<svg class="pebble ${fresh ? 'new' : ''}" viewBox="0 0 40 30" aria-hidden="true"><path d="M23 1L8 17H18L14 29L32 11H21z"/></svg>`;
export const cells = p => html`<svg class="slope" viewBox="0 0 28 20" aria-hidden="true">${[0, 1, 2, 3].map(i => html`<rect x="${2 + i * 6.3}" y="${13 - i * 3}" width="4.600" height="${5 + i * 3}" rx="1" class="${p > i * 25 ? 'on' : ''}"/>`)}</svg>`;
const SHOUT = ['Zap!', 'Boom!', 'Done!', 'Next!', 'Yes!'];
export function shout(x, y) {
  const n = document.createElement('b'); n.className = 'shout'; n.textContent = SHOUT[Math.floor(Math.random() * SHOUT.length)]; n.style.cssText = `left:${Math.max(60, Math.min(innerWidth - 60, x))}px;top:${Math.max(70, y)}px`; document.body.append(n);
  n.animate([{ transform: 'translate(-50%,-60%) scale(.2) rotate(-20deg)' }, { transform: 'translate(-50%,-110%) scale(1.15) rotate(-7deg)', offset: .3 }, { transform: 'translate(-50%,-120%) scale(1) rotate(-7deg)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-150%) scale(.9) rotate(-7deg)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => n.remove();
}
