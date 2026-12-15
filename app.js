(function () {
  'use strict';
  const FS = window.UglyChristmasSweater;
  const $ = id => document.getElementById(id);
  const SITE = 'https://leereilly.net/ugly-christmas-sweater/';
  const DEFAULT_TITLE = document.title;
  const SAMPLE = 'github';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let currentPalette = 'classic';
  let current = null;
  let sampleHash;
  let pendingKnit = 0;
  let copiedTimer;
  let previewPNG;
  let previewImageUrl;
  let previewFilename;
  let previewVersion = 0;
  const contribCache = new Map();
  const contribIssues = new Map();
  const notFoundCopy = 'We dropped a stitch. Double-check the GitHub username.';
  const rateLimitCopy = 'The knitting machine needs a minute. Try again shortly.';

  const cleanName = v => (v || '').trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').replace(/\/.*$/, '').toLowerCase();
  const validName = v => /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(v);

  function setAvatar(image, username) {
    const src = validName(username) ? `https://github.com/${encodeURIComponent(username)}.png?size=80` : 'favicon.svg';
    if (image.getAttribute('src') === src) return;
    image.onerror = () => {
      image.onerror = null;
      image.src = 'favicon.svg';
    };
    image.src = src;
  }

  async function getContribs(username) {
    const key = username.toLowerCase();
    if (!contribCache.has(key)) {
      contribCache.set(key, validName(username) ? FS.fetchContribs(username, async status => {
        if (status === 403 || status === 429) contribIssues.set(key, 'rate-limit');
        if (status !== 404) return;
        // A missing contribution graph can also belong to an existing organization.
        const profile = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { signal: AbortSignal.timeout?.(5000) });
        if (profile.status === 404) contribIssues.set(key, 'not-found');
        else if (profile.status === 403 || profile.status === 429) contribIssues.set(key, 'rate-limit');
      }) : Promise.resolve(null));
    }
    const contribs = await contribCache.get(key);
    if (contribIssues.get(key) === 'rate-limit') {
      contribCache.delete(key);
      contribIssues.delete(key);
      return { contribs, issue: 'rate-limit' };
    }
    return { contribs, issue: contribIssues.get(key) };
  }

  function updateUrl(username) {
    const url = new URL(window.location);
    if (username) url.searchParams.set('username', username); else url.searchParams.delete('username');
    if (currentPalette !== 'classic') url.searchParams.set('palette', currentPalette); else url.searchParams.delete('palette');
    url.hash = '';
    window.history.replaceState({}, '', url);
  }

  function setBusy(value) {
    $('generate-btn').disabled = value;
    $('generate-text').textContent = value ? 'Knitting…' : 'Knit my sweater';
    $('knit-progress').hidden = !value;
    $('preview').setAttribute('aria-busy', String(value));
  }

  function showError(message = '') {
    const error = $('input-error');
    error.textContent = message;
    error.hidden = !message;
    $('username').setAttribute('aria-invalid', String(!!message));
  }

  function renderPreview(animate = false) {
    const username = current ? current.username : SAMPLE;
    const hashBytes = current ? current.hashBytes : sampleHash;
    if (!hashBytes) return;
    const contribs = current?.contribs;
    const design = FS.deriveDesign(hashBytes, currentPalette, contribs, username);
    const display = $('sweater-display');
    display.innerHTML = FS.renderSweaterSVG(design, { size: 640, animate, label: `Ugly Christmas sweater for ${username}`, idPrefix: 'main' });
    document.dispatchEvent(new CustomEvent('sweater-rendered', { detail: { design } }));
    preparePreviewPNG(design, username);
    if (animate) FS.animateKnit(display, 720);
    $('display-name').textContent = `@${username}`;
    $('preview-mode').textContent = current ? 'Custom knit' : 'Sample knit';
    $('preview-kicker').textContent = current ? 'MADE TO ORDER' : 'FROM THE LOOKBOOK';
    $('contrib-note').textContent = !current ? `A sample in ${FS.PALETTES[currentPalette].name} yarn`
      : !contribs ? 'Knit from the username alone. No public contribution data found.'
      : contribs.total === 0 ? 'A restrained knit. We’re calling it Scandinavian.'
      : `Knit from ${contribs.total.toLocaleString()} contributions`;

    const avatar = $('user-avatar');
    setAvatar(avatar, username);
    avatar.hidden = false;

    $('result').hidden = !current;
    if (current) {
      current.design = design;
      renderSpecs(design);
      updateShareLinks(username);
    }
  }

  async function knit(username, { scroll = true } = {}) {
    username = cleanName(username);
    $('username').value = username;
    const request = ++pendingKnit;
    showError();
    $('knit-status').textContent = 'Counting contributions. Untangling yarn.';
    setBusy(true);
    try {
      const [hashBytes, { contribs, issue }] = await Promise.all([FS.sha256(username.toLowerCase()), getContribs(username)]);
      if (request !== pendingKnit) return;
      current = { username, hashBytes, contribs };
      renderPreview(true);
      document.title = `${username}'s Ugly Christmas Sweater - Developer Edition`;
      $('chart-status').textContent = '';
      $('knit-status').textContent = `Sweater for ${username} is ready. ${$('contrib-note').textContent}`;
      if (issue === 'not-found') showError(notFoundCopy);
      else if (issue === 'rate-limit') showError(rateLimitCopy);
      updateUrl(username);
      const preview = $('preview');
      const bounds = preview.getBoundingClientRect();
      if (scroll && (bounds.top < 0 || bounds.top + Math.min(bounds.height / 2, 220) > window.innerHeight)) {
        preview.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
      }
    } catch (error) {
      if (request !== pendingKnit) return;
      console.error('Could not knit sweater:', error);
      $('knit-status').textContent = '';
      showError('Could not knit a sweater. Reload the page and try again.');
    } finally {
      if (request === pendingKnit) setBusy(false);
    }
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
        ? `${d.tartan.name} ${tartanChips(d.tartan.sett)}${d.tartan.custom ? '' : ` <small>(<a href="https://leereilly.net/dev-tartan?username=${encodeURIComponent(d.username)}" target="_blank" rel="noopener">see it on Dev Tartan</a>)</small>`}`
        : { plain: 'Plain', stripes: 'Cuff stripes', motifs: 'Cuff motifs', chevrons: 'Chevrons', candy: 'Candy stripes', scatter: 'Scattered motifs', waves: 'Wavy lines' }[d.sleeve.style]],
      ['Contribution wave', d.contribs ? 'One stitched column per week of your year, taller in busier weeks' : 'Not knit (no contribution data)'],
      ['Contribution snowflakes', !d.contribs ? 'Not knit (no contribution data)'
        : d.contribs.total ? 'Read left to right: busier stretches of your year make larger snowflakes' : 'No public contributions to stitch'],
      ['Rows knit', String(d.bands.length)],
    ];
    if (d.contribs) {
      rows.push(['Contributions', d.contribs.total.toLocaleString()]);
      rows.push(['Longest streak', `${d.contribs.longestStreak} ${d.contribs.longestStreak === 1 ? 'day' : 'days'} straight. We had to open another bag of yarn.`]);
      rows.push(['Best day', `${d.contribs.bestDay} ${d.contribs.bestDay === 1 ? 'contribution' : 'contributions'} in one day. We reinforced that week.`]);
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
    clearTimeout(copiedTimer);
    $('copy-text').textContent = 'Copy link';
    $('share-copy').onclick = async () => {
      const el = $('copy-text');
      clearTimeout(copiedTimer);
      try {
        await navigator.clipboard.writeText(url);
        el.textContent = 'Link copied. The group chat deserves this.';
      } catch {
        el.textContent = 'Copy from the address bar';
      }
      copiedTimer = setTimeout(() => { el.textContent = 'Copy link'; }, 2500);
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

  function createPNG(svg) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 2048;
          canvas.getContext('2d').drawImage(img, 0, 0, 2048, 2048);
          canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png');
        } catch (error) {
          reject(error);
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not render sweater image'));
      };
      img.src = url;
    });
  }

  async function preparePreviewPNG(design, username) {
    const version = ++previewVersion;
    previewPNG = null;
    $('preview-download').disabled = $('download-png').disabled = true;
    if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
    previewImageUrl = null;
    const image = new Image();
    image.className = 'sweater-save-image';
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    image.title = 'Right-click to save your sweater as an image';
    image.hidden = true;
    image.onload = () => { image.hidden = false; };
    $('sweater-display').append(image);
    try {
      const svg = FS.renderSweaterSVG(design, { size: 1200, idPrefix: 'dl', label: `ugly Christmas sweater for ${username}` });
      const blob = await createPNG(svg);
      if (version !== previewVersion) return;
      previewPNG = blob;
      previewFilename = `${username.toLowerCase()}-ugly-christmas-sweater.png`;
      image.src = previewImageUrl = URL.createObjectURL(blob);
      $('preview-download').disabled = $('download-png').disabled = false;
    } catch (error) {
      if (version !== previewVersion) return;
      console.error('Could not create sweater PNG:', error);
      $('scene-status').textContent = 'Could not create a PNG. Try the sweater SVG instead.';
    }
  }

  function downloadPNG() {
    if (!previewPNG) return;
    downloadBlob(previewPNG, previewFilename);
    document.dispatchEvent(new CustomEvent('sweater-photo', { detail: { blob: previewPNG } }));
  }
  $('preview-download').addEventListener('click', downloadPNG);
  $('download-png').addEventListener('click', downloadPNG);

  $('download-chart').addEventListener('click', async () => {
    if (!current) return;
    const btn = $('download-chart');
    const status = $('chart-status');
    const filename = `${fileBase()}-knitting-chart.svg`;
    btn.disabled = true;
    status.textContent = 'Charting stitches…';
    try {
      const svg = await createKnittingChart(current.design, current.username);
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), filename);
      status.textContent = 'Chart downloaded. See the included colourwork notes before knitting.';
    } catch (error) {
      console.error('Could not create knitting chart:', error);
      status.textContent = 'Could not create the chart in this browser. Try downloading the sweater SVG instead.';
    } finally {
      btn.disabled = false;
    }
  });

  function yarnPalette(design) {
    const yarns = [
      ['Body', design.colors.body],
      ['Body shadow', design.colors.bodyDark],
      ['Contrast', design.colors.second],
      ['Contrast shadow', design.colors.secondDark],
      ['Motifs', design.colors.light],
      ['Accent', design.colors.extra],
      ['Ribbing', design.colors.rib],
      ['Collar', design.colors.collar],
      ...(!design.tartan ? [['Sleeves', design.colors.sleeve]] : []),
      ...(design.hero === 'circle-slash' ? [['Centerpiece', '#1f1f1f']] : []),
      ...(design.tartan ? design.tartan.sett.map(st => [st.color.name, st.color.hex]) : []),
    ];
    const seen = new Set();
    return yarns.filter(([, hex]) => !seen.has(hex.toLowerCase()) && seen.add(hex.toLowerCase()));
  }

  async function createKnittingChart(design, username) {
    const columns = 64, rows = 84, cell = 12;
    const image = new Image();
    const sweaterSvg = FS.renderSweaterSVG(design, { size: 1200, flat: true, idPrefix: 'chart', label: `ugly Christmas sweater for ${username}` });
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

    const palette = yarnPalette(design).map(([name, hex]) => ({ name, hex }));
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
    if (!name) {
      showError('Enter a GitHub username to start knitting.');
      $('username').focus();
      return;
    }
    if (!validName(name)) {
      showError(notFoundCopy);
      $('username').focus();
      return;
    }
    $('username').value = name;
    knit(name);
  });
  $('username').addEventListener('input', () => showError());

  document.querySelectorAll('input[name="palette"]').forEach(radio => {
    radio.addEventListener('change', e => {
      currentPalette = e.target.value;
      renderPreview();
      updateUrl(current?.username);
      for (const card of galleryCards) {
        card.link.href = galleryUrl(card.login);
        paintCard(card);
      }
    });
  });

  function selectUser(event, username) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    $('username').value = username;
    $('username').focus({ preventScroll: true });
    knit(username);
  }

  $('logo-link').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    pendingKnit++;
    setBusy(false);
    current = null;
    $('username').value = '';
    $('knit-status').textContent = '';
    showError();
    document.title = DEFAULT_TITLE;
    updateUrl();
    renderPreview();
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });

  const galleryCards = [];
  function galleryUrl(login) {
    const query = new URLSearchParams({ username: login });
    if (currentPalette !== 'classic') query.set('palette', currentPalette);
    return `?${query}`;
  }

  function paintCard({ login, hash, contribs, tile }) {
    const design = FS.deriveDesign(hash, currentPalette, contribs, login);
    tile.innerHTML = FS.renderSweaterSVG(design, { size: 240, label: `Sweater for ${login}` });
  }

  async function addGalleryCards(logins) {
    const cards = await Promise.all(logins.map(async login => {
      login = cleanName(login);
      const link = document.createElement('a');
      link.className = 'gallery-card';
      link.href = galleryUrl(login);
      link.innerHTML = '<div class="card-svg" aria-hidden="true"></div><div class="card-info"><span class="card-person"><img class="avatar card-avatar" alt="" width="26" height="26" loading="lazy"><span></span></span><svg class="icon" aria-hidden="true"><use href="icons.svg#out"/></svg></div>';
      link.querySelector('.card-person > span').textContent = `@${login}`;
      setAvatar(link.querySelector('.card-avatar'), login);
      link.addEventListener('click', e => selectUser(e, login));
      return { login, link, hash: await FS.sha256(login.toLowerCase()), tile: link.querySelector('.card-svg') };
    }));
    galleryCards.push(...cards);
    cards.forEach(paintCard);
    $('gallery-grid').append(...cards.map(card => card.link));
    return cards;
  }

  async function loadGallery() {
    const featured = ['taylormileski', 'al-evans', 'laviniasf', 'hubot', 'grinch'];
    await addGalleryCards(featured);
    try {
      const res = await fetch('https://api.github.com/events?per_page=30', { signal: AbortSignal.timeout?.(8000) });
      if (!res.ok) return;
      const events = await res.json();
      const logins = [...new Set(events.map(e => e.actor?.login).filter(login => login && validName(login) && !/bot/i.test(login)))];
      const live = logins.filter(login => ![SAMPLE, ...featured].includes(login.toLowerCase())).slice(0, 12 - featured.length);
      if (!live.length) return;
      $('gallery-note').textContent = 'A few favorites, plus sweaters from developers recently active on GitHub.';
      const cards = await addGalleryCards(live);
      const workers = Array.from({ length: 4 }, async () => {
        while (cards.length) {
          const card = cards.shift();
          ({ contribs: card.contribs } = await getContribs(card.login));
          paintCard(card);
        }
      });
      await Promise.all(workers);
    } catch {
      // The house knits stay available when GitHub is unreachable or rate-limited.
    }
  }

  const params = new URLSearchParams(window.location.search);
  const pal = (params.get('palette') || '').toLowerCase();
  if (Object.hasOwn(FS.PALETTES, pal)) {
    currentPalette = pal;
    $('palette-' + pal).checked = true;
  }
  let hashName = '';
  try { hashName = decodeURIComponent(window.location.hash.slice(1)); } catch { /* ignore invalid escapes */ }
  if (document.getElementById(hashName)) hashName = '';
  const initial = cleanName(params.get('username') || hashName);
  FS.sha256(SAMPLE).then(hash => {
    sampleHash = hash;
    if (!current) renderPreview();
  }).catch(() => showError('The sweater builder requires a secure connection or localhost.'));
  if (initial) {
    $('username').value = initial;
    knit(initial, { scroll: false });
  }
  const startGallery = () => {
    loadGallery().catch(() => { $('gallery-note').textContent = 'The lookbook is unavailable in this browser.'; });
  };
  if ('IntersectionObserver' in window) {
    const galleryObserver = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      galleryObserver.disconnect();
      startGallery();
    }, { rootMargin: '180px' });
    galleryObserver.observe($('gallery-section'));
  } else {
    startGallery();
  }
})();
