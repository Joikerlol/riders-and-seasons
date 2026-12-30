// A Year to Reign: game rules. No drawing or sound in here, so the same
// code runs in the browser and in the Node match simulator (tools/simulate.js).
// The whole match lives in one plain JSON object, which is what makes saving easy.
(function (root) {
  'use strict';

  const T = 16;                            // tile size
  const STEP = 0.05;                       // seconds of game time per step
  const SEASON = 240, YEAR = SEASON * 4;   // one match is one 16 minute year
  const FREEZE = SEASON * 3 + 20;          // the river turns to ice
  const THAW = YEAR - 45;                  // the ice breaks
  const CRUMBLE = 2;                       // health a second a cut-off castle loses
  const LEASH = 64;                        // how far a defensive squad follows someone: 4 tiles
  const COMMAND = 108;                     // orders inside this radius are instant
  const RIDERS = 4, RIDER_SPEED = 95, RIDER_HP = 12, RIDER_RESPAWN = 25;
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

  const TYPES = {
    spear:  { name: 'Spearmen', men: 10, hp: 10, dps: 0.5,  speed: 22, range: 20, aggro: 70, cost: 70,  food: 35, power: 1,
              vs: { knight: 2, archer: 0.85, spear: 1, king: 1, keep: 1.1, farmer: 1.5, trebuchet: 1.3, market: 1 } },
    archer: { name: 'Archers',  men: 8,  hp: 7,  dps: 0.5,  speed: 23, range: 88, aggro: 105, cost: 80, food: 35, power: 1.15,
              vs: { spear: 2.1, archer: 1, knight: 0.8, king: 0.8, keep: 0.27, farmer: 1.3, trebuchet: 1, market: 0.4 } },
    knight: { name: 'Knights',  men: 6,  hp: 24, dps: 1.35, speed: 38, range: 20, aggro: 80, cost: 130, food: 70, power: 1.9,
              vs: { archer: 0.85, spear: 0.7, knight: 1, king: 0.8, keep: 0.9, farmer: 1.3, trebuchet: 1.6, market: 0.7 } },
    // Only strikes castles, from beyond the reach of their archers, and must stand still to set up.
    // from: the first season it can be built in (1 is summer), so nobody wins by a spring rush.
    trebuchet: { name: 'Trebuchet', men: 1, hp: 40, dps: 12, speed: 15, range: 140, aggro: 0, cost: 220, food: 100, from: 1, power: 0.5, vs: { keep: 1 } },
    farmer: { name: 'Workers',  men: 4,  hp: 8,  dps: 0,    speed: 24, range: 0,  aggro: 0,  cost: 45,  food: 0, power: 0, vs: {} },
    king:   { name: 'King',     men: 1,  hp: 90, dps: 4.5,   speed: 36, range: 20, aggro: 40, cost: 0, food: 0, power: 0.8,
              vs: { spear: 1, archer: 1.2, knight: 1, king: 1, keep: 0.6, farmer: 1.5, trebuchet: 1.3, market: 0.7 } }
  };
  const KING_OPEN = 1.5;                   // a king who is fighting takes this much more harm
  const HOME = 208, HOME_HIT = 1.25;       // soldiers hit harder this close to their own standing castle: 13 tiles, as far as it can see
  // Fog of war: how far everything sees, in map pixels. Land and buildings always show; troops and riders only in sight.
  const SIGHT = { spear: 150, archer: 170, knight: 170, trebuchet: 110, king: 150, farmer: 90, rider: 110, village: 140, tower: 230, keep: HOME };
  const KEEP_HP = 1150, KEEP_RANGE = 108, KEEP_DPS = 5.5;
  // All food comes from farmers at work in a field. The season multiplies it.
  const HARVEST = 0.24, SEASON_FOOD = [2, 1, 1, 0.5], SET_UP = 5, AIM = 4, FARMS = 2;   // farmer teams allowed: 2, plus 1 per village
  const MEND = 1;                              // healing a squad from nothing to full costs this many times the food it cost to raise
  // Gold per second: from the castle, from each village, from each team of workers
  // in the mine whatever the season. Nobody is paid for being behind.
  const GOLD_KEEP = 0.9, GOLD_VILLAGE = 0.2, GOLD_MINE = 0.3;

  // A market stands at a fixed spot beside the castle. It must be bought, takes
  // a while to go up, and rivals can burn it. Each deal makes the next one
  // worse, and prices drift back while the market rests.
  const MARKET = { cost: 120, time: 15, hp: 200, lot: 50, food: 32, gold: 22, drop: 0.88, floor: 0.4, rest: 0.006 };
  const DEALS = ['market', 'buy', 'sell'];
  // A scout tower is built by a squad, wherever it stands. Troops near one of
  // your towers obey at once, as if the king were there, and riders to squads
  // beyond it start from the tower. Rivals can burn it.
  const TOWER = { cost: 80, time: 10, hp: 160, most: 2, apart: 90 };

  // --------------------------------------------------------------- the maps
  // The lower half is written out; the upper half is the same thing turned
  // 180 degrees, so no side has the better ground. Sides 0 and 2 start in the
  // south, 1 and 3 in the north: two sides are on one team when both are even
  // or both are odd.
  const MAPS = {
    duel: { W: 36, H: 60, players: 2, bridges: [5, 17, 29], fords: [11, 23], ways: [5, 29], wave: [0.28, 2.2],
      keeps: [[17.5, 52]], homes: [0], mines: [[23, 37]],
      villages: [['Ashby', 8, 45], ['Oakham', 27, 42], ['Millbrook', 12, 35]], north: ['Thorne', 'Westerly', 'Fenwick'],
      roads: [[[17.5, 53], [17.5, 47], [17.5, 40], [17.5, 29.5]], [[17.5, 48], [13, 47], [8, 46]], [[17.5, 45], [22, 44], [27, 43]],
        [[17.5, 38], [15, 37], [12, 36]], [[8, 46], [5.5, 41], [5.5, 29.5]], [[27, 43], [29.5, 38], [29.5, 29.5]]] },
    teams: { W: 56, H: 64, players: 4, bridges: [14, 40], fords: [4, 27, 50], wave: [0.225, 2],
      keeps: [[14.5, 56], [40.5, 56]], homes: [0, 1], mines: [[9, 39], [46, 39]],
      villages: [['Ashby', 6, 48], ['Oakham', 49, 49], ['Kingsmead', 28, 52], ['Millbrook', 21, 41], ['Harrow', 34, 40]],
      north: ['Thorne', 'Westerly', 'Queensgate', 'Fenwick', 'Ravensby'],
      roads: [[[14.5, 57], [14.5, 50], [14.5, 42], [14.5, 31.5]], [[40.5, 57], [40.5, 50], [40.5, 42], [40.5, 31.5]],
        [[14.5, 51], [10, 50], [6, 49]], [[40.5, 52], [45, 51], [49, 50]], [[14.5, 53], [21, 54], [28, 53], [34, 54], [40.5, 53]],
        [[14.5, 44], [18, 43], [21, 42]], [[40.5, 43], [37, 42], [34, 41]], [[21, 42], [27.5, 39], [34, 41]], [[27.5, 39], [27.5, 31.5]],
        [[6, 49], [4.5, 42], [4.5, 31.5]], [[49, 50], [50.5, 42], [50.5, 31.5]]] }
  };
  // Concepts for a second one-on-one map (not offered in the game yet).
  // An island in the river with a village of its own that belongs to nobody at the start. Seven villages, so nobody can tie on them.
  MAPS.island = { W: 36, H: 60, players: 2, title: 'Kingsholm', shape: 'island', arm: [6.4, 12.5], bridges: [3, 17, 31], fords: [10, 24], wave: [0.28, 0], ways: [3, 31], center: 'Kingsholm',
    keeps: [[17.5, 53]], homes: [0], mines: [[10, 41]], villages: [['Alder', 7, 48], ['Saltby', 29, 47], ['Wharfe', 23, 41]], north: ['Rook', 'Dunmore', 'Heron'],
    roads: [[[17.5, 54], [17.5, 47], [17.5, 41], [17.5, 29.5]], [[17.5, 50], [12, 50], [7, 49]], [[17.5, 48], [23, 49], [29, 48]], [[17.5, 43], [20, 42.5], [23, 42]],
      [[7, 49], [3.5, 43], [3.5, 29.5]], [[29, 48], [31.5, 43], [31.5, 29.5]]] };
  // A mountain ridge with two passes at the sides and a short high road over the middle, which snow closes for the winter.
  MAPS.ridge = { W: 36, H: 60, players: 2, title: 'The High Pass', shape: 'ridge', bridges: [], fords: [], wave: [0.35, 1], gaps: [7, 27], high: [17], ways: [7, 27],
    keeps: [[17.5, 52]], homes: [0], mines: [[25, 38]], villages: [['Coldwell', 8, 46], ['Tarn', 28, 45], ['Cairn', 13, 37]], north: ['Skerry', 'Garth', 'Fell'],
    roads: [[[17.5, 53], [17.5, 46], [17.5, 38], [17.5, 29.5]], [[17.5, 48], [12, 48], [8, 47]], [[17.5, 47], [23, 47], [28, 46]], [[17.5, 40], [15, 39], [13, 38]],
      [[8, 47], [7, 40], [7.5, 29.5]], [[28, 46], [28, 39], [27.5, 29.5]]] };
  // A great lake with the castles in opposite corners. Two long shores to march round, until the ice opens the middle.
  MAPS.mere = { W: 36, H: 60, players: 2, title: 'The Mere', shape: 'lake', lake: [9.5, 7.5], bridges: [], fords: [], wave: [0.28, 0], ways: [3, 31],
    keeps: [[10.5, 52]], homes: [0], mines: [[17, 43]], villages: [['Reedham', 22, 52], ['Marsh End', 30, 42], ['Swanley', 6, 39]], north: ['Osier', 'Coot', 'Ottery'],
    roads: [[[10.5, 53], [10.5, 47], [6, 44], [6, 40], [4, 34], [4, 25]], [[10.5, 49], [16, 51], [22, 53], [28, 49], [30, 43], [31.5, 34], [31.5, 25]]] };
  // No river at all: thick woods, a few narrow roads, and a crossroads village in the middle.
  MAPS.wood = { W: 36, H: 60, players: 2, title: 'The Greenwood', shape: 'none', dense: 0.36, bridges: [], fords: [], wave: [0.28, 0], ways: [6, 29], center: 'Hart’s Cross',
    keeps: [[17.5, 52]], homes: [0], mines: [[27, 36]], villages: [['Oakley', 7, 47], ['Fernhill', 29, 46], ['Brackley', 10, 36]], north: ['Rowan', 'Ashcombe', 'Hollin'],
    roads: [[[17.5, 53], [17.5, 45], [19, 40], [17.5, 35], [17.5, 29.5]], [[17.5, 49], [12, 49], [7, 48]], [[17.5, 48], [23, 48], [29, 47]], [[19, 40], [14, 38], [10, 37]],
      [[7, 48], [5, 42], [10, 37], [6.5, 32], [6.5, 27]], [[29, 47], [30, 41], [27, 38], [29, 32]]] };
  // Concepts for a large one-on-one map: half as big again, four villages and two mines each, room to raise an army before it is needed.
  const BIG = { W: 44, H: 80, players: 2, keeps: [[21.5, 71]], homes: [0], cap: 8 };      // cap: squads allowed before villages, 4 on the other maps
  // Today's river valley, stretched: three bridges and two fords, villages set well apart.
  MAPS.valley = Object.assign({}, BIG, { title: 'The Long Valley', bridges: [9, 21, 33], fords: [15, 27], wave: [0.28, 2], ways: [9, 33],
    mines: [[17, 56], [37, 53]], villages: [['Ashford', 9, 65], ['Hollybrook', 34, 63], ['Stowe', 9, 50], ['Marlow', 28, 48]], north: ['Thornby', 'Westmark', 'Ravensea', 'Fenby'],
    roads: [[[21.5, 72], [21.5, 64], [21.5, 52], [21.5, 39.5]], [[21.5, 68], [15, 67], [9, 66]], [[21.5, 66], [28, 65], [34, 64]], [[9, 66], [8, 57], [9, 51], [9.5, 39.5]], [[34, 64], [33, 55], [33.5, 39.5]], [[21.5, 52], [25, 50], [28, 49]]] });
  // Two rivers with a broad green between them. Bridges only at the sides until summer opens the ford in the middle.
  MAPS.rivers = Object.assign({}, BIG, { title: 'Two Rivers', shape: 'twin', plain: 8, sep: 10, bridges: [8, 34], fords: [21], wave: [0.3, 1], ways: [8, 34],
    mines: [[16, 59], [34, 45]], villages: [['Bridgend', 10, 66], ['Lowmoor', 33, 65], ['Amberley', 28, 57], ['Greenholm', 14, 43]], north: ['Highgate', 'Norwell', 'Copley', 'Whitholm'],
    roads: [[[21.5, 72], [21.5, 62], [21.5, 49.5], [21.5, 39.5]], [[21.5, 68], [15, 68], [10, 67]], [[21.5, 67], [28, 67], [33, 66]], [[10, 67], [8, 60], [8.5, 49.5], [9, 45], [14, 44], [21.5, 39.5]], [[33, 66], [35, 58], [34.5, 49.5], [34.5, 39.5]], [[21.5, 60], [25, 59], [28, 58]]] });
  // Two lakes side by side: a causeway between them, a path round each, and in winter one great frozen field.
  MAPS.lakes = Object.assign({}, BIG, { title: 'Twin Lakes', shape: 'lakes', lakes: [[11.5, 6.4, 8.2], [31.5, 6.4, 8.2]], bridges: [], fords: [], wave: [0.28, 0], ways: [1, 41],
    mines: [[28, 57], [5, 57]], villages: [['Reedmere', 10, 66], ['Eastwick', 34, 65], ['Causey', 18, 54], ['Shoreham', 38, 53]], north: ['Osmere', 'Coldharbour', 'Pikeford', 'Ternley'],
    roads: [[[21.5, 72], [21.5, 62], [21.5, 50], [21.5, 39.5]], [[21.5, 68], [15, 68], [10, 67]], [[21.5, 67], [28, 67], [34, 66]], [[10, 67], [4, 60], [2.5, 50], [2.5, 39.5]], [[34, 66], [38, 60], [39, 53], [40.5, 46], [40.5, 39.5]], [[21.5, 57], [19, 55]]] });
  // Each kingdom sits behind its own mountains, with two gates to guard. Between them lies one wide field.
  MAPS.field = Object.assign({}, BIG, { title: 'King’s Field', shape: 'walls', plain: 11, sep: 13, bridges: [], fords: [], wave: [0.35, 0.9], gaps: [10, 32], high: [], ways: [10, 32],
    mines: [[17, 61], [31, 44]], villages: [['Underhill', 9, 65], ['Eastgate', 35, 64], ['Hearth', 27, 60], ['Fairfield', 14, 45]], north: ['Overhill', 'Westgate', 'Hallow', 'Longacre'],
    roads: [[[21.5, 72], [21.5, 66], [21.5, 60]], [[21.5, 68], [15, 67], [9, 66]], [[21.5, 67], [28, 66], [35, 65]], [[21.5, 61], [24, 61], [27, 61]], [[9, 66], [10, 59], [10.5, 52.5], [12, 47], [21.5, 39.5]], [[35, 65], [33, 58], [32.5, 52.5], [31, 47], [21.5, 39.5]]] });
  // Concepts with free shapes. Only one half is written down; the other is the same turned half a circle, so both sides always get the same land.
  // water and rock are curves through points (with a width), isles are ovals of land in open water, spans are bridges: [x, y, 'v' up and down or 'h' across], or 'd' at a slant with its direction.
  const FREE = { W: 44, H: 80, players: 2, homes: [0], cap: 6, shape: 'free', bridges: [], fords: [], wave: [0.28, 0] };
  const circle = (cx, cy, rx, ry, a, b) => { const l = []; for (let i = 0; i <= 24; i++) { const t = (a + (b - a) * i / 24) * Math.PI / 180; l.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return l; };
  const coil = (cx, cy, sx, sy, r0, k, a, b) => { const l = []; for (let i = 0; i <= 60; i++) { const d = a + (b - a) * i / 60, t = d * Math.PI / 180, r = r0 + k * (d - a) / 360; l.push([cx + Math.cos(t) * r * sx, cy + Math.sin(t) * r * sy]); } return l; };
  // One river winds through the whole land. Each kingdom has a tongue of land behind the other's bank.
  MAPS.serpent = Object.assign({}, FREE, { title: 'The Serpent', keeps: [[22, 71]], ways: [12, 34],
    water: [[[[21.5, 39.5], [28, 41], [34, 45], [35, 52], [30, 57.5], [22, 58.5], [13, 56], [6, 58], [-3, 63]], 1]],
    spans: [[21, 39, 'v'], [21, 58, 'v'], [34, 49, 'h']], shallows: [[11, 56, 'v']],
    mines: [[14, 63], [27, 50]], villages: [['Fallow', 9, 67], ['Harbury', 34, 65], ['Eastness', 39, 53], ['Forktongue', 19, 49]], north: ['Lindow', 'Marchwood', 'Westness', 'Scalemere'],
    roads: [[[22, 72], [22, 64], [21.5, 58], [21.5, 50], [21.5, 39.5]], [[22, 68], [15, 68], [9, 68]], [[22, 67], [28, 67], [34, 66], [39, 60], [39, 54], [38, 49.7], [34, 49.5], [28, 47], [21.5, 46]]] });
  // Four quarters cut by a cross of water, with an island in the middle. The castles stand in opposite corners, and two quarters lie open to be settled.
  MAPS.quarters = Object.assign({}, FREE, { title: 'The Four Quarters', keeps: [[9, 66]], ways: [8, 34], center: 'Four Winds',
    water: [[circle(21.5, 39.5, 8, 8, 0, 360), 1], [[[21.5, 47.5], [20.5, 55], [23, 64], [21.5, 71], [21.5, 84]], 1], [[[29.5, 39.5], [36, 38.5], [47, 40]], 1]],
    spans: [[15.84, 45.16, 'd', 1, -1], [27.16, 45.16, 'd', -1, -1], [21, 57, 'h'], [35, 39, 'v']], shallows: [[22, 69, 'h']],
    mines: [[4, 59], [39, 57]], villages: [['Westbury', 16, 70], ['Longmoor', 6, 50], ['Newfield', 31, 66], ['Haverhill', 32, 51]], north: ['Eastbury', 'Kirkmoor', 'Oldfield', 'Rotherhill'],
    roads: [[[9, 67], [9, 60], [8, 51], [8.5, 39.5]], [[9, 68], [12, 70], [16, 71]], [[9, 61], [15, 58], [21, 57.5], [30, 57.5], [33, 53], [35.5, 46], [35.5, 39.5]], [[9, 58], [11, 51], [13.5, 47.5], [21.5, 39.5]], [[33, 53], [31.5, 50], [29.5, 47.5], [21.5, 39.5]], [[30, 57.5], [31, 67]]] });
  // A ring of mountains round a green bowl with rich mines and a lake. One gate toward each castle, and a high road at each side that winter closes.
  MAPS.crater = Object.assign({}, FREE, { title: 'The Crater', keeps: [[21.5, 71]], ways: [3, 39],
    rock: [[circle(21.5, 39.5, 14, 17, 12, 79), 0.72], [circle(21.5, 39.5, 14, 17, 101, 168), 0.72], [circle(21.5, 39.5, 14, 17, 12, 0), 0.72]],
    water: [[[[21.5, 39.5], [21.5, 39.6]], 2.3]], snow: [[35, 39, 'h']],
    mines: [[29, 43], [12, 62]], villages: [['Pinfold', 9, 67], ['Upperby', 33, 67], ['Slate End', 38, 58], ['Bowlam', 16, 48]], north: ['Ganton', 'Netherby', 'Flint End', 'Rimmer'],
    roads: [[[21.5, 72], [21.5, 64], [21.5, 56.5], [20, 50], [15, 44], [15, 36]], [[21.5, 68], [15, 68], [9, 68]], [[21.5, 67], [28, 67], [33, 68], [38, 63], [38, 59], [40, 50], [40.5, 39.5]], [[9, 68], [4, 58], [2.5, 48], [2.5, 39.5]], [[40.5, 39.5], [28, 39.5]]] });
  // Open water with seven islands, joined by bridges. In winter it all freezes, and the islands become hills on a white plain.
  MAPS.isles = Object.assign({}, FREE, { title: 'The Broken Isles', keeps: [[21.5, 72]], ways: [11, 31], center: 'Stonehaven',
    isles: [[21.5, 70.5, 17, 8.6], [8, 52.5, 7.2, 7], [35, 52.5, 7.2, 7]], midisle: [21.5, 39.5, 11.5, 8],
    spans: [[9, 61, 'v'], [33, 61, 'v'], [11, 45, 'v'], [31, 45, 'v']], shallows: [[21, 55, 'v']],
    mines: [[15, 65], [27, 43]], villages: [['Anchorage', 11, 70], ['Gullwick', 32, 70], ['Netley', 8, 53], ['Saltmarsh', 35, 53]], north: ['Beacon', 'Ternwick', 'Oarsby', 'Kelpie Sound'],
    roads: [[[21.5, 73], [21.5, 66], [21.5, 60]], [[21.5, 68], [14, 67], [10, 63], [9.5, 56], [11.5, 49], [11.5, 44], [16, 41], [21.5, 40]], [[21.5, 68], [29, 67], [33, 63], [33.5, 56], [31.5, 49], [31.5, 44], [27, 41], [21.5, 40]]] });
  // Two arms of mountains wound round each other. The long way in follows the spiral; high roads cut across it until the snow comes.
  MAPS.coil = Object.assign({}, FREE, { title: 'The Coil', keeps: [[21.5, 71]], ways: [5, 38],
    rock: [[coil(21.5, 39.5, 1, 1.45, 5.5, 15, 40, 385), 0.62]], snow: [[21, 51, 'v']], gates: [[21, 61, 'v']], center: 'The Eye',
    mines: [[28, 62], [13, 61]], villages: [['Rampside', 9, 68], ['Eastfold', 34, 69], ['Windle', 36, 47], ['Low Hollow', 6, 57]], north: ['Highfold', 'Westfold', 'Whorl', 'High Hollow'],
    roads: [[[21.5, 72], [21.5, 62], [21.5, 51], [21.5, 39.5]], [[21.5, 68], [15, 69], [9, 69], [6, 63], [6, 58]], [[21.5, 67], [28, 69], [34, 70], [38, 63], [37, 55], [36.1, 48], [36.6, 39.5], [33.5, 29.5], [27.8, 23.7], [21.5, 22.6], [16.4, 26.8], [13.9, 33.1], [14, 39], [21.5, 39.5]]] });
  const GRASS = 0, TREE = 1, RIVER = 2, BRIDGE = 3, FORD = 4, ROAD = 5, WALL = 6, ROCK = 7, PASS = 8;

  function segDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(px - a[0] - dx * k, py - a[1] - dy * k);
  }
  function roadDist(x, y) {
    let d = 99;
    for (const l of ROADS) for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, y, l[i - 1], l[i]));
    return d;
  }
  function hash(x, y) {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), s = v => v * v * (3 - 2 * v);
    const fx = s(x - xi), fy = s(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // The map in play. Only one is loaded at a time; load() swaps it.
  let map = '', W, H, WW, WH, VILLAGES, KEEPS, ROADS, HOMES, BRIDGES, FORDS, FIELDS, PLOTS, MINES, grid, house, gs, from, shut;
  const built = { house: {} };                 // grids already made, and where the houses and mines stand on them
  const riverY = x => H / 2 - 0.5 + M.wave[1] * Math.sin((x - W / 2 + 0.5) * M.wave[0]);   // in tiles
  let M = null;
  // How far a spot is from the water's middle, in tiles: under 1.7 is water. An island splits the river into two arms; a lake is one round pool.
  function arms(x) { const k = 1 - Math.pow((x - W / 2 + 0.5) / M.arm[1], 2); return k > 0 ? M.arm[0] * Math.pow(k, 0.7) : 0; }
  // Free shapes: distances are worked out once on a fine grid and read from there.
  const Q = 4; let FW, FR, SPANS = [], SHALLOWS = [], SNOW = [];
  function curve(p) {                                     // a smooth line through the points
    if (p.length > 20) return p; const o = [], at = i => p[Math.max(0, Math.min(p.length - 1, i))];
    for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 8; k++) { const t = k / 8, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    o.push(p[p.length - 1]); return o;
  }
  function freeShape() {
    const turn = p => [W - 1 - p[0], H - 1 - p[1]], both = l => (l || []).flatMap(([p, w]) => { const c = curve(p); return [[c, w], [c.map(turn), w]]; });
    const dist = (L, x, y) => { let m = 99; for (const [p, w] of L) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) / w; if (d < m) m = d; } return m; };
    const wl = both(M.water), rl = both(M.rock), il = (M.isles || []).flatMap(i => [i, [W - 1 - i[0], H - 1 - i[1], i[2], i[3]]]).concat(M.midisle ? [M.midisle] : []), w = W * Q + 1;
    FW = new Float32Array(w * (H * Q + 1)); FR = new Float32Array(FW.length);
    for (let j = 0; j <= H * Q; j++) for (let i = 0; i <= W * Q; i++) {
      const x = i / Q - 0.5, y = j / Q - 0.5; let d = wl.length ? dist(wl, x, y) : 99;
      if (il.length) { let m = 99; for (const e of il) m = Math.min(m, (Math.hypot((x - e[0]) / e[2], (y - e[1]) / e[3]) - 1) * Math.min(e[2], e[3])); d = Math.max(0, 1.7 - m); }
      FW[j * w + i] = d; FR[j * w + i] = rl.length ? dist(rl, x, y) : 99;
    }
    // a bridge or ford reaches from its first tile both ways until it meets land
    const reach = (l, F, lim) => (l || []).flatMap(([x, y, d]) => [[x, y, d], d === 'v' ? [W - 2 - x, H - 1 - y, d] : [W - 1 - x, H - 2 - y, d]]).filter((s, i, a) => a.findIndex(o => o.join() === s.join()) === i).map(([x, y, d]) => {
      const wet = k => [0, 1].some(e => { const px = d === 'v' ? x + e : k, py = d === 'v' ? k : y + e; return px >= 0 && py >= 0 && px < W && py < H && sample(F, px, py) < lim; }); let a = d === 'v' ? y : x, b = a; while (wet(a - 1)) a--; while (wet(b + 1)) b++;
      return d === 'v' ? { d, x0: x, x1: x + 1, y0: a, y1: b } : { d, x0: a, x1: b, y0: y, y1: y + 1 };
    });
    // a slanted bridge is a strip through its middle point; it too ends where the land begins
    const slant = (M.spans || []).filter(s => s[2] === 'd').flatMap(([x, y, , ux, uy]) => { const n = Math.hypot(ux, uy); ux /= n; uy /= n; let a = 0, b = 0; const wet = k => [-1, 0, 1].some(e => sample(FW, x + ux * k - uy * e, y + uy * k + ux * e) < 1.7); while (wet(a - 0.25)) a -= 0.25; while (wet(b + 0.25)) b += 0.25; return [{ d: 'd', x, y, ux, uy, a, b }, { d: 'd', x: W - 1 - x, y: H - 1 - y, ux: -ux, uy: -uy, a, b }]; });
    SPANS = reach((M.spans || []).filter(s => s[2] !== 'd'), FW, 1.75).concat(slant); SHALLOWS = reach(M.shallows, FW, 1.75); SNOW = reach(M.snow, FR, 2.4).concat(reach(M.gates, FR, 2.4).map(s => Object.assign(s, { open: true })));      // gates stay open all year
  }
  function sample(F, x, y) { const w = W * Q + 1, fx = Math.max(0, Math.min(W * Q - 0.01, (x + 0.5) * Q)), fy = Math.max(0, Math.min(H * Q - 0.01, (y + 0.5) * Q)), i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * w + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + w] * (1 - a) + F[k + w + 1] * a) * b; }
  const onSlant = (s, x, y, side, end) => { const dx = x - s.x, dy = y - s.y, u = dx * s.ux + dy * s.uy; return u > s.a - end && u < s.b + end && Math.abs(dy * s.ux - dx * s.uy) < side; };
  const within = (l, x, y, e) => l.some(s => s.d === 'd' ? onSlant(s, x, y, 1.1 + e, 0.9 + e) : x >= s.x0 - e && x <= s.x1 + e && y >= s.y0 - e && y <= s.y1 + e);
  function waterDist(x, y) {
    const c = H / 2 - 0.5; if (M.shape === 'free') return sample(FW, x, y);
    if (!M.shape) return Math.abs(y - riverY(x));
    if (M.shape === 'island') { const a = arms(x), k = Math.min(1.6, Math.abs(arms(x + 0.5) - arms(x - 0.5))); return Math.min(Math.abs(y - c - a), Math.abs(y - c + a)) / Math.sqrt(1 + k * k * 0.5); }
    if (M.shape === 'twin') return Math.min(Math.abs(y - bank(x)), Math.abs(y - (H - 1 - bank(W - 1 - x))));
    if (M.shape === 'lakes') return M.lakes.reduce((d, l) => Math.min(d, 1.7 + (Math.hypot((x - l[0]) / l[1], (y - c) / l[2]) - 1) * l[1]), 99);
    if (M.shape === 'lake') return 1.7 + (Math.hypot((x - W / 2 + 0.5) / M.lake[0], (y - c) / M.lake[1]) - 1) * Math.min(M.lake[0], M.lake[1]);
    return 99;
  }
  const bank = x => H / 2 - 0.5 + M.sep + Math.sin(x * M.wave[0]) * M.wave[1];      // the near one of two rivers, or two ridges; the far one mirrors it
  const stoneDist = (x, y) => M.shape === 'free' ? sample(FR, x, y) : M.shape === 'ridge' ? Math.abs(y - riverY(x)) : M.shape === 'walls' ? Math.min(Math.abs(y - bank(x)), Math.abs(y - (H - 1 - bank(W - 1 - x)))) : 99;      // the same for a mountain ridge
  const fordAt = (fx, fy) => M.shape === 'free' ? within(SHALLOWS, fx - 0.5, fy - 0.5, 0.6) : FORDS.some(f => fx > f - 0.1 && fx < f + 2.1);
  const crossings = x => M.shape === 'twin' ? [H - 1 - bank(W - 1 - x), bank(x)] : M.shape === 'island' ? [H / 2 - 0.5 - arms(x), H / 2 - 0.5 + arms(x)].filter((y, i, l) => !i || y - l[0] > 1) : [riverY(x)];
  function load(name) {
    if (!MAPS[name]) name = 'duel'; if (name === map) return api;
    map = name; M = MAPS[name]; W = M.W; H = M.H; WW = W * T; WH = H * T;
    const turn = p => [W - 1 - p[0], H - 1 - p[1]];
    KEEPS = []; for (const k of M.keeps) KEEPS.push({ tx: k[0], ty: k[1] }, { tx: W - 1 - k[0], ty: H - 1 - k[1] });
    VILLAGES = M.villages.map(v => ({ name: v[0], tx: v[1], ty: v[2] })).concat(M.villages.map((v, i) => ({ name: M.north[i], tx: W - 1 - v[1], ty: H - 1 - v[2] })));
    if (M.center) VILLAGES.push({ name: M.center, tx: W / 2 - 0.5, ty: H / 2 - 0.5 });      // one village in the very middle belongs to neither half
    HOMES = []; for (const h of M.homes) HOMES.push(h, h + M.villages.length);
    ROADS = M.roads.concat(M.roads.map(l => l.map(turn))); BRIDGES = M.bridges; FORDS = M.fords;
    MINES = []; M.mines.forEach((m, i) => { const x = (m[0] + 0.5) * T, y = (m[1] + 0.5) * T; MINES.push({ x, y, side: i * 2 }, { x: WW - x, y: WH - y - 34, side: i * 2 + 1 }); });      // 34: the men dig in front of a mine, and it is their place that must mirror
    SPANS = []; SHALLOWS = []; SNOW = []; if (M.shape === 'free') freeShape();
    FIELDS = fields();
    PLOTS = []; for (const k of M.keeps) { const x = (k[0] + 0.5) * T + (k[0] < W / 2 ? -112 : 112), y = (k[1] + 0.5) * T + 14; PLOTS.push({ x, y }, { x: WW - x, y: WH - y }); }
    gs = new Float32Array(W * H); from = new Int32Array(W * H); shut = new Uint8Array(W * H);
    if (!built[name]) { built.house[name] = new Uint8Array(W * H); built[name] = build(); const h = built.house[name]; for (let i = 0; i < h.length >> 1; i++) h[i] = h[h.length - 1 - i] = h[i] | h[h.length - 1 - i]; }      // and the mirror image of each, so it is the same for both sides
     grid = built[name]; house = built.house[name]; return api;
  }
  // Fixed places to farm, in map pixels: beside every village and every keep.
  // v is the village the field belongs to, or -1.
  function fields() {
    const l = [], half = M.villages.length;
    for (let i = 0; i < half; i++) for (const s of [-1, 1]) {
      const v = VILLAGES[i]; if (roadDist(v.tx + s * 2.8, v.ty) < 0.7) continue;
      l.push({ x: (v.tx + 0.5) * T + s * 44, y: (v.ty + 0.5) * T - 4, v: i }, { x: WW - (v.tx + 0.5) * T - s * 44, y: WH - (v.ty + 0.5) * T + 4, v: i + half });
    }
    if (M.center) for (const s of [-1, 1]) l.push({ x: WW / 2 + s * 46, y: WH / 2 - s * 4, v: half * 2 });
    for (const k of KEEPS) for (const s of [-1, 1]) l.push({ x: (k.tx + 0.5) * T + s * 70, y: (k.ty + 0.5) * T, v: -1 });
    for (const m of MINES) for (const s of [-1, 1]) l.push({ x: m.x + s * 21, y: m.y + 17, v: -1, gold: true, side: m.side });     // two teams fit in front of each mine
    return l;
  }
  function build() {
    const grid = new Uint8Array(W * H), pair = (l, x) => l.some(b => x === b || x === b + 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lower = y >= H / 2, mx = lower ? x : W - 1 - x, my = lower ? y : H - 1 - y;
      const rd = roadDist(x, y), wd = waterDist(x, y), sd = stoneDist(x, y), inRiver = wd < 1.7;
      let v = GRASS;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      if (M.shape === 'free' && (inRiver || sd < 2.3)) v = inRiver ? within(SPANS, x, y, 0) ? BRIDGE : within(SHALLOWS, x, y, 0) ? FORD : RIVER : within(SNOW.filter(s => s.open), x, y, 0) ? ROAD : within(SNOW, x, y, 0) ? PASS : ROCK;
      else if (inRiver) v = pair(BRIDGES, x) ? BRIDGE : pair(FORDS, x) ? FORD : RIVER;
      else if (sd < 2.3) v = pair(M.gaps, x) ? ROAD : pair(M.high, x) ? PASS : ROCK;
      else if (rd < 0.75) v = ROAD;
      else if (edge) v = TREE;
      else {
        const nearV = VILLAGES.some(q => Math.abs(q.tx - x) < 4 && Math.abs(q.ty - y) < 4);
        const nearK = KEEPS.some(q => Math.hypot(q.tx - x, q.ty - y) < 7);
        const shore = Math.min(wd, sd) < 3, nearF = FIELDS.concat(PLOTS).some(f => Math.abs(f.x / T - 0.5 - x) < 2.2 && Math.abs(f.y / T - 0.5 - y) < 2.2);
        if (!nearV && !nearF && !nearK && !shore && rd > 1.6 && noise(mx * 0.27 + 40, my * 0.27 + 7) > (M.plain && Math.abs(y - H / 2 + 0.5) < M.plain ? 0.7 : M.dense || 0.57)) v = TREE;      // open country in the middle, where armies meet
      }
      grid[y * W + x] = v;
    }
    // Buildings are always drawn from the south. So that neither side has to walk further round them, castle walls are turned with the map,
    // and people may walk in among houses, though nobody is sent to stand there.
    for (const k of KEEPS) for (let y = -1; y <= 0; y++) for (let x = 0; x < 4; x++) grid[(k.ty + y + (k.ty < H / 2 ? 1 : 0)) * W + (k.ty < H / 2 ? W - 4 - Math.floor(W - 1 - k.tx) + 1 : Math.floor(k.tx) - 1) + x] = WALL;
    for (const v of VILLAGES) for (let x = Math.floor(v.tx - 1); x <= Math.ceil(v.tx + 1); x++) built.house[map][Math.floor(v.ty - 2) * W + x] = 1;
    for (const m of MINES) for (const x of [-0.5, 0.5]) built.house[map][Math.floor((m.y - 6) / T) * W + Math.floor(m.x / T + x)] = 1;
    return grid;
  }

  const seasonAt = t => Math.min(3, Math.floor(t / SEASON));
  const riverAt = t => t < SEASON ? 'flood' : t < FREEZE ? 'low' : t < THAW ? 'ice' : 'flood';
  function tileAt(x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    return tx < 0 || ty < 0 || tx >= W || ty >= H ? TREE : grid[ty * W + tx];
  }
  function open(v, river) {
    if (v === TREE || v === WALL || v === ROCK) return false;
    if (v === PASS) return river !== 'ice';
    if (v === RIVER) return river === 'ice';
    if (v === FORD) return river !== 'flood';
    return true;
  }
  function openTile(tx, ty, river) { return tx >= 0 && ty >= 0 && tx < W && ty < H && open(grid[ty * W + tx], river); }
  // A point exactly on the edge between two tiles belongs to one in the south and to its mirror image in the north.
  const lean = y => y < WH / 2 ? -1e-4 : 1e-4;
  function nearestOpen(x, y, river) {
    const e = lean(y), cx = Math.max(0, Math.min(W - 1, Math.floor((x + e) / T))), cy = Math.max(0, Math.min(H - 1, Math.floor((y + e) / T)));
    const stand = (a, b) => openTile(a, b, river) && !house[b * W + a]; if (stand(cx, cy)) return { x, y };
    let best = null, bd = 1e9;
    for (let r = 1; r < 9 && !best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const dx = e > 0 ? i : -i, dy = e > 0 ? j : -j; if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !stand(cx + dx, cy + dy)) continue;
      const px = (cx + dx + 0.5) * T, py = (cy + dy + 0.5) * T, d = Math.hypot(px - x, py - y) + Math.hypot(px - WW / 2, py - WH / 2) * 1e-5;      // of two as near, the one toward the middle: the same rule for both sides
      if (d < bd) { bd = d; best = { x: px, y: py }; }
    }
    return best || { x, y };
  }

  // A* over tiles. Always returns a route, to the closest reachable tile if need be.
  function findPath(x0, y0, x1, y1, river) {
    const goal = nearestOpen(x1, y1, river), start = nearestOpen(x0, y0, river);
    const e0 = lean(start.y), e1 = Math.abs(goal.y - WH / 2) < 1e-3 ? e0 : lean(goal.y), sx = Math.floor((start.x + e0) / T), sy = Math.floor((start.y + e0) / T), ex = Math.floor((goal.x + e1) / T), ey = Math.floor((goal.y + e1) / T);      // a goal right on the middle line leans toward whoever walks there
    const turn = y0 < WH / 2 ? -1 : 1;         // of two roads as good, north and south must pick mirrored ones
    gs.fill(1e9); shut.fill(0); from.fill(-1);
    const heap = [], push = (f, i) => {
      let c = heap.push([f, i]) - 1;
      while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
    }, pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let p = 0; ;) {
          let c = p * 2 + 1; if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[p][0] <= heap[c][0]) break;
          [heap[p], heap[c]] = [heap[c], heap[p]]; p = c;
        }
      }
      return top;
    };
    const h = (x, y) => { const a = Math.abs(x - ex), b = Math.abs(y - ey); return (Math.max(a, b) + 0.41 * Math.min(a, b)) * 0.8; };
    const si = sy * W + sx; gs[si] = 0; push(h(sx, sy), si);
    let best = si, bh = h(sx, sy);
    while (heap.length) {
      const i = pop()[1]; if (shut[i]) continue; shut[i] = 1;
      const x = i % W, y = (i / W) | 0, hh = h(x, y);
      if (hh < bh) { bh = hh; best = i; }
      if (x === ex && y === ey) { best = i; break; }
      for (let ey0 = -1; ey0 <= 1; ey0++) for (let ex0 = -1; ex0 <= 1; ex0++) {
        const dx = ex0 * turn, dy = ey0 * turn; if (!dx && !dy || !openTile(x + dx, y + dy, river)) continue;
        if (dx && dy && (!openTile(x + dx, y, river) || !openTile(x, y + dy, river))) continue;
        const n = (y + dy) * W + x + dx; if (shut[n]) continue;
        const v = grid[n], c = gs[i] + (dx && dy ? 1.41 : 1) * (v === ROAD || v === BRIDGE ? 0.8 : 1);
        if (c < gs[n]) { gs[n] = c; from[n] = i; push(c + h(x + dx, y + dy), n); }
      }
    }
    const tiles = []; for (let i = best; i >= 0; i = from[i]) tiles.push(i);
    tiles.reverse();
    const pts = tiles.map(i => ({ x: (i % W + 0.5) * T, y: (((i / W) | 0) + 0.5) * T }));
    if (pts.length) { pts[0] = { x: x0, y: y0 }; if (best === ey * W + ex) pts.length > 1 ? pts[pts.length - 1] = goal : pts.push(goal); }
    // Cut corners where the straight line stays on the same kind of ground.
    const out = []; let a = 0;
    while (a < pts.length - 1) {
      let b = a + 1;
      while (b + 1 < pts.length && clear(pts[a], pts[b + 1], river, turn)) b++;
      out.push(pts[b]); a = b;
    }
    return out;
  }
  function clear(a, b, river, turn) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 5), e = turn * 0.01, k0 = tileAt(b.x + e, b.y + e) === ROAD;      // e: a point right on an edge counts as the mirrored tile for the other side
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      for (const o of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) if (i && i < n && !open(tileAt(x + o[0] + e, y + o[1] + e), river)) return false;
      if ((tileAt(x + e, y + e) === ROAD) !== k0) return false;
    }
    return true;
  }

  // ------------------------------------------------------------ match state
  const foes = (a, b) => ((a ^ b) & 1) === 1, dirOf = s => s & 1 ? 1 : -1, allyOf = (S, s) => S.sides[s ^ 2] && !S.sides[s ^ 2].out ? s ^ 2 : -1;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function rnd(S) {
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    let r = Math.imul(S.seed ^ (S.seed >>> 15), 1 | S.seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }
  // opts: map, seed, level (0 to 2), bots (which sides the computer plays),
  // gentle (sides whose computer player always plays at normal strength)
  function newMatch(opts) {
    opts = opts || {}; load(opts.map || 'duel');
    const level = opts.level == null ? 1 : opts.level, bots = opts.bots || [false, true], n = KEEPS.length;
    const seed = opts.seed || (Date.now() & 0x7fffffff), S = { v: 5, seed0: seed, map, fog: opts.fog ? 1 : 0, markets: KEEPS.map(() => null), towers: [], t: 0, n: 10, seed, units: [], riders: [], events: [], over: null, river: 'flood',
      keeps: KEEPS.map((k, i) => ({ id: i + 1, side: i, type: 'keep', x: (k.tx + 0.5) * T, y: (k.ty + 0.5) * T, hp: KEEP_HP, max: KEEP_HP, aim: 0 })),
      villages: VILLAGES.map((v, i) => ({ i, name: v.name, x: (v.tx + 0.5) * T, y: (v.ty + 0.5) * T, owner: HOMES.indexOf(i), taker: -1, take: 0 })),
      sides: KEEPS.map((_, s) => { const lvl = opts.gentle && opts.gentle[s] ? 1 : level;
        return { gold: 240, food: 110, free: RIDERS, respawn: [], queue: [], ai: {}, hungry: false, out: false, bot: !!bots[s], lvl,
          boost: bots[s] ? [0.62, 0.88, 1.05][lvl] : 1, stat: { trained: 0, lost: 0, ridersLost: 0, ridersCut: 0, sent: 0 } }; }) };
    for (let s = 0; s < n; s++) {
      const k = S.keeps[s], d = dirOf(s);
      addUnit(S, s, 'king', k.x, k.y + d * 66);
      for (const x of [-44, 44]) toField(S, addUnit(S, s, 'farmer', k.x + d * x, k.y + d * 34), k);      // workers only: what army he wants is his first choice
    }
    return S;
  }
  function addUnit(S, side, type, x, y) {
    const d = TYPES[type], p = nearestOpen(x, y, S.river);
    const u = { id: ++S.n, side, type, x: p.x, y: p.y, hp: d.men * d.hp, max: d.men * d.hp, mode: 'hold', gx: p.x, gy: p.y,
      path: [], tid: 0, foe: 0, fight: 0, stamp: 0, calm: 0, look: rnd(S) * 0.3, repath: 0, face: side & 1 ? 1 : -1, moving: false, cold: false, work: 0, field: -1 };
    if (S.sides && !S.sides[side].bot && type !== 'king' && type !== 'farmer' && type !== 'trebuchet') u.stance = 'd';      // the computer's squads keep their old habits
    S.units.push(u); return u;
  }
  const kingOf = (S, s) => S.units.find(u => u.side === s && u.type === 'king');
  const squadsOf = (S, s) => S.units.filter(u => u.side === s && u.type !== 'king' && u.type !== 'farmer');   // soldiers only
  const farmersOf = (S, s) => S.units.filter(u => u.side === s && u.type === 'farmer');
  const farmCap = (S, s) => FARMS + owned(S, s);
  const entity = (S, id) => id < 5 ? S.keeps.find(k => k.id === id && k.hp > 0) : id < 10 ? S.markets.find(m => m && m.id === id && m.hp > 0) : S.units.find(u => u.id === id) || S.towers.find(t => t.id === id && t.hp > 0);
  const building = t => t.type === 'market' || t.type === 'tower';
  // The places a lord's orders reach at once: around him, and around his finished towers.
  const posts = (S, side) => [kingOf(S, side)].concat(S.towers.filter(t => t.side === side && t.built >= 1)).filter(Boolean);
  const inReach = (S, side, u) => posts(S, side).some(p => dist(p, u) <= COMMAND);
  const atHome = (S, u) => u.type !== 'farmer' && S.keeps[u.side].hp > 0 && dist(S.keeps[u.side], u) < HOME;
  // Calls f for everything through which a side (and its ally) sees, until f says true.
  function eyes(S, side, f) {
    for (const u of S.units) if (!foes(u.side, side) && f(u, SIGHT[u.type])) return true;
    for (const k of S.keeps) if (k.hp > 0 && !foes(k.side, side) && f(k, SIGHT.keep)) return true;
    for (const v of S.villages) if (v.owner >= 0 && !foes(v.owner, side) && f(v, SIGHT.village)) return true;
    for (const w of S.towers) if (w.built >= 1 && !foes(w.side, side) && f(w, SIGHT.tower)) return true;
    for (const r of S.riders) if (!foes(r.side, side) && f(r, SIGHT.rider)) return true;
    return false;
  }
  const spots = (S, side, p, slack) => !S.fog || eyes(S, side, (o, r) => { const x = o.x - p.x, y = o.y - p.y; r += slack || 0; return x * x + y * y < r * r; });
  const menOf = u => Math.ceil(u.hp / TYPES[u.type].hp);
  const owned = (S, s) => S.villages.filter(v => v.owner === s).length;
  const teamOwns = (S, s) => S.villages.filter(v => v.owner >= 0 && !foes(v.owner, s)).length;
  const capOf = (S, s) => (M.cap || 4) + owned(S, s);      // a large map may allow a larger army
  const powerOf = u => TYPES[u.type].power * u.hp / u.max;
  function income(S, s) {
    const q = seasonAt(S.t), o = owned(S, s);
    const busy = farmersOf(S, s).filter(u => u.work >= 1), dig = busy.filter(u => FIELDS[u.field] && FIELDS[u.field].gold).length;
    return { gold: GOLD_KEEP + GOLD_VILLAGE * o + GOLD_MINE * dig, food: HARVEST * SEASON_FOOD[q] * (busy.length - dig) };
  }
  const near2 = (S, side, x, y, d) => S.units.some(u => foes(u.side, side) && u.type !== 'farmer' && Math.hypot(u.x - x, u.y - y) < d);
  function mayFarm(S, side, f) { if (f.gold) return true; const v = f.v < 0 ? null : S.villages[f.v]; return !v || v.owner < 0 || !foes(v.owner, side); }
  const taken = (S, i, but) => S.units.some(u => u.type === 'farmer' && u !== but && (u.field === i || u.mode === 'go' && Math.hypot(u.gx - FIELDS[i].x, u.gy - FIELDS[i].y) < 10));
  function freeField(S, side, x, y, reach, but, skip) {       // the nearest field these farmers could work
    let best = -1, bd = reach;                   // of two as near, the one closer to these men
    FIELDS.forEach((f, i) => { const d = Math.hypot(f.x - x, f.y - y) + (but ? dist(f, but) * 1e-4 : 0); if (d < bd && mayFarm(S, side, f) && !taken(S, i, but) && !(skip && skip.has(i))) { bd = d; best = i; } });
    return best;
  }
  function whyDeal(S, side, what) {           // what stops this side building or using a market, if anything
    const p = S.sides[side], m = S.markets[side]; if (S.over || p.out) return 'gold';
    if (what === 'market') return m ? 'has' : p.gold < MARKET.cost ? 'gold' : null;
    return !m || m.built < 1 ? 'none' : what === 'buy' ? (p.gold < MARKET.lot ? 'gold' : null) : p.food < MARKET.lot ? 'food' : null;
  }
  // What one deal gives right now: food for 50 gold, or gold for 50 food.
  const offer = (S, side, what) => Math.round(MARKET[what === 'buy' ? 'food' : 'gold'] * (S.markets[side] ? S.markets[side][what] : 1));
  function deal(S, side, what) {
    const no = whyDeal(S, side, what), p = S.sides[side]; if (no) return no;
    if (what === 'market') { p.gold -= MARKET.cost; S.markets[side] = { id: side + 5, side, type: 'market', x: PLOTS[side].x, y: PLOTS[side].y, hp: MARKET.hp, max: MARKET.hp, built: 0, buy: 1, sell: 1 }; return S.markets[side]; }
    const m = S.markets[side], got = offer(S, side, what), a = what === 'buy' ? 'gold' : 'food', b = what === 'buy' ? 'food' : 'gold';
    p[a] -= MARKET.lot; p[b] += got; m[what] = Math.max(MARKET.floor, m[what] * MARKET.drop); return m;
  }
  function whyNot(S, side, type) {             // what stops this side raising a squad, if anything
    if (DEALS.includes(type)) return whyDeal(S, side, type);
    const d = TYPES[type], p = S.sides[side];
    if (d.from && seasonAt(S.t) < d.from) return 'early';
    return S.over || p.out || p.gold < d.cost ? 'gold' : (type === 'farmer' ? farmersOf(S, side).length >= farmCap(S, side) : squadsOf(S, side).length >= capOf(S, side)) ? (type === 'farmer' ? 'farms' : 'cap') : p.food < d.food ? 'food' : null;
  }
  function toField(S, u, k) {                 // new farmers set off for the nearest safe field on their own
    const unsafe = new Set(); FIELDS.forEach((f, i) => { if (f.gold || near2(S, u.side, f.x, f.y, 130)) unsafe.add(i); });
    const i = freeField(S, u.side, k.x, k.y, 420, u, unsafe); if (i < 0) return;
    u.mode = 'go'; u.gx = FIELDS[i].x; u.gy = FIELDS[i].y; u.path = findPath(u.x, u.y, u.gx, u.gy, S.river);
  }
  function train(S, side, type) {
    if (DEALS.includes(type)) return deal(S, side, type);
    const d = TYPES[type], p = S.sides[side], no = whyNot(S, side, type); if (no) return no;
    p.gold -= d.cost; p.food -= d.food; if (type !== 'farmer') p.stat.trained++; p.made = (p.made || 0) + 1;
    const k = S.keeps[side], dir = dirOf(side), n = p.made;
    const u = addUnit(S, side, type, k.x - dir * (((n * 37) % 90) - 45), k.y + dir * (38 + (n % 2) * 24));
    if (type === 'farmer') toField(S, u, k);
    S.events.push({ e: 'trained', side, id: u.id, x: u.x, y: u.y });
    return u;
  }

  // ----------------------------------------------------------------- orders
  // order = { kind:'go', x, y } | { kind:'attack', tid } | { kind:'back' } | { kind:'join' }
  // Farmers, and squads near the king, obey at once. The rest wait for a rider.
  function issue(S, side, ids, order) {
    const king = kingOf(S, side), p = S.sides[side];
    if (!king || S.over) return { near: 0, far: 0 };
    order = Object.assign({}, order, { stamp: ++S.n });
    const us = ids.map(i => entity(S, i)).filter(u => u && u.side === side && TYPES[u.type]);
    if (order.kind === 'stance') {              // his captains see to this themselves, wherever they are: no rider needed
      const men = us.filter(u => u.type !== 'king' && u.type !== 'farmer' && u.type !== 'trebuchet');
      for (const u of men) { u.stance = order.v === 'a' ? 'a' : 'd'; u.prey = u.back = 0; } return { near: men.length, far: 0 };
    }
    if (order.kind === 'attack') { const t = entity(S, order.tid); if (t) { order.x = t.x; order.y = t.y; } }      // where the target was seen
    if (order.kind === 'go') {
      // Give each squad its own place, so they do not all stand on one spot.
      order.slots = {};
      const army = us.filter(u => u.type !== 'farmer'), cols = Math.min(3, Math.ceil(Math.sqrt(army.length))), used = new Set();
      for (const u of us) if (u.type === 'farmer') {        // farmers make for the nearest free field
        const f = freeField(S, side, order.x, order.y, us.length > army.length + 1 ? 160 : 40, u, used); if (f >= 0) used.add(f);
        order.slots[u.id] = f >= 0 ? { x: FIELDS[f].x, y: FIELDS[f].y } : nearestOpen(order.x, order.y, S.river);
      }
      army.forEach((u, i) => {
        const row = (i / cols) | 0, inRow = Math.min(cols, army.length - row * cols), c = i % cols;
        order.slots[u.id] = nearestOpen(order.x - (c - (inRow - 1) / 2) * 36 * dirOf(side), order.y - row * 28 * dirOf(side), S.river);
      });
    }
    const far = [];
    for (const u of us) {
      if (u === king || u.type === 'farmer' || inReach(S, side, u)) obey(S, u, order);   // farmers know their work and need no rider
      else far.push(u.id);
      for (const q of p.queue) q.ids = q.ids.filter(i => i !== u.id);
    }
    p.queue = p.queue.filter(q => q.ids.length);
    if (!far.length) return { near: us.length, far: 0 };
    let queued = false;
    if (p.free > 0) sendRider(S, side, far, order); else { p.queue.push({ ids: far, order }); queued = true; }
    return { near: us.length - far.length, far: far.length, queued };
  }
  function sendRider(S, side, ids, order) {
    const king = kingOf(S, side), p = S.sides[side];
    let at = king; const left = ids.map(i => entity(S, i)).filter(Boolean), stops = [];
    while (left.length) { left.sort((a, b) => dist(a, at) - dist(b, at)); at = left.shift(); stops.push(at.id); }
    if (!stops.length) return;
    const first = entity(S, stops[0]), from = posts(S, side).sort((a, b) => dist(a, first) - dist(b, first))[0];   // he sets out from the king or the nearest tower
    p.free--; p.stat.sent++;
    S.riders.push({ id: ++S.n, side, x: from.x, y: from.y, hp: RIDER_HP, stops, order, back: false, path: [], repath: 0, face: 1 });
    S.events.push({ e: 'rider', side, x: from.x, y: from.y });
  }
  function whyTower(S, side, u) {              // what stops this squad building a tower where it stands, if anything
    const v = tileAt(u.x, u.y), near = l => l.some(o => dist(o, u) < TOWER.apart);
    return S.sides[side].gold < TOWER.cost ? 'gold' : S.towers.filter(t => t.side === side).length >= TOWER.most ? 'most' : v === RIVER || v === FORD || v === BRIDGE ? 'river' : near(S.towers) ? 'near' : null;
  }
  function raise(S, u) {
    const no = u.type === 'farmer' || u.type === 'king' ? 'who' : whyTower(S, u.side, u);
    if (no) { S.events.push({ e: 'tower', side: u.side, up: -1, why: no, x: u.x, y: u.y }); return; }
    S.sides[u.side].gold -= TOWER.cost; S.towers.push({ id: ++S.n, side: u.side, type: 'tower', x: u.x, y: u.y + dirOf(u.side) * 14, hp: TOWER.hp, max: TOWER.hp, built: 0 });
  }
  function obey(S, u, o) {
    if (o.stamp < u.stamp) return;             // an older order that arrived late
    u.stamp = o.stamp; u.foe = 0; u.tid = 0; if (u.stance) { u.prey = u.back = 0; u.ox = u.x; u.oy = u.y; }
    if (o.kind === 'tower') { u.mode = 'hold'; u.gx = u.x; u.gy = u.y; u.path = []; raise(S, u); return; }
    if (o.kind === 'attack' && u.type === 'trebuchet' && o.tid >= 5) return;      // nor do trebuchets fight men
    if (o.kind === 'attack' && u.type !== 'farmer') { u.mode = 'attack'; u.tid = o.tid; u.lx = o.x; u.ly = o.y; u.path = []; u.repath = 0; return; }
    let g;
    if (o.kind === 'out') { if (u.type !== 'king' || !u.inside) return; g = doorstep(S, u.side); u.mode = 'go'; }
    else if (o.kind === 'go') { g = o.slots && o.slots[u.id] || o; u.calm = u.fight ? 4 : 0; u.mode = 'go'; }
    else if (o.kind === 'attack') return;           // farmers do not fight
    else {
      const k = o.kind === 'back' ? S.keeps[u.side] : kingOf(S, u.side) || S.keeps[u.side];
      const a = (u.id * 2.4) % 6.28, dir = dirOf(u.side);
      g = u.type === 'king' ? gate(S, u.side) : o.kind === 'back' ? { x: k.x - dir * (((u.id * 31) % 100) - 50), y: k.y + dir * (42 + (u.id % 2) * 22) } : { x: k.x - dir * Math.cos(a) * 38, y: k.y - dir * Math.sin(a) * 38 };
      u.mode = 'back';
    }
    const q = nearestOpen(g.x, g.y, S.river);
    u.gx = q.x; u.gy = q.y; u.path = findPath(u.x, u.y, q.x, q.y, S.river);
  }

  // ------------------------------------------------------------------- step
  function step(S) {
    if (S.over) return; if (S.map !== map) load(S.map);
    const dt = STEP, was = seasonAt(S.t);
    S.t += dt;
    const q = seasonAt(S.t), river = riverAt(S.t);
    if (q !== was) S.events.push({ e: 'season', q });
    if (river !== S.river) {
      const old = S.river; S.river = river;
      S.events.push({ e: 'river', river });
      if (old === 'ice') for (const u of S.units.concat(S.riders)) {
        const v = tileAt(u.x, u.y);
        if (v === RIVER || v === FORD) { u.hp = 0; S.events.push({ e: 'drown', side: u.side, type: u.type || 'rider', x: u.x, y: u.y }); }
      }
      for (const u of S.units) if (u.path.length) u.path = findPath(u.x, u.y, u.gx, u.gy, river);
      for (const r of S.riders) r.repath = 0;
    }
    economy(S, q, dt);
    for (const u of S.units) if (u.hp > 0) u.type === 'farmer' ? till(S, u, dt) : think(S, u, dt);
    S.odd = !S.odd; for (const u of S.odd ? S.units : S.units.slice().reverse()) if (u.hp > 0) act(S, u, q, dt);      // whoever moves and strikes first takes turns
    separate(S, dt);
    for (const k of S.keeps) keepFire(S, k, dt);
    for (const r of S.riders) ride(S, r, q, dt);
    for (const v of S.villages) capture(S, v, dt);
    bury(S);
    if (S.over) return;
    for (let s = 0; s < S.sides.length; s++) {
      const p = S.sides[s]; if (p.out) continue;
      p.respawn = p.respawn.map(x => x - dt).filter(x => x > 0 || !(p.free++, true));
      while (p.free > 0 && p.queue.length) {
        const o = p.queue.shift(), king = kingOf(S, s), far = [];
        for (const id of o.ids) { const u = entity(S, id); if (u) inReach(S, s, u) ? obey(S, u, o.order) : far.push(id); }
        if (far.length) sendRider(S, s, far, o.order);
      }
    }
    if (S.t >= YEAR) yearEnd(S);
  }
  function economy(S, q, dt) {
    for (const w of S.towers) if (w.built < 1 && S.units.some(u => u.side === w.side && u.type !== 'farmer' && dist(u, w) < 55)) {     // someone has to stay and build it
      w.built = Math.min(1, w.built + dt / TOWER.time); if (w.built >= 1) S.events.push({ e: 'tower', side: w.side, up: 1, x: w.x, y: w.y });
    }
    for (const m of S.markets) if (m) {
      if (m.built < 1) { m.built = Math.min(1, m.built + dt / MARKET.time); if (m.built >= 1) S.events.push({ e: 'market', side: m.side, up: 1, x: m.x, y: m.y }); }
      m.buy = Math.min(1, m.buy + MARKET.rest * dt); m.sell = Math.min(1, m.sell + MARKET.rest * dt);
    }
    for (let s = 0; s < S.sides.length; s++) {
      const p = S.sides[s]; if (p.out) continue; const i = income(S, s), boost = p.bot ? p.boost : 1;
      p.gold = Math.min(999, p.gold + i.gold * dt * boost);
      p.food = Math.max(0, Math.min(999, p.food + i.food * dt));
      p.mend = 0;
    }
    const short = new Set();
    for (const u of S.units) {
      const p = S.sides[u.side], home = supplied(S, u);
      u.cold = u.type !== 'king' && u.type !== 'farmer' && q === 3 && !home;
      if (u.cold) { u.hp -= u.max * 0.0035 * dt; u.heal = 0; continue; }
      u.heal = !u.fight && u.hp < u.max && restAt(S, u);
      if (!u.heal) continue;
      const up = Math.min(u.max - u.hp, u.max * 0.018 * u.heal * dt), eat = up / u.max * TYPES[u.type].food * MEND;     // soldiers eat to mend; the king and workers do not
      if (eat > p.food) { u.heal = 0; short.add(u.side); continue; }
      u.hp += up; p.food -= eat; p.mend += eat / dt;
    }
    S.sides.forEach((p, s) => { p.hungry = short.has(s); if (p.hungry && S.t > (p.warned || 0)) { p.warned = S.t + 40; S.events.push({ e: 'hungry', side: s }); } });
  }
  // Squads mend only inside a village of their own team, the king only in his castle.
  // How fast a unit recovers where it stands: soldiers in their team's villages, or half as fast at their own castle; the king only inside it.
  // Supply lines: villages across the river belong to you, but nothing to heal with reaches them.
  const homeSide = (side, p) => dirOf(side) * (WH / 2 - p.y) > 0, mends = (S, side, v) => v.owner >= 0 && !foes(v.owner, side) && homeSide(side, v);
  const restAt = (S, u) => u.type === 'king' ? (u.inside ? 1 : 0) : S.villages.some(v => mends(S, u.side, v) && dist(u, v) < 50) ? 1 :
    u.type !== 'farmer' && S.keeps[u.side].hp > 0 && dist(u, S.keeps[u.side]) < 110 ? 0.5 : 0;
  function supplied(S, u) {
    return S.keeps.some(k => k.hp > 0 && !foes(k.side, u.side) && dist(u, k) < 190) || S.villages.some(v => v.owner >= 0 && !foes(v.owner, u.side) && dist(u, v) < 120);
  }
  function till(S, u, dt) {                   // farmers standing in a field set up, then harvest
    let at = -1;
    if (!u.path.length) FIELDS.forEach((f, i) => { if (Math.hypot(f.x - u.x, f.y - u.y) < 14 && mayFarm(S, u.side, f) && !S.units.some(w => w !== u && w.type === 'farmer' && w.field === i)) at = i; });
    if (at !== u.field) { u.field = at; u.work = 0; }
    if (at >= 0) { u.work = Math.min(1, u.work + dt / SET_UP); if (u.mode === 'hold') { u.gx = FIELDS[at].x; u.gy = FIELDS[at].y; } }
  }
  // A king resting at his own castle is inside it. Nobody can touch him there
  // while it stands, his orders still carry, and he does not fight.
  // Where a king rides out to: clear of the towers, so he can be seen, and away from any enemy at the gate.
  function doorstep(S, side) {
    const k = S.keeps[side], d = dirOf(side), far = p => Math.min(999, ...S.units.filter(u => foes(u.side, side) && u.type !== 'farmer').map(u => dist(u, p)));
    const spots = [[0, d * 84], [-64, 0], [64, 0], [0, -d * 84]].map(([x, y]) => ({ x: k.x + x, y: k.y + y }));
    return spots.find(p => far(p) > 130) || spots.sort((a, b) => far(b) - far(a))[0];
  }
  const gate = (S, side) => ({ x: S.keeps[side].x, y: S.keeps[side].y + dirOf(side) * 36 });
  function think(S, u, dt) {
    if (u.type === 'king') { u.inside = S.keeps[u.side].hp > 0 && u.mode === 'hold' && !u.path.length && dist(u, gate(S, u.side)) < 14; if (u.inside) { u.foe = 0; return; } }
    u.calm = Math.max(0, u.calm - dt);
    if ((u.look -= dt) > 0) return;
    u.look = 0.3;
    const d = TYPES[u.type];
    if (u.mode === 'back' || u.calm > 0) { u.foe = 0; return; }
    if (S.fog && u.mode === 'attack') {        // out of sight: go to where the target was last seen
      const t = entity(S, u.tid);
      if (t && TYPES[t.type] && !t.inside) {
        if (spots(S, u.side, t, 12)) { u.lx = t.x; u.ly = t.y; }
        else { const p = nearestOpen(u.lx, u.ly, S.river); u.mode = 'go'; u.tid = 0; u.gx = p.x; u.gy = p.y; u.path = findPath(u.x, u.y, p.x, p.y, S.river); }
      }
    }
    if (u.type === 'king') {                  // he never picks a fight himself: only a charge he was ordered into
      const t = u.mode === 'attack' ? entity(S, u.tid) : null;
      if (u.mode === 'attack' && (!t || t.inside)) { u.mode = 'hold'; u.tid = 0; u.gx = u.x; u.gy = u.y; u.path = []; }
      u.foe = t && !t.inside ? t.id : 0; return;
    }
    if (u.mode === 'attack') {
      let t = entity(S, u.tid);
      if (t && t.inside) { t = S.keeps[t.side]; u.tid = t.id; }       // he is behind his walls: go for the walls
      if (!t) { u.mode = 'hold'; u.tid = 0; u.gx = u.x; u.gy = u.y; u.path = []; }
      else if (t.type === 'keep' || building(t) || dist(t, u) < d.aggro) {
        // Sent at a building, a squad fights soldiers who bar the way, but never
        // the king, and once it can strike the walls it does nothing else.
        const walls = t.type === 'keep' || building(t), there = walls && dist(t, u) <= d.range + (t.type === 'keep' ? 26 : 14);
        const near = walls && !there && u.type !== 'trebuchet' ? nearestFoe(S, u, d.range + 26, true) : null;
        u.foe = near ? near.id : t.id; return;
      }
    }
    let foe = u.type === 'trebuchet' ? null : nearestFoe(S, u, d.aggro);
    if (u.stance === 'a') { foe = hunt(S, u, foe); if (foe === undefined) return; }
    else if (u.stance === 'd') foe = guard(S, u, foe);
    else if (foe && u.mode === 'hold' && Math.hypot(foe.x - u.gx, foe.y - u.gy) > d.aggro + 45) foe = null;
    if (!foe && u.mode === 'hold') { for (const k of S.keeps) if (foes(k.side, u.side) && k.hp > 0 && dist(k, u) < (u.type === 'trebuchet' ? d.range + 26 : d.range + 60)) foe = k; }
    if (!foe && u.mode === 'hold' && u.type !== 'trebuchet') { for (const m of S.markets.concat(S.towers)) if (m && foes(m.side, u.side) && dist(m, u) < d.range + 50) foe = m; }
    if (u.mode === 'attack' && !foe) foe = entity(S, u.tid);
    u.foe = foe ? foe.id : 0;
  }
  // Stances. Aggressive: once after somebody, a squad stays after him however far he runs, until he is dead, out of sight
  // or it is told otherwise. In fog it goes on to where he was last seen, and it stays where the hunt ends.
  function hunt(S, u, foe) {
    const t = u.prey ? entity(S, u.prey) : null, live = t && TYPES[t.type] && t.hp > 0 && !t.inside;
    if (live && spots(S, u.side, t)) { u.lx = t.x; u.ly = t.y; if (!foe || dist(foe, u) > TYPES[u.type].range) foe = t; }
    else if (live && !foe && u.mode === 'hold') { const p = nearestOpen(u.lx, u.ly, S.river); u.prey = u.foe = 0; u.mode = 'go'; u.gx = p.x; u.gy = p.y; u.path = findPath(u.x, u.y, p.x, p.y, S.river); return undefined; }
    u.prey = foe ? foe.id : 0;
    if (foe) { u.lx = foe.x; u.ly = foe.y; if (u.mode === 'hold') { u.gx = u.x; u.gy = u.y; } }
    return foe;
  }
  // Defensive: it follows somebody no more than a few tiles from its post, or from its road, then turns back.
  // On the way back it still fights whoever comes within reach.
  function guard(S, u, foe) {
    const hold = u.mode === 'hold', near = foe && dist(foe, u) <= TYPES[u.type].range;
    if (!foe && !u.back) { u.ox = u.x; u.oy = u.y; return foe; }
    const x = hold ? u.gx : u.ox == null ? u.x : u.ox, y = hold ? u.gy : u.oy == null ? u.y : u.oy, off = Math.hypot(u.x - x, u.y - y);
    if (u.back) { if (hold ? off < 14 : S.t > u.back) { u.back = 0; u.ox = u.x; u.oy = u.y; } else return near ? foe : null; }
    if (off > LEASH && !near) { u.back = S.t + 4; return null; }
    return foe;
  }
  function nearestFoe(S, u, r, noKing) {
    let best = null, bd = r;
    for (const v of S.units) if (foes(v.side, u.side) && v.hp > 0 && !v.inside && !(noKing && v.type === 'king')) { const d = dist(u, v) + (v.type === 'farmer' ? 35 : 0); if (d < bd) { bd = d; best = v; } }   // soldiers first, farmers after
    return best;
  }
  function act(S, u, q, dt) {
    const d = TYPES[u.type], foe = u.foe ? entity(S, u.foe) : null;
    u.fight = 0; u.moving = false; const treb = u.type === 'trebuchet';
    if (foe && foe.hp > 0) {
      const reach = d.range + (foe.type === 'keep' ? 26 : building(foe) ? 14 : 0), gap = dist(u, foe);
      if (gap <= reach) {
        if (treb && u.work < 1) { u.work = Math.min(1, u.work + dt / AIM); u.face = foe.x >= u.x ? 1 : -1; return; }
        u.fight = foe.id; u.face = foe.x >= u.x ? 1 : -1;
        foe.hp -= d.dps * (u.type === 'king' ? 1 : menOf(u)) * d.vs[foe.type === 'tower' ? 'market' : foe.type] * (u.cold ? 0.75 : 1) * (atHome(S, u) ? HOME_HIT : 1) * (foe.type === 'king' && foe.fight ? KING_OPEN : 1) * dt;
        if (foe.type === 'keep') foe.hit = 1;
        return;
      }
      if (gap < 60 && walk(S, u, foe.x, foe.y, d.speed, q, dt)) { u.repath = 0; return; }
      u.repath -= dt;
      if (u.repath <= 0) { u.repath = 1; u.path = findPath(u.x, u.y, foe.x, foe.y, S.river); u.chase = true; }
      follow(S, u, d.speed, q, dt); return;
    }
    if (u.chase || (!u.path.length && Math.hypot(u.gx - u.x, u.gy - u.y) > 12)) {
      u.chase = false; u.path = findPath(u.x, u.y, u.gx, u.gy, S.river);
    }
    if (follow(S, u, d.speed, q, dt)) return;
    if (u.mode === 'go' || u.mode === 'back') { u.mode = 'hold'; u.gx = u.x; u.gy = u.y; }
  }
  function pace(q, x, y) {
    const v = tileAt(x, y), road = v === ROAD || v === BRIDGE;
    return (road ? (q === 1 ? 1.4 : 1.25) : 1) * (q === 3 && !road ? 0.85 : 1) * (v === FORD && q !== 3 ? 0.7 : 1);
  }
  function walk(S, u, x, y, speed, q, dt) {
    const dx = x - u.x, dy = y - u.y, l = Math.hypot(dx, dy); if (l < 0.01) return true;
    const e = u.side & 1 ? -1e-4 : 1e-4, m = Math.min(l, speed * pace(q, u.x + e, u.y + e) * dt), nx = u.x + dx / l * m, ny = u.y + dy / l * m;      // e: see clear
    if (!open(tileAt(nx + e, ny + e), S.river) && open(tileAt(u.x + e, u.y + e), S.river)) return false;
    u.x = nx; u.y = ny; u.moving = true; if (u.type === 'trebuchet') u.work = 0; if (Math.abs(dx) > 1) u.face = dx > 0 ? 1 : -1;
    return true;
  }
  function follow(S, u, speed, q, dt) {
    while (u.path.length && Math.hypot(u.path[0].x - u.x, u.path[0].y - u.y) < 3) u.path.shift();
    if (!u.path.length) return false;
    if (!walk(S, u, u.path[0].x, u.path[0].y, speed, q, dt)) {
      const g = u.path[u.path.length - 1]; u.path = findPath(u.x, u.y, g.x, g.y, S.river);
    }
    return true;
  }
  function separate(S, dt) {
    for (let i = 0; i < S.units.length; i++) for (let j = i + 1; j < S.units.length; j++) {
      const a = S.units[i], b = S.units[j]; if (foes(a.side, b.side) || a.inside || b.inside || a.type === 'farmer' || b.type === 'farmer') continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.1, want = a.type === 'king' || b.type === 'king' ? 20 : 27;
      if (d >= want) continue;
      const m = (want - d) * 1.5 * dt, ux = d < 0.2 ? -dirOf(a.side) : dx / d, uy = d < 0.2 ? 0 : dy / d;
      for (const [w, k] of [[a, -1], [b, 1]]) {
        const nx = w.x + ux * m * k, ny = w.y + uy * m * k;
        if (open(tileAt(nx, ny), S.river)) { w.x = nx; w.y = ny; if (w.mode === 'hold' && !w.foe) { w.gx = nx; w.gy = ny; } }
      }
    }
  }
  function keepFire(S, k, dt) {
    k.hit = Math.max(0, (k.hit || 0) - dt); k.aim = 0;
    if (k.hp <= 0) return;
    let best = null, bd = KEEP_RANGE;
    for (const u of S.units) if (foes(u.side, k.side) && u.hp > 0 && !u.inside) { const d = dist(u, k); if (d < bd) { bd = d; best = u; } }
    if (best) { best.hp -= KEEP_DPS * dt; k.aim = best.id; }
    const cut = S.t > SEASON && k.hp > 0 && !owned(S, k.side) ? 1 : 0;       // cut off: from summer on, a castle whose lord holds no village crumbles
    if (cut) { k.hp -= CRUMBLE * dt; if (!k.cut) S.events.push({ e: 'cut', side: k.side, x: k.x, y: k.y }); }
    k.cut = cut;
  }
  function ride(S, r, q, dt) {
    if (r.hp <= 0) return;
    // Squads that are not already fighting cut down riders who pass too close.
    for (const u of S.units) if (foes(u.side, r.side) && !u.fight && u.hp > 0 && u.type !== 'farmer') {
      const d = dist(u, r);
      if (u.type === 'archer' ? d < 80 : d < 42) { r.hp -= (u.type === 'archer' ? 10 : 42) * dt; r.by = u.id; }
    }
    if (r.hp <= 0) return;
    const king = kingOf(S, r.side); if (!king) return;
    let to = null;
    while (!r.back && r.stops.length && !(to = entity(S, r.stops[0]))) r.stops.shift();
    if (!to) { r.back = true; to = king; }
    if (dist(r, to) < (r.back ? 14 : 30)) {
      if (r.back) { r.home = true; return; }
      obey(S, to, r.order); S.events.push({ e: 'deliver', side: r.side, id: to.id, x: to.x, y: to.y });
      r.stops.shift(); r.repath = 0; return;
    }
    r.repath -= dt;
    if (r.repath <= 0) { r.repath = 1; r.path = findPath(r.x, r.y, to.x, to.y, S.river); }
    follow(S, r, RIDER_SPEED, q, dt);
  }
  function capture(S, v, dt) {
    let a = 0, b = 0, near = null, nd = 46;
    for (const u of S.units) { const d = dist(u, v); if (d >= 46 || u.type === 'farmer') continue; u.side & 1 ? b++ : a++; if (d < nd) { nd = d; near = u; } }
    v.contested = a > 0 && b > 0;
    if (!near || v.contested) { if (!near && v.take > 0) v.take = Math.max(0, v.take - dt / 8); return; }
    const s = near.side;
    if (v.owner >= 0 && !foes(v.owner, s)) { v.take = Math.max(0, v.take - dt / 4); return; }
    if (v.taker < 0 || foes(v.taker, s)) { v.taker = s; v.take = 0; }
    v.take += dt / (v.owner < 0 ? 7 : 11);
    if (v.take >= 1) {
      const old = v.owner; v.owner = v.taker; v.take = 0; v.taker = -1;
      S.events.push({ e: 'village', side: v.owner, old, i: v.i, x: v.x, y: v.y });
    }
  }
  function bury(S) {
    for (const r of S.riders) if (r.hp <= 0) {
      const p = S.sides[r.side], by = r.by && S.units.find(u => u.id === r.by); p.respawn.push(RIDER_RESPAWN); p.stat.ridersLost++; if (by) S.sides[by.side].stat.ridersCut++;
      S.events.push({ e: 'riderLost', side: r.side, x: r.x, y: r.y, ids: r.back ? [] : r.stops.slice() });
    } else if (r.home) S.sides[r.side].free++;
    S.riders = S.riders.filter(r => r.hp > 0 && !r.home);
    const fallen = [];
    for (const u of S.units) if (u.hp <= 0) {
      if (u.type === 'king') fallen.push([u.side, 'king', u.x, u.y]);
      else { if (u.type !== 'farmer') S.sides[u.side].stat.lost++; S.events.push({ e: 'dead', side: u.side, type: u.type, x: u.x, y: u.y }); }
    }
    S.units = S.units.filter(u => u.hp > 0);
    S.towers = S.towers.filter(w => w.hp > 0 || !S.events.push({ e: 'tower', side: w.side, up: 0, x: w.x, y: w.y }));
    S.markets.forEach((m, i) => { if (m && m.hp <= 0) { S.markets[i] = null; S.events.push({ e: 'market', side: i, up: 0, x: m.x, y: m.y }); } });
    for (const k of S.keeps) if (k.hp <= 0 && !S.sides[k.side].out && !fallen.some(f => f[0] === k.side)) fallen.push([k.side, 'keep', k.x, k.y]);
    for (const f of fallen) if (!S.over) fall(S, f[0], f[1], f[2], f[3]);
  }
  // A lord is out when his king dies or his keep falls. With an ally still
  // standing, his men and villages pass to the ally. Without one, it is over.
  function fall(S, side, why, x, y) {
    const p = S.sides[side], ally = allyOf(S, side);
    p.out = true; p.queue = []; S.riders = S.riders.filter(r => r.side !== side);
    if (ally < 0) return finish(S, side & 1 ? 0 : 1, why);
    S.markets[side] = null; S.keeps[side].hp = 0; S.units = S.units.filter(u => !(u.side === side && u.type === 'king'));
    for (const u of S.units) if (u.side === side) { u.side = ally; u.stamp = 0; }
    for (const w of S.towers) if (w.side === side) w.side = ally;
    for (const v of S.villages) { if (v.owner === side) v.owner = ally; if (v.taker === side) v.taker = ally; }
    S.events.push({ e: 'fallen', side, ally, why, x, y });
  }
  function yearEnd(S) {
    const v = [teamOwns(S, 0), teamOwns(S, 1)], a = [0, 0];
    for (const u of S.units) if (u.type !== 'king') a[u.side & 1] += powerOf(u);
    if (v[0] !== v[1]) finish(S, v[0] > v[1] ? 0 : 1, 'villages');
    else finish(S, a[0] >= a[1] ? 0 : 1, 'army');
  }
  function finish(S, winner, why) { S.over = { winner, why }; S.events.push({ e: 'over', winner, why }); }   // winner is a team: 0 south, 1 north

  const api = { LEASH, homeSide, mends, T, STEP, SEASON, YEAR, FREEZE, THAW, COMMAND, RIDERS, RIDER_SPEED, SEASONS, TYPES, MARKET, DEALS, offer, TOWER, whyTower, inReach, atHome, SIGHT, eyes, spots, KING_OPEN, HOME, HOME_HIT, posts, KEEP_RANGE, MAPS, load,
    GRASS, TREE, RIVER, BRIDGE, FORD, ROAD, WALL, ROCK, PASS, waterDist, stoneDist, onSlant, fordAt, crossings, riverY, roadDist, hash, noise, tileAt, open, nearestOpen, findPath, seasonAt, riverAt,
    newMatch, step, issue, train, whyNot, kingOf, squadsOf, farmersOf, farmCap, freeField, mayFarm, SEASON_FOOD, HARVEST, entity, menOf, owned, teamOwns, foes, dirOf, allyOf, capOf, powerOf, income, supplied, dist, rnd };
  for (const [k, get] of Object.entries({ map: () => map, W: () => W, H: () => H, grid: () => grid, VILLAGES: () => VILLAGES, KEEPS: () => KEEPS, ROADS: () => ROADS, BRIDGES: () => BRIDGES, FORDS: () => FORDS, FIELDS: () => FIELDS, PLOTS: () => PLOTS, MINES: () => MINES, WAYS: () => M.ways || [FORDS[0], BRIDGES[BRIDGES.length - 1]], SHAPE: () => M.shape || 'river', SPANS: () => SPANS, SNOW: () => SNOW, HIGH: () => M.high || [], GAPS: () => (M.gaps || []).concat(M.high || []), TITLE: () => M.title || '' })) Object.defineProperty(api, k, { get, enumerable: true });
  load('duel');
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
