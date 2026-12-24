'use strict';

const X0 = 14,
  X1 = NAV_W - 16,
  PY1 = NAV_H - 16;
const TY = 85;

const STORE = 'habbo-navigator-mock-v10';

const S = {
  tab: 'public',
  pub: { open: null, scrollTo: null, show: 'all' },
  rooms: {
    sub: 'browse',
    cat: 'all',
    view: null,
    recAt: 0,
    query: '',
    open: { browse: null, search: null, own: null, fav: null, ec: null },
  },
  hideFull: false,
  dialog: null,
  dd: null,
  ddDraw: null,
  shown: true,
};
let PUBLIC = [],
  GUEST = [],
  OWN = [],
  WINGS = [],
  FAV = new Set(),
  FAVPUB = [];
let WING_META = {};
const REPORTED = new Set();
E.inputs.search = { value: '', max: 30 };

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

function seed() {
  PUBLIC = clone(PUBLIC_ROOMS_SEED);
  GUEST = [];
  for (const cat of Object.keys(GUEST_SEED))
    GUEST_SEED[cat].forEach((r, i) =>
      GUEST.push({
        id: cat + ':' + i,
        cat,
        name: r[0],
        owner: r[1],
        desc: r[2],
        count: r[3],
        cap: r[4],
        door: r[5],
      }),
    );
  EC_SEED.forEach((r, i) =>
    GUEST.push({
      id: 'EC:' + i,
      cat: 'EC',
      name: r[0],
      owner: r[1],
      desc: r[2],
      count: r[3],
      cap: r[4],
      door: 'open',
    }),
  );
  OWN = OWN_SEED.map((r, i) => ({
    id: 'own:' + i,
    name: r[0],
    door: r[1],
    count: r[2],
    cap: r[3],
    wing: r[4],
    desc: r[5],
    cat: r[6],
    owner: 'you',
    rejoin: true,
    queue: true,
    multi: false,
  }));
  WINGS = WINGS_SEED.slice();
  WING_META = Object.fromEntries(WINGS.map(w => [w, { public: true, habbos: [] }]));
  FAV = new Set(FAV_SEED.map(n => (GUEST.find(g => g.name === n) || {}).id).filter(Boolean));
  FAVPUB = FAV_PUBLIC_SEED.slice();
}

function save() {
  try {
    localStorage.setItem(
      STORE,
      JSON.stringify({ own: OWN, wings: WINGS, wingMeta: WING_META, fav: [...FAV], favPub: FAVPUB }),
    );
  } catch {}
}

function restore() {
  seed();
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (!d) return;
    OWN = d.own;
    WINGS = d.wings;
    WING_META = d.wingMeta || WING_META;
    FAV = new Set(d.fav);
    FAVPUB = d.favPub || FAV_PUBLIC_SEED.slice();
  } catch (e) {
    seed();
  }
}

const pub = id => PUBLIC.find(r => r.id === id);
const anyRoom = id => GUEST.find(r => r.id === id) || OWN.find(r => r.id === id);

function subRooms(r) {
  const one = (name, count, cap) => ({ name, count, cap });
  if (r.copies) return r.copies.map((c, i) => one(i ? r.name + ' (' + (i + 1) + ')' : r.name, c, r.cap));
  if (r.modes)
    return r.modes.flatMap(m =>
      m.copies
        ? m.copies.map((c, i) => one(i ? m.name + ' (' + (i + 1) + ')' : m.name, c, m.cap))
        : [one(m.name, m.count, m.cap)],
    );
  if (r.rooms) return r.rooms;
  return [one(r.name, r.count, r.cap)];
}
const total = r => subRooms(r).reduce((a, s) => a + s.count, 0);
const totalCap = r => subRooms(r).reduce((a, s) => a + s.cap, 0);
const isFull = r => subRooms(r).every(s => s.count >= s.cap);
const visible = list => (S.hideFull ? list.filter(r => !isFull(r)) : list);

function dialog(d) {
  S.dialog = d;
  S.dd = null;
}
function closeDialog() {
  S.dialog = null;
  E.focus = null;
  S.dd = null;
}

function goPublic(name, full) {
  if (full) dialog({ kind: 'full', name });
}

function goGuest(r) {
  if (r.count >= r.cap && r.owner !== 'you') dialog({ kind: 'full', name: r.name });
}

function toggleFav(id) {
  FAV.has(id) ? FAV.delete(id) : FAV.add(id);
  save();
}

function drawFrame() {
  E.ctx.drawImage(E.img.chrome, 0, 0);
  rrect(10, TY - 7, 351, 441, 5, COL.panel, COL.black, 'blbr');
  E.ctx.drawImage(S.tab === 'public' ? E.img.top_public : E.img.top_rooms, 3, 26);
  hit(11, 29, 170, TY - 29, {
    id: 'tab:public',
    onClick: () => {
      S.tab = 'public';
      S.dd = null;
    },
  });
  hit(182, 29, 169, TY - 29, {
    id: 'tab:rooms',
    onClick: () => {
      S.tab = 'rooms';
      S.dd = null;
      Object.assign(S.rooms, { view: null, cat: 'all', wing: null });
      for (const k in S.rooms.open) S.rooms.open[k] = null;
      SCROLL.guest = 0;
      E.focus = null;
    },
  });
  hit(337, 5, 15, 15, { id: 'close', onClick: () => setOpen(false) });
  hit(20, 0, 310, 24, { id: 'titlebar', cursor: 'move', onDown: (x, y, e) => startWindowDrag(e) });
}

function page(y0) {
  rrect(X0, y0, X1, PY1, 4, COL.page, COL.black);
}

function emptyNote(y, a, b) {
  spr('frank_small_01', 30, y);
  text(64, y + 12, a, COL.black, { bold: true });
  for (const [i, l] of wrap(b, 250).entries()) text(64, y + 24 + i * 11, l, COL.dim);
}

const BOX_Y = TY + 22,
  CX0 = 19,
  CX1 = 331;

function publicGroups() {
  if (S.pub.show === 'fav')
    return [[null, visible(FAVPUB.slice().reverse().map(pub).filter(Boolean))]].filter(([, l]) => l.length);
  const byBusy = list => visible(list.sort((a, b) => total(b) - total(a)));
  return [[null, byBusy(PUBLIC.filter(r => !r.cat))]]
    .concat(PUBLIC_CATS.map(c => [c, byBusy(PUBLIC.filter(r => r.cat === c.id))]))
    .filter(([, l]) => l.length);
}

const HC_FRAME = '#ffcc00';

function notch(cx, y) {
  for (let i = 0; i <= 5; i++) {
    const yy = y - 5 + i;
    rect(cx - i, yy, cx - i, yy, COL.black);
    rect(cx + i, yy, cx + i, yy, COL.black);
    if (i > 0) rect(cx - i + 1, yy, cx + i - 1, yy, COL.white);
  }
  rect(cx - 4, y, cx + 4, y, COL.white);
}

function overflowChips(name, copies, cap, x0, y, label, x1, gates) {
  x1 = x1 || CX1 - 8;
  const lw = text(x0, y + 4, label || 'Overflow:', COL.dim),
    left = x0 + lw + 6;
  let cx = left;
  copies.slice(1).forEach((c, i) => {
    const n = String(i + 1).padStart(2, '0'),
      cid = 'chip:' + name + ':' + n,
      full = c >= cap;
    const gate = gates && gates[i + 1],
      need = gate && (PLAYER[gate[0]] || 0) < gate[1];
    const req = gate ? gate[1] + '+)' : '',
      pw = gate ? 22 + 5 + 14 + 1 + tw(req) + 5 : 22;
    const bw = badgeW(c),
      cw = pw + 4 + bw;
    if (cx > left && cx + cw > x1) {
      cx = left;
      y += 20;
    }
    const hov = isHover(cid) && !full && !need,
      ink = full || need ? COL.mid : COL.black;
    pill(cx, y, cx + pw - 1, hov ? UI.rowHover : UI.rowPill);
    text(cx + 11, y + 4, n, ink, { ul: hov, center: true });
    if (gate) {
      const k = 'skill_' + gate[0];
      text(cx + 22, y + 4, '(', ink);
      spr(k, cx + 27 + ((14 - sw(k)) >> 1), y + ((16 - sh(k)) >> 1));
      text(cx + 42, y + 4, req, ink);
    }
    badge(cx + pw + 3, y, c, cap);
    const room = name + ' (Overflow ' + n + ')';
    if (need)
      hit(cx, y, cw, 16, {
        id: cid,
        onClick: () => dialog({ kind: 'gated', name: room, skill: gate[0], level: gate[1] }),
      });
    else if (!full) hit(cx, y, cw, 16, { id: cid, onClick: () => goPublic(room) });
    cx += cw + 6;
  });
  return y + 18;
}

const ROW_X0 = X0 + 6;

const GUEST_ICONS = [
  ['search', 'gi_search', 'gi_search_grey'],
  ['fav', 'star_all', 'star_all_grey'],
];
const GUEST_BOTTOM = 440;
const GUEST_DD_X1 = CX0 + 152;
function drawRoomLists() {
  if (S.rooms.view === 'edit') return drawRoomForm();
  if (S.rooms.view === 'wings') return drawWingsPage();
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  hotelViewBar();
  const v = S.rooms.view;
  scrollArea(
    'guest',
    11,
    BOX_Y,
    349,
    GUEST_BOTTOM,
    S.guestH || 300,
    () => {
      const rowY = BOX_Y + 4;
      guestTopRow(rowY);
      let y = rowY + 27;
      rect(CX0, y, CX1, y, COL.line);
      y += 7;
      y =
        v === 'search'
          ? guestSearch(y)
          : v === 'own'
            ? guestOwn(y)
            : v === 'fav'
              ? guestFav(y)
              : S.rooms.cat === 'all'
                ? guestOverview(y)
                : guestCategory(y);
      S.guestH = y - BOX_Y + 6;
      guestDropdown(rowY);
    },
    [336, BOX_Y + 2, GUEST_BOTTOM - 3],
  );
}

function ownRoomsButton(x, y) {
  const id = 'ownrooms',
    on = S.rooms.view === 'own' || S.rooms.view === 'edit' || S.rooms.view === 'wings',
    lit = on || isHover(id),
    label = 'Own Room(s)';
  const icon = lit ? 'gi_own' : 'gi_own_blue_grey';
  const w = 7 + sw(icon) + 5 + tw(label) + 9,
    ink = lit ? COL.black : '#474747';
  capBox(x + 1, y + 1, x + w, 20, 'rgba(0, 0, 0, 0.12)', 'rgba(0, 0, 0, 0.12)');
  capBox(x, y, x + w - 1, 20, lit ? COL.panel : '#b9b9b9', ink);
  spr(icon, x + 7, y + 10 - (sh(icon) >> 1));
  text(x + 7 + sw(icon) + 5, y + 7, label, ink);
  hit(x, y, w, 20, {
    id,
    onClick: () => {
      S.rooms.view = S.rooms.view === 'own' ? null : 'own';
      S.rooms.wing = null;
      SCROLL.guest = 0;
      E.focus = null;
    },
  });
}

function sideLink(id, xRight, y, label, onClick) {
  const w = tw(label);
  text(xRight - w + 1, y, label, isHover(id) ? COL.teal : UI.link, { ul: true });
  hit(xRight - w - 1, y - 2, w + 4, 12, { id, onClick });
}

const roomsWithSpace = list => (S.hideFull ? list.filter(r => r.owner === 'you' || r.count < r.cap) : list);
const guestTitle = (y, t) => {
  text(CX0, y, t, COL.black, { bold: true });
  return y + 17;
};

function catRow(id, x0, y, x1, name, busy, onClick) {
  const c = busy ? 'green' : 'grey',
    l = 'catrow_' + c + '_l',
    m = 'catrow_' + c + '_m',
    rr = 'catrow_' + c + '_r';
  const lw = sw(l),
    rw = sw(rr);
  spr(l, x0, y);
  if (!E.dry) E.ctx.drawImage(E.sprites[m], 0, 0, 1, 16, x0 + lw, y, x1 - rw + 1 - (x0 + lw), 16);
  spr(rr, x1 - rw + 1, y);
  text(x0 + lw + 1, y + 4, name, COL.black);
  hit(x0, y, x1 - x0 + 1, 16, { id, onClick });
}

const ownerName = r => (r.owner === 'you' ? ME : r.owner);

function guestWing(y, w) {
  sideLink('wingback', CX1, y, 'Your Rooms', () => {
    S.rooms.wing = null;
    SCROLL.guest = 0;
  });
  y = guestTitle(y, w);
  const rooms = OWN.filter(r => r.wing === w);
  rooms.forEach(r => {
    y += guestRow(r, y, 'own', CX1 + 1);
  });
  if (!rooms.length) {
    emptyNote(y + 6, 'This wing is empty.', 'Edit a room to move it into this wing.');
    y += 66;
  }
  return y;
}

function guestList(cat) {
  if (cat === 'top')
    return TOP_PICKS.map(([n, c]) => GUEST.find(g => g.name === n && g.cat === c)).filter(Boolean);
  return GUEST.filter(g => g.cat === cat).sort((a, b) => b.count - a.count);
}

function dialogWindow(w, h, title) {
  const x0 = Math.floor((NAV_W - w) / 2),
    y0 = Math.max(4, Math.floor((NAV_H - h) / 2) - 6),
    x1 = x0 + w - 1,
    y1 = y0 + h - 1;
  hit(0, 0, NAV_W, NAV_H, { id: 'modal' });
  rrect(x0, y0, x1, y1, 7, COL.frame, COL.black);
  rect(x0 + 5, y0 + 2, x1 - 5, y0 + 2, COL.frameHi);
  rect(x0 + 2, y0 + 5, x0 + 2, y1 - 5, COL.frameHi);
  const tw0 = tw(title, true),
    tx0 = Math.floor((x0 + x1 - tw0) / 2);
  for (let yy = y0 + 5; yy <= y0 + 17; yy += 2)
    for (let xx = x0 + 9; xx <= x1 - 24; xx += 2)
      if (xx < tx0 - 6 || xx > tx0 + tw0 + 5) rect(xx, yy, xx, yy, '#eeeeee');
  text(tx0, y0 + 7, title, COL.white, { bold: true });
  closeBox('dlg:close', x1 - 19, y0 + 5, closeDialog);
  rrect(x0 + 6, y0 + 23, x1 - 6, y1 - 6, 4, COL.page, COL.black);
  return { x0: x0 + 6, y0: y0 + 23, x1: x1 - 6, y1: y1 - 6 };
}

function msgDialog(title, sprite, head, body) {
  const w = 250,
    lines = wrap(body, w - 40 - sw(sprite) - 20);
  const h = Math.max(sh(sprite) + 26, 42 + lines.length * 11) + 54;
  const b = dialogWindow(w, h, title);
  spr(sprite, b.x0 + 10, b.y0 + 10);
  const tx = b.x0 + sw(sprite) + 20;
  text(tx, b.y0 + 14, fit(head, b.x1 - tx - 8, true), COL.black, { bold: true });
  lines.forEach((l, i) => text(tx, b.y0 + 28 + i * 11, l, COL.dim));
  button('dlg:ok', b.x1 - 58, b.y1 - 24, 'OK', { w: 48, onClick: closeDialog });
}

const ROOM_CATS = GUEST_CATS.filter(c => c[0] !== 'top');

const FORM_BOTTOM = 403,
  FX0 = 30,
  FX1 = 331;
E.inputs.rpw2 = { value: '', max: 20 };

function openRoomForm(r) {
  E.inputs.rname = { value: r ? r.name : '', max: 26 };
  E.inputs.rdesc = { value: r ? r.desc : '', max: 90 };
  E.inputs.rpw = { value: '', max: 20 };
  E.inputs.rpw2 = { value: '', max: 20 };
  E.focus = 'rname';
  S.dd = null;
  S.rooms.form = {
    id: r ? r.id : null,
    page: 1,
    from: S.rooms.view === 'edit' ? 'own' : S.rooms.view,
    fromWing: S.rooms.wing,
    cat: r ? r.cat : 'Chat',
    wing: r ? r.wing : S.rooms.wing || null,
    cap: r ? r.cap : 25,
    door: r ? r.door : 'open',
    rejoin: r ? r.rejoin !== false : true,
    queue: r ? r.queue !== false : true,
    multi: r ? !!r.multi : false,
    hobba: r ? r.hobba !== false : true,
    furni: r ? !!r.furni : false,
    err: '',
  };
  S.rooms.view = 'edit';
}

function formReturn() {
  const d = S.rooms.form;
  S.rooms.view = d ? d.from : 'own';
  S.rooms.wing = d ? d.fromWing : null;
  E.focus = null;
  S.dd = null;
}

function formChrome(title, onReturn) {
  const rowY = BOX_Y + 4,
    y = rowY + 27;
  rrect(10, TY + 17, 351, FORM_BOTTOM, 5, COL.page, COL.black, 'blbr');
  rect(15, FORM_BOTTOM + 1, 346, FORM_BOTTOM + 1, '#9bbcc7');
  rect(14, FORM_BOTTOM + 1, 14, FORM_BOTTOM + 1, '#9bbcc7');
  rect(16, FORM_BOTTOM + 2, 345, FORM_BOTTOM + 2, '#9bbcc7');
  hotelViewBar();
  guestTopRow(rowY);
  rect(CX0, y, CX1, y, COL.line);
  text(CX0, y + 7, title, COL.black, { bold: true });
  return y + 26;
}

function okButton(id, x, y, onClick) {
  const w = tw('OK', true) + 24;
  button(id, x, y, 'OK', { w, onClick });
  rrect(x - 2, y - 2, x + w + 1, y + 17, 3, null, COL.black);
}

const RADIO = [
  '...###...',
  '.##...##.',
  '.#.....#.',
  '#.......#',
  '#.......#',
  '#.......#',
  '.#.....#.',
  '.##...##.',
  '...###...',
];
function radio(id, x, y, on, label, onClick) {
  RADIO.forEach((row, j) => {
    const a = row.indexOf('#'),
      b = row.lastIndexOf('#');
    if (b - a > 1) rect(x + a + 1, y + j, x + b - 1, y + j, COL.white);
    for (let i = 0; i < row.length; i++) if (row[i] === '#') rect(x + i, y + j, x + i, y + j, COL.black);
  });
  if (on) rect(x + 3, y + 3, x + 5, y + 5, COL.black);
  text(x + 14, y + 1, label, COL.black);
  hit(x - 2, y - 2, 17 + tw(label), 13, { id, onClick });
}

function formPage1(d, top) {
  const x = FX0,
    xr = FX1,
    mid = (FX0 + FX1) >> 1;
  let y = top;
  const label = (s, lx) => text(lx === undefined ? x : lx, y, s, COL.black, { bold: true });
  label('Room Name');
  y += 12;
  field('rname', x, y, xr, E.inputs.rname.value, {
    emoji: true,
    bold: true,
    placeholder: 'Give your room a name',
  });
  y += 21;
  if (d.err) {
    text(x, y - 2, d.err, COL.red);
    y += 10;
  }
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
  stepper('cap', x, y, d.cap, k => {
    d.cap = Math.min(50, Math.max(10, d.cap + k * 5));
  });
  y += 27;
  tick('rejoin', x + 2, y, d.rejoin, 'Allow users to rejoin this room on login', () => {
    d.rejoin = !d.rejoin;
  });
  y += 16;
  tick('queue', x + 2, y, d.queue, 'Allow users to queue', () => {
    d.queue = !d.queue;
  });
  y += 16;
  tick('multi', x + 2, y, d.multi, 'Multi-plane walking', () => {
    d.multi = !d.multi;
  });

  dropDown('dd:wing', mid + 5, ddY, xr, d.wing || '', [['', 'No wing']].concat(WINGS.map(w => [w, w])), k => {
    d.wing = k || null;
  });
  dropDown('dd:cat', x, ddY, mid - 5, d.cat, ROOM_CATS, k => {
    d.cat = k;
  });
}

const WING_LIMIT = 2;
function openWingsPage() {
  S.rooms.wingsDraft = { list: WINGS.slice(), meta: clone(WING_META), sel: WINGS[0] || 'new' };
  E.inputs.wingname = { value: WINGS[0] || '', max: 24 };
  E.inputs.wingadd = { value: '', max: 20 };
  S.rooms.view = 'wings';
  S.dd = null;
  E.focus = null;
}

function drawWingsPage() {
  const w = S.rooms.wingsDraft,
    x = FX0,
    xr = FX1,
    rowY = BOX_Y + 4;
  const back = () => {
    S.rooms.view = 'own';
    S.rooms.wing = null;
    E.focus = null;
    S.dd = null;
  };
  const isWing = w.list.includes(w.sel),
    meta = isWing ? w.meta[w.sel] : null;
  const pick = k => {
    w.sel = k;
    E.inputs.wingname.value = k === 'new' ? '' : k;
    E.inputs.wingadd.value = '';
    E.focus = k === 'new' ? 'wingname' : null;
  };
  let y = formChrome('Manage Wings', back);
  text(x, y, 'Your Wings', COL.black, { bold: true });
  text(xr, y, 'Wings: ' + w.list.length + '/' + WING_LIMIT, COL.black, { right: true });
  y += 14;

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
    const n = OWN.filter(o => o.wing === name).length,
      pubw = w.meta[name] && w.meta[name].public;
    row(
      name,
      ty => {
        const info = n + (n === 1 ? ' room' : ' rooms') + ' - ' + (pubw ? 'Public' : 'Private');
        text(x + 8, ty, fit(name, xr - x - 24 - tw(info), true), COL.black, { bold: true });
        text(xr - 8, ty, info, COL.black, { right: true });
      },
      () => pick(name),
    );
  }
  if (w.list.length < WING_LIMIT)
    row(
      'new',
      ty => text(x + 8, ty, 'Empty Wing. Give it a name, then press Create.', COL.black),
      () => pick('new'),
    );
  row(
    'buy',
    ty => text(x + 8, ty, 'Buy a New Wing (10 Habloons)', COL.black),
    () => {},
  );
  y += lh + 8;

  text(x, y, 'Wing Name', COL.black, { bold: true });
  y += 12;
  const name = E.inputs.wingname.value.trim();
  const canCreate = w.sel === 'new' && name && !w.list.includes(name) && w.list.length < WING_LIMIT;
  const cw = tw('Create', true) + 16,
    dw = tw('Delete', true) + 16;
  const create = () => {
    if (!canCreate) return;
    w.list.push(name);
    w.meta[name] = { public: false, habbos: [] };
    pick(name);
  };
  E.inputs.wingname.onEnter = create;
  field('wingname', x, y, xr - cw - dw - 12, E.inputs.wingname.value, {
    emoji: true,
    fill: COL.white,
    placeholder: w.sel === 'new' ? 'Name' : '',
  });
  button('wing:create', xr - dw - 6 - cw, y + 1, 'Create', { dim: !canCreate, onClick: create });
  button('wing:delete', xr - dw, y + 1, 'Delete', {
    dim: !isWing,
    onClick: () => {
      w.list = w.list.filter(k => k !== w.sel);
      delete w.meta[w.sel];
      pick(w.list[0] || 'new');
    },
  });
  y += 23;
  tick('wing:public', x + 2, y, !!(meta && meta.public), 'Public Wing', () => {
    if (meta) meta.public = !meta.public;
  });
  y += 18;

  text(x, y, 'Habbos who can add rooms', COL.black, { bold: true });
  y += 12;
  capBox(x, y, xr, 40, COL.white);
  if (!meta) text(x + 8, y + 6, 'Select a Wing to manage who can add rooms.', COL.black);
  else if (!meta.habbos.length) text(x + 8, y + 6, 'Nobody else can add rooms to this wing yet.', COL.dim);
  else
    meta.habbos.slice(0, 2).forEach((h, i) => {
      text(x + 8, y + 6 + i * 14, h, COL.black);
      link(
        'wingh:' + h,
        xr - 8,
        y + 6 + i * 14,
        'Remove',
        () => {
          meta.habbos = meta.habbos.filter(k => k !== h);
        },
        { right: true, color: COL.red },
      );
    });
  y += 45;
  const hv = E.inputs.wingadd.value.trim(),
    canAdd = !!meta && hv && !meta.habbos.includes(hv) && meta.habbos.length < 2;
  const aw = tw('Add Habbo', true) + 16;
  const add = () => {
    if (canAdd) {
      meta.habbos.push(hv);
      E.inputs.wingadd.value = '';
    }
  };
  E.inputs.wingadd.onEnter = add;
  field('wingadd', x, y, xr - aw - 6, E.inputs.wingadd.value, {
    fill: COL.white,
    placeholder: meta ? 'Habbo name' : '',
  });
  button('wing:addhabbo', xr - aw, y + 1, 'Add Habbo', { dim: !canAdd, onClick: add });

  const by = FORM_BOTTOM + 12;
  button('wings:cancel', 24, by, 'Cancel', { onClick: back });
  text(180, by + 4, 'Invitations (0)', COL.black, { bold: true, center: true });
  okButton('wings:ok', 337 - tw('OK', true) - 24, by, () => {
    OWN.forEach(o => {
      if (o.wing && !w.list.includes(o.wing)) o.wing = null;
    });
    WINGS = w.list.slice();
    WING_META = w.meta;
    save();
    back();
  });
  guestDropdown(rowY);
}

function drawDialogWindow() {
  const d = S.dialog;
  if (!d) return;
  E.regions = [];
  S.ddDraw = null;
  if (d.kind === 'full')
    msgDialog(
      'Room is full',
      'frank_small_01',
      d.name + ' is full.',
      'Try again in a minute, or pick a room with space.',
    );
  else if (d.kind === 'gated') {
    const skill = d.skill[0].toUpperCase() + d.skill.slice(1);
    msgDialog(
      skill + ' level ' + d.level,
      'locked_pw_small',
      'This room is locked.',
      d.name +
        ' only lets in Habbos with ' +
        skill +
        ' level ' +
        d.level +
        ' or higher. Your ' +
        skill +
        ' level is ' +
        (PLAYER[d.skill] || 0) +
        '.',
    );
  } else if (d.kind === 'confirmDelete') {
    const r = OWN.find(o => o.id === d.id);
    const b = dialogWindow(250, 110, 'Delete room');
    text(b.x0 + 10, b.y0 + 12, 'Delete ' + fit(r ? r.name : '', 150, true) + '?', COL.black, { bold: true });
    text(b.x0 + 10, b.y0 + 25, 'In the hotel this cannot be undone.', COL.dim);
    button('dlg:cancel', b.x1 - 120, b.y1 - 24, 'Keep it', {
      w: 56,
      onClick: () => {
        S.dialog = d.prev;
      },
    });
    button('dlg:ok', b.x1 - 58, b.y1 - 24, 'Delete', {
      w: 48,
      onClick: () => {
        OWN = OWN.filter(o => o.id !== d.id);
        if (S.rooms.view === 'edit') {
          formReturn();
          if (S.rooms.view !== 'own' && S.rooms.view !== 'fav') S.rooms.view = 'own';
        }
        save();
        closeDialog();
      },
    });
  }
  if (S.ddDraw) S.ddDraw();
}

function drift() {
  const nudge = (v, cap) => Math.min(cap, Math.max(0, v + Math.round((Math.random() - 0.5) * 4)));
  for (const r of PUBLIC) {
    if (r.copies) r.copies = r.copies.map(c => (Math.random() < 0.3 ? nudge(c, r.cap) : c));
    else if (r.modes)
      r.modes.forEach(m => {
        if (m.copies) m.copies = m.copies.map(c => (Math.random() < 0.3 ? nudge(c, m.cap) : c));
        else if (Math.random() < 0.3) m.count = nudge(m.count, m.cap);
      });
    else if (r.rooms)
      r.rooms.forEach(s => {
        if (Math.random() < 0.3) s.count = nudge(s.count, s.cap);
      });
    else if (Math.random() < 0.3) r.count = nudge(r.count, r.cap);
  }
  for (const g of GUEST) if (Math.random() < 0.15) g.count = nudge(g.count, g.cap);
}

let dragWin = null;
function startWindowDrag(e) {
  if (!e || e.clientX === undefined) return;
  const box = document.getElementById('navwin'),
    st = document.getElementById('stage').getBoundingClientRect();
  const b = box.getBoundingClientRect(),
    left = b.left - st.left,
    top = b.top - st.top;
  box.classList.add('placed');
  box.style.left = left + 'px';
  box.style.top = top + 'px';
  dragWin = { x: e.clientX - left, y: e.clientY - top };
}
window.addEventListener('mousemove', e => {
  if (!dragWin) return;
  const box = document.getElementById('navwin');
  box.style.left = e.clientX - dragWin.x + 'px';
  box.style.top = Math.max(0, e.clientY - dragWin.y) + 'px';
});
window.addEventListener('mouseup', () => {
  dragWin = null;
});

function setOpen(v) {
  S.shown = v;
  document.getElementById('navwin').style.display = v ? 'block' : 'none';
  document.body.classList.toggle('closed', !v);
}

function render() {
  S.ddDraw = null;
  drawWindow();
  if (S.tab === 'public') drawPublic();
  else drawRooms();
  if (S.ddDraw && !S.dialog) S.ddDraw();
  drawDialog();
}

E.onKey = e => {
  if (e.key === 'Escape' && (S.dd || S.dialog)) {
    if (S.dd) S.dd = null;
    else closeDialog();
    return true;
  }
  return false;
};
