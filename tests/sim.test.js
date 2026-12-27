/* Headless checks. node tests/sim.test.js [basic|easy|normal|hard]  (no argument = everything) */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
for (const f of ['data', 'map', 'sim', 'ai']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../game', f + '.js'), 'utf8'), f);
const T = SF.TICK, part = process.argv[2];
if (!part || part === 'basic') {
/* maps: all starts connected, footprint clear, bloom near */
for (const N of Object.values(SF.SIZES)) for (let s = 1; s <= 60; s++) { const S = new SF.Sim({ size: N, seed: s * 7919, enemies: 3, credits: 4000, diff: 'easy' }); const a = S.owners[0].home, F = S.field(S.tileOf(a[0] + 2.5, a[1] + 2.5));
  for (const o of S.owners) { assert(F[S.tileOf(o.home[0] + 2.5, o.home[1] + 2.5)] < 1e8, `start cut off N=${N} seed=${s}`); assert(S.canPlace(o.id, 'press', o.home[0] + 3, o.home[1] - 1) || S.canPlace(o.id, 'press', o.home[0] - 5, o.home[1] - 1), 'no room'); } }
console.log('maps ok');
/* scripted human-side play: economy works, orders arrive, save/load round-trips */
{ const S = new SF.Sim({ size: 64, seed: 5, enemies: 1, credits: 4000, diff: 'easy' }), h = S.owners[0].home;
  const run = s => { for (let i = 0; i < s * T; i++) S.step(); };
  const build = t => { assert.strictEqual(S.enqueue(0, t), null, t); run(SF.B[t].time * 2 + 1); assert.strictEqual(S.owners[0].ready, t); for (let r = 1; r < 12; r++) for (let y = h[1] - r; y <= h[1] + r; y++) for (let x = h[0] - r; x <= h[0] + r; x++) if (S.canPlace(0, t, x, y)) return S.place(0, x, y); assert.fail('place'); };
  assert.strictEqual(S.enqueue(0, 'press'), 'locked'); build('windmast'); build('press'); const c = S.owners[0].credits; run(60); assert(S.owners[0].stat.salt > 500, 'income ' + S.owners[0].stat.salt); console.log('salt after 60s', Math.round(S.owners[0].stat.salt));
  build('muster'); for (let i = 0; i < 4; i++) assert.strictEqual(S.enqueue(0, 'picket'), null); run(20); const us = S.units.filter(u => u.o === 0 && u.type !== 'raker'); assert.strictEqual(us.length, 8);
  S.order(us, 'move', 32, 32); run(35); for (const u of us) assert(Math.hypot(u.x - 32, u.y - 32) < 5, 'arrive ' + u.type + ' ' + u.x + ',' + u.y);
  const S2 = new SF.Sim({ save: S.save() }); assert.strictEqual(S2.units.length, S.units.length); for (let i = 0; i < 200; i++) S2.step(); assert.strictEqual(S2.save().length > 1000, true); console.log('orders + save ok'); }
}
/* AI vs AI matches end-to-end */
let n = 0, done = 0, worst = 0; for (const diff of ['easy', 'normal', 'hard'].filter(d => !part || d === part)) for (const en of [1, 3]) for (let s = 1; s <= 2; s++) { const S = new SF.Sim({ size: en === 1 ? 48 : 64, seed: s * 101 + 3, enemies: en, credits: 4000, diff, demo: true }); let mx = 0, first = 0; const t0 = Date.now();
  while (!S.over && S.tick < 45 * 60 * T) { const a = performance.now(); S.step(); worst = Math.max(worst, performance.now() - a); mx = Math.max(mx, S.units.length); if (!first && S.ev.some(e => e.t === 'die')) first = S.tick; S.ev.length = 0; for (const u of S.units) assert(isFinite(u.x) && isFinite(u.ang)); }
  n++; if (S.over) done++; console.log(diff, 'foes', en, 'over', S.over, 'min', (S.tick / T / 60).toFixed(1), 'firstLoss', (first / T / 60).toFixed(1), 'maxUnits', mx, 'ms/tick', ((Date.now() - t0) / S.tick).toFixed(3), S.owners.map(o => Math.round(o.stat.salt)).join('/')); }
console.log('matches finished', done + '/' + n, 'worst tick ms', worst.toFixed(1)); assert(done >= n * 0.7);
