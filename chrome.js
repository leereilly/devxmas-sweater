// Shared page chrome: dark mode and opt-in snowfall.
(function () {
  'use strict';

  const body = document.body;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const savedTheme = localStorage.getItem('fs-theme');
  if (savedTheme === 'dark' || (!savedTheme && prefersDark)) body.classList.add('dark-mode');
  const themeBtn = document.getElementById('theme-toggle');
  function applyTheme() {
    const dark = body.classList.contains('dark-mode');
    themeBtn.setAttribute('aria-pressed', String(dark));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#13231b' : '#f8f2e6');
  }
  if (themeBtn) themeBtn.addEventListener('click', () => {
    body.classList.toggle('dark-mode');
    localStorage.setItem('fs-theme', body.classList.contains('dark-mode') ? 'dark' : 'light');
    applyTheme();
  });
  if (themeBtn) applyTheme();

  const canvas = document.getElementById('snow');
  const snowBtn = document.getElementById('snow-toggle');
  let snowOn = localStorage.getItem('fs-snow') === 'on';
  let flakes = [], raf = null;
  function resize() {
    if (!canvas || !snowOn) return;
    canvas.width = window.innerWidth * devicePixelRatio;
    canvas.height = window.innerHeight * devicePixelRatio;
  }
  function seed() {
    const n = Math.min(80, Math.floor(window.innerWidth / 18));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random(), y: Math.random(), r: .7 + Math.random() * 1.65,
      v: 0.0006 + Math.random() * 0.0012, w: Math.random() * Math.PI * 2,
    }));
  }
  function frame() {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = body.classList.contains('dark-mode') ? 'rgba(255,247,227,0.7)' : 'rgba(190,192,177,0.77)';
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
    body.dataset.snow = String(snowOn);
    if (snowBtn) snowBtn.setAttribute('aria-pressed', String(snowOn));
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
})();
