// Shade, the third theme: an original character who would rather lie back, watch the clouds and think it through,
// while his shadow gets up and does the work. Every page has its own scene. All of it is drawn here.
import { html, col, $ } from './ui.js';

const DARK = '#14262B', COAT = '#C9694A', COAT2 = '#A9523A', TROUSER = '#2E4248', HAIR = '#2B2226', SKIN = '#D09A75', CREAM = '#F4EFDD', GOLD = '#E9B65A', LEAF = '#3F6457', WOOD = '#D8A968';
const pts = l => l.map(p => p.join(' ')).join('L');
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/* the figure: joints in, drawing out. The feet are near 0 and up is minus. `flat` draws a shadow in that colour. */
const POSE = {
  // him: as little effort as possible
  lie: { hip: [12, -6], neck: [-12, -8], head: [-23, -11], turn: -72, af: [[-21, -21], [-29, -10]], ab: [[-16, -3], [-28, -4]], lb: [[25, -22], [34, -2]], lf: [[28, -21], [43, -25]] },
  think: { hip: [0, -7], neck: [1, -31], head: [4, -41], turn: 8, af: [[15, -17], [9, -34]], ab: [[-12, -20], [-8, -8]], lf: [[18, -6], [1, -2]], lb: [[-17, -6], [2, -2]] },
  place: { hip: [0, -7], neck: [3, -31], head: [8, -41], turn: 10, af: [[16, -24], [29, -20]], ab: [[-10, -20], [-12, -7]], lf: [[18, -6], [1, -2]], lb: [[-17, -6], [2, -2]] },
  stand: { hip: [0, -30], neck: [-1, -53], head: [2, -63], turn: 4, af: [[10, -41], [6, -30]], ab: [[-12, -41], [-6, -30]], lf: [[4, -16], [5, -2]], lb: [[-4, -16], [-6, -2]] },
  look: { hip: [0, -30], neck: [-3, -53], head: [-4, -64], turn: -26, af: [[9, -42], [6, -30]], ab: [[-14, -42], [-6, -30]], lf: [[5, -16], [6, -2]], lb: [[-4, -16], [-6, -2]] },
  amble: { hip: [0, -30], neck: [1, -53], head: [4, -63], turn: 6, af: [[11, -41], [6, -30]], ab: [[-11, -41], [-6, -30]], lf: [[8, -17], [11, -2]], lb: [[-3, -16], [-12, -4]] },
  perch: { hip: [0, -4], neck: [-4, -28], head: [-5, -39], turn: -24, af: [[-11, -14], [-17, 0]], ab: [[-14, -15], [-22, -1]], lf: [[16, -5], [18, 11]], lb: [[13, -4], [13, 12]] },
  // the shadow: all the effort
  stride: { hip: [0, -30], neck: [6, -52], head: [11, -62], turn: 8, af: [[17, -44], [25, -50]], ab: [[-6, -44], [-13, -34]], lf: [[13, -24], [18, -4]], lb: [[-6, -16], [-18, -8]] },
  reach: { hip: [0, -30], neck: [5, -52], head: [9, -62], turn: 0, af: [[18, -58], [31, -66]], ab: [[-9, -42], [-4, -31]], lf: [[9, -16], [13, -2]], lb: [[-5, -15], [-11, -2]] },
  lift: { hip: [0, -27], neck: [0, -50], head: [1, -60], turn: 0, af: [[15, -56], [15, -75]], ab: [[-15, -56], [-15, -75]], lf: [[10, -15], [11, -2]], lb: [[-10, -15], [-12, -2]] },
  toss: { hip: [0, -30], neck: [0, -53], head: [1, -63], turn: 0, af: [[15, -48], [25, -60]], ab: [[-15, -48], [-25, -60]], lf: [[8, -16], [12, -2]], lb: [[-6, -15], [-10, -2]] },
  wave: { hip: [0, -30], neck: [0, -53], head: [1, -63], turn: 0, af: [[13, -60], [18, -76]], ab: [[-12, -42], [-6, -31]], lf: [[5, -16], [7, -2]], lb: [[-5, -15], [-8, -2]] },
};
function figure(name, flat) {
  const p = POSE[name], c = k => flat || k, limb = (a, l, w, k) => html`<path d="M${pts([a, ...l])}" stroke="${c(k)}" stroke-width="${w}"/>`;
  const [nx, ny] = p.neck, [hx, hy] = p.hip, dot = ([x, y]) => html`<circle cx="${x}" cy="${y}" r="3.1" fill="${c(SKIN)}"/>`, foot = ([x, y]) => limb([x - 1, y], [[x + 5, y + .3]], 4.6, HAIR);
  return html`<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    ${dot(p.ab[1])}${limb(p.neck, p.ab, 7, COAT2)}${foot(p.lb[1])}${limb(p.hip, p.lb, 7, '#23343A')}${foot(p.lf[1])}${limb(p.hip, p.lf, 7.4, TROUSER)}
    <path d="M${nx} ${ny + 2}L${hx} ${hy}" stroke="${c(COAT)}" stroke-width="15"/>${flat ? '' : html`<path d="M${nx + 3} ${ny + 5}L${hx + 3} ${hy}" stroke="${CREAM}" stroke-width="2.2" opacity=".75"/>`}
    <g transform="translate(${p.head.join(' ')}) rotate(${p.turn})">
      <path d="M-9 7Q-12 14 -4 15Q6 17 9 10" stroke="${c(COAT2)}" stroke-width="6"/>
      <path d="M-7 -2Q-7 -9 1 -9Q8 -8 8 -1Q8 6 2 8.500Q-6 7 -7 -2z" fill="${c(SKIN)}"/>
      <path d="M-6 6Q-13 4 -11 -4Q-12 -13 -3 -14Q3 -18 9 -13Q14 -9 11 -2Q9 -5 7 -6Q6 -2 3 -4Q1 -6 -2 -3Q-4 -1 -4 3Q-4 6 -6 6z" fill="${c(HAIR)}"/>
      ${flat ? '' : html`<path d="M4.300 .4h3.200" stroke="${HAIR}" stroke-width="1.500"/><path d="M4 4.800h2.600" stroke="${HAIR}" stroke-width="1.100"/><path d="M6 5q5 -.5 9 -4" stroke="#9DB36A" stroke-width="1.200"/>`}</g>
    ${limb([nx + 2, ny + 4], p.af, 7, flat ? COAT : '#D67B5A')}${dot(p.af[1])}</g>`;
}
const at = (x, y, s, body, turn = 0, o = 1, k = '') => html`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" opacity="${o}"><g class="${k}">${body}</g></g>`;
const him = (name, x, y, s = 1.1, turn = 0) => at(x, y, s, figure(name), turn, 1, 'breath');
// The shadow joins him at the feet: a strip along the ground, then a shape that stands up on its own.
const shadow = (name, x, y, s, extra = '', o = .82) => at(x, y, s, html`${figure(name, DARK)}${extra}`, 0, o, 'sway');
const strip = (d, w = 9, o = .82) => html`<path d="${d}" fill="none" stroke="${DARK}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;

/* props */
const PUFF = 'M-34 12Q-46 12 -45 2Q-43 -7 -32 -6Q-29 -20 -14 -18Q-5 -30 10 -23Q19 -20 21 -11Q36 -14 41 -2Q45 11 32 12z';
const cloud = (x, y, s = 1, k = CREAM, o = .92, cls = 'cloud') => html`<g transform="translate(${x} ${y}) scale(${s})" opacity="${o}"><g class="${cls}"><path d="${PUFF}" fill="${k}"/><path d="M-34 12Q-46 12 -45 3Q-30 8 -14 4Q2 9 18 3Q32 7 43 1Q44 11 32 12z" fill="${DARK}" opacity=".12"/></g></g>`;
// Ground that is high on the left, where the title sits, and low on the right.
const ground = (k, y = 130, left = 90) => html`<path d="M-1500 ${left}H90Q150 ${left} 196 ${(left + y) / 2 + 6}T290 ${y}H1600V400H-1500z" fill="${k}"/>`;
const hills = (k, y, o = 1) => html`<path d="M-1500 ${y}Q-900 ${y - 34} -300 ${y - 8}Q-60 ${y + 6} 110 ${y - 12}Q210 ${y - 24} 300 ${y - 8}Q360 ${y + 2} 420 ${y - 8}Q900 ${y - 30} 1600 ${y}V400H-1500z" fill="${k}" opacity="${o}"/>`;
const sun = (x, y, r = 20, k = GOLD) => html`<circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${k}" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r * 1.500}" fill="${k}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="${k}"/>`;
const stone = (x, y, r, white) => html`<ellipse cx="${x + r * .5}" cy="${y + r * .55}" rx="${r}" ry="${r * .8}" fill="${DARK}" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="${white ? CREAM : '#1E3036'}"/><path d="M${x - r * .5} ${y - r * .3}q${r * .3} ${-r * .4} ${r * .8} ${-r * .3}" fill="none" stroke="#fff" stroke-width="${r * .2}" stroke-linecap="round" opacity="${white ? .9 : .35}"/>`;
const paper = (x, y, turn, k = CREAM, s = 1) => html`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"><path d="M-10 -13H10V13H-10z" fill="${k}"/><path d="M-6 -7H6M-6 -2H6M-6 3H2" stroke="${DARK}" stroke-width="1.400" stroke-linecap="round" opacity=".45"/></g>`;
const table = (x, y) => html`<path d="M${x - 24} ${y - 14}h48l4 5h-56z" fill="${WOOD}"/><path d="M${x - 28} ${y - 9}h56v4h-56z" fill="#A87A45"/><path d="M${x - 20} ${y - 5}v5M${x + 20} ${y - 5}v5" stroke="#8A6236" stroke-width="4"/>${[[-12, 1], [-2, 0], [8, 1], [15, 0]].map(([d, w]) => html`<ellipse cx="${x + d}" cy="${y - 14}" rx="3.600" ry="2" fill="${w ? CREAM : '#1E3036'}"/>`)}`;
const tree = (x, y, s = 1, k = LEAF, t = '#4A3A34') => html`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0Q0 -24 -2 -46H4Q3 -24 6 0z" fill="${t}"/><path d="M0 -34L-14 -48M1 -30L16 -46" stroke="${t}" stroke-width="3" stroke-linecap="round"/><path d="M-34 -46Q-42 -64 -24 -70Q-18 -90 4 -86Q26 -90 30 -70Q44 -62 34 -46Q18 -38 0 -44Q-20 -38 -34 -46z" fill="${k}"/><path d="M-20 -62q8 -10 20 -9M8 -58q8 -4 14 0" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".18"/></g>`;
const grass = (x, y, k) => html`<path d="M${x} ${y}q-1 -7 -5 -10M${x} ${y}q0 -8 2 -13M${x} ${y}q2 -6 7 -8" fill="none" stroke="${k}" stroke-width="1.800" stroke-linecap="round"/>`;
const moon = (x, y, r, f, k = CREAM) => html`<g transform="translate(${x} ${y})"><circle r="${r}" fill="${DARK}" opacity=".32"/>${f ? html`<path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${(Math.abs(1 - 2 * f) * r).toFixed(1)} ${r} 0 0 ${f < .5 ? 0 : 1} 0 ${-r}z" fill="${k}"/>` : ''}</g>`;
const stars = l => l.map(([x, y], i) => html`<circle class="star${i % 3}" cx="${x}" cy="${y}" r="${1 + i % 2 * .5}" fill="#fff" opacity=".75"/>`);

/* one scene per page, drawn in a 400 by 150 box with the title on the left. [top colour, bottom colour, drawing] */
const ART = {
  // He thinks over the board. On the screen behind him, the shadow is already making the move.
  work: ['#35545A', '#5F8482', () => html`<g stroke="#8A6236" stroke-width="3"><path d="M176 -200H600V132H176z" fill="#F0DDB0"/><path d="M250 -200V132M324 -200V132M398 -200V132M472 -200V132M546 -200V132M176 40H600" stroke-width="2" opacity=".6"/></g>${sun(238, 34, 13, '#F6C468')}${at(318, 134, 1.75, figure('reach', '#2B3E40'), 0, .6, 'sway')}${ground('#4A6A60', 132)}${him('think', 254, 140, 1.12)}${table(312, 142)}`],
  // Flat on the grass, while three shadows train, run and read.
  life: ['#6FA3A8', '#F3D9A0', () => html`${sun(200, 52, 14)}${cloud(330, 26, .9)}${hills('#9DBB9B', 98)}${ground('#6E9778', 112)}${strip('M262 134Q250 116 226 108', 7, .7)}${strip('M280 132Q290 116 298 110', 7, .7)}${strip('M300 134Q336 122 362 112', 7, .7)}${shadow('stride', 224, 108, .82, '', .75)}${shadow('lift', 298, 110, .9, html`<path d="M-28 -77H28" stroke="${DARK}" stroke-width="3"/><path d="M-26 -86V-68M26 -86V-68" stroke="${DARK}" stroke-width="7" stroke-linecap="round"/>`, .75)}${shadow('toss', 366, 112, .82, html`<circle cy="-82" r="6" fill="${DARK}"/>`, .75)}${him('lie', 280, 144, 1.05)}${grass(236, 146, LEAF)}${grass(346, 146, LEAF)}`],
  // The month as the moon keeps it.
  calendar: ['#1F3550', '#7C93A6', () => html`${stars([[150, 20], [212, 60], [260, 14], [338, 56], [390, 14], [178, 72], [300, 74]])}${[.12, .32, .5, .78, 1, .7].map((f, i) => moon(166 + i * 42, 62 - Math.sin(i / 5 * 3.14) * 34, i === 4 ? 16 : 12, f, i === 4 ? '#FBE3A4' : CREAM))}${hills('#4E6C7C', 104)}${ground('#36525C', 128)}${strip('M276 138Q240 134 206 140', 8, .6)}${him('look', 282, 138, 1.05)}${cloud(368, 100, .5, '#B9C8CF', .7)}`],
  // Coins stacked like buildings, each with a long shadow. One of them makes a good backrest.
  money: ['#5E8F8C', '#F0C987', () => html`${sun(196, 46, 15, '#FBE3A4')}${cloud(330, 24, .7)}${hills('#8FAE95', 106)}${ground('#55796B', 128)}${[[250, 5], [292, 8], [334, 6], [372, 11]].map(([x, n]) => html`<path d="M${x - 14} 136H${x + 14}L${x + 88} 158H${x + 40}z" fill="${DARK}" opacity=".45"/>${list(n, i => html`<path d="M${x - 14} ${130 - i * 7.500}v5a14 4.500 0 0028 0v-5z" fill="#B98434"/><ellipse cx="${x}" cy="${130 - i * 7.500}" rx="14" ry="4.500" fill="${GOLD}"/>`)}`)}${him('perch', 292, 72, .95)}`],
  // The whole pile, and the most comfortable place to think about it.
  tasks: ['#44606E', '#DDB98F', () => html`${cloud(210, 34, .7)}${cloud(368, 22, .9)}${hills('#7F9A97', 104)}${ground('#4A6B66', 134)}${strip('M318 140Q336 140 352 136', 8)}${shadow('reach', 348, 136, .98, '')}${[[226, 134, 80], [250, 128, 20], [278, 134, -70], [304, 128, 12], [330, 134, 75], [242, 118, -30], [270, 114, 60], [296, 112, -14], [316, 118, 40], [264, 102, 84], [292, 100, 96]].map(([x, y, r], i) => paper(x, y, r, [CREAM, '#E7CFA0', '#BFD0C4'][i % 3], 1.25))}${paper(384, 66, 14, GOLD, .9)}${him('lie', 276, 92, 1.05)}`],
  // Stepping stones: think, then take the next one.
  task: ['#4F7F86', '#CFE0CF', () => html`${cloud(300, 24, 1)}${hills('#86AB9C', 92)}<path d="M-1500 104H1600V400H-1500z" fill="#5B939A"/>${[[230, 112], [300, 118], [370, 110], [260, 146], [330, 144]].map(([x, y]) => html`<path d="M${x} ${y}h22" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".4"/>`)}${ground('#4A6F60', 165)}${[[224, 136, 24], [276, 130, 20], [322, 124, 17], [362, 118, 14]].map(([x, y, r], i) => html`<ellipse cx="${x}" cy="${y + 3}" rx="${r}" ry="${r * .34}" fill="#32555B"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .32}" fill="${i === 1 ? GOLD : '#A9B8A8'}"/>`)}${strip('M232 136L362 118', 5, .5)}${shadow('stride', 362, 118, .85)}${him('stand', 222, 136, 1.05)}`],
  // The long game: stones as big as houses.
  projects: ['#3D6470', '#E9C48E', () => html`${sun(330, 60, 18)}${cloud(230, 28, .8)}${hills('#7D9C93', 96)}${ground('#4A6B62', 108)}<path d="M206 108H470L620 160H120z" fill="${WOOD}"/><g stroke="#8A6236" stroke-width="1.500" opacity=".7"><path d="M250 108L196 160M294 108L272 160M338 108L348 160M382 108L424 160M190 116H500M170 126H530M140 141H570"/></g>${[[250, 118, 13, 1], [350, 116, 13, 0], [386, 132, 18, 1], [236, 140, 17, 0]].map(([x, y, r, w]) => html`<ellipse cx="${x + r * 1.200}" cy="${y + r * .45}" rx="${r * 1.700}" ry="${r * .4}" fill="${DARK}" opacity=".35"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .62}" fill="${w ? CREAM : '#1E3036'}"/><ellipse cx="${x - r * .2}" cy="${y - r * .24}" rx="${r * .5}" ry="${r * .16}" fill="#fff" opacity="${w ? .9 : .25}"/>`)}${strip('M302 140L346 146', 7, .5)}${him('stand', 298, 141, 1.15)}`],
  // Every move, and what it leads to. One line is the good one.
  project: ['#24414A', '#6B8F88', () => html`<g fill="none" stroke="${CREAM}" stroke-width="2" stroke-linecap="round" opacity=".45"><path d="M254 74L290 34M254 74L290 74M290 34L330 16M290 34L330 46M290 74L330 76M330 46L374 26M330 76L374 96M330 76L374 66"/></g><path d="M254 74L290 74L330 76L374 66" fill="none" stroke="${GOLD}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>${[[290, 34], [330, 16], [330, 46], [374, 26], [374, 96]].map(([x, y]) => stone(x, y, 6, 0))}${[[254, 74], [290, 74], [330, 76]].map(([x, y]) => stone(x, y, 7, 1))}${sun(374, 66, 8)}${ground('#3E5F59', 128)}${strip('M290 142Q340 139 392 143', 8, .5)}${him('think', 286, 143, 1.08)}`],
  // The shade of one good tree.
  area: ['#79A7A4', '#F5E0AE', () => html`${sun(388, 40, 15)}${cloud(226, 28, .9)}${hills('#A5C09C', 104)}${ground('#6B9272', 126)}<path d="M312 134Q250 126 196 138Q160 148 190 152H330z" fill="${DARK}" opacity=".38"/>${tree(318, 136, 1.35)}${him('lie', 262, 141, 1)}${grass(356, 140, LEAF)}${grass(372, 146, LEAF)}`],
  // One big board. Every stone is a day.
  grid: ['#3A5A5E', '#7F9F92', () => html`<path d="M186 -120H1600V126H186z" fill="${WOOD}"/><g stroke="#8A6236" stroke-width="1.500" opacity=".7">${list(40, i => html`<path d="M${204 + i * 28} -120V126"/>`)}${list(8, i => html`<path d="M186 ${108 - i * 28}H1600"/>`)}</g>${[[232, 24, 1], [260, 24, 0], [288, 52, 1], [232, 52, 0], [316, 24, 1], [344, 52, 0], [372, 24, 1], [372, 80, 0], [344, 80, 1], [316, 52, 1], [288, 24, 0]].map(([x, y, w]) => stone(x, y, 11, w))}${ground('#46665C', 126)}${at(284, 128, 1.35, figure('reach', DARK), 0, .4, 'sway')}${him('stand', 254, 140, 1.1)}`],
  // A thought, before it drifts off.
  notes: ['#5C8792', '#F2D6B4', () => html`${cloud(322, 46, 1.6, CREAM, .96, 'cloud slow')}<path d="M284 38h52M284 48h70M284 58h34" stroke="${DARK}" stroke-width="2.600" stroke-linecap="round" opacity=".5"/><circle cx="262" cy="84" r="5" fill="${CREAM}"/><circle cx="252" cy="98" r="3" fill="${CREAM}"/>${hills('#93B09A', 112)}${ground('#5D856F', 128)}${him('lie', 272, 140, 1.1)}${grass(222, 142, LEAF)}${grass(338, 144, LEAF)}`],
  // Whenever.
  anytime: ['#4A7480', '#F4C48F', () => html`${sun(290, 92, 20)}${cloud(216, 30, .7)}${hills('#83A394', 112)}${ground('#4F7566', 132)}${tree(208, 138, 1.15)}${tree(384, 138, 1.25, '#4B7364')}<path d="M212 88Q296 150 382 84" fill="none" stroke="#F0DDB0" stroke-width="1.500"/>${him('lie', 292, 117, 1)}<path d="M236 101Q296 142 358 99Q330 134 296 134Q262 134 236 101z" fill="#E7CFA0"/><path d="M262 140h70" stroke="${DARK}" stroke-width="6" stroke-linecap="round" opacity=".35"/>`],
  // The basket is packed and can wait. The shadow has already gone ahead with one bag.
  lists: ['#6A9A9C', '#F2D3A2', () => html`${sun(214, 44, 14)}${cloud(330, 26, .95)}${hills('#9DB795', 104)}${ground('#5F8B72', 128)}${strip('M300 142Q336 140 364 130', 8, .6)}${shadow('stride', 368, 130, .95, html`<path d="M-17 -33h12l3 16h-18z" fill="${DARK}"/>`, .78)}${him('lie', 296, 143, 1.05)}<path d="M216 124q0 -20 15 -20t15 20" fill="none" stroke="#8A6236" stroke-width="3"/><circle cx="223" cy="121" r="6" fill="#C9694A"/><circle cx="234" cy="119" r="6.500" fill="${GOLD}"/><path d="M240 123q2 -14 8 -17" stroke="${LEAF}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M210 122H252L247 145H215z" fill="${WOOD}"/><path d="M212 130H250M213 137H249" stroke="#8A6236" stroke-width="1.600" opacity=".7"/>${grass(352, 146, LEAF)}`],
  // Tabs you add take turns with these.
  own0: ['#5D93A3', '#F6DDB2', () => html`${cloud(228, 40, .8)}${cloud(338, 34, 1.350, CREAM, .96, 'cloud slow')}${cloud(272, 84, .5, CREAM, .7)}${hills('#9ABBA3', 112)}${ground('#5F8A74', 126)}${strip('M300 141Q340 138 372 128', 8)}${shadow('stride', 368, 132, .8)}${him('lie', 280, 140, 1.15)}`],
  own1: ['#B9694E', '#F5D79B', () => html`${sun(296, 88, 34, '#FCE7B0')}${hills('#A97C62', 112)}${ground('#5B5A50', 122)}${[[-58, 26], [-22, 34], [22, 34], [58, 26]].map(([d, y]) => strip(`M296 124L${296 + d} ${124 + y}`, 8, .5))}${shadow('toss', 226, 128, .95)}${shadow('stride', 366, 128, .95)}${him('stand', 296, 130, 1.25)}`],
  own2: ['#33505C', '#8FA9A8', () => html`${cloud(224, 22, 1, '#C5D2D0', .85)}${cloud(330, 16, 1.300, '#D5DEDA', .9)}<g stroke="#DCE8E6" stroke-width="1.500" stroke-linecap="round" opacity=".5">${list(22, i => html`<path d="M${184 + i * 11} ${44 + i * 37 % 60}l-4 12"/>`)}</g>${hills('#5F7F80', 112)}${ground('#3F5F5C', 130)}<path d="M306 122V54" stroke="#4A3A34" stroke-width="2.600"/><path d="M252 74Q262 38 306 38T360 74Q346 66 333 74Q320 66 306 74Q292 66 279 74Q266 66 252 74z" fill="${GOLD}"/>${him('think', 294, 142, 1.1)}<ellipse cx="350" cy="144" rx="24" ry="4" fill="#8FB4B8" opacity=".7"/>`],
  own3: ['#152436', '#4F7186', () => html`${stars([[176, 24], [214, 50], [248, 18], [300, 40], [388, 60], [270, 66]])}${moon(348, 38, 19, .78, '#FBE3A4')}${hills('#33505F', 96)}<path d="M-1500 104H1600V400H-1500z" fill="#3C6075"/><path d="M330 112h36M336 120h26M326 132h44" stroke="#FBE3A4" stroke-width="2.500" stroke-linecap="round" opacity=".55"/>${ground('#2B4650', 170)}<ellipse cx="282" cy="138" rx="64" ry="6" fill="${DARK}" opacity=".45"/>${him('lie', 278, 124, 1.050)}<path d="M212 112Q226 118 282 118T352 110Q344 138 320 138H246Q222 138 212 112z" fill="#8A6236"/><path d="M212 112Q226 118 282 118T352 110" fill="none" stroke="${WOOD}" stroke-width="3" stroke-linecap="round"/>`],
};
export const scenes = Object.keys(ART);
export function banner(kind, id = 'b') {
  const [a, b, draw] = ART[kind] || ART.own0;
  return html`<svg class="art" viewBox="0 0 400 150" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><defs><linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="125"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="-1500" y="-400" width="3000" height="600" fill="url(#${id}s)"/>${draw()}</svg>`;
}

/* Today: he lies still while his shadow walks to the tree on the far hill. The day's score is how far it got, and each thing done is a cloud. */
const SKY = {
  dawn: { sky: ['#3D5A73', '#B99A9C', '#F6D3A2'], far: '#8C9AA0', mid: '#6D8A82', land: '#7E9C7C', orb: '#FCE3A6' },
  day: { sky: ['#3C6E83', '#7FB0B4', '#F1E2B8'], far: '#93B5AC', mid: '#7BA28D', land: '#84A878', orb: '#FFF0BE' },
  dusk: { sky: ['#2F4A5E', '#A8776C', '#F3BE7C'], far: '#8E7C74', mid: '#66796C', land: '#82906A', orb: '#FFD98A' },
  night: { sky: ['#0F1E2E', '#27455A', '#5B7F8C'], far: '#3B5B69', mid: '#345461', land: '#4E7371', orb: '#F6EBC8' },
};
const P0 = [128, 227], P1 = [250, 232], P2 = [334, 171], WAY = `M${P0.join(' ')}Q${P1.join(' ')} ${P2.join(' ')}`;
const place = p => { const t = .07 + Math.min(1, p / 100) * .93, [x, y] = [0, 1].map(i => (1 - t) ** 2 * P0[i] + 2 * t * (1 - t) * P1[i] + t * t * P2[i]); return { who: `translate(${x.toFixed(1)} ${(y + 1).toFixed(1)}) scale(${(1.02 - t * .3).toFixed(3)})`, way: `${(t * 100).toFixed(1)} 300` }; };
const SPOTS = [[212, 118], [262, 132], [176, 138], [236, 92], [384, 122], [286, 122], [152, 112], [206, 146], [270, 100], [240, 62], [120, 134], [388, 70], [356, 40], [226, 44]];
export function hillside(p, done, phase, id = 'r') {
  const s = SKY[phase], night = phase === 'night', w = place(p), end = p >= 100;
  return html`<svg class="scene lull" data-to="${p}" viewBox="0 0 400 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${id}s" x2="0" y2="1"><stop offset=".1" stop-color="${s.sky[0]}"/><stop offset=".45" stop-color="${s.sky[1]}"/><stop offset=".78" stop-color="${s.sky[2]}"/></linearGradient></defs>
    <rect width="400" height="250" fill="url(#${id}s)"/>${night ? stars([[20, 128], [190, 30], [214, 70], [258, 26], [384, 30], [366, 74], [150, 100], [238, 112], [300, 40]]) : ''}${sun(58, 168, 17, s.orb)}
    ${done.slice(-SPOTS.length).map((c, i) => { const [x, y] = SPOTS[i]; return html`<g style="${col(c)}">${cloud(x, y, .36 + (i * 5 % 3) * .06, `color-mix(in oklab,var(--c) 42%,${CREAM})`, night ? .7 : .92, `cloud d${i % 3}`)}</g>`; })}
    <path d="M0 180Q50 150 110 172T220 160T320 158T400 146V250H0z" fill="${s.far}"/><path d="M0 200Q60 176 140 192T280 178T400 160V250H0z" fill="${s.mid}"/>
    ${cloud(326, 92, .98, CREAM, night ? .9 : 1, 'cloud slow')}<text class="pct" x="325" y="98" text-anchor="middle">${p}%</text>
    <path d="M0 214Q70 200 130 214Q230 236 320 172Q350 156 400 162V250H0z" fill="${s.land}"/>${tree(376, 168, .62, end ? '#D9A24A' : LEAF)}${[[26, 236], [186, 240], [262, 232], [330, 222], [384, 206]].map(([x, y]) => grass(x, y, '#fff')).map(g => html`<g opacity=".28">${g}</g>`)}
    <path id="way" d="${WAY}" pathLength="100" fill="none" stroke="${DARK}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${w.way}" opacity=".8"/>
    <g id="shade" transform="${w.who}" opacity=".86"><g class="sway">${figure(end ? 'wave' : p ? 'stride' : 'stand', DARK)}</g></g>
    ${him('lie', 78, 226, 1.12)}</svg>`;
}
let last = 0, run = 0;
export function stretch() {
  const s = $('#view .lull'); if (!s) return; const from = last, to = +s.dataset.to; last = to; cancelAnimationFrame(run);
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  // Slower than the other two. Nobody here is in a hurry.
  const start = performance.now(), long = Math.min(2600, 1200 + Math.abs(to - from) * 18), who = s.querySelector('#shade'), way = s.querySelector('#way');
  const put = p => { const w = place(p); who.setAttribute('transform', w.who); way.setAttribute('stroke-dasharray', w.way); };
  const step = now => { const k = Math.min(1, Math.max(0, (now - start) / long)); put(from + (to - from) * (1 - Math.cos(k * Math.PI)) / 2); if (k < 1 && s.isConnected) run = requestAnimationFrame(step); };
  put(from); run = requestAnimationFrame(step);
}

/* small marks: a cloud on a tile, and a moon that fills up for each day of the week */
export const wisp = fresh => html`<svg class="pebble ${fresh ? 'new' : ''}" viewBox="-46 -30 92 46" aria-hidden="true"><path d="${PUFF}"/></svg>`;
export const phase = p => { const f = Math.min(100, p || 0) / 100; return html`<svg class="slope" viewBox="-14 -10 28 20" aria-hidden="true"><circle r="7" class="off"/>${f ? html`<path class="on" d="M0 -7A7 7 0 0 1 0 7A${(Math.abs(1 - 2 * f) * 7).toFixed(1)} 7 0 0 ${f < .5 ? 0 : 1} 0 -7z"/>` : ''}</svg>`; };
const SAY = ['Good move', 'That will do', 'Sorted', 'Easy', 'One less'];
// No confetti: one cloud floats up and is gone.
export function drift(x, y) {
  const n = document.createElement('b'); n.className = 'waft'; n.innerHTML = html`<svg viewBox="-46 -30 92 46" aria-hidden="true"><path d="${PUFF}"/></svg><span>${SAY[Math.floor(Math.random() * SAY.length)]}</span>`; n.style.cssText = `left:${Math.max(80, Math.min(innerWidth - 80, x))}px;top:${Math.max(110, y)}px`; document.body.append(n);
  n.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 }, { transform: 'translate(-46%,-90%) scale(1)', opacity: 1, offset: .3 }, { transform: 'translate(-34%,-130%) scale(1.03)', opacity: 1, offset: .7 }, { transform: 'translate(-20%,-170%) scale(1.06)', opacity: 0 }], { duration: 1900, easing: 'ease-out' }).onfinish = () => n.remove();
}
