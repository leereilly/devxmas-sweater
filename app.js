(function () {
  'use strict';
  const FS = window.UglyChristmasSweater;
  const $ = id => document.getElementById(id);
  const SITE = 'https://leereilly.net/ugly-christmas-sweater';
  const DEFAULT_TITLE = document.title;

  let currentPalette = 'classic';
  let current = null; // { username, hashBytes, contribs, design, svg }
  const contribCache = new Map();

  const cleanName = v => (v || '').trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').replace(/\/.*$/, '');
  const validName = v => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(v);

  async function getContribs(username) {
    const key = username.toLowerCase();
    if (!contribCache.has(key)) contribCache.set(key, validName(username) ? FS.fetchContribs(username) : Promise.resolve(null));
    return contribCache.get(key);
  }

  async function knit(username, { animate = true, scroll = true } = {}) {
    const btn = $('generate-btn');
    btn.innerHTML = '<span class="btn-spinner"></span>Knitting…';
    btn.disabled = true;

    const [hashBytes, contribs] = await Promise.all([FS.sha256(username.toLowerCase()), getContribs(username)]);
    const design = FS.deriveDesign(hashBytes, currentPalette, contribs, username);
    const label = `ugly Christmas sweater for ${username}`;
    const display = $('sweater-display');
    display.innerHTML = FS.renderSweaterSVG(design, { size: 560, animate, label, idPrefix: 'main' });
    if (animate) FS.animateKnit(display);
    current = { username, hashBytes, contribs, design };

    $('result').hidden = false;
    $('gallery-section').hidden = true;
    $('display-name').textContent = username;
    const avatar = $('user-avatar');
    if (contribs) {
      avatar.src = `https://github.com/${encodeURIComponent(username)}.png?size=60`;
      avatar.alt = `${username}'s GitHub avatar`;
      avatar.hidden = false;
      avatar.onerror = () => { avatar.hidden = true; };
    } else {
      avatar.hidden = true;
    }

    const note = $('contrib-note');
    if (!contribs) {
      note.textContent = 'No public contribution graph found, so this one was knit from SHA-256 alone.';
    } else if (contribs.total === 0) {
      note.textContent = 'Zero contributions this year. Santa noticed. 🪨';
    } else {
      note.textContent = `Knit from ${contribs.total.toLocaleString()} contributions (${contribs.from} → ${contribs.to})`;
    }

    renderSpecs(design);
    updateShareLinks(username);
    window.setLogoSweater(username.toLowerCase(), currentPalette, contribs);
    document.title = `${username}'s Ugly Christmas Sweater`;

    const url = new URL(window.location);
    url.searchParams.set('username', username);
    if (currentPalette !== 'classic') url.searchParams.set('palette', currentPalette); else url.searchParams.delete('palette');
    url.hash = '';
    window.history.replaceState({}, '', url);

    btn.textContent = 'Knit Sweater';
    btn.disabled = false;
    if (scroll) display.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderSpecs(d) {
    const c = d.colors;
    const yarns = [
      ['Body', c.body], ...(d.tartan ? [] : [['Sleeves', c.sleeve]]), ['Ribbing', c.rib], ['Contrast', c.second],
      ['Shadow', c.bodyDark], ['Motifs', c.light], ['Sparkle', c.extra],
    ];
    const seen = new Set();
    $('swatches').innerHTML = yarns.filter(([, hex]) => !seen.has(hex) && seen.add(hex))
      .map(([name, hex]) => `<div class="swatch" title="${name}"><i style="background-color:${hex}"></i><small>${hex}</small></div>`).join('');

    const rows = [
      ['Centerpiece', d.hero ? FS.motifName(d.hero) : 'None (all bands)'],
      ['Motifs', d.motifs.map(FS.motifName).join(', ')],
      ['Sleeves', d.tartan
        ? `${d.tartan.name} ${tartanChips(d.tartan.sett)} <small>(<a href="https://leereilly.net/dev-tartan?username=${encodeURIComponent(d.username)}" target="_blank" rel="noopener">see it on Dev Tartan</a>)</small>`
        : { plain: 'Plain', stripes: 'Cuff stripes', motifs: 'Cuff motifs', chevrons: 'Chevrons', candy: 'Candy stripes', scatter: 'Scattered motifs', waves: 'Wavy lines' }[d.sleeve.style]],
      ['Contribution wave', d.contribs ? 'One stitched column per week of your year, taller in busier weeks' : 'Not knit (no contribution data)'],
      ['Rows knit', String(d.bands.length)],
    ];
    if (d.contribs) {
      rows.push(['Contributions', d.contribs.total.toLocaleString()]);
      rows.push(['Longest streak', `${d.contribs.longestStreak} days`]);
      rows.push(['Best day', `${d.contribs.bestDay} contributions`]);
    }
    $('spec-list').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  }

  function tartanChips(sett) {
    return sett.map(st => `<i class="chip" title="${st.color.name} ×${st.width}" style="background:${st.color.hex}"></i>`).join('');
  }

  function updateShareLinks(username) {
    const suffix = currentPalette !== 'classic' ? `&palette=${encodeURIComponent(currentPalette)}` : '';
    const url = `${SITE}?username=${encodeURIComponent(username)}${suffix}`;
    const text = `🎄 My GitHub contributions knit me an ugly Christmas sweater. What does yours look like? #UglyChristmasSweater`;
    const t = encodeURIComponent(`${text} ${url}`);
    $('share-x').href = `https://x.com/intent/tweet?text=${t}`;
    $('share-bluesky').href = `https://bsky.app/intent/compose?text=${t}`;
    $('share-linkedin').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    $('share-threads').href = `https://threads.net/intent/post?text=${t}`;
    $('share-copy').onclick = e => {
      e.preventDefault();
      navigator.clipboard.writeText(url).then(() => {
        const el = $('share-copy');
        el.textContent = '✅ Copied!';
        setTimeout(() => { el.textContent = '📋 Copy Link'; }, 2000);
      });
    };
  }

  function exportSVG() {
    return FS.renderSweaterSVG(current.design, { size: 1200, idPrefix: 'dl', label: `ugly Christmas sweater for ${current.username}` });
  }

  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const fileBase = () => `${current.username.toLowerCase()}-ugly-christmas-sweater`;

  $('download-svg').addEventListener('click', () => {
    if (!current) return;
    downloadBlob(new Blob([exportSVG()], { type: 'image/svg+xml' }), `${fileBase()}.svg`);
  });

  $('download-png').addEventListener('click', () => {
    if (!current) return;
    const img = new Image();
    const url = URL.createObjectURL(new Blob([exportSVG()], { type: 'image/svg+xml' }));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 2048;
      canvas.getContext('2d').drawImage(img, 0, 0, 2048, 2048);
      URL.revokeObjectURL(url);
      canvas.toBlob(b => downloadBlob(b, `${fileBase()}.png`), 'image/png');
    };
    img.src = url;
  });

  $('download-chart').addEventListener('click', async () => {
    if (!current) return;
    const btn = $('download-chart');
    const status = $('chart-status');
    btn.disabled = true;
    status.textContent = 'Charting stitches…';
    try {
      const svg = await createKnittingChart(current.design, current.username);
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${fileBase()}-knitting-chart.svg`);
      status.textContent = 'Chart downloaded. See the included colourwork notes before knitting.';
    } catch (error) {
      console.error('Could not create knitting chart:', error);
      status.textContent = 'Could not create the chart in this browser. Try downloading the sweater SVG instead.';
    } finally {
      btn.disabled = false;
    }
  });

  async function createKnittingChart(design, username) {
    const columns = 64, rows = 84, cell = 12;
    const image = new Image();
    const sweaterSvg = FS.renderSweaterSVG(design, { size: 1200, idPrefix: 'chart', label: `ugly Christmas sweater for ${username}` });
    const source = URL.createObjectURL(new Blob([sweaterSvg], { type: 'image/svg+xml' }));
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Sweater SVG could not be rasterized'));
        image.src = source;
      });
    } finally {
      URL.revokeObjectURL(source);
    }

    const canvas = document.createElement('canvas');
    canvas.width = columns;
    canvas.height = rows;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, columns, rows);
    const pixels = context.getImageData(0, 0, columns, rows).data;

    const yarns = [
      ['Body', design.colors.body],
      ['Body shadow', design.colors.bodyDark],
      ['Contrast', design.colors.second],
      ['Contrast shadow', design.colors.secondDark],
      ['Motifs', design.colors.light],
      ['Accent', design.colors.extra],
      ['Ribbing', design.colors.rib],
      ...(design.tartan ? design.tartan.sett.map(st => [st.color.name, st.color.hex]) : []),
    ];
    const palette = [];
    for (const [name, hex] of yarns) {
      if (!palette.some(yarn => yarn.hex.toLowerCase() === hex.toLowerCase())) palette.push({ name, hex });
    }
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const paletteRgb = palette.map(yarn => rgb(yarn.hex));
    const stitches = Array.from({ length: rows }, () => Array(columns).fill(-1));
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const offset = (y * columns + x) * 4;
        if (pixels[offset + 3] < 128) continue;
        let closest = 0, bestDistance = Infinity;
        for (let i = 0; i < palette.length; i++) {
          const dr = pixels[offset] - paletteRgb[i][0];
          const dg = pixels[offset + 1] - paletteRgb[i][1];
          const db = pixels[offset + 2] - paletteRgb[i][2];
          const distance = dr * dr + dg * dg + db * db;
          if (distance < bestDistance) { bestDistance = distance; closest = i; }
        }
        stitches[y][x] = closest;
        palette[closest].used = true;
      }
    }

    const usedYarns = palette.filter(yarn => yarn.used);
    const usedIndex = new Map(usedYarns.map((yarn, index) => [yarn.hex, index]));
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const index = stitches[y][x];
        if (index >= 0) stitches[y][x] = usedIndex.get(palette[index].hex);
      }
    }
    const activeRows = stitches.filter(row => row.some(stitch => stitch >= 0));
    const multicolorRows = activeRows.filter(row => new Set(row.filter(stitch => stitch >= 0)).size > 2).length;
    const x0 = 96, y0 = 194, chartWidth = columns * cell, chartHeight = rows * cell;
    let squares = '', gridLines = '';
    stitches.forEach((row, y) => row.forEach((yarn, x) => {
      if (yarn >= 0) squares += `<rect x="${x0 + x * cell}" y="${y0 + y * cell}" width="${cell}" height="${cell}" fill="${usedYarns[yarn].hex}"/>`;
    }));
    for (let x = 0; x <= columns; x++) {
      const bold = x % 10 === 0;
      gridLines += `<path d="M${x0 + x * cell} ${y0}v${chartHeight}" stroke="${bold ? '#777' : '#ccc'}" stroke-width="${bold ? 1.4 : 0.45}"/>`;
      if (x < columns && x % 10 === 0) gridLines += `<text x="${x0 + x * cell + 2}" y="${y0 - 8}" font-size="12" fill="#444">${x + 1}</text>`;
    }
    for (let y = 0; y <= rows; y++) {
      const bold = y % 10 === 0;
      gridLines += `<path d="M${x0} ${y0 + y * cell}h${chartWidth}" stroke="${bold ? '#777' : '#ccc'}" stroke-width="${bold ? 1.4 : 0.45}"/>`;
      if (y < rows && y % 5 === 0) {
        const rowNumber = rows - y;
        gridLines += `<text x="${x0 - 28}" y="${y0 + y * cell + 10}" text-anchor="end" font-size="11" fill="#444">${rowNumber}</text>`;
        gridLines += `<text x="${x0 + chartWidth + 8}" y="${y0 + y * cell + 10}" font-size="11" fill="#444">${rowNumber}</text>`;
      }
    }

    const keyX = 900, keyY = y0 + 8;
    const key = usedYarns.map((yarn, index) => {
      const y = keyY + index * 36;
      return `<rect x="${keyX}" y="${y}" width="22" height="22" fill="${yarn.hex}" stroke="#777"/>` +
        `<text x="${keyX + 32}" y="${y + 16}" font-size="14" fill="#222">${escapeXml(yarn.name)} ${yarn.hex}</text>`;
    }).join('');
    const notesY = Math.max(y0 + chartHeight + 48, keyY + usedYarns.length * 36 + 24);
    const notes = [
      `${usedYarns.length} colours in this chart; ${multicolorRows} rows use more than 2.`,
      'Chart is a colourwork reference for a flat sweater image, not a garment construction pattern.',
      'No sizing, shaping, gauge, back panel, or finishing instructions are included.',
      'Dev Tartan uses blended warp/weft colours; nearest yarn colours are approximate.',
      'Check floats as you knit. This chart does not limit float length or assign a yarn brand.',
    ];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1180" height="${notesY + 150}" viewBox="0 0 1180 ${notesY + 150}">` +
      `<rect width="100%" height="100%" fill="white"/>` +
      `<text x="96" y="52" font-family="sans-serif" font-size="28" font-weight="bold" fill="#222">${escapeXml(username)} — Ugly Christmas Sweater Knitting Chart</text>` +
      `<text x="96" y="82" font-family="sans-serif" font-size="15" fill="#555">Front + sleeves, 64 stitches × 84 rows · Charted from the current sweater design</text>` +
      `<text x="96" y="126" font-family="sans-serif" font-size="17" font-weight="bold" fill="#222">Colour chart (bottom-up; read odd rows right-to-left)</text>` +
      `<g shape-rendering="crispEdges">${squares}${gridLines}</g>` +
      `<text x="${keyX}" y="${keyY - 18}" font-family="sans-serif" font-size="17" font-weight="bold" fill="#222">Colour key</text>${key}` +
      `<text x="96" y="${notesY}" font-family="sans-serif" font-size="17" font-weight="bold" fill="#222">Important knitting notes</text>` +
      notes.map((note, i) => `<text x="96" y="${notesY + 28 + i * 22}" font-family="sans-serif" font-size="14" fill="#333">• ${escapeXml(note)}</text>`).join('') +
      `<text x="96" y="${notesY + 144}" font-family="sans-serif" font-size="12" fill="#777">Generated at ${new Date().toISOString().slice(0, 10)} · Contributions may change; download a new chart to refresh.</text></svg>`;
  }

  function escapeXml(text) {
    return String(text).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
  }

  // ── Form & palette ─────────────────────────────────────────
  $('sweater-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = cleanName($('username').value);
    if (!name) { $('input-error').style.display = 'block'; return; }
    $('username').value = name;
    knit(name);
  });
  $('username').addEventListener('input', () => { $('input-error').style.display = 'none'; });

  document.querySelectorAll('input[name="palette"]').forEach(radio => {
    radio.addEventListener('change', e => {
      currentPalette = e.target.value;
      if (current) knit(current.username, { scroll: false });
      else {
        const url = new URL(window.location);
        if (currentPalette !== 'classic') url.searchParams.set('palette', currentPalette); else url.searchParams.delete('palette');
        window.history.replaceState({}, '', url);
        reloadGalleryColors();
      }
    });
  });

  function resetToHome(e) {
    if (e) e.preventDefault();
    current = null;
    $('result').hidden = true;
    $('gallery-section').hidden = false;
    $('username').value = '';
    const url = new URL(window.location);
    url.searchParams.delete('username');
    url.hash = '';
    window.history.replaceState({}, '', url);
    document.title = DEFAULT_TITLE;
    window.setLogoSweater('random-' + Math.random().toString(36).slice(2), currentPalette);
    loadGallery();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('logo-link').addEventListener('click', resetToHome);
  $('logo-sweater').addEventListener('click', resetToHome);

  // ── Gallery ────────────────────────────────────────────────
  let galleryUsers = [];

  async function renderGalleryCard(u, card) {
    const [hashBytes, contribs] = await Promise.all([FS.sha256(u.login.toLowerCase()), getContribs(u.login)]);
    const design = FS.deriveDesign(hashBytes, currentPalette, contribs, u.login);
    card.querySelector('.card-svg').innerHTML = FS.renderSweaterSVG(design, { size: 200, label: `Sweater for ${u.login}` });
  }

  function reloadGalleryColors() {
    document.querySelectorAll('.gallery-card').forEach((card, i) => {
      if (galleryUsers[i]) renderGalleryCard(galleryUsers[i], card);
    });
  }

  let galleryLoaded = false;
  async function loadGallery() {
    if (galleryLoaded) return;
    galleryLoaded = true;
    const grid = $('gallery-grid');
    const loading = $('gallery-loading');
    try {
      const res = await fetch('https://api.github.com/events?per_page=100');
      if (!res.ok) throw new Error('API ' + res.status);
      const events = await res.json();
      const seen = new Set();
      for (const evt of events) {
        const login = evt.actor && evt.actor.login;
        if (login && !seen.has(login) && !/bot/i.test(login)) {
          seen.add(login);
          galleryUsers.push({ login, avatar: evt.actor.avatar_url });
        }
      }
      for (let i = galleryUsers.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [galleryUsers[i], galleryUsers[j]] = [galleryUsers[j], galleryUsers[i]];
      }
      galleryUsers = galleryUsers.slice(0, 18);
      if (!galleryUsers.length) { loading.innerHTML = '<em>No active users found. Try refreshing.</em>'; return; }
      loading.remove();

      const queue = galleryUsers.map((u, i) => {
        const card = document.createElement('div');
        card.className = 'gallery-card';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View sweater for ${u.login}`);
        card.innerHTML = `<div class="card-svg"></div><div class="card-info"><img class="card-avatar" src="${u.avatar}&s=44" alt="" loading="lazy"><span class="card-username"></span></div>`;
        card.querySelector('.card-username').textContent = u.login;
        const go = () => { $('username').value = u.login; knit(u.login); window.scrollTo({ top: 0, behavior: 'smooth' }); };
        card.addEventListener('click', go);
        card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        grid.appendChild(card);
        return [u, card, i];
      });
      // Fetch contribution graphs a few at a time to be polite.
      const workers = Array.from({ length: 4 }, async () => {
        while (queue.length) {
          const [u, card] = queue.shift();
          await renderGalleryCard(u, card);
        }
      });
      await Promise.all(workers);
    } catch (err) {
      console.warn('Gallery fetch failed:', err);
      loading.innerHTML = '<em>Could not fetch recent users. The GitHub API may be napping by the fire.</em>';
    }
  }

  // ── Boot ───────────────────────────────────────────────────
  const params = new URLSearchParams(window.location.search);
  const pal = (params.get('palette') || '').toLowerCase();
  if (FS.PALETTES[pal]) {
    currentPalette = pal;
    $('palette-' + pal).checked = true;
  }
  const initial = cleanName(params.get('username') || decodeURIComponent(window.location.hash.slice(1)));
  if (initial) {
    $('username').value = initial;
    $('gallery-section').hidden = true;
    knit(initial, { scroll: false });
  }
  // Only fetch the gallery when it's visible, so it doesn't compete with a shared link's sweater.
  if (!initial) requestAnimationFrame(loadGallery);

  console.log('%c🎄 Ugly Christmas Sweater', 'font-size:20px;font-weight:bold;color:#b91c1c');
  console.log('%cTry UglyChristmasSweater.deriveDesign(await UglyChristmasSweater.sha256("octocat"), "ugly", null, "octocat")', 'color:#1f6f43');
})();
