// One function per card. Each takes the card context and returns the SVG body.
// Context: C (palette), mode, config, data, portrait, today.
import { animate, animated, groupBy, mix, r1, ramp, rng, square, squares, text, textWidth, wrap } from './draw.mjs';
import { cardEdge, flare, frame, headerBackground } from './theme.mjs';
import { format, languageShares, monthDay, shortHash, streaks, towerHeights, whenLabel } from './numbers.mjs';
import { PIXEL_FONT } from './pixels.mjs';
import { icon } from './icons.mjs';

const FULL = 1280, HALF = 630;
const chip = (C, x, y, width, height, fill) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(width)}" height="${height}" rx="6" fill="${fill}" stroke="${C.border}" stroke-width="1.5"/>`;
const sampleLabel = (C, data, right, y) => {
  if (!data.sample) return '';
  const width = textWidth('Sample data', 16) + 20;
  return chip(C, right - width, y, width, 28, C.card) + text(right - width + 10, y + 19.5, 'Sample data', { size: 16, bold: true, fill: C.text, plain: true });
};

// ---------- 1. header ----------
function portraitSquares({ C, mode, portrait }, x0, y0, pitch) {
  const shades = ramp(C.levels.slice(1), 7), empty = [], filled = [];
  portrait.cells.forEach((shade, i) => {
    const x = i % portrait.size, y = Math.floor(i / portrait.size), point = [x0 + x * pitch, y0 + y * pitch];
    // Dark mode draws light on dark and light mode dark on light, so the shades flip.
    if (shade < 0) empty.push(point); else filled.push({ point, shade: mode === 'dark' ? shade : 6 - shade, wave: Math.floor((x + y) / 2) });
  });
  const size = pitch * .86;
  const waves = [...groupBy(filled, c => c.wave)].sort((a, b) => a[0] - b[0]);
  return squares(empty, pitch * .82, C.levels[0], 'opacity=".5"') + waves.map(([wave, cells]) =>
    animated('pop', wave * .045, [...groupBy(cells, c => c.shade)].map(([s, group]) => squares(group.map(c => c.point), size, shades[s])).join(''))).join('');
}
function nameGrid({ C, config }, x0, y0, width, height) {
  const letters = [...config.name.toUpperCase()].map(c => PIXEL_FONT[c] ?? PIXEL_FONT[' ']), nameWidth = letters.length * 6 - 1;
  const columns = Math.max(45, nameWidth + 4), pitch = width / columns, size = pitch * .84, rowCount = Math.floor(height / pitch);
  const left = Math.floor((columns - nameWidth) / 2), top = Math.floor((rowCount - 7) / 2), random = rng(7), at = (x, y) => [x0 + x * pitch, y0 + y * pitch];
  const base = [], noise = [];
  for (let x = 0; x < columns; x++) {
    const byLevel = {};
    for (let y = 0; y < rowCount; y++) {
      base.push(at(x, y));
      const level = random() < .5 ? 0 : 1 + Math.floor(random() * 3);
      if (level) (byLevel[level] ??= []).push(at(x, y));
    }
    noise.push(animated('once', x * .02, Object.entries(byLevel).map(([l, points]) => squares(points, size, C.levels[l])).join('')));
  }
  const lit = letters.flatMap((letter, i) => letter.flatMap((row, y) => [...row].map((bit, x) => bit === '1' && [left + i * 6 + x, top + y]).filter(Boolean)))
    .map(([x, y]) => square(...at(x, y), size, C.levels[4], animate('pop', .9 + (x - left) * .045 + y * .012))).join('');
  const gridHeight = r1(rowCount * pitch);
  return squares(base, size, C.levels[0], 'opacity=".82"') + noise.join('') + lit
    + `<defs><linearGradient id="sweep"><stop offset="0" stop-color="${C.glow}" stop-opacity="0"/><stop offset=".5" stop-color="${C.glow}" stop-opacity=".6"/><stop offset="1" stop-color="${C.glow}" stop-opacity="0"/></linearGradient><clipPath id="grid"><rect x="${x0}" y="${y0}" width="${r1(width)}" height="${gridHeight}"/></clipPath></defs>`
    + `<g clip-path="url(#grid)"><rect x="${x0 - 140}" y="${y0}" width="140" height="${gridHeight}" fill="url(#sweep)" class="sweep" style="--distance:${Math.round(width + 140)}px;animation-delay:2.9s"/></g>`;
}
/** One square and title per track, sized to fit the plate. */
function roleLine({ C, config }, x, y, room) {
  const roles = config.tracks.map(t => t.role), letters = roles.join('').length, size = Math.min(23, (room - roles.length * 48) / (letters * .6));
  return config.tracks.map(track => {
    const out = square(x, y - 16, 17, C.tracks[track.id]) + text(x + 25, y, track.role, { size: r1(size), bold: true, fill: C.text });
    x += 25 + textWidth(track.role, size) + 26;
    return out;
  }).join('');
}
function header(context) {
  const { C, config } = context, w = FULL, h = 420, x = 462, plate = `M${x} 398V322L${x + 24} 298H1220L1244 322V398`;
  const dim = `<defs><linearGradient id="dim"><stop offset="0" stop-color="${C.card}" stop-opacity=".84"/><stop offset=".78" stop-color="${C.card}" stop-opacity=".78"/><stop offset="1" stop-color="${C.card}" stop-opacity="0"/></linearGradient></defs>`;
  const { now, next } = config.location, size = 20.5, tx = x + 30, nowWidth = textWidth(now, size), ly = 378.5;
  const arrow = `<path d="M${r1(tx + nowWidth + 10)} ${ly - 6}h22m-8.4-7l8.4 7l-8.4 7" fill="none" stroke="${C.accent}" stroke-width="2.2"/>`;
  return headerBackground(C, w, h, 41)
    + `${dim}<g clip-path="url(#card)"><rect width="470" height="${h}" fill="url(#dim)"/>${portraitSquares(context, 6, 1, 10.45)}</g>` + cardEdge(C, w, h)
    + nameGrid(context, x, 50, 783, 209)
    + `<path d="${plate}Z" fill="${C.card}" opacity=".9"/><path d="${plate}" fill="none" stroke="${C.line}" stroke-width="2.5"/>` + flare(C, x + 24, 298, 15)
    + roleLine(context, tx, 343, w - 36 - tx - 24)
    + text(tx, ly, now, { size, fill: C.secondary }) + (next ? arrow + text(tx + nowWidth + 44, ly, [next, config.note].filter(Boolean).join('  ·  '), { size, fill: C.secondary }) : '');
}

// ---------- 2. tracks ----------
const TRACK = { top: 84, height: 318, gap: 20 };
const tracksHeight = TRACK.top + TRACK.height + 32;
function tracks({ C, mode, config }) {
  const w = FULL, left = 36, count = config.tracks.length, width = (w - 2 * left - (count - 1) * TRACK.gap) / count, fill = mix(C.card, C.levels[0], mode === 'dark' ? .75 : .6);
  return frame(C, w, tracksHeight, { title: 'TRACKS', seed: 17 }) + config.tracks.map((track, i) => {
    const x = left + i * (width + TRACK.gap), y = TRACK.top, color = C.tracks[track.id], inner = x + 22, plain = true, start = .2 + i * .5;
    const cells = Math.floor((width - 44 + 4) / 15), shades = ramp([mix(C.card, color, .3), color], cells);
    const bar = Array.from({ length: cells }, (_, k) => square(inner + k * 15, y + 20, 11.5, shades[k], animate('pop', start + k * .035))).join('');
    const numbers = Math.max(...track.proof.map(([value]) => textWidth(value, 28))) + 16;
    const proof = track.proof.map(([value, label], k) => {
      const py = y + 170 + k * 54, lines = wrap(label, 17, width - 44 - numbers);
      return animated('fade', start + .7 + k * .25, text(inner, py + 5, value, { size: 28, bold: true, fill: color, plain }) + lines.map((line, n) => text(inner + numbers, py + (lines.length > 1 ? -7 : 2) + n * 21, line, { size: 17, fill: C.text, plain })).join(''));
    }).join('');
    return `<rect x="${r1(x)}" y="${y}" width="${r1(width)}" height="${TRACK.height}" rx="12" fill="${fill}" stroke="${mix(C.card, color, .45)}" stroke-width="2"/>` + bar
      + text(inner, y + 72, track.title, { size: 28, bold: true, fill: color, plain }) + text(inner, y + 104, track.claim, { size: 17, fill: C.secondary, plain })
      + `<path d="M${r1(inner)} ${y + 124}H${r1(x + width - 22)}" stroke="${C.border}" stroke-width="2"/>` + proof;
  }).join('');
}

// ---------- 3. about: a commit graph with one branch per track ----------
const ABOUT = { top: 122, row: 47, lane: 30, left: 58 };
const aboutHeight = config => ABOUT.top + (config.about.length - 1) * ABOUT.row + 46;
function about({ C, config, today }) {
  const w = FULL, h = aboutHeight(config), size = 21, label = '(HEAD -> main)', lanes = config.tracks.map(t => t.id), rows = config.about;
  const laneX = track => ABOUT.left + lanes.indexOf(track) * ABOUT.lane, rowY = i => ABOUT.top + i * ABOUT.row - 7;
  // Each branch runs from its first entry to its latest, leaves the entry before it, and merges into HEAD.
  const branches = lanes.map((track, n) => {
    const own = rows.map((r, i) => r.track === track ? i : -1).filter(i => i >= 0);
    if (!own.length) return '';
    const newest = own[0], oldest = own.at(-1), x = laneX(track), bend = ABOUT.row * .5;
    let d = `M${x} ${rowY(oldest)}`;
    if (newest === 0) d += `V${rowY(0)}`; else d += `V${rowY(0) + ABOUT.row * .8}C${x} ${rowY(0) + ABOUT.row * .3} ${laneX(rows[0].track)} ${rowY(0) + ABOUT.row * .5} ${laneX(rows[0].track)} ${rowY(0)}`;
    if (oldest < rows.length - 1) { const from = laneX(rows[oldest + 1].track), fy = rowY(oldest + 1); d += `M${x} ${rowY(oldest)}C${x} ${rowY(oldest) + bend} ${from} ${fy - bend} ${from} ${fy}`; }
    return `<path d="${d}" fill="none" stroke="${C.tracks[track]}" stroke-width="3.5" opacity=".7" ${animate('draw', .2 + n * .3)}/>`;
  }).reverse().join('');
  const textX = ABOUT.left + (lanes.length - 1) * ABOUT.lane + 34;
  return frame(C, w, h, { title: 'ABOUT', seed: 11 }) + branches + rows.map((entry, i) => {
    const y = ABOUT.top + i * ABOUT.row, hash = shortHash(entry.message), head = i === 0, color = C.tracks[entry.track], next = textX + textWidth(hash, size) + 15;
    return animated('fade', .4 + i * .28, square(laneX(entry.track) - 9, rowY(i) - 9, 18, color) + text(textX, y, hash, { size, fill: color })
      + (head ? text(next, y, label, { size, bold: true, fill: color }) : '') + text(head ? next + textWidth(label, size) + 13 : next, y, entry.message, { size, fill: C.text, bold: head })
      + text(w - 40, y, whenLabel(entry, today), { size: 19, fill: C.secondary, anchor: 'end' }));
  }).join('');
}

// ---------- 4. stack: one labelled group per track ----------
const TILE = { size: 138, gap: 14, perRow: 8, top: 120, label: 40 };
/** Groups fill rows of eight. A group shares a row with the one before it when it fits. */
function stackLayout(groups) {
  const placed = [], labels = [];
  let column = 0, y = TILE.top;
  groups.forEach((group, g) => {
    if (g && (column + group.tools.length > TILE.perRow || column === 0)) { if (column) y += TILE.size; y += TILE.label + 10; column = 0; }
    labels.push({ group, column, y });
    group.tools.forEach((tool, i) => {
      if (column === TILE.perRow) { column = 0; y += TILE.size + TILE.gap; }
      placed.push({ tool, track: group.track, column, y });
      column++;
    });
    if (column === TILE.perRow) { column = 0; y += TILE.size; }
  });
  return { placed, labels, height: (column ? y + TILE.size : y) + 32 };
}
const stackHeight = config => stackLayout(config.stack).height;
function stack({ C, mode, config }) {
  const { size, gap, perRow } = TILE, w = FULL, { placed, labels, height } = stackLayout(config.stack), left = (w - perRow * size - (perRow - 1) * gap) / 2, fill = mix(C.card, C.levels[0], mode === 'dark' ? .75 : .6), at = column => left + column * (size + gap);
  return frame(C, w, height, { title: 'STACK', seed: 23 }) + labels.map(({ group, column, y }) => square(at(column), y - 28, 14, C.tracks[group.track]) + text(at(column) + 23, y - 15, config.tracks.find(t => t.id === group.track).title, { size: 19, bold: true, fill: C.tracks[group.track] })).join('')
    + placed.map(({ tool, track, column, y }, i) => {
      const x = at(column), lines = tool.length > 11 ? wrap(tool, 17, size - 20) : [tool], two = lines.length > 1;
      return animated('flip', .2 + i * .09, `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="12" fill="${fill}" stroke="${C.border}" stroke-width="2"/>` + icon(tool, x + size / 2 - 25, y + (two ? 16 : 24), 50, C.tracks[track])
        + lines.map((line, k) => text(x + size / 2, y + (two ? 94 : 110) + k * 22, line, { size: 17, fill: C.text, anchor: 'middle', plain: true })).join(''));
    }).join('');
}

// ---------- 4. stats ----------
const statItems = data => [['Commits', data.commits], ['PRs', data.pullRequests], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]];
function stats({ C, data }) {
  const w = HALF, h = 440, floor = 378, pitch = 25, size = 21.5, rowCount = 9, items = statItems(data), heights = towerHeights(items.map(i => i[1]), rowCount), shades = ramp([C.levels[2], C.levels[4]], rowCount);
  return frame(C, w, h, { title: 'STATS', seed: 31 }) + sampleLabel(C, data, w - 24, 50) + items.map(([name, value], i) => {
    const x = 44 + i * 113, middle = x + 1.5 * pitch - 2, blocks = heights[i];
    const empty = [0, 1, 2].map(k => `<rect x="${x + k * pitch + 1}" y="${floor - pitch + 1}" width="${size - 2}" height="${size - 2}" rx="4" fill="${C.levels[0]}" stroke="${C.border}" stroke-width="2"/>`).join('');
    const tower = Array.from({ length: blocks }, (_, row) => animated('drop', .2 + i * .15 + row * .13, squares([0, 1, 2].map(k => [x + k * pitch, floor - (row + 1) * pitch]), size, shades[row]))).join('');
    return empty + tower + animated('fade', .4 + i * .15 + blocks * .13, text(middle, floor - Math.max(1, blocks) * pitch - 12, format(value), { size: 25, bold: true, fill: C.text, anchor: 'middle' })) + text(middle, floor + 28, name, { size: 18, fill: C.secondary, anchor: 'middle' });
  }).join('');
}

// ---------- 5. languages ----------
const languageColors = C => [C.levels[4], C.levels[2], C.steel, C.levels[3], C.levels[1]];
function languages({ C, data }) {
  const w = HALF, h = 440, pitch = 30.5, shares = languageShares(data.languages), colors = languageColors(C);
  const cells = shares.flatMap((l, k) => Array(l.percent).fill(colors[k])).map((color, n) => square(36 + (n % 10) * pitch, 100 + Math.floor(n / 10) * pitch, 26.5, color, animate('pop', .2 + n * .024))).join('');
  const legend = shares.map((l, k) => { const y = 132 + k * 58; return square(368, y - 16, 20, colors[k]) + text(400, y, l.name, { size: Math.min(21, r1(150 / (l.name.length * .6))), fill: C.text }) + text(w - 34, y, `${l.percent}%`, { size: 21, bold: true, fill: C.text, anchor: 'end' }); }).join('');
  return frame(C, w, h, { title: 'LANGUAGES', seed: 37 }) + sampleLabel(C, data, w - 24, 50) + cells + legend + text(368, 396, '1 square = 1%', { size: 16, fill: C.secondary });
}

// ---------- 6. streak ----------
const daysLabel = n => `${n} ${n === 1 ? 'day' : 'days'}`;
const range = days => !days.length ? 'none' : days.length === 1 ? monthDay(days[0].date) : `${monthDay(days[0].date)} - ${monthDay(days.at(-1).date)}`;
function streak({ C, data }) {
  const w = FULL, h = 342, pitch = 17.3, size = 14.2, left = 36, top = 134, side = 988, { current, longest } = streaks(data.days), at = d => [left + d.week * pitch, top + d.weekday * pitch];
  const year = [...groupBy(data.days, d => d.week)].map(([week, days]) => animated('pop', .1 + week * .022, [...groupBy(days, d => d.level)].map(([level, group]) => squares(group.map(at), size, C.levels[level])).join(''))).join('');
  // The longest streak keeps its real shades and gets a thin outline, so it is marked without a colour of its own.
  const outline = `stroke="${C.secondary}" stroke-width="1.8" `;
  const lit = longest.map((d, i) => square(...at(d), size, C.levels[d.level], outline + animate('pop', 1.7 + i * Math.min(.07, 2 / longest.length)))).join('');
  let previous = -9;
  const months = data.days.filter(d => d.date.endsWith('-01') && d.week - previous > 2 && d.week < 52 && (previous = d.week, true)).map(d => text(left + d.week * pitch, top - 12, monthDay(d.date).split(' ')[0], { size: 17, fill: C.secondary })).join('');
  const y = top + 7 * pitch + 36, small = { size: 17, fill: C.secondary };
  const legend = text(left, y, 'Less', small) + C.levels.map((c, i) => square(left + 52 + i * 19, y - 13, 15, c)).join('') + text(left + 154, y, 'More', small) + square(left + 236, y - 13, 15, C.levels[1], outline) + text(left + 260, y, 'Longest streak', small);
  const figure = (fy, value, name, detail, fill) => text(side, fy, value, { size: 34, bold: true, fill }) + text(side, fy + 24, name, { size: 17, fill: C.text }) + text(side + textWidth(name, 17) + 12, fy + 24, detail, small);
  return frame(C, w, h, { title: 'STREAK', seed: 47 }) + sampleLabel(C, data, 952, 54) + year + lit + months + legend
    + figure(98, format(data.contributions), 'Total', 'past year', C.text) + figure(184, daysLabel(current.length), 'Current', range(current), C.text) + figure(270, daysLabel(longest.length), 'Longest', range(longest), C.text);
}

// ---------- 7. projects ----------
const projects = ({ C, config }) => frame(C, FULL, 110, { title: 'PROJECTS', seed: 53 }) + text(36, 84, config.projectsNote, { size: 20, fill: C.secondary });
function project({ C, config, data }, i) {
  const p = config.projects[i], w = HALF, h = 236, left = 36, y = 196, delay = .3 + i * .15;
  let out = frame(C, w, h, { seed: 61 + i * 7 }) + text(left, 56, p.name, { size: 31, bold: true, fill: C.text });
  if (p.label) { const x = left + textWidth(p.name, 31) + 18; out += chip(C, x, 34, textWidth(p.label, 16) + 20, 28, C.card) + text(x + 10, 53.5, p.label, { size: 16, fill: C.secondary, plain: true }); }
  out += wrap(p.description, 21, w - 2 * left).slice(0, 3).map((line, k) => text(left, 100 + k * 30, line, { size: 21, fill: C.text })).join('');
  // Same colour as on the languages card; anything outside its top four counts as "Other".
  const rank = languageShares(data.languages).findIndex(l => l.name === p.language), dot = languageColors(C)[rank < 0 ? 4 : rank];
  out += square(left, y - 15, 18, dot, animate('pop', delay)) + text(left + 27, y, p.language, { size: 18, fill: C.text });
  let x = left + 27 + textWidth(p.language, 18) + 20;
  p.tags.forEach((tag, k) => { const width = textWidth(tag, 16) + 20; out += animated('fade', delay + .2 + k * .15, chip(C, x, y - 20, width, 29, mix(C.card, C.levels[0], .9)) + text(x + 10, y, tag, { size: 16, fill: C.accent, plain: true })); x += width + 9; });
  return out;
}

// ---------- 8. links ----------
function link({ C, config }, i) {
  const { name, icon: iconName } = config.links[i], w = 300, h = 92, size = 25, x = (w - 52 - textWidth(name, size)) / 2;
  return frame(C, w, h, { seed: 91 + i * 3 }) + animated('pop', .1 + i * .2, icon(iconName, x, 27, 38, C.accent)) + text(x + 52, 55, name, { size, bold: true, fill: C.text });
}

// ---------- 9. footer ----------
function footer({ C }) {
  const w = FULL, h = 150, count = 67, pitch = 18, left = 38, shades = ramp([C.levels[2], C.levels[4]], 12), at = i => [left + i * pitch, 70];
  const indexes = Array.from({ length: count }, (_, i) => i);
  return frame(C, w, h, { seed: 71 }) + text(left, 50, '$', { size: 22, bold: true, fill: C.accent }) + text(left + 24, 50, 'git push origin main', { size: 22, fill: C.text })
    + squares(indexes.map(at), 15, C.levels[0]) + indexes.map(i => square(...at(i), 15, shades[Math.floor(i / count * 12)], animate('pop', .3 + i * .035))).join('')
    + animated('fade', 2.7, flare(C, left + count * pitch - 10, 77, 17)) + animated('fade', 2.8, text(left, 124, 'Everything up-to-date', { size: 22, bold: true, fill: C.text }));
}

const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Every card in page order, with its size, alt text and drawing function. */
export function cardList({ config, data, today }) {
  const { current, longest } = streaks(data.days), sample = data.sample ? 'Sample data. ' : '', { now, next } = config.location;
  return [
    { id: 'header', width: FULL, height: 420, draw: header, alt: `${config.fullName}. ${config.tracks.map(t => t.role).join(', ')}. ${now}${next ? `, moving to ${next}` : ''}. ${config.note}.` },
    { id: 'tracks', width: FULL, height: tracksHeight, draw: tracks, alt: config.tracks.map(t => `${t.title}: ${t.claim}. ${t.proof.map(p => p.join(' ')).join('; ')}.`).join(' ') },
    { id: 'about', width: FULL, height: aboutHeight(config), draw: about, alt: `About: ${config.about.map(e => `${e.message} (${whenLabel(e, today)})`).join('; ')}` },
    { id: 'stack', width: FULL, height: stackHeight(config), draw: stack, alt: `Stack. ${config.stack.map(g => `${config.tracks.find(t => t.id === g.track).title}: ${g.tools.join(', ')}`).join('. ')}` },
    { id: 'stats', width: HALF, height: 440, draw: stats, alt: `${sample}Stats: ${statItems(data).map(([n, v]) => `${n} ${format(v)}`).join(', ')}` },
    { id: 'languages', width: HALF, height: 440, draw: languages, alt: `${sample}Languages: ${languageShares(data.languages).map(l => `${l.name} ${l.percent}%`).join(', ')}` },
    { id: 'streak', width: FULL, height: 342, draw: streak, alt: `${sample}${format(data.contributions)} contributions in the past year. Current streak ${daysLabel(current.length)}. Longest streak ${daysLabel(longest.length)} (${range(longest)}).` },
    { id: 'projects', width: FULL, height: 110, draw: projects, alt: `Projects. ${config.projectsNote}` },
    ...config.projects.map((p, i) => ({ id: `project-${slug(p.name)}`, group: 'project', url: p.url, width: HALF, height: 236, draw: c => project(c, i), alt: `${p.name}${p.label ? ` (${p.label.toLowerCase()})` : ''}: ${p.description} ${[p.language, ...p.tags].join(', ')}` })),
    ...config.links.map((l, i) => ({ id: `link-${slug(l.name)}`, group: 'link', url: l.url, width: 300, height: 92, draw: c => link(c, i), alt: l.name })),
    { id: 'footer', width: FULL, height: 150, draw: footer, alt: 'git push origin main. Everything up-to-date.' }
  ];
}
