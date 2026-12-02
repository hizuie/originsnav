'use strict';
// Familiar controls, drawn to the pixel shapes measured from the user's Origins and Habbo screenshots:
// the Origins form fields (input, textarea, dropdown, stepper, checkbox), the original row pill and Go pill,
// the 57x67 Origins thumbnail frame, the later navigator's tabs and people-count badge.

const UI = {
  tabLine: '#0b1f2b', tabOff: '#95b3c1', tabOffHover: '#a9c3cf', rowPill: '#dadada', rowHover: '#cbcbcb',
  goGreen: '#63c07f', goGrey: '#c0c0c0', link: '#6794a7',
};

// ---- the Origins rounded end: every field, dropdown and stepper uses the same 5-row corner -------------------
const CAP = [5, 3, 2, 1, 1];
function capInset(h, r) { return r < 5 ? CAP[r] : r >= h - 5 ? CAP[h - 1 - r] : 0; }

// Outline-only box with Origins corners. fill paints the inside (null keeps the page showing through).
function capBox(x0, y0, x1, h, fill, line) {
  line = line || COL.black;
  for (let r = 0; r < h; r++) {
    const y = y0 + r;
    if (r === 0 || r === h - 1) { rect(x0 + 5, y, x1 - 5, y, line); continue; }
    const a = capInset(h, r), nb = r < 5 ? capInset(h, r - 1) : r >= h - 5 ? capInset(h, r + 1) : a;
    const b = Math.max(a, nb - 1);
    rect(x0 + a, y, x0 + b, y, line);
    rect(x1 - b, y, x1 - a, y, line);
    if (fill) rect(x0 + b + 1, y, x1 - b - 1, y, fill);
  }
}

function dotsV(x, y0, y1) { for (let y = y0; y <= y1; y += 2) rect(x, y, x, y, COL.black); }
function dotsH(x0, x1, y) { for (let x = x0; x <= x1; x += 2) rect(x, y, x, y, COL.black); }

// Input field (17 high), optionally with the emoji button behind a dotted divider.
function field(id, x0, y0, x1, value, opt) {
  opt = opt || {};
  const h = opt.h || 17, ty = y0 + h - 13;            // opt.h: 20 makes it as tall as the dropdown
  capBox(x0, y0, x1, h, opt.fill || null);
  const right = opt.emoji ? x1 - 19 : x1 - 6;
  if (opt.emoji) { dotsV(x1 - 18, y0 + 3, y0 + h - 4); spr('ui_smiley', x1 - 14, ty); }
  const focused = E.focus === id, shown = opt.masked ? '*'.repeat(value.length) : value;
  pushView(x0 + 4, y0 + 1, right, y0 + h - 2, 0, 0);
  let w = 0;
  if (shown) w = text(x0 + 9, ty, shown, COL.black, { bold: opt.bold });
  else if (opt.placeholder && !focused) text(x0 + 9, ty, opt.placeholder, COL.mid);
  if (focused && E.caretOn) rect(x0 + 9 + w, ty - 1, x0 + 9 + w, ty + 9, COL.black);
  popView();
  hit(x0, y0, x1 - x0 + 1, h, { id: 'input:' + id, cursor: 'text', onClick: () => { E.focus = id; } });
}

// Multi-line field (Room Description).
function textArea(id, x0, y0, x1, h, value) {
  capBox(x0, y0, x1, h, null);
  dotsV(x1 - 18, y0 + 3, y0 + h - 4);
  spr('ui_smiley', x1 - 14, y0 + (h >> 1) - 4);
  const lines = wrap(value || '', x1 - 26 - x0);
  let last = [x0 + 6, y0 + 5];
  lines.slice(0, Math.floor((h - 8) / 11)).forEach((l, i) => { const w = text(x0 + 6, y0 + 5 + i * 11, l, COL.black); last = [x0 + 6 + w, y0 + 5 + i * 11]; });
  if (E.focus === id && E.caretOn) rect(last[0], last[1] - 1, last[0], last[1] + 9, COL.black);
  hit(x0, y0, x1 - x0 + 1, h, { id: 'input:' + id, cursor: 'text', onClick: () => { E.focus = id; } });
}

// Origins dropdown (20 high). The open list replaces the field and is drawn above everything (S.ddDraw).
function dropDown(id, x0, y0, x1, value, options, onPick) {
  const open = S.dd === id, cur = options.find(o => o[0] === value) || options[0];
  capBox(x0, y0, x1, 20, null);
  dotsV(x1 - 17, y0 + 3, y0 + 17);
  spr('ui_arrow', x1 - 13, y0 + 8);
  text(x0 + 8, y0 + 7, fit(cur[1], x1 - x0 - 30), COL.black);
  hit(x0, y0, x1 - x0 + 1, 20, { id, onClick: () => { S.dd = open ? null : id; } });
  if (!open) return;
  const t = curView();                  // the list is drawn later, on top, at the same place on screen
  S.ddDraw = () => {
    hit(0, 0, NAV_W, NAV_H, { id: 'dd:outside', cursor: 'default', onClick: () => { S.dd = null; } });
    pushView(0, 0, NAV_W - 1, NAV_H - 1, t.dx, t.dy);
    const h = options.length * 18 + 2;
    capBox(x0, y0, x1, h, COL.page);
    options.forEach(([k, label], i) => {
      const oy = y0 + 1 + i * 18, oid = 'ddopt:' + id + ':' + k;
      if (i > 0) dotsH(x0 + 2, x1 - 2, oy - 1);
      text(x0 + 8, oy + 6, label, COL.black, { bold: k === value, ul: isHover(oid) });
      hit(x0 + 1, oy, x1 - x0 - 1, 17, { id: oid, onClick: () => { S.dd = null; onPick(k); } });
    });
    popView();
  };
}

// Visitors stepper: (- | 25 | +)
function stepper(id, x0, y0, value, onChange) {
  const x1 = x0 + 71;
  capBox(x0, y0, x1, 20, null);
  dotsV(x0 + 17, y0 + 2, y0 + 16);
  dotsV(x0 + 54, y0 + 2, y0 + 16);
  spr('ui_minus', x0 + 6, y0 + 8);
  spr('ui_plus', x0 + 59, y0 + 5);
  text(x0 + 36, y0 + 7, value, COL.black, { center: true });
  hit(x0, y0, 17, 20, { id: id + ':minus', onClick: () => onChange(-1) });
  hit(x0 + 55, y0, 17, 20, { id: id + ':plus', onClick: () => onChange(1) });
}

function tick(id, x, y, on, label, onClick) {
  if (on) spr('ui_check_on', x, y - 2); else spr('ui_check_off', x, y);
  const w = text(x + 19, y + 1, label, COL.black);
  hit(x - 2, y - 3, w + 24, 15, { id, onClick });
}

// ---- the later navigator's tabs (habbos.webp): grey-blue, dark outline, white when open ----------------------
function flashTabs(x, y, tabs, active, onPick) {
  for (const [key, label] of tabs) {
    const on = key === active, id = 'ftab:' + key, w = tw(label) + 18;
    rrect(x, y, x + w, y + 20, 4, on ? COL.page : isHover(id) ? UI.tabOffHover : UI.tabOff, UI.tabLine, 'tltr');
    if (on) rect(x + 1, y + 20, x + w - 1, y + 20, COL.page);   // the open tab runs into the box below
    text(x + 9, y + 7, label, COL.black);
    hit(x, y, w + 1, 21, { id, onClick: () => onPick(key) });
    x += w + 1;
  }
}

// ---- original row pill and Go pill (16 high) -----------------------------------------------------------------------
const PILL = [5, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 5];
function pill(x0, y0, x1, fill) { PILL.forEach((a, r) => rect(x0 + a, y0 + r, x1 - a, y0 + r, fill)); }

// Go pills take the colour of the room's count box (kind = badgeKind of the same count). 'Go' stays black, except on
// red, where it takes the count box's light digit colour so it can still be read.
const GO_FILL = { red: '#990305', orange: '#ef7f41', yellow: '#e5c12d', green: '#62ab5a', empty: '#a8a8a8' };
const goInk = kind => kind === 'red' ? BADGE_DIGITS.red : COL.black;
function goCanvas(kind) {
  const ck = 'go:' + kind;
  if (E.cache[ck]) return E.cache[ck];
  const [w, h] = E.spriteMeta.go_pill, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.drawImage(E.sprites.go_pill, 0, 0, w, h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const fill = rgb(GO_FILL[kind]), ink = rgb(goInk(kind));
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const t = p[i] === 0x63 && p[i + 1] === 0xc0 && p[i + 2] === 0x7f ? fill : p[i] + p[i + 1] + p[i + 2] === 0 ? ink : null;
    if (t) [p[i], p[i + 1], p[i + 2]] = t;                       // the arrow stays cut out in the page colour
  }
  x.putImageData(d, 0, 0);
  return (E.cache[ck] = c);
}
function goPill(id, x, y, onClick, full, kind) {
  kind = kind || 'green';
  if (!full) {
    blit(goCanvas(kind), x, y);
    if (isHover(id)) rect(x + 30, y + 12, x + 41, y + 12, goInk(kind));   // a second underline while pointing at it
    hit(x, y, 57, 16, { id, onClick });
    return;
  }
  pill(x, y, x + 56, GO_FILL[kind]);
  text(x + 31, y + 4, 'Full', goInk(kind));
}

function hideFullLink(id, xRight, y) {
  const label = S.hideFull ? 'Show Full Rooms' : 'Hide Full Rooms', w = tw(label);
  text(xRight - w + 1, y, label, isHover(id) ? COL.teal : UI.link, { ul: true });
  hit(xRight - w - 1, y - 2, w + 4, 12, { id, onClick: () => { S.hideFull = !S.hideFull; } });
}

// ---- the 57x67 Origins thumbnail: 1px black frame with rounded corners --------------------------------------------
const THUMB_W = 57, THUMB_H = 67;
function originsThumb(key, frame) {
  frame = frame || COL.black;
  const ck = 'othumb:' + key + ':' + frame;
  if (E.cache[ck]) return E.cache[ck];
  const c = document.createElement('canvas');
  c.width = THUMB_W; c.height = THUMB_H;
  const x = c.getContext('2d');
  const im = key && E.photos[key];
  if (im) x.drawImage(im, 0, 0, 55, 65, 1, 1, 55, 65);
  else {
    x.fillStyle = COL.row;
    x.fillRect(1, 1, 55, 65);
    const q = E.sprites.question_2, m = E.spriteMeta.question_2;
    x.drawImage(q, 0, 0, m[0], m[1], 1 + ((55 - m[0]) >> 1), 1 + ((65 - m[1]) >> 1), m[0], m[1]);
  }
  const h = THUMB_H, w = THUMB_W;
  const ins = r => r < 5 ? CAP[r] : r >= h - 5 ? CAP[h - 1 - r] : 0;
  for (let r = 0; r < h; r++) {
    if (r === 0 || r === h - 1) {
      x.clearRect(0, r, 5, 1); x.clearRect(w - 5, r, 5, 1);
      x.fillStyle = frame; x.fillRect(5, r, w - 10, 1);
      continue;
    }
    const a = ins(r), nb = r < 5 ? ins(r - 1) : r >= h - 5 ? ins(r + 1) : a, b = Math.max(a, nb - 1);
    x.clearRect(0, r, a, 1); x.clearRect(w - a, r, a, 1);
    x.fillStyle = frame;
    x.fillRect(a, r, b - a + 1, 1); x.fillRect(w - 1 - b, r, b - a + 1, 1);
  }
  E.cache[ck] = c;
  return c;
}

// ---- people count, as in the later navigator: the badge colour says how full it is ------------------------------
function badgeKind(cnt, cap) {
  if (cnt <= 0) return 'empty';
  const q = cnt / cap;
  return q >= 0.9 ? 'red' : q >= 0.8 ? 'orange' : q >= 0.5 ? 'yellow' : 'green';
}

// digit colours as they show in the screenshots (white, warmed by each badge colour)
const BADGE_DIGITS = { red: '#ffd5d1', orange: '#ffdcaa', yellow: '#fff88a', green: '#d3ffce', empty: '#f2f2f2' };
// The badge is 35 wide, and grows for longer numbers so they always keep 3px of room (left, right, top, bottom).
// withCap shows '2/50' (in a room's details); without it just '2' (on pictures).
function badgeW(cnt, cap) { return Math.max(35, 20 + tw(cap === undefined ? String(cnt) : cnt + '/' + cap) - 1); }
function badge(x, y, cnt, cap, withCap) {
  const k = badgeKind(cnt, cap), w = badgeW(cnt, withCap ? cap : undefined), im = E.sprites['badge_' + k];
  if (!E.dry) {
    E.ctx.drawImage(im, 0, 0, 18, 15, x, y, 18, 15);                         // the bust end
    for (let i = 0; i < w - 35; i++) E.ctx.drawImage(im, 17, 0, 1, 15, x + 18 + i, y, 1, 15);
    E.ctx.drawImage(im, 18, 0, 17, 15, x + w - 17, y, 17, 15);              // the number end
  }
  text(x + w - 4, y + 4, withCap ? cnt + '/' + cap : cnt, BADGE_DIGITS[k], { right: true });
  return w;
}

// One skill icon: a light plate with the skill's picture, and its level range inside the same plate when given.
function skillPlate(x, y, k, level) {
  const lw = level ? tw(level) + 5 : 0, w = 18 + lw, im = E.sprites.skill_plate;
  if (!E.dry) {
    E.ctx.drawImage(im, 0, 0, 9, 14, x, y, 9, 14);
    for (let i = 0; i < w - 18; i++) E.ctx.drawImage(im, 8, 0, 1, 14, x + 9 + i, y, 1, 14);
    E.ctx.drawImage(im, 9, 0, 9, 14, x + w - 9, y, 9, 14);
  }
  spr('skill_' + k, x + ((18 - sw('skill_' + k)) >> 1), y + ((14 - sh('skill_' + k)) >> 1));
  if (level) text(x + 19, y + 4, level, COL.black);
  return w;
}

// Habbo Club rooms: the same plate as a skill with its level, with the small HC badge inside and "Members Only".
function hcPlate(x, y) {
  const label = 'Members Only', w = 18 + tw(label) + 5, im = E.sprites.skill_plate;
  if (!E.dry) {
    E.ctx.drawImage(im, 0, 0, 9, 14, x, y, 9, 14);
    for (let i = 0; i < w - 18; i++) E.ctx.drawImage(im, 8, 0, 1, 14, x + 9 + i, y, 1, 14);
    E.ctx.drawImage(im, 9, 0, 9, 14, x + w - 9, y, 9, 14);
  }
  spr('hc_small', x + ((18 - sw('hc_small')) >> 1), y + ((14 - sh('hc_small')) >> 1));
  text(x + 19, y + 4, label, COL.black);
  return w;
}

// Skills sit on light plates along the bottom-left of a thumbnail; several skills line up side by side.
function skillPlates(x, y, skills) {
  (skills || []).forEach((k, i) => {
    const px = x + i * 19;
    spr('skill_plate', px, y);
    spr('skill_' + k, px + ((18 - sw('skill_' + k)) >> 1), y + ((14 - sh('skill_' + k)) >> 1));
  });
}
