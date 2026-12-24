'use strict';

S.pub.view = 'tiles';
E.inputs.banname = { value: '', max: 20 };
const SETTINGS_STORE = 'habbo-navigator-fb-v1';
S.todo = { hidden: false, friends: 'all', newUser: new URLSearchParams(location.search).has('new') };
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_STORE) || '{}');
  S.pub.view = saved.view === 'list' ? 'list' : 'tiles';
  S.todo.hidden = !!saved.todoHidden;
  S.pub.allOpen = !!saved.allOpen;
  S.rooms.noQuests = !!saved.noQuests;
  S.rooms.noEc = !!saved.noEc;
  if (saved.friends === 'fav' || saved.friends === 'none') S.todo.friends = saved.friends;
} catch {}
function saveSettings() {
  try {
    localStorage.setItem(
      SETTINGS_STORE,
      JSON.stringify({
        view: S.pub.view,
        todoHidden: S.todo.hidden,
        allOpen: !!S.pub.allOpen,
        friends: S.todo.friends,
        noQuests: !!S.rooms.noQuests,
        noEc: !!S.rooms.noEc,
      }),
    );
  } catch {}
}

function cpLabelX(x1, label) {
  return label === 'Open' ? x1 - 27 : x1 - 25;
}
function pillWidth() {
  return 76;
}
function countGap() {
  return 7;
}
function countPill(id, x1, y, cnt, cap, opt) {
  opt = opt || {};
  const kind = badgeKind(cnt, cap),
    num = cnt + '/' + cap,
    label = opt.full ? 'Full' : opt.label || 'Go';
  const w = pillWidth(),
    x0 = x1 - w + 1,
    lx = cpLabelX(x1, label);
  pill(x0, y, x1, GO_FILL[kind]);
  if (label === 'Go') blit(goCanvas(kind), x1 - 56, y);
  else {
    text(lx, y + 4, label, goInk(kind), { ul: label !== 'Full' });
  }
  text(cpLabelX(x1, 'Open') - countGap(), y + 4, num, BADGE_DIGITS[kind], { right: true });
  if (opt.full || !opt.onClick) return w;
  if (isHover(id)) rect(lx - 1, y + 13, lx + tw(label) - 2, y + 13, goInk(kind));
  hit(x0, y, w, 16, { id, onClick: opt.onClick });
  return w;
}

function namePlate(x, y, icon, label) {
  const k = 'skill_' + icon,
    iw = icon ? sw(k) : 0,
    w = icon ? iw + 4 + (label ? tw(label) + 2 : 0) : tw(label) + 7;
  const im = E.sprites.skill_plate,
    l = Math.min(9, w >> 1),
    rr = Math.min(9, w - l);
  if (!E.dry)
    for (const [sy, h, dy] of [
      [0, 7, 0],
      [8, 6, 7],
    ]) {
      E.ctx.drawImage(im, 0, sy, l, h, x, y + dy, l, h);
      if (w > l + rr) E.ctx.drawImage(im, 8, sy, 1, h, x + l, y + dy, w - l - rr, h);
      E.ctx.drawImage(im, 18 - rr, sy, rr, h, x + w - rr, y + dy, rr, h);
    }
  if (icon) spr(k, x + 2, y + ((13 - sh(k)) >> 1));
  if (label) text(icon ? x + iw + 4 : x + 4, y + 3, label, COL.black);
  return w;
}
function namePlates(x, y, r) {
  const x0 = x,
    more = moreRooms(r);
  for (const k of r.skills || []) x += namePlate(x, y, k) + 1;
  if (more) x += namePlate(x, y, null, '+' + more) + 1;
  return x - x0;
}
const moreRooms = r => subRooms(r).length - 1;

const T3 = '###.###.###',
  L3 = '###.#######',
  B11 = '...........';
GLYPHS.v_tiles = [T3, T3, T3, B11, T3, T3, T3, B11, T3, T3, T3];
GLYPHS.v_list = [L3, L3, L3, B11, L3, L3, L3, B11, L3, L3, L3];

function viewToggle(id, x, y, g, on, onClick) {
  glyph(x, y, g, on ? COL.black : isHover(id) ? COL.teal : COL.mid);
  hit(x - 2, y - 4, 15, 19, { id, onClick });
}

function barHit(id, y, onClick) {
  hit(11, y, 340, 17, { id, onClick });
}

S.pub.page = null;
const CAT_H = 19,
  CAT_SPACE = 10;
function pubCatBar(c, x0, x1, y) {
  rrect(x0, y, x1, y + CAT_H - 1, 5, TODO_GREEN);
  text(x0 + 8, y + 6, c.name, COL.black);
  if (!E.dry) E.ctx.drawImage(E.sprites.catrow_green_r, 36, 4, 21, 9, x1 - 25, y + 5, 21, 9);
  hit(x0, y, x1 - x0 + 1, CAT_H, {
    id: 'pcat:' + c.id,
    onClick: () => {
      S.pub.backTo = SCROLL.home || 0;
      S.pub.page = c.id;
      S.pub.open = null;
      SCROLL.home = 0;
    },
  });
}

const SKILL_CAT = { id: 'skills', name: 'Skills' };
const skillRooms = () => ['fishing', 'gardening'].flatMap(k => PUBLIC.filter(r => (r.skills || [])[0] === k));

const ALSO_GAMES = ['rumble', 'lido'];
function publicSections() {
  const groups = publicGroups().map(([c, l]) => [c, c || S.pub.show === 'fav' ? l : welcomeFirst(l)]),
    skills = visible(skillRooms());
  for (const g of groups) if (g[0] && g[0].id === 'games') g[1] = g[1].concat(visible(ALSO_GAMES.map(pub)));
  if (S.pub.show !== 'fav' && skills.length)
    groups.splice(groups.length && !groups[0][0] ? 1 : 0, 0, [SKILL_CAT, skills]);
  return groups;
}

let place = '';
const isOpen = r => S.pub.open === r.id && (S.pub.openAt || '') === place;
const welcomeFirst = l => l.slice().sort((a, b) => (b.id === 'welcome') - (a.id === 'welcome'));
function drawPublic() {
  if (S.settings) return drawSettings();
  const bottom = 440,
    page = [SKILL_CAT, ...PUBLIC_CATS].find(c => c.id === S.pub.page),
    top = BOX_Y + (page ? GB_H : 0);
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  E.ctx.drawImage(E.img.bar_public, 3, TY);
  barHit('hotelview', TY, () => {});
  hideFullLink('hidefull', 344, TY + 4);
  if (page)
    backBar('Explore', () => {
      S.pub.page = null;
      S.pub.open = null;
      SCROLL.home = S.pub.backTo || 0;
    });
  let end = 0;
  scrollArea(
    'home',
    11,
    top,
    349,
    bottom,
    S.pubH || 400,
    () => {
      let y = top + 4;
      const sx = CX1 - 19,
        fav = S.pub.show === 'fav',
        list = S.pub.view === 'list';
      if (!page && !S.todo.hidden) {
        y = drawTodo(y);
        rect(CX0, y, CX1, y, COL.line);
        y += 6;
      }

      text(CX0, y + 6, page ? page.name : fav ? 'Favourite Public Spaces' : 'Public Spaces', COL.black, {
        bold: true,
      });
      hit(sx - 2, y - 1, 21, 21, {
        id: 'favfilter',
        onClick: () => {
          S.pub.show = fav ? 'all' : 'fav';
          S.pub.open = null;
          if (page) S.pub.toHead = true;
          S.pub.page = null;
        },
      });
      spr(fav || isHover('favfilter') ? 'ic_thumb_on' : 'gi_fav_grey', sx + 2, y + 2);
      const setView = v => () => {
        if (S.pub.view !== v) {
          S.pub.view = v;
          S.pub.scrollTo = S.pub.open;
          saveSettings();
        }
      };
      viewToggle('view:list', sx - 14, y + 4, 'v_list', list, setView('list'));
      viewToggle('view:tiles', sx - 30, y + 4, 'v_tiles', !list, setView('tiles'));
      if (S.pub.toHead) {
        SCROLL.home = S.todo.hidden ? 0 : y - top - 8;
        S.pub.toHead = false;
      }
      y += 25;
      const groups = publicSections(),
        own = groups.find(([c]) => (page ? c === page : !c)),
        cats = fav || page ? [] : groups.filter(([c]) => c);
      S.pubPos = {};
      const drawRooms = (c, rooms) => {
        for (const r of rooms) {
          place = c === SKILL_CAT ? 'skills:' : c && r.cat !== c.id ? c.id + ':' : '';
          const open = isOpen(r),
            at = y,
            seen = S.pubPos[r.id];
          if (open) {
            y += bigTile(r, CX0, y + (list ? 1 : 0), CX1 - CX0 + 1) + RT_GAP + (list ? 1 : 0);
            end = y - RT_GAP;
          } else if (list) y = pubRow(r, y, { toggle: pickPublic(r), idp: 'prow:' + place, heads: true });
          else {
            roomTile(r, CX0, y, CX1 - CX0 + 1, true);
            y += RT_H + RT_GAP;
          }
          S.pubPos[r.id] = open || seen === undefined ? at : seen;
        }
        place = '';
      };
      if (own) drawRooms(own[0], own[1]);
      if (S.pub.allOpen)
        for (const [c, rooms] of cats) {
          y += 7;
          text(CX0, y, c.name, COL.black, { bold: true });
          y += 15;
          drawRooms(c, rooms);
        }
      else if (cats.length && S.todo.hidden) {
        y += CAT_SPACE - (list ? 2 : RT_GAP);
        for (const [c] of cats) {
          pubCatBar(c, CX0, CX1, y);
          y += CAT_H + RT_GAP;
        }
      } else if (cats.length) {
        const mid = (CX0 + CX1) >> 1;
        y += CAT_SPACE - (list ? 2 : RT_GAP);
        cats.forEach(([c], i) =>
          pubCatBar(c, i % 2 ? mid + 2 : CX0, i % 2 ? CX1 : mid - 1, y + (i >> 1) * (CAT_H + RT_GAP)),
        );
        y += Math.ceil(cats.length / 2) * (CAT_H + RT_GAP);
      }
      y += 3;
      if (!own && !cats.length) {
        if (fav)
          emptyNote(
            y + 6,
            'No favourite public rooms yet.',
            'Open a room and press its thumb to keep it here.',
          );
        else
          emptyNote(y + 6, 'Every room here is full right now.', 'Press "Show Full Rooms" to see them all.');
        y += 66;
      }
      S.pubH = y - top + 6;
    },
    [336, top + 2, bottom - 3],
  );
  if (S.pub.show1) {
    const upTo = S.pubPos[S.pub.show1] - top - 4;
    if (end) SCROLL.home = Math.max(0, Math.min(upTo, Math.max(SCROLL.home || 0, end + 6 - bottom)));
    S.pub.show1 = null;
  }
  if (S.pub.scrollTo && S.pubPos[S.pub.scrollTo] !== undefined) {
    SCROLL.home = Math.max(0, S.pubPos[S.pub.scrollTo] - top - 22);
    S.pub.scrollTo = null;
  }
}

const ROOM_HEADS = {
  lobby: [
    { name: 'Odile', head: 4, motto: 'meet me by the plants', mins: 9, fav: true },
    { name: 'Bram', head: 5, motto: 'zzz', mins: 31 },
    { name: 'Wick', head: 2, motto: 'anyone for chess?', mins: 3 },
  ],
  "Iron's Room For Gaming and Fun": [
    { name: 'Juniper', head: 0, motto: 'one more round', mins: 14, fav: true },
    { name: 'Bas', head: 2, motto: 'best of three?', mins: 6 },
  ],
  '* SHOP * updated': [
    { name: 'Moss', head: 3, motto: 'just browsing', mins: 2, fav: true },
    { name: 'Hazel', head: 5, motto: 'buying lamps', mins: 22 },
    { name: 'Otto', head: 1, motto: 'no scams please', mins: 40, fav: true },
  ],
  '[G] Grand Shop 24-7 Emporium': [{ name: 'Fern', head: 4, motto: 'selling plants', mins: 11 }],
  'Quiz Night': [{ name: 'Lark', head: 0, motto: 'the answer is 42', mins: 8 }],
};
const HEAD_BOX = [
  [1, 19],
  [1, 20],
  [2, 17],
  [1, 19],
  [4, 14],
  [0, 22],
];
const HEAD_NEXT = [
  [20, 19, 19, 20, 17, 20],
  [20, 20, 20, 21, 18, 21],
  [17, 17, 18, 18, 16, 18],
  [20, 20, 19, 20, 17, 21],
  [17, 16, 17, 18, 15, 17],
  [21, 22, 18, 20, 16, 23],
];
function friendsIn(r) {
  if (S.todo.newUser || S.todo.friends === 'none') return [];
  const names = [r.name].concat((r.rooms || []).map(q => q.name));
  return TODO_FRIENDS.map((f, k) => ({ name: f.name, head: f.head, motto: f.motto, fav: f.fav, k }))
    .filter(f => names.includes(friendRoom(f.k)))
    .concat(ROOM_HEADS[r.id] || ROOM_HEADS[r.name] || [])
    .filter(f => f.fav || S.todo.friends === 'all')
    .slice(0, 3)
    .reduce(
      (all, f) => all.flatMap(l => l.concat([f]).map((_, i) => [...l.slice(0, i), f, ...l.slice(i)])),
      [[]],
    )
    .reduce((a, b) => (headsWidth(b) < headsWidth(a) ? b : a));
}
function headsWidth(fr) {
  if (!fr.length) return 0;
  const [bx, bw] = HEAD_BOX[fr[fr.length - 1].head];
  return (
    fr.slice(1).reduce((w, f, i) => w + HEAD_NEXT[fr[i].head][f.head], 0) - HEAD_BOX[fr[0].head][0] + bx + bw
  );
}
function roomHeads(r, fr, x1, y, h, onClick) {
  const t = curView();
  let x = x1 - headsWidth(fr) + 1 - (fr.length ? HEAD_BOX[fr[0].head][0] : 0);
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i],
      [bx, bw] = HEAD_BOX[f.head],
      hx = x + bx,
      id = 'rhead:' + place + r.id + ':' + i;
    if (!E.dry) E.ctx.drawImage(E.sprites.heads, f.head * 22, 21 - h, 22, h, x, y, 22, h);
    hit(hx, y, bw, h, { id, onClick });
    if (isHover(id))
      S.tip = {
        f,
        mins: f.k === undefined ? f.mins : Math.floor((Date.now() - S.todo.since[f.k]) / 60000),
        cx: hx + (bw >> 1) + t.dx,
        top: y + t.dy,
      };
    if (fr[i + 1]) x += HEAD_NEXT[f.head][fr[i + 1].head];
  }
}
const headHover = r => [0, 1, 2].some(i => isHover('rhead:' + place + r.id + ':' + i));

const isMulti = r => !!(r.modes || r.rooms);
const rowCount = r => (isMulti(r) ? total(r) : r.copies ? r.copies[0] : r.count);
const rowCap = r => (isMulti(r) ? totalCap(r) : r.cap);

function pubRow(r, y, ctx) {
  const x0 = ROW_X0,
    x1 = CX1 + 1,
    multi = isMulti(r),
    cnt = rowCount(r),
    cap = rowCap(r);
  const pw = pillWidth(),
    pe = x1 - pw - 4,
    id = ctx.idp + r.id;
  pill(x0, y, pe, ctx.open ? UI.rowHover : UI.rowPill);
  hit(x0, y, pe - x0 + 1, 16, { id, onClick: ctx.toggle });
  let tx = x0 + 9;
  if (r.hc) {
    spr('hc_small', x0 + 6, y + 3);
    tx = x0 + 6 + sw('hc_small') + 4;
  }
  E.dry = true;
  const plates = namePlates(0, 0, r);
  E.dry = false;
  const fr = ctx.heads ? friendsIn(r) : [],
    hw = headsWidth(fr);
  const nw = text(
    tx,
    y + 4,
    fit(r.name, pe - 6 - tx - plates - (plates ? 4 : 0) - (hw ? hw + 6 : 0)),
    COL.black,
  );
  if (hw) roomHeads(r, fr, pe - 7, y - 1, 17, ctx.toggle);
  namePlates(tx + nw + 3, y + 2, r);
  if (multi) countPill(id + ':open', x1, y, cnt, cap, { label: 'Open', onClick: ctx.toggle });
  else countPill(id + ':go', x1, y, cnt, cap, { full: cnt >= cap, onClick: () => goPublic(r.name) });
  S.pubPos[r.id] = y;
  return y + 18;
}

const ART_AT = {
  battleball: [24, 6],
  cafeole: [14, 8],
  carrots: [10, 22],
  casual: [13, 14],
  chromide: [12, 6],
  cinema: [27, 0],
  disco: [0, 10],
  duck: [6, 22],
  eric: [24, 0],
  frostmere: [11, 26],
  gamehall: [22, 30],
  gym: [5, 18],
  hallway1: [27, 8],
  hallway2: [0, 18],
  hana: [9, 10],
  hotelkitchen: [25, 32],
  kitchen: [12, 37],
  library: [0, 2],
  lido: [5, 12],
  lobby: [27, 2],
  mammoth: [14, 5],
  oasis: [1, 3],
  parkpond: [25, 19],
  picnicarea: [10, 9],
  pier: [0, 12],
  poker: [20, 3],
  rooftop: [17, 15],
  rumble: [22, 15],
  slice: [22, 36],
  stadium: [12, 8],
  terrace: [20, 1],
  theatre: [10, 10],
  welcome: [22, 14],
};
function roomArt(photo, w, h) {
  const [ax, ay] = ART_AT[photo] || [13, 18];
  return framedCanvas('art:' + photo, w - 2, h - 2, 3, c =>
    c.drawImage(
      E.photos[photo],
      ax + ((30 - w) >> 1),
      ay + ((30 - h) >> 1),
      w - 2,
      h - 2,
      1,
      1,
      w - 2,
      h - 2,
    ),
  );
}
const RT_H = 34,
  RT_GAP = 3;

function roomTile(r, x, y, w, heads) {
  const id = 'tile:' + place + r.id,
    open = isOpen(r),
    x1 = x + w - 1,
    tx = x + 38,
    cnt = rowCount(r),
    cap = rowCap(r);
  rrect(
    x,
    y,
    x1,
    y + RT_H - 1,
    5,
    open || isHover(id) || headHover(r) ? UI.rowHover : UI.rowPill,
    open ? COL.teal : null,
  );
  blit(roomArt(r.photo, 30, 30), x + 2, y + 2);
  if (r.hc) {
    rrect(x + 2, y + 2, x + 31, y + 31, 3, null, HC_FRAME);
    spr('hc_small', x - 1, y);
  }
  hit(x, y, w, RT_H, { id, onClick: pickPublic(r) });
  const pw = pillWidth();
  if (isMulti(r)) countPill(id + ':open', x1 - 4, y + 9, cnt, cap, { label: 'Open', onClick: pickPublic(r) });
  else countPill(id + ':go', x1 - 4, y + 9, cnt, cap, { full: cnt >= cap, onClick: () => goPublic(r.name) });
  const fr = heads ? friendsIn(r) : [],
    hw = headsWidth(fr),
    room = x1 - 4 - pw - 6 - tx - (hw ? hw + 4 : 0);
  if (hw) roomHeads(r, fr, x1 - 4 - pw - 5, y + 6, 21, pickPublic(r));
  const px = tx + text(tx, y + 7, r.name, COL.black, { bold: true }) + 4;
  namePlates(px, y + 4, r);
  text(tx, y + 19, fit(r.desc, room), COL.dim);
}

const SUB_PHOTOS = {
  'Gamehall Lobby': 'gamehall',
  Battleships: 'gamehall',
  Chess: 'gamehall',
  'Tic Tac Toe': 'gamehall',
  Poker: 'gamehall',
  Hallway: 'hallway1',
  'Hallway II': 'hallway2',
};
function pickPublic(r) {
  const at = place,
    open = isOpen(r);
  return () => {
    S.pub.open = open ? null : r.id;
    S.pub.openAt = at;
    S.pub.subOf = null;
    S.pub.show1 = S.pub.open;
  };
}
function bubbleFill() {
  return '#dfe5e7';
}
function bubbleNotch(cx, y, fill = bubbleFill()) {
  notch(cx, y);
  for (let i = 1; i <= 5; i++) rect(cx - i + 1, y - 5 + i, cx + i - 1, y - 5 + i, fill);
  rect(cx - 4, y, cx + 4, y, fill);
}
function bigTile(r, x, y, w) {
  const { rowPill, rowHover } = UI,
    dry = E.dry;
  E.dry = true;
  const h = bigTileBody(r, x, y, w) - y;
  E.dry = dry;
  const id = 'tile:' + place + r.id;
  rrect(x, y, x + w - 1, y + h - 1, 5, isHover(id) || headHover(r) ? rowHover : rowPill, COL.teal);
  hit(x, y, w, h, { id, onClick: pickPublic(r) });
  UI.rowPill = COL.page;
  UI.rowHover = COL.white;
  bigTileBody(r, x, y, w);
  Object.assign(UI, { rowPill, rowHover });
  return h;
}
function bigTileBody(r, x, y, w) {
  const x1 = x + w - 1,
    tx = x + 68,
    multi = isMulti(r),
    cnt = rowCount(r),
    cap = rowCap(r);
  blit(originsThumb(r.photo, r.hc ? HC_FRAME : null), x + 4, y + 4);
  if (r.hc) spr('hc_small', x + 1, y + 2);
  const fav = FAVPUB.includes(r.id),
    fid = 'pfav:' + r.id,
    sx = x1 - 16;
  spr(fav || isHover(fid) ? 'ic_thumb_on' : 'gi_fav_grey', sx - 2, y + 5);
  hit(sx - 3, y + 3, 17, 17, {
    id: fid,
    onClick: () => {
      if (FAVPUB.includes(r.id)) FAVPUB = FAVPUB.filter(id => id !== r.id);
      else FAVPUB.push(r.id);
      save();
    },
  });
  let hx = tx + text(tx, y + 8, fit(r.name, sx - 4 - tx, true), COL.black, { bold: true }) + 4;
  for (const k of r.skills || []) hx += namePlate(hx, y + 5, k, r.levels && r.levels[k]) + 1;
  let yy = y + 22;
  for (const l of wrap(r.desc, x1 - 6 - tx).slice(0, 4)) {
    text(tx, yy, l, COL.black);
    yy += 11;
  }
  if (!multi) {
    const py = Math.max(y + 55, yy + 3),
      fr = friendsIn(r);
    countPill('big:' + r.id + ':go', x1 - 4, py, cnt, cap, {
      full: cnt >= cap,
      onClick: () => goPublic(r.name),
    });
    if (fr.length) roomHeads(r, fr, x1 - 4 - pillWidth() - 5, py - 4, 21, pickPublic(r));
    yy = py + 16;
  }
  yy = Math.max(yy, y + 71) + 5;
  if (multi) return subTiles(r, x + 4, x1 - 4, yy);
  if (r.copies && r.copies.length > 1) {
    rect(x + 7, yy, x1 - 6, yy, '#bebebe');
    return overflowChips(r.name, r.copies, r.cap, x + 7, yy + 6, null, x1 - 6, r.gates) + 3;
  }
  return yy;
}

const subTileH = (o, w) => (o.desc ? 37 + wrap(o.desc, w - 12).length * 11 + 22 : RT_H);
function subTile(o, x, y, w, h) {
  const x1 = x + w - 1,
    tx = x + 38,
    full = o.cnt >= o.cap,
    go = () => goPublic(o.go || o.name);
  rrect(x, y, x1, y + h - 1, 5, !full && (isHover(o.id) || isHover(o.id + ':go')) ? UI.rowHover : UI.rowPill);
  blit(roomArt(o.photo, 30, 30), x + 2, y + 2);
  hit(x, y, w, h, { id: o.id, onClick: full ? () => {} : go });
  countPill(o.id + ':go', x1 - 3, y + h - 18, o.cnt, o.cap, { full, onClick: go });
  text(tx, y + 5, o.name, COL.black, { bold: true });
  if (o.sub) text(tx, y + 18, fit(o.sub, x1 - 4 - tx), COL.black);
  if (o.desc) wrap(o.desc, w - 12).forEach((l, i) => text(x + 6, y + 37 + i * 11, l, COL.dim));
}
function subTiles(r, x0, x1, y) {
  const w = (x1 - x0 + 1 - RT_GAP) >> 1;
  const list = r.modes
    ? r.modes.map(m => ({
        id: 'mode:' + m.name,
        name: m.tag,
        sub: m.name,
        go: m.name,
        photo: m.photo,
        desc: m.desc,
        cnt: m.count,
        cap: m.cap,
      }))
    : r.rooms.map(q => ({
        id: 'sub:' + r.id + ':' + q.name,
        name: q.name,
        photo: SUB_PHOTOS[q.name],
        cnt: q.count,
        cap: q.cap,
      }));
  for (let i = 0; i < list.length; i += 2) {
    const row = list.slice(i, i + 2),
      h = Math.max(...row.map(o => subTileH(o, w)));
    row.forEach((o, j) => subTile(o, j ? x1 - w + 1 : x0, y, w, h));
    y += h + RT_GAP;
  }
  return y + 1;
}

const TODO_H = 70,
  TODO_GREEN = '#63c07f',
  TODO_GAP = 3;
const SKILLS = [
  { id: 'fish', name: 'Fishing', desc: 'Catch a fish', photo: 'parkpond' },
  { id: 'garden', name: 'Gardening', desc: 'Grab a free plant', photo: 'picnicarea' },
  { id: 'cook', name: 'Cooking', photo: 'hotelkitchen' },
];
S.todo.skills = 2;

const TODO_FRIENDS = [
  {
    name: 'Frostine',
    fav: true,
    head: 0,
    motto: 'let it snow',
    rooms: ['Midnight Diner', 'Main Lobby', 'Snowed In'],
  },
  {
    name: 'Marlow',
    fav: true,
    head: 1,
    motto: 'gone fishing',
    rooms: ['Port Hana', 'Pancake Club', 'Habbo Lido'],
  },
  {
    name: 'Tibby',
    fav: true,
    head: 3,
    motto: 'brb, forever',
    rooms: ['Mirror Maze', 'Main Lobby', 'Cinema'],
  },
  { name: 'Kaito', head: 5, motto: 'hop hop hop', rooms: ['Disco', 'Trade Plaza', 'Sun Terrace'] },
  { name: 'Nessa', head: 4, motto: 'ask me about plants', rooms: ['Picnic Area', 'Library Corner'] },
  { name: 'Pip', head: 2, motto: 'collecting ducks', rooms: ['Furni Swap Meet', 'Sun Terrace', 'Disco'] },
];
const TODO_CREW = [
  ['Rosebud', 3],
  ['Bobber', 2],
  ['Syrup', 0],
  ['Volume', 1],
  ['Skye', 4],
  ['Lumi', 5],
].map(([name, head]) => ({ name, head, motto: 'Welcome Crew, ask me anything', rooms: ['Welcome Lounge'] }));
const todoWho = () => (S.todo.newUser ? TODO_CREW : TODO_FRIENDS);
S.todo.show = [0, 1, 2];
S.todo.room = [0, 0, 0, 0, 0, 0];
S.todo.since = [4, 12, 1, 7, 25, 2].map(m => Date.now() - m * 60000);
const friendRoom = k => {
  const f = todoWho()[k];
  return f.rooms[S.todo.room[k] % f.rooms.length];
};

function todoLive() {
  const busy = k => isHover('todofriend:' + k) || isHover('head:' + k),
    t = S.todo;
  const places = [0, 1, 2].filter(i => !busy(t.show[i])),
    i = places[Math.floor(Math.random() * places.length)];
  const who = todoWho(),
    off = who.map((_, q) => q).filter(q => !t.show.includes(q));
  let k = t.show[i];
  if (who[k].rooms.length > 1 && Math.random() < 0.6) t.room[k] = (t.room[k] + 1) % who[k].rooms.length;
  else {
    k = off[Math.floor(Math.random() * off.length)];
    t.show[i] = k;
  }
  t.since[k] = Date.now();
}
setInterval(todoLive, 5000);

function headSpot(k, x, y, onClick) {
  const f = todoWho()[k],
    id = 'head:' + k,
    t = curView();
  spr('heads', x, y, f.head);
  hit(x, y, 22, 21, { id, onClick });
  if (isHover(id))
    S.tip = { f, mins: Math.floor((Date.now() - S.todo.since[k]) / 60000), cx: x + 11 + t.dx, top: y + t.dy };
}

function drawTip(t) {
  const time = t.mins < 1 ? 'Just walked in' : 'In the room for ' + t.mins + ' min';
  const w = 34 + Math.max(tw(t.f.name, true), tw(t.f.motto), tw(time)) + 9,
    h = 46;
  const x0 = Math.min(Math.max(6, t.cx - 19), NAV_W - 7 - w),
    x1 = x0 + w - 1,
    y0 = t.top - h - 7,
    y1 = y0 + h - 1;
  rrect(x0, y0, x1, y1, 6, COL.black);
  rrect(x0 + 2, y0 + 2, x1 - 2, y1 - 2, 4, COL.white);
  rect(x0 + 5, y1 - 2, x1 - 5, y1 - 2, COL.row);
  for (let i = 0; i <= 9; i++) {
    rect(t.cx - 11 + i, y1 - 1 + i, t.cx + 11 - i, y1 - 1 + i, COL.black);
    if (i < 9) rect(t.cx - 8 + i, y1 - 2 + i, t.cx + 8 - i, y1 - 2 + i, COL.white);
  }
  spr('heads', x0 + 7, y0 + 13, t.f.head);
  text(x0 + 34, y0 + 7, t.f.name, COL.black, { bold: true });
  text(x0 + 34, y0 + 19, t.f.motto, COL.dim);
  text(x0 + 34, y0 + 32, time, COL.teal);
}
function drawDialog() {
  if (S.tip && !S.dialog && !S.dd) drawTip(S.tip);
  S.tip = null;
  drawDialogWindow();
}

function drawTodo(y) {
  y -= 2;
  text(CX0, y + 5, 'Things to do', COL.black, { bold: true });
  y += 21;
  gameTile({ id: 'snow', name: 'SnowStorm', desc: 'Join a snowball fight', go: 'Play', pic: 0 }, CX0, y, 112);
  skillList(CX0 + 112 + TODO_GAP, y, CX1, TODO_H);
  y += TODO_H;
  if (todoShown().length) y = todoPeople(y + TODO_GAP);
  return y + 5 + 7;
}

function gameTile(t, x, y, w) {
  rrect(x, y, x + w - 1, y + TODO_H - 1, 5, TODO_GREEN);
  blit(
    framedCanvas('todo:' + t.id, 34, 62, 3, c =>
      c.drawImage(E.sprites.todo, t.pic * 34, 0, 34, 62, 1, 1, 34, 62),
    ),
    x + 3,
    y + 3,
  );
  const tx = x + 44,
    xr = x + w - 6;
  text(tx, y + 7, t.name, COL.black, { bold: true });
  wrap(t.desc, xr - tx + 2)
    .slice(0, 3)
    .forEach((l, k) => text(tx, y + 20 + k * 11, l, COL.black));
  glyph(xr - 6, y + TODO_H - 14, 'goarrow', COL.page);
  text(xr - 10 - tw(t.go), y + TODO_H - 14, t.go, COL.black, { ul: true });
  hit(x, y, w, TODO_H, { id: 'todo:' + t.id, onClick: () => {} });
}

function skillList(x0, y0, x1, h) {
  const n = S.todo.skills,
    gap = n < 5 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const t = SKILLS[i],
      y = y0 + Math.round((i * (h + gap)) / n),
      y1 = y0 + Math.round(((i + 1) * (h + gap)) / n) - gap - 1,
      rh = y1 - y + 1;
    const mid = y + (rh >> 1),
      tall = rh >= 28 && t.desc,
      pw = rh >= 28 ? 28 : 22,
      pad = rh >= 20 ? 3 : 1;
    rrect(x0, y, x1, y1, rh >= 20 ? 5 : 4, TODO_GREEN);
    if (t.photo) blit(roomArt(t.photo, pw, y1 - y + 1 - pad * 2), x0 + pad, y + pad);
    else {
      rrect(x0 + pad, y + pad, x0 + pad + pw - 1, y1 - pad, 3, COL.page);
      text(x0 + pad + (pw >> 1) + 1, mid - 4, '?', COL.mid, { bold: true, center: true });
    }
    const tx = x0 + pad + pw + 6;
    text(tx, mid - (tall ? 9 : 4), t.name, COL.black, { bold: true });
    if (tall) text(tx, mid + 3, t.desc, COL.black);
    glyph(x1 - 11, mid - 4, 'goarrow', COL.page);
    text(x1 - 15 - tw('Go'), mid - 4, 'Go', COL.black, { ul: true });
    hit(x0, y, x1 - x0 + 1, rh, { id: 'todo:' + t.id, onClick: () => {} });
  }
}

const todoShown = () =>
  S.todo.newUser || S.todo.friends === 'all'
    ? S.todo.show
    : S.todo.friends === 'none'
      ? []
      : TODO_FRIENDS.map((f, k) => k)
          .filter(k => TODO_FRIENDS[k].fav)
          .slice(0, 3);
function todoPeople(y) {
  const gap = TODO_GAP,
    cw = Math.floor((CX1 - CX0 + 1 - gap * 2) / 3),
    h = 25;
  todoShown().forEach((k, i) => {
    const f = todoWho()[k],
      name = friendRoom(k),
      guest = !PUBLIC.some(r => r.name === name),
      go = () => {};
    const x = CX0 + i * (cw + gap),
      w = i === 2 ? CX1 - x + 1 : cw,
      x1 = x + w - 1,
      tx = x + 26,
      id = 'todofriend:' + k;
    const fill = isHover(id) || isHover('head:' + k) ? UI.rowHover : UI.rowPill;
    rrect(x, y, x1 - 15, y + h - 1, 5, fill, null, 'tlbl');
    rrect(x1 - 12, y, x1, y + h - 1, 5, TODO_GREEN, null, 'trbr');
    glyph(x1 - 9, y + 8, 'goarrow', COL.page);
    text(tx, y + 4, fit(f.name, x1 - 15 - tx, true), COL.black, { bold: true });
    text(
      tx,
      y + 14,
      fit(S.todo.newUser ? 'Say hello!' : guest ? 'Guest Room' : name, x1 - 15 - tx),
      COL.teal,
    );
    hit(x, y, w, h, { id, onClick: go });
    headSpot(k, x + 2, y + 1, go);
  });
  return y + h;
}

GLYPHS.cog = ['..#.#..', '.#####.', '##...##', '.#...#.', '##...##', '.#####.', '..#.#..'];
S.settings = false;
function drawCog() {
  rect(323, 7, 337, 17, COL.frame);
  rect(325, 7, 335, 17, COL.page);
  rect(326, 8, 334, 16, S.settings || isHover('cog') ? COL.teal : COL.frame);
  glyph(327, 9, 'cog', COL.page);
  hit(323, 5, 14, 15, {
    id: 'cog',
    onClick: () => {
      S.settings = !S.settings;
      S.dd = null;
      S.dialog = null;
      E.focus = null;
    },
  });
}
function drawWindow() {
  drawFrame();
  rect(131, 5, 230, 21, COL.frame);
  E.ctx.drawImage(E.img.chrome, 131, 5, 100, 11, 131, 9, 100, 11);
  if (S.settings || (S.tab === 'rooms' && S.rooms.view)) {
    spr('tabs_rooms', 3, 26);
    E.ctx.drawImage(E.sprites.tabs_public, 179, 0, 178, 61, 182, 26, 178, 61);
  } else spr(S.tab === 'public' ? 'tabs_public' : 'tabs_rooms', 3, 26);
  rect(74, 51, 160, 64, S.tab === 'public' && !S.settings ? COL.panel : COL.tabOff);
  text(76, 54, 'Explore', COL.black, { bold: true });
  drawCog();
  if (S.settings)
    for (const [tab, x] of [
      ['public', 11],
      ['rooms', 182],
    ])
      hit(x, 29, 169, TY - 29, {
        id: 'tab:' + tab,
        onClick: () => {
          S.settings = false;
          S.tab = tab;
        },
      });
}

function drawSettings() {
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  E.ctx.drawImage(E.img.bar_public, 3, TY);
  barHit('hotelview2', TY, () => {
    S.settings = false;
  });
  let y = BOX_Y + 9;
  text(CX0, y, 'Customize Navigator', COL.black, { bold: true });
  y += 15 + settingsIntro(y + 14);
  rect(CX0, y, 342, y, COL.line);
  y += 9;
  y = settingsPart(y, 'Explore');
  tick('set:todo', CX0 + 2, y, !S.todo.hidden, 'Show Things to do', () => {
    S.todo.hidden = !S.todo.hidden;
    saveSettings();
  });
  text(CX0 + 21, y + 14, 'Games, skills and friends at the top of Explore.', COL.dim);
  moreSettings(y + 33);
}
GLYPHS.dot_off = [
  '....####....',
  '..##....##..',
  '.#........#.',
  '.#........#.',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '.#........#.',
  '.#........#.',
  '..##....##..',
  '....####....',
];
GLYPHS.dot_on = [
  '....####....',
  '..##....##..',
  '.#........#.',
  '.#..####..#.',
  '#..######..#',
  '#..######..#',
  '#..######..#',
  '#..######..#',
  '.#..####..#.',
  '.#........#.',
  '..##....##..',
  '....####....',
];
function settingsIntro(y) {
  text(CX0, y, 'Choose what you see in Explore and Guest Rooms.', COL.dim);
  return 14;
}
function settingsPart(y, title) {
  text(CX0, y, title, COL.black, { bold: true });
  return y + 17;
}
function moreSettings(y) {
  tick('set:allopen', CX0 + 2, y, !!S.pub.allOpen, 'Show all categories open', () => {
    S.pub.allOpen = !S.pub.allOpen;
    S.pub.page = null;
    S.pub.open = null;
    SCROLL.home = 0;
    saveSettings();
  });
  text(CX0 + 21, y + 14, 'All public rooms on one page, not a page per category.', COL.dim);
  y += 31;
  rect(CX0, y, 342, y, COL.line);
  y = settingsPart(y + 8, 'Guest Rooms');
  for (const [k, cat, label, line] of [
    ['noQuests', 'QUEST', 'Show Quests', 'The Quests category at the top of Guest Rooms.'],
    ['noEc', 'EC', 'Show EC Events', 'The Event Creator games at the top of Guest Rooms.'],
  ]) {
    tick('set:' + k, CX0 + 2, y, !S.rooms[k], label, () => {
      S.rooms[k] = !S.rooms[k];
      if (S.rooms.cat === cat) S.rooms.cat = 'all';
      saveSettings();
    });
    text(CX0 + 21, y + 14, line, COL.dim);
    y += 33;
  }
  y -= 2;
  rect(CX0, y, 342, y, COL.line);
  y += 8;
  text(CX0, y, 'Friends in Explore and Guest Rooms', COL.black, { bold: true });
  text(CX0, y + 13, 'Whose heads you see in Things to do and on rooms.', COL.dim);
  y += 31;

  for (const [k, label, lx, dx] of [
    ['all', 'Friends', 0, 12],
    ['fav', 'Favourites', 49, 70],
    ['none', 'Nobody', 116, 128],
  ]) {
    const x = CX0 + 4;
    text(x + lx, y, label, COL.black);
    glyph(x + dx, y + 17, S.todo.friends === k ? 'dot_on' : 'dot_off', COL.black);
    hit(x + lx - 3, y - 3, tw(label) + 6, 35, {
      id: 'set:friends:' + k,
      onClick: () => {
        S.todo.friends = k;
        saveSettings();
      },
    });
  }
}
