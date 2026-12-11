(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const preview = $('preview');
  if (!preview) return;
  const display = $('sweater-display');
  const thread = $('loose-thread');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  let repairing = false;
  let photoUrl;
  let lastFlash = -Infinity;
  let repairAnimation;
  let cameraAnimation;
  let printAnimation;
  let strandAnimation;
  let strand;
  let sleeve;
  let request = 0;

  function svgNode(tag, attributes) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  const strandPath = pull => `M-25 319C-32 324 -34 ${330 + pull} -29 ${334 + pull}S-20 ${332 + pull} -24 ${329 + pull}`;
  function positionThread() {
    if (!strand?.isConnected) return;
    const matrix = strand.getScreenCTM();
    if (!matrix) return;
    const tip = new DOMPoint(-27, 331).matrixTransform(matrix);
    const stage = preview.querySelector('.stage').getBoundingClientRect();
    thread.style.left = `${tip.x - stage.left - 22}px`;
    thread.style.top = `${tip.y - stage.top - 22}px`;
  }
  new ResizeObserver(positionThread).observe(display);

  function animate(element, frames, options) {
    if (reduced.matches) return null;
    return element.animate(frames, options);
  }

  document.addEventListener('sweater-rendered', event => {
    request++;
    repairAnimation?.cancel();
    strandAnimation?.cancel();
    repairing = false;
    thread.disabled = false;
    const svg = display.querySelector('svg');
    sleeve = svg.querySelector('[data-sleeve="left"]');
    strand = svgNode('path', {
      d: strandPath(0), class: 'loose-yarn', fill: 'none',
      stroke: event.detail.design.colors.rib, 'stroke-width': '1.65', 'stroke-linecap': 'round',
    });
    sleeve.append(strand);
    requestAnimationFrame(positionThread);
    $('print-photo').hidden = true;
    $('photo-image').removeAttribute('src');
    if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = null; }
  });

  async function unravel() {
    const svg = display.querySelector('svg');
    if (!svg || repairing) return;
    repairing = true;
    thread.disabled = true;
    const version = request;
    $('scene-status').textContent = 'A cuff row unraveled. Knitting it back together…';
    if (!reduced.matches) {
      const mask = svgNode('mask', { id: 'main-thread-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 600, height: 600 });
      mask.append(svgNode('rect', { width: 600, height: 600, fill: 'white' }));
      const gap = svgNode('rect', { x: -39, y: 311, width: 0, height: 3.2, fill: 'black' });
      const cuff = svgNode('g', { transform: sleeve.getAttribute('transform') });
      cuff.append(gap);
      mask.append(cuff);
      svg.querySelector('defs').append(mask);
      const fabric = svg.lastElementChild;
      fabric.setAttribute('mask', 'url(#main-thread-mask)');
      repairAnimation = gap.animate([{ width: '0px' }, { width: '70px', offset: .36 }, { width: '70px', offset: .53 }, { width: '0px' }], { duration: 1200, easing: 'ease-in-out' });
      const yarnAnimation = strandAnimation = strand.animate([
        { d: `path("${strandPath(0)}")` }, { d: `path("${strandPath(13)}")`, offset: .4 }, { d: `path("${strandPath(0)}")` },
      ], { duration: 1200, easing: 'ease-in-out' });
      await repairAnimation.finished.catch(() => {});
      yarnAnimation.cancel();
      fabric.removeAttribute('mask');
      mask.remove();
    }
    if (version !== request) return;
    repairing = false;
    thread.disabled = false;
    $('scene-status').textContent = 'Row repaired. Nobody saw a thing.';
  }

  let dragStart = null;
  let moved = false;
  thread.addEventListener('pointerdown', event => {
    if (thread.disabled) return;
    dragStart = event.clientY;
    moved = false;
    thread.setPointerCapture(event.pointerId);
  });
  thread.addEventListener('pointermove', event => {
    if (dragStart === null) return;
    const distance = Math.max(0, Math.min(20, event.clientY - dragStart));
    if (distance > 8) moved = true;
    strand?.setAttribute('d', strandPath(distance));
  });
  function releaseThread(event) {
    dragStart = null;
    strand?.setAttribute('d', strandPath(0));
    if (event.type === 'pointerup' && moved) unravel();
  }
  thread.addEventListener('pointerup', releaseThread);
  thread.addEventListener('pointercancel', releaseThread);
  thread.addEventListener('click', () => {
    if (!moved) unravel();
    moved = false;
  });

  document.addEventListener('sweater-photo', event => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(event.detail.blob);
    $('photo-image').src = photoUrl;
    $('print-photo').hidden = false;
    printAnimation?.cancel();
    printAnimation = animate($('print-photo'), [
      { opacity: 0, transform: 'translateY(-45px) rotate(0deg)' },
      { opacity: 1, transform: 'translateY(0) rotate(5deg)' },
    ], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
    if (performance.now() - lastFlash > 1000) {
      cameraAnimation?.cancel();
      cameraAnimation = animate(preview.querySelector('.camera-flash'), [{ opacity: 0 }, { opacity: .7, offset: .12 }, { opacity: 0 }], { duration: 240 });
      lastFlash = performance.now();
    }
    $('scene-status').textContent = 'PNG downloaded. Your catalog photo is ready.';
  });

  reduced.addEventListener('change', () => {
    repairAnimation?.finish();
    strandAnimation?.finish();
    cameraAnimation?.finish();
    printAnimation?.finish();
  });
})();
