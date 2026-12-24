'use strict';

const ZOOM_STORE = 'habbo-navigator-zoom';

function buttonGroup(key, first, onPick) {
  const buttons = [...document.querySelectorAll('[data-' + key + ']')];
  const pick = value => {
    onPick(value);
    buttons.forEach(b => b.classList.toggle('on', +b.dataset[key] === value));
  };
  buttons.forEach(b => b.addEventListener('click', () => pick(+b.dataset[key])));
  pick(first);
}

function savedZoom() {
  const options = [...document.querySelectorAll('[data-zoom]')].map(b => +b.dataset.zoom);
  let saved = 0;
  try {
    saved = +localStorage.getItem(ZOOM_STORE);
  } catch {}
  return [+new URLSearchParams(location.search).get('zoom'), saved].find(z => options.includes(z)) || 2;
}

function setupPage() {
  const canvas = document.getElementById('nav');
  const box = document.getElementById('navwin');
  const stage = document.getElementById('stage');
  const margin = 24;
  let zoom = 2;

  const place = () => {
    const w = Math.round(NAV_W * zoom);
    const h = Math.round(NAV_H * zoom);
    stage.style.minHeight = Math.max(window.innerHeight, h + margin * 2) + 'px';
    box.style.left = Math.max(0, Math.floor((stage.clientWidth - w) / 2)) + 'px';
    box.style.top = Math.max(margin, Math.floor((window.innerHeight - h) / 2)) + 'px';
  };

  buttonGroup('zoom', savedZoom(), value => {
    zoom = value;
    canvas.style.width = Math.round(NAV_W * zoom) + 'px';
    canvas.style.height = Math.round(NAV_H * zoom) + 'px';
    try {
      localStorage.setItem(ZOOM_STORE, zoom);
    } catch {}
    place();
  });
  buttonGroup('skills', 2, count => {
    S.todo.skills = count;
  });
  buttonGroup('new', S.todo.newUser ? 1 : 0, value => {
    S.todo.newUser = value === 1;
  });
  buttonGroup('quests', 0, value => {
    S.questsDone = value === 1;
    if (S.questsDone && S.rooms.cat === 'QUEST') S.rooms.cat = 'all';
  });
  window.addEventListener('resize', place);
  document.getElementById('toolbtn').addEventListener('click', () => setOpen(true));
}

async function start() {
  restore();
  await loadAssets();
  attach(document.getElementById('nav'), render);
  setInterval(drift, 3500);
  setupPage();
}

start().catch(reportError);
