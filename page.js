'use strict';
// The demo page around the navigator: View (1x / 2x / 3x, 2x unless you pick another) and reopening a closed window.

window.onNavReady = NAV => {
  const cv = document.getElementById('nav'), box = document.getElementById('navwin'), stage = document.getElementById('stage');
  const btns = [...document.querySelectorAll('[data-zoom]')];
  const MARGIN = 24;
  let zoom = 2;
  const place = () => {                         // centred; at the top when it is taller than the screen
    const w = 363 * zoom, h = 453 * zoom;
    stage.style.minHeight = Math.max(window.innerHeight, h + MARGIN * 2) + 'px';
    box.style.left = Math.max(0, Math.floor((stage.clientWidth - w) / 2)) + 'px';
    box.style.top = Math.max(MARGIN, Math.floor((window.innerHeight - h) / 2)) + 'px';
  };
  const setZoom = z => {
    zoom = z;
    cv.style.width = 363 * z + 'px';
    cv.style.height = 453 * z + 'px';
    btns.forEach(b => b.classList.toggle('on', +b.dataset.zoom === z));
    try { localStorage.setItem('habbo-navigator-zoom', z); } catch (e) { /* fine */ }
    place();
  };
  btns.forEach(b => b.addEventListener('click', () => setZoom(+b.dataset.zoom)));
  window.addEventListener('resize', place);
  const asked = +new URLSearchParams(location.search).get('zoom');
  let saved = 0;
  try { saved = +(localStorage.getItem('habbo-navigator-zoom') || 0); } catch (e) { /* fine */ }
  setZoom([1, 2, 3].includes(asked) ? asked : [1, 2, 3].includes(saved) ? saved : 2);
  document.getElementById('toolbtn').addEventListener('click', () => NAV.setOpen(true));
};
