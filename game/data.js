/* Saltfront - unit and structure definitions. Distances in tiles, times in seconds. */
var SF = globalThis.SF = globalThis.SF || {};
SF.VERSION = '1.4'; /* online players must match; raise it when a change alters the simulation or the messages, not for interface changes */
SF.SITE = 'https://saltfront.vercel.app/';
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
   so each faction has its own Anchor, Press and so on. */
SF.FACTIONS = [
  { name: 'Tidewardens',  short: 'Defence', scout: 'skiff', mend: { bld: 0.004 }, reach: 0,
    line: 'Lighthouse keepers behind concrete. Masters of defence.', perk: 'Tougher structures that mend themselves, a third kind of tower and the longest guns.' },
  { name: 'Kiln Company', short: 'Armour',  scout: 'ram',   mend: { v: 0.01 }, reach: 0,
    line: 'Black iron, brick and fire. Masters of armour.', perk: 'The heaviest crawlers, which mend themselves out of battle. Weak in the air.' },
  { name: 'Drift Guild',  short: 'Air',     scout: 'dart',  mend: {}, reach: 2,
    line: 'Sailcloth, timber and brass. Masters of the sky.', perk: 'Fighters, airships and gliding crews. Fast and far-sighted, builds farther out, but lightly built.' }
];

SF.B = {
  /* Tidewardens */
  anchor:   { f: 0, role: 'anchor',   name: 'Anchor',      w: 3, h: 3, hp: 2800, cost: 0,    time: 1,  power: 40,  sight: 8,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  windmast: { f: 0, role: 'windmast', name: 'Windmast',    w: 2, h: 2, hp: 700,  cost: 300,  time: 7,  power: 100, sight: 4,  info: 'Supplies 100 power.' },
  press:    { f: 0, role: 'press',    name: 'Salt Press',  w: 3, h: 2, hp: 1150, cost: 1400, time: 13, power: -30, sight: 5,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Raker.' },
  muster:   { f: 0, role: 'muster',   name: 'Muster Hall', w: 2, h: 2, hp: 950,  cost: 400,  time: 9,  power: -20, sight: 5,  need: ['windmast'], info: 'Trains crews on foot.' },
  dock:     { f: 0, role: 'dock',     name: 'Dry Dock',    w: 3, h: 3, hp: 1400, cost: 1400, time: 15, power: -30, sight: 5,  need: ['press'], info: 'Builds vehicles and kites.' },
  loft:     { f: 0, role: 'loft',     name: 'Signal Loft', w: 2, h: 2, hp: 850,  cost: 1100, time: 15, power: -40, sight: 12, need: ['dock'], info: 'Unlocks the Mender, Kite, Cairn and Lance.' },
  thorn:    { f: 0, role: 'thorn',    name: 'Thorn',       w: 1, h: 1, hp: 600,  cost: 450,  time: 6,  power: -10, sight: 7,  need: ['muster'], turret: true,
              wpn: { kind: 'bullet', dmg: 14, cd: 0.3, range: 6, air: true }, info: 'Rapid gun post. Good against crews and aircraft.' },
  mole:     { f: 0, role: 'mortar',   name: 'Mole',        w: 1, h: 1, hp: 750,  cost: 900,  time: 11, power: -20, sight: 9,  need: ['dock'], turret: true,
              wpn: { kind: 'siege', dmg: 54, cd: 3.4, range: 9.5, min: 2.5, splash: 1.2 }, info: 'Mortar pit with a very long reach. Helpless up close and against aircraft.' },
  lance:    { f: 0, role: 'lance',    name: 'Lance',       w: 1, h: 1, hp: 740,  cost: 1050, time: 12, power: -40, sight: 8,  need: ['loft'], turret: true, grid: true,
              wpn: { kind: 'beam', dmg: 130, cd: 2.8, range: 7.5, air: false }, info: 'Heavy beam tower. Shuts down when power is short.' },
  /* Kiln Company */
  foundry:  { f: 1, role: 'anchor',   name: 'Foundry',     w: 3, h: 3, hp: 2500, cost: 0,    time: 1,  power: 40,  sight: 8,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  boiler:   { f: 1, role: 'windmast', name: 'Boiler',      w: 2, h: 2, hp: 650,  cost: 390,  time: 9,  power: 135, sight: 4,  info: 'Supplies 135 power.' },
  smelter:  { f: 1, role: 'press',    name: 'Smelter',     w: 3, h: 2, hp: 1050, cost: 1400, time: 13, power: -35, sight: 5,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Hauler.' },
  barrack:  { f: 1, role: 'muster',   name: 'Barrack',     w: 2, h: 2, hp: 900,  cost: 400,  time: 9,  power: -20, sight: 5,  need: ['windmast'], info: 'Trains crews on foot.' },
  forge:    { f: 1, role: 'dock',     name: 'Forge',       w: 3, h: 3, hp: 1350, cost: 1400, time: 15, power: -40, sight: 5,  need: ['press'], info: 'Builds crawlers and the Wasp.' },
  watch:    { f: 1, role: 'loft',     name: 'Watchtower',  w: 2, h: 2, hp: 750,  cost: 1100, time: 15, power: -40, sight: 12, need: ['dock'], info: 'Unlocks the Leviathan, Wasp and Slag Gun.' },
  grinder:  { f: 1, role: 'thorn',    name: 'Grinder',     w: 1, h: 1, hp: 650,  cost: 450,  time: 7,  power: -10, sight: 7,  need: ['muster'], turret: true,
              wpn: { kind: 'bullet', dmg: 17, cd: 0.3, range: 5, air: true }, info: 'Four-barrelled drum. Fierce, but short in reach.' },
  slag:     { f: 1, role: 'lance',    name: 'Slag Gun',    w: 1, h: 1, hp: 850,  cost: 1100, time: 13, power: -30, sight: 8,  need: ['loft'], turret: true,
              wpn: { kind: 'shell', dmg: 100, cd: 2.2, range: 6.5, splash: 0.9 }, info: 'Armoured cannon. Needs no steady power, cannot hit aircraft.' },
  /* Drift Guild */
  haven:    { f: 2, role: 'anchor',   name: 'Haven',       w: 3, h: 3, hp: 2400, cost: 0,    time: 1,  power: 40,  sight: 9,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  sailmill: { f: 2, role: 'windmast', name: 'Sail Mill',   w: 2, h: 2, hp: 550,  cost: 230,  time: 5,  power: 80,  sight: 5,  info: 'Supplies 80 power.' },
  still:    { f: 2, role: 'press',    name: 'Salt Still',  w: 3, h: 2, hp: 950,  cost: 1350, time: 12, power: -25, sight: 6,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Gleaner.' },
  camp:     { f: 2, role: 'muster',   name: 'Drifter Camp', w: 2, h: 2, hp: 800, cost: 350,  time: 7,  power: -15, sight: 6,  need: ['windmast'], info: 'Trains crews on foot and on the wing.' },
  slip:     { f: 2, role: 'dock',     name: 'Slipway',     w: 3, h: 3, hp: 1200, cost: 1350, time: 14, power: -30, sight: 6,  need: ['press'], info: 'Builds land yachts, fighters and airships.' },
  roost:    { f: 2, role: 'loft',     name: 'Roost',       w: 2, h: 2, hp: 600,  cost: 1000, time: 13, power: -35, sight: 14, need: ['dock'], info: 'Unlocks the Weaver, Nimbus and Storm Rod.' },
  barb:     { f: 2, role: 'thorn',    name: 'Barb',        w: 1, h: 1, hp: 560,  cost: 420,  time: 6,  power: -10, sight: 8,  need: ['muster'], turret: true,
              wpn: { kind: 'pierce', dmg: 36, cd: 0.65, range: 6.5, air: true }, info: 'Repeating bolt thrower. Good against vehicles and aircraft.' },
  storm:    { f: 2, role: 'lance',    name: 'Storm Rod',   w: 1, h: 1, hp: 550,  cost: 1000, time: 12, power: -45, sight: 8,  need: ['loft'], turret: true, grid: true,
              wpn: { kind: 'arc', dmg: 62, cd: 1.6, range: 6.5, air: true }, info: 'Throws lightning at anything, aircraft too. Shuts down when power is short.' }
};

/* pick: how often the computer commander chooses the unit */
SF.U = {
  /* Tidewardens */
  picket:    { f: 0, role: 'rifle', pick: 2, name: 'Picket',    cat: 'i', from: 'muster', hp: 65,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 100,  time: 4,  sight: 6,
               wpn: { kind: 'bullet', dmg: 8, cd: 0.5, range: 4.2, air: true }, info: 'Cheap rifle crew.' },
  harpooner: { f: 0, pick: 1.4, name: 'Harpooner', cat: 'i', from: 'muster', hp: 60,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 250,  time: 6,  sight: 6.5,
               wpn: { kind: 'pierce', dmg: 36, cd: 1.8, range: 5.4, air: true }, info: 'Strong against vehicles and aircraft.' },
  longeye:   { f: 0, pick: 1, name: 'Longeye',   cat: 'i', from: 'muster', hp: 50,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 350,  time: 8,  sight: 9, need: ['dock'],
               wpn: { kind: 'long', dmg: 40, cd: 2.6, range: 8, air: true }, info: 'Marksman. Drops crews from far away, useless against armour.' },
  mender:    { f: 0, role: 'mender', pick: 0.8, name: 'Mender',    cat: 'i', from: 'muster', hp: 75,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 300,  time: 8,  sight: 6, need: ['loft'],
               heal: 14, info: 'Follows along and mends nearby crews and vehicles.' },
  raker:     { f: 0, role: 'raker', name: 'Raker',     cat: 'v', from: 'dock',   hp: 550, speed: 2.0, r: 0.42, armor: 'heavy', cost: 900,  time: 11, sight: 4, need: ['press'],
               cargo: 600, info: 'Gathers saltbloom and hauls it to a Press.' },
  founder:   { f: 0, role: 'founder', name: 'Founder',   cat: 'v', from: 'dock',   hp: 900, speed: 1.4, r: 0.55, armor: 'heavy', cost: 2500, time: 22, sight: 6, need: ['press'],
               founds: 'anchor', info: 'Drives anywhere and unfolds into a new Anchor, so you can hold several bases.' },
  skiff:     { f: 0, pick: 1, name: 'Skiff',     cat: 'v', from: 'dock',   hp: 170, speed: 3.8, r: 0.32, armor: 'light', cost: 350,  time: 6,  sight: 8, turret: true,
               wpn: { kind: 'bullet', dmg: 11, cd: 0.35, range: 4.5, air: true }, info: 'Fast scout. Good against crews.' },
  bulwark:   { f: 0, pick: 2.6, name: 'Bulwark',   cat: 'v', from: 'dock',   hp: 415, speed: 2.2, r: 0.4,  armor: 'heavy', cost: 700,  time: 10, sight: 6.5, turret: true,
               wpn: { kind: 'shell', dmg: 42, cd: 1.5, range: 5, splash: 0.6 }, info: 'Dependable battle crawler.' },
  kite:      { f: 0, pick: 0.8, name: 'Kite',      cat: 'v', from: 'dock',   hp: 200, speed: 3.6, r: 0.38, armor: 'air',   cost: 750,  time: 11, sight: 8, need: ['loft'], fly: true,
               wpn: { kind: 'pierce', dmg: 26, cd: 1.1, range: 4.6, air: true }, info: 'Flies over everything. Fragile.' },
  cairn:     { f: 0, pick: 1.4, name: 'Cairn',     cat: 'v', from: 'dock',   hp: 180, speed: 1.5, r: 0.4,  armor: 'light', cost: 900,  time: 12, sight: 7, need: ['loft'],
               wpn: { kind: 'siege', dmg: 75, cd: 4, range: 9.5, min: 2.5, splash: 1.3 }, info: 'Long-range mortar. Keep it guarded.' },
  /* Kiln Company */
  stoker:    { f: 1, role: 'rifle', pick: 2, name: 'Stoker',    cat: 'i', from: 'muster', hp: 85,  speed: 1.5, r: 0.21, armor: 'soft',  cost: 120,  time: 4.5, sight: 6,
               wpn: { kind: 'bullet', dmg: 14, cd: 0.75, range: 3.5, air: true }, info: 'Tough crew with a scattergun. Short reach.' },
  boltman:   { f: 1, pick: 1.5, name: 'Boltman',   cat: 'i', from: 'muster', hp: 75,  speed: 1.4, r: 0.21, armor: 'soft',  cost: 270,  time: 6.5, sight: 6.5,
               wpn: { kind: 'pierce', dmg: 36, cd: 1.9, range: 5.2, air: true }, info: 'Fires red-hot bolts at vehicles and aircraft.' },
  slagger:   { f: 1, pick: 1, name: 'Slagger',   cat: 'i', from: 'muster', hp: 110, speed: 1.6, r: 0.22, armor: 'soft',  cost: 260,  time: 6,  sight: 6, need: ['dock'],
               wpn: { kind: 'flame', dmg: 9, cd: 0.2, range: 2.2, splash: 0 }, info: 'Flamethrower. Burns down crews and structures at close range.' },
  breaker:   { f: 1, pick: 0.8, name: 'Breaker',   cat: 'i', from: 'muster', hp: 100, speed: 1.6, r: 0.22, armor: 'soft',  cost: 300,  time: 7,  sight: 6, need: ['dock'],
               wpn: { kind: 'charge', dmg: 70, cd: 3, range: 2.4, splash: 0.9 }, info: 'Hurls blasting charges. Devastating against structures, must get close.' },
  hauler:    { f: 1, role: 'raker', name: 'Hauler',    cat: 'v', from: 'dock',   hp: 750, speed: 1.75, r: 0.44, armor: 'heavy', cost: 950,  time: 12, sight: 4, need: ['press'],
               cargo: 700, info: 'Slow, armoured, large hold. Gathers saltbloom for the Smelter.' },
  crucible:  { f: 1, role: 'founder', name: 'Crucible',  cat: 'v', from: 'dock',   hp: 1200, speed: 1.2, r: 0.55, armor: 'heavy', cost: 2500, time: 22, sight: 6, need: ['press'],
               founds: 'foundry', info: 'Rolling furnace that settles into a new Foundry, so you can hold several bases.' },
  ram:       { f: 1, pick: 1.2, name: 'Ram',       cat: 'v', from: 'dock',   hp: 255, speed: 2.8, r: 0.34, armor: 'heavy', cost: 450,  time: 7,  sight: 7, turret: true,
               wpn: { kind: 'bullet', dmg: 14, cd: 0.4, range: 4, air: true }, info: 'Light crawler with a plough. Good against crews.' },
  anvil:     { f: 1, pick: 3, name: 'Anvil',     cat: 'v', from: 'dock',   hp: 585, speed: 1.9, r: 0.44, armor: 'heavy', cost: 850,  time: 11, sight: 6.5, turret: true,
               wpn: { kind: 'shell', dmg: 53, cd: 1.6, range: 5, splash: 0.7 }, info: 'Heavy battle crawler. Slow and stubborn.' },
  leviathan: { f: 1, pick: 1.6, name: 'Leviathan', cat: 'v', from: 'dock',   hp: 1250, speed: 1.3, r: 0.55, armor: 'heavy', cost: 1800, time: 20, sight: 7, need: ['loft'], turret: true,
               wpn: { kind: 'shell', dmg: 82, cd: 1.7, range: 6, splash: 0.8 }, info: 'Enormous, slow, very hard to stop.' },
  wasp:      { f: 1, pick: 0.6, name: 'Wasp',      cat: 'v', from: 'dock',   hp: 220, speed: 3.0, r: 0.36, armor: 'air',   cost: 700,  time: 10, sight: 7, need: ['loft'], fly: true,
               wpn: { kind: 'bullet', dmg: 13, cd: 0.3, range: 4, air: true }, info: 'Clattering autogyro. Mostly for chasing off other aircraft.' },
  /* Drift Guild */
  drifter:   { f: 2, role: 'rifle', pick: 2, name: 'Drifter',   cat: 'i', from: 'muster', hp: 68,  speed: 2.0, r: 0.19, armor: 'soft',  cost: 90,   time: 3.5, sight: 7,
               wpn: { kind: 'bullet', dmg: 8.8, cd: 0.5, range: 4.4, air: true }, info: 'Light, quick rifle crew.' },
  skyhook:   { f: 2, pick: 1.4, name: 'Skyhook',   cat: 'i', from: 'muster', hp: 62,  speed: 1.8, r: 0.19, armor: 'soft',  cost: 240,  time: 5.5, sight: 7,
               wpn: { kind: 'pierce', dmg: 36, cd: 1.8, range: 5.6, air: true }, info: 'Crossbow crew. Strong against vehicles and aircraft.' },
  glider:    { f: 2, pick: 1.2, name: 'Glider',    cat: 'i', from: 'muster', hp: 100,  speed: 2.7, r: 0.27, armor: 'air',   cost: 300,  time: 7,  sight: 7, need: ['dock'], fly: true,
               wpn: { kind: 'bullet', dmg: 14, cd: 0.5, range: 3.8, air: true }, info: 'Gunner on a hang-glider. Crosses brine and ridges, breaks easily.' },
  weaver:    { f: 2, role: 'mender', pick: 0.8, name: 'Weaver',    cat: 'i', from: 'muster', hp: 65,  speed: 2.0, r: 0.19, armor: 'soft',  cost: 280,  time: 7,  sight: 7, need: ['loft'],
               heal: 13, info: 'Patches up nearby crews, vehicles and aircraft.' },
  gleaner:   { f: 2, role: 'raker', name: 'Gleaner',   cat: 'v', from: 'dock',   hp: 480, speed: 2.4, r: 0.4,  armor: 'light', cost: 850,  time: 10, sight: 5, need: ['press'],
               cargo: 550, info: 'Quick sail wagon with a small hold. Gathers saltbloom for the Still.' },
  nomad:     { f: 2, role: 'founder', name: 'Nomad',     cat: 'v', from: 'dock',   hp: 700, speed: 1.8, r: 0.55, armor: 'light', cost: 2400, time: 20, sight: 7, need: ['press'],
               founds: 'haven', info: 'Rolling pavilion that pitches a new Haven, so you can hold several bases.' },
  dart:      { f: 2, pick: 1, name: 'Dart',      cat: 'v', from: 'dock',   hp: 175, speed: 4.4, r: 0.32, armor: 'light', cost: 330,  time: 5.5, sight: 9, turret: true,
               wpn: { kind: 'bullet', dmg: 12, cd: 0.38, range: 4.5, air: true }, info: 'Land yacht. The fastest thing on the flats.' },
  outrider:  { f: 2, pick: 1.6, name: 'Outrider',  cat: 'v', from: 'dock',   hp: 435, speed: 2.8, r: 0.4,  armor: 'light', cost: 570,  time: 9,  sight: 7, turret: true,
               wpn: { kind: 'pierce', dmg: 43, cd: 1.5, range: 5.4, air: true }, info: 'Twin-hulled wagon with a heavy crossbow. Hunts vehicles.' },
  kestrel:   { f: 2, pick: 2, name: 'Kestrel',   cat: 'v', from: 'dock',   hp: 275, speed: 4.2, r: 0.38, armor: 'air',   cost: 700,  time: 9.5, sight: 9, fly: true,
               wpn: { kind: 'pierce', dmg: 33, cd: 0.95, range: 4.8, air: true }, info: 'Fast fighter. Rules the sky and harries vehicles.' },
  nimbus:    { f: 2, pick: 1.4, name: 'Nimbus',    cat: 'v', from: 'dock',   hp: 830, speed: 1.6, r: 0.55, armor: 'air',   cost: 1400, time: 17, sight: 7, need: ['loft'], fly: true,
               wpn: { kind: 'bomb', dmg: 105, cd: 1.9, range: 1.3, splash: 1.2 }, info: 'Bomber airship. Terrible to be under, defenceless against fighters.' }
};
/* the concrete type that fills a role for a faction */
SF.kind = (f, role) => SF.KIND[f][role];
SF.KIND = SF.FACTIONS.map((_, f) => { const m = {}; for (const T of [SF.B, SF.U]) for (const k in T) if (T[k].f === f && T[k].role) m[T[k].role] = k; return m; });

/* damage multipliers: weapon kind -> armour */
SF.MUL = {
  bullet: { soft: 1,    light: 0.6, heavy: 0.22, struct: 0.22, air: 0.8 },
  pierce: { soft: 0.35, light: 1.1, heavy: 1.1,  struct: 0.55, air: 1.2 },
  shell:  { soft: 0.6,  light: 1,   heavy: 0.9,  struct: 1,    air: 0 },
  siege:  { soft: 1.1,  light: 0.8, heavy: 0.6,  struct: 1.4,  air: 0 },
  long:   { soft: 2.4,  light: 0.5, heavy: 0.12, struct: 0.06, air: 0.5 },
  charge: { soft: 0.5,  light: 0.8, heavy: 0.8,  struct: 2.2,  air: 0 },
  beam:   { soft: 0.8,  light: 1,   heavy: 1,    struct: 1,    air: 0 },
  flame:  { soft: 1.3,  light: 0.7, heavy: 0.3,  struct: 0.9,  air: 0 },
  arc:    { soft: 1,    light: 1.1, heavy: 0.9,  struct: 0.5,  air: 1.1 },
  bomb:   { soft: 1,    light: 0.9, heavy: 0.8,  struct: 1.3,  air: 0 }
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
SF.SIZES = { small: 48, medium: 64, large: 80 };
