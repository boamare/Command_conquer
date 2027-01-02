/* Saltfront - unit and structure definitions. Distances in tiles, times in seconds. */
var SF = globalThis.SF = globalThis.SF || {};
SF.VERSION = '2.5'; /* online players must match; raise it when a change alters the simulation or the messages, not for interface changes */
SF.RELEASE = '2.5.0'; /* what the website and the download are called; android/build.sh copies it into the app and into vercel.json */
SF.SITE = 'https://saltfront.world/';
SF.TICK = 20;
/* Trigonometry built only from exactly specified operations. Browsers may round Math.sin and friends differently,
   and in an online match every device must compute the identical battle. */
SF.math = (function () {
  const PI = 3.141592653589793, TAU = 6.283185307179586;
  const sin = x => { x -= Math.floor(x / TAU + 0.5) * TAU; if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const q = x * x; return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210))))))); };
  const at = z => { let b = 0; if (z > 0.41421356237309503) { b = PI / 4; z = (z - 1) / (z + 1); } const q = z * z; let s = 0; for (let k = 25; k >= 1; k -= 2) s = 1 / k - q * s; return b + z * s; };
  return { sin, cos: x => sin(x + PI / 2), hyp: (x, y) => Math.sqrt(x * x + y * y),
    atan: (y, x) => { const a = Math.abs(x), b = Math.abs(y); if (!a && !b) return 0; let r = b > a ? PI / 2 - at(a / b) : at(b / a); if (x < 0) r = PI - r; return y < 0 ? -r : r; } };
})();
SF.BUILD_RADIUS = 4;
SF.UNIT_CAP = 70;

/* Every structure and unit belongs to one faction (f) and fills one role. Rules and the computer commander work with roles,
   so each faction has its own Anchor, Press and so on.
   foot: how readily the computer commander spends on crews instead of saving for vehicles (1 unless given). */
SF.FACTIONS = [
  { name: 'Tidewardens',  short: 'Defence', scout: 'skiff', mend: { bld: 0.004 }, reach: 0, foot: 0.7,
    line: 'Lighthouse keepers behind concrete. Masters of defence.', perk: 'Tougher structures that mend themselves, a third kind of tower and the longest guns.' },
  { name: 'Kiln Company', short: 'Armour',  scout: 'ram',   mend: { v: 0.01 }, reach: 0, foot: 0.5,
    line: 'Black iron, brick and fire. Masters of armour.', perk: 'The heaviest tanks, which mend themselves out of battle. Weak in the air.' },
  { name: 'Drift Guild',  short: 'Air',     scout: 'dart',  mend: {}, reach: 2,
    line: 'Aluminium, tarmac and jet engines. Masters of the sky.', perk: 'Fighters, bomber airships and flying crews. Fast and far-sighted, builds farther out, but lightly built.' }
];

SF.B = {
  /* Tidewardens */
  anchor:   { f: 0, role: 'anchor',   name: 'Anchor',      w: 3, h: 3, hp: 2800, cost: 0,    time: 1,  power: 30,  sight: 8,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  windmast: { f: 0, role: 'windmast', name: 'Windmast',    w: 2, h: 2, hp: 700,  cost: 300,  time: 7,  power: 76,  sight: 4,  info: 'Supplies 76 power.' },
  press:    { f: 0, role: 'press',    name: 'Salt Press',  w: 3, h: 2, hp: 1150, cost: 1400, time: 13, power: -30, sight: 5,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Raker.' },
  muster:   { f: 0, role: 'muster',   name: 'Muster Hall', w: 2, h: 2, hp: 950,  cost: 400,  time: 9,  power: -20, sight: 5,  need: ['windmast'], info: 'Trains crews on foot.' },
  dock:     { f: 0, role: 'dock',     name: 'Dry Dock',    w: 3, h: 3, hp: 1400, cost: 1400, time: 15, power: -30, sight: 5,  need: ['press'], info: 'Builds vehicles and kites.' },
  loft:     { f: 0, role: 'loft',     name: 'Signal Loft', w: 2, h: 2, hp: 850,  cost: 1100, time: 15, power: -40, sight: 12, need: ['dock'], info: 'Unlocks the Mender, Whisper, Kite, Cairn and Lance.' },
  thorn:    { f: 0, role: 'thorn',    name: 'Thorn',       w: 1, h: 1, hp: 600,  cost: 450,  time: 6,  power: -10, sight: 7,  need: ['muster'], turret: true,
              wpn: { kind: 'bullet', dmg: 14, cd: 0.3, range: 6, air: true }, info: 'Rapid gun post. Good against crews and aircraft.' },
  mole:     { f: 0, role: 'mortar',   name: 'Mole',        w: 1, h: 1, hp: 750,  cost: 900,  time: 11, power: -20, sight: 9,  need: ['dock'], turret: true,
              wpn: { kind: 'siege', dmg: 62, cd: 3.4, range: 9.5, min: 2.5, splash: 1.2 }, info: 'Mortar pit with a very long reach. Helpless up close and against aircraft.' },
  lance:    { f: 0, role: 'lance',    name: 'Lance',       w: 1, h: 1, hp: 740,  cost: 1050, time: 12, power: -40, sight: 8,  need: ['loft'], turret: true, grid: true,
              wpn: { kind: 'beam', dmg: 145, cd: 2.8, range: 7.5, air: false }, info: 'Heavy beam tower. Shuts down when power is short.' },
  silo:     { f: 0, role: 'silo',     name: 'Tide Silo',   w: 3, h: 3, hp: 2000, cost: 5000, time: 60, power: -80, sight: 5,  need: ['loft'], info: 'Builds an atomic missile, four minutes each. Fire it at any point of the map.' },
  /* Kiln Company */
  foundry:  { f: 1, role: 'anchor',   name: 'Foundry',     w: 3, h: 3, hp: 2500, cost: 0,    time: 1,  power: 30,  sight: 8,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  boiler:   { f: 1, role: 'windmast', name: 'Reactor',     w: 2, h: 2, hp: 650,  cost: 390,  time: 9,  power: 118, sight: 4,  info: 'Atomic plant. Supplies 118 power.' },
  smelter:  { f: 1, role: 'press',    name: 'Smelter',     w: 3, h: 2, hp: 1050, cost: 1400, time: 13, power: -35, sight: 5,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Hauler.' },
  barrack:  { f: 1, role: 'muster',   name: 'Barrack',     w: 2, h: 2, hp: 900,  cost: 400,  time: 9,  power: -20, sight: 5,  need: ['windmast'], info: 'Trains crews on foot.' },
  forge:    { f: 1, role: 'dock',     name: 'Forge',       w: 3, h: 3, hp: 1350, cost: 1400, time: 15, power: -40, sight: 5,  need: ['press'], info: 'Builds tanks and the Wasp.' },
  watch:    { f: 1, role: 'loft',     name: 'Watchtower',  w: 2, h: 2, hp: 750,  cost: 1100, time: 15, power: -40, sight: 12, need: ['dock'], info: 'Unlocks the Forger, Leviathan, Wasp, Slag Gun and Tesla Coil.' },
  grinder:  { f: 1, role: 'thorn',    name: 'Grinder',     w: 1, h: 1, hp: 650,  cost: 450,  time: 7,  power: -10, sight: 7,  need: ['muster'], turret: true,
              wpn: { kind: 'bullet', dmg: 17, cd: 0.3, range: 5, air: true }, info: 'Four-barrelled drum. Fierce, but short in reach.' },
  slag:     { f: 1, role: 'lance',    name: 'Slag Gun',    w: 1, h: 1, hp: 850,  cost: 1100, time: 13, power: -30, sight: 8,  need: ['loft'], turret: true,
              wpn: { kind: 'shell', dmg: 100, cd: 2.2, range: 6.5, splash: 0.9 }, info: 'Armoured cannon. Needs no steady power, cannot hit aircraft.' },
  coil:     { f: 1, role: 'coil',     name: 'Tesla Coil',  w: 1, h: 1, hp: 700,  cost: 1200, time: 13, power: -55, sight: 8,  need: ['loft'], turret: true, grid: true,
              wpn: { kind: 'arc', dmg: 68, cd: 1.9, range: 6.5, air: true, chain: 3, hop: 2.4, fade: 0.65 }, info: 'Its lightning leaps on to three more targets nearby, aircraft too. Shuts down when power is short.' },
  doom:     { f: 1, role: 'silo',     name: 'Doomworks',   w: 3, h: 3, hp: 2100, cost: 5000, time: 60, power: -80, sight: 5,  need: ['loft'], info: 'Builds an atomic missile, four minutes each. Fire it at any point of the map.' },
  /* Drift Guild */
  haven:    { f: 2, role: 'anchor',   name: 'Aerodrome',       w: 3, h: 3, hp: 2400, cost: 0,    time: 1,  power: 30,  sight: 9,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  sailmill: { f: 2, role: 'windmast', name: 'Solar Array', w: 2, h: 2, hp: 550, cost: 230,  time: 5,  power: 64,  sight: 5,  info: 'Solar panels. Supplies 64 power.' },
  still:    { f: 2, role: 'press',    name: 'Condenser',  w: 3, h: 2, hp: 950,  cost: 1350, time: 12, power: -25, sight: 6,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Gleaner.' },
  camp:     { f: 2, role: 'muster',   name: 'Ready Room', w: 2, h: 2, hp: 800, cost: 350,  time: 7,  power: -15, sight: 6,  need: ['windmast'], info: 'Trains crews on foot and flying crews.' },
  slip:     { f: 2, role: 'dock',     name: 'Hangar',     w: 3, h: 3, hp: 1200, cost: 1350, time: 14, power: -30, sight: 6,  need: ['press'], info: 'Builds wheeled vehicles, fighters and airships.' },
  roost:    { f: 2, role: 'loft',     name: 'Skywatch',       w: 2, h: 2, hp: 600,  cost: 1000, time: 13, power: -35, sight: 14, need: ['dock'], info: 'Unlocks the Welder, Magpie, Nimbus and Storm Rod.' },
  barb:     { f: 2, role: 'thorn',    name: 'Barb',        w: 1, h: 1, hp: 680,  cost: 400,  time: 6,  power: -10, sight: 8,  need: ['muster'], turret: true,
              wpn: { kind: 'pierce', dmg: 40, cd: 0.65, range: 6.5, air: true }, info: 'Missile pods. Good against vehicles and aircraft.' },
  storm:    { f: 2, role: 'lance',    name: 'Storm Rod',   w: 1, h: 1, hp: 620,  cost: 1000, time: 12, power: -45, sight: 8,  need: ['loft'], turret: true, grid: true,
              wpn: { kind: 'arc', dmg: 62, cd: 1.6, range: 6.5, air: true }, info: 'Throws lightning at anything, aircraft too. Shuts down when power is short.' },
  gantry:   { f: 2, role: 'silo',     name: 'Launch Gantry', w: 3, h: 3, hp: 1800, cost: 5000, time: 60, power: -80, sight: 6, need: ['loft'], info: 'Builds an atomic missile, four minutes each. Fire it at any point of the map.' }
};
/* The atomic missile of a structure with the role 'silo'; one such structure per player may be built. time: seconds to assemble one (twice that while power is short),
   fly: seconds from launch to impact, r: radius in tiles, dmg: within half of it, falling to a quarter at the rim. It spares nobody, its owner included.
   glow: seconds the cloud stands and the owner sees the place. */
SF.NUKE = { name: 'Atomic Missile', time: 240, fly: 9, r: 6.5, dmg: 3400, glow: 9 };

/* What a unit is for. The badge with this sign and colour stands on its card, in the guide and above it on the map:
   blue for the air, red for the ground, violet and amber for distance, orange for explosives and fire, green for support, pink for salt. */
SF.JOB = {
  foot:    { name: 'Infantry',          col: '#d9d2c5' },
  flak:    { name: 'Anti-aircraft',     col: '#5cc4ff' },
  sniper:  { name: 'Sniper',            col: '#c79bff' },
  siege:   { name: 'Long range',        col: '#ffc24a' },
  blast:   { name: 'Explosives',        col: '#ff8a3c' },
  fire:    { name: 'Flamethrower',      col: '#ff8a3c' },
  tank:    { name: 'Battle tank',    col: '#ff6a5c' },
  hunter:  { name: 'Vehicle hunter',    col: '#ff6a5c' },
  scout:   { name: 'Scout',             col: '#d9d2c5' },
  fighter: { name: 'Fighter aircraft',  col: '#5cc4ff' },
  strike:  { name: 'Ground-attack aircraft', col: '#ff6a5c' },
  bomber:  { name: 'Bomber',            col: '#ff8a3c' },
  mend:    { name: 'Support',           col: '#7fe08f' },
  haul:    { name: 'Harvester',         col: '#ff9db0' },
  spy:     { name: 'Spy',               col: '#7fe08f' },
  base:    { name: 'Base vehicle',      col: '#ff9db0' }
};
/* Marching order: how many tiles behind the front line a unit takes its place when a mixed group is sent somewhere. */
SF.ROW = { tank: 0, foot: 0, fire: 0, blast: 0, hunter: 0, scout: 0, fighter: 1.5, strike: 1.5, bomber: 1.5, flak: 2, mend: 2.5, spy: 3, sniper: 3, siege: 4.5, haul: 5.5, base: 5.5 };
/* Landscapes. Terrain numbers: 0 open, 1 rough, 2 ridge or ruin (blocked), 3 brine, ice water or lava (blocked), 4 high ground, 5 bridge, 6 burnt-out house or vehicle (blocked). */
SF.LANDS = [
  { name: 'Salt Flats',   line: 'Open ground with brine pools and a few hills.', liquid: 'Brine' },
  { name: 'Frostlands',   line: 'An icy river guards every base. Only bridges cross it.', liquid: 'Icy water' },
  { name: 'Ember Fields', line: 'Lava, black rock and narrow passes, watched by hills.', liquid: 'Lava' },
  { name: 'Old Harbour',  line: 'A ruined city. Fighting goes street by street.', liquid: 'Water' }
];
/* Storms (seconds): announced 'warn' ahead, over everybody alike. sight, speed (troops) and power (what power plants supply) are factors for every player;
   charge: how much faster Tesla Coils and Storm Rods recharge; every: time between two lightning strikes, dmg and r: what one does. */
SF.SKY = { first: [200, 320], gap: [230, 380], last: [55, 85], warn: 12, lands: [['sand', 'thunder'], ['snow'], ['ash', 'thunder'], ['thunder', 'sand']], kinds: {
  sand:    { name: 'Sandstorm',    line: 'Troops crawl, power drops, nobody sees far.', sight: 0.6, speed: 0.7, power: 0.6 },
  ash:     { name: 'Ash storm',    line: 'Troops crawl, power drops, nobody sees far.', sight: 0.6, speed: 0.7, power: 0.6 },
  snow:    { name: 'Blizzard',     line: 'Troops crawl, power drops, everybody sees less.', sight: 0.7, speed: 0.7, power: 0.6 },
  thunder: { name: 'Thunderstorm', line: 'Troops crawl, power drops, lightning strikes at random. Tesla Coils and Storm Rods recharge faster.', sight: 0.9, speed: 0.7, power: 0.6, charge: 1.6, every: 2.5, dmg: 70, r: 1.3, rod: 7 }
} };
/* Spies slip into an enemy structure and turn it. seen: tiles from which others notice one; time: seconds inside, plus as many again for
   an undamaged structure; hq: factor for a headquarters; guard: armed crews of the owner this close to the structure catch the spy after 'caught' seconds.
   notice: seconds until a computer commander sends somebody to look. */
SF.SPY = { seen: 3, time: 7, hq: 1.8, guard: 1.8, caught: 5, notice: { easy: 99, normal: 7, hard: 4.5 } };
SF.solid = t => t === 2 || t === 3 || t === 6;
/* ground units on high ground shoot and see farther and are harder to hit from below */
SF.HILL = { range: 1, sight: 2, cover: 0.75 };

/* One special power per faction. It charges while the role 'loft' stands. cd: seconds to charge, r: radius in tiles, warn: seconds before it strikes. */
SF.POWER = [
  { k: 'shield', name: 'Tide Shield', cd: 130, r: 4,   warn: 0, last: 14, cut: 0.3, info: 'For 14 seconds your units and structures in the circle take 70 % less damage.', aim: 'Tap where the shield should stand' },
  { k: 'barrage', name: 'Barrage',    cd: 160, r: 2.8, warn: 2.5, n: 14, gap: 6, dmg: 80, splash: 1.3, info: 'Fourteen heavy shells rain down on the circle. Hits structures hardest.', aim: 'Tap the target of the barrage' },
  { k: 'strike', name: 'Air Strike',  cd: 170, r: 1.6, warn: 2.5, n: 9, gap: 3, len: 9, dmg: 100, splash: 1.4, info: 'Jets lay a line of bombs across the target, coming from your base.', aim: 'Tap the target of the air strike' }
];
/* experience: kills (large targets count double) needed for each rank, and what a rank gives */
SF.RANKS = [{ name: 'Recruit', at: 0 }, { name: 'Veteran', at: 3 }, { name: 'Elite', at: 8 }, { name: 'Legend', at: 16 }];
SF.RANK = { dmg: 0.15, armor: 0.1 };
/* structures can be raised to level 3; each level costs a share of the price and adds a share of the hit points */
SF.LEVEL = { max: 2, cost: 0.6, hp: 0.3, power: 0.4, salt: 0.12, speed: 0.25, charge: 0.3, dmg: 0.25, range: 0.5 };
SF.upCost = type => Math.round((SF.B[type].cost || 2000) * SF.LEVEL.cost / 10) * 10;
SF.upInfo = d => d.turret ? '+25 % damage, +0.5 range' : { anchor: 'structures go up 25 % faster', windmast: '+40 % power', press: '+12 % salt', muster: 'crews train 25 % faster', dock: 'vehicles 25 % faster', loft: 'special power charges 30 % faster', silo: 'missiles are ready 30 % sooner' }[d.role];

SF.RICH = 2.5; /* goldbloom is worth this many times as much as ordinary saltbloom */
SF.CHEST = 2000; /* salt in a treasure chest */

/* job: what the unit is for. info: one line for the selection bar. tip: how to use it, for the unit guide.
   pick: how often the computer commander chooses the unit. */
SF.U = {
  /* Tidewardens */
  picket:    { job: 'foot', f: 0, role: 'rifle', pick: 2, name: 'Picket',    cat: 'i', from: 'muster', hp: 72,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 100,  time: 4,  sight: 6,
               wpn: { kind: 'bullet', dmg: 8, cd: 0.5, range: 4.2, air: true }, info: 'Cheap rifle crew. Good against other crews.',
               tip: 'Your basic soldier. Trained quickly and useful in numbers to hold ground early on. Send Bulwarks against vehicles.' },
  harpooner: { job: 'flak', f: 0, pick: 1.4, name: 'Harpooner', cat: 'i', from: 'muster', hp: 60,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 250,  time: 6,  sight: 6.5,
               wpn: { kind: 'flak', dmg: 36, cd: 1.8, range: 6.5, air: true }, info: 'Shoots down aircraft. Also hurts vehicles.',
               tip: 'Keep two or three with every army and beside your base as cover against aircraft. The harpoon tracks its target. Weak against crews.' },
  longeye:   { job: 'sniper', f: 0, pick: 0.7, name: 'Longeye',   cat: 'i', from: 'muster', hp: 50,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 350,  time: 8,  sight: 9, need: ['dock'],
               wpn: { kind: 'long', dmg: 40, cd: 2.6, range: 9 }, info: 'Sniper. Drops crews from very far away.',
               tip: 'Stands behind your line and picks off enemy crews before they can fire back. Nearly useless against vehicles and structures, and cannot hit aircraft.' },
  mender:    { job: 'mend', f: 0, role: 'mender', pick: 0.8, name: 'Mender',    cat: 'i', from: 'muster', hp: 75,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 300,  time: 8,  sight: 6, need: ['loft'],
               heal: 14, info: 'Unarmed. Heals crews and repairs vehicles.',
               tip: 'Walks along with your army and mends whoever is hurt nearby. Keep it behind the front.' },
  whisper:   { job: 'spy', f: 0, name: 'Whisper',   cat: 'i', from: 'muster', hp: 60,  speed: 1.9, r: 0.2,  armor: 'soft',  cost: 700,  time: 13, sight: 7, need: ['loft'], spy: true,
               info: 'Spy. Takes over an enemy structure.',
               tip: 'Select it and tap an enemy structure. Nobody notices it from farther than three tiles. Once inside, it needs up to 14 seconds to turn the structure, unless armed crews catch it. From a captured factory you can build that faction\u2019s units.' },
  raker:     { job: 'haul', f: 0, role: 'raker', name: 'Raker',     cat: 'v', from: 'dock',   hp: 550, speed: 2.0, r: 0.42, armor: 'heavy', cost: 900,  time: 11, sight: 4, need: ['press'],
               cargo: 600, info: 'Harvester. Brings saltbloom to a Salt Press.',
               tip: 'Works on its own. To choose a field, select it and tap the bloom. Goldbloom pays two and a half times as much.' },
  founder:   { job: 'base', f: 0, role: 'founder', name: 'Founder',   cat: 'v', from: 'dock',   hp: 900, speed: 1.4, r: 0.55, armor: 'heavy', cost: 2500, time: 22, sight: 6, need: ['press'],
               founds: 'anchor', info: 'Unfolds into a new Anchor anywhere.',
               tip: 'Drive it to a free spot, press Found base, and you have a second headquarters. Ideal beside a goldbloom field.' },
  skiff:     { job: 'scout', f: 0, pick: 1, name: 'Skiff',     cat: 'v', from: 'dock',   hp: 170, speed: 3.8, r: 0.32, armor: 'light', cost: 350,  time: 6,  sight: 8, turret: true,
               wpn: { kind: 'bullet', dmg: 11, cd: 0.35, range: 4.5, air: true }, info: 'Fast scout. Good against crews.',
               tip: 'Explores the map, finds treasure chests and chases down crews and harvesters. Avoid battle tanks.' },
  bulwark:   { job: 'tank', f: 0, pick: 2.6, name: 'Bulwark',   cat: 'v', from: 'dock',   hp: 460, speed: 2.2, r: 0.4,  armor: 'heavy', cost: 700,  time: 10, sight: 6.5, turret: true,
               wpn: { kind: 'shell', dmg: 46, cd: 1.5, range: 5, splash: 0.6 }, info: 'Battle tank for the front line.',
               tip: 'Your allrounder against vehicles and structures, and it can take a beating. Cannot shoot at aircraft, so bring Harpooners.' },
  kite:      { job: 'strike', f: 0, pick: 1.5, name: 'Kite',      cat: 'v', from: 'dock',   hp: 220, speed: 3.6, r: 0.38, armor: 'air',   cost: 700,  time: 11, sight: 8, need: ['loft'], fly: true,
               wpn: { kind: 'pierce', dmg: 36, cd: 1.1, range: 4.6 }, info: 'Aircraft against ground vehicles.',
               tip: 'Flies over ridges and brine and strikes vehicles and harvesters from an unexpected side. Cannot fight other aircraft.' },
  cairn:     { job: 'siege', f: 0, pick: 1.4, name: 'Cairn',     cat: 'v', from: 'dock',   hp: 180, speed: 1.5, r: 0.4,  armor: 'light', cost: 840,  time: 12, sight: 7, need: ['loft'],
               wpn: { kind: 'siege', dmg: 75, cd: 4, range: 10.5, min: 2.5, splash: 1.3 }, info: 'Artillery. Shells structures from very far.',
               tip: 'Outranges every tower. Its shells take time to land, so fire at structures and crowds. Cannot fire at anything close: guard it.' },
  /* Kiln Company */
  stoker:    { job: 'foot', f: 1, role: 'rifle', pick: 2, name: 'Stoker',    cat: 'i', from: 'muster', hp: 82,  speed: 1.5, r: 0.21, armor: 'soft',  cost: 120,  time: 4.5, sight: 6,
               wpn: { kind: 'bullet', dmg: 14, cd: 0.75, range: 3.5, air: true }, info: 'Tough crew with a scattergun. Short reach.',
               tip: 'Your basic soldier. Sturdier than the rifle crews of other factions, but must get closer.' },
  boltman:   { job: 'flak', f: 1, pick: 1.5, name: 'Boltman',   cat: 'i', from: 'muster', hp: 75,  speed: 1.4, r: 0.21, armor: 'soft',  cost: 270,  time: 6.5, sight: 6.5,
               wpn: { kind: 'flak', dmg: 37, cd: 1.8, range: 6.3, air: true }, info: 'Shoots down aircraft. Also hurts vehicles.',
               tip: 'The Kiln Company has few aircraft, so these crews are your main cover against them. Weak against crews.' },
  slagger:   { job: 'fire', f: 1, pick: 1, name: 'Slagger',   cat: 'i', from: 'muster', hp: 110, speed: 1.6, r: 0.22, armor: 'soft',  cost: 260,  time: 6,  sight: 6, need: ['dock'],
               wpn: { kind: 'flame', dmg: 9, cd: 0.2, range: 2.2, splash: 0 }, info: 'Flamethrower. Burns crews and structures.',
               tip: 'Deadly at arm\u2019s length, harmless beyond it. Let tanks draw the fire while Slaggers close in.' },
  breaker:   { job: 'blast', f: 1, pick: 0.8, name: 'Breaker',   cat: 'i', from: 'muster', hp: 100, speed: 1.6, r: 0.22, armor: 'soft',  cost: 300,  time: 7,  sight: 6, need: ['dock'],
               wpn: { kind: 'charge', dmg: 70, cd: 3, range: 2.4, splash: 1.2 }, info: 'Explosives. Wrecks structures and towers.',
               tip: 'Hurls charges that also hit everything close by. Has to get near, so send it in behind tanks.' },
  forger:    { job: 'spy', f: 1, name: 'Forger',    cat: 'i', from: 'muster', hp: 80,  speed: 1.7, r: 0.21, armor: 'soft',  cost: 700,  time: 13, sight: 6, need: ['loft'], spy: true,
               info: 'Spy. Takes over an enemy structure.',
               tip: 'Walks in with forged papers: select it and tap an enemy structure. Nobody notices it from farther than three tiles. Inside it needs up to 14 seconds, unless armed crews catch it. From a captured factory you can build that faction\u2019s units.' },
  hauler:    { job: 'haul', f: 1, role: 'raker', name: 'Hauler',    cat: 'v', from: 'dock',   hp: 750, speed: 1.95, r: 0.44, armor: 'heavy', cost: 950,  time: 12, sight: 4, need: ['press'],
               cargo: 700, info: 'Harvester. Brings saltbloom to the Smelter.',
               tip: 'Slow but armoured, with a large hold. To choose a field, select it and tap the bloom. Goldbloom pays two and a half times as much.' },
  crucible:  { job: 'base', f: 1, role: 'founder', name: 'Crucible',  cat: 'v', from: 'dock',   hp: 1200, speed: 1.2, r: 0.55, armor: 'heavy', cost: 2500, time: 22, sight: 6, need: ['press'],
               founds: 'foundry', info: 'Settles into a new Foundry anywhere.',
               tip: 'Drive it to a free spot, press Found base, and you have a second headquarters. Ideal beside a goldbloom field.' },
  ram:       { job: 'scout', f: 1, pick: 1.2, name: 'Ram',       cat: 'v', from: 'dock',   hp: 255, speed: 2.8, r: 0.34, armor: 'heavy', cost: 450,  time: 7,  sight: 7, turret: true,
               wpn: { kind: 'bullet', dmg: 14, cd: 0.4, range: 4, air: true }, info: 'Armoured scout. Good against crews.',
               tip: 'Not the fastest scout but the toughest. Explores, finds treasure chests and mows down crews.' },
  anvil:     { job: 'tank', f: 1, pick: 3, name: 'Anvil',     cat: 'v', from: 'dock',   hp: 540, speed: 1.9, r: 0.44, armor: 'heavy', cost: 850,  time: 11, sight: 6.5, turret: true,
               wpn: { kind: 'shell', dmg: 47, cd: 1.6, range: 5, splash: 0.7 }, info: 'Heavy battle tank for the front line.',
               tip: 'Beats any other tank of its price against vehicles and structures. Slow, and cannot shoot at aircraft.' },
  leviathan: { job: 'tank', f: 1, pick: 1.6, name: 'Leviathan', cat: 'v', from: 'dock',   hp: 1250, speed: 1.3, r: 0.55, armor: 'heavy', cost: 1700, time: 20, sight: 7, need: ['loft'], turret: true,
               wpn: { kind: 'shell', dmg: 82, cd: 1.7, range: 6, splash: 0.8 }, info: 'Giant tank with twin cannons.',
               tip: 'Leads the assault and soaks up damage. Few things stop it on the ground, but it has no answer to aircraft: escort it with Boltmen.' },
  wasp:      { job: 'fighter', f: 1, pick: 0.6, name: 'Wasp',      cat: 'v', from: 'dock',   hp: 220, speed: 3.0, r: 0.36, armor: 'air',   cost: 700,  time: 10, sight: 7, need: ['loft'], fly: true,
               wpn: { kind: 'flak', dmg: 20, cd: 0.75, range: 4.6, air: true }, info: 'Interceptor. Hunts other aircraft.',
               tip: 'Your only aircraft. Quickly downs Kites, Kestrels and airships, and can hold off light vehicles.' },
  /* Drift Guild */
  drifter:   { job: 'foot', f: 2, role: 'rifle', pick: 2, name: 'Drifter',   cat: 'i', from: 'muster', hp: 77,  speed: 2.0, r: 0.19, armor: 'soft',  cost: 95,   time: 3.5, sight: 7,
               wpn: { kind: 'bullet', dmg: 9.4, cd: 0.5, range: 4.4, air: true }, info: 'Light, quick rifle crew. Good against crews.',
               tip: 'Your basic soldier. The cheapest and fastest of all rifle crews, but goes down quickly.' },
  skyhook:   { job: 'flak', f: 2, pick: 1.4, name: 'Skyhook',   cat: 'i', from: 'muster', hp: 62,  speed: 1.8, r: 0.19, armor: 'soft',  cost: 240,  time: 5.5, sight: 7,
               wpn: { kind: 'flak', dmg: 38, cd: 1.8, range: 6.7, air: true }, info: 'Missile crew. Shoots down aircraft.',
               tip: 'Cover against enemy aircraft with the longest reach of its kind. Also hurts vehicles. Weak against crews.' },
  glider:    { job: 'strike', f: 2, pick: 1.2, name: 'Glider',    cat: 'i', from: 'muster', hp: 100,  speed: 2.7, r: 0.27, armor: 'air',   cost: 320,  time: 7,  sight: 7, need: ['dock'], fly: true,
               wpn: { kind: 'bullet', dmg: 18, cd: 0.5, range: 3.8 }, info: 'Flying gunner. Good against crews.',
               tip: 'Crosses ridges and brine and hits crews from above. Cannot fight other aircraft and breaks easily.' },
  weaver:    { job: 'mend', f: 2, role: 'mender', pick: 0.8, name: 'Welder',    cat: 'i', from: 'muster', hp: 65,  speed: 2.0, r: 0.19, armor: 'soft',  cost: 280,  time: 7,  sight: 7, need: ['loft'],
               heal: 13, info: 'Unarmed. Heals crews, repairs vehicles.',
               tip: 'Follows along and patches up whoever is hurt nearby, aircraft included. Keep it behind the front.' },
  magpie:    { job: 'spy', f: 2, name: 'Magpie',    cat: 'i', from: 'muster', hp: 55,  speed: 2.2, r: 0.19, armor: 'soft',  cost: 700,  time: 13, sight: 8, need: ['loft'], spy: true,
               info: 'Spy. Takes over an enemy structure.',
               tip: 'Takes whatever shines: select it and tap an enemy structure. Nobody notices it from farther than three tiles. Inside it needs up to 14 seconds, unless armed crews catch it. From a captured factory you can build that faction\u2019s units.' },
  gleaner:   { job: 'haul', f: 2, role: 'raker', name: 'Gleaner',   cat: 'v', from: 'dock',   hp: 480, speed: 2.2, r: 0.4,  armor: 'light', cost: 850,  time: 10, sight: 5, need: ['press'],
               cargo: 550, info: 'Harvester. Brings saltbloom to the Condenser.',
               tip: 'Quick, with a small hold. To choose a field, select it and tap the bloom. Goldbloom pays two and a half times as much.' },
  nomad:     { job: 'base', f: 2, role: 'founder', name: 'Nomad',     cat: 'v', from: 'dock',   hp: 700, speed: 1.8, r: 0.55, armor: 'light', cost: 2400, time: 20, sight: 7, need: ['press'],
               founds: 'haven', info: 'Sets up a new Aerodrome anywhere.',
               tip: 'Drive it to a free spot, press Found base, and you have a second headquarters. Ideal beside a goldbloom field.' },
  dart:      { job: 'scout', f: 2, pick: 1, name: 'Dart',      cat: 'v', from: 'dock',   hp: 190, speed: 4.4, r: 0.32, armor: 'light', cost: 330,  time: 5.5, sight: 9, turret: true,
               wpn: { kind: 'bullet', dmg: 12, cd: 0.38, range: 4.5, air: true }, info: 'The fastest scout. Good against crews.',
               tip: 'Explores the map in no time, finds treasure chests and harasses crews and harvesters. Avoid battle tanks.' },
  outrider:  { job: 'hunter', f: 2, pick: 1.6, name: 'Outrider',  cat: 'v', from: 'dock',   hp: 430, speed: 2.8, r: 0.4,  armor: 'light', cost: 630,  time: 9,  sight: 7, turret: true,
               wpn: { kind: 'pierce', dmg: 51, cd: 1.5, range: 6 }, info: 'Rail gun. Destroys vehicles.',
               tip: 'Outranges most tanks. Thinly armoured, so keep your distance. Cannot shoot at aircraft.' },
  kestrel:   { job: 'fighter', f: 2, pick: 2, name: 'Kestrel',   cat: 'v', from: 'dock',   hp: 285, speed: 4.2, r: 0.38, armor: 'air',   cost: 810,  time: 9.5, sight: 9, fly: true,
               wpn: { kind: 'flak', dmg: 44, cd: 0.95, range: 4.8, air: true }, info: 'Fast fighter. Rules the sky.',
               tip: 'Shoots down any aircraft and then harries vehicles. Stay away from anti-aircraft crews and towers.' },
  nimbus:    { job: 'bomber', f: 2, pick: 1.1, name: 'Nimbus',    cat: 'v', from: 'dock',   hp: 850, speed: 1.6, r: 0.55, armor: 'air',   cost: 1600, time: 17, sight: 7, need: ['loft'], fly: true,
               wpn: { kind: 'bomb', dmg: 105, cd: 1.9, range: 1.3, splash: 1.2 }, info: 'Bomber. Flattens structures and crowds.',
               tip: 'Flies right over the target and drops heavy bombs. Send Kestrels ahead, because it cannot defend itself against fighters.' }
};
/* Wildlife: nobody's units, kept apart from everyone's armies (f: -1, owner -1). Animals graze in herds and run from vehicles at work and from
   aircraft, but a herd charges armed troops on the ground that come within `temper` tiles. Trappers open fire on them within `temper` tiles and stalk
   the animals in between. Neither goes for harvesters, base vehicles, spies or structures. land: where the animal lives. */
SF.WILD = {
  antelope: { land: 0, name: 'Salt Antelope', hp: 70, speed: 0.8, run: 4.2, r: 0.26, sight: 5, bounty: 30, temper: 2.8, bite: { dmg: 8, cd: 1 }, info: 'Licks the crust for minerals. Runs from engines, but lowers its horns when troops walk into the herd.' },
  muskox:   { land: 1, name: 'Musk Ox', hp: 230, speed: 0.6, run: 3.1, r: 0.32, sight: 5, bounty: 60, temper: 3.2, bite: { dmg: 20, cd: 1.6 }, info: 'Wears a coat that shrugs off blizzards. Troops that come too close get a few hundred kilos of temper.' },
  lizard:   { land: 2, name: 'Cinder Monitor', hp: 130, speed: 0.7, run: 3.9, r: 0.28, sight: 4, bounty: 45, temper: 3.6, bite: { dmg: 13, cd: 1.1 }, info: 'Basks beside lava and eats what the heat brings down. Soldiers count as food.' },
  boar:     { land: 3, name: 'Harbour Boar', hp: 140, speed: 0.8, run: 3.6, r: 0.27, sight: 4, bounty: 45, temper: 4, bite: { dmg: 13, cd: 1.2 }, info: 'Roots through the ruins in small, bad-tempered families that charge at anyone on patrol.' },
  trapper:  { name: 'Trapper', hp: 300, speed: 1.1, run: 1.7, r: 0.21, sight: 9, bounty: 300, temper: 7.5,
              wpn: { kind: 'bullet', dmg: 26, cd: 1.3, range: 6.5, air: true }, info: 'Hunts the animals, belongs to nobody and shoots at troops that enter its ground. Leaves harvesters alone. Its cache holds 300 salt.' },
  /* only in matches that switch it on; Sim.stepDragon says what it does */
  dragon:   { name: 'Dragon', hp: 8000, speed: 2.3, run: 3, r: 0.8, sight: 9, bounty: 10000, fly: true, armor: 'scale',
              wpn: { kind: 'fire', dmg: 60, cd: 3, range: 3.4, splash: 1.2, air: true }, info: 'Circles the map at random and sets fire to whatever it passes. Only weapons that reach aircraft can hurt it, and it takes many of them, because it flies off to lick its wounds before it is beaten. Its hoard holds 10,000 salt. Now and then it sleeps in a nest hidden far from every base: a spy who reaches it there tames the dragon and flies it for you.' }
};
/* flee: shares of its health at which it breaks off and flies far away. first: seconds until a dragon arrives; again: until another comes after one was shot down; both [least, most].
   out: seconds on the wing before it heads for its nest; nest: share of its time it sleeps there; tame: seconds a spy needs beside the sleeping dragon.
   burn: seconds a fire lasts, dps: its damage per second to everything on the ground within r tiles */
SF.DRAGON = { flee: [0.7, 0.4], first: [150, 240], again: [300, 420], out: [85, 130], nest: 0.3, tame: 6, burn: 11, dps: 11, r: 0.8 };
for (const k in SF.WILD) SF.U[k] = Object.assign({ f: -1, wild: true, cat: 'i', armor: 'soft', cost: 0 }, SF.WILD[k]);
/* the rally point a new unit goes to: i crews on foot, v vehicles, a aircraft; harvesters and base vehicles stay at home */
SF.sort = ty => { const d = SF.U[ty]; return d.cargo || d.founds ? '' : d.fly ? 'a' : d.cat; };
SF.HERDS = { 48: 2, 64: 3, 80: 4 };
/* the concrete type that fills a role for a faction */
SF.kind = (f, role) => SF.KIND[f][role];
SF.KIND = SF.FACTIONS.map((_, f) => { const m = {}; for (const T of [SF.B, SF.U]) for (const k in T) if (T[k].f === f && T[k].role) m[T[k].role] = k; return m; });

/* damage multipliers: weapon kind -> armour (scale: the dragon) */
SF.MUL = {
  bullet: { soft: 1,    light: 0.6, heavy: 0.22, struct: 0.22, air: 0.5, scale: 0.3 },
  pierce: { soft: 0.35, light: 1.1, heavy: 1.1,  struct: 0.55, air: 1.2, scale: 0.7 },
  flak:   { soft: 0.25, light: 0.7,  heavy: 0.55, struct: 0.3, air: 1.9, scale: 1 },
  shell:  { soft: 0.6,  light: 1,   heavy: 0.9,  struct: 1,    air: 0, scale: 0 },
  siege:  { soft: 1.1,  light: 0.8, heavy: 0.6,  struct: 1.4,  air: 0, scale: 0 },
  long:   { soft: 2.4,  light: 0.5, heavy: 0.12, struct: 0.06, air: 0, scale: 0 },
  charge: { soft: 0.5,  light: 0.8, heavy: 0.8,  struct: 2.2,  air: 0, scale: 0 },
  beam:   { soft: 0.8,  light: 1,   heavy: 1,    struct: 1,    air: 0, scale: 0 },
  flame:  { soft: 1.3,  light: 0.7, heavy: 0.3,  struct: 0.9,  air: 0, scale: 0 },
  arc:    { soft: 1,    light: 1.1, heavy: 0.9,  struct: 0.5,  air: 1.1, scale: 0.7 },
  bomb:   { soft: 1,    light: 0.9, heavy: 0.8,  struct: 1.3,  air: 0, scale: 0 },
  fire:   { soft: 1.2,  light: 0.8, heavy: 0.4,  struct: 0.9,  air: 0.7, scale: 0 },
  nuke:   { soft: 1.2,  light: 1,   heavy: 0.8,  struct: 1,    air: 0.8, scale: 0.6 },
  bite:   { soft: 1,    light: 0.7, heavy: 0.35, struct: 0,    air: 0, scale: 0 } /* horns and teeth */
};

/* player colours, independent of the faction */
SF.OWNERS = [
  { name: 'Teal', main: '#3f918c', paint: '#58b3ab', dark: '#0d5c63', light: '#7fe0d6' },
  { name: 'Red', main: '#b9543a', paint: '#d96a45', dark: '#7d2814', light: '#ffab7d' },
  { name: 'Violet', main: '#7a63ad', paint: '#9c84d4', dark: '#432d78', light: '#c3aaf2' },
  { name: 'Gold', main: '#bd9238', paint: '#dfb04a', dark: '#6d5209', light: '#f6d873' }
];
SF.DIFF = {
  easy:   { label: 'Calm',   income: 0.75, first: 400, wave: 4,  think: 2.5, maxWave: 14, army: 20 },
  normal: { label: 'Brisk',  income: 1,    first: 280, wave: 7,  think: 1.5, maxWave: 28, army: 36 },
  hard:   { label: 'Severe', income: 1.35, first: 200, wave: 10, think: 1,   maxWave: 45, army: 58 }
};
/* Characters of computer commanders. No two in a match are alike. Multipliers on SF.DIFF: first (seconds to the first attack), wave and maxWave (its size),
   army (size over the whole match), early and late (how fast the army grows before and after ten minutes). step: growth per attack, keep: value of the troops
   that stay at home, front: how far towards the middle they wait, haul: harvesters per press. What each one builds and when is in ai.js. */
SF.STYLE = {
  even:   { name: 'Commander', line: 'does a bit of everything', first: 1, wave: 1, maxWave: 1, army: 1, early: 1, late: 1, step: 3, keep: 0, front: 0.3, haul: 2 }, /* matches saved before there were characters */
  rush:   { name: 'Aggressor', line: 'attacks early and never lets up', first: 0.6, wave: 0.7, maxWave: 0.9, army: 1, early: 1.5, late: 1.15, step: 2.5, keep: 0, front: 0.45, haul: 2 },
  fort:   { name: 'Fortress', line: 'digs in behind towers, then strikes hard', first: 1.8, wave: 2, maxWave: 1.15, army: 1, early: 1.05, late: 1, step: 4, keep: 7, front: 0.16, haul: 2 },
  trade:  { name: 'Tycoon', line: 'gets rich first and buys a huge army later', first: 1.9, wave: 1.9, maxWave: 1.3, army: 1.35, early: 0.65, late: 1.6, step: 5, keep: 2, front: 0.2, haul: 3 },
  raid:   { name: 'Raider', line: 'sends small, fast packs after harvesters', first: 0.7, wave: 0.65, maxWave: 0.55, army: 0.95, early: 1.1, late: 1, step: 1, keep: 3, front: 0.3, haul: 2 }
};
SF.SIZES = { small: 48, medium: 64, large: 80 };
/* a player's name: letters, digits and a few signs, 16 at most. Also applied to whatever arrives from other devices. */
SF.cleanName = s => [...String(s === undefined || s === null ? '' : s).slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
/* Points for a victory. The page shows them, the website's high-score service (game/api/scores.js) works them out again from the same figures.
   r: {diff, foes, sec, kills, razed, lost, dragons}; diff 'human' = online match. */
SF.SCORE = { easy: 1, normal: 1.6, hard: 2.4, human: 2 };
SF.score = r => {
  const p = [['Victory', 3000], ['Destruction', Math.min(12000, r.kills * 25 + r.razed * 80)], ['Speed', Math.max(0, Math.round(6000 - r.sec * 2.5))], ['Few losses', Math.max(0, 2000 - r.lost * 25)], ['Dragons slain', Math.min(3, r.dragons) * 2000]];
  const mul = Math.round(SF.SCORE[r.diff] * (1 + 0.5 * (r.foes - 1)) * 10) / 10; return { parts: p, mul, total: Math.round(p.reduce((s, x) => s + x[1], 0) * mul) };
};
