import { access, copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const candidates = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
let chrome;
for (const candidate of candidates) {
  try { await access(candidate); chrome = candidate; break; } catch { /* try the next browser */ }
}
if (!chrome) throw new Error('Chrome or Chromium is required. Set CHROME_BIN to its executable path.');

const context = { TextEncoder, crypto: webcrypto };
context.window = context;
vm.createContext(context);
for (const name of ['octicons.js', 'tartan.js', 'sweater.js']) {
  vm.runInContext(await readFile(join(root, name), 'utf8'), context, { filename: name });
}
const engine = context.UglyChristmasSweater;
const design = engine.deriveDesign(await engine.sha256('github'), 'classic', null, 'github');
const sweater = engine.renderSweaterSVG(design, { size: 610, idPrefix: 'social', label: 'Red knit sweater with tartan sleeves' });
const fontUrl = 'https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B45L0z3bWuYMBYro.woff2';
const response = await fetch(fontUrl, { signal: AbortSignal.timeout(15000) });
if (!response.ok) throw new Error(`Could not load the display font: ${response.status}`);
const font = Buffer.from(await response.arrayBuffer()).toString('base64');
const star = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0l1.8 8.7L21 3l-5.7 7.2L24 12l-8.7 1.8L21 21l-7.2-5.7L12 24l-1.8-8.7L3 21l5.7-7.2L0 12l8.7-1.8L3 3l7.2 5.7z"/></svg>';
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Social card</title><style>
@font-face{font-family:Display;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:900;font-display:block}
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}body{position:relative;background:#f8f2e6;color:#182d23;font-family:Arial,sans-serif}
.border{position:absolute;inset:0 0 auto;height:12px;background:#a32035 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='12'%3E%3Cpath d='m0 3 4 5 4-5m4 0 4 5 4-5m4 0 4 5 4-5' fill='none' stroke='%23f8e6bd' stroke-width='1.5'/%3E%3C/svg%3E")}
.copy{position:absolute;inset:58px auto auto 54px;width:535px}.eyebrow{display:flex;align-items:center;gap:12px;color:#a32035;font:bold 17px monospace;letter-spacing:2.5px;text-transform:uppercase}.eyebrow svg{width:24px;height:24px}
h1{margin:25px 0 20px;font:900 126px/.81 Display,sans-serif;letter-spacing:-1px;text-transform:uppercase}h1 em{color:#a32035;font-style:normal}p{margin:0;max-width:455px;font-size:23px;line-height:1.45}
.cta{display:inline-flex;align-items:center;gap:18px;margin-top:27px;padding:13px 19px;border-radius:7px;background:#a32035;color:#fff4df;font:bold 17px Arial,sans-serif}.cta span{font-size:23px;line-height:1}
.stage{position:absolute;inset:34px 28px 28px auto;width:560px;border-radius:18px;background:radial-gradient(ellipse at 42% 33%,#486c4f,#244a35 52%,#102d20);overflow:hidden}
.stage:before{content:'';position:absolute;inset:14px;border:1px dashed #e1cc9a70;border-radius:10px}
.stage:after{content:'';position:absolute;inset:0;opacity:.13;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E")}
.sweater{position:absolute;inset:-14px auto auto -23px;transform:rotate(-7deg);filter:drop-shadow(4px 8px 4px #08130b99) drop-shadow(12px 19px 13px #08130b99)}
.spark{position:absolute;color:#f8cc65;width:31px;height:31px;top:106px;left:35px}.spark.two{top:89px;left:auto;right:39px;width:22px;height:22px}
.badge{position:absolute;right:25px;bottom:33px;width:118px;height:118px;display:grid;place-items:center;clip-path:polygon(50% 0,61% 9%,75% 6%,81% 19%,94% 25%,91% 39%,100% 50%,91% 61%,94% 75%,81% 81%,75% 94%,61% 91%,50% 100%,39% 91%,25% 94%,19% 81%,6% 75%,9% 61%,0 50%,9% 39%,6% 25%,19% 19%,25% 6%,39% 9%);background:#f8cc65;color:#402817;text-align:center;transform:rotate(11deg);font:900 19px/1.05 Display,sans-serif;text-transform:uppercase}.badge span{width:58%}.badge strong{display:block;font-size:25px;margin-bottom:3px}
.url{position:absolute;left:54px;bottom:24px;color:#6b6d5f;font:13px monospace}
</style></head><body><div class="border"></div>
<div class="copy"><div class="eyebrow">${star} Developer edition</div><h1>Ugly<br>Christmas<br><em>Sweater.</em></h1><p>Your GitHub activity.<br>One gloriously ugly knit.</p><div class="cta">Find your sweater <span>&rarr;</span></div></div>
<div class="stage"><div class="sweater">${sweater}</div><div class="spark">${star}</div><div class="spark two">${star}</div><div class="badge"><span><strong>100%</strong>Digital<br>wool</span></div></div>
<div class="url">leereilly.net/ugly-christmas-sweater</div></body></html>`;

const temporary = await mkdtemp(join(tmpdir(), 'sweater-social-'));
try {
  const source = join(temporary, 'card.html');
  const output = join(temporary, 'card.png');
  await writeFile(source, html);
  await promisify(execFile)(chrome, [
    '--headless', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    `--user-data-dir=${join(temporary, 'profile')}`, '--force-device-scale-factor=1',
    '--window-size=1200,630', '--timeout=10000', `--screenshot=${output}`, pathToFileURL(source).href,
  ], { timeout: 30000 });
  const png = await readFile(output);
  if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) throw new Error('Unexpected social card dimensions.');
  await copyFile(output, join(root, 'og-image.png'));
  console.log('Generated og-image.png (1200 x 630).');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
