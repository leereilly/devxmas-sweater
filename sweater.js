/*
 * Ugly Christmas Sweater engine
 * SHA-256(username) + GitHub contributions + Dev Tartan -> deterministic ugly Christmas sweater (SVG)
 * No dependencies. Shared by index.html, about.html and 404.html.
 */
(function (global) {
  'use strict';

  // ── Hashing & PRNG ────────────────────────────────────────────
  async function sha256(str) {
    const data = new TextEncoder().encode(str);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return new Uint8Array(buf);
  }

  // sfc32 seeded from 16 hash bytes. Every design decision draws from this stream.
  function makeRng(bytes) {
    const u32 = i => ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
    let a = u32(0), b = u32(4), c = u32(8), d = u32(12);
    const next = () => {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
    for (let i = 0; i < 15; i++) next();
    const r = next;
    r.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    r.pick = arr => arr[Math.floor(next() * arr.length)];
    r.chance = p => next() < p;
    r.shuffle = arr => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    };
    return r;
  }

  // ── Contributions ─────────────────────────────────────────────
  // https://github.com/<user>.contribs returns CORS-enabled JSON with 53 weeks of levels 0-4.
  async function fetchContribs(username, onUnavailable) {
    try {
      const res = await fetch(`https://github.com/${encodeURIComponent(username)}.contribs`, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!res.ok) {
        if (onUnavailable) await onUnavailable(res.status);
        return null;
      }
      const json = await res.json();
      if (!json || !Array.isArray(json.weeks)) return null;
      return summarizeContribs(json);
    } catch (e) {
      return null;
    }
  }

  function summarizeContribs(json) {
    const days = [];
    for (const w of json.weeks) {
      for (const d of w.contribution_days || []) days.push(d);
    }
    let streak = 0, longest = 0, best = 0, activeDays = 0;
    for (const d of days) {
      if (d.count > 0) { streak++; activeDays++; longest = Math.max(longest, streak); } else streak = 0;
      best = Math.max(best, d.count);
    }
    return {
      total: json.total_contributions || 0,
      weeks: json.weeks,
      days,
      longestStreak: longest,
      bestDay: best,
      activeDays,
      from: json.from,
      to: json.to,
    };
  }

  // ── Palettes ──────────────────────────────────────────────────
  const PALETTES = {
    classic: {
      name: 'Classic',
      a: { main: ['#d62828', '#c8102e', '#e03131', '#b91c1c'], dark: ['#8d0f14', '#9b1b1f', '#7f1d1d'] },
      b: { main: ['#2f855a', '#3a7d44', '#4c9a2a', '#6a994e'], dark: ['#1b4332', '#14532d', '#22543d'] },
      light: ['#ffffff', '#fff8e7', '#fdf6ec'],
      extra: ['#f4c430', '#ffd166', '#e9b949'],
    },
    github: {
      name: 'GitHub',
      a: { main: ['#2ea043', '#26a641', '#238636'], dark: ['#006d32', '#0e4429', '#196c2e'] },
      b: { main: ['#21262d', '#161b22', '#30363d'], dark: ['#0d1117', '#010409', '#0d1117'] },
      light: ['#f0f6fc', '#ffffff', '#e6edf3'],
      extra: ['#f85149', '#a371f7', '#58a6ff', '#d29922'],
    },
    microsoft: {
      name: 'Microsoft',
      a: { main: ['#f25022'], dark: ['#a33b1f'] },
      b: { main: ['#00a4ef'], dark: ['#0063b1'] },
      light: ['#ffb900'],
      extra: ['#7fba00'],
    },
    ugly: {
      name: 'Extra Ugly',
      a: { main: ['#ff4fa3', '#e0218a', '#ff5fb7'], dark: ['#a3195b', '#8b1a6b', '#9d174d'] },
      b: { main: ['#00a6a6', '#2ec4b6', '#14b8a6'], dark: ['#006d77', '#0f766e', '#115e59'] },
      light: ['#fffbe6', '#ffffff', '#fff3b0'],
      extra: ['#ffbe0b', '#fb5607', '#8338ec', '#a3e635'],
    },
  };

  // One-off knits for special usernames. They override the chosen palette.
  const HOUSE_KNITS = {
    hubot: {
      colors: {
        body: '#ff7a00', bodyDark: '#e04f00', second: '#ff9d00', secondDark: '#c43d00',
        light: '#fff1d6', extra: '#ffc400', sleeve: '#ff7a00', rib: '#e04f00', collar: '#c43d00', alt: '#ffc400',
      },
      hero: 'hubot',
      tartan: {
        name: 'Hubot Orange (house tartan)', clan: false, custom: true,
        sett: [
          { color: { name: 'Burnt Orange', hex: '#c43d00' }, width: 6 },
          { color: { name: 'Safety Orange', hex: '#ff7a00' }, width: 28 },
          { color: { name: 'Tangerine', hex: '#ff9d00' }, width: 10 },
          { color: { name: 'Amber', hex: '#ffc400' }, width: 4 },
          { color: { name: 'Rust', hex: '#e04f00' }, width: 16 },
          { color: { name: 'Peach', hex: '#fff1d6' }, width: 2 },
        ],
      },
    },
  };

  function mix(hexA, hexB, t) {
    const pa = parseInt(hexA.slice(1), 16), pb = parseInt(hexB.slice(1), 16);
    const ch = (p, s) => (p >> s) & 255;
    const m = s => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t);
    return '#' + ((1 << 24) | (m(16) << 16) | (m(8) << 8) | m(0)).toString(16).slice(1);
  }

  // ── Motifs: GitHub Octicons (octicons.js, MIT) ─────────────────
  // Octicons has no snowflake, so north-star does the job. It's weighted to show up more.
  const SMALL_MOTIFS = ['north-star', 'north-star', 'north-star', 'star-fill', 'heart-fill', 'gift', 'bell-fill', 'sparkle-fill',
    'mark-github', 'git-commit', 'git-merge', 'git-branch', 'rocket', 'flame', 'light-bulb', 'zap', 'dot-fill', 'diamond',
    'copilot', 'squirrel', 'moon', 'trophy', 'ruby'];
  const HERO_MOTIFS = ['north-star', 'north-star', 'mark-github', 'copilot', 'hubot', 'dependabot', 'squirrel', 'gift',
    'rocket', 'star-fill', 'sparkles-fill', 'heart-fill'];
  const SLEEVE_MOTIFS = ['north-star', 'star-fill', 'heart-fill', 'dot-fill', 'git-commit', 'sparkle-fill'];

  const MOTIF_NAMES = {
    'north-star': 'North star (our snowflake)', 'mark-github': 'Invertocat', 'git-commit': 'Commit', 'git-merge': 'Merge',
    'git-branch': 'Branch', 'git-pull-request': 'Pull request', 'light-bulb': 'Light bulb', 'circle-slash': 'Circle slash (naughty list)',
    fairisle: 'Fair Isle chart',
  };
  const motifName = k => MOTIF_NAMES[k] || k.replace(/-fill$/, '').replace(/-/g, ' ').replace(/^./, ch => ch.toUpperCase());

  function icons() {
    return global.OCTICONS || {};
  }

  // Draws an Octicon centred on (cx, cy), roughly 2*s units tall.
  function motif(name, cx, cy, s, fg, big) {
    const set = icons()[name] || icons()['dot-fill'];
    if (!set) return '';
    const h = big ? 24 : 16;
    const v = set[String(h)];
    const k = (2 * s) / h;
    return `<g transform="translate(${(cx - (v.w * k) / 2).toFixed(2)} ${(cy - s).toFixed(2)}) scale(${k.toFixed(4)})" fill="${fg}"><path d="${v.p}"/></g>`;
  }

  function heroMotif(kind, cx, cy, s, c) {
    let out = motif(kind, cx, cy, s * 1.05, c.fg, true);
    if (kind !== 'circle-slash') {
      for (let i = 0; i < 8; i++) {
        const a = (i * 45 - 90) * Math.PI / 180;
        out += motif(i % 2 ? 'dot-fill' : 'sparkle-fill', cx + Math.cos(a) * s * 1.32, cy + Math.sin(a) * s * 1.32, s * (i % 2 ? 0.16 : 0.12), c.extra);
      }
    }
    return out;
  }

  // ── Design derivation ─────────────────────────────────────────
  const BAND_TOP = 112, BAND_BOTTOM = 488;

  function deriveDesign(hashBytes, paletteKey, contribs, username) {
    const r = makeRng(hashBytes.slice(0, 16));   // structure + colours
    const P = PALETTES[paletteKey] || PALETTES.classic;
    const house = HOUSE_KNITS[(username || '').toLowerCase()];

    const flip = r.chance(0.5);
    const A = flip ? P.a : P.b, B = flip ? P.b : P.a;
    const c = {
      body: r.pick(A.main), bodyDark: r.pick(A.dark),
      second: r.pick(B.main), secondDark: r.pick(B.dark),
      light: r.pick(P.light), extra: r.pick(P.extra),
    };
    const sleeveMode = r.pick(['same', 'same', 'dark', 'contrast', 'contrast']);
    c.sleeve = sleeveMode === 'same' ? c.body : sleeveMode === 'dark' ? c.bodyDark : c.second;
    c.rib = sleeveMode === 'contrast' ? r.pick([c.bodyDark, c.secondDark]) : r.pick([c.second, c.secondDark, c.bodyDark]);
    c.collar = r.chance(0.7) ? c.rib : r.pick([c.second, c.bodyDark]);
    c.alt = c.extra;
    if (house) Object.assign(c, house.colors);
    const bgPool = [c.second, c.secondDark, c.bodyDark];
    const fgFor = () => (r.chance(0.82) ? c.light : c.extra);

    const motifBand = (small) => {
      const kinds = r.shuffle(SMALL_MOTIFS);
      const bg = small ? null : (r.chance(0.8) ? r.pick(bgPool) : null);
      return {
        type: 'motifs',
        h: small ? r.pick([20, 24]) : r.pick([40, 46, 52, 58]),
        bg, fg: fgFor(), alt: c.extra,
        k1: kinds[0], k2: kinds[1],
        mode: r.pick(['single', 'alt', 'alt', 'center']),
        edge: !small && !!bg && r.chance(0.55),
        spacing: r.pick([2.5, 2.8, 3.2]),
      };
    };

    const chartBand = () => {
      const cell = r.pick([6, 7, 8]);
      const rows = r.pick([5, 7, 9]);
      const half = r.int(3, 6);
      const top = [];
      for (let y = 0; y < Math.ceil(rows / 2); y++) {
        const row = [];
        for (let x = 0; x < half; x++) row.push(r.chance(0.42));
        top.push(row.concat(row.slice().reverse()));
      }
      if (!top.some(row => row.some(Boolean))) top[top.length - 1][half - 1] = top[top.length - 1][half] = true;
      const bits = top.concat(top.slice(0, Math.floor(rows / 2)).reverse());
      return { type: 'chart', h: rows * cell + 10, cell, bits, bg: r.pick(bgPool), fg: fgFor(), edge: r.chance(0.6) };
    };

    const filler = () => {
      const kind = r.pick(['line', 'double', 'dots', 'dots', 'wave', 'zigzag', 'small']);
      const color = r.chance(0.75) ? c.light : c.extra;
      switch (kind) {
        case 'line': return { type: 'line', h: 6, color };
        case 'double': return { type: 'double', h: 14, color };
        case 'dots': return { type: 'dots', h: 10, color, spacing: r.pick([10, 12, 15]) };
        case 'wave': return { type: 'wave', h: 16, color, period: r.pick([24, 30, 36]) };
        case 'zigzag': return { type: 'zigzag', h: 16, color, period: r.pick([16, 20, 24]) };
        default: return motifBand(true);
      }
    };

    const special = (username || '').toLowerCase();
    const forced = special === 'octocat' || special === 'github' ? 'mark-github'
      : house ? house.hero
      : contribs && contribs.total === 0 ? 'circle-slash' : null;
    let heroKind = r.pick(HERO_MOTIFS);
    if (paletteKey === 'github' && r.chance(0.35)) heroKind = r.pick(['mark-github', 'copilot']);
    if (forced) heroKind = forced;
    const hero = {
      type: 'hero', h: r.int(132, 158), kind: heroKind,
      side: r.pick(SMALL_MOTIFS),
      bg: r.chance(0.3) ? r.pick(bgPool) : null,
      fg: forced === 'circle-slash' ? '#1f1f1f' : c.light,
    };
    const hasHero = r.chance(0.6) || !!forced;

    // A little bit of tartan: the exact sett Dev Tartan generates for this username.
    const tartan = house ? house.tartan : global.DevTartan ? global.DevTartan.tartanFor(username || '', hashBytes) : null;
    const tartanPlacement = tartan ? 'sleeves' : null;

    // Contributions are knit twice: a Fair Isle wave (one column per week) and a row of snowflakes.
    const contribPos = r.pick(['mid', 'bottom', 'mid']);
    const contribBand = { type: 'contrib', h: 62, bg: r.pick(bgPool), fg: fgFor() };
    const snowBand = { type: 'snowflakes', h: 58, bg: r.pick(bgPool), fg: fgFor() };

    const avail = BAND_BOTTOM - BAND_TOP;
    const GAP = 5;
    const seq = [];
    let used = contribs ? contribBand.h + snowBand.h : 0;
    const extraSlots = contribs ? 2 : 0;
    const add = b => {
      if (used + b.h + GAP * (seq.length + extraSlots + 2) <= avail) { seq.push(b); used += b.h; return true; }
      return false;
    };

    add(motifBand(false));
    if (hasHero) { add(filler()); add(hero); }
    let last = 'band';
    for (let i = 0; i < 16; i++) {
      const isFill = last !== 'fill' && r.chance(0.55);
      const b = isFill ? filler() : (r.chance(0.6) ? motifBand(false) : chartBand());
      if (add(b)) last = isFill ? 'fill' : 'band';
      else if (last !== 'fill' && add(filler())) last = 'fill';
    }
    if (contribs) {
      const mid = Math.max(1, Math.floor(seq.length / 2));
      const [waveAt, snowAt] = contribPos === 'bottom' ? [seq.length, mid] : [mid, seq.length];
      seq.splice(Math.max(waveAt, snowAt), 0, waveAt > snowAt ? contribBand : snowBand);
      seq.splice(Math.min(waveAt, snowAt), 0, waveAt > snowAt ? snowBand : contribBand);
    }

    const gap = (avail - used) / (seq.length + 1);
    let y = BAND_TOP + gap;
    for (const b of seq) { b.y = y; y += b.h + gap; }

    const sleeve = {
      style: r.pick(['plain', 'stripes', 'stripes', 'motifs', 'chevrons', 'candy', 'scatter', 'waves']),
      fg: c.sleeve === c.light ? c.body : (r.chance(0.8) ? c.light : c.extra),
      kind: r.pick(SLEEVE_MOTIFS),
      stripe: r.pick([c.second, c.bodyDark, c.light, c.extra]),
    };

    const motifsUsed = new Set();
    for (const b of seq) {
      if (b.type === 'motifs') { motifsUsed.add(b.k1); if (b.mode !== 'single') motifsUsed.add(b.k2); }
      if (b.type === 'hero') { motifsUsed.add(b.kind); motifsUsed.add(b.side); }
      if (b.type === 'chart') motifsUsed.add('fairisle');
    }

    return {
      username, palette: paletteKey, colors: c, bands: seq, sleeve, contribs,
      hero: hasHero ? heroKind : null,
      motifs: Array.from(motifsUsed), tartan, tartanPlacement,
    };
  }

  // ── Geometry ──────────────────────────────────────────────────
  const BODY = 'M228 91C244 114 266 132 300 133C334 132 356 114 373 91C395 93 423 104 442 116C465 131 471 151 468 174C455 213 446 237 445 270C441 337 457 409 451 461C450 477 447 489 443 501C372 519 230 517 155 500C147 482 142 457 144 432C146 374 157 320 153 275C152 236 144 211 132 176C127 151 137 129 157 116C178 103 208 93 228 91Z';
  const SLEEVE = 'M-48 -45C-26 -66 20 -65 44 -46C64 -31 61 13 52 49C45 82 45 127 40 170C37 212 36 251 31 282Q-1 292 -40 283C-47 261 -51 213 -55 176C-58 132 -62 85 -64 48C-67 1 -65 -25 -48 -45Z';
  const CUFF = 'M-42 271Q-7 281 33 271C32 285 29 306 27 318Q-5 327 -35 319C-39 307 -41 287 -42 271Z';
  const HEM = 'M151 474C215 488 376 490 448 477C451 494 448 514 443 530C373 544 233 545 158 531C152 515 148 494 151 474Z';
  const BACK_NECK = 'M219 97C220 81 231 70 244 73C279 82 323 82 355 73C369 69 381 82 381 97C375 127 345 149 300 150C251 149 226 128 219 97Z';
  const NECK = 'M219 96Q220 85 233 78C242 104 266 121 300 121C335 121 359 104 367 78Q380 85 381 96C373 126 345 146 300 146C253 146 226 126 219 96Z';

  function renderBand(b, d, out) {
    const c = d.colors;
    const X0 = 126, X1 = 474, W = X1 - X0;
    if (b.bg) out.push(`<rect x="${X0}" y="${b.y.toFixed(2)}" width="${W}" height="${b.h}" fill="${b.bg}"/>`);
    const cy = b.y + b.h / 2;
    switch (b.type) {
      case 'line':
        out.push(`<rect x="${X0}" y="${(cy - 2).toFixed(2)}" width="${W}" height="4" fill="${b.color}"/>`);
        break;
      case 'double':
        out.push(`<rect x="${X0}" y="${(b.y + 2).toFixed(2)}" width="${W}" height="3" fill="${b.color}"/><rect x="${X0}" y="${(b.y + b.h - 5).toFixed(2)}" width="${W}" height="3" fill="${b.color}"/>`);
        break;
      case 'dots': {
        let s = '';
        for (let x = 300 - Math.ceil(170 / b.spacing) * b.spacing; x <= 470; x += b.spacing) s += `<circle cx="${x}" cy="${cy.toFixed(2)}" r="2.4" fill="${b.color}"/>`;
        out.push(s);
        break;
      }
      case 'wave': {
        let p = `M${X0} ${cy}`;
        for (let x = X0; x < X1; x += b.period) p += `q${b.period / 4} -6 ${b.period / 2} 0t${b.period / 2} 0`;
        out.push(`<path d="${p}" fill="none" stroke="${b.color}" stroke-width="3" stroke-linecap="round"/>`);
        break;
      }
      case 'zigzag': {
        let p = `M${X0} ${cy + 5}`;
        for (let x = X0; x < X1; x += b.period) p += `l${b.period / 2} -10l${b.period / 2} 10`;
        out.push(`<path d="${p}" fill="none" stroke="${b.color}" stroke-width="3" stroke-linejoin="round"/>`);
        break;
      }
      case 'motifs': {
        const s = b.h * 0.34;
        const step = s * b.spacing;
        const n = Math.floor(300 / step / 2);
        let out2 = '';
        for (let i = -n - 1; i <= n + 1; i++) {
          let kind = b.k1;
          if (b.mode === 'alt' && Math.abs(i) % 2 === 1) kind = b.k2;
          if (b.mode === 'center' && i === 0) kind = b.k2;
          const scale = b.mode === 'center' && i === 0 ? s * 1.15 : s;
          out2 += motif(kind, 300 + i * step, cy, scale, b.fg);
        }
        if (b.edge) {
          out2 += `<rect x="${X0}" y="${(b.y + 3).toFixed(2)}" width="${W}" height="2" fill="${b.fg}" opacity="0.75"/>`;
          out2 += `<rect x="${X0}" y="${(b.y + b.h - 5).toFixed(2)}" width="${W}" height="2" fill="${b.fg}" opacity="0.75"/>`;
        }
        out.push(out2);
        break;
      }
      case 'chart': {
        const rows = b.bits.length, period = b.bits[0].length, cell = b.cell;
        const top = cy - (rows * cell) / 2;
        const startCol = -Math.ceil(170 / cell);
        let dd = '';
        for (let ry = 0; ry < rows; ry++) {
          for (let col = startCol; col * cell < 170; col++) {
            const pc = ((col % period) + period) % period;
            if (b.bits[ry][pc]) dd += `M${(300 + col * cell).toFixed(2)} ${(top + ry * cell).toFixed(2)}h${cell}v${cell}h-${cell}z`;
          }
        }
        out.push(`<path d="${dd}" fill="${b.fg}"/>`);
        if (b.edge) {
          out.push(`<rect x="${X0}" y="${(b.y + 1).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/><rect x="${X0}" y="${(b.y + b.h - 3).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/>`);
        }
        break;
      }
      case 'contrib': {
        const weeks = d.contribs.weeks;
        const n = Math.max(weeks.length, 1);
        const totals = weeks.map(w => (w.contribution_days || []).reduce((sum, day) => sum + (day.count | 0), 0));
        const max = Math.max(1, ...totals);
        const cell = 300 / n, rows = 9, mid = 4;
        const x0 = 300 - (n * cell) / 2;
        const top = cy - (rows * cell) / 2;
        const g = 0.5, sz = (cell - g * 2).toFixed(2);
        const stitch = (col, row) => `M${(x0 + col * cell + g).toFixed(2)} ${(top + row * cell + g).toFixed(2)}h${sz}v${sz}h-${sz}z`;
        let peaks = '', base = '';
        totals.forEach((t, i) => {
          // sqrt keeps quiet weeks visible next to a monster week
          const lvl = t === 0 ? 0 : Math.max(1, Math.ceil(4 * Math.sqrt(t / max)));
          for (let row = mid - lvl; row <= mid + lvl; row++) if (row !== mid) peaks += stitch(i, row);
          base += stitch(i, mid);
        });
        const baseColor = c.extra !== b.fg ? c.extra : c.body;
        out.push(`<rect x="${X0}" y="${(b.y + 2).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/><rect x="${X0}" y="${(b.y + b.h - 4).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/>`);
        out.push(`<path d="${peaks}" fill="${b.fg}"/><path d="${base}" fill="${baseColor}"/>`);
        break;
      }
      case 'snowflakes': {
        const weeks = d.contribs.weeks;
        const n = Math.min(5, weeks.length);
        const totals = Array(n).fill(0);
        weeks.forEach((week, i) => {
          const slot = Math.floor(i * n / weeks.length);
          for (const day of week.contribution_days || []) totals[slot] += day.count | 0;
        });
        const max = Math.max(1, ...totals);
        out.push(`<rect x="${X0}" y="${(b.y + 2).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/><rect x="${X0}" y="${(b.y + b.h - 4).toFixed(2)}" width="${W}" height="2" fill="${b.fg}"/>`);
        totals.forEach((total, i) => {
          if (!total) return;
          const radius = 1 + Math.ceil(3 * Math.sqrt(total / max));
          const cx = 300 + (i - (n - 1) / 2) * 58;
          const cell = 5.5;
          let stitches = '';
          for (let y = -radius; y <= radius; y++) {
            for (let x = -radius; x <= radius; x++) {
              const ax = Math.abs(x), ay = Math.abs(y);
              const spoke = !ax || !ay || ax === ay;
              const branch = radius >= 3 && Math.min(ax, ay) === 1 && Math.max(ax, ay) === radius - 1;
              if (!spoke && !branch) continue;
              stitches += `M${(cx + (x - 0.5) * cell).toFixed(2)} ${(cy + (y - 0.5) * cell).toFixed(2)}h${cell}v${cell}h-${cell}z`;
            }
          }
          out.push(`<path data-contribution-snowflake d="${stitches}" fill="${b.fg}"/>`);
        });
        break;
      }
      case 'hero': {
        const s = b.h * 0.4;
        const ctx = { fg: b.fg, extra: c.extra };
        out.push(heroMotif(b.kind, 300, cy, s, ctx));
        const side = b.h * 0.1;
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            const x = 300 + sx * 112 + sx * (k === 1 ? 18 : 0);
            const yy = b.y + b.h * (0.2 + k * 0.3);
            out.push(motif(b.side, x, yy, side, c.light));
          }
        }
        break;
      }
    }
  }

  function renderSleeve(d, pid, flat, right = false) {
    const c = d.colors, sl = d.sleeve;
    const parts = [];
    const tartanSleeve = d.tartanPlacement === 'sleeves';
    parts.push(`<path d="${SLEEVE}" fill="${tartanSleeve ? `url(#${pid}-tartan)` : c.sleeve}"/>`);
    parts.push(`<g clip-path="url(#${pid}-sleeve)">`);
    switch (tartanSleeve ? 'tartan' : sl.style) {
      case 'stripes':
        for (const y of [200, 214, 228]) parts.push(`<rect x="-70" y="${y}" width="140" height="5" fill="${sl.stripe === c.sleeve ? sl.fg : sl.stripe}"/>`);
        break;
      case 'motifs':
        parts.push(`<rect x="-70" y="196" width="140" height="40" fill="${sl.stripe === c.sleeve ? c.bodyDark : sl.stripe}"/>`);
        for (const x of [-22, 0, 22]) parts.push(motif(sl.kind, x, 216, 8, sl.fg));
        break;
      case 'chevrons':
        for (const y of [190, 205, 220]) parts.push(`<path d="M-14 ${y + 6}L0 ${y - 4}L14 ${y + 6}" fill="none" stroke="${sl.fg}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`);
        break;
      case 'candy':
        for (let y = 0; y < 270; y += 34) parts.push(`<path d="M-70 ${y}L70 ${y + 40}V${y + 54}L-70 ${y + 14}Z" fill="${sl.fg}" opacity="0.9"/>`);
        break;
      case 'scatter':
        for (const [x, y] of [[-14, 40], [12, 95], [-18, 150], [10, 205], [-8, 240]]) parts.push(motif(sl.kind, x, y, 8, sl.fg));
        break;
      case 'waves':
        for (const y of [60, 130, 200]) parts.push(`<path d="M-60 ${y}q10 -7 20 0t20 0t20 0t20 0t20 0t20 0" fill="none" stroke="${sl.fg}" stroke-width="2.6" stroke-linecap="round"/>`);
        break;
    }
    if (!flat) {
      if (tartanSleeve) parts.push('<g opacity=".4">');
      parts.push(`<path d="${SLEEVE}" fill="url(#${pid}-knit)"/><path d="${SLEEVE}" fill="url(#${pid}-fiber)"/><path d="${SLEEVE}" fill="url(#${pid}-sleeve-${right ? 'right' : 'left'})"/>`);
      parts.push(`<ellipse cx="-21" cy="180" rx="15" ry="140" transform="rotate(-4 -21 180)" fill="url(#${pid}-fold-light)" opacity=".53"/>`);
      parts.push(`<ellipse cx="23" cy="212" rx="12" ry="124" transform="rotate(4 23 212)" fill="url(#${pid}-fold-shadow)" opacity=".45"/>`);
      if (tartanSleeve) parts.push('</g>');
    }
    parts.push('</g>');
    if (!flat) parts.push(`<path d="${SLEEVE}" fill="none" stroke="#180d0c" stroke-opacity=".32" stroke-width="1.3"/>`);
    parts.push(trim(CUFF, c.rib, pid, flat, `sleeve-${right ? 'right' : 'left'}`));
    if (!flat) parts.push(seam('M-40 274Q-6 284 31 274', .34));
    const transform = right ? 'translate(600 0) scale(-1 1) translate(160 168) rotate(14)' : 'translate(160 167) rotate(17)';
    return `<g data-sleeve="${right ? 'right' : 'left'}" transform="${transform}">${parts.join('')}</g>`;
  }

  const seam = (path, opacity) => `<path d="${path}" fill="none" stroke="#180e0d" stroke-opacity="${opacity}" stroke-width="1.6" stroke-linecap="round"/><path d="${path}" transform="translate(0 2)" fill="none" stroke="#fff1d1" stroke-opacity=".23" stroke-width="1" stroke-dasharray="1.4 2"/>`;

  function trim(path, color, pid, flat, light) {
    const layer = fill => `<path d="${path}" fill="${fill}"/>`;
    return layer(color) + (flat ? '' : layer(`url(#${pid}-rib)`) + layer(`url(#${pid}-${light})`) +
      `<path d="${path}" fill="none" stroke="#170c0c" stroke-opacity=".38" stroke-width="1.4"/>`);
  }

  function fabricDefs(pid) {
    const stops = list => list.map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('');
    const linear = (id, list, direction = 'x2="100%" y2="0%"') => `<linearGradient id="${pid}-${id}" ${direction}>${stops(list)}</linearGradient>`;
    const radial = (id, color, strength) => `<radialGradient id="${pid}-${id}">${stops([[0, color, strength], [.47, color, strength * .64], [1, color, 0]])}</radialGradient>`;
    const dark = '#180e10', light = '#fff2d5';
    return [
      // Lit and shaded strands share a tile so the yarn relief follows every palette and motif.
      `<pattern id="${pid}-knit" width="4.8" height="5.6" patternUnits="userSpaceOnUse">
        <rect width="4.8" height="5.6" fill="${dark}" opacity=".075"/>
        <path d="M.16 -.75C.24 2.38 1.65 2.72 2.37 5.5M4.67 -.75C4.57 2.49 3.27 3.05 2.46 5.5" fill="none" stroke="#150b0a" stroke-opacity=".61" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M.65 -.55C.74 2.33 2.03 2.6 2.63 5.31M4.55 -.55C4.5 2.33 3.16 3.1 2.44 5.72" fill="none" stroke="#ffe6c7" stroke-opacity=".25" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M.77 .07C.89 1.52 1.25 2.11 1.7 2.63M4.52 .04C4.33 1.81 3.66 2.65 3.4 3.06" fill="none" stroke="#fffaf0" stroke-opacity=".22" stroke-width=".43" stroke-linecap="round"/>
        <path d="m1.06 1.39 .75 -.2m1.79 1.59 .51 .25m-2.29 1.05 .61 -.22m.38 1.12 .6 .22" fill="none" stroke="#2e201b" stroke-opacity=".38" stroke-width=".32"/>
      </pattern>`,
      `<pattern id="${pid}-fiber" width="27" height="31" patternUnits="userSpaceOnUse">
        <path d="m1 4 2 -1m5 8 1.8 1m8 -8 3 0m1 13 2 1M4 22l2 -1m6 5 2 1m6 2 3 -1" fill="none" stroke="${light}" stroke-width=".6" stroke-linecap="round" opacity=".29"/>
        <path d="m8 4 .7 2.5m7 7 2.5 -1m-5 6 -1.3 1m11 4 2 1m-22 5 1 -.7" fill="none" stroke="${dark}" stroke-width=".7" stroke-linecap="round" opacity=".34"/>
      </pattern>`,
      `<pattern id="${pid}-rib" width="5.8" height="4.2" patternUnits="userSpaceOnUse">
        <path d="M1.4 0v4.2" stroke="#140b09" stroke-opacity=".51" stroke-width="3"/>
        <path d="M3.95 0q.35 1 0 2.1t0 2.1" fill="none" stroke="#ffe9ca" stroke-opacity=".24" stroke-width="2.2"/>
        <path d="M4.4 0q.35 1 0 2.1t0 2.1" fill="none" stroke="#fff7e4" stroke-opacity=".21" stroke-width=".45"/>
        <path d="m2.6 2.7 2.6 -.55m-3.6 1.2 1.5 -.6" stroke="#1a100e" stroke-opacity=".38" stroke-width=".56"/>
      </pattern>`,
      linear('body-light', [[0, dark, .51], [.09, dark, .24], [.27, light, .08], [.49, light, .025], [.72, dark, .07], [.87, dark, .16], [1, dark, .46]]),
      linear('body-height', [[0, light, .17], [.24, light, 0], [.75, dark, 0], [1, dark, .28]], 'x2="0%" y2="100%"'),
      linear('sleeve-left', [[0, dark, .40], [.22, light, .09], [.37, light, .19], [.69, dark, .10], [1, dark, .60]]),
      linear('sleeve-right', [[0, dark, .52], [.22, dark, .18], [.52, light, .1], [.79, light, .03], [1, dark, .63]]),
      linear('rib-light', [[0, dark, .32], [.12, light, .13], [.48, light, .06], [.8, dark, .13], [1, dark, .46]]),
      linear('neck-light', [[0, dark, .47], [.36, dark, .15], [.7, light, .13], [1, dark, .35]], 'x2="0%" y2="100%"'),
      linear('neck-depth', [[0, dark, .73], [.65, dark, .60], [1, dark, .9]], 'x2="0%" y2="100%"'),
      radial('fold-light', light, .23),
      radial('fold-shadow', dark, .35),
    ].join('');
  }

  function renderNeck(c, pid, flat) {
    if (flat) return `<path d="${NECK}" fill="${c.collar}"/>`;
    let ribs = '';
    for (let angle = 10; angle < 172; angle += 2.7) {
      const a = angle * Math.PI / 180;
      const ray = `M300 20l${(Math.cos(a) * 172).toFixed(2)} ${(Math.sin(a) * 172).toFixed(2)}`;
      ribs += `<path d="${ray}" stroke="#180d0d" stroke-width="2.35" opacity=".48"/><path d="${ray}" transform="translate(1.55 .75)" stroke="#ffeecc" stroke-width="1.45" opacity=".36"/>`;
    }
    return `<path d="${NECK}" transform="translate(0 3)" fill="#170c0d" opacity=".44"/>` +
      `<g clip-path="url(#${pid}-neck)"><path d="${NECK}" fill="${c.collar}"/>${ribs}<path d="${NECK}" fill="url(#${pid}-fiber)"/><path d="${NECK}" fill="url(#${pid}-neck-light)"/></g>` +
      `<path d="${NECK}" fill="none" stroke="#170f0e" stroke-opacity=".46" stroke-width="1.35"/>`;
  }

  let idCounter = 0;

  function renderSweaterSVG(d, opts = {}) {
    const size = opts.size || 600;
    const pid = opts.idPrefix || `fs${++idCounter}`;
    const { flat, animate } = opts;
    const c = d.colors;
    const out = [];
    const label = (opts.label || 'ugly Christmas sweater').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 600 600" role="img" aria-label="${label}">`);
    out.push('<defs>');
    out.push(`<clipPath id="${pid}-body"><path d="${BODY}"/></clipPath>`);
    out.push(`<clipPath id="${pid}-sleeve"><path d="${SLEEVE}"/></clipPath>`);
    if (!flat) out.push(`<clipPath id="${pid}-neck"><path d="${NECK}"/></clipPath>`, fabricDefs(pid));
    if (d.tartan) out.push(global.DevTartan.tartanPattern(`${pid}-tartan`, d.tartan.sett, 90));
    if (animate) out.push(`<clipPath id="${pid}-reveal"><rect id="${pid}-reveal-rect" x="0" y="600" width="600" height="600"/></clipPath>`);
    out.push('</defs>');
    out.push(animate ? `<g clip-path="url(#${pid}-reveal)">` : '<g>');
    out.push(renderSleeve(d, pid, flat), renderSleeve(d, pid, flat, true));
    out.push(flat ? `<path d="${BACK_NECK}" fill="${c.collar}"/>` : trim(BACK_NECK, c.collar, pid, flat, 'neck-depth'));
    if (!flat) out.push(`<path d="M235 88Q298 104 365 88Q356 129 300 134Q247 129 235 88Z" fill="${c.bodyDark}"/><path d="M235 88Q298 104 365 88Q356 129 300 134Q247 129 235 88Z" fill="url(#${pid}-knit)"/><path d="M235 88Q298 104 365 88Q356 129 300 134Q247 129 235 88Z" fill="url(#${pid}-neck-depth)"/>`);
    out.push(`<path d="${BODY}" fill="${c.body}"/>`);
    out.push(`<g clip-path="url(#${pid}-body)">`);
    for (const b of d.bands) renderBand(b, d, out);
    if (!flat) {
      for (const layer of ['knit', 'fiber', 'body-light', 'body-height']) out.push(`<path d="${BODY}" fill="url(#${pid}-${layer})"/>`);
      out.push(`<ellipse cx="204" cy="319" rx="37" ry="181" transform="rotate(7 204 319)" fill="url(#${pid}-fold-shadow)" opacity=".5"/>
        <ellipse cx="236" cy="342" rx="35" ry="160" transform="rotate(7 236 342)" fill="url(#${pid}-fold-light)" opacity=".65"/>
        <ellipse cx="388" cy="405" rx="39" ry="141" transform="rotate(-11 388 405)" fill="url(#${pid}-fold-shadow)" opacity=".64"/>
        <ellipse cx="423" cy="396" rx="28" ry="142" transform="rotate(-11 423 396)" fill="url(#${pid}-fold-light)" opacity=".57"/>`);
      out.push(seam('M148 125C143 159 147 186 155 212Q164 250 161 277M449 121C457 157 454 186 446 212Q436 250 438 278', .34));
    }
    out.push('</g>');
    if (!flat) {
      out.push(`<path d="${BODY}" fill="none" stroke="#1f1210" stroke-opacity=".35" stroke-width="1.35"/>`);
      out.push(`<path d="M135 164C135 143 145 127 162 117Q194 98 223 95M380 94Q412 99 438 116" fill="none" stroke="#f7d3a7" stroke-opacity=".32" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="1.5 1.3"/>`);
    }
    out.push(trim(HEM, c.rib, pid, flat, 'rib-light'));
    if (!flat) out.push(seam('M151 478C215 492 376 494 448 481', .36));
    out.push(renderNeck(c, pid, flat));
    out.push('</g></svg>');
    return out.join('');
  }

  // Row-by-row "knitting" reveal, bottom to top.
  function animateKnit(container, duration = 1100) {
    const rect = container.querySelector('[id$="-reveal-rect"]');
    if (!rect) return;
    if (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) { rect.setAttribute('y', 0); return; }
    const start = performance.now();
    const ROW = 12;
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2);
      const y = Math.ceil((600 * (1 - eased)) / ROW) * ROW;
      rect.setAttribute('y', t >= 1 ? 0 : y);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  global.UglyChristmasSweater = {
    sha256, makeRng, fetchContribs, summarizeContribs,
    PALETTES, MOTIF_NAMES, motifName, deriveDesign, renderSweaterSVG, animateKnit,
  };
})(typeof window !== 'undefined' ? window : globalThis);
