(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const preview = $('preview');
  if (!preview) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let photoUrl;
  let lastFlash = -Infinity;
  let cameraAnimation;
  let printAnimation;

  function animate(element, frames, options) {
    if (reduced.matches) return null;
    return element.animate(frames, options);
  }

  document.addEventListener('sweater-rendered', () => {
    $('print-photo').hidden = true;
    $('photo-image').removeAttribute('src');
    if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = null; }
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
    cameraAnimation?.finish();
    printAnimation?.finish();
  });
})();
