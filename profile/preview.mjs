// Local preview of README.md at GitHub's width, in light and dark. Nothing here is published.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url), port = Number(process.env.PORT) || 4173;
const page = async () => {
  const source = (await readFile(new URL('README.md', root), 'utf8')).replace(/<!--[\s\S]*?-->/g, '');
  const body = mode => source.replace(/<picture>.*?srcset="([^"]*)-dark\.svg".*?<img src="[^"]*"([^>]*)><\/picture>/g, `<img src="/$1-${mode}.svg"$2>`);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Profile preview</title><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.5 -apple-system,"Segoe UI",sans-serif;background:#0d1117;color:#e6edf3}
nav{position:sticky;top:0;z-index:1;display:flex;gap:8px;padding:12px 20px;background:#0d1117;border-bottom:1px solid #30363d}
button{font:inherit;color:inherit;background:none;border:1px solid #30363d;border-radius:6px;padding:6px 14px;cursor:pointer}button[aria-pressed=true]{background:#1f6f63}
main{display:flex;justify-content:safe center;align-items:stretch}section{padding:24px;flex:0 1 894px;min-width:0}.light{background:#fff;color:#1f2328}
main[data-show=dark] .light,main[data-show=light] .dark{display:none}img{max-width:100%;vertical-align:middle}p{margin:0 0 16px}a{color:#4493f8}.light a{color:#0969da}</style></head><body>
<nav><button data-show="dark">Dark</button><button data-show="light">Light</button><button data-show="both">Side by side</button></nav>
<main><section class="dark">${body('dark')}</section><section class="light">${body('light')}</section></main>
<script>const show=v=>{document.querySelector('main').dataset.show=v;document.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===v));history.replaceState(0,'','#'+v)};document.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.show));show(location.hash.slice(1)||'dark')</script></body></html>`;
};
createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname, card = path.match(/^\/profile\/cards\/([\w-]+\.svg)$/);
  try {
    if (path === '/') response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(await page());
    else if (card) response.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'no-store' }).end(await readFile(new URL(`profile/cards/${card[1]}`, root)));
    else response.writeHead(404).end();
  } catch { response.writeHead(500).end('Run "npm run render" first.'); }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}`));
