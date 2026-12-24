'use strict';

const GUEST_CATEGORIES = [
  ['all', 'All Categories'],
  ['QUEST', 'Quests'],
  ['EC', 'EC Events'],
].concat(ROOM_CATS);
const catName = id => (GUEST_CATEGORIES.find(c => c[0] === id) || [, ''])[1];
const QUEST_ROOMS = [
  {
    id: 'quest:0',
    cat: 'QUEST',
    quest: 'The Rise of Frostmere',
    name: 'Bare Town Square',
    owner: 'Frostmere',
    desc: '',
    count: 34,
    cap: 50,
    door: 'open',
  },
];
const ecGames = () => GUEST.filter(g => g.cat === 'EC');
const byCount = list => list.slice().sort((a, b) => b.count - a.count);
const blockRooms = cat => (cat === 'QUEST' ? QUEST_ROOMS : byCount(ecGames()));
setInterval(() => {
  for (const q of QUEST_ROOMS)
    if (Math.random() < 0.15)
      q.count = Math.min(q.cap, Math.max(0, q.count + Math.round((Math.random() - 0.5) * 4)));
}, 3500);

function guestDropdown(rowY) {
  if (S.rooms.view === 'search') return searchBar(rowY);
  if (['own', 'edit', 'wings'].includes(S.rooms.view)) return ownDropdown(rowY);
  dropDown('guestcat', CX0, rowY, GUEST_DD_X1, S.rooms.cat, GUEST_CATEGORIES, k => {
    S.rooms.cat = k;
    S.rooms.view = null;
    S.rooms.open.cat = null;
    SCROLL.guest = 0;
    E.focus = null;
  });
}

GLYPHS.dd_arrow = ['#########', '.#######.', '..#####..', '...###...', '....#....'];
function ownDropdown(rowY) {
  const id = 'guestcat',
    x0 = CX0,
    x1 = GUEST_DD_X1,
    lit = isHover(id),
    ink = lit ? COL.black : '#474747';
  capBox(x0, rowY, x1, 20, lit ? null : '#b9b9b9', ink);
  for (let y = rowY + 3; y <= rowY + 17; y += 2) rect(x1 - 17, y, x1 - 17, y, ink);
  glyph(x1 - 13, rowY + 8, 'dd_arrow', ink);
  text(x0 + 8, rowY + 7, 'All Categories', ink);
  hit(x0, rowY, x1 - x0 + 1, 20, {
    id,
    onClick: () => {
      Object.assign(S.rooms, { view: null, wing: null, cat: 'all' });
      S.rooms.open.cat = null;
      SCROLL.guest = 0;
      E.focus = null;
      S.dd = id;
    },
  });
}

GLYPHS.mag = ['.###....', '#...#...', '#...#...', '#...#...', '.####...', '....##..', '.....##.', '......##'];
function searchBar(rowY) {
  const x0 = CX0,
    x1 = GUEST_DD_X1,
    h = 20,
    ty = rowY + 7,
    tx = x0 + 8,
    right = x1 - 21;
  const go = () => {
    S.rooms.query = E.inputs.search.value.trim();
    S.rooms.open.search = null;
    E.focus = null;
    SCROLL.guest = 0;
  };
  E.inputs.search.onEnter = go;
  capBox(x0, rowY, x1, h, null);
  dotsV(x1 - 17, rowY + 3, rowY + 17);
  glyph(x1 - 12, rowY + 6, 'mag', isHover('dosearch') ? COL.teal : COL.black);
  hit(x1 - 16, rowY, 17, h, { id: 'dosearch', onClick: go });
  const v = E.inputs.search.value,
    focused = E.focus === 'search',
    off = Math.max(0, tw(v) + 2 - (right - tx));
  pushView(x0 + 4, rowY + 1, right, rowY + h - 2, 0, 0);
  const w = v ? text(tx - off, ty, v, COL.black) : 0;
  if (!v && !focused) text(tx, ty, 'Room or Habbo name', COL.mid);
  if (focused && E.caretOn) rect(tx - off + w, ty - 1, tx - off + w, ty + 9, COL.black);
  popView();
  hit(x0, rowY, x1 - 16 - x0, h, {
    id: 'input:search',
    cursor: 'text',
    onClick: () => {
      E.focus = 'search';
    },
  });
}

function guestTopRow(rowY) {
  const v = S.rooms.view;
  GUEST_ICONS.forEach(([k, on, off], i) => {
    const cx = CX1 - 9 - (1 - i) * 22,
      id = 'gicon:' + k,
      lit = v === k || isHover(id),
      sp = lit ? on : off;
    spr(sp, cx - (sw(sp) >> 1), rowY + 10 - (sh(sp) >> 1));
    hit(cx - 10, rowY, 21, 21, {
      id,
      onClick: () => {
        S.rooms.view = v === k ? null : k;
        if (S.rooms.view === 'search') S.rooms.cat = 'all';
        SCROLL.guest = 0;
        E.focus = S.rooms.view === 'search' ? 'search' : null;
        S.dd = null;
      },
    });
  });
  ownRoomsButton(GUEST_DD_X1 + 6, rowY);
}

function guestOverview(y) {
  const picks = guestList('top'),
    n = picks.length;
  text(CX0, y, 'Recommended Rooms', COL.black, { bold: true });
  const rl = 'Refresh',
    rw = tw(rl);
  text(CX1 - rw + 1, y, rl, isHover('recrefresh') ? COL.teal : UI.link, { ul: true });
  hit(CX1 - rw - 1, y - 2, rw + 4, 12, {
    id: 'recrefresh',
    onClick: () => {
      S.rooms.recAt = ((S.rooms.recAt || 0) + 3) % n;
      S.rooms.open.rec = null;
    },
  });
  y += 17;
  const start = S.rooms.recAt || 0,
    recs = roomsWithSpace([0, 1, 2].map(i => picks[(start + i) % n]));
  recs.forEach(r => {
    y += guestRow(r, y, 'rec', CX1 + 1) + 3;
  });
  if (!recs.length) {
    text(CX0, y + 2, 'Every recommended room is full right now.', COL.mid);
    y += 18;
  }
  y += 4;
  rect(CX0, y, CX1, y, COL.line);
  text(CX0, y + 7, 'Guest Rooms', COL.black, { bold: true });
  y += 24;
  const open = id => () => {
    S.rooms.cat = id;
    S.rooms.open.cat = null;
    SCROLL.guest = 0;
  };
  const busy = id => blockRooms(id).some(g => g.count > 0),
    mid = (ROW_X0 + CX1 + 1) >> 1;
  catBlock('gcat:QUEST', ROW_X0, mid - 3, y, 'quest_icon', 'Quests', busy('QUEST'), open('QUEST'));
  catBlock('gcat:EC', mid + 3, CX1 + 1, y, 'ec', 'EC Events', busy('EC'), open('EC'));
  y += CAT_BLOCK_H + 6;
  for (const [id, name] of ROOM_CATS) {
    const busy = GUEST.some(g => g.cat === id && g.count > 0);
    catRow('gcat:' + id, ROW_X0, y, CX1 + 1, name, busy, () => {
      S.rooms.cat = id;
      S.rooms.open.cat = null;
      SCROLL.guest = 0;
    });
    y += 18;
  }
  return y;
}

const CAT_BLOCK_H = 25;
function catBlock(id, x0, x1, y, icon, label, busy, onClick) {
  rrect(x0, y, x1, y + CAT_BLOCK_H - 1, 8, busy ? '#63c07f' : '#c0c0c0');
  spr(icon, x0 + 6, y + ((CAT_BLOCK_H - sh(icon)) >> 1));
  text(x0 + 6 + sw(icon) + 6, y + 9, label, COL.black, { bold: true });
  if (!E.dry)
    E.ctx.drawImage(E.sprites[busy ? 'catrow_green_r' : 'catrow_grey_r'], 6, 4, 51, 9, x1 - 56, y + 8, 51, 9);
  hit(x0, y, x1 - x0 + 1, CAT_BLOCK_H, { id, onClick });
}

function guestCategory(y) {
  y = guestTitle(y, catName(S.rooms.cat));
  const block = S.rooms.cat === 'QUEST' || S.rooms.cat === 'EC';
  const rows = roomsWithSpace(block ? blockRooms(S.rooms.cat) : guestList(S.rooms.cat));
  let quest = null;
  rows.forEach(r => {
    if (r.quest && r.quest !== quest) {
      y += quest ? 7 : 1;
      quest = r.quest;
      text(ROW_X0 + 1, y, quest, COL.teal, { bold: true });
      y += 13;
    }
    y += guestRow(r, y, 'cat', CX1 + 1);
  });
  if (!rows.length && S.rooms.cat === 'EC' && !ecGames().length) {
    emptyNote(y + 6, 'No Event Creator games right now.', 'When one starts, it shows up here.');
    y += 60;
  } else if (!rows.length) {
    emptyNote(y + 6, 'No rooms with space here.', 'Press "Show Full Rooms" to see full rooms too.');
    y += 60;
  }
  return y;
}

function guestFav(y) {
  y = guestTitle(y, 'Favourites');
  const mine = [...FAV]
    .reverse()
    .map(id => anyRoom(id) || QUEST_ROOMS.find(q => q.id === id))
    .filter(r => r && r.cat !== 'EC');
  const rooms = roomsWithSpace(mine);
  rooms.forEach(r => {
    y += guestRow(r, y, 'fav', CX1 + 1);
  });
  if (!rooms.length) {
    if (mine.length)
      emptyNote(y + 6, 'Your favourite rooms are all full.', 'Press "Show Full Rooms" to see them anyway.');
    else
      emptyNote(
        y + 6,
        'No favourites yet.',
        'Press the star on any guest room and it will wait for you here.',
      );
    y += 66;
  }
  return y;
}

function guestSearch(y) {
  const q = (S.rooms.query || '').toLowerCase();
  if (!q) {
    y = guestTitle(y, 'Search Guest Rooms');
    text(CX0, y, '...', COL.dim);
    return y + 15;
  }
  const has = s => s.toLowerCase().includes(q);
  const all = roomsWithSpace(GUEST.concat(QUEST_ROOMS, OWN));
  const byName = all.filter(r => has(r.name));
  const byOwner = all.filter(r => has(ownerName(r)) && !byName.includes(r));
  const blocks = [];
  if (byName.length) blocks.push(['Guest Rooms called "' + S.rooms.query + '"', byName]);
  for (const o of [...new Set(byOwner.map(ownerName))])
    blocks.push(['Rooms owned by ' + o, byOwner.filter(r => ownerName(r) === o)]);
  for (const [title, list] of blocks) {
    y = guestTitle(y, fit(title, CX1 - CX0, true));
    list.forEach(r => {
      y += guestRow(r, y, 'search', CX1 + 1);
    });
    y += 6;
  }
  if (!blocks.length) {
    text(CX0, y, fit('No guest rooms found for "' + S.rooms.query + '".', CX1 - CX0), COL.black);
    y += 14;
  }
  return y;
}

const OWN_BTN_H = 18;
function guestOwn(y) {
  if (S.rooms.wing && WINGS.includes(S.rooms.wing)) return guestWing(y, S.rooms.wing);
  y += 3;
  const ww = tw('Manage Wings', true) + 16,
    cw = tw('Create Room', true) + 16,
    wx = CX1 - 8 - ww + 1,
    cx = wx - 5 - cw;
  const by = y - 5,
    rom = 'roomomatic_small';
  spr(rom, cx - 5 - sw(rom), by + ((OWN_BTN_H - sh(rom)) >> 1));
  button('create', cx, by, 'Create Room', { h: OWN_BTN_H, onClick: () => roomPage(null) });
  button('wings', wx, by, 'Manage Wings', { h: OWN_BTN_H, onClick: openWingsPage });
  y = guestTitle(y, 'Your Rooms') + 3;
  for (const w of WINGS) {
    const busy = OWN.some(r => r.wing === w && r.count > 0);
    catRow('wing:' + w, ROW_X0, y, CX1 + 1, w, busy, () => {
      S.rooms.wing = w;
      S.rooms.open.own = null;
      SCROLL.guest = 0;
    });
    y += 18;
  }
  if (WINGS.length) y += 4;
  OWN.filter(r => !r.wing || !WINGS.includes(r.wing)).forEach(r => {
    y += guestRow(r, y, 'own', CX1 + 1);
  });
  if (!OWN.length) {
    emptyNote(y + 6, 'No rooms yet.', 'Press "Create Room" to make your first one.');
    y += 66;
  }
  return y;
}

function guestRow(r, y, key, x1) {
  x1 = x1 || X1 - 20;
  const x0 = ROW_X0,
    pw = pillWidth(),
    pe = x1 - pw - 4;
  const id = 'row:' + key + ':' + r.id,
    open = S.rooms.open[key] === r.id;
  pill(x0, y, pe, open ? UI.rowHover : UI.rowPill);
  hit(x0, y, pe - x0 + 1, 16, {
    id,
    onClick: () => {
      S.rooms.open[key] = open ? null : r.id;
    },
  });
  let tx = x0 + 9;
  if (r.door && r.door !== 'open') {
    const lk = r.door === 'bell' ? 'lock_bell' : 'lock_pw';
    spr(lk, x0 + 7, y + 5);
    tx = x0 + 7 + sw(lk) + 4;
  }
  const fr = key === 'rec' ? friendsIn(r) : [],
    hw = headsWidth(fr);
  text(tx, y + 4, fit(r.name, pe - 4 - tx - 3 - (hw ? hw + 6 : 0)), COL.black);
  if (hw)
    roomHeads(r, fr, pe - 7, y - 4, 20, () => {
      S.rooms.open[key] = open ? null : r.id;
    });
  countPill('rowbtn:' + key + ':' + r.id + ':go', x1, y, r.count, r.cap, {
    full: r.count >= r.cap && r.owner !== 'you',
    onClick: () => goGuest(r),
  });
  if (open) drawRoomInfo(r, x0, x1, y + 22, key);
  return rowH(r, key);
}

const DOOR_PIC = { open: 'door_open', bell: 'door_closed', pw: 'door_password' };
const INFO_TX = 64;
function roomInfoLines(r, x0, x1) {
  return r.desc ? wrap(r.desc, x1 - 8 - (x0 + INFO_TX)).slice(0, 4) : [];
}
function roomInfoH(r, x0, x1) {
  return Math.max(78, 45 + roomInfoLines(r, x0, x1).length * 11);
}
function rowH(r, key) {
  const x0 = ROW_X0,
    x1 = CX1 + 1;
  return S.rooms.open[key] === r.id ? 18 + roomInfoH(r, x0, x1) + 8 : 18;
}

function drawRoomInfo(r, x0, x1, y, key) {
  const h = roomInfoH(r, x0, x1),
    own = r.owner === 'you',
    ec = r.cat === 'EC',
    tx = x0 + INFO_TX;
  rrect(x0 + 1, y + 1, x1 + 1, y + h + 1, 3, COL.shade);
  rrect(x0, y, x1, y + h, 3, bubbleFill(), COL.black);
  bubbleNotch(x0 + 30, y);
  const door = DOOR_PIC[r.door] || 'door_open';
  spr(door, x0 + 8 + ((48 - sw(door)) >> 1), y + h - 7 - sh(door));
  let yy = y + 8,
    right = 8;
  if (!ec) {
    const fid = 'gfav:' + key + r.id;
    spr(FAV.has(r.id) || isHover(fid) ? 'star_on' : 'star_off', x1 - 18, yy - 2);
    hit(x1 - 21, yy - 4, 17, 15, { id: fid, onClick: () => toggleFav(r.id) });
    right += 16;
  }
  text(tx, yy, fit(r.name, x1 - tx - right, true), COL.black, { bold: true });
  yy += 13;
  for (const l of roomInfoLines(r, x0, x1)) {
    text(tx, yy, l, COL.black);
    yy += 11;
  }
  const oy = y + h - 21;
  text(tx + text(tx, oy + 4, 'Owner: ', COL.dim), oy + 4, ownerName(r), COL.black);
  if (own) {
    const mw = tw('Modify', true) + 12;
    button('modify:' + key + r.id, x1 - 7 - mw, oy, 'Modify', { small: true, onClick: () => roomPage(r) });
  } else {
    const fid = 'report:' + key + r.id,
      red = REPORTED.has(r.id) || isHover(fid);
    spr(red ? 'flag_on' : 'flag_off', x1 - 20, oy + 1);
    hit(x1 - 21, oy, 15, 15, {
      id: fid,
      onClick: () => {
        REPORTED.add(r.id);
      },
    });
  }
}

function roomPage(r) {
  openRoomForm(r);
  S.rooms.form.banned = r && r.banned ? r.banned.slice() : [];
  S.rooms.form.banAdd = false;
  E.inputs.banname.value = '';
}

function drawRoomForm() {
  const d = S.rooms.form,
    rowY = BOX_Y + 4;
  d.banned = d.banned || [];
  const submit = () => {
    const name = E.inputs.rname.value.trim();
    if (!name) {
      d.page = 1;
      d.err = 'Your room needs a name.';
      E.focus = 'rname';
      return;
    }
    if (d.door === 'pw') {
      const pw = E.inputs.rpw.value,
        pw2 = E.inputs.rpw2.value;
      if (!pw && !d.id) {
        d.page = 2;
        d.err = 'Choose a password.';
        E.focus = 'rpw';
        return;
      }
      if (pw !== pw2) {
        d.page = 2;
        d.err = 'The passwords are not the same.';
        E.focus = 'rpw2';
        return;
      }
    }
    const data = {
      name,
      desc: E.inputs.rdesc.value.trim(),
      cat: d.cat,
      wing: d.wing,
      cap: d.cap,
      door: d.door,
      rejoin: d.rejoin,
      queue: d.queue,
      multi: d.multi,
      hobba: d.hobba,
      furni: d.furni,
      banned: d.banned.slice(),
    };
    if (d.id)
      Object.assign(
        OWN.find(o => o.id === d.id),
        data,
      );
    else OWN.push(Object.assign({ id: 'own:' + Date.now(), count: 0, owner: 'you' }, data));
    save();
    formReturn();
  };
  E.inputs.rpw.onEnter = () => {
    E.focus = 'rpw2';
  };
  E.inputs.rpw2.onEnter = submit;
  E.inputs.rname.onEnter = () => {
    d.page = 2;
    d.err = '';
    E.focus = null;
  };
  const top = formChrome(d.id ? 'Modify Room' : 'Create Room', formReturn) - 3;
  if (d.page === 1) formPage1(d, top + 3);
  else roomFormPage2(d, top);
  const py = FORM_BOTTOM - 14,
    cx = (FX0 + FX1) >> 1;
  text(cx, py, d.page + '/2', COL.black, { bold: true, center: true });
  if (d.page === 1) text(cx - 30, py, '< Previous', COL.mid, { bold: true, ul: true, right: true });
  else
    link(
      'form:prev',
      cx - 30 - tw('< Previous', true),
      py,
      '< Previous',
      () => {
        d.page = 1;
        d.err = '';
      },
      { bold: true, color: COL.black },
    );
  if (d.page === 2) text(cx + 30, py, 'Next >', COL.mid, { bold: true, ul: true });
  else
    link(
      'form:next',
      cx + 30,
      py,
      'Next >',
      () => {
        if (!E.inputs.rname.value.trim()) {
          d.err = 'Your room needs a name.';
          return;
        }
        d.page = 2;
        d.err = '';
        E.focus = null;
        S.dd = null;
      },
      { bold: true, color: COL.black },
    );
  const by = FORM_BOTTOM + 12;
  const bx = button('form:cancel', 24, by, 'Cancel', { onClick: formReturn });
  if (d.id && d.page === 2)
    button('form:delete', bx + 8, by, 'Delete', {
      onClick: () => {
        S.dialog = { kind: 'confirmDelete', id: d.id, prev: null };
      },
    });
  okButton('form:ok', 337 - tw('OK', true) - 24, by, submit);
  guestDropdown(rowY);
}

function roomFormPage2(d, top) {
  const x = FX0,
    xr = FX1,
    cx = 190,
    colR = cx - 12;
  let y = top;
  text(x, y, 'Door status', COL.black, { bold: true });
  y += 14;
  for (const [k, label] of [
    ['open', 'Open'],
    ['bell', 'Doorbell'],
    ['pw', 'Password protected:'],
  ]) {
    radio('door:' + k, x, y, d.door === k, label, () => {
      d.door = k;
      d.err = '';
      if (k === 'pw') E.focus = 'rpw';
    });
    y += 14;
  }
  if (d.door === 'pw') {
    field('rpw', x + 14, y - 2, colR, E.inputs.rpw.value, {
      masked: true,
      fill: COL.white,
      placeholder: d.id ? 'New password' : 'Password',
    });
    field('rpw2', x + 14, y + 19, colR, E.inputs.rpw2.value, {
      masked: true,
      fill: COL.white,
      placeholder: 'Confirm password',
    });
  }
  const lw = text(cx, top, 'Banned Users', COL.black, { bold: true });
  const px = cx + lw + 5;
  button('ban:plus', px, top - 4, '', {
    small: true,
    w: 15,
    onClick: () => {
      d.banAdd = !d.banAdd;
      E.inputs.banname.value = '';
      E.focus = d.banAdd ? 'banname' : null;
      SCROLL.banlist = 0;
    },
  });
  spr('ui_plus', px + 3, top - 1);
  const bt = top + 15,
    bb = top + 93;
  rect(cx, bt, xr, bb, COL.black);
  rect(cx + 1, bt + 1, xr - 1, bb - 1, COL.white);
  const name = E.inputs.banname.value.trim();
  const canAdd = !!name && !d.banned.some(b => b.toLowerCase() === name.toLowerCase());
  const add = () => {
    if (!canAdd) return;
    d.banned.unshift(name);
    E.inputs.banname.value = '';
    d.banAdd = false;
    E.focus = null;
  };
  E.inputs.banname.onEnter = add;
  const lx1 = xr - 18,
    contentH = 6 + (d.banAdd ? 23 : 0) + d.banned.length * 14;
  scrollArea(
    'banlist',
    cx + 1,
    bt + 1,
    lx1,
    bb - 1,
    contentH,
    () => {
      let yy = bt + 4;
      if (d.banAdd) {
        const aw = tw('Add', true) + 12;
        field('banname', cx + 4, yy, lx1 - aw - 6, E.inputs.banname.value, {
          placeholder: 'Habbo name',
          fill: COL.white,
        });
        button('ban:add', lx1 - aw - 1, yy + 1, 'Add', { small: true, dim: !canAdd, onClick: add });
        yy += 23;
      }
      for (const b of d.banned) {
        const rw = tw('Remove');
        text(cx + 7, yy + 2, fit(b, lx1 - cx - 7 - rw - 10), COL.black);
        link(
          'unban:' + b,
          lx1 - 2,
          yy + 2,
          'Remove',
          () => {
            d.banned = d.banned.filter(k => k !== b);
          },
          { right: true, color: COL.red },
        );
        yy += 14;
      }
      if (!d.banned.length && !d.banAdd) {
        text(cx + 7, yy + 2, 'Nobody is banned.', COL.mid);
        text(cx + 7, yy + 15, 'Press + to add one.', COL.mid);
      }
    },
    [xr - 15, bt + 3, bb - 3],
  );
  y = bb + 5;
  if (d.err) {
    text(x, y, d.err, COL.red);
    y += 10;
  }
  rect(x, y, xr, y, COL.line);
  y += 5;
  const wrapTick = (id, on, label, onClick) => {
    tick(id, x + 2, y, on, '', onClick);
    const lines = wrap(label, xr - x - 21);
    lines.forEach((l, i) => text(x + 21, y + 1 + i * 11, l, COL.black));
    hit(x + 19, y - 2, xr - x - 19, lines.length * 11 + 2, { id: id + ':label', onClick });
    y += lines.length * 11 + 5;
  };
  wrapTick(
    'hobba',
    d.hobba,
    'Player Moderators (called Hobbas) moderate all private rooms by default, you can opt out',
    () => {
      d.hobba = !d.hobba;
    },
  );
  wrapTick('furni', d.furni, 'Let other people move and leave furniture in the room.', () => {
    d.furni = !d.furni;
  });

  rect(x, y, xr, y, COL.line);
  y += 6;
  text(x, y, 'Room roles', COL.black, { bold: true });
  text(x, y + 12, 'Choose who can do what in this room.', COL.black);
  const bw = tw('Roles', true) + 11;
  button('roles', xr - bw, y + 2, 'Roles', { w: bw, onClick: () => {} });
  if (!d.id) return;
  y += 24;
  rect(x, y, xr, y, COL.line);
  y += 5;
  const rx = button('rights:reset', x, y, 'Reset', { onClick: () => {} }) + 12;
  const rl = wrap('Remove all rights to this room from other users.', xr - rx);
  rl.forEach((l, i) => text(rx, y + (rl.length === 1 ? 5 : 0) + i * 11, l, COL.black));
}

const GB_CORNER = [
  [346, 0],
  [347, 0],
  [347, 1],
];
const GB_H = 18;
function backBar(label, onClick) {
  const y = TY + GB_H;
  E.ctx.drawImage(E.img.bar_public, 3, y);
  GB_CORNER.forEach(([x, dy]) => rect(3 + x, y + dy, 3 + x, y + dy, '#9bbcc7'));
  rect(47, y + 2, 115, y + 13, COL.panel);
  text(50, y + 5, label, '#336666', { bold: true });
  barHit('backbar', y, onClick);
}

function drawRooms() {
  if (S.settings) return drawSettings();
  if (S.rooms.view || S.rooms.cat === 'all') return drawRoomLists();
  const top = BOX_Y + GB_H;
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  hotelViewBar();
  backBar('Guest Rooms', () => {
    S.rooms.cat = 'all';
    S.rooms.open.cat = null;
    S.dd = null;
    SCROLL.guest = 0;
  });
  scrollArea(
    'guest',
    11,
    top,
    349,
    GUEST_BOTTOM,
    S.guestH || 300,
    () => {
      const rowY = top + 4;
      guestTopRow(rowY);
      let y = rowY + 27;
      rect(CX0, y, CX1, y, COL.line);
      y = guestCategory(y + 7);
      S.guestH = y - top + 6;
      guestDropdown(rowY);
    },
    [336, top + 2, GUEST_BOTTOM - 3],
  );
}
