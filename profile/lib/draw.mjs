// Shared drawing helpers: squares, text, embedded fonts and the animation loop.
import { readFileSync } from 'node:fs';
import subsetFont from 'subset-font';

export const r1 = n => +n.toFixed(1);
export const escape = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unescape = s => s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

/** Seeded random numbers, so the artwork is identical on every run. */
export const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
/** `count` evenly spaced colours blended through `colors`. */
export const ramp = (colors, count) => Array.from({ length: count }, (_, i) => {
  const p = i / (count - 1) * (colors.length - 1), k = Math.min(colors.length - 2, Math.floor(p));
  return mix(colors[k], colors[k + 1], p - k);
});
export function groupBy(items, key) {
  const groups = new Map();
  for (const item of items) { const k = key(item); groups.has(k) ? groups.get(k).push(item) : groups.set(k, [item]); }
  return groups;
}

// ---------- squares ----------
export const square = (x, y, size, fill, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(size)}" height="${r1(size)}" rx="${r1(size * .2)}" fill="${fill}"${extra && ' ' + extra}/>`;
/** Many squares of one colour as a single path, which is far smaller than separate rects. */
export function squares(points, size, fill, extra = '') {
  if (!points.length) return '';
  const q = r1(size * .2), i = r1(size - 2 * q);
  return `<path fill="${fill}"${extra && ' ' + extra} d="${points.map(([x, y]) => `M${r1(x + q)} ${r1(y)}h${i}q${q} 0 ${q} ${q}v${i}q0 ${q}-${q} ${q}h-${i}q-${q} 0-${q}-${q}v-${i}q0-${q} ${q}-${q}`).join('')}"/>`;
}

// ---------- text ----------
/** `plain` skips the outline that keeps the web texture from running through the words. */
export function text(x, y, content, { size = 22, fill, bold, anchor, plain } = {}) {
  const cls = [bold && 'b', plain && 'n'].filter(Boolean).join(' ');
  return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${fill}"${cls && ` class="${cls}"`}${anchor ? ` text-anchor="${anchor}"` : ''}>${escape(content)}</text>`;
}
/** JetBrains Mono is monospaced: every character is 0.6 of the font size wide. */
export const textWidth = (content, size) => content.length * size * .6;
export function wrap(content, size, width) {
  const lines = [''];
  for (const word of content.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (textWidth(next, size) > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  }
  return lines;
}

const fontFile = weight => readFileSync(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`, import.meta.url));
const FONTS = { 500: fontFile(500), 800: fontFile(800) };
async function fontFaces(body) {
  const used = { 500: new Set(), 800: new Set() };
  for (const [, attributes, content] of body.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)) for (const letter of unescape(content)) used[/class="b/.test(attributes) ? 800 : 500].add(letter);
  const faces = await Promise.all([500, 800].filter(w => used[w].size).map(async w => {
    const font = await subsetFont(FONTS[w], [...used[w]].sort().join(''), { targetFormat: 'woff2' });
    return `@font-face{font-family:J;font-weight:${w};src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")}`;
  }));
  return faces.join('');
}

// ---------- animation ----------
// Every card runs one loop: build, hold, clear, build again. Steps are written in seconds, so a
// different loop length only changes how long the finished card holds.
// Without animation an element shows its finished state, which is also what reduced motion shows.
export const LOOP_SECONDS = 30;
const at = seconds => `${+(seconds / LOOP_SECONDS * 100).toFixed(3)}%`;
const HOLD_END = at(LOOP_SECONDS - 1.4), CLEARED = at(LOOP_SECONDS - .98);
const STYLE = `text{font-family:J,ui-monospace,monospace;font-weight:500;font-variant-ligatures:none;white-space:pre;paint-order:stroke;stroke:var(--card);stroke-width:7px;stroke-linejoin:round}.b{font-weight:800}.n{stroke:none}
.pop,.fade,.draw,.flip,.drop,.once,.sweep{animation-duration:${LOOP_SECONDS}s;animation-iteration-count:infinite;animation-fill-mode:backwards;animation-timing-function:ease-out;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.fade{animation-name:fade}.draw{animation-name:draw;transform-origin:top}.flip{animation-name:flip}.drop{animation-name:drop}.once{animation-name:once;opacity:0}.sweep{animation-name:sweep;opacity:0}
@keyframes pop{0%{opacity:0;transform:scale(.1)}${at(.35)}{opacity:1;transform:scale(1.18)}${at(.56)},${HOLD_END}{opacity:1;transform:none}${CLEARED},100%{opacity:0;transform:scale(.4)}}
@keyframes fade{0%{opacity:0}${at(.56)},${HOLD_END}{opacity:1}${CLEARED},100%{opacity:0}}
@keyframes draw{0%{transform:scaleY(0)}${at(2.24)},${HOLD_END}{transform:none;opacity:1}${CLEARED}{transform:none;opacity:0}100%{transform:scaleY(0);opacity:0}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}${at(.28)}{opacity:1}${at(.7)},${HOLD_END}{opacity:1;transform:none}${CLEARED},100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-90px)}${at(.28)}{opacity:1}${at(.56)}{transform:translateY(4px)}${at(.7)},${HOLD_END}{opacity:1;transform:none}${CLEARED},100%{opacity:0;transform:none}}
@keyframes once{0%{opacity:0}${at(.28)},${at(1.26)}{opacity:1}${at(2.1)},100%{opacity:0}}
@keyframes sweep{0%{opacity:0;transform:translateX(0)}${at(.28)}{opacity:1}${at(1.54)}{opacity:1}${at(1.82)},100%{opacity:0;transform:translateX(var(--distance))}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
export const animate = (name, delay) => `class="${name}" style="animation-delay:${+delay.toFixed(2)}s"`;
export const animated = (name, delay, content) => `<g ${animate(name, delay)}>${content}</g>`;

export async function svg({ width, height, label, body, card }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title><style>${await fontFaces(body)}:root{--card:${card}}${STYLE}</style>${body}</svg>\n`;
}
