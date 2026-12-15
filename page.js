'use strict';
// The demo page around the navigator: View (1x to 3x in half steps, 2x unless you pick another) and reopening a
// closed window. It always shows the version with the community's feedback.

window.onNavReady = NAV => {
  const cv = document.getElementById('nav'), box = document.getElementById('navwin'), stage = document.getElementById('stage');
  const btns = [...document.querySelectorAll('[data-zoom]')];
  const MARGIN = 24;
  let zoom = 2;
  const place = () => {                         // centred; at the top when it is taller than the screen
    const w = Math.round(363 * zoom), h = Math.round(453 * zoom);
    stage.style.minHeight = Math.max(window.innerHeight, h + MARGIN * 2) + 'px';
    box.style.left = Math.max(0, Math.floor((stage.clientWidth - w) / 2)) + 'px';
    box.style.top = Math.max(MARGIN, Math.floor((window.innerHeight - h) / 2)) + 'px';
  };
  const setZoom = z => {
    zoom = z;
    cv.style.width = Math.round(363 * z) + 'px';
    cv.style.height = Math.round(453 * z) + 'px';
    btns.forEach(b => b.classList.toggle('on', +b.dataset.zoom === z));
    try { localStorage.setItem('habbo-navigator-zoom', z); } catch (e) { /* fine */ }
    place();
  };
  btns.forEach(b => b.addEventListener('click', () => setZoom(+b.dataset.zoom)));
  window.addEventListener('resize', place);
  const asked = +new URLSearchParams(location.search).get('zoom');
  let saved = 0;
  try { saved = +(localStorage.getItem('habbo-navigator-zoom') || 0); } catch (e) { /* fine */ }
  const ZOOMS = btns.map(b => +b.dataset.zoom);
  setZoom(ZOOMS.includes(asked) ? asked : ZOOMS.includes(saved) ? saved : 2);
  document.getElementById('toolbtn').addEventListener('click', () => NAV.setOpen(true));

  NAV.setFeedback(true);
};
