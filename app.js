'use strict';
// The navigator mock-up (v9). Built from familiar parts: the original window and tabs, Origins thumbnails, row
// pills, Go pills, dropdowns and form fields, the later navigator's tabs and people badges. Everything works
// except actually entering a room.

const X0 = 14, X1 = NAV_W - 16, PY1 = NAV_H - 16;      // page box edges
const TY = 85;      // the top of everything under the Public Spaces / Guest Rooms tabs: 26 + the tab picture's 59 rows
const GY = TY + 17; // Guest Rooms: the top of everything under the Hotel view bar
const STORE = 'habbo-navigator-mock-v10';       // v10: the wing is now 'My first wing'

// ---- state -----------------------------------------------------------------------------------------------
const S = {
  tab: 'public',
  pub: { filter: 'all', open: null, scrollTo: null, show: 'all' },   // show: all | fav | ec
  rooms: { sub: 'browse', cat: 'all', view: null, recAt: 0, query: '', open: { browse: null, search: null, own: null, fav: null, ec: null } },
  ecLive: true,
  hideFull: false,
  dialog: null,
  dd: null, ddDraw: null,
  feat: { ids: FEATURED_DEFAULT.slice(), index: 0, pos: 0, rotate: false, lastTurn: 0 },
  living: true,
  shown: true,
};
let PUBLIC = [], GUEST = [], OWN = [], WINGS = [], FAV = new Set(), FAVPUB = [];   // FAVPUB: oldest first
let WING_META = {};
const REPORTED = new Set();              // rooms you reported (this visit)                      // wing -> { public, habbos: [names who may add rooms] }
E.inputs.search = { value: '', max: 30 };

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function seed() {
  PUBLIC = clone(PUBLIC_ROOMS_SEED);
  GUEST = [];
  for (const cat of Object.keys(GUEST_SEED))
    GUEST_SEED[cat].forEach((r, i) => GUEST.push({ id: cat + ':' + i, cat, name: r[0], owner: r[1], desc: r[2],
      count: r[3], cap: r[4], door: r[5] }));
  EC_SEED.forEach((r, i) => GUEST.push({ id: 'EC:' + i, cat: 'EC', name: r[0], owner: r[1], desc: r[2], count: r[3], cap: r[4],
    door: 'open' }));
  OWN = OWN_SEED.map((r, i) => ({ id: 'own:' + i, name: r[0], door: r[1], count: r[2], cap: r[3], wing: r[4],
    desc: r[5], cat: r[6], owner: 'you', rejoin: true, queue: true, multi: false }));
  WINGS = WINGS_SEED.slice();
  WING_META = Object.fromEntries(WINGS.map(w => [w, { public: true, habbos: [] }]));
  FAV = new Set(FAV_SEED.map(n => (GUEST.find(g => g.name === n) || {}).id).filter(Boolean));
  FAVPUB = FAV_PUBLIC_SEED.slice();
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ own: OWN, wings: WINGS, wingMeta: WING_META, fav: [...FAV], favPub: FAVPUB, feat: S.feat.ids, rotate: S.feat.rotate }));
  } catch (e) { /* private mode: nothing is kept */ }
}

function restore() {
  seed();
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!d) return;
    OWN = d.own; WINGS = d.wings; WING_META = d.wingMeta || WING_META; FAV = new Set(d.fav); FAVPUB = d.favPub || FAV_PUBLIC_SEED.slice(); S.feat.ids = d.feat; S.feat.rotate = !!d.rotate;
  } catch (e) { seed(); }
}

// ---- room helpers -----------------------------------------------------------------------------------------
const pub = id => PUBLIC.find(r => r.id === id);
const anyRoom = id => GUEST.find(r => r.id === id) || OWN.find(r => r.id === id);
// every room you can walk into behind one thumbnail (or one guest room row)
function subRooms(r) {
  const one = (name, count, cap) => ({ name, count, cap });
  if (r.copies) return r.copies.map((c, i) => one(i ? r.name + ' (' + (i + 1) + ')' : r.name, c, r.cap));
  if (r.modes) return r.modes.flatMap(m => m.copies ? m.copies.map((c, i) => one(i ? m.name + ' (' + (i + 1) + ')' : m.name, c, m.cap))
    : [one(m.name, m.count, m.cap)]);
  if (r.rooms) return r.rooms;
  return [one(r.name, r.count, r.cap)];
}
const total = r => subRooms(r).reduce((a, s) => a + s.count, 0);
const totalCap = r => subRooms(r).reduce((a, s) => a + s.cap, 0);
const isFull = r => subRooms(r).every(s => s.count >= s.cap);
const visible = list => S.hideFull ? list.filter(r => !isFull(r)) : list;
const DOOR_TEXT = { open: 'Open to everyone', bell: 'Ring the doorbell to get in', pw: 'You need the password' };

// ---- actions ----------------------------------------------------------------------------------------------
function dialog(d) { S.dialog = d; S.dd = null; }
function closeDialog() { S.dialog = null; E.focus = null; S.dd = null; }

// Going into a room is not part of the mock-up: nothing happens (a full room still says it is full).
function goPublic(name, full) { if (full) dialog({ kind: 'full', name }); }

function goGuest(r) {
  if (r.count >= r.cap && r.owner !== 'you') dialog({ kind: 'full', name: r.name });
}

function toggleFav(id) { FAV.has(id) ? FAV.delete(id) : FAV.add(id); save(); }

function openPublicInline(id) {
  S.tab = 'public';
  S.pub.filter = 'all';
  S.pub.open = id;
  S.pub.scrollTo = id;
}

function searchOwner(name) {
  S.tab = 'rooms';
  S.rooms.view = 'search';
  S.rooms.query = name;
  E.inputs.search.value = name;
  SCROLL.guest = 0;
  S.rooms.open.search = null;
  E.inputs.search.value = name;
  SCROLL.search = 0;
}

// ---- window ------------------------------------------------------------------------------------------------
function drawWindow() {
  E.ctx.drawImage(E.img.chrome, 0, 0);
  rrect(10, TY - 7, 351, 441, 5, COL.panel, COL.black, 'blbr');
  E.ctx.drawImage(S.tab === 'public' ? E.img.top_public : E.img.top_rooms, 3, 26);
  hit(11, 29, 170, TY - 29, { id: 'tab:public', onClick: () => { S.tab = 'public'; S.dd = null; } });
  hit(182, 29, 169, TY - 29, { id: 'tab:rooms', onClick: () => {
    S.tab = 'rooms'; S.dd = null;
    Object.assign(S.rooms, { view: null, cat: 'all', wing: null });            // back to the overview
    for (const k in S.rooms.open) S.rooms.open[k] = null;
    SCROLL.guest = 0; E.focus = null;
  } });
  hit(337, 5, 15, 15, { id: 'close', onClick: () => setOpen(false) });
  hit(20, 0, 310, 24, { id: 'titlebar', cursor: 'move', onDown: (x, y, e) => startWindowDrag(e) });
}

function page(y0) { rrect(X0, y0, X1, PY1, 4, COL.page, COL.black); }

function backLink(id, x, y, label, onClick) {
  const c = isHover(id) ? COL.black : COL.teal;
  glyph(x, y, 'back', c);
  glyph(x + 5, y, 'back', c);
  const w = text(x + 13, y, label, c, { bold: true });
  hit(x - 2, y - 2, w + 17, 12, { id, onClick });
}

function emptyNote(y, a, b) {
  spr('frank_small_01', 30, y);
  text(64, y + 12, a, COL.black, { bold: true });
  for (const [i, l] of wrap(b, 250).entries()) text(64, y + 24 + i * 11, l, COL.dim);
}

// ---- Public Spaces -----------------------------------------------------------------------------------------
// One list box under the original Hotel view bar: Featured headers, the category dropdown and every room
// grouped by category all live in it and scroll together.
const BOX_Y = TY + 22, CX0 = 19, CX1 = 331;          // content edges inside the box (scrollbar on the right)

function pubOptions() { return [['all', 'All Public Spaces']].concat(PUBLIC_CATS.map(c => [c.id, c.name])); }

function publicGroups() {
  if (S.pub.show === 'fav')                       // favourites: all at once, newest first, no categories
    return [[null, visible(FAVPUB.slice().reverse().map(pub).filter(Boolean))]].filter(([, l]) => l.length);
  const byBusy = list => visible(list.sort((a, b) => total(b) - total(a)));
  if (S.pub.filter !== 'all') {
    const c = PUBLIC_CATS.find(q => q.id === S.pub.filter);
    return [[c, byBusy(PUBLIC.filter(r => r.cat === c.id))]];
  // (the "All" view below lists the rooms without a category first)
  }
  return [[null, byBusy(PUBLIC.filter(r => !r.cat))]].concat(PUBLIC_CATS.map(c => [c, byBusy(PUBLIC.filter(r => r.cat === c.id))]))
    .filter(([, l]) => l.length);
}

function drawPublic() {
  // the box first, then the original bar and the box's rounded top over it
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  E.ctx.drawImage(E.img.bar_public, 3, TY);
  hit(18, TY + 1, 95, 14, { id: 'hotelview', onClick: () => {} });
  if (isHover('hotelview')) rect(50, TY + 13, 110, TY + 13, COL.teal);
  hideFullLink('hidefull', 344, TY + 4);
  const ids = S.feat.ids.filter(id => pub(id) && FEATURABLE[id]).slice(0, 3);
  scrollArea('home', 11, BOX_Y, 349, 440, S.pubH || 400, () => {
    let y = BOX_Y + 4;
    if (ids.length) y = drawFeatured(ids, y) + 4;
    const groups = publicGroups(), count = groups.reduce((a, [, l]) => a + l.length, 0);
    const ddY = y;
    const toggle = m => () => { S.pub.show = S.pub.show === m ? 'all' : m; S.pub.open = null; SCROLL.home = 0; };
    // the circle star (only favourites) and, left of it, the EC badge (only Event Creator games): greyed out while
    // off, in colour while pointed at or on
    const sx = CX1 - 19, ex = sx - 22;
    hit(sx - 2, y - 1, 21, 21, { id: 'favfilter', onClick: toggle('fav') });
    hit(ex - 2, y - 1, 21, 21, { id: 'ecfilter', onClick: toggle('ec') });
    spr(S.pub.show === 'fav' || isHover('favfilter') ? 'star_all' : 'star_all_grey', sx, y + 1);
    spr(S.pub.show === 'ec' || isHover('ecfilter') ? 'ec' : 'ec_grey', ex, y);
    y += 27;
    if (S.pub.show === 'ec') {                     // Event Creator games: like guest rooms, a line and then the rooms
      rect(CX0, y, CX1, y, COL.line);
      y += 7;
      text(CX0, y, 'Event Creator Games', COL.black, { bold: true });
      y += 17;
      const ec = S.ecLive ? GUEST.filter(g => g.cat === 'EC').sort((a, b) => b.count - a.count) : [];
      if (!ec.length) {
        ecEmpty(y, 436);                             // the box's bottom: the list doesn't scroll in this view
        S.pubH = 436 - BOX_Y;
      } else {
        ec.forEach(g => { y += ecCard(g, CX0, CX1, y) + 6; });
        S.pubH = y - BOX_Y + 10;
      }
      dropDown('pubcat', CX0, ddY, CX0 + 220, S.pub.filter, pubOptions(), k => { S.pub.filter = k; S.pub.show = 'all'; S.pub.open = null; SCROLL.home = 0; });
      return;
    }
    S.pubPos = {};
    for (const [c, list] of groups) {
      // a faded line between categories, then the category name
      rect(CX0, y, CX1, y, COL.line);
      y += 7;
      const title = S.pub.show === 'fav' ? 'Favourites' : c && c.name;
      if (title) { text(CX0, y, title, COL.black, { bold: true }); y += 17; } else y += 4;
      y = drawGrid(list, y + 6);
    }
    if (!count && S.pub.show === 'fav') {
      rect(CX0, y, CX1, y, COL.line);
      text(CX0, y + 7, 'Favourites', COL.black, { bold: true });
      emptyNote(y + 30, 'No favourite public rooms yet.', 'Open a room and press its star to keep it here.');
      y += 90;
    }
    else if (!count) { emptyNote(y + 10, 'Every room here is full right now.', 'Press "Show Full Rooms" to see them all.'); y += 60; }
    S.pubH = y - BOX_Y + 6;
    // the dropdown last, so its open list lies over the rooms
    dropDown('pubcat', CX0, ddY, CX0 + 220, S.pub.filter, pubOptions(), k => { S.pub.filter = k; S.pub.show = 'all'; S.pub.open = null; SCROLL.home = 0; });
  }, [336, BOX_Y + 2, 437]);
  if (S.pub.scrollTo && S.pubPos && S.pubPos[S.pub.scrollTo] !== undefined) {
    SCROLL.home = Math.max(0, S.pubPos[S.pub.scrollTo] - BOX_Y - 14);
    S.pub.scrollTo = null;
  }
}

// ---- the thumbnail grid, with a room's details opening right under its row ----------------------------------
const PITCH_X = 78, THUMB_TEXT_W = 57;
const HC_FRAME = '#ffcc00';          // HC pictures: a 1px glowing yellow frame instead of the black one

function drawGrid(rooms, y) {
  for (let i = 0; i < rooms.length; i += 4) {
    const row = rooms.slice(i, i + 4);
    let bottom = y + 67;
    row.forEach((r, j) => { bottom = Math.max(bottom, tile(r, CX0 + j * PITCH_X, y)); S.pubPos[r.id] = y; });
    const open = row.find(r => r.id === S.pub.open);
    if (open) {
      const sy = bottom + 10;                      // the pointer starts below the tallest name in the row
      const h = drawStrip(open, CX0 + row.indexOf(open) * PITCH_X, sy);
      y = sy + h + 16;
    } else y = bottom + 14;
  }
  return y;
}

// A word too long for one line breaks with a hyphen between a vowel and a consonant, as near its middle as fits
// (Theatredrome -> Theatre- / drome).
function hyphenate(word, maxW) {
  const V = /[aeiouy]/i;
  let best = null;
  for (let i = 2; i <= word.length - 2; i++) {
    if (!V.test(word[i - 1]) || V.test(word[i]) || tw(word.slice(0, i) + '-', true) > maxW) continue;
    if (best === null || Math.abs(i - word.length / 2) < Math.abs(best - word.length / 2)) best = i;
  }
  return best === null ? null : [word.slice(0, best) + '-', word.slice(best)];
}

function nameLines(name) {
  const maxW = THUMB_TEXT_W + 8;
  let lines = [];
  for (const l of wrap(name, THUMB_TEXT_W, true)) {
    const h = tw(l, true) > maxW && !l.includes(' ') && hyphenate(l, maxW);
    lines.push(...(h || [l]));
  }
  if (lines.length > 3) lines = [lines[0], lines[1], lines.slice(2).join(' ')];   // up to three lines, never wider than the picture
  return lines.map(l => [tw(l, true) <= maxW ? l : fit(l, maxW, true), true]);
}

// One thumbnail: the picture, its people badge top-right, an HC mark top-left, skill plates bottom-left, the name
// under it (never wider than the picture). Returns where its text ends.
function tile(r, x, y) {
  const id = 'tile:' + r.id, open = S.pub.open === r.id, hov = isHover(id);
  if (subRooms(r).length > 1) for (const k of [2, 1]) rrect(x + k * 3, y + k * 3, x + 56 + k * 3, y + 66 + k * 3, 4, COL.row, COL.black);
  blit(originsThumb(r.photo, r.hc ? HC_FRAME : null), x, y);
  if (open) {
    rrect(x - 2, y - 2, x + 58, y + 68, 6, null, COL.teal);
    rrect(x - 1, y - 1, x + 57, y + 67, 6, null, COL.teal);
  } else if (hov) rrect(x - 1, y - 1, x + 57, y + 67, 6, null, COL.teal);
  if (r.hc) spr('hc_mini', x - 4, y - 6);
  badge(x + 60 - badgeW(total(r)), y - 6, total(r), totalCap(r));
  skillPlates(x + 2, y + 51, r.skills);
  let ty = y + 73 + (subRooms(r).length > 1 ? 6 : 0);
  for (const [l, bold] of nameLines(r.name)) { text(x, ty, l, COL.black, { bold, ul: hov || open }); ty += 10; }
  hit(x - 2, y - 6, 66, ty - y + 6, { id, onClick: () => { S.pub.open = open ? null : r.id; } });
  return ty - 2;
}

function notch(cx, y) {                // a little tooth on the details box, pointing at the open thumbnail
  for (let i = 0; i <= 5; i++) {
    const yy = y - 5 + i;
    rect(cx - i, yy, cx - i, yy, COL.black);
    rect(cx + i, yy, cx + i, yy, COL.black);
    if (i > 0) rect(cx - i + 1, yy, cx + i - 1, yy, COL.white);
  }
  rect(cx - 4, y, cx + 4, y, COL.white);
}

// The details box. Its height comes from drawing its contents once without painting (E.dry).
function drawStrip(r, tileX, y0) {
  const x0 = CX0 - 2, x1 = CX1;
  E.dry = true;
  const h = detailBody(r, x0 + 8, x1 - 8, y0 + 8) - y0 + 4;
  E.dry = false;
  rrect(x0 + 1, y0 + 1, x1 + 1, y0 + h + 1, 3, COL.shade);
  rrect(x0, y0, x1, y0 + h, 3, COL.white, COL.black);
  notch(tileX + 28, y0);
  detailBody(r, x0 + 8, x1 - 8, y0 + 8);
  return h;
}

// Title with its skill icons after it, the text, the level each skill needs, then the ways in.
function detailBody(r, x0, x1, y) {
  let hx = x0 + text(x0, y, r.name, COL.black, { bold: true }) + 5;
  if (r.hc) hx += hcPlate(hx, y - 4) + 4;
  for (const k of r.skills || []) hx += skillPlate(hx, y - 4, k, r.levels && r.levels[k]) + 4;   // e.g. Infobus Park [fish 1-29]
  const fav = FAVPUB.includes(r.id), fid = 'pfav:' + r.id, lit = fav || isHover(fid);
  spr(lit ? 'star_on' : 'star_off', x1 - 11, y - 2);
  hit(x1 - 14, y - 4, 16, 15, { id: fid, onClick: () => {
    if (FAVPUB.includes(r.id)) FAVPUB = FAVPUB.filter(id => id !== r.id); else FAVPUB.push(r.id);
    save();
  } });
  y += 13;
  for (const l of wrap(r.desc, x1 - x0).slice(0, 3)) { text(x0, y, l, COL.black); y += 11; }
  y += 4;
  if (r.modes) return modeCards(r, x0, x1, y);
  if (r.rooms) {                                   // one row per room, top to bottom
    for (const s of r.rooms) { publicRow('room:' + r.id + ':' + s.name, x0 - 2, x1, y, s.name, s.count, s.cap); y += 18; }
    return y;
  }
  const main = r.copies ? r.copies[0] : r.count;
  publicRow('room:' + r.id, x0 - 2, x1, y, r.name, main, r.cap);
  y += 18;
  if (r.copies && r.copies.length > 1) y = overflowChips(r.name, r.copies, r.cap, x0, y + 3, null, x1, r.gates);
  return y;
}

// The overflow rooms of a busy room, small and side by side: (01) (02) (03), each with how many are inside (their
// maximum is the main room's, shown on its row); they go on to a new line only if the row is full. An overflow that
// only lets in Habbos with a skill level says so in its pill: 03 (fish 70+); if your level is too low, it tells you
// instead of letting you in.
function overflowChips(name, copies, cap, x0, y, label, x1, gates) {
  x1 = x1 || CX1 - 8;
  const lw = text(x0, y + 4, label || 'Overflow:', COL.dim), left = x0 + lw + 6;
  let cx = left;
  copies.slice(1).forEach((c, i) => {
    const n = String(i + 1).padStart(2, '0'), cid = 'chip:' + name + ':' + n, full = c >= cap;
    const gate = gates && gates[i + 1], need = gate && (PLAYER[gate[0]] || 0) < gate[1];
    const req = gate ? gate[1] + '+)' : '', pw = gate ? 22 + 5 + 14 + 1 + tw(req) + 5 : 22;
    const bw = badgeW(c), cw = pw + 4 + bw;
    if (cx > left && cx + cw > x1) { cx = left; y += 20; }        // no room left on this line
    const hov = isHover(cid) && !full && !need, ink = full || need ? COL.mid : COL.black;
    pill(cx, y, cx + pw - 1, hov ? UI.rowHover : UI.rowPill);
    text(cx + 11, y + 4, n, ink, { ul: hov, center: true });
    if (gate) {                                                    // 03 (fish 70+)
      const k = 'skill_' + gate[0];
      text(cx + 22, y + 4, '(', ink);
      spr(k, cx + 27 + ((14 - sw(k)) >> 1), y + ((16 - sh(k)) >> 1));
      text(cx + 42, y + 4, req, ink);
    }
    badge(cx + pw + 3, y, c, cap);
    const room = name + ' (Overflow ' + n + ')';
    if (need) hit(cx, y, cw, 16, { id: cid, onClick: () => dialog({ kind: 'gated', name: room, skill: gate[0], level: gate[1] }) });
    else if (!full) hit(cx, y, cw, 16, { id: cid, onClick: () => goPublic(room) });
    cx += cw + 6;
  });
  return y + 18;
}

// Battle Ball: two choices side by side. Each card has its picture, name, count, description and its own Go pill
// (coloured like its count); its overflow rooms (if any) sit under the card.
function modeCards(r, x0, x1, y) {
  const n = r.modes.length, gap = 6, cw = Math.floor((x1 - x0 + 2 - gap * (n - 1)) / n);
  const descs = r.modes.map(m => wrap(m.desc || '', cw - 12));
  const h = 75 + Math.max(...descs.map(l => l.length)) * 11 + 26;
  let below = y + h + 5;
  r.modes.forEach((m, i) => {
    const cx = x0 - 2 + i * (cw + gap), cnt = m.copies ? m.copies[0] : m.count, full = cnt >= m.cap;
    const gid = 'mode:' + m.name, hov = isHover(gid) && !full;
    rrect(cx, y, cx + cw - 1, y + h - 1, 8, hov ? UI.rowHover : UI.rowPill);
    blit(originsThumb(m.photo), cx + 4, y + 4);
    const tx = cx + 66;
    text(tx, y + 7, m.tag, COL.black, { bold: true });
    wrap(m.name, cw - 70).slice(0, 2).forEach((l, k) => text(tx, y + 19 + k * 10, l, COL.black));
    badge(tx - 1, y + 41, cnt, m.cap, true);
    descs[i].forEach((l, k) => text(cx + 6, y + 76 + k * 11, l, COL.black));
    if (!full) hit(cx, y, cw, h - 22, { id: gid, onClick: () => goPublic(m.name) });
    goPill(gid + ':go', cx + cw - 61, y + h - 20, () => goPublic(m.name), full, badgeKind(cnt, m.cap));
    if (m.copies && m.copies.length > 1) below = Math.max(below, overflowChips(m.name, m.copies, m.cap, cx + 2, y + h + 5, null, cx + cw - 2) + 2);
  });
  return below;
}

// An original row pill with the people badge inside and the Go pill after it.
function publicRow(id, x0, x1, y, name, cnt, cap) {
  const full = cnt >= cap, bw = badgeW(cnt, cap), pe = x1 - 60 - bw - 4;
  pill(x0, y, pe, UI.rowPill);
  text(x0 + 9, y + 4, fit(name, pe - x0 - 14, false), COL.black);
  badge(pe + 4, y, cnt, cap, true);
  goPill(id + ':go', x1 - 56, y, () => goPublic(name), full, badgeKind(cnt, cap));
}

// ---- Featured: full-art headers, as horizontal cards ------------------------------------------------------------
function miniPlate(x, y, label) {
  const w = tw(label, true) + 22;
  rrect(x, y, x + w, y + 15, 3, COL.gFill, COL.black);
  rect(x + 2, y + 1, x + w - 2, y + 1, COL.gHi);
  rect(x + 2, y + 14, x + w - 2, y + 14, COL.gShade);
  for (const sx of [x + 3, x + w - 5]) rect(sx, y + 6, sx + 1, y + 8, COL.gInk);
  text(x + 11, y + 4, label, COL.gInk, { bold: true });
}

const FEAT_H = 88;

function drawFeatured(ids, y) {
  const n = ids.length, f = S.feat, span = CX1 - CX0 + 1;
  if (f.index >= n) f.index = 0;
  if (f.rotate && n > 1 && !S.dialog && !(E.mouse.in && E.mouse.y >= y && E.mouse.y <= y + FEAT_H + 14)) {
    const now = performance.now();
    if (!f.lastTurn) f.lastTurn = now;
    if (now - f.lastTurn > 6000) { f.index = (f.index + 1) % n; f.lastTurn = now; }
  }
  const cw = n === 1 ? span : span - 58, gap = 6, step = cw + gap;
  const target = Math.min(f.index * step, Math.max(0, n * step - gap - span));
  f.pos += (target - f.pos) * 0.22;
  if (Math.abs(target - f.pos) < 0.6) f.pos = target;
  pushView(CX0, y - 2, CX1, y + FEAT_H + 12, 0, 0);
  ids.forEach((id, i) => featCard(pub(id), FEATURABLE[id], CX0 + i * step - Math.round(f.pos), cw, i, y));
  popView();
  y += FEAT_H + 14;
  if (n > 1) {
    const dx = ((CX0 + CX1) >> 1) - Math.floor((n * 9 - 4) / 2);
    for (let i = 0; i < n; i++) {
      const hid = 'featdot:' + i;
      glyph(dx + i * 9, y, i === f.index ? 'dot' : 'ring', isHover(hid) ? COL.black : COL.teal);
      hit(dx + i * 9 - 2, y - 2, 9, 9, { id: hid, onClick: () => { f.index = i; f.lastTurn = performance.now(); } });
    }
    y += 9;
  }
  return y;
}

function featCard(r, F, x, cw, i, y) {
  const f = S.feat, cid = 'feat:' + r.id, peek = x + cw > CX1 + 1 || x < CX0;
  blit(bannerCanvas(F.banner, F.fx, F.fy, cw - 2, FEAT_H), x, y);
  miniPlate(x + 7, y + 7, 'Featured');
  // the label: the name, its count box, then the normal Go pill (coloured like the count), in line with the count box
  const bw = badgeW(total(r)), nw = tw(r.name, true), full = isFull(r), gid = 'featgo:' + r.id;
  const kind = badgeKind(total(r), totalCap(r));
  const lx0 = x + 7, ly0 = y + FEAT_H - 12, lx1 = Math.min(lx0 + 8 + nw + 8 + bw + 6 + 57 + 3, x + cw - 14), ly1 = y + FEAT_H + 8;
  const gx = lx1 - 3 - 57;
  rrect(lx0 + 1, ly0 + 1, lx1 + 1, ly1 + 1, 3, COL.shade);
  rrect(lx0, ly0, lx1, ly1, 3, COL.white, COL.black);
  text(lx0 + 8, ly0 + 7, fit(r.name, lx1 - lx0 - bw - 82, true), COL.black, { bold: true, ul: isHover(cid) && !peek });
  badge(gx - 6 - bw, ly0 + 3, total(r), totalCap(r));
  hit(x, y, cw, FEAT_H + 11, { id: cid, onClick: () => {
    if (peek) { f.index = i; f.lastTurn = performance.now(); } else goPublic(r.name, isFull(r));    // straight in
  } });
  if (peek) { if (full) pill(gx, ly0 + 3, gx + 56, GO_FILL[kind]); else blit(goCanvas(kind), gx, ly0 + 3); }
  else goPill(gid, gx, ly0 + 3, () => goPublic(r.name), full, kind);
}

// ---- Guest Rooms -------------------------------------------------------------------------------------------
const ROW_X0 = X0 + 6;

// Guest Rooms: the Hotel view bar and one list box, like Public Spaces. At the top the category dropdown and, right of
// it, the original magnifier, key and thumbs-up (greyed out when off, in colour when on or pointed at): Search, Own
// Room(s), Favourites. Under a faded line: the overview (Recommended, then the categories as rows), one category's
// rooms, or what the icon that is on shows. No thumbnails.
const GUEST_DD = [['all', 'All Categories']];                    // + the categories, filled in below (ROOM_CATS)
const GUEST_ICONS = [['search', 'gi_search', 'gi_search_grey'], ['fav', 'star_all', 'star_all_grey']];
const GUEST_BOTTOM = 440;                                          // the list box's inside bottom
const GUEST_DD_X1 = CX0 + 152;                                     // the category dropdown's right end
function drawRooms() {
  if (S.rooms.view === 'edit') return drawRoomForm();
  if (S.rooms.view === 'wings') return drawWingsPage();
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  hotelViewBar();
  const v = S.rooms.view;
  scrollArea('guest', 11, BOX_Y, 349, GUEST_BOTTOM, S.guestH || 300, () => {
    const rowY = BOX_Y + 4;
    guestTopRow(rowY);
    let y = rowY + 27;
    rect(CX0, y, CX1, y, COL.line);
    y += 7;
    y = v === 'search' ? guestSearch(y) : v === 'own' ? guestOwn(y) : v === 'fav' ? guestFav(y)
      : S.rooms.cat === 'all' ? guestOverview(y) : guestCategory(y);
    S.guestH = y - BOX_Y + 6;
    guestDropdown(rowY);                     // last, so an open list lies over the rooms
  }, [336, BOX_Y + 2, GUEST_BOTTOM - 3]);
}

// The Hotel view bar of the Guest Rooms tab, with Hide Full Rooms on its right.
function hotelViewBar() {
  E.ctx.drawImage(E.img.bar_public, 3, TY);
  hit(18, TY + 1, 95, 14, { id: 'hotelview2', onClick: () => {} });
  if (isHover('hotelview2')) rect(50, TY + 13, 110, TY + 13, COL.teal);
  hideFullLink('hidefull2', 344, TY + 4);
}

// The top row: Own Room(s) next to the dropdown, then the magnifier and the circle star.
function guestTopRow(rowY) {
  const v = S.rooms.view;
  GUEST_ICONS.forEach(([k, on, off], i) => {
    const cx = CX1 - 9 - (1 - i) * 22, id = 'gicon:' + k, lit = v === k || isHover(id), sp = lit ? on : off;
    spr(sp, cx - (sw(sp) >> 1), rowY + 10 - (sh(sp) >> 1));
    hit(cx - 10, rowY, 21, 21, { id, onClick: () => {
      S.rooms.view = v === k ? null : k;
      SCROLL.guest = 0;
      E.focus = S.rooms.view === 'search' ? 'search' : null;
      S.dd = null;
    } });
  });
  ownRoomsButton(GUEST_DD_X1 + 6, rowY);
}
function guestDropdown(rowY) {
  dropDown('guestcat', CX0, rowY, GUEST_DD_X1, S.rooms.cat, GUEST_DD,
    k => { S.rooms.cat = k; S.rooms.view = null; S.rooms.open.cat = null; SCROLL.guest = 0; E.focus = null; });
}

// Own Room(s): a button of its own right next to the dropdown, in the same Origins shape with a very slight shadow.
// Off: greyed out (a little less than the icons); on, or pointed at: light with the orange key.
function ownRoomsButton(x, y) {
  const id = 'ownrooms', on = S.rooms.view === 'own' || S.rooms.view === 'edit' || S.rooms.view === 'wings', lit = on || isHover(id), label = 'Own Room(s)';
  const icon = lit ? 'gi_own' : 'gi_own_blue_grey';
  const w = 7 + sw(icon) + 5 + tw(label) + 9, ink = lit ? COL.black : '#474747';
  capBox(x + 1, y + 1, x + w, 20, 'rgba(0, 0, 0, 0.12)', 'rgba(0, 0, 0, 0.12)');
  capBox(x, y, x + w - 1, 20, lit ? COL.panel : '#b9b9b9', ink);
  spr(icon, x + 7, y + 10 - (sh(icon) >> 1));
  text(x + 7 + sw(icon) + 5, y + 7, label, ink);
  hit(x, y, w, 20, { id, onClick: () => { S.rooms.view = S.rooms.view === 'own' ? null : 'own'; S.rooms.wing = null; SCROLL.guest = 0; E.focus = null; } });
}

// A link on the right of a title line, in the Hide Full Rooms style: All Categories, Your Rooms, Return.
function sideLink(id, xRight, y, label, onClick) {
  const w = tw(label);
  text(xRight - w + 1, y, label, isHover(id) ? COL.teal : UI.link, { ul: true });
  hit(xRight - w - 1, y - 2, w + 4, 12, { id, onClick });
}

const roomsWithSpace = list => S.hideFull ? list.filter(r => r.owner === 'you' || r.count < r.cap) : list;
const guestTitle = (y, t) => { text(CX0, y, t, COL.black, { bold: true }); return y + 17; };

// Like the original: Recommended Rooms (three picks, 'Refresh recommendations' shows the next three), then Guest
// Rooms: every category as the original row, green when Habbos are in its rooms and grey when not, 'Open >>>'.
function guestOverview(y) {
  const picks = guestList('top'), n = picks.length;
  text(CX0, y, 'Recommended Rooms', COL.black, { bold: true });
  const rl = 'Refresh', rw = tw(rl);
  text(CX1 - rw + 1, y, rl, isHover('recrefresh') ? COL.teal : UI.link, { ul: true });
  hit(CX1 - rw - 1, y - 2, rw + 4, 12, { id: 'recrefresh', onClick: () => { S.rooms.recAt = ((S.rooms.recAt || 0) + 3) % n; S.rooms.open.rec = null; } });
  y += 17;
  const start = S.rooms.recAt || 0, recs = roomsWithSpace([0, 1, 2].map(i => picks[(start + i) % n]));
  recs.forEach(r => { y += guestRow(r, y, 'rec', CX1 + 1); });
  if (!recs.length) { text(CX0, y + 2, 'Every recommended room is full right now.', COL.mid); y += 18; }
  y += 4;
  rect(CX0, y, CX1, y, COL.line);
  text(CX0, y + 7, 'Guest Rooms', COL.black, { bold: true });
  y += 24;
  for (const [id, name] of ROOM_CATS) {
    const busy = GUEST.some(g => g.cat === id && g.count > 0);
    catRow('gcat:' + id, ROW_X0, y, CX1 + 1, name, busy, () => { S.rooms.cat = id; S.rooms.open.cat = null; SCROLL.guest = 0; });
    y += 18;
  }
  return y;
}

// The original category row, stretched to fit: '+', the name, 'Open >>>'. Green or grey; no hover effect.
function catRow(id, x0, y, x1, name, busy, onClick) {
  const c = busy ? 'green' : 'grey', l = 'catrow_' + c + '_l', m = 'catrow_' + c + '_m', rr = 'catrow_' + c + '_r';
  const lw = sw(l), rw = sw(rr);
  spr(l, x0, y);
  if (!E.dry) E.ctx.drawImage(E.sprites[m], 0, 0, 1, 16, x0 + lw, y, x1 - rw + 1 - (x0 + lw), 16);
  spr(rr, x1 - rw + 1, y);
  text(x0 + lw + 1, y + 4, name, COL.black);
  hit(x0, y, x1 - x0 + 1, 16, { id, onClick });
}

// One category: its rooms, busiest first, with a way back to all categories.
function guestCategory(y) {
  const name = (ROOM_CATS.find(c => c[0] === S.rooms.cat) || [, ''])[1];
  sideLink('gback', CX1, y, 'All Categories', () => { S.rooms.cat = 'all'; SCROLL.guest = 0; });
  y = guestTitle(y, name);
  const rows = roomsWithSpace(guestList(S.rooms.cat));
  rows.forEach(r => { y += guestRow(r, y, 'cat', CX1 + 1); });
  if (!rows.length) { emptyNote(y + 6, 'No rooms with space here.', 'Press "Show Full Rooms" to see full rooms too.'); y += 60; }
  return y;
}

// Search: the magnifier opens this page; the search field and its Search button are its first line. Type, then press
// Search (or Enter); the rooms found are listed as normal rows: guest rooms and Event Creator games, no public spaces.
const ownerName = r => r.owner === 'you' ? ME : r.owner;
function guestSearch(y) {
  const go = () => { S.rooms.query = E.inputs.search.value.trim(); S.rooms.open.search = null; E.focus = null; };
  E.inputs.search.onEnter = go;
  // the field as tall as the category dropdown (20), the Search button on the right at that height too
  const bw = tw('Search', true) + 18, fy = y - 6;
  field('search', CX0, fy, CX1 - bw - 6, E.inputs.search.value, { placeholder: 'Room or Habbo name', h: 20 });
  button('dosearch', CX1 - bw, fy, 'Search', { h: 20, w: bw, onClick: go });
  y = fy + 28;
  const q = (S.rooms.query || '').toLowerCase();
  if (!q) return y;
  const all = roomsWithSpace(GUEST.concat(OWN));
  const byName = all.filter(r => r.name.toLowerCase().includes(q));
  const byOwner = all.filter(r => r.cat !== 'EC' && ownerName(r).toLowerCase().includes(q) && !byName.includes(r));
  // grouped like the original: rooms with the word in their name, then the rooms of each Habbo whose name matches
  const blocks = [];
  if (byName.length) blocks.push(['Rooms called "' + S.rooms.query + '"', byName]);
  for (const o of [...new Set(byOwner.map(ownerName))]) blocks.push(['Rooms owned by ' + o, byOwner.filter(r => ownerName(r) === o)]);
  for (const [title, list] of blocks) {
    y = guestTitle(y, fit(title, CX1 - CX0, true));
    list.forEach(r => { y += guestRow(r, y, 'search', CX1 + 1); });
    y += 6;
  }
  if (!blocks.length) { text(CX0, y, 'No rooms found for "' + S.rooms.query + '".', COL.black); y += 14; }
  return y;
}

// Own Room(s): your rooms. At the top Create Room and Manage Wings; your wings first, as category rows ('+ name ...
// Open >>>', green when Habbos are in its rooms); then the rooms that are in no wing. A wing opens on its own page.
function guestOwn(y) {
  if (S.rooms.wing && WINGS.includes(S.rooms.wing)) return guestWing(y, S.rooms.wing);
  const cw = tw('Create Room', true) + 12, ww = tw('Manage Wings', true) + 12;
  button('create', CX1 - ww - 5 - cw, y - 4, 'Create Room', { small: true, onClick: () => {} });
  button('wings', CX1 - ww, y - 4, 'Manage Wings', { small: true, onClick: openWingsPage });
  y = guestTitle(y, 'Your Rooms') + 3;
  for (const w of WINGS) {
    const busy = OWN.some(r => r.wing === w && r.count > 0);
    catRow('wing:' + w, ROW_X0, y, CX1 + 1, w, busy, () => { S.rooms.wing = w; S.rooms.open.own = null; SCROLL.guest = 0; });
    y += 18;
  }
  if (WINGS.length) y += 4;
  OWN.filter(r => !r.wing || !WINGS.includes(r.wing)).forEach(r => { y += guestRow(r, y, 'own', CX1 + 1); });
  if (!OWN.length) { emptyNote(y + 6, 'No rooms yet.', 'Press "Create Room" to make your first one.'); y += 66; }
  return y;
}

// One wing: its rooms, with a way back to all your rooms.
function guestWing(y, w) {
  sideLink('wingback', CX1, y, 'Your Rooms', () => { S.rooms.wing = null; SCROLL.guest = 0; });
  y = guestTitle(y, w);
  const rooms = OWN.filter(r => r.wing === w);
  rooms.forEach(r => { y += guestRow(r, y, 'own', CX1 + 1); });
  if (!rooms.length) { emptyNote(y + 6, 'This wing is empty.', 'Edit a room to move it into this wing.'); y += 66; }
  return y;
}

// Favourites: your favourite guest rooms, newest first.
function guestFav(y) {
  y = guestTitle(y, 'Favourites');
  const mine = [...FAV].reverse().map(anyRoom).filter(r => r && r.cat !== 'EC');
  const rooms = roomsWithSpace(mine);
  rooms.forEach(r => { y += guestRow(r, y, 'fav', CX1 + 1); });
  if (!rooms.length) {
    if (mine.length) emptyNote(y + 6, 'Your favourite rooms are all full.', 'Press "Show Full Rooms" to see them anyway.');
    else emptyNote(y + 6, 'No favourites yet.', 'Press the star on any guest room and it will wait for you here.');
    y += 66;
  }
  return y;
}

function guestList(cat) {
  if (cat === 'top') return TOP_PICKS.map(([n, c]) => GUEST.find(g => g.name === n && g.cat === c)).filter(Boolean);
  return GUEST.filter(g => g.cat === cat).sort((a, b) => b.count - a.count);
}

// Row height: 18 for the pill, plus the unfolded details when open.
// No Event Creator games: Frank and the note, in the middle of the empty space (y0 to y1), with a link to the bulletin.
function ecEmpty(y0, y1) {
  const a = 'No Event Creator games right now.', b = 'When one starts, it shows up here.';
  const c = 'Check the bulletin for upcoming events', lid = 'bulletin';
  const fw = sw('frank_small_01'), fh = sh('frank_small_01'), textH = 12 + 11 + 9 + 8;
  const bw = fw + 10 + Math.max(tw(a, true), tw(b), tw(c)), bh = Math.max(fh, textH);
  const bx = ((CX0 + CX1 + 1) >> 1) - (bw >> 1), by = y0 + ((y1 - y0 - bh) >> 1) - 20;
  spr('frank_small_01', bx, by + ((bh - fh) >> 1));
  const tx = bx + fw + 10, ty = by + ((bh - textH) >> 1);
  text(tx, ty, a, COL.black, { bold: true });
  text(tx, ty + 12, b, COL.dim);
  text(tx, ty + 32, c, isHover(lid) ? COL.teal : UI.link, { ul: true });                  // a link, like Hide Full Rooms
  hit(tx - 1, ty + 30, tw(c) + 2, 13, { id: lid, onClick: () => {} });
}

// The details that unfold under a guest room, like a public room's: the name in bold, with the star (to favourite it)
// and how many Habbos are inside out of the most on the right; the description; then 'Owner: name', and for your own
// rooms a Modify button on the right. Event Creator games: no star, no owner.
function infoLines(r) { return r.desc ? wrap(r.desc, CX1 + 1 - ROW_X0 - 16).slice(0, 4) : []; }
function infoH(r) { return 8 + 13 + infoLines(r).length * 11 + (r.cat === 'EC' ? 0 : 3 + 16) + 5; }
// An Event Creator game, between a guest room row and a public room's details, without a picture: a grey card with
// the name in bold, its count box and Go pill on the first line, and its description across the card below.
// Nothing unfolds, and EC events can't be favourites.
function ecLines(r, x0, x1) { return r.desc ? wrap(r.desc, x1 - x0 - 18) : []; }
function ecH(r, x0, x1) { return 29 + Math.max(1, ecLines(r, x0, x1).length) * 11; }
function ecCard(r, x0, x1, y) {
  const h = ecH(r, x0, x1), gx = x1 - 61, bw = badgeW(r.count, r.cap), bx = gx - 4 - bw;
  rrect(x0, y, x1, y + h - 1, 8, UI.rowPill);
  goPill('ecgo:' + r.id, gx, y + 4, () => goGuest(r), r.count >= r.cap, badgeKind(r.count, r.cap));
  badge(bx, y + 4, r.count, r.cap, true);
  text(x0 + 9, y + 8, fit(r.name, bx - 6 - x0 - 9, true), COL.black, { bold: true });
  ecLines(r, x0, x1).forEach((l, i) => text(x0 + 9, y + 26 + i * 11, l, COL.black));
  return h;
}
function rowH(r, key) {
  if (r.cat === 'EC' && key !== 'search') return ecH(r, ROW_X0, X1 - 20) + 4;
  return S.rooms.open[key] === r.id ? 18 + infoH(r) + 8 : 18;
}
function listH(rows, key) { return rows.reduce((a, r) => a + rowH(r, key), 0); }

// An original row pill: (lock) name, the count box, then the Go pill. Click the pill to unfold its details.
function guestRow(r, y, key, x1) {
  x1 = x1 || X1 - 20;
  if (r.cat === 'EC' && key !== 'search') return ecCard(r, ROW_X0, x1, y) + 4;
  const bw = badgeW(r.count), x0 = ROW_X0, pe = x1 - 60 - bw - 4, id = 'row:' + key + ':' + r.id, open = S.rooms.open[key] === r.id;
  pill(x0, y, pe, open ? UI.rowHover : UI.rowPill);
  hit(x0, y, pe - x0 + 1, 16, { id, onClick: () => { S.rooms.open[key] = open ? null : r.id; } });
  badge(pe + 4, y, r.count, r.cap);
  const right = pe - 4;
  let tx = x0 + 9;
  if (r.door && r.door !== 'open') {                 // lock <name>: black = doorbell, white = password (locks.png)
    const lk = r.door === 'bell' ? 'lock_bell' : 'lock_pw';
    spr(lk, x0 + 7, y + 5);
    tx = x0 + 7 + sw(lk) + 4;
  }
  text(tx, y + 4, fit(r.name, right - tx - 3), COL.black);
  goPill('rowbtn:' + key + ':' + r.id + ':go', x1 - 56, y, () => goGuest(r), r.count >= r.cap && r.owner !== 'you', badgeKind(r.count, r.cap));
  if (open) drawInfo(r, x0, x1, y + 22, key);
  return rowH(r, key);
}

function drawInfo(r, x0, x1, y, key) {
  const h = infoH(r), own = r.owner === 'you', ec = r.cat === 'EC', tx = x0 + 8;
  rrect(x0 + 1, y + 1, x1 + 1, y + h + 1, 3, COL.shade);
  rrect(x0, y, x1, y + h, 3, COL.white, COL.black);
  notch(x0 + 30, y);
  let yy = y + 8;
  const bw = badgeW(r.count, r.cap), bx = x1 - 7 - bw;
  badge(bx, yy - 4, r.count, r.cap, true);
  let right = x1 - bx + 6;
  if (!ec) {
    const fid = 'gfav:' + key + r.id;
    spr(FAV.has(r.id) ? 'star_on' : 'star_off', bx - 15, yy - 2);
    hit(bx - 18, yy - 4, 17, 15, { id: fid, onClick: () => toggleFav(r.id) });
    right += 16;
  }
  text(tx, yy, fit(r.name, x1 - tx - right, true), COL.black, { bold: true });
  yy += 13;
  for (const l of infoLines(r)) { text(tx, yy, l, COL.black); yy += 11; }
  if (ec) return;
  yy += 3;
  text(tx + text(tx, yy + 4, 'Owner: ', COL.dim), yy + 4, ownerName(r), COL.black);
  if (own) {
    const mw = tw('Modify', true) + 12;
    button('modify:' + key + r.id, x1 - 7 - mw, yy, 'Modify', { small: true, onClick: () => roomPage(r) });
  } else {
    // report: a flag, grey; red when pointed at, and it stays red once the room is reported
    const fid = 'report:' + key + r.id, red = REPORTED.has(r.id) || isHover(fid);
    spr(red ? 'flag_on' : 'flag_off', x1 - 20, yy + 1);
    hit(x1 - 21, yy, 15, 15, { id: fid, onClick: () => { REPORTED.add(r.id); } });
  }
}

// ---- dialogs ----------------------------------------------------------------------------------------------
function dialogWindow(w, h, title) {
  const x0 = Math.floor((NAV_W - w) / 2), y0 = Math.max(4, Math.floor((NAV_H - h) / 2) - 6), x1 = x0 + w - 1, y1 = y0 + h - 1;
  hit(0, 0, NAV_W, NAV_H, { id: 'modal' });
  rrect(x0, y0, x1, y1, 7, COL.frame, COL.black);
  rect(x0 + 5, y0 + 2, x1 - 5, y0 + 2, COL.frameHi);
  rect(x0 + 2, y0 + 5, x0 + 2, y1 - 5, COL.frameHi);
  const tw0 = tw(title, true), tx0 = Math.floor((x0 + x1 - tw0) / 2);
  for (let yy = y0 + 5; yy <= y0 + 17; yy += 2)
    for (let xx = x0 + 9; xx <= x1 - 24; xx += 2)
      if (xx < tx0 - 6 || xx > tx0 + tw0 + 5) rect(xx, yy, xx, yy, '#eeeeee');
  text(tx0, y0 + 7, title, COL.white, { bold: true });
  closeBox('dlg:close', x1 - 19, y0 + 5, closeDialog);
  rrect(x0 + 6, y0 + 23, x1 - 6, y1 - 6, 4, COL.page, COL.black);
  return { x0: x0 + 6, y0: y0 + 23, x1: x1 - 6, y1: y1 - 6 };
}

function msgDialog(title, sprite, head, body) {
  const w = 250, lines = wrap(body, w - 40 - sw(sprite) - 20);
  const h = Math.max(sh(sprite) + 26, 42 + lines.length * 11) + 54;
  const b = dialogWindow(w, h, title);
  spr(sprite, b.x0 + 10, b.y0 + 10);
  const tx = b.x0 + sw(sprite) + 20;
  text(tx, b.y0 + 14, fit(head, b.x1 - tx - 8, true), COL.black, { bold: true });
  lines.forEach((l, i) => text(tx, b.y0 + 28 + i * 11, l, COL.dim));
  button('dlg:ok', b.x1 - 58, b.y1 - 24, 'OK', { w: 48, onClick: closeDialog });
}

const ROOM_CATS = GUEST_CATS.filter(c => c[0] !== 'top');
GUEST_DD.push(...ROOM_CATS);
const DOORS = [['open', 'Open'], ['bell', 'Doorbell'], ['pw', 'Password']];

// The room form (Create Room / Modify), as the original Own Room(s) form: it fills the Guest Rooms box, two pages.
// The bar under the tabs says << Return (back to where you came from); the white box stops above the panel, where
// Cancel, Delete and OK sit; '< Previous 1/2 Next >' at the box's bottom.
const FORM_BOTTOM = 403, FX0 = 30, FX1 = 331;                       // the box's bottom; the form's content edges
E.inputs.rpw2 = { value: '', max: 20 };

function roomPage(r) {
  E.inputs.rname = { value: r ? r.name : '', max: 26 };
  E.inputs.rdesc = { value: r ? r.desc : '', max: 90 };
  E.inputs.rpw = { value: '', max: 20 };
  E.inputs.rpw2 = { value: '', max: 20 };
  E.focus = 'rname';
  S.dd = null;
  S.rooms.form = { id: r ? r.id : null, page: 1, from: S.rooms.view === 'edit' ? 'own' : S.rooms.view, fromWing: S.rooms.wing,
    cat: r ? r.cat : 'Chat', wing: r ? r.wing : (S.rooms.wing || null), cap: r ? r.cap : 25, door: r ? r.door : 'open',
    rejoin: r ? r.rejoin !== false : true, queue: r ? r.queue !== false : true, multi: r ? !!r.multi : false,
    hobba: r ? r.hobba !== false : true, furni: r ? !!r.furni : false, err: '' };
  S.rooms.view = 'edit';
}

function formReturn() {
  const d = S.rooms.form;
  S.rooms.view = d ? d.from : 'own';
  S.rooms.wing = d ? d.fromWing : null;
  E.focus = null; S.dd = null;
}

// The frame of a form page: the box (stopping above the panel, with its shade), the Hotel view bar and the top row, then
// like every Guest Rooms page a faded line and the page's title (Modify Room, Create Room, Manage Wings).
// Returns where the page's content starts.
function formChrome(title, onReturn) {
  const rowY = BOX_Y + 4, y = rowY + 27;
  rrect(10, TY + 17, 351, FORM_BOTTOM, 5, COL.page, COL.black, 'blbr');
  rect(15, FORM_BOTTOM + 1, 346, FORM_BOTTOM + 1, '#9bbcc7');           // the shade under the box, as on the original
  rect(14, FORM_BOTTOM + 1, 14, FORM_BOTTOM + 1, '#9bbcc7');
  rect(16, FORM_BOTTOM + 2, 345, FORM_BOTTOM + 2, '#9bbcc7');
  hotelViewBar();
  guestTopRow(rowY);
  rect(CX0, y, CX1, y, COL.line);
  text(CX0, y + 7, title, COL.black, { bold: true });                 // just the title; Cancel goes back
  return y + 26;
}
// The default button (OK): the normal button with the extra border round it.
function okButton(id, x, y, onClick) {
  const w = tw('OK', true) + 24;
  button(id, x, y, 'OK', { w, onClick });
  rrect(x - 2, y - 2, x + w + 1, y + 17, 3, null, COL.black);
}

function drawRoomForm() {
  const d = S.rooms.form, rowY = BOX_Y + 4;
  const top = formChrome(d.id ? 'Modify Room' : 'Create Room', formReturn);
  const submit = () => {
    const name = E.inputs.rname.value.trim();
    if (!name) { d.page = 1; d.err = 'Your room needs a name.'; E.focus = 'rname'; return; }
    if (d.door === 'pw') {
      const pw = E.inputs.rpw.value, pw2 = E.inputs.rpw2.value;
      if (!pw && !d.id) { d.page = 2; d.err = 'Choose a password.'; E.focus = 'rpw'; return; }
      if (pw !== pw2) { d.page = 2; d.err = 'The passwords are not the same.'; E.focus = 'rpw2'; return; }
    }
    const data = { name, desc: E.inputs.rdesc.value.trim(), cat: d.cat, wing: d.wing, cap: d.cap, door: d.door,
      rejoin: d.rejoin, queue: d.queue, multi: d.multi, hobba: d.hobba, furni: d.furni };
    if (d.id) Object.assign(OWN.find(o => o.id === d.id), data);
    else OWN.push(Object.assign({ id: 'own:' + Date.now(), count: 0, owner: 'you' }, data));
    save();
    formReturn();
  };
  E.inputs.rpw.onEnter = () => { E.focus = 'rpw2'; };
  E.inputs.rpw2.onEnter = submit;
  E.inputs.rname.onEnter = () => { d.page = 2; d.err = ''; E.focus = null; };
  if (d.page === 1) formPage1(d, top); else formPage2(d, top);
  // the pager, as on the original form
  const py = FORM_BOTTOM - 16, cx = (FX0 + FX1) >> 1;
  text(cx, py, d.page + '/2', COL.black, { bold: true, center: true });
  if (d.page === 1) text(cx - 30, py, '< Previous', COL.mid, { bold: true, ul: true, right: true });
  else link('form:prev', cx - 30 - tw('< Previous', true), py, '< Previous', () => { d.page = 1; d.err = ''; }, { bold: true, color: COL.black });
  if (d.page === 2) text(cx + 30, py, 'Next >', COL.mid, { bold: true, ul: true });
  else link('form:next', cx + 30, py, 'Next >', () => {
    if (!E.inputs.rname.value.trim()) { d.err = 'Your room needs a name.'; return; }
    d.page = 2; d.err = ''; E.focus = null; S.dd = null;
  }, { bold: true, color: COL.black });
  // Cancel and Delete (red edge) on the left, OK (the default button, with the extra border) on the right, on the panel
  const by = FORM_BOTTOM + 12;
  const bx = button('form:cancel', 24, by, 'Cancel', { onClick: formReturn });
  if (d.id && d.page === 2) button('form:delete', bx + 8, by, 'Delete', { onClick: () => { S.dialog = { kind: 'confirmDelete', id: d.id, prev: null }; } });
  okButton('form:ok', 337 - tw('OK', true) - 24, by, submit);
  guestDropdown(rowY);                       // last, so its open list lies over the form
}

// A radio button, as on the original form: a round box with a dot when chosen.
const RADIO = ['...###...', '.##...##.', '.#.....#.', '#.......#', '#.......#', '#.......#', '.#.....#.', '.##...##.', '...###...'];
function radio(id, x, y, on, label, onClick) {
  RADIO.forEach((row, j) => {
    const a = row.indexOf('#'), b = row.lastIndexOf('#');
    if (b - a > 1) rect(x + a + 1, y + j, x + b - 1, y + j, COL.white);
    for (let i = 0; i < row.length; i++) if (row[i] === '#') rect(x + i, y + j, x + i, y + j, COL.black);
  });
  if (on) rect(x + 3, y + 3, x + 5, y + 5, COL.black);
  text(x + 14, y + 1, label, COL.black);
  hit(x - 2, y - 2, 17 + tw(label), 13, { id, onClick });
}

// Page 1: the room itself.
function formPage1(d, top) {
  const x = FX0, xr = FX1, mid = (FX0 + FX1) >> 1;
  let y = top;
  const label = (s, lx) => text(lx === undefined ? x : lx, y, s, COL.black, { bold: true });
  label('Room Name');
  y += 12;
  field('rname', x, y, xr, E.inputs.rname.value, { emoji: true, bold: true, placeholder: 'Give your room a name' });
  y += 21;
  if (d.err) { text(x, y - 2, d.err, COL.red); y += 10; }
  label('Room Description');
  y += 12;
  textArea('rdesc', x, y, xr, 38, E.inputs.rdesc.value);
  y += 44;
  label('Category');
  label('Wing', mid + 5);
  y += 12;
  const ddY = y;
  y += 25;
  label('Maximum Visitors');
  y += 12;
  stepper('cap', x, y, d.cap, k => { d.cap = Math.min(50, Math.max(10, d.cap + k * 5)); });
  y += 27;
  tick('rejoin', x + 2, y, d.rejoin, 'Allow users to rejoin this room on login', () => { d.rejoin = !d.rejoin; });
  y += 16;
  tick('queue', x + 2, y, d.queue, 'Allow users to queue', () => { d.queue = !d.queue; });
  y += 16;
  tick('multi', x + 2, y, d.multi, 'Multi-plane walking', () => { d.multi = !d.multi; });
  // dropdowns last, so an open list lies over the fields under it
  dropDown('dd:wing', mid + 5, ddY, xr, d.wing || '', [['', 'No wing']].concat(WINGS.map(w => [w, w])), k => { d.wing = k || null; });
  dropDown('dd:cat', x, ddY, mid - 5, d.cat, ROOM_CATS, k => { d.cat = k; });
}

// Page 2: who can come in and who may not (two columns of the same height), then the rights.
function formPage2(d, top) {
  const x = FX0, xr = FX1, cx = 190, colR = cx - 12;
  let y = top;
  text(x, y, 'Door status', COL.black, { bold: true });
  y += 16;
  for (const [k, label] of [['open', 'Open'], ['bell', 'Doorbell'], ['pw', 'Password protected:']]) {
    radio('door:' + k, x, y, d.door === k, label, () => { d.door = k; d.err = ''; if (k === 'pw') E.focus = 'rpw'; });
    y += 16;
  }
  if (d.door === 'pw') {
    field('rpw', x + 14, y - 2, colR, E.inputs.rpw.value, { masked: true, placeholder: d.id ? 'New password' : 'Password' });
    field('rpw2', x + 14, y + 19, colR, E.inputs.rpw2.value, { masked: true, placeholder: 'Confirm password' });
  }
  // banned users: an empty white list with the original scrollbar, as tall as the door column with both password fields
  text(cx, top, 'Banned Users', COL.black, { bold: true });
  const bt = top + 16, bb = top + 105;
  rect(cx, bt, xr, bb, COL.black);
  rect(cx + 1, bt + 1, xr - 1, bb - 1, COL.white);
  scrollbar('banned', xr - 15, bt + 3, bb - 3, 0, 1, 1);
  y = bb + 6;
  if (d.err) text(x, y, d.err, COL.red);
  y += 12;
  rect(x, y - 4, xr, y - 4, COL.line);
  y += 6;
  const wrapTick = (id, on, label, onClick) => {
    tick(id, x + 2, y, on, '', onClick);
    const lines = wrap(label, xr - x - 21);
    lines.forEach((l, i) => text(x + 21, y + 1 + i * 11, l, COL.black));
    hit(x + 19, y - 2, xr - x - 19, lines.length * 11 + 2, { id: id + ':label', onClick });
    y += lines.length * 11 + 8;
  };
  wrapTick('hobba', d.hobba, 'Player Moderators (called Hobbas) moderate all private rooms by default, you can opt out', () => { d.hobba = !d.hobba; });
  wrapTick('furni', d.furni, 'Let other people move and leave furniture in the room.', () => { d.furni = !d.furni; });
  y += 2;
  const rx = button('rights:reset', x, y, 'Reset', { onClick: () => {} }) + 12;
  wrap('Remove all rights to this room from other users.', xr - rx).forEach((l, i) => text(rx, y + i * 11 + (i ? 0 : 1), l, COL.black));
}

// Manage Wings, as the original window but as a page: your wings (pick one), its name with Create / Delete, Public Wing,
// and the Habbos who can add rooms to it. Changes are kept only when you press OK.
const WING_LIMIT = 2;
function openWingsPage() {
  S.rooms.wingsDraft = { list: WINGS.slice(), meta: clone(WING_META), sel: WINGS[0] || 'new' };
  E.inputs.wingname = { value: WINGS[0] || '', max: 24 };
  E.inputs.wingadd = { value: '', max: 20 };
  S.rooms.view = 'wings';
  S.dd = null; E.focus = null;
}

function drawWingsPage() {
  const w = S.rooms.wingsDraft, x = FX0, xr = FX1, rowY = BOX_Y + 4;
  const back = () => { S.rooms.view = 'own'; S.rooms.wing = null; E.focus = null; S.dd = null; };
  const isWing = w.list.includes(w.sel), meta = isWing ? w.meta[w.sel] : null;
  const pick = k => { w.sel = k; E.inputs.wingname.value = k === 'new' ? '' : k; E.inputs.wingadd.value = ''; E.focus = k === 'new' ? 'wingname' : null; };
  let y = formChrome('Manage Wings', back);
  text(x, y, 'Your Wings', COL.black, { bold: true });
  text(xr, y, 'Wings: ' + w.list.length + '/' + WING_LIMIT, COL.black, { right: true });
  y += 14;
  // the list of wings, then 'Empty Wing' (while there is room for one) and 'Buy a New Wing'
  const lh = 66;
  capBox(x, y, xr, lh, COL.white);
  let ry = y + 4;
  const row = (key, draw, onClick) => {
    if (w.sel === key) rect(x + 3, ry, xr - 3, ry + 13, UI.rowPill);
    draw(ry + 3);
    hit(x + 3, ry, xr - x - 5, 14, { id: 'wrow:' + key, onClick });
    ry += 15;
  };
  for (const name of w.list) {
    const n = OWN.filter(o => o.wing === name).length, pubw = w.meta[name] && w.meta[name].public;
    row(name, ty => {
      const info = n + (n === 1 ? ' room' : ' rooms') + ' - ' + (pubw ? 'Public' : 'Private');
      text(x + 8, ty, fit(name, xr - x - 24 - tw(info), true), COL.black, { bold: true });
      text(xr - 8, ty, info, COL.black, { right: true });
    }, () => pick(name));
  }
  if (w.list.length < WING_LIMIT) row('new', ty => text(x + 8, ty, 'Empty Wing. Give it a name, then press Create.', COL.black), () => pick('new'));
  row('buy', ty => text(x + 8, ty, 'Buy a New Wing (10 Habloons)', COL.black), () => {});
  y += lh + 8;
  // the wing's name: Create (a new one) / Delete (the one picked)
  text(x, y, 'Wing Name', COL.black, { bold: true });
  y += 12;
  const name = E.inputs.wingname.value.trim();
  const canCreate = w.sel === 'new' && name && !w.list.includes(name) && w.list.length < WING_LIMIT;
  const cw = tw('Create', true) + 16, dw = tw('Delete', true) + 16;
  const create = () => {
    if (!canCreate) return;
    w.list.push(name);
    w.meta[name] = { public: false, habbos: [] };
    pick(name);
  };
  E.inputs.wingname.onEnter = create;
  field('wingname', x, y, xr - cw - dw - 12, E.inputs.wingname.value, { emoji: true, fill: COL.white, placeholder: w.sel === 'new' ? 'Name' : '' });
  button('wing:create', xr - dw - 6 - cw, y + 1, 'Create', { dim: !canCreate, onClick: create });
  button('wing:delete', xr - dw, y + 1, 'Delete', { dim: !isWing, onClick: () => {
    w.list = w.list.filter(k => k !== w.sel);
    delete w.meta[w.sel];
    pick(w.list[0] || 'new');
  } });
  y += 23;
  tick('wing:public', x + 2, y, !!(meta && meta.public), 'Public Wing', () => { if (meta) meta.public = !meta.public; });
  y += 18;
  // who may add rooms to the wing
  text(x, y, 'Habbos who can add rooms', COL.black, { bold: true });
  y += 12;
  capBox(x, y, xr, 40, COL.white);
  if (!meta) text(x + 8, y + 6, 'Select a Wing to manage who can add rooms.', COL.black);
  else if (!meta.habbos.length) text(x + 8, y + 6, 'Nobody else can add rooms to this wing yet.', COL.dim);
  else meta.habbos.slice(0, 2).forEach((h, i) => {
    text(x + 8, y + 6 + i * 14, h, COL.black);
    link('wingh:' + h, xr - 8, y + 6 + i * 14, 'Remove', () => { meta.habbos = meta.habbos.filter(k => k !== h); }, { right: true, color: COL.red });
  });
  y += 45;
  const hv = E.inputs.wingadd.value.trim(), canAdd = !!meta && hv && !meta.habbos.includes(hv) && meta.habbos.length < 2;
  const aw = tw('Add Habbo', true) + 16;
  const add = () => { if (canAdd) { meta.habbos.push(hv); E.inputs.wingadd.value = ''; } };
  E.inputs.wingadd.onEnter = add;
  field('wingadd', x, y, xr - aw - 6, E.inputs.wingadd.value, { fill: COL.white, placeholder: meta ? 'Habbo name' : '' });
  button('wing:addhabbo', xr - aw, y + 1, 'Add Habbo', { dim: !canAdd, onClick: add });
  // Cancel, Invitations (0), OK on the panel
  const by = FORM_BOTTOM + 12;
  button('wings:cancel', 24, by, 'Cancel', { onClick: back });
  text(180, by + 4, 'Invitations (0)', COL.black, { bold: true, center: true });
  okButton('wings:ok', 337 - tw('OK', true) - 24, by, () => {
    OWN.forEach(o => { if (o.wing && !w.list.includes(o.wing)) o.wing = null; });
    WINGS = w.list.slice();
    WING_META = w.meta;
    save();
    back();
  });
  guestDropdown(rowY);
}

function drawPwDialog(d) {
  const b = dialogWindow(250, 132, 'Password');
  spr('locked_small', b.x0 + 10, b.y0 + 9);
  text(b.x0 + 30, b.y0 + 12, fit(d.name, 190, true), COL.black, { bold: true });
  text(b.x0 + 30, b.y0 + 24, 'This room needs a password.', COL.dim);
  const go = () => {
    if (!E.inputs.pw.value) { d.err = 'Type the password first.'; return; }
    S.dialog = { kind: 'go', name: d.name };
    E.focus = null;
  };
  E.inputs.pw.onEnter = go;
  field('pw', b.x0 + 10, b.y0 + 40, b.x1 - 10, E.inputs.pw.value, { masked: true, placeholder: 'Password' });
  if (d.err) text(b.x0 + 10, b.y0 + 62, d.err, COL.red);
  button('dlg:cancel', b.x1 - 120, b.y1 - 24, 'Cancel', { w: 56, onClick: closeDialog });
  button('dlg:ok', b.x1 - 58, b.y1 - 24, 'Go', { w: 48, onClick: go });
}

function drawDialog() {
  const d = S.dialog;
  if (!d) return;
  E.regions = [];                       // modal: nothing underneath can be clicked
  S.ddDraw = null;
  if (d.kind === 'go') msgDialog('Hotel Navigator', 'frank_small_02', 'Off to ' + d.name + '!',
    'This is a mock-up, so the door stays shut. In the hotel you would walk straight in.');
  else if (d.kind === 'hotelview') msgDialog('Hotel view', 'navi_gotohotelview_inactive', 'Back to the hotel view',
    'In the hotel this would take you out of the room you are in.');
  else if (d.kind === 'bell') msgDialog('Doorbell', 'locked_pw_small', 'Ding dong!',
    'You rang the doorbell of ' + d.name + '. In the hotel you would wait for the owner to let you in.');
  else if (d.kind === 'full') msgDialog('Room is full', 'frank_small_01', d.name + ' is full.',
    'Try again in a minute, or pick a room with space.');
  else if (d.kind === 'bulletin') msgDialog('Bulletin', 'frank_small_02', 'Upcoming events',
    'In the hotel this would open the bulletin with the Event Creator games coming up.');
  else if (d.kind === 'report') msgDialog('Report Room', 'frank_small_02', 'Thanks for telling us.',
    'A moderator will take a look at ' + d.name + '. (In the mock-up nothing is sent.)');
  else if (d.kind === 'buywing') msgDialog('Buy a New Wing', 'frank_small_02', 'A new wing',
    'In the hotel you could buy another wing here. (In the mock-up nothing is bought.)');
  else if (d.kind === 'rights') msgDialog('Rights', 'frank_small_02', 'Rights removed',
    'Nobody else has rights in this room any more. (In the mock-up nothing changes.)');
  else if (d.kind === 'gated') {
    const skill = d.skill[0].toUpperCase() + d.skill.slice(1);
    msgDialog(skill + ' level ' + d.level, 'locked_pw_small', 'This room is locked.',
      d.name + ' only lets in Habbos with ' + skill + ' level ' + d.level + ' or higher. Your ' + skill + ' level is ' +
      (PLAYER[d.skill] || 0) + '.');
  }
  else if (d.kind === 'pw') drawPwDialog(d);
  else if (d.kind === 'confirmDelete') {
    const r = OWN.find(o => o.id === d.id);
    const b = dialogWindow(250, 110, 'Delete room');
    text(b.x0 + 10, b.y0 + 12, 'Delete ' + fit(r ? r.name : '', 150, true) + '?', COL.black, { bold: true });
    text(b.x0 + 10, b.y0 + 25, 'In the hotel this cannot be undone.', COL.dim);
    button('dlg:cancel', b.x1 - 120, b.y1 - 24, 'Keep it', { w: 56, onClick: () => { S.dialog = d.prev; } });
    button('dlg:ok', b.x1 - 58, b.y1 - 24, 'Delete', { w: 48, onClick: () => {
      OWN = OWN.filter(o => o.id !== d.id);
      if (S.rooms.view === 'edit') { formReturn(); if (S.rooms.view !== 'own' && S.rooms.view !== 'fav') S.rooms.view = 'own'; }
      save(); closeDialog();
    } });
  }
  if (S.ddDraw) S.ddDraw();
}

// ---- the living hotel: counts drift a little, like a real evening -----------------------------------------
function drift() {
  if (!S.living) return;
  const nudge = (v, cap) => Math.min(cap, Math.max(0, v + Math.round((Math.random() - 0.5) * 4)));
  for (const r of PUBLIC) {
    if (r.copies) r.copies = r.copies.map(c => Math.random() < 0.3 ? nudge(c, r.cap) : c);
    else if (r.modes) r.modes.forEach(m => { if (m.copies) m.copies = m.copies.map(c => Math.random() < 0.3 ? nudge(c, m.cap) : c); else if (Math.random() < 0.3) m.count = nudge(m.count, m.cap); });
    else if (r.rooms) r.rooms.forEach(s => { if (Math.random() < 0.3) s.count = nudge(s.count, s.cap); });
    else if (Math.random() < 0.3) r.count = nudge(r.count, r.cap);
  }
  for (const g of GUEST) if (Math.random() < 0.15) g.count = nudge(g.count, g.cap);
}

// ---- window placement on the page -----------------------------------------------------------------------------
let dragWin = null;
function startWindowDrag(e) {
  if (!e || e.clientX === undefined) return;
  const box = document.getElementById('navwin'), st = document.getElementById('stage').getBoundingClientRect();
  const b = box.getBoundingClientRect(), left = b.left - st.left, top = b.top - st.top;
  box.classList.add('placed');
  box.style.left = left + 'px';
  box.style.top = top + 'px';
  dragWin = { x: e.clientX - left, y: e.clientY - top };
}
window.addEventListener('mousemove', e => {
  if (!dragWin) return;
  const box = document.getElementById('navwin');
  box.style.left = (e.clientX - dragWin.x) + 'px';
  box.style.top = Math.max(0, e.clientY - dragWin.y) + 'px';
});
window.addEventListener('mouseup', () => { dragWin = null; });

function setOpen(v) {
  S.shown = v;
  document.getElementById('navwin').style.display = v ? 'block' : 'none';
  document.body.classList.toggle('closed', !v);
}

// ---- main render ----------------------------------------------------------------------------------------------
function render() {
  S.ddDraw = null;
  drawWindow();
  if (S.tab === 'public') drawPublic();
  else drawRooms();
  if (S.ddDraw && !S.dialog) S.ddDraw();
  drawDialog();
}

E.onKey = e => {
  if (e.key === 'Escape' && (S.dd || S.dialog)) { if (S.dd) S.dd = null; else closeDialog(); return true; }
  return false;
};

// ---- page API: the page (zoom, reopening) and the test runner use this -------------------------------------------------
window.NAV = {
  S, E, SCROLL,
  setFeatured(ids) { S.feat.ids = ids.filter(Boolean).slice(0, 3); S.feat.index = 0; S.feat.pos = 0; save(); },
  setRotate(v) { S.feat.rotate = v; S.feat.lastTurn = 0; save(); },
  setLiving(v) { S.living = v; },
  setOpen,
  reset() { localStorage.removeItem(STORE); seed(); S.rooms.wing = null; S.rooms.view = null; S.feat.ids = FEATURED_DEFAULT.slice(); S.pub.open = null; S.pub.show = 'all'; save(); },
  setEC(v) { S.ecLive = v; },
  click(x, y) {
    const r = regionAt(x, y, q => q.onClick || q.onDrag);
    if (r && r.onDown) r.onDown(x, y, {});
    E.focus = r && (r.id || '').startsWith('input:') ? r.id.slice(6) : (S.dialog ? E.focus : null);
    if (r && r.onClick) r.onClick(x - r.x0, y, {});
    return r ? r.id : null;
  },
  type(s) { const f = E.inputs[E.focus]; if (!f) return; f.value += s; if (f.onChange) f.onChange(f.value); },
  key(k) { window.dispatchEvent(new KeyboardEvent('keydown', { key: k })); },
  wheel(x, y, d) { const r = regionAt(x, y, q => q.scroll); if (r) scrollBy(r.scroll, d, r.max); },
  hover(x, y) { E.mouse = { x, y, in: true }; },
  publicRooms: () => PUBLIC,
  featurable: FEATURABLE,
};

async function runSteps(steps) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (const st of steps.split(';').filter(Boolean)) {
    const [op, arg] = [st[0], st.slice(2)];
    const n = arg.split(',').map(Number);
    if (op === 'c') NAV.click(n[0], n[1]);
    else if (op === 't') NAV.type(decodeURIComponent(arg));
    else if (op === 'k') NAV.key(arg);
    else if (op === 'w') NAV.wheel(n[0], n[1], n[2]);
    else if (op === 'h') NAV.hover(n[0], n[1]);
    else if (op === 'p') await wait(n[0]);
    else if (op === 'F') NAV.setFeatured(arg.split(','));
    else if (op === 'E') S.ecLive = arg !== '0';
    else if (op === 'O') openPublicInline(arg);
    else if (op === 'S') { const [id, ...sk] = arg.split(','); const r = pub(id); r.skills = sk; r.levels = Object.fromEntries(sk.map(k => [k, '1-99'])); }   // test only
    else if (op === 'D') {                // a real mouse drag through the page's event handlers
      const cv = document.getElementById('nav'), b = cv.getBoundingClientRect();
      const cx = b.left + (n[0] + 0.5) * b.width / NAV_W, cy = y => b.top + (y + 0.5) * b.height / NAV_H;
      const fire = (t, el, y) => el.dispatchEvent(new MouseEvent(t, { clientX: cx, clientY: cy(y), button: 0, bubbles: true }));
      fire('mousemove', cv, n[1]); fire('mousedown', cv, n[1]);
      for (let k = 1; k <= 4; k++) fire('mousemove', window, n[1] + n[2] * k / 4);
      fire('mouseup', window, n[1] + n[2]);
    }
    E.redraw();
    await wait(120);
    E.redraw();
  }
  document.body.dataset.done = '1';
}

async function boot() {
  restore();
  const photoKeys = await fetch('assets/photos9.json').then(r => r.json());
  await loadAssets([], [...new Set(Object.values(FEATURABLE).map(f => f.banner))]);
  await Promise.all(['bar_public', 'boxtop'].map(n => loadImage('assets/' + n + '.png').then(im => { E.img[n] = im; })));
  await Promise.all(photoKeys.map(k => loadImage('assets/photos9/' + k + '.png').then(im => { E.photos[k] = im; })));
  attach(document.getElementById('nav'), render);
  setInterval(drift, 3500);
  if (window.onNavReady) window.onNavReady(NAV);
  const m = location.hash.match(/steps=([^&]*)/);
  if (m) { S.living = false; setTimeout(() => { E.redraw(); runSteps(m[1]); }, 300); }
}
boot().catch(reportError);
