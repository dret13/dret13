// Draws every card in light and dark into profile/cards/ and writes README.md.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { svg } from './lib/draw.mjs';
import { PALETTES } from './lib/theme.mjs';
import { cardList } from './lib/cards.mjs';
import { readme } from './lib/readme.mjs';
import { sampleData, today as todayIn } from './lib/numbers.mjs';

const here = path => new URL(path, import.meta.url);
const json = async path => JSON.parse(await readFile(here(path), 'utf8'));

const config = await json('config.json'), portrait = await json('portrait.json'), today = todayIn(config.timezone);
const data = await json('data/github.json').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  console.log('No fetched data found, so the number cards use sample data and say so.');
  return sampleData(today);
});

const context = { config, data, portrait, today }, cards = cardList(context), files = new Map();
await Promise.all(cards.flatMap(card => Object.entries(PALETTES).map(async ([mode, C]) => {
  const body = card.draw({ ...context, C, mode });
  files.set(`${card.id}-${mode}.svg`, await svg({ width: card.width, height: card.height, label: card.alt, body, card: C.card }));
})));

await mkdir(here('cards/'), { recursive: true });
for (const [name, content] of files) await writeFile(here(`cards/${name}`), content);
// Remove cards for projects or links that are no longer in config.json.
for (const name of await readdir(here('cards/'))) if (name.endsWith('.svg') && !files.has(name)) await rm(here(`cards/${name}`));
await writeFile(here('../README.md'), readme(cards, context));
console.log(`Drew ${cards.length} cards in light and dark, and wrote README.md.`);
