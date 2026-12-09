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
  async function fetchContribs(username) {
    try {
      const res = await fetch(`https://github.com/${encodeURIComponent(username)}.contribs`, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!res.ok) return null;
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
    const tartan = global.DevTartan ? global.DevTartan.tartanFor(username || '', hashBytes, paletteKey) : null;
    const tartanPlacement = tartan ? 'sleeves' : null;

    // Contributions become a Fair Isle "wave": one stitched column per week, taller in busier weeks.
    const contribPos = r.pick(['mid', 'bottom', 'mid']);
    const contribBand = { type: 'contrib', h: 62, bg: r.pick(bgPool), fg: fgFor() };

    const avail = BAND_BOTTOM - BAND_TOP;
    const GAP = 5;
    const seq = [];
    let used = contribs ? contribBand.h : 0;
    const extraSlots = contribs ? 1 : 0;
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
      const idx = contribPos === 'bottom' ? seq.length : Math.max(1, Math.floor(seq.length / 2));
      seq.splice(idx, 0, contribBand);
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
  const BODY = 'M230 88C255 112 345 112 370 88L428 100C448 106 456 120 456 140L452 500H148L144 140C144 120 152 106 172 100Z';
  // Sleeve in local coordinates: shoulder at the origin, cuff ~270 units down the +y axis.
  const SLEEVE = 'M40 -32C-10 -46 -50 -14 -52 30L-44 268H40L46 120L44 -30Z';
  const SLEEVE_TRANSFORM = 'translate(134 138) rotate(16)';

  function renderBand(b, d, out) {
    const c = d.colors;
    const X0 = 130, X1 = 470, W = X1 - X0;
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
      case 'hero': {
        const s = b.h * 0.4;
        const ctx = { fg: b.fg, alt: c.extra === b.fg ? c.body : c.extra, extra: c.extra, pid: d._pid };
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

  function renderSleeve(d, pid) {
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
    parts.push(`<rect x="-80" y="-60" width="160" height="340" fill="url(#${pid}-knit)"/>`);
    parts.push('</g>');
    parts.push(`<path d="${SLEEVE}" fill="none" stroke="rgba(0,0,0,0.14)" stroke-width="2"/>`);
    // Ribbed cuff
    parts.push(`<rect x="-50" y="258" width="96" height="40" rx="15" fill="${c.rib}"/><rect x="-50" y="258" width="96" height="40" rx="15" fill="url(#${pid}-rib)"/>`);
    return `<g transform="${SLEEVE_TRANSFORM}">${parts.join('')}</g>`;
  }

  let idCounter = 0;

  function renderSweaterSVG(d, opts = {}) {
    const size = opts.size || 600;
    const pid = opts.idPrefix || `fs${++idCounter}`;
    d._pid = pid;
    const c = d.colors;
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 600 600" role="img" aria-label="${opts.label ? opts.label.replace(/"/g, '&quot;') : 'ugly Christmas sweater'}">`);
    out.push('<defs>');
    out.push(`<clipPath id="${pid}-body"><path d="${BODY}"/></clipPath>`);
    out.push(`<clipPath id="${pid}-sleeve"><path d="${SLEEVE}"/></clipPath>`);
    out.push(`<pattern id="${pid}-knit" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0.5L4 7L8 0.5" fill="none" stroke="rgba(0,0,0,0.11)" stroke-width="1.2"/><path d="M0 1.8L4 8" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1"/></pattern>`);
    out.push(`<pattern id="${pid}-rib" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="2.4" height="7" fill="rgba(0,0,0,0.17)"/><rect x="3.5" width="1" height="7" fill="rgba(255,255,255,0.08)"/></pattern>`);
    if (d.tartan) out.push(global.DevTartan.tartanPattern(`${pid}-tartan`, d.tartan.sett, 90));
    if (opts.animate) out.push(`<clipPath id="${pid}-reveal"><rect id="${pid}-reveal-rect" x="0" y="600" width="600" height="600"/></clipPath>`);
    out.push('</defs>');
    out.push(opts.animate ? `<g clip-path="url(#${pid}-reveal)">` : '<g>');

    // Sleeves (left, then mirrored right) sit behind the body
    const sleeve = renderSleeve(d, pid);
    out.push(sleeve);
    out.push(`<g transform="translate(600 0) scale(-1 1)">${sleeve}</g>`);

    // Collar
    out.push(`<rect x="226" y="60" width="148" height="48" rx="22" fill="${c.collar}"/><rect x="226" y="60" width="148" height="48" rx="22" fill="url(#${pid}-rib)"/>`);
    out.push(`<ellipse cx="300" cy="73" rx="56" ry="8" fill="rgba(0,0,0,0.25)"/>`);

    // Body
    out.push(`<path d="${BODY}" fill="${c.body}"/>`);
    out.push(`<g clip-path="url(#${pid}-body)">`);
    for (const b of d.bands) renderBand(b, d, out);
    out.push(`<rect x="130" y="80" width="340" height="430" fill="url(#${pid}-knit)"/>`);
    out.push('</g>');
    out.push(`<path d="${BODY}" fill="none" stroke="rgba(0,0,0,0.14)" stroke-width="2"/>`);

    // Ribbed hem
    out.push(`<rect x="142" y="486" width="316" height="50" rx="16" fill="${c.rib}"/><rect x="142" y="486" width="316" height="50" rx="16" fill="url(#${pid}-rib)"/>`);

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
