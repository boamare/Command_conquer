/* Saltfront - unit and structure definitions. Distances in tiles, times in seconds. */
var SF = globalThis.SF = globalThis.SF || {};
SF.VERSION = '1.3'; /* online players must match; raise it when a change alters the simulation or the messages, not for interface changes */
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

SF.B = {
  anchor:   { name: 'Anchor',      w: 3, h: 3, hp: 2400, cost: 0,    time: 1,  power: 40,  sight: 8,  info: 'Your headquarters. Without it you cannot raise new structures.' },
  windmast: { name: 'Windmast',    w: 2, h: 2, hp: 600,  cost: 300,  time: 7,  power: 100, sight: 4,  info: 'Supplies 100 power.' },
  press:    { name: 'Salt Press',  w: 3, h: 2, hp: 1000, cost: 1400, time: 13, power: -30, sight: 5,  need: ['windmast'], info: 'Turns saltbloom into salt. Comes with a free Raker.' },
  muster:   { name: 'Muster Hall', w: 2, h: 2, hp: 800,  cost: 400,  time: 9,  power: -20, sight: 5,  need: ['windmast'], info: 'Trains crews on foot.' },
  dock:     { name: 'Dry Dock',    w: 3, h: 3, hp: 1200, cost: 1400, time: 15, power: -30, sight: 5,  need: ['press'], info: 'Builds vehicles and kites.' },
  loft:     { name: 'Signal Loft', w: 2, h: 2, hp: 700,  cost: 1100, time: 15, power: -40, sight: 12, need: ['dock'], info: 'Unlocks advanced units and the Lance.' },
  thorn:    { name: 'Thorn',       w: 1, h: 1, hp: 550,  cost: 450,  time: 7,  power: -10, sight: 7,  need: ['muster'], turret: true,
              wpn: { kind: 'bullet', dmg: 15, cd: 0.3, range: 5.5, air: true }, info: 'Rapid gun post. Good against crews and kites.' },
  lance:    { name: 'Lance',       w: 1, h: 1, hp: 700,  cost: 1100, time: 13, power: -40, sight: 8,  need: ['loft'], turret: true,
              wpn: { kind: 'beam', dmg: 130, cd: 2.8, range: 7.5, air: false }, info: 'Heavy beam tower. Shuts down when power is short.' }
};

SF.U = {
  picket:    { name: 'Picket',    cat: 'i', from: 'muster', hp: 65,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 100,  time: 4,  sight: 6,
               wpn: { kind: 'bullet', dmg: 8, cd: 0.5, range: 4.2, air: true }, info: 'Cheap rifle crew.' },
  harpooner: { name: 'Harpooner', cat: 'i', from: 'muster', hp: 60,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 250,  time: 6,  sight: 6.5,
               wpn: { kind: 'pierce', dmg: 34, cd: 1.8, range: 5.4, air: true }, info: 'Strong against vehicles and kites.' },
  mender:    { name: 'Mender',    cat: 'i', from: 'muster', hp: 75,  speed: 1.7, r: 0.2,  armor: 'soft',  cost: 300,  time: 8,  sight: 6, need: ['loft'],
               heal: 14, info: 'Follows along and mends nearby crews and vehicles.' },
  longeye:   { name: 'Longeye',   cat: 'i', from: 'muster', hp: 50,  speed: 1.5, r: 0.2,  armor: 'soft',  cost: 350,  time: 8,  sight: 9, need: ['dock'],
               wpn: { kind: 'long', dmg: 40, cd: 2.6, range: 8, air: true }, info: 'Marksman. Drops crews from far away, useless against armour.' },
  breaker:   { name: 'Breaker',   cat: 'i', from: 'muster', hp: 100, speed: 1.6, r: 0.22, armor: 'soft',  cost: 300,  time: 7,  sight: 6, need: ['dock'],
               wpn: { kind: 'charge', dmg: 70, cd: 3, range: 2.4, splash: 0.9 }, info: 'Hurls blasting charges. Devastating against structures, must get close.' },
  raker:     { name: 'Raker',     cat: 'v', from: 'dock',   hp: 550, speed: 2.0, r: 0.42, armor: 'heavy', cost: 900,  time: 11, sight: 4, need: ['press'],
               cargo: 600, info: 'Gathers saltbloom and hauls it to a Press.' },
  founder:   { name: 'Founder',   cat: 'v', from: 'dock',   hp: 900, speed: 1.4, r: 0.55, armor: 'heavy', cost: 2500, time: 22, sight: 6, need: ['press'],
               founds: 'anchor', info: 'Drives anywhere and unfolds into a new Anchor, so you can hold several bases.' },
  skiff:     { name: 'Skiff',     cat: 'v', from: 'dock',   hp: 170, speed: 3.8, r: 0.32, armor: 'light', cost: 350,  time: 6,  sight: 8, turret: true,
               wpn: { kind: 'bullet', dmg: 11, cd: 0.35, range: 4.5, air: true }, info: 'Fast scout. Good against crews.' },
  bulwark:   { name: 'Bulwark',   cat: 'v', from: 'dock',   hp: 430, speed: 2.2, r: 0.4,  armor: 'heavy', cost: 700,  time: 10, sight: 6.5, turret: true,
               wpn: { kind: 'shell', dmg: 42, cd: 1.5, range: 5, splash: 0.6 }, info: 'Dependable battle crawler.' },
  kite:      { name: 'Kite',      cat: 'v', from: 'dock',   hp: 200, speed: 3.6, r: 0.38, armor: 'air',   cost: 750,  time: 11, sight: 8, need: ['loft'], fly: true,
               wpn: { kind: 'pierce', dmg: 26, cd: 1.1, range: 4.6, air: true }, info: 'Flies over everything. Fragile.' },
  cairn:     { name: 'Cairn',     cat: 'v', from: 'dock',   hp: 180, speed: 1.5, r: 0.4,  armor: 'light', cost: 900,  time: 12, sight: 7, need: ['loft'],
               wpn: { kind: 'siege', dmg: 75, cd: 4, range: 9.5, min: 2.5, splash: 1.3 }, info: 'Long-range mortar. Keep it guarded.' },
  leviathan: { name: 'Leviathan', cat: 'v', from: 'dock',   hp: 1200, speed: 1.3, r: 0.55, armor: 'heavy', cost: 1800, time: 20, sight: 7, need: ['loft'], turret: true,
               wpn: { kind: 'shell', dmg: 80, cd: 1.7, range: 6, splash: 0.8 }, info: 'Enormous, slow, very hard to stop.' }
};

/* damage multipliers: weapon kind -> armour */
SF.MUL = {
  bullet: { soft: 1,    light: 0.6, heavy: 0.22, struct: 0.22, air: 0.8 },
  pierce: { soft: 0.35, light: 1.1, heavy: 1.1,  struct: 0.55, air: 1.2 },
  shell:  { soft: 0.6,  light: 1,   heavy: 0.9,  struct: 1,    air: 0 },
  siege:  { soft: 1.1,  light: 0.8, heavy: 0.6,  struct: 1.4,  air: 0 },
  long:   { soft: 2.4,  light: 0.5, heavy: 0.12, struct: 0.06, air: 0.5 },
  charge: { soft: 0.5,  light: 0.8, heavy: 0.8,  struct: 2.2,  air: 0 },
  beam:   { soft: 0.8,  light: 1,   heavy: 1,    struct: 1,    air: 0 }
};

SF.OWNERS = [
  { name: 'Tidewardens', main: '#3f918c', paint: '#58b3ab', dark: '#0d5c63', light: '#7fe0d6' },
  { name: 'Kiln Company', main: '#b9543a', paint: '#d96a45', dark: '#7d2814', light: '#ffab7d' },
  { name: 'Hollow Choir', main: '#7a63ad', paint: '#9c84d4', dark: '#432d78', light: '#c3aaf2' },
  { name: 'Drift Guild', main: '#bd9238', paint: '#dfb04a', dark: '#6d5209', light: '#f6d873' }
];
SF.DIFF = {
  easy:   { label: 'Calm',   income: 0.75, first: 400, wave: 4,  think: 2.5, maxWave: 14, army: 20 },
  normal: { label: 'Brisk',  income: 1,    first: 280, wave: 7,  think: 1.5, maxWave: 28, army: 36 },
  hard:   { label: 'Severe', income: 1.35, first: 200, wave: 10, think: 1,   maxWave: 45, army: 58 }
};
SF.SIZES = { small: 48, medium: 64, large: 80 };
