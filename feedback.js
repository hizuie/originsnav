'use strict';
// The feedback version: "With feedback" on the demo page switches it on (NAV.setFeedback). The posted version in
// app.js is left exactly as it was: every function below takes over only while S.fb is on.
//
// What the community feedback changed (see README.md):
// - Rows: the count sits inside the Go pill ("22/25 Go"), no person icon, and a room's details don't repeat it.
// - Guest room details show the original navigator's door picture (open, doorbell, password) again.
// - Own Room(s) has the Room-O-Matic again (half size, left of Create Room), and Create Room opens the
//   Room-O-Matic form. While in Own Room(s) the category dropdown is greyed out; a click on it goes to the overview.
// - Banned Users has a + to ban a Habbo by name (and Remove to let them back in).
// - Search: while it is on, the search bar takes the category dropdown's place; it searches every guest room (all
//   categories, quests and events, rooms by owner name), not only the category that was picked.
// - Event Creator games moved from Public Spaces to Guest Rooms: Quests and EC Events are two blocks side by side above
//   the categories (public and player-owned rooms
//   stay apart).
// - Public Spaces: the dropdown sits above Featured, Featured is lower, tiles or a list (rows like today's
//   navigator), a "+3" on rooms with more rooms behind them, and rooms that look different (Gamehall, Hallway) get
//   a picture card each, like Battle Ball.

S.fb = false;
S.pub.view = 'tiles';                    // Public Spaces: 'tiles' (pictures) or 'list' (rows)
E.inputs.banname = { value: '', max: 20 };
const FB_STORE = 'habbo-navigator-fb-v1';
try { S.pub.view = (JSON.parse(localStorage.getItem(FB_STORE) || '{}').view) === 'list' ? 'list' : 'tiles'; } catch (e) { /* fine */ }
function fbSave() { try { localStorage.setItem(FB_STORE, JSON.stringify({ view: S.pub.view })); } catch (e) { /* fine */ } }

const V1 = {};
function fbOverride(name, fn) {
  V1[name] = window[name];
  window[name] = function (...a) { return S.fb ? fn.apply(this, a) : V1[name].apply(this, a); };
}

// ---- the count and Go in one pill ----------------------------------------------------------------------------------
// The pill takes the count box's colour, the count is in its light digits, then Go (the original Go pill, at the
// right end) or Open or Full. x1 is the pill's right end; opt.w a width for the whole list, so the pills line up.
const CP_GAP = 8;                                       // between the count and the word after it
function cpLabelX(x1, label) { return label === 'Go' || label === 'Full' ? x1 - 25 : x1 - 13 - tw(label); }
function pillWidth(num, label) { return (25 + (label === 'Open' ? tw(label) - 12 : 0)) + CP_GAP + tw(num) + 6; }
function countPill(id, x1, y, cnt, cap, opt) {
  opt = opt || {};
  const kind = badgeKind(cnt, cap), num = cnt + '/' + cap, label = opt.full ? 'Full' : opt.label || 'Go';
  const w = Math.max(opt.w || 0, pillWidth(num, label)), x0 = x1 - w + 1, lx = cpLabelX(x1, label);
  pill(x0, y, x1, GO_FILL[kind]);
  if (label === 'Go') blit(goCanvas(kind), x1 - 56, y);           // the original Go pill, exactly
  else {
    text(lx, y + 4, label, goInk(kind), { ul: label !== 'Full' });
    if (label !== 'Full') glyph(x1 - 9, y + 4, 'goarrow', COL.page);
  }
  text(lx - CP_GAP, y + 4, num, BADGE_DIGITS[kind], { right: true });
  if (opt.full || !opt.onClick) return w;
  if (isHover(id)) rect(lx - 1, y + 13, lx + tw(label) - 2, y + 13, goInk(kind));   // a second underline while pointed at
  hit(x0, y, w, 16, { id, onClick: opt.onClick });
  return w;
}

// A light plate with a short label ("+3"), right-aligned at xr: the same plate as the skill icons.
function numPlate(xr, y, label) {
  const w = Math.max(18, tw(label) + 9), x = xr - w + 1, im = E.sprites.skill_plate;
  if (!E.dry) {
    E.ctx.drawImage(im, 0, 0, 9, 14, x, y, 9, 14);
    for (let i = 0; i < w - 18; i++) E.ctx.drawImage(im, 8, 0, 1, 14, x + 9 + i, y, 1, 14);
    E.ctx.drawImage(im, 9, 0, 9, 14, x + w - 9, y, 9, 14);
  }
  text(x + ((w - tw(label)) >> 1) + 1, y + 4, label, COL.black);
  return w;
}
const moreRooms = r => subRooms(r).length - 1;

// ---- Public Spaces ---------------------------------------------------------------------------------------------------
// The dropdown first (with tiles / list and the favourites star on its right), then Featured, then the rooms.
// The two icons are one family: the same 11x11 box, three rows of 3px with 1px between, so they line up exactly.
// Tiles: three squares a row; list: a square and a line.
const T3 = '###.###.###', L3 = '###.#######', B11 = '...........';
GLYPHS.v_tiles = [T3, T3, T3, B11, T3, T3, T3, B11, T3, T3, T3];
GLYPHS.v_list = [L3, L3, L3, B11, L3, L3, L3, B11, L3, L3, L3];

function viewToggle(id, x, y, g, on, onClick) {
  glyph(x, y, g, on ? COL.black : isHover(id) ? COL.teal : COL.mid);
  hit(x - 2, y - 4, 15, 19, { id, onClick });
}

function fbDrawPublic() {
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  E.ctx.drawImage(E.img.bar_public, 3, TY);
  hit(18, TY + 1, 95, 14, { id: 'hotelview', onClick: () => {} });
  if (isHover('hotelview')) rect(50, TY + 13, 110, TY + 13, COL.teal);
  hideFullLink('hidefull', 344, TY + 4);
  const ids = S.feat.ids.filter(id => pub(id) && FEATURABLE[id]).slice(0, 3);
  scrollArea('home', 11, BOX_Y, 349, 440, S.pubH || 400, () => {
    let y = BOX_Y + 4;
    const ddY = y, sx = CX1 - 19;
    hit(sx - 2, y - 1, 21, 21, { id: 'favfilter', onClick: () => { S.pub.show = S.pub.show === 'fav' ? 'all' : 'fav'; S.pub.open = null; SCROLL.home = 0; } });
    spr(S.pub.show === 'fav' || isHover('favfilter') ? 'star_all' : 'star_all_grey', sx, y + 1);
    const setView = v => () => { if (S.pub.view !== v) { S.pub.view = v; S.pub.scrollTo = S.pub.open; fbSave(); } };
    viewToggle('view:list', sx - 19, y + 4, 'v_list', S.pub.view === 'list', setView('list'));
    viewToggle('view:tiles', sx - 35, y + 4, 'v_tiles', S.pub.view === 'tiles', setView('tiles'));
    y += 27;
    if (ids.length) y = fbDrawFeatured(ids, y) + 4;
    const groups = publicGroups(), count = groups.reduce((a, [, l]) => a + l.length, 0), list = S.pub.view === 'list';
    const pw = list ? Math.max(pillWidth('88/88', 'Go'), ...groups.flatMap(([, l]) => l.map(pubPillWidth))) : 0;
    S.pubPos = {};
    for (const [c, rooms] of groups) {
      rect(CX0, y, CX1, y, COL.line);
      y += 7;
      const title = S.pub.show === 'fav' ? 'Favourites' : c && c.name;
      if (title) { text(CX0, y, title, COL.black, { bold: true }); y += 17; } else y += 4;
      if (list) {
        y += 1;
        for (const r of rooms) {
          S.pubPos[r.id] = y;
          y = pubRow(r, y, { open: S.pub.open === r.id, toggle: () => { S.pub.open = S.pub.open === r.id ? null : r.id; }, idp: 'prow:', pw });
        }
        y += 8;
      } else y = drawGrid(rooms, y + 6);
    }
    if (!count && S.pub.show === 'fav') {
      rect(CX0, y, CX1, y, COL.line);
      text(CX0, y + 7, 'Favourites', COL.black, { bold: true });
      emptyNote(y + 30, 'No favourite public rooms yet.', 'Open a room and press its star to keep it here.');
      y += 90;
    } else if (!count) { emptyNote(y + 10, 'Every room here is full right now.', 'Press "Show Full Rooms" to see them all.'); y += 60; }
    S.pubH = y - BOX_Y + 6;
    dropDown('pubcat', CX0, ddY, CX0 + 220, S.pub.filter, pubOptions(), k => { S.pub.filter = k; S.pub.show = 'all'; S.pub.open = null; SCROLL.home = 0; });
  }, [336, BOX_Y + 2, 437]);
  if (S.pub.scrollTo && S.pubPos && S.pubPos[S.pub.scrollTo] !== undefined) {
    // a list row: one row (or its category's title) stays visible above it
    SCROLL.home = Math.max(0, S.pubPos[S.pub.scrollTo] - BOX_Y - (S.pub.view === 'list' ? 22 : 14));
    S.pub.scrollTo = null;
  }
}

// ---- the list: one row per place, like today's navigator, with the details unfolding under it --------------------------
// A place with more rooms in it (Battle Ball, Gamehall, Hallway) shows how many Habbos are in all of them and "Open";
// a room with overflow rooms shows its main room's Go and "+3" for the overflow rooms.
const isMulti = r => !!(r.modes || r.rooms);
const rowCount = r => isMulti(r) ? total(r) : r.copies ? r.copies[0] : r.count;
const rowCap = r => isMulti(r) ? totalCap(r) : r.cap;
const pubPillWidth = r => pillWidth(rowCount(r) + '/' + rowCap(r), isMulti(r) ? 'Open' : 'Go');

function pubRow(r, y, ctx) {
  const x0 = ROW_X0, x1 = CX1 + 1, multi = isMulti(r), cnt = rowCount(r), cap = rowCap(r);
  const pw = Math.max(ctx.pw || 0, pubPillWidth(r)), pe = x1 - pw - 4, id = ctx.idp + r.id;
  pill(x0, y, pe, ctx.open ? UI.rowHover : UI.rowPill);
  hit(x0, y, pe - x0 + 1, 16, { id, onClick: ctx.toggle });
  let tx = x0 + 9;
  if (r.hc) { spr('hc_small', x0 + 6, y + 3); tx = x0 + 6 + sw('hc_small') + 4; }
  // after the name: the skill plates, then +3 for the rooms behind it
  const more = moreRooms(r), plates = (r.skills || []).length * 19 + (more ? Math.max(18, tw('+' + more) + 9) + 1 : 0);
  const nw = text(tx, y + 4, fit(r.name, pe - 6 - tx - plates - (plates ? 4 : 0)), COL.black);
  let px = tx + nw + 3;
  for (const k of r.skills || []) { skillPlates(px, y + 1, [k]); px += 19; }
  if (more) numPlate(px + Math.max(18, tw('+' + more) + 9) - 1, y + 1, '+' + more);
  if (multi) countPill(id + ':open', x1, y, cnt, cap, { label: 'Open', w: pw, onClick: ctx.toggle });
  else countPill(id + ':go', x1, y, cnt, cap, { w: pw, full: cnt >= cap, onClick: () => goPublic(r.name) });
  y += 18;
  if (ctx.open) y += pubRowDetails(r, x0, x1, y + 4) + 12;
  return y;
}

// The details under a row: the room's picture on the left (as today's navigator shows it), the name with its marks
// and the star, the description; then the overflow rooms, Battle Ball's two cards or the picture cards.
function pubRowDetails(r, x0, x1, y0) {
  E.dry = true;
  const h = fbDetailBody(r, x0 + 8, x1 - 8, y0 + 8, { pic: true, noMain: true }) - y0 + 4;
  E.dry = false;
  rrect(x0 + 1, y0 + 1, x1 + 1, y0 + h + 1, 3, COL.shade);
  rrect(x0, y0, x1, y0 + h, 3, COL.white, COL.black);
  notch(x0 + 30, y0);
  fbDetailBody(r, x0 + 8, x1 - 8, y0 + 8, { pic: true, noMain: true });
  return h;
}

// ---- tiles: as posted, plus "+3" on the picture when there are more rooms behind it ------------------------------------
function fbTile(r, x, y) {
  const end = V1.tile(r, x, y), more = moreRooms(r);
  if (more) numPlate(x + 54, y + 51, '+' + more);
  return end;
}

// The details of a place: the title with its marks and the star, the text, then the ways in.
// opt.pic: the room's picture on the left (the list); opt.noMain: the row above already has the main room's Go.
function fbDetailBody(r, x0, x1, y, opt) {
  opt = opt || {};
  const top = y, tx = opt.pic ? x0 + 64 : x0;
  if (opt.pic) blit(originsThumb(r.photo, r.hc ? HC_FRAME : null), x0 - 2, y - 2);
  let hx = tx + text(tx, y, fit(r.name, x1 - tx - 20, true), COL.black, { bold: true }) + 5;
  if (r.hc) hx += hcPlate(hx, y - 4) + 4;
  for (const k of r.skills || []) hx += skillPlate(hx, y - 4, k, r.levels && r.levels[k]) + 4;
  const fav = FAVPUB.includes(r.id), fid = 'pfav:' + r.id, lit = fav || isHover(fid);
  spr(lit ? 'star_on' : 'star_off', x1 - 11, y - 2);
  hit(x1 - 14, y - 4, 16, 15, { id: fid, onClick: () => {
    if (FAVPUB.includes(r.id)) FAVPUB = FAVPUB.filter(id => id !== r.id); else FAVPUB.push(r.id);
    save();
  } });
  y += 13;
  for (const l of wrap(r.desc, x1 - tx).slice(0, opt.pic ? 4 : 3)) { text(tx, y, l, COL.black); y += 11; }
  y += 4;
  const copies = r.copies && r.copies.length > 1;
  if (opt.pic) {                                      // under the picture: 6px to the box's edge, or 7 to what follows
    if (!r.modes && !r.rooms && !copies && opt.noMain) return Math.max(y, top + 66);
    y = Math.max(y, top + 71);
  }
  if (r.modes) return fbModeCards(r, x0, x1, y);
  if (r.rooms) return fbRoomCards(r, x0, x1, y);
  if (!opt.noMain) {
    publicRow('room:' + r.id, x0 - 2, x1, y, r.name, r.copies ? r.copies[0] : r.count, r.cap);
    y += 18;
  }
  if (copies) y = overflowChips(r.name, r.copies, r.cap, x0, y + (opt.noMain ? 0 : 3), null, x1, r.gates);
  return y;
}

function fbPublicRow(id, x0, x1, y, name, cnt, cap) {
  const pw = pillWidth(cnt + '/' + cap, 'Go'), pe = x1 - pw - 4;
  pill(x0, y, pe, UI.rowPill);
  text(x0 + 9, y + 4, fit(name, pe - x0 - 14, false), COL.black);
  countPill(id + ':go', x1, y, cnt, cap, { full: cnt >= cap, onClick: () => goPublic(name) });
}

// Battle Ball: the two cards as posted, but the count lives in the Go pill, next to the picture.
function fbModeCards(r, x0, x1, y) {
  const n = r.modes.length, gap = 6, cw = Math.floor((x1 - x0 + 2 - gap * (n - 1)) / n);
  const descs = r.modes.map(m => wrap(m.desc || '', cw - 12));
  const h = 75 + Math.max(...descs.map(l => l.length)) * 11 + 4;
  let below = y + h + 5;
  r.modes.forEach((m, i) => {
    const cx = x0 - 2 + i * (cw + gap), cnt = m.copies ? m.copies[0] : m.count, full = cnt >= m.cap;
    const gid = 'mode:' + m.name, hov = (isHover(gid) || isHover(gid + ':go')) && !full;
    rrect(cx, y, cx + cw - 1, y + h - 1, 8, hov ? UI.rowHover : UI.rowPill);
    blit(originsThumb(m.photo), cx + 4, y + 4);
    const tx = cx + 66;
    text(tx, y + 7, m.tag, COL.black, { bold: true });
    wrap(m.name, cw - 70).slice(0, 2).forEach((l, k) => text(tx, y + 19 + k * 10, l, COL.black));
    descs[i].forEach((l, k) => text(cx + 6, y + 76 + k * 11, l, COL.black));
    if (!full) hit(cx, y, cw, h, { id: gid, onClick: () => goPublic(m.name) });
    countPill(gid + ':go', cx + cw - 5, y + 55, cnt, m.cap, { full, onClick: () => goPublic(m.name) });
    if (m.copies && m.copies.length > 1) below = Math.max(below, overflowChips(m.name, m.copies, m.cap, cx + 2, y + h + 5, null, cx + cw - 2) + 2);
  });
  return below;
}

// Rooms that look different (the Gamehall's games, the two Hallways): a card each with its own picture, like Battle
// Ball, two side by side. Battleships, Chess and Tic Tac Toe have no picture yet, so they show Origins' own "?".
const FB_SUB_PHOTOS = { 'Gamehall Lobby': 'gamehall', Poker: 'poker', Hallway: 'hallway1', 'Hallway II': 'hallway2' };
function fbRoomCards(r, x0, x1, y) {
  const gap = 6, cw = Math.floor((x1 - x0 + 2 - gap) / 2), h = 75;
  r.rooms.forEach((s, i) => {
    const cx = x0 - 2 + (i % 2) * (cw + gap), cy = y + Math.floor(i / 2) * (h + gap), full = s.count >= s.cap;
    const gid = 'sub:' + r.id + ':' + s.name, hov = (isHover(gid) || isHover(gid + ':go')) && !full;
    rrect(cx, cy, cx + cw - 1, cy + h - 1, 8, hov ? UI.rowHover : UI.rowPill);
    blit(originsThumb(FB_SUB_PHOTOS[s.name] || null), cx + 4, cy + 4);
    wrap(s.name, cw - 72, true).slice(0, 3).forEach((l, k) => text(cx + 66, cy + 7 + k * 11, l, COL.black, { bold: true }));
    if (!full) hit(cx, cy, cw, h, { id: gid, onClick: () => goPublic(s.name) });
    countPill(gid + ':go', cx + cw - 5, cy + 55, s.count, s.cap, { full, onClick: () => goPublic(s.name) });
  });
  return y + Math.ceil(r.rooms.length / 2) * (h + gap) - gap + 5;
}

// ---- Featured: lower, with the count in the Go pill ---------------------------------------------------------------------
const FB_FEAT_H = 70;
function fbDrawFeatured(ids, y) {
  const n = ids.length, f = S.feat, span = CX1 - CX0 + 1;
  if (f.index >= n) f.index = 0;
  if (f.rotate && n > 1 && !S.dialog && !(E.mouse.in && E.mouse.y >= y && E.mouse.y <= y + FB_FEAT_H + 14)) {
    const now = performance.now();
    if (!f.lastTurn) f.lastTurn = now;
    if (now - f.lastTurn > 6000) { f.index = (f.index + 1) % n; f.lastTurn = now; }
  }
  const cw = n === 1 ? span : span - 58, gap = 6, step = cw + gap;
  const target = Math.min(f.index * step, Math.max(0, n * step - gap - span));
  f.pos += (target - f.pos) * 0.22;
  if (Math.abs(target - f.pos) < 0.6) f.pos = target;
  pushView(CX0, y - 2, CX1, y + FB_FEAT_H + 12, 0, 0);
  ids.forEach((id, i) => fbFeatCard(pub(id), FEATURABLE[id], CX0 + i * step - Math.round(f.pos), cw, i, y));
  popView();
  y += FB_FEAT_H + 14;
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

function fbFeatCard(r, F, x, cw, i, y) {
  const f = S.feat, cid = 'feat:' + r.id, peek = x + cw > CX1 + 1 || x < CX0;
  blit(bannerCanvas(F.banner, F.fx, F.fy, cw - 2, FB_FEAT_H), x, y);
  miniPlate(x + 7, y + 7, 'Featured');
  const cnt = total(r), cap = totalCap(r), full = isFull(r), pw = pillWidth(cnt + '/' + cap, 'Go'), nw = tw(r.name, true);
  const lx0 = x + 7, ly0 = y + FB_FEAT_H - 12, lx1 = Math.min(lx0 + 8 + nw + 8 + pw + 3, x + cw - 14), ly1 = y + FB_FEAT_H + 8;
  rrect(lx0 + 1, ly0 + 1, lx1 + 1, ly1 + 1, 3, COL.shade);
  rrect(lx0, ly0, lx1, ly1, 3, COL.white, COL.black);
  text(lx0 + 8, ly0 + 7, fit(r.name, lx1 - lx0 - pw - 19, true), COL.black, { bold: true, ul: isHover(cid) && !peek });
  hit(x, y, cw, FB_FEAT_H + 11, { id: cid, onClick: () => {
    if (peek) { f.index = i; f.lastTurn = performance.now(); } else goPublic(r.name, full);
  } });
  countPill('featgo:' + r.id, lx1 - 3, ly0 + 3, cnt, cap, { full, onClick: peek ? null : () => goPublic(r.name) });
}

// ---- Guest Rooms ---------------------------------------------------------------------------------------------------------
// Quests (quest rooms, Bare Town Square as the example) and EC Events (the Event Creator games on right now): two
// categories of their own, shown as two blocks side by side above the other categories.
const FB_GUEST_DD = [['all', 'All Categories'], ['QUEST', 'Quests'], ['EC', 'EC Events']].concat(ROOM_CATS);
const catName = id => (FB_GUEST_DD.find(c => c[0] === id) || [, ''])[1];
const QUEST_ROOMS = [{ id: 'quest:0', cat: 'QUEST', name: 'Bare Town Square', owner: 'Frostmere', desc: '', count: 34, cap: 50, door: 'open' }];
const ecGames = () => S.ecLive ? GUEST.filter(g => g.cat === 'EC') : [];
const byCount = list => list.slice().sort((a, b) => b.count - a.count);
const blockRooms = cat => byCount(cat === 'QUEST' ? QUEST_ROOMS : ecGames());
setInterval(() => {                                         // the quest rooms live like the other rooms
  if (!S.living) return;
  for (const q of QUEST_ROOMS) if (Math.random() < 0.15) q.count = Math.min(q.cap, Math.max(0, q.count + Math.round((Math.random() - 0.5) * 4)));
}, 3500);

function fbGuestDropdown(rowY) {
  if (S.rooms.view === 'search') return searchBar(rowY);
  if (['own', 'edit', 'wings'].includes(S.rooms.view)) return ownDropdown(rowY);
  dropDown('guestcat', CX0, rowY, GUEST_DD_X1, S.rooms.cat, FB_GUEST_DD,
    k => { S.rooms.cat = k; S.rooms.view = null; S.rooms.open.cat = null; SCROLL.guest = 0; E.focus = null; });
}

// In Own Room(s) (and its room form and Manage Wings) the dropdown is greyed out, like the Own Room(s) button when it
// is off, and says All Categories. Pointed at, it lights up; a click leaves Own Room(s) for the categories overview
// with the dropdown open.
GLYPHS.dd_arrow = ['#########', '.#######.', '..#####..', '...###...', '....#....'];
function ownDropdown(rowY) {
  const id = 'guestcat', x0 = CX0, x1 = GUEST_DD_X1, lit = isHover(id), ink = lit ? COL.black : '#474747';
  capBox(x0, rowY, x1, 20, lit ? null : '#b9b9b9', ink);
  for (let y = rowY + 3; y <= rowY + 17; y += 2) rect(x1 - 17, y, x1 - 17, y, ink);
  glyph(x1 - 13, rowY + 8, 'dd_arrow', ink);
  text(x0 + 8, rowY + 7, 'All Categories', ink);
  hit(x0, rowY, x1 - x0 + 1, 20, { id, onClick: () => {
    Object.assign(S.rooms, { view: null, wing: null, cat: 'all' });
    S.rooms.open.cat = null; SCROLL.guest = 0; E.focus = null;
    S.dd = id;                                             // the overview, with the dropdown open
  } });
}

// While Search is on, the search bar takes the dropdown's place, in the dropdown's shape: the field, then behind the
// dotted line a magnifier (where the dropdown has its arrow) that searches, like Enter does.
GLYPHS.mag = ['.###....', '#...#...', '#...#...', '#...#...', '.####...', '....##..', '.....##.', '......##'];
function searchBar(rowY) {
  const x0 = CX0, x1 = GUEST_DD_X1, h = 20, ty = rowY + 7, tx = x0 + 8, right = x1 - 21;
  const go = () => { S.rooms.query = E.inputs.search.value.trim(); S.rooms.open.search = null; E.focus = null; SCROLL.guest = 0; };
  E.inputs.search.onEnter = go;
  capBox(x0, rowY, x1, h, null);
  dotsV(x1 - 17, rowY + 3, rowY + 17);
  glyph(x1 - 12, rowY + 6, 'mag', isHover('dosearch') ? COL.teal : COL.black);
  hit(x1 - 16, rowY, 17, h, { id: 'dosearch', onClick: go });
  const v = E.inputs.search.value, focused = E.focus === 'search', off = Math.max(0, tw(v) + 2 - (right - tx));
  pushView(x0 + 4, rowY + 1, right, rowY + h - 2, 0, 0);       // a long name slides left, so the end stays in view
  const w = v ? text(tx - off, ty, v, COL.black) : 0;
  if (!v && !focused) text(tx, ty, 'Room or Habbo name', COL.mid);
  if (focused && E.caretOn) rect(tx - off + w, ty - 1, tx - off + w, ty + 9, COL.black);
  popView();
  hit(x0, rowY, x1 - 16 - x0, h, { id: 'input:search', cursor: 'text', onClick: () => { E.focus = 'search'; } });
}

// As posted, except that opening Search sets the dropdown back to All Categories: search covers every category.
function fbGuestTopRow(rowY) {
  const v = S.rooms.view;
  GUEST_ICONS.forEach(([k, on, off], i) => {
    const cx = CX1 - 9 - (1 - i) * 22, id = 'gicon:' + k, lit = v === k || isHover(id), sp = lit ? on : off;
    spr(sp, cx - (sw(sp) >> 1), rowY + 10 - (sh(sp) >> 1));
    hit(cx - 10, rowY, 21, 21, { id, onClick: () => {
      S.rooms.view = v === k ? null : k;
      if (S.rooms.view === 'search') S.rooms.cat = 'all';
      SCROLL.guest = 0;
      E.focus = S.rooms.view === 'search' ? 'search' : null;
      S.dd = null;
    } });
  });
  ownRoomsButton(GUEST_DD_X1 + 6, rowY);
}

// The overview as posted, with the Quests and EC Events blocks above the category rows.
function fbGuestOverview(y) {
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
  const open = id => () => { S.rooms.cat = id; S.rooms.open.cat = null; SCROLL.guest = 0; };
  const busy = id => blockRooms(id).some(g => g.count > 0), mid = (ROW_X0 + CX1 + 1) >> 1;
  catBlock('gcat:QUEST', ROW_X0, mid - 3, y, 'quest_icon', 'Quests', busy('QUEST'), open('QUEST'));
  catBlock('gcat:EC', mid + 3, CX1 + 1, y, 'ec', 'EC Events', busy('EC'), open('EC'));
  y += CAT_BLOCK_H + 6;
  for (const [id, name] of ROOM_CATS) {
    const busy = GUEST.some(g => g.cat === id && g.count > 0);
    catRow('gcat:' + id, ROW_X0, y, CX1 + 1, name, busy, () => { S.rooms.cat = id; S.rooms.open.cat = null; SCROLL.guest = 0; });
    y += 18;
  }
  return y;
}

// A category block: like a category row (flat green while Habbos are in its rooms, grey when not, "Open" and the
// arrows cut from the row's own right end), but taller, half the width, with its icon and a bold name.
const CAT_BLOCK_H = 25;
function catBlock(id, x0, x1, y, icon, label, busy, onClick) {
  rrect(x0, y, x1, y + CAT_BLOCK_H - 1, 8, busy ? '#63c07f' : '#c0c0c0');
  spr(icon, x0 + 6, y + ((CAT_BLOCK_H - sh(icon)) >> 1));
  text(x0 + 6 + sw(icon) + 6, y + 9, label, COL.black, { bold: true });
  if (!E.dry) E.ctx.drawImage(E.sprites[busy ? 'catrow_green_r' : 'catrow_grey_r'], 6, 4, 51, 9, x1 - 56, y + 8, 51, 9);
  hit(x0, y, x1 - x0 + 1, CAT_BLOCK_H, { id, onClick });
}

function fbGuestCategory(y) {
  sideLink('gback', CX1, y, 'All Categories', () => { S.rooms.cat = 'all'; SCROLL.guest = 0; });
  y = guestTitle(y, catName(S.rooms.cat));
  const block = S.rooms.cat === 'QUEST' || S.rooms.cat === 'EC';
  const rows = roomsWithSpace(block ? blockRooms(S.rooms.cat) : guestList(S.rooms.cat));
  rows.forEach(r => { y += guestRow(r, y, 'cat', CX1 + 1); });
  if (!rows.length && S.rooms.cat === 'EC' && !ecGames().length) { emptyNote(y + 6, 'No Event Creator games right now.', 'When one starts, it shows up here.'); y += 60; }
  else if (!rows.length) { emptyNote(y + 6, 'No rooms with space here.', 'Press "Show Full Rooms" to see full rooms too.'); y += 60; }
  return y;
}

// Favourites as posted; a quest room can be a favourite too.
function fbGuestFav(y) {
  y = guestTitle(y, 'Favourites');
  const mine = [...FAV].reverse().map(id => anyRoom(id) || QUEST_ROOMS.find(q => q.id === id)).filter(r => r && r.cat !== 'EC');
  const rooms = roomsWithSpace(mine);
  rooms.forEach(r => { y += guestRow(r, y, 'fav', CX1 + 1); });
  if (!rooms.length) {
    if (mine.length) emptyNote(y + 6, 'Your favourite rooms are all full.', 'Press "Show Full Rooms" to see them anyway.');
    else emptyNote(y + 6, 'No favourites yet.', 'Press the star on any guest room and it will wait for you here.');
    y += 66;
  }
  return y;
}

// Search: the bar is up in the dropdown's place (searchBar). It searches every guest room, in every category, not
// only the one that was picked: guest rooms, quest rooms and Event Creator games by name, and every room of a Habbo
// whose name matches. Public spaces are not in it.
function fbGuestSearch(y) {
  const q = (S.rooms.query || '').toLowerCase();
  if (!q) {
    y = guestTitle(y, 'Search Guest Rooms');
    text(CX0, y, '...', COL.dim);
    return y + 15;
  }
  const has = s => s.toLowerCase().includes(q);
  const all = roomsWithSpace(GUEST.filter(g => g.cat !== 'EC' || S.ecLive).concat(QUEST_ROOMS, OWN));
  const byName = all.filter(r => has(r.name));
  const byOwner = all.filter(r => has(ownerName(r)) && !byName.includes(r));
  const blocks = [];
  if (byName.length) blocks.push(['Guest Rooms called "' + S.rooms.query + '"', byName]);
  for (const o of [...new Set(byOwner.map(ownerName))]) blocks.push(['Rooms owned by ' + o, byOwner.filter(r => ownerName(r) === o)]);
  for (const [title, list] of blocks) {
    y = guestTitle(y, fit(title, CX1 - CX0, true));
    list.forEach(r => { y += guestRow(r, y, 'search', CX1 + 1); });
    y += 6;
  }
  if (!blocks.length) { text(CX0, y, fit('No guest rooms found for "' + S.rooms.query + '".', CX1 - CX0), COL.black); y += 14; }
  return y;
}

// Own Room(s): one line, as posted: "Your Rooms", then the Room-O-Matic (half size, 10x18) left of Create Room and
// Manage Wings, which are as tall as the machine. They keep clear of the line above and of the scrollbar.
const OWN_BTN_H = 18;
function fbGuestOwn(y) {
  if (S.rooms.wing && WINGS.includes(S.rooms.wing)) return guestWing(y, S.rooms.wing);
  y += 3;
  const ww = tw('Manage Wings', true) + 16, cw = tw('Create Room', true) + 16, wx = CX1 - 8 - ww + 1, cx = wx - 5 - cw;
  const by = y - 5, rom = 'roomomatic_small';
  spr(rom, cx - 5 - sw(rom), by + ((OWN_BTN_H - sh(rom)) >> 1));
  button('create', cx, by, 'Create Room', { h: OWN_BTN_H, onClick: () => roomPage(null) });
  button('wings', wx, by, 'Manage Wings', { h: OWN_BTN_H, onClick: openWingsPage });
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

// ---- a guest room row: the name, then the count and Go in one pill --------------------------------------------------------
// Event Creator games are rows like any other room now (they live in Guest Rooms).
const guestPillW = () => pillWidth('88/88', 'Go');
function fbGuestRow(r, y, key, x1) {
  x1 = x1 || X1 - 20;
  const x0 = ROW_X0, pw = Math.max(guestPillW(), pillWidth(r.count + '/' + r.cap, 'Go')), pe = x1 - pw - 4;
  const id = 'row:' + key + ':' + r.id, open = S.rooms.open[key] === r.id;
  pill(x0, y, pe, open ? UI.rowHover : UI.rowPill);
  hit(x0, y, pe - x0 + 1, 16, { id, onClick: () => { S.rooms.open[key] = open ? null : r.id; } });
  let tx = x0 + 9;
  if (r.door && r.door !== 'open') {
    const lk = r.door === 'bell' ? 'lock_bell' : 'lock_pw';
    spr(lk, x0 + 7, y + 5);
    tx = x0 + 7 + sw(lk) + 4;
  }
  text(tx, y + 4, fit(r.name, pe - 4 - tx - 3), COL.black);
  countPill('rowbtn:' + key + ':' + r.id + ':go', x1, y, r.count, r.cap,
    { w: pw, full: r.count >= r.cap && r.owner !== 'you', onClick: () => goGuest(r) });
  if (open) fbDrawInfo(r, x0, x1, y + 22, key);
  return fbRowH(r, key);
}

// The details: the original door picture on the left (open, doorbell or password), the name with the star, the
// description and the owner, with Modify (your rooms) or the report flag. The count is on the row, so not here.
const DOOR_PIC = { open: 'door_open', bell: 'door_closed', pw: 'door_password' };
const FB_INFO_TX = 64;                                 // the text column, right of the door picture
function fbInfoLines(r, x0, x1) { return r.desc ? wrap(r.desc, x1 - 8 - (x0 + FB_INFO_TX)).slice(0, 4) : []; }
function fbInfoH(r, x0, x1) { return Math.max(78, 45 + fbInfoLines(r, x0, x1).length * 11); }
function fbRowH(r, key) {
  const x0 = ROW_X0, x1 = CX1 + 1;
  return S.rooms.open[key] === r.id ? 18 + fbInfoH(r, x0, x1) + 8 : 18;
}

function fbDrawInfo(r, x0, x1, y, key) {
  const h = fbInfoH(r, x0, x1), own = r.owner === 'you', ec = r.cat === 'EC', tx = x0 + FB_INFO_TX;
  rrect(x0 + 1, y + 1, x1 + 1, y + h + 1, 3, COL.shade);
  rrect(x0, y, x1, y + h, 3, COL.white, COL.black);
  notch(x0 + 30, y);
  const door = DOOR_PIC[r.door] || 'door_open';
  spr(door, x0 + 8 + ((48 - sw(door)) >> 1), y + h - 7 - sh(door));
  let yy = y + 8, right = 8;
  if (!ec) {
    const fid = 'gfav:' + key + r.id;
    spr(FAV.has(r.id) || isHover(fid) ? 'star_on' : 'star_off', x1 - 18, yy - 2);
    hit(x1 - 21, yy - 4, 17, 15, { id: fid, onClick: () => toggleFav(r.id) });
    right += 16;
  }
  text(tx, yy, fit(r.name, x1 - tx - right, true), COL.black, { bold: true });
  yy += 13;
  for (const l of fbInfoLines(r, x0, x1)) { text(tx, yy, l, COL.black); yy += 11; }
  const oy = y + h - 21;                               // the owner line sits at the bottom, next to the door's foot
  text(tx + text(tx, oy + 4, 'Owner: ', COL.dim), oy + 4, ownerName(r), COL.black);
  if (own) {
    const mw = tw('Modify', true) + 12;
    button('modify:' + key + r.id, x1 - 7 - mw, oy, 'Modify', { small: true, onClick: () => roomPage(r) });
  } else {
    const fid = 'report:' + key + r.id, red = REPORTED.has(r.id) || isHover(fid);
    spr(red ? 'flag_on' : 'flag_off', x1 - 20, oy + 1);
    hit(x1 - 21, oy, 15, 15, { id: fid, onClick: () => { REPORTED.add(r.id); } });
  }
}

// ---- the room form: the Room-O-Matic, and banned users you can add by name ----------------------------------------------
function fbRoomPage(r) {
  V1.roomPage(r);
  S.rooms.form.banned = r && r.banned ? r.banned.slice() : [];
  S.rooms.form.banAdd = false;
  E.inputs.banname.value = '';
}

function fbDrawRoomForm() {
  const d = S.rooms.form, rowY = BOX_Y + 4;
  d.banned = d.banned || [];
  const top = formChrome('', formReturn);                            // the title, with the small machine before it
  spr('roomomatic_small', CX0, top - 23);
  text(CX0 + sw('roomomatic_small') + 5, top - 19, d.id ? 'Modify Room' : 'Room-O-Matic', COL.black, { bold: true });
  const submit = () => {
    const name = E.inputs.rname.value.trim();
    if (!name) { d.page = 1; d.err = 'Your room needs a name.'; E.focus = 'rname'; return; }
    if (d.door === 'pw') {
      const pw = E.inputs.rpw.value, pw2 = E.inputs.rpw2.value;
      if (!pw && !d.id) { d.page = 2; d.err = 'Choose a password.'; E.focus = 'rpw'; return; }
      if (pw !== pw2) { d.page = 2; d.err = 'The passwords are not the same.'; E.focus = 'rpw2'; return; }
    }
    const data = { name, desc: E.inputs.rdesc.value.trim(), cat: d.cat, wing: d.wing, cap: d.cap, door: d.door,
      rejoin: d.rejoin, queue: d.queue, multi: d.multi, hobba: d.hobba, furni: d.furni, banned: d.banned.slice() };
    if (d.id) Object.assign(OWN.find(o => o.id === d.id), data);
    else OWN.push(Object.assign({ id: 'own:' + Date.now(), count: 0, owner: 'you' }, data));
    save();
    formReturn();
  };
  E.inputs.rpw.onEnter = () => { E.focus = 'rpw2'; };
  E.inputs.rpw2.onEnter = submit;
  E.inputs.rname.onEnter = () => { d.page = 2; d.err = ''; E.focus = null; };
  if (d.page === 1) formPage1(d, top); else fbFormPage2(d, top);
  const py = FORM_BOTTOM - 16, cx = (FX0 + FX1) >> 1;
  text(cx, py, d.page + '/2', COL.black, { bold: true, center: true });
  if (d.page === 1) text(cx - 30, py, '< Previous', COL.mid, { bold: true, ul: true, right: true });
  else link('form:prev', cx - 30 - tw('< Previous', true), py, '< Previous', () => { d.page = 1; d.err = ''; }, { bold: true, color: COL.black });
  if (d.page === 2) text(cx + 30, py, 'Next >', COL.mid, { bold: true, ul: true });
  else link('form:next', cx + 30, py, 'Next >', () => {
    if (!E.inputs.rname.value.trim()) { d.err = 'Your room needs a name.'; return; }
    d.page = 2; d.err = ''; E.focus = null; S.dd = null;
  }, { bold: true, color: COL.black });
  const by = FORM_BOTTOM + 12;
  const bx = button('form:cancel', 24, by, 'Cancel', { onClick: formReturn });
  if (d.id && d.page === 2) button('form:delete', bx + 8, by, 'Delete', { onClick: () => { S.dialog = { kind: 'confirmDelete', id: d.id, prev: null }; } });
  okButton('form:ok', 337 - tw('OK', true) - 24, by, submit);
  guestDropdown(rowY);
}

// Page 2 as posted, with a + next to Banned Users: it opens a name field at the top of the list (Enter or Add bans
// them). Every banned Habbo has Remove. The list scrolls once it is longer than the box.
function fbFormPage2(d, top) {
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
  const lw = text(cx, top, 'Banned Users', COL.black, { bold: true });
  const px = cx + lw + 5;
  button('ban:plus', px, top - 4, '', { small: true, w: 15, onClick: () => {
    d.banAdd = !d.banAdd; E.inputs.banname.value = ''; E.focus = d.banAdd ? 'banname' : null; SCROLL.banlist = 0;
  } });
  spr('ui_plus', px + 3, top - 1);
  const bt = top + 16, bb = top + 105;
  rect(cx, bt, xr, bb, COL.black);
  rect(cx + 1, bt + 1, xr - 1, bb - 1, COL.white);
  const name = E.inputs.banname.value.trim();
  const canAdd = !!name && !d.banned.some(b => b.toLowerCase() === name.toLowerCase());
  const add = () => { if (!canAdd) return; d.banned.unshift(name); E.inputs.banname.value = ''; d.banAdd = false; E.focus = null; };
  E.inputs.banname.onEnter = add;
  const lx1 = xr - 18, contentH = 6 + (d.banAdd ? 23 : 0) + d.banned.length * 14;
  scrollArea('banlist', cx + 1, bt + 1, lx1, bb - 1, contentH, () => {
    let yy = bt + 4;
    if (d.banAdd) {
      const aw = tw('Add', true) + 12;
      field('banname', cx + 4, yy, lx1 - aw - 6, E.inputs.banname.value, { placeholder: 'Habbo name', fill: COL.white });
      button('ban:add', lx1 - aw - 1, yy + 1, 'Add', { small: true, dim: !canAdd, onClick: add });
      yy += 23;
    }
    for (const b of d.banned) {
      const rw = tw('Remove');
      text(cx + 7, yy + 2, fit(b, lx1 - cx - 7 - rw - 10), COL.black);
      link('unban:' + b, lx1 - 2, yy + 2, 'Remove', () => { d.banned = d.banned.filter(k => k !== b); }, { right: true, color: COL.red });
      yy += 14;
    }
    if (!d.banned.length && !d.banAdd) {
      text(cx + 7, yy + 2, 'Nobody is banned.', COL.mid);
      text(cx + 7, yy + 15, 'Press + to ban a Habbo.', COL.mid);
    }
  }, [xr - 15, bt + 3, bb - 3]);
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

// ---- switching -----------------------------------------------------------------------------------------------------------
[['drawPublic', fbDrawPublic], ['tile', fbTile], ['detailBody', fbDetailBody], ['publicRow', fbPublicRow],
  ['modeCards', fbModeCards], ['guestDropdown', fbGuestDropdown], ['guestTopRow', fbGuestTopRow],
  ['guestOverview', fbGuestOverview], ['guestCategory', fbGuestCategory], ['guestSearch', fbGuestSearch],
  ['guestOwn', fbGuestOwn], ['guestFav', fbGuestFav], ['guestRow', fbGuestRow], ['rowH', fbRowH], ['roomPage', fbRoomPage],
  ['drawRoomForm', fbDrawRoomForm]].forEach(([n, f]) => fbOverride(n, f));

NAV.setFeedback = on => {
  S.fb = !!on;
  S.dd = null; S.dialog = null; E.focus = null;
  if (S.pub.show === 'ec') S.pub.show = 'all';                 // the EC badge is only in the posted version
  if (S.rooms.cat === 'QUEST' || S.rooms.cat === 'EC') S.rooms.cat = 'all';   // and Quests / EC Events only in this one
  if (S.rooms.view === 'edit' && S.rooms.form && !S.rooms.form.banned) S.rooms.form.banned = [];
  S.pub.open = null;
  for (const k in S.rooms.open) S.rooms.open[k] = null;
  SCROLL.home = 0; SCROLL.guest = 0;
};
NAV.setPublicView = v => { S.pub.view = v === 'list' ? 'list' : 'tiles'; fbSave(); };

// The test runner: "V:1;" first switches the feedback version on, "L:1;" the list.
V1.runSteps = runSteps;
window.runSteps = steps => {
  let switched = false;
  for (;;) {
    const m = steps.match(/^([VL]):(\d);?/);
    if (!m) break;
    if (m[1] === 'V') NAV.setFeedback(m[2] === '1'); else NAV.setPublicView(m[2] === '1' ? 'list' : 'tiles');
    steps = steps.slice(m[0].length);
    switched = true;
  }
  if (switched) E.redraw();      // so the first click finds this version's buttons
  return V1.runSteps(steps);
};
