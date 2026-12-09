// Shared page chrome: dark mode, snowfall, header logo sweater. Used by every page.
(function () {
  'use strict';

  const body = document.body;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const savedTheme = localStorage.getItem('fs-theme');
  if (savedTheme === 'dark' || (!savedTheme && prefersDark)) body.classList.add('dark-mode');
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    body.classList.toggle('dark-mode');
    localStorage.setItem('fs-theme', body.classList.contains('dark-mode') ? 'dark' : 'light');
  });

  // Snowfall
  const canvas = document.getElementById('snow');
  const snowBtn = document.getElementById('snow-toggle');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let snowOn = localStorage.getItem('fs-snow') ? localStorage.getItem('fs-snow') === 'on' : !reduced;
  let flakes = [], raf = null;
  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth * devicePixelRatio;
    canvas.height = window.innerHeight * devicePixelRatio;
  }
  function seed() {
    const n = Math.min(120, Math.floor(window.innerWidth / 12));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6,
      v: 0.0006 + Math.random() * 0.0012, w: Math.random() * Math.PI * 2,
    }));
  }
  function frame() {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = body.classList.contains('dark-mode') ? 'rgba(255,255,255,0.8)' : 'rgba(170,190,215,0.75)';
    for (const f of flakes) {
      f.y += f.v; f.w += 0.01;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = (f.x + Math.sin(f.w) * 0.01) * W;
      ctx.beginPath();
      ctx.arc(x, f.y * H, f.r * devicePixelRatio, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function applySnow() {
    if (!canvas) return;
    if (snowBtn) snowBtn.classList.toggle('off', !snowOn);
    if (snowOn && !raf) { resize(); seed(); frame(); }
    if (!snowOn && raf) { cancelAnimationFrame(raf); raf = null; canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); }
  }
  window.addEventListener('resize', resize);
  if (snowBtn) snowBtn.addEventListener('click', () => {
    snowOn = !snowOn;
    localStorage.setItem('fs-snow', snowOn ? 'on' : 'off');
    applySnow();
  });
  applySnow();

  // Header logo: a random sweater until a username is knitted.
  window.setLogoSweater = async function (seedText, palette, contribs) {
    const el = document.getElementById('logo-sweater');
    if (!el || !window.UglyChristmasSweater) return;
    const FS = window.UglyChristmasSweater;
    const bytes = await FS.sha256(seedText);
    const design = FS.deriveDesign(bytes, palette || 'classic', contribs || null, seedText);
    el.innerHTML = FS.renderSweaterSVG(design, { size: 128, label: 'Ugly Christmas Sweater logo' });
  };
  window.setLogoSweater('random-' + Math.random().toString(36).slice(2));
})();
