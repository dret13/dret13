// The look: colours, light shafts, digital web, card frame and outlined headings.
// Everything here is drawn from scratch; no film artwork is used.
import { r1, rng, squares } from './draw.mjs';

export const PALETTES = {
  light: {
    card: '#EEF7F5', border: '#C5DEDA', text: '#04211F', secondary: '#45635F',
    levels: ['#DCEBE8', '#A3DACF', '#3FB8A5', '#008978', '#004F47'],
    steel: '#7C9296', line: '#008978', accent: '#004F47',
    glow: '#FFFFFF', spike: '#008978', tube: '#C9E9E2',
    shafts: ['#A3DACF', '#3FB8A5', '#FFFFFF', '#A3DACF', '#9DB5BC'], shaftStrength: 1.1, hairline: '#FFFFFF',
    headerVeil: [[0, .5], [.4, .3], [1, .1]],
    tracks: { software: '#00695C', it: '#245F8A', product: '#66548F' }
  },
  dark: {
    card: '#04110F', border: '#14403A', text: '#E9F7F4', secondary: '#8FB3AD',
    levels: ['#0B2420', '#0A4A42', '#007768', '#0CA191', '#4FE0C8'],
    steel: '#9DB5BC', line: '#4FE0C8', accent: '#4FE0C8',
    glow: '#C9FFF4', spike: '#C9FFF4', tube: '#0A4A42',
    shafts: ['#007768', '#0CA191', '#0A4A42', '#4FE0C8', '#7F9B9E'], shaftStrength: 1, hairline: '#C9FFF4',
    headerVeil: [[0, .55], [.3, .35], [1, .12]],
    tracks: { software: '#4FE0C8', it: '#A6D8F7', product: '#C6BBEE' }
  }
};
const BORDER_OPACITY = .75;
const WEB_OPACITY = .25;

// ---------- digital web ----------
function triangulate(points) {
  const n = points.length, all = [...points, [-1e5, -1e5], [1e5, -1e5], [0, 1e5]];
  const triangle = (a, b, c) => {
    const [ax, ay] = all[a], [bx, by] = all[b], [cx, cy] = all[c], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)) || 1e-9;
    const A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy;
    const x = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d, y = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d;
    return { corners: [a, b, c], x, y, r: (ax - x) ** 2 + (ay - y) ** 2 };
  };
  const sides = ([a, b, c]) => [[a, b], [b, c], [c, a]], key = ([a, b]) => `${Math.min(a, b)}_${Math.max(a, b)}`;
  let triangles = [triangle(n, n + 1, n + 2)];
  points.forEach(([px, py], i) => {
    const hole = new Map(), keep = [];
    for (const t of triangles) {
      if ((px - t.x) ** 2 + (py - t.y) ** 2 >= t.r) { keep.push(t); continue; }
      for (const side of sides(t.corners)) hole.set(key(side), hole.has(key(side)) ? null : side);
    }
    triangles = [...keep, ...[...hole.values()].filter(Boolean).map(([a, b]) => triangle(a, b, i))];
  });
  const edges = new Set(triangles.flatMap(t => sides(t.corners).filter(s => s[0] < n && s[1] < n).map(key)));
  return [...edges].map(e => e.split('_').map(Number));
}
/** Triangle mesh on the right of the card, densest at the edge and fading toward the middle. */
function web(C, w, h, from, seed) {
  const random = rng(seed), points = [], wanted = Math.round(w * h / 1500 * .8), x0 = w * from;
  const density = (x, y) => Math.min(1, Math.max(0, (x / w - from) / (1 - from)) ** 1.15 * (1.25 - y / h * .5));
  for (let tries = 0; points.length < wanted && tries < wanted * 40; tries++) {
    const p = [x0 + random() * (w - x0), random() * h], d = density(...p);
    if (random() < d && points.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 7 + 22 * (1 - d))) points.push(p);
  }
  const bands = ['', '', ''];
  for (const [a, b] of triangulate(points)) {
    const [p, q] = [points[a], points[b]];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 90) continue;
    const d = density((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    bands[d > .6 ? 2 : d > .28 ? 1 : 0] += `M${Math.round(p[0])} ${Math.round(p[1])}L${Math.round(q[0])} ${Math.round(q[1])}`;
  }
  const lines = bands.map((d, i) => d && `<path d="${d}" fill="none" stroke="${C.line}" stroke-width=".7" opacity="${+(WEB_OPACITY * [.3, .62, 1][i]).toFixed(3)}"/>`).join('');
  return lines + squares(points.filter(p => random() < .16 && density(...p) > .3).map(([x, y]) => [x - 2, y - 2]), 4, C.line, `opacity="${WEB_OPACITY * 1.7}"`);
}

// ---------- light shafts ----------
function shafts(C, w, h, seed, strength) {
  const random = rng(seed), length = Math.hypot(w, h) * 1.3, power = strength * C.shaftStrength;
  const gradients = C.shafts.map((c, i) => `<linearGradient id="s${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset=".35" stop-color="${c}"/><stop offset=".62" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join('');
  const bar = (y, height, fill, opacity) => `<rect x="${r1(-length / 2)}" y="${r1(y)}" width="${r1(length)}" height="${r1(height)}" fill="${fill}" opacity="${+opacity.toFixed(2)}"/>`;
  let bars = '';
  for (let y = -length / 2; y < length / 2;) {
    const thickness = 10 + random() * h * .34, i = Math.floor(random() * C.shafts.length);
    bars += bar(y, thickness, `url(#s${i})`, (.25 + random() * .6) * power);
    if (random() < .45) for (let k = 0; k < 3; k++) bars += bar(y + thickness + 4 + k * 6, 1.6, C.hairline, .32 * power);
    y += thickness * .8 + random() * h * .12;
  }
  return `<defs>${gradients}</defs><g transform="translate(${w / 2} ${h / 2}) rotate(-42)">${bars}</g>`;
}
/** Card colour laid over the shafts so text on the left stays readable. */
const veil = (C, w, h, stops) => `<defs><linearGradient id="veil">${stops.map(([o, a]) => `<stop offset="${o}" stop-color="${C.card}" stop-opacity="${a}"/>`).join('')}</linearGradient></defs><rect width="${w}" height="${h}" fill="url(#veil)"/>`;

// ---------- card frame ----------
/** Card outline. `tab` is where the raised title tab ends; 0 means a plain rounded card. */
const outline = (w, h, tab) => (tab ? `M14 1H${tab - 34}L${tab} 35H${w - 14}Q${w - 1} 35 ${w - 1} 49` : `M14 1H${w - 14}Q${w - 1} 1 ${w - 1} 14`) + `V${h - 14}Q${w - 1} ${h - 1} ${w - 14} ${h - 1}H14Q1 ${h - 1} 1 ${h - 14}V14Q1 1 14 1Z`;
export const cardEdge = (C, w, h, tab = 0) => `<g opacity="${BORDER_OPACITY}"><path d="${outline(w, h, tab)}" fill="none" stroke="${C.line}" stroke-width="2.5"/>${tab ? `<path d="M${tab - 40} 1.5H${tab - 33.5}L${tab} 35H${tab + 26}" fill="none" stroke="${C.spike}" stroke-width="5" stroke-linejoin="round"/>` : ''}</g>`;

const HEADING = 4.2;
/** Background, border and (when given) the title in its tab. */
export function frame(C, w, h, { title, seed }) {
  const tab = title ? r1(98 + letteringWidth(title, HEADING)) : 0;
  return background(C, w, h, tab, { seed, shaft: .55, stops: [[0, .97], [.62, .93], [1, .25]], webFrom: .56 }) + cardEdge(C, w, h, tab) + (title ? lettering(title, 40, 17, HEADING, C.line, C.tube) : '');
}
/** The header is brighter, and draws its own edge after the portrait. */
export const headerBackground = (C, w, h, seed) => background(C, w, h, 0, { seed, shaft: 1, stops: C.headerVeil, webFrom: .66 });
const background = (C, w, h, tab, { seed, shaft, stops, webFrom }) => `<defs><clipPath id="card"><path d="${outline(w, h, tab)}"/></clipPath></defs><g clip-path="url(#card)"><rect width="${w}" height="${h}" fill="${C.card}"/>${shafts(C, w, h, seed, shaft)}${veil(C, w, h, stops)}${web(C, w, h, webFrom, seed + 9)}</g>`;

export const flare = (C, x, y, r) => `<defs><radialGradient id="flare"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="${C.glow}" stop-opacity=".85"/><stop offset="1" stop-color="${C.levels[3]}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#flare)"/><path d="M${x - r * 1.7} ${y}L${x} ${y - 1.6}L${x + r * 1.7} ${y}L${x} ${y + 1.6}ZM${x} ${y - r * 1.2}L${x + 1.4} ${y}L${x} ${y + r * 1.2}L${x - 1.4} ${y}Z" fill="${C.spike}"/>`;

// ---------- outlined headings: single-line letters on a 4x6 grid, stroked twice ----------
const LETTERS = {
  A: 'M0 6V1L1 0H4V6M0 3.4H4', B: 'M0 0H3L4 1V2L3 3H0M3 3L4 4V5L3 6H0V0', C: 'M4 0H1L0 1V5L1 6H4', E: 'M4 0H0V6H4M0 3H3.2',
  G: 'M4 0H1L0 1V5L1 6H4V3H2', J: 'M4 0V5L3 6H1L0 5V4', K: 'M0 0V6M4 0V1L2 3H0M2 3L4 5V6', L: 'M0 0V6H4', N: 'M0 6V0L4 6V0',
  O: 'M1 0H3L4 1V5L3 6H1L0 5V1Z', P: 'M0 6V0H3L4 1V2.6L3 3.6H0', R: 'M0 6V0H3L4 1V2.6L3 3.6H0M2 3.6L4 5.4V6',
  S: 'M4 0H1L0 1V2L1 3H3L4 4V5L3 6H0', T: 'M0 0H4M2 0V6', U: 'M0 0V5L1 6H3L4 5V0'
};
const ADVANCE = 5.45;
const letteringWidth = (word, k) => (word.length * ADVANCE - 1.45) * k;
function lettering(word, x, y, k, line, fill) {
  const place = (d, i) => d.replace(/([MLHV])([\d.]+)(?: ([\d.]+))?/g, (_, c, a, b) => c === 'V' ? `V${r1(y + a * k)}` : `${c}${r1(x + (i * ADVANCE + +a) * k)}${c === 'H' ? '' : ` ${r1(y + b * k)}`}`);
  const d = [...word].map((letter, i) => place(LETTERS[letter], i)).join('');
  const layer = (color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${r1(width * k)}" stroke-linejoin="round" stroke-linecap="square"/>`;
  return layer(line, 1.72) + layer(fill, .86);
}
