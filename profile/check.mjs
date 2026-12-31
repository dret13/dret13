// Checks the finished cards against GitHub's rules for images. Exits with an error if anything is wrong.
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const here = path => new URL(path, import.meta.url), LIMIT = 300_000, problems = [];
const names = (await readdir(here('cards/'))).filter(n => n.endsWith('.svg')), page = await readFile(here('../README.md'), 'utf8');

await Promise.all(names.map(async name => {
  const content = await readFile(here(`cards/${name}`), 'utf8'), fail = message => problems.push(`${name}: ${message}`);
  await sharp(Buffer.from(content)).metadata().catch(() => fail('is not valid SVG'));
  if (Buffer.byteLength(content) > LIMIT) fail(`is over ${LIMIT / 1000} KB`);
  if (/<script|<foreignObject|\son\w+=|javascript:/i.test(content)) fail('contains a script or handler');
  if (/(?:href|src)\s*=\s*["'](?!#)|@import|url\((?!#|data:font\/woff2;base64,)/i.test(content)) fail('points to an outside file');
  if (/<text/.test(content) && !content.includes('@font-face')) fail('has text but no embedded font');
  if (!content.includes('prefers-reduced-motion:reduce')) fail('ignores reduced motion');
  if (/NaN|undefined|Infinity/.test(content.replace(/base64,[^)]*/g, ''))) fail('contains a broken number');
}));
const used = new Set([...page.matchAll(/profile\/cards\/([\w-]+\.svg)/g)].map(m => m[1]));
for (const name of used) if (!names.includes(name)) problems.push(`README.md: ${name} is missing`);
for (const name of names) if (!used.has(name)) problems.push(`README.md: ${name} is never shown`);
for (const [tag] of page.matchAll(/<img[^>]*>/g)) if (!/alt="[^"]+"/.test(tag)) problems.push('README.md: an image has no alt text');

if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; } else console.log(`All ${names.length} cards are valid.`);
