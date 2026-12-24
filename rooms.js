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

function guestHome() {
  Object.assign(S.rooms, { view: null, wing: null, cat: 'all', query: '' });
  S.rooms.open.cat = null;
  S.dd = null;
  E.inputs.search.value = '';
  E.focus = null;
  SCROLL.guest = 0;
}
function guestView(k) {
  const on = S.rooms.view === k && !S.rooms.wing;
  Object.assign(S.rooms, { view: on ? null : k, wing: null, cat: 'all', query: '' });
  for (const q in S.rooms.open) S.rooms.open[q] = null;
  S.dd = null;
  E.inputs.search.value = '';
  E.focus = !on && k === 'search' ? 'search' : null;
  SCROLL.guest = 0;
}
const GBTN_Y = TY - 3,
  PANEL_Y = GBTN_Y + 26;

function guestButtons(state) {
  spr('gb_' + state, 3, GBTN_Y);
  [
    ['search', 11],
    ['own', 125],
    ['fav', 239],
  ].forEach(([k, x]) => hit(x, GBTN_Y + 2, 113, 24, { id: 'gbtn:' + k, onClick: () => guestView(k) }));
}
function guestPanel() {
  rect(11, PANEL_Y, 350, PANEL_Y + 39, COL.panel);
  spr('gb_panel', 3, PANEL_Y + 40);
  return PANEL_Y + 45;
}
function ownBar() {
  rect(11, PANEL_Y, 350, PANEL_Y + 19, COL.panel);
  spr('gb_foot', 3, PANEL_Y + 20);
  E.ctx.drawImage(E.img.bar_public, 26, 3, 19, 11, 29, PANEL_Y + 5, 19, 11);
  text(50, PANEL_Y + 7, 'Own Rooms', '#336666', { bold: true });
  hit(11, PANEL_Y, 340, 21, {
    id: 'ownbar',
    onClick: () => {
      Object.assign(S.rooms, { view: 'own', wing: null });
      S.rooms.open.own = null;
      S.dd = null;
      E.focus = null;
      SCROLL.guest = 0;
    },
  });
  return PANEL_Y + 27;
}
function searchPanel() {
  const end = guestPanel(),
    go = () => {
      S.rooms.query = E.inputs.search.value.trim();
      S.rooms.open.search = null;
      E.focus = null;
      SCROLL.guest = 0;
    };
  E.inputs.search.onEnter = go;
  text(23, PANEL_Y + 10, 'Search rooms by Habbo name or room name.', COL.black);
  field('search', 16, PANEL_Y + 23, 265, E.inputs.search.value, { fill: COL.page });
  button('dosearch', 292, PANEL_Y + 22, 'Search', { h: 17, w: 51, onClick: go });
  if (!isPress('dosearch')) spr('gb_searchbtn', 292, PANEL_Y + 22);
  if (S.rooms.query) text(ROW_X0 + 9, end + 9, 'Search Results.', COL.black, { bold: true });
  return end + 20;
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
    y += guestRow(r, y, 'rec', CX1 + 1) + 1;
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

  const blocks = [];
  if (!S.questsDone && !S.rooms.noQuests) blocks.push(['QUEST', 'quest_icon', 'Quests']);
  if (!S.rooms.noEc) blocks.push(['EC', 'ec', 'EC Events']);
  blocks.forEach(([id, icon, label], i) =>
    catBlock(
      'gcat:' + id,
      i ? mid + 3 : ROW_X0,
      i < blocks.length - 1 ? mid - 3 : CX1 + 1,
      y,
      icon,
      label,
      busy(id),
      open(id),
    ),
  );
  if (blocks.length) y += CAT_BLOCK_H + 6;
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
  y = guestTitle(y, 'Favourite Guest Rooms');
  const mine = [...FAV]
    .reverse()
    .map(id => anyRoom(id) || QUEST_ROOMS.find(q => q.id === id))
    .filter(r => r && r.cat !== 'EC');
  mine.forEach(r => {
    y += guestRow(r, y, 'fav', CX1 + 1);
  });
  if (!mine.length) {
    emptyNote(
      y + 6,
      'No favourites yet.',
      'Press the thumb on any guest room and it will wait for you here.',
    );
    y += 66;
  }
  return y;
}

function guestSearch(y) {
  const q = (S.rooms.query || '').toLowerCase();
  if (!q) return y;
  const has = s => s.toLowerCase().includes(q);
  const all = GUEST.concat(QUEST_ROOMS, OWN),
    byName = all.filter(r => has(r.name));
  const found = byName.concat(all.filter(r => has(ownerName(r)) && !byName.includes(r)));
  found.forEach(r => {
    y += guestRow(r, y, 'search', CX1 + 1);
  });
  if (!found.length) {
    text(23, y + 6, 'Your search did not match any rooms', COL.black);
    y += 20;
  }
  return y;
}

function ownPanel() {
  if (S.rooms.wing && WINGS.includes(S.rooms.wing)) return ownBar();
  const end = guestPanel(),
    y = PANEL_Y + 22;
  text(22, PANEL_Y + 10, 'Here you can create your own room!', COL.black);
  spr('roomomatic', 317, PANEL_Y + 5);
  const x = button('create', 16, y, 'Create Room', { h: 17, onClick: () => roomPage(null) }) + 6;
  button('wings', x, y, 'Manage Wings', { h: 17, onClick: openWingsPage });
  return end;
}
function guestOwn(y) {
  const wing = S.rooms.wing && WINGS.includes(S.rooms.wing) ? S.rooms.wing : null;
  y = guestTitle(y, wing || 'Your Rooms');
  if (wing) {
    const rooms = OWN.filter(r => r.wing === wing);
    rooms.forEach(r => {
      y += guestRow(r, y, 'own', CX1 + 1);
    });
    if (!rooms.length) {
      emptyNote(y + 6, 'This wing is empty.', 'Edit a room to move it into this wing.');
      y += 66;
    }
    return y;
  }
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
const INFO_W = CX1 + 2 - ROW_X0,
  INFO_TX = 43,
  INFO_FILL = '#e7e7e7';
function roomInfoLines(r) {
  const w = INFO_W - INFO_TX;
  return [
    wrap(r.name, w - (r.cat === 'EC' ? 8 : 25), true).slice(0, 2),
    r.desc ? wrap(r.desc, w - 8).slice(0, 4) : [],
  ];
}
function roomInfoH(r) {
  const [n, d] = roomInfoLines(r);
  return Math.max(62, 37 + n.length * 11 + d.length * 11 + (r.owner === 'you' ? 4 : 0));
}
function rowH(r, key) {
  const x0 = ROW_X0,
    x1 = CX1 + 1;
  return S.rooms.open[key] === r.id ? 18 + roomInfoH(r, x0, x1) + 8 : 18;
}

function drawRoomInfo(r, x0, xr, y, key) {
  const x1 = x0 + INFO_W - 1,
    h = roomInfoH(r),
    own = r.owner === 'you',
    tx = x0 + INFO_TX,
    [names, lines] = roomInfoLines(r);
  rrect(x0 + 1, y + 1, x1 + 1, y + h + 1, 3, COL.shade);
  rrect(x0, y, x1, y + h, 3, INFO_FILL, COL.black);
  bubbleNotch(x0 + 20, y, INFO_FILL);
  const door = (DOOR_PIC[r.door] || 'door_open') + '_s';
  spr(door, x0 + 5 + ((32 - sw(door)) >> 1), y + ((h + 1 - sh(door)) >> 1));
  if (r.cat !== 'EC') {
    const fid = 'gfav:' + key + r.id;
    spr(FAV.has(r.id) || isHover(fid) ? 'ic_thumb_on' : 'gi_fav_grey', x1 - 19, y + 8);
    hit(x1 - 22, y + 5, 19, 18, { id: fid, onClick: () => toggleFav(r.id) });
  }
  let yy = y + 11;
  for (const l of names) {
    text(tx, yy, l, COL.black, { bold: true });
    yy += 11;
  }
  yy += 1;
  for (const l of lines) {
    text(tx, yy, l, COL.black);
    yy += 11;
  }
  const oy = y + h - (own ? 23 : 22);
  text(tx + text(tx, oy + 4, 'Owner: ', COL.dim), oy + 4, ownerName(r), COL.black);
  if (own) {
    const mw = tw('Modify', true) + 12;
    button('modify:' + key + r.id, x1 - 5 - mw, oy, 'Modify', { small: true, onClick: () => roomPage(r) });
  } else {
    const fid = 'report:' + key + r.id,
      red = REPORTED.has(r.id) || isHover(fid);
    spr(red ? 'flag_on' : 'flag_off', x1 - 18, oy);
    hit(x1 - 19, oy - 1, 15, 15, {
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
  const d = S.rooms.form;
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
function backBar(label, onClick, y = TY + GB_H) {
  E.ctx.drawImage(E.img.bar_public, 3, y);
  GB_CORNER.forEach(([x, dy]) => rect(3 + x, y + dy, 3 + x, y + dy, '#9bbcc7'));
  rect(47, y + 2, 115, y + 13, COL.panel);
  text(50, y + 5, label, '#336666', { bold: true });
  barHit('backbar', y, onClick);
}

function drawRooms() {
  if (S.settings) return drawSettings();
  const v = S.rooms.view;
  if (v === 'edit' || v === 'wings') return v === 'edit' ? drawRoomForm() : drawWingsPage();
  const inCat = !v && S.rooms.cat !== 'all';
  rrect(10, TY + 17, 351, 441, 5, COL.page, COL.black, 'blbr');
  guestButtons(v || 'none');
  let top = PANEL_Y + 22;
  if (v === 'fav') top = PANEL_Y + 2;
  else if (v === 'search') top = searchPanel();
  else if (v === 'own') top = ownPanel();
  else {
    if (inCat) backBar('Guest Rooms', guestHome, PANEL_Y);
    else {
      E.ctx.drawImage(E.img.bar_public, 3, PANEL_Y);
      barHit('hotelview2', PANEL_Y, () => {});
    }
    hideFullLink('hidefull2', 344, PANEL_Y + 4);
  }
  const list =
    { search: guestSearch, own: guestOwn, fav: guestFav }[v] || (inCat ? guestCategory : guestOverview);
  scrollArea(
    'guest',
    11,
    top,
    349,
    GUEST_BOTTOM,
    S.guestH || 300,
    () => {
      S.guestH = list(top + (v === 'search' ? 0 : v ? 7 : 4)) - top + 6;
    },
    [336, top + (v === 'search' ? 0 : 2), GUEST_BOTTOM - 3],
  );
}

function formChrome(title) {
  rrect(10, TY + 17, 351, FORM_BOTTOM, 5, COL.page, COL.black, 'blbr');
  rect(14, FORM_BOTTOM + 1, 346, FORM_BOTTOM + 1, '#9bbcc7');
  rect(16, FORM_BOTTOM + 2, 345, FORM_BOTTOM + 2, '#9bbcc7');
  guestButtons('own');
  const y = ownBar() + 4;
  text(CX0, y, title, COL.black, { bold: true });
  return y + 19;
}
