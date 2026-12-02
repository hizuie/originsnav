'use strict';
// Pixel engine for the navigator mock-up. Everything is drawn at 1x on a 363x453 canvas and scaled up
// with crisp pixels. Coordinates are inclusive pixel boxes, like the Python renderer it was ported from.

const NAV_W = 363, NAV_H = 453;
const COL = {
  black: '#000000', white: '#ffffff', panel: '#d4dde1', page: '#efefef', row: '#dadada', line: '#d0d6d9',
  frame: '#6794a7', frameHi: '#79aec4', teal: '#345e6f', dim: '#5f5f5f', mid: '#8c8c8c', tabOff: '#88adbd',
  tabOffSh: '#6695a7', shade: '#bdbdbd', track: '#dedede', trackIn: '#c8c8c8', hoverLine: '#a8b4ba',
  gHi: '#fff798', gFill: '#ffcf30', gShade: '#ffa116', gInk: '#75490e', red: '#a52400', green: '#2f7d47',
  pressed: '#dadada',
};

const E = {
  ctx: null, cv: null, font: null, atlas: {}, tints: {}, sprites: {}, spriteMeta: {}, photos: {}, banners: {},
  img: {}, cache: {}, regions: [], views: [], hover: null, press: null, mouse: { x: -1, y: -1, in: false },
  frame: 0, drag: null, focus: null, inputs: {}, caretOn: true, onKey: null,
};

// ---- loading ---------------------------------------------------------------------------------
function loadImage(src, tries) {
  tries = tries === undefined ? 3 : tries;
  return new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => tries > 0 ? setTimeout(() => loadImage(src, tries - 1).then(ok, fail), 250)
      : fail(new Error('could not load ' + src));
    im.src = src;
  });
}

async function loadAssets(photoKeys, bannerKeys) {
  const [font, smeta] = await Promise.all([fetch('assets/font.json').then(r => r.json()),
    fetch('assets/sprites.json').then(r => r.json())]);
  E.font = font;
  E.spriteMeta = smeta;
  const jobs = [];
  for (const s of ['regular', 'bold']) jobs.push(loadImage('assets/font_' + s + '.png').then(im => { E.atlas[s] = im; }));
  for (const n of ['chrome', 'top_public', 'top_rooms']) jobs.push(loadImage('assets/' + n + '.png').then(im => { E.img[n] = im; }));
  for (const n of Object.keys(smeta)) jobs.push(loadImage('assets/sprites/' + n + '.png').then(im => { E.sprites[n] = im; }));
  for (const k of photoKeys) jobs.push(loadImage('assets/photos/' + k + '.png').then(im => { E.photos[k] = im; }));
  for (const b of bannerKeys) jobs.push(loadImage('assets/banners/' + b + '.png').then(im => { E.banners[b] = im; }));
  await Promise.all(jobs);
}

// ---- basic drawing --------------------------------------------------------------------------
function rect(x0, y0, x1, y1, c) {
  if (E.dry || x1 < x0 || y1 < y0) return;
  E.ctx.fillStyle = c;
  E.ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

function pyRound(v) {           // Python's round(): halves go to the even neighbour
  const f = Math.floor(v), d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

function insets(r) {
  const out = [];
  for (let i = 0; i < r; i++) out.push(pyRound(r - Math.sqrt(r * r - (r - i - 0.5) ** 2)));
  return out;
}

function spans(x0, y0, x1, y1, r, corners) {
  corners = corners || 'tltrblbr';
  const ins = insets(r), out = {}, h = y1 - y0 + 1;
  for (let i = 0; i < h; i++) {
    let a = 0, b = 0;
    if (i < r) { a = corners.includes('tl') ? ins[i] : 0; b = corners.includes('tr') ? ins[i] : 0; }
    const j = h - 1 - i;
    if (j < r) { a = Math.max(a, corners.includes('bl') ? ins[j] : 0); b = Math.max(b, corners.includes('br') ? ins[j] : 0); }
    out[y0 + i] = [x0 + a, x1 - b];
  }
  return out;
}

function rrect(x0, y0, x1, y1, r, fill, outline, corners) {
  const outer = spans(x0, y0, x1, y1, r, corners);
  if (!outline) {
    for (const y in outer) rect(outer[y][0], +y, outer[y][1], +y, fill);
    return;
  }
  const inner = spans(x0 + 1, y0 + 1, x1 - 1, y1 - 1, Math.max(r - 1, 0), corners);
  for (const ys in outer) {
    const y = +ys, [a, b] = outer[ys];
    if (inner[ys]) {
      const [ia, ib] = inner[ys];
      rect(a, y, ia - 1, y, outline);
      rect(ib + 1, y, b, y, outline);
      if (fill) rect(ia, y, ib, y, fill);
    } else rect(a, y, b, y, outline);
  }
}

// ---- Volter bitmap text -----------------------------------------------------------------------
function tint(style, color) {
  const key = style + color;
  if (!E.tints[key]) {
    const a = E.atlas[style], c = document.createElement('canvas');
    c.width = a.width; c.height = a.height;
    const x = c.getContext('2d');
    x.drawImage(a, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    E.tints[key] = c;
  }
  return E.tints[key];
}

function glyphOf(style, ch) { return E.font[style][ch] || E.font[style]['?']; }

function tw(s, bold) {
  const st = bold ? 'bold' : 'regular';
  let w = 0;
  for (const ch of String(s)) w += glyphOf(st, ch)[2];
  return w;
}

// y is the top of the 7px cap height. Returns the advance width.
function text(x, y, s, color, opt) {
  opt = opt || {};
  s = String(s);
  const st = opt.bold ? 'bold' : 'regular', w = tw(s, opt.bold);
  if (opt.right) x -= w - 1;
  if (opt.center) x -= Math.floor(w / 2);
  if (E.dry) return w;
  const t = tint(st, color || COL.black);
  let px = x;
  for (const ch of s) {
    const [cx, cw, adv] = glyphOf(st, ch);
    E.ctx.drawImage(t, cx, 0, cw, 13, px, y - 1, cw, 13);
    px += adv;
  }
  if (opt.ul) rect(x, y + 8, x + w - 2, y + 8, color || COL.black);
  return w;
}

function fit(s, w, bold) {
  s = String(s);
  if (tw(s, bold) <= w) return s;
  while (s.length && tw(s + '...', bold) > w) s = s.slice(0, -1);
  return s.trimEnd() + '...';
}

function wrap(s, width, bold) {
  const out = [];
  let line = '';
  for (const word of String(s).split(/\s+/)) {
    const t = (line + ' ' + word).trim();
    if (tw(t, bold) <= width || !line) line = t;
    else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  return out;
}

// ---- tiny glyphs, copied from the Python kit -------------------------------------------------
const GLYPHS = {
  tri: ['#....', '##...', '###..', '####.', '#####', '####.', '###..', '##...', '#....'],
  tri_s: ['#...', '##..', '###.', '####', '###.', '##..', '#...'],
  back: ['...#', '..##', '.###', '####', '.###', '..##', '...#'],
  goarrow: ['##.....', '####...', '######.', '#######', '#######', '######.', '####...', '##.....'],
  down: ['#######', '.#####.', '..###..', '...#...'],
  right: ['#...', '##..', '###.', '##..', '#...'],
  tick: ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'],
  dot: ['.###.', '#####', '#####', '#####', '.###.'],
  ring: ['.###.', '#...#', '#...#', '#...#', '.###.'],
  plus5: ['..#..', '..#..', '#####', '..#..', '..#..'],
  minus5: ['.....', '.....', '#####', '.....', '.....'],
};

function glyph(x, y, name, c, o, xc) {
  const rows = GLYPHS[name];
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const ch = rows[j][i];
      if (ch === '.') continue;
      rect(x + i, y + j, x + i, y + j, ch === '#' ? c : ch === 'o' ? o : xc);
    }
}

// ---- sprites, photos, banners ----------------------------------------------------------------
function sw(name) { return E.spriteMeta[name][0]; }
function sh(name) { return E.spriteMeta[name][1]; }

function spr(name, x, y, frame) {
  const m = E.spriteMeta[name];
  if (!m || E.dry) return;
  const f = m[2] > 1 ? ((frame || 0) % m[2] + m[2]) % m[2] : 0;
  E.ctx.drawImage(E.sprites[name], f * m[0], 0, m[0], m[1], x, y, m[0], m[1]);
}

// A picture in a 1px black frame with small rounded corners (cached as its own canvas).
function framedCanvas(key, w, h, r, paint) {
  const ck = key + '|' + w + 'x' + h + '|' + r;
  if (E.cache[ck]) return E.cache[ck];
  const c = document.createElement('canvas');
  c.width = w + 2; c.height = h + 2;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  paint(x);
  const sp = spans(0, 0, w + 1, h + 1, r), isp = spans(1, 1, w, h, r - 1);
  x.fillStyle = COL.black;
  for (let yy = 0; yy < h + 2; yy++) {
    const [a, b] = sp[yy];
    for (let xx = 0; xx < w + 2; xx++) {
      if (xx < a || xx > b) x.clearRect(xx, yy, 1, 1);
      else if (!isp[yy] || xx < isp[yy][0] || xx > isp[yy][1]) x.fillRect(xx, yy, 1, 1);
    }
  }
  E.cache[ck] = c;
  return c;
}

function photoCanvas(key, w, h, oy) {
  w = w || 57; h = h || 67;
  return framedCanvas('photo:' + key + ':' + oy, w, h, 3, x => {
    const im = key && E.photos[key];
    if (im) {
      const sx = Math.max(0, Math.floor((im.width - w) / 2));
      const sy = oy !== undefined ? Math.min(oy, im.height - h) : Math.max(0, Math.floor((im.height - h) / 2));
      x.drawImage(im, sx, sy, w, h, 1, 1, w, h);
    } else {                       // no art: an honest placeholder, like Origins' own "?" thumbnails
      x.fillStyle = COL.row;
      x.fillRect(1, 1, w, h);
      const q = E.sprites.question_2, m = E.spriteMeta.question_2;
      x.drawImage(q, 0, 0, m[0], m[1], 1 + Math.floor((w - m[0]) / 2), 1 + Math.floor((h - m[1]) / 2), m[0], m[1]);
    }
  });
}

function bannerCanvas(name, fx, fy, w, h) {
  return framedCanvas('banner:' + name + fx + ',' + fy, w, h, 4, x => {
    const im = E.banners[name];
    const sx = Math.min(Math.max(0, fx - Math.floor(w / 2)), im.width - w);
    const sy = Math.min(Math.max(0, fy - Math.floor(h / 2)), im.height - h);
    x.drawImage(im, sx, sy, w, h, 1, 1, w, h);
  });
}

function blit(canvas, x, y) { if (!E.dry) E.ctx.drawImage(canvas, x, y); }

// ---- views: clipping and scrolling, with hit regions kept in step ------------------------------
function curView() { return E.views[E.views.length - 1]; }

function pushView(x0, y0, x1, y1, dx, dy) {
  const t = curView();
  const c = [Math.max(x0 + t.dx, t.clip[0]), Math.max(y0 + t.dy, t.clip[1]),
    Math.min(x1 + t.dx, t.clip[2]), Math.min(y1 + t.dy, t.clip[3])];
  E.ctx.save();
  // the clip is in screen coordinates, so set it with no offset (inside a scrolled view the offset is already in c)
  E.ctx.setTransform(1, 0, 0, 1, 0, 0);
  E.ctx.beginPath();
  E.ctx.rect(c[0], c[1], Math.max(0, c[2] - c[0] + 1), Math.max(0, c[3] - c[1] + 1));
  E.ctx.clip();
  E.ctx.setTransform(1, 0, 0, 1, t.dx + dx, t.dy + dy);
  E.views.push({ dx: t.dx + dx, dy: t.dy + dy, clip: c });
}

function popView() { E.ctx.restore(); E.views.pop(); }

// Register a clickable/hoverable box (in current view coordinates). Later regions sit on top.
function hit(x, y, w, h, opt) {
  if (E.dry) return;
  const t = curView();
  const x0 = Math.max(x + t.dx, t.clip[0]), y0 = Math.max(y + t.dy, t.clip[1]);
  const x1 = Math.min(x + t.dx + w - 1, t.clip[2]), y1 = Math.min(y + t.dy + h - 1, t.clip[3]);
  if (x1 < x0 || y1 < y0) return;
  E.regions.push(Object.assign({ x0, y0, x1, y1 }, opt));
}

function isHover(id) { return E.hover === id; }
function isPress(id) { return E.press && E.press.id === id && E.hover === id; }

function regionAt(x, y, pred) {
  for (let i = E.regions.length - 1; i >= 0; i--) {
    const r = E.regions[i];
    if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && (!pred || pred(r))) return r;
  }
  return null;
}

// ---- scroll areas ----------------------------------------------------------------------------
const SCROLL = {};

function scrollArea(id, x0, y0, x1, y1, contentH, draw, bar) {
  const viewH = y1 - y0 + 1, max = Math.max(0, contentH - viewH);
  SCROLL[id] = Math.min(Math.max(0, SCROLL[id] || 0), max);
  hit(x0, y0, x1 - x0 + 1, viewH, { scroll: id, max });
  pushView(x0, y0, x1, y1, 0, -SCROLL[id]);
  draw(SCROLL[id]);
  popView();
  if (bar) scrollbar(id, bar[0], bar[1], bar[2], max, viewH, contentH);
}

function scrollBy(id, d, max) { SCROLL[id] = Math.min(Math.max(0, (SCROLL[id] || 0) + d), max); }

// The original navigator scrollbar, with working arrows and a draggable thumb.
function scrollbar(id, x0, y0, y1, max, viewH, contentH) {
  const x1 = x0 + 12;
  rrect(x0, y0, x1, y1, 6, COL.track, COL.black);
  rect(x0 + 1, y0 + 11, x1 - 1, y0 + 11, COL.black);
  rect(x0 + 1, y1 - 11, x1 - 1, y1 - 11, COL.black);
  [1, 3, 5].forEach((w, i) => {
    rect(x0 + 6 - (w >> 1), y0 + 4 + i, x0 + 6 + (w >> 1), y0 + 4 + i, COL.black);
    rect(x0 + 6 - (w >> 1), y1 - 4 - i, x0 + 6 + (w >> 1), y1 - 4 - i, COL.black);
  });
  const t0 = y0 + 12, t1 = y1 - 12, track = t1 - t0;
  rect(x0 + 1, t0, x1 - 1, t1, COL.trackIn);
  hit(x0, y0, 13, 11, { id: id + ':up', onClick: () => scrollBy(id, -24, max) });
  hit(x0, y1 - 10, 13, 11, { id: id + ':down', onClick: () => scrollBy(id, 24, max) });
  if (max <= 0) return;
  const th = Math.max(14, Math.floor(track * viewH / contentH));
  const pos = (SCROLL[id] || 0) / max, ty = t0 + Math.floor((track - th) * pos);
  rect(x0 + 1, ty, x1 - 1, ty + th, COL.page);
  rect(x0 + 1, ty, x1 - 1, ty, COL.black);
  rect(x0 + 1, ty + th, x1 - 1, ty + th, COL.black);
  for (const k of [-2, 0, 2]) rect(x0 + 3, ty + (th >> 1) + k, x1 - 3, ty + (th >> 1) + k, COL.mid);
  hit(x0, t0, 13, track, { id: id + ':track', onClick: (mx, my) => scrollBy(id, my < ty ? -viewH : viewH, max) });
  hit(x0 - 2, ty, 17, th + 1, { id: id + ':thumb', cursor: 'grab', onDrag: { id, max, span: track - th } });
}

// ---- input fields ------------------------------------------------------------------------------
function input(id, x0, y0, x1, value, placeholder) {
  rect(x0, y0, x1, y0 + 18, COL.black);
  rect(x0 + 1, y0 + 1, x1 - 1, y0 + 17, COL.white);
  rect(x0 + 1, y0 + 1, x1 - 1, y0 + 1, COL.shade);
  const focused = E.focus === id;
  pushView(x0 + 2, y0 + 1, x1 - 2, y0 + 17, 0, 0);
  let w = 0;
  if (value) w = text(x0 + 5, y0 + 6, value, COL.black);
  else if (placeholder && !focused) text(x0 + 5, y0 + 6, placeholder, COL.mid);
  if (focused && E.caretOn) rect(x0 + 5 + w, y0 + 4, x0 + 5 + w, y0 + 14, COL.black);
  popView();
  hit(x0, y0, x1 - x0 + 1, 19, { id: 'input:' + id, cursor: 'text', onClick: () => { E.focus = id; } });
}

// ---- widgets shared by the screens -----------------------------------------------------------------
// Shockwave button (from 'Create Own Room'): black outline, grey inner and outer shade.
function button(id, x, y, label, opt) {
  opt = opt || {};
  const iw = opt.icon ? sw(opt.icon) + 4 : 0, h = opt.h || (opt.small ? 15 : 16);   // small: a pixel lower, a little narrower
  const w = opt.w || tw(label, true) + (opt.small ? 12 : 16) + iw;
  const down = !opt.dim && isPress(id);
  rrect(x + 1, y + 1, x + w, y + h, 2, COL.shade);
  rrect(x, y, x + w - 1, y + h - 1, 2, down ? COL.pressed : COL.page, opt.line || COL.black);
  if (!down) {
    rect(x + 1, y + h - 2, x + w - 2, y + h - 2, COL.shade);
    rect(x + w - 2, y + 2, x + w - 2, y + h - 2, COL.shade);
  }
  let tx = x + Math.floor((w - tw(label, true) - iw) / 2) + (down ? 1 : 0);
  if (opt.icon) { spr(opt.icon, tx, y + 8 - (sh(opt.icon) >> 1) + (down ? 1 : 0)); tx += iw; }
  text(tx, y + ((h - 7) >> 1) + (down ? 1 : 0), label, opt.dim ? COL.mid : COL.black, { bold: true });
  if (!opt.dim && opt.onClick) hit(x, y, w, h + 1, { id, onClick: opt.onClick });
  return x + w;
}

function checkbox(id, x, y, on, label, onClick) {
  rect(x, y, x + 8, y + 8, COL.black);
  rect(x + 1, y + 1, x + 7, y + 7, COL.white);
  if (on) glyph(x + 1, y + 1, 'tick', COL.black);
  const w = text(x + 13, y + 1, label, COL.black);
  hit(x - 1, y - 2, w + 16, 13, { id, onClick });
}

function link(id, x, y, label, onClick, opt) {
  opt = opt || {};
  const w = tw(label, opt.bold);
  if (opt.right) x -= w + (opt.arrow ? 8 : 0);
  const c = isHover(id) ? COL.black : (opt.color || COL.teal);
  text(x, y, label, c, { ul: true, bold: opt.bold });
  if (opt.arrow) glyph(x + w + 3, y, 'tri_s', c);
  hit(x - 1, y - 2, w + (opt.arrow ? 9 : 2), 13, { id, onClick });
  return w;
}

function closeBox(id, x, y, onClick) {      // the little X from the original title bar
  E.ctx.drawImage(E.img.chrome, 338, 6, 13, 13, x, y, 13, 13);
  hit(x - 2, y - 2, 17, 17, { id, onClick });
}

// ---- the frame loop and input wiring ----------------------------------------------------------
function attach(cv, render) {
  E.cv = cv;
  E.ctx = cv.getContext('2d');
  E.ctx.imageSmoothingEnabled = false;
  const pt = e => {
    const r = cv.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left) * NAV_W / r.width), Math.floor((e.clientY - r.top) * NAV_H / r.height)];
  };
  const refreshHover = () => {
    const r = E.mouse.in ? regionAt(E.mouse.x, E.mouse.y, q => q.onClick || q.onDrag || q.id) : null;
    E.hover = r ? r.id || null : null;
    cv.style.cursor = E.drag ? 'grabbing' : r ? (r.cursor || (r.onClick || r.onDrag ? 'pointer' : 'default')) : 'default';
  };
  window.addEventListener('mousemove', e => {
    if (!E.drag) return;
    const y = pt(e)[1], d = E.drag;
    SCROLL[d.id] = Math.min(Math.max(0, d.start + (y - d.y) * d.max / Math.max(1, d.span)), d.max);
  });
  cv.addEventListener('mousemove', e => {
    [E.mouse.x, E.mouse.y] = pt(e);
    E.mouse.in = true;
  });
  cv.addEventListener('mouseleave', () => { E.mouse.in = false; E.hover = null; });
  cv.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    const [x, y] = pt(e);
    const r = regionAt(x, y, q => q.onClick || q.onDrag);
    if (!r || !(r.id || '').startsWith('input:')) E.focus = null;
    E.press = r;
    if (r && r.onDrag) E.drag = { id: r.onDrag.id, max: r.onDrag.max, span: r.onDrag.span, y, start: SCROLL[r.onDrag.id] || 0 };
    if (r && r.onDown) r.onDown(x, y, e);
    e.preventDefault();
  });
  window.addEventListener('mouseup', e => {
    const p = E.press, wasDrag = E.drag;
    E.press = null; E.drag = null;
    if (!p || wasDrag || e.button !== 0) return;
    const [x, y] = pt(e);
    const r = regionAt(x, y, q => q.onClick || q.onDrag);
    if (r && r === p && r.onClick) r.onClick(x - r.x0, y, e);
    else if (r && p.id && r.id === p.id && r.onClick) r.onClick(x - r.x0, y, e);
  });
  cv.addEventListener('wheel', e => {
    const [x, y] = pt(e);
    const r = regionAt(x, y, q => q.scroll);
    if (r) { scrollBy(r.scroll, Math.sign(e.deltaY) * 24, r.max); e.preventDefault(); }
  }, { passive: false });
  window.addEventListener('keydown', e => {
    if (E.onKey && E.onKey(e)) { e.preventDefault(); return; }
    const f = E.focus && E.inputs[E.focus];
    if (!f) return;
    if (e.key === 'Backspace') f.value = f.value.slice(0, -1);
    else if (e.key === 'Enter') { if (f.onEnter) f.onEnter(); }
    else if (e.key === 'Escape') E.focus = null;
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && f.value.length < (f.max || 40)) {
      f.value += E.font.regular[e.key] ? e.key : '';
    } else return;
    if (f.onChange) f.onChange(f.value);
    e.preventDefault();
  });
  const once = now => {
    E.frame = Math.floor(now / 110);
    E.caretOn = Math.floor(now / 500) % 2 === 0;
    E.regions = [];
    E.views = [{ dx: 0, dy: 0, clip: [0, 0, NAV_W - 1, NAV_H - 1] }];
    E.ctx.clearRect(0, 0, NAV_W, NAV_H);
    try { render(now); } catch (err) { reportError(err); }
    refreshHover();
  };
  E.redraw = () => once(performance.now());
  const loop = now => { once(now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

function reportError(err) {
  const box = document.getElementById('errors');
  if (box && !box.dataset.shown) { box.textContent = 'Error: ' + err.message; box.dataset.shown = '1'; }
  console.error(err);
}
