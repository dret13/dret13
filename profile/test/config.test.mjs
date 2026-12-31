import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PALETTES } from '../lib/theme.mjs';

const config = JSON.parse(await readFile(new URL('../config.json', import.meta.url), 'utf8'));
const ids = config.tracks.map(track => track.id);

test('every track has a colour in light and dark', () => {
  for (const id of ids) for (const mode of ['light', 'dark']) assert.match(PALETTES[mode].tracks[id] ?? '', /^#[0-9A-F]{6}$/i, `${id} in ${mode}`);
});

test('every About entry and Stack group names a known track', () => {
  for (const entry of config.about) assert.ok(ids.includes(entry.track), `About: ${entry.message}`);
  for (const group of config.stack) assert.ok(ids.includes(group.track), `Stack: ${group.tools.join(', ')}`);
});
