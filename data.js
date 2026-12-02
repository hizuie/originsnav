'use strict';
// Mock hotel data: the real Origins public rooms and categories. Counts and most descriptions are made up.

// Public categories, in this order. Welcome Lounge, Main Lobby and Hallway have no category and come first.
// Battle Ball + Cunning Fox Gamehall are 'Gamerooms'; Cafes + Restaurants are one; Habbo Club rooms sit in
// Clubs & Pubs with an HC mark.
// You, for the mock-up: your skill levels decide which skill-locked rooms let you in.
const PLAYER = { fishing: 34, gardening: 12 };
const ME = 'Proxy';                        // your Habbo name, shown as the owner of your own rooms

const PUBLIC_CATS = [
  { id: 'entertainment', name: 'Entertainment' },
  { id: 'outside', name: 'Outside Spaces' },
  { id: 'games', name: 'Gamerooms' },
  { id: 'cafes', name: 'Cafes & Restaurants' },
  { id: 'clubs', name: 'Clubs & Pubs' },
];

// One entry = one thumbnail in the grid. photo: a key in assets/photos9 (null = no picture yet).
//   copies: a busy room and its overflow rooms (counts per room; the first is the main room)
//   modes:  one place with a choice of rooms (Battle Ball: casual or ranked)
//   rooms:  one place with several rooms listed under it (Gamehall Lobby and its games, the Hallways)
//   levels: skill -> level range needed
const PUBLIC_ROOMS_SEED = [
  { id: 'welcome', name: 'Welcome Lounge', photo: 'welcome', cat: null, cap: 100, count: 2,
    desc: 'New? Lost? Get a warm welcome here!' },
  { id: 'lobby', name: 'Main Lobby', photo: 'lobby', cat: null, cap: 50, count: 38,
    desc: 'The heart of Habbo Hotel' },
  { id: 'hallway', name: 'Hallway', photo: 'hallway1', cat: null, desc: 'The long way round, and the even longer way round.',
    rooms: [{ name: 'Hallway', count: 3, cap: 40 }, { name: 'Hallway II', count: 1, cap: 40 }] },

  { id: 'cafeole', name: 'Cafe Ole', photo: 'cafeole', cat: 'cafes', cap: 100, count: 11, desc: 'Relax with friends over one of Marias specialty coffees' },
  { id: 'oasis', name: 'The Oasis', photo: 'oasis', cat: 'cafes', cap: 50, count: 5, desc: 'Receive and discuss the latest safety tips and tricks.' },
  { id: 'kitchen', name: 'Hotel Kitchen', photo: 'kitchen', cat: 'cafes', cap: 30, count: 30, desc: 'Too many cooks.' },
  { id: 'eric', name: "Eric's Eaterie", photo: 'eric', cat: 'cafes', cap: 40, count: 8, desc: "Eric's specials, every day." },
  { id: 'slice', name: 'Slice of Life', photo: 'slice', cat: 'cafes', cap: 40, count: 3, desc: 'Pizza by the slice.' },

  { id: 'duck', name: 'The Dirty Duck Pub', photo: 'duck', cat: 'clubs', cap: 50, count: 43, desc: 'A pint, a pie and a good old chat.' },
  { id: 'chromide', name: 'The Chromide Club', photo: 'chromide', cat: 'clubs', cap: 60, count: 26, desc: 'Late nights and loud music.' },
  { id: 'mammoth', name: 'Club Mammoth', photo: 'mammoth', cat: 'clubs', hc: true, cap: 50, count: 14, desc: 'Dance under the golden mammoth among ancient treasures.' },
  { id: 'carrots', name: 'House of Flying Carrots', photo: 'carrots', cat: 'clubs', hc: true, cap: 40, count: 6, desc: 'A cosy burrow with a round window and carrots in the air.' },

  { id: 'cinema', name: 'Cinema', photo: 'cinema', cat: 'entertainment', cap: 50, count: 22, desc: 'Now Showing: The Making of Habbo Big Brother' },
  { id: 'theatre', name: 'Theatredrome', photo: 'theatre', cat: 'entertainment', cap: 150, count: 12, desc: 'Perform your latest masterpiece!' },
  { id: 'library', name: 'Habbo Library', photo: 'library', cat: 'entertainment', cap: 50, count: 4, desc: 'Meet My Spy Family & watch the show! 4.30pm Boomerang Sky 603, Virgin 730, Tiscali 309' },
  { id: 'gym', name: 'Power Gym', photo: 'gym', cat: 'entertainment', cap: 100, count: 9, desc: 'Build up a sweat!' },
  { id: 'stadium', name: 'Habbo Stadium', photo: 'stadium', cat: 'entertainment', cap: 100, count: 41, desc: "Forget Beijing, check out Habbo's very own Olympic Stadium!" },
  { id: 'disco', name: 'Disco', photo: 'disco', cat: 'entertainment', cap: 50, count: 40, desc: 'Lights, music and the dance floor.' },
  { id: 'rumble', name: 'Rooftop Rumble', photo: 'rumble', cat: 'outside', cap: 50, count: 17, desc: 'Duel on the floats or chill by the waterfall.' },

  { id: 'battleball', name: 'Battle Ball', photo: 'battleball', cat: 'games', desc: 'Pick a team, grab a ball and bounce.',
    modes: [
      { tag: 'Casual', name: 'Casual Lobby - Free', photo: 'casual', cap: 50, copies: [44, 19],
        desc: 'Free to play. Find a team and have fun.' },
      { tag: 'Ranked', name: 'Battleball', photo: 'battleball', cap: 60, count: 2,
        desc: 'Participate in Season 1 for a chance at the Gold, Silver & Bronze Dragons!' },
    ] },
  { id: 'gamehall', name: 'Gamehall Lobby', photo: 'gamehall', cat: 'games',
    desc: 'Pit your wits on the battlefield, the board or the baize - choose what to play here',
    rooms: [{ name: 'Gamehall Lobby', count: 2, cap: 50 }, { name: 'Battleships', count: 2, cap: 50 }, { name: 'Chess', count: 2, cap: 50 },
      { name: 'Tic Tac Toe', count: 2, cap: 50 }, { name: 'Poker', count: 7, cap: 50 }] },
  { id: 'frostmere', name: 'Frostmere Lodge', photo: 'frostmere', cat: 'games', cap: 50, count: 28,
    desc: 'Warm up by the fire after a snowball fight. Only here this winter.' },

  { id: 'lido', name: 'Habbo Lido', photo: 'lido', cat: 'outside', cap: 100, count: 58, desc: 'Pool is open for swimming and diving!' },
  { id: 'terrace', name: 'Sun Terrace', photo: 'terrace', cat: 'outside', cap: 50, count: 14, desc: "Catch some rays but don't forget your factor 40!" },
  { id: 'rooftop', name: 'Rooftop Cafe', photo: 'rooftop', cat: 'outside', cap: 50, count: 9, desc: 'One of the highest points in Habbo Hotel!' },
  { id: 'park', name: 'Infobus Park', photo: 'park', cat: 'outside', skills: ['fishing'], levels: { fishing: '1-29' }, cap: 50,
    copies: [50, 50, 46, 12], desc: 'Catch the Infobus, or catch a fish in the pond.' },
  { id: 'hana', name: 'Port Hana', photo: 'hana', cat: 'outside', skills: ['fishing'], levels: { fishing: '30-69' }, cap: 70,
    copies: [70, 43, 4], desc: 'Climb the rocks, chill in the shade and watch for pirate ships!' },
  { id: 'harvest', name: 'Harvest Grounds', photo: 'harvest', cat: 'outside', skills: ['gardening'], levels: { gardening: '1-99' },
    cap: 75, count: 31, desc: 'Hay bales, giant pumpkins, and cozy contests beneath the autumn trees.' },
  // overflow 03 only lets in Habbos with Fishing level 70 or higher: gates = { overflow number: [skill, level] }
  { id: 'pier', name: 'Snouthill Pier', photo: 'pier', cat: 'outside', skills: ['fishing'], levels: { fishing: '70-99' }, cap: 50,
    copies: [50, 41, 7, 3], gates: { 3: ['fishing', 70] }, desc: 'Fresh sea air and the rarest catch in the hotel.' },
];

// Featured public rooms, in order. Each has a full-art header: a wide 1:1 cut of a room capture centred on (fx, fy).
// Frostmere Lodge and Harvest Grounds use stand-in captures (SnowStorm lodge, Picnic) until real ones exist.
const FEATURED_DEFAULT = ['frostmere', 'harvest'];
const FEATURABLE = {
  frostmere: { banner: 'snowstorm', fx: 420, fy: 176, line: 'Warm up by the fire.' },
  harvest: { banner: 'picnic', fx: 520, fy: 330, line: 'Cozy contests under the autumn trees.' },
  park: { banner: 'garden', fx: 330, fy: 340, line: 'Catch a fish, or the Infobus.' },
  lido: { banner: 'lido', fx: 430, fy: 330, line: 'Sun, umbrellas and the deep end.' },
  theatre: { banner: 'theatredome', fx: 520, fy: 224, line: 'Take the stage, or take a seat.' },
  cinema: { banner: 'cinema', fx: 480, fy: 300, line: 'Grab some popcorn.' },
  terrace: { banner: 'terrace', fx: 560, fy: 300, line: 'Soak up the sun.' },
};

// The real guest room categories.
// in the original's order
const GUEST_CATS = [['top', 'Recommended Rooms'], ['Chat', 'Chat Rooms'], ['Mazes', 'Maze Rooms'], ['Trading', 'Trading Rooms'],
  ['Help', 'Help Centres'], ['Games', 'Gaming & Race Rooms']];

// [name, owner, description, count, cap, door] door: open | bell | pw
const GUEST_SEED = {
  Chat: [
    ['Make The Yuletide Gay', 'Tinselina', 'Carols all day, come sing along.', 25, 25, 'open'],
    ['Power level over 9000!!!!', 'Vexo', 'Anime chat.', 21, 25, 'open'],
    ['Christmas Country Cottage', 'Marigold', 'Ask a friend for the password.', 12, 25, 'pw'],
    ["Albi's Penthouse", 'Albi', 'Top floor, sea view, bring snacks.', 9, 25, 'open'],
    ['[Q] Chillskiis', 'Quillfeather', 'Ring the bell and wait.', 7, 20, 'bell'],
    ['a lil honkinha', 'honk', '', 5, 25, 'open'],
    ['Ancient ruins...', 'oddsocks77', 'Mind the traps.', 1, 25, 'open'],
    ['The Corner Cafe', 'Brewster', 'Coffee and chat.', 0, 25, 'open'],
    ['Rooftop Hangout', 'Skye', '', 3, 15, 'open'],
    ['Snowed In', 'Winterly', 'Blankets provided.', 11, 20, 'open'],
    ['Late Night Radio', 'Volume', 'Requests welcome.', 14, 25, 'open'],
    ['The Quiet Room', 'Mossbank', 'Whispers only.', 2, 10, 'bell'],
    ['Pancake Club', 'Syrup', 'Every Sunday.', 6, 25, 'open'],
    ['Secret Garden Party', 'Rosalie', '', 8, 25, 'pw'],
    ['Sunset Lounge', 'Lumi', 'Watch the sun go down.', 4, 25, 'open'],
    ['The Tea Room', 'Earl Grey', 'Pinkies up.', 0, 15, 'open'],
    ['Midnight Diner', 'Neon', 'Open all night.', 9, 25, 'open'],
    ['Cosy Cabin', 'Woodsy', 'The fire is lit.', 0, 20, 'bell'],
    ['Beach Bar Chat', 'Coral', 'Cocktails and gossip.', 7, 25, 'open'],
    ['Library Corner', 'Pageturner', 'Quiet chat only.', 1, 10, 'open'],
  ],
  Trading: [
    ['[G] Grand Shop 24-7 Emporium', 'Grandville', 'Fair prices.', 19, 25, 'open'],
    ['* SHOP * updated', 'Marketta', 'New stock daily.', 22, 25, 'open'],
    ['Rare Exchange', 'Goldtooth', 'No scams.', 25, 25, 'open'],
    ['Lost Relic Trading Post', 'Quillfeather', 'Fair trades.', 2, 15, 'open'],
    ['Furni Swap Meet', 'Bartering', '', 9, 25, 'open'],
    ['Credit Corner', 'Pennywise', 'Small trades welcome.', 4, 20, 'open'],
    ['The Pawn Shop', 'Old Gus', '', 0, 15, 'bell'],
    ['Trade Plaza', 'Merchant', 'Browse first, ask after.', 13, 25, 'open'],
    ['Furni Flea Market', 'Thrifty', 'Cheap and cheerful.', 6, 25, 'open'],
    ['Rare Collectors Club', 'Vault', 'Only the good stuff.', 3, 20, 'bell'],
    ['The Swap Shop', 'Swapsy', 'Trade fair or go home.', 0, 25, 'open'],
    ['Credit Bazaar', 'Coinpurse', 'Haggling welcome.', 11, 25, 'open'],
    ['Throne Traders', 'Regal', 'Thrones bought and sold.', 2, 15, 'open'],
    ['Plant Shop', 'Greenleaf', 'Bonsai and more.', 0, 15, 'open'],
    ['Dragon Lamp Dealers', 'Flicker', 'Every colour in stock.', 5, 25, 'open'],
    ['Pixel Pawnbroker', 'Lender', '', 0, 20, 'open'],
    ['Sofa King', 'Cushion', 'Sofas, sofas, sofas.', 8, 25, 'open'],
    ['HC Sofa Exchange', 'Clubber', 'HC furni only.', 1, 20, 'pw'],
    ['Bargain Basement', 'Penny', 'Everything must go.', 4, 25, 'open'],
    ['Trade Tower', 'Highrise', 'Top floor traders.', 0, 25, 'open'],
  ],
  Games: [
    ["Iron's Room For Gaming and Fun", 'Iron', 'Games every hour.', 14, 25, 'open'],
    ['Habbo Hockey League', 'Puckster', 'Fridays.', 25, 25, 'open'],
    ['Falling Furni', 'Gravity', 'Last one standing wins.', 18, 25, 'open'],
    ['Musical Chairs', 'Tempo', '', 11, 20, 'open'],
    ['Quiz Night', 'Brainbox', 'Prizes for the top 3.', 16, 25, 'open'],
    ['Race of the Week', 'Throttle', '', 7, 25, 'open'],
    ['Hide and Seek', 'Peekaboo', 'Seeker counts to 30.', 5, 15, 'open'],
    ['Freeze Arena', 'Icicle', 'Freeze tag every ten minutes.', 12, 25, 'open'],
    ['Wobble Squabble Pool', 'Splash', 'Last one dry wins.', 9, 25, 'open'],
    ['Treasure Hunt', 'Captain', 'Find the hidden chest.', 6, 20, 'open'],
    ['Bingo Hall', 'Caller', 'Eyes down!', 15, 25, 'open'],
    ['Snake Race', 'Slither', '', 0, 25, 'open'],
    ['Simon Says', 'Simon', 'Do what Simon says.', 3, 20, 'open'],
    ['Rock Paper Scissors', 'Rocky', 'Best of three.', 0, 15, 'open'],
    ['Dice Room', 'Lucky', 'Roll the dice.', 7, 25, 'open'],
    ['Guess The Furni', 'Riddler', 'Prizes every round.', 2, 20, 'open'],
    ['Obstacle Course', 'Hurdle', 'Mind the gaps.', 5, 25, 'open'],
    ['Spelling Bee', 'Wordy', 'Spell it right.', 0, 20, 'bell'],
    ['Pictionary', 'Sketch', 'Draw with furni.', 4, 20, 'open'],
  ],
  Mazes: [
    ['[EC 100] The Lost Relic', 'Mapleton', 'Escape the temple.', 11, 25, 'pw'],
    ['[EC 100] The Lost Relic', 'Corvin', 'The copy that works.', 4, 25, 'pw'],
    ['the lost relic maze', 'oddsocks77', '', 0, 25, 'bell'],
    ['Hedge Maze', 'Topiary', 'Bring a map.', 6, 25, 'open'],
    ['Labyrinth of Doom', 'Minotaur', 'Nobody has finished.', 12, 25, 'open'],
    ['Mirror Maze', 'Glint', '', 8, 25, 'open'],
    ['Crystal Maze', 'Prism', 'Collect the crystals.', 3, 25, 'open'],
    ['Pyramid Escape', 'Pharaoh', 'Find the way out.', 9, 25, 'open'],
    ['Teleport Maze', 'Blinky', 'Which teleport is real?', 5, 20, 'open'],
    ['Ice Maze', 'Frosty', 'Slippery floors.', 0, 25, 'open'],
    ['Haunted Maze', 'Spooks', 'Do not look back.', 7, 25, 'bell'],
    ['Garden Labyrinth', 'Hedgehog', '', 0, 20, 'open'],
    ['Lava Maze', 'Magma', 'The floor is lava.', 2, 25, 'open'],
    ['Mini Maze', 'Tiny', 'A quick one for beginners.', 1, 10, 'open'],
    ['Rainbow Maze', 'Spectrum', 'Follow the colours.', 4, 25, 'open'],
    ['Dark Maze', 'Shadow', 'Lights off.', 0, 25, 'pw'],
    ['Castle Maze', 'Knight', 'Storm the keep.', 6, 25, 'open'],
    ['Endless Maze', 'Loop', 'Nobody knows the end.', 0, 25, 'open'],
  ],
  Help: [
    ['Help Centre', 'Helperbee', 'Ask us anything.', 0, 25, 'open'],
    ['New Habbo Corner', 'Guidewell', 'Tips for beginners.', 0, 25, 'open'],
    ['Room Building 101', 'Blueprint', 'Learn to decorate.', 0, 20, 'open'],
    ['Fishing Tips', 'Bobber', 'Where to start.', 0, 20, 'open'],
    ['Ask A Guide', 'Guidewell', 'Questions answered here.', 0, 20, 'open'],
    ['Safety First', 'Shieldy', 'How to stay safe.', 0, 25, 'open'],
    ['Trading Tips', 'Fairdeal', 'Learn to trade fair.', 0, 20, 'open'],
    ['Credits Explained', 'Coins', 'Where credits come from.', 0, 20, 'open'],
    ['Furni Guide', 'Catalogue', 'What every furni does.', 0, 20, 'open'],
    ['Wired Workshop', 'Sparky', 'Learn the basics.', 0, 20, 'open'],
    ['Gardening Help', 'Rosebud', 'Grow your first crop.', 0, 20, 'open'],
    ['Badge Corner', 'Collector', 'How to earn badges.', 0, 15, 'open'],
    ['Newbie Lounge', 'Welcomer', 'New here? Say hi!', 0, 25, 'open'],
    ['Room Design Clinic', 'Decorator', 'Bring your room plans.', 0, 15, 'open'],
    ['Pets Q&A', 'Whiskers', 'All about pets.', 0, 15, 'open'],
    ['Games Rules', 'Referee', 'How the games work.', 0, 20, 'open'],
    ['Club Info', 'Clubhouse', 'What Habbo Club gives you.', 0, 20, 'open'],
    ['Event Help', 'Planner', 'Host your own event.', 0, 20, 'open'],
  ],
};
// Event Creator games running now: [name, host, description, count, cap]. They are open rooms (no locks).
const EC_SEED = [
  ['[EC 100] The Lost Relic', 'MacklebeeEC', 'Find the relic hidden in the temple. The first three Habbos out win a prize!', 18, 25],
];
const TOP_PICKS = [["Iron's Room For Gaming and Fun", 'Games'], ['* SHOP * updated', 'Trading'],
  ['[G] Grand Shop 24-7 Emporium', 'Trading'], ["Albi's Penthouse", 'Chat'], ['Quiz Night', 'Games'],
  ['Hedge Maze', 'Mazes'], ['Late Night Radio', 'Chat'], ['Falling Furni', 'Games']];

// [name, door, count, cap, wing, description, category]
const OWN_SEED = [
  ['Forum Honoris', 'open', 7, 25, null, 'Debates every evening.', 'Chat'],
  ['Game Arena', 'open', 0, 25, null, '', 'Games'],
  ['Hallway', 'pw', 0, 15, null, '', 'Chat'],
  ["People's Market", 'open', 3, 25, 'My first wing', 'Bring your rares.', 'Trading'],
  ["Xmas '26 @ Cella Origins", 'bell', 0, 25, 'My first wing', 'Christmas party, ring to join.', 'Chat'],
];
const WINGS_SEED = ['My first wing'];
const FAV_PUBLIC_SEED = ['welcome', 'hana'];      // oldest first; shown newest first
const FAV_SEED = ["Albi's Penthouse", 'Habbo Hockey League', '[Q] Chillskiis'];
