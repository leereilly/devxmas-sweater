// Regenerates media/gallery.svg: five gallery sweaters cross-fading in a seamless loop on a transparent background.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const USERS = ['taylormileski', 'al-evans', 'laviniasf', 'hubot', 'grinch'];
const HOLD = 3; // seconds each sweater is on screen, including its fade-out
const FADE = 0.6;
const SIZE = 600;
const CAPTION = 56;

const context = { TextEncoder, crypto: webcrypto };
context.window = context;
vm.createContext(context);
for (const name of ['octicons.js', 'tartan.js', 'sweater.js']) {
  vm.runInContext(await readFile(join(root, name), 'utf8'), context, { filename: name });
}
const engine = context.UglyChristmasSweater;

const cycle = HOLD * USERS.length;
const pct = seconds => +(seconds / cycle * 100).toFixed(3);
const EPS = 0.001;

// Keep one sweater fully opaque during every cross-fade so the transparent background never shows
// through. Each incoming sweater fades in on top of the previous one; the wrap back to the first
// sweater (which sits underneath in the DOM) is the last sweater fading out instead.
function keyframes(i) {
  const last = USERS.length - 1;
  const start = i * HOLD, end = start + HOLD;
  if (i === 0) {
    return `0%{opacity:1}${pct(end)}%{opacity:1}${pct(end) + EPS}%{opacity:0}` +
      `${pct(cycle - FADE)}%{opacity:0}${pct(cycle - FADE) + EPS}%{opacity:1}100%{opacity:1}`;
  }
  const fadeIn = `0%{opacity:0}${pct(start - FADE)}%{opacity:0}${pct(start)}%{opacity:1}`;
  if (i === last) return `${fadeIn}${pct(end - FADE)}%{opacity:1}100%{opacity:0}`;
  return `${fadeIn}${pct(end)}%{opacity:1}${pct(end) + EPS}%{opacity:0}100%{opacity:0}`;
}

// Captions fade out, then the next fades in, so two names never overlap.
function captionKeyframes(i) {
  const half = FADE / 2, start = i * HOLD, end = start + HOLD;
  if (i === 0) {
    return `0%{opacity:1}${pct(end - FADE)}%{opacity:1}${pct(end - half)}%{opacity:0}${pct(cycle - half)}%{opacity:0}100%{opacity:1}`;
  }
  return `0%{opacity:0}${pct(start - half)}%{opacity:0}${pct(start)}%{opacity:1}${pct(end - FADE)}%{opacity:1}${pct(end - half)}%{opacity:0}100%{opacity:0}`;
}

const frames = await Promise.all(USERS.map(async (login, i) => {
  // Same inputs as the pinned gallery cards: classic palette, no contribution data.
  const design = engine.deriveDesign(await engine.sha256(login), 'classic', null, login);
  const sweater = engine.renderSweaterSVG(design, { size: SIZE, idPrefix: `g${i}`, label: `Sweater for ${login}` });
  return `<g class="frame"${i ? '' : ' id="first"'} style="animation-name:f${i}">${sweater}</g>`;
}));
const captions = USERS.map((login, i) =>
  `<text class="caption" x="${SIZE / 2}" y="${SIZE + CAPTION - 16}" style="animation-name:c${i}">@${login}</text>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE + CAPTION}" viewBox="0 0 ${SIZE} ${SIZE + CAPTION}" role="img" aria-label="Ugly Christmas sweaters for ${USERS.map(u => '@' + u).join(', ')}">
<style>
.frame,.caption{opacity:0;animation:${cycle}s linear infinite}
.frame>svg{animation:sway ${HOLD}s ease-in-out infinite;transform-origin:50% 45%;transform-box:fill-box}
.caption{font:700 30px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;fill:#a32035;text-anchor:middle}
${USERS.map((_, i) => `@keyframes f${i}{${keyframes(i)}}\n@keyframes c${i}{${captionKeyframes(i)}}`).join('\n')}
@keyframes sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@media (prefers-reduced-motion:reduce){.frame,.frame>svg,.caption{animation:none}#first,.caption:first-of-type{opacity:1}}
</style>
${frames.join('\n')}
${captions.join('\n')}
</svg>
`;

await mkdir(join(root, 'media'), { recursive: true });
await writeFile(join(root, 'media', 'gallery.svg'), svg);
console.log(`Generated media/gallery.svg (${USERS.length} sweaters, ${cycle}s loop, ${(svg.length / 1024).toFixed(0)} KB).`);
