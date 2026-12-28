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
  const S2 = new SF.Sim({ save: S.save() }); assert.strictEqual(S2.units.length, S.units.length); for (let i = 0; i < 200; i++) S2.step(); assert.strictEqual(S2.save().length > 1000, true); console.log('orders + save ok');
  /* build zone agrees with the placement rule; Founder makes a second base that extends reach */
  build('dock'); const Z = S.buildZone(0, 'muster'), N = S.N, want = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (S.canPlace(0, 'muster', x, y)) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) want[(y + j) * N + x + i] = 1; for (let i = 0; i < N * N; i++) assert.strictEqual(Z[i] === 1, want[i] === 1, 'zone');
  S.owners[0].credits = 9000; assert.strictEqual(S.enqueue(0, 'founder'), null); run(SF.U.founder.time * 2 + 1); const f = S.units.find(u => u.type === 'founder' && !u.o); assert(f); S.exp.fill(1); let at = null; for (let y = 20; y < 44 && !at; y++) for (let x = 20; x < 44 && !at; x++) if (!S.obstacle(0, 'anchor', x, y)) at = [x, y]; assert(!S.canPlace(0, 'windmast', at[0] + 3, at[1]) ); assert(S.found(f, at[0], at[1])); const S3 = new SF.Sim({ save: S.save() }); for (let i = 0; i < 60 * T; i++) S3.step(); assert.strictEqual(S3.count(0, 'anchor'), 2, 'founding survives save/load'); run(60); assert.strictEqual(S.count(0, 'anchor'), 2); assert(!S.byId.has(f.id)); assert(S.inReach(0, 'windmast', at[0] + 3, at[1]));
  for (const b of S.blds.slice()) if (!b.o && !(b.x === at[0] && b.y === at[1])) S.removeBld(b); run(4); assert.strictEqual(S.over, null, 'second base keeps you alive'); assert.strictEqual(S.unlocked(0, 'windmast'), null);
  /* new crews do their jobs */
  const duel = (t, e, n) => { const Q = new SF.Sim({ size: 48, seed: 9, enemies: 1, credits: 0, diff: 'easy' }); Q.owners[1].ai.next = 1e9; Q.units.length = 0; Q.byId.clear(); for (const b of Q.blds) Q.byId.set(b.id, b); const c = Q.freeNear(24, 24), a = Q.addUnit(0, t, c[0], c[1]), v = Q.addUnit(1, e, c[0] + 1.5, c[1]); for (let i = 0; i < n * T; i++) Q.step(); return [a.hp, v.hp]; }; assert(duel('longeye', 'picket', 12)[1] <= 0, 'longeye beats a picket'); { const [, v] = duel('longeye', 'bulwark', 5); assert(v > 380, 'but not armour'); }
  { const Q = new SF.Sim({ size: 48, seed: 9, enemies: 1, credits: 0, diff: 'easy' }), k = Q.blds.find(b => b.o); Q.owners[1].ai.next = 1e9; for (const u of Q.units.slice()) if (u.o) { u.hp = 0; Q.byId.delete(u.id); } const p = Q.freeNear(k.cx, k.y + 4), u = Q.addUnit(0, 'breaker', p[0], p[1]); Q.order([u], 'attack', 0, 0, k.id); for (let i = 0; i < 20 * T; i++) Q.step(); assert(k.hp < k.max * 0.7, 'breaker hurts structures ' + k.hp); } console.log('zone + founder + new crews ok'); }
}
if (!part || part === 'basic') {
  /* factions: every role is filled, foreign types are refused, needs name existing roles, old saves still load */
  for (const [f, F] of SF.FACTIONS.entries()) {
    for (const r of ['anchor', 'windmast', 'press', 'muster', 'dock', 'loft', 'thorn', 'lance', 'rifle', 'raker', 'founder']) assert(SF.kind(f, r), F.name + ' ' + r);
    const S = new SF.Sim({ size: 48, seed: 5, enemies: 3, credits: 90000, factions: [f, 1, 2, -1] }), k = r => S.kind(0, r); assert.strictEqual(S.owners[0].f, f); assert.deepStrictEqual(S.owners.slice(1, 3).map(o => o.f), [1, 2]); for (const o of S.owners) if (o.ai) o.ai.next = 1e9;
    for (const e of S.units.concat(S.blds)) assert.strictEqual((SF.B[e.type] || SF.U[e.type]).f, S.owners[e.o].f);
    const h = S.owners[0].home; for (const r of ['windmast', 'press', 'muster', 'dock', 'loft']) { let at = null; for (let y = h[1] - 9; y < h[1] + 9 && !at; y++) for (let x = h[0] - 9; x < h[0] + 9 && !at; x++) if (S.canPlace(0, k(r), x, y)) at = [x, y]; assert(at, r); S.addBld(0, k(r), at[0], at[1]); }
    for (const T of [SF.B, SF.U]) for (const t in T) { for (const n of T[t].need || []) assert(SF.kind(T[t].f, n), t + ' needs ' + n); if (T === SF.U && T[t].founds) assert.strictEqual(SF.B[T[t].founds].f, T[t].f); const why = S.unlocked(0, t); assert.strictEqual(why === null, T[t].f === f, t + ' for ' + F.name + ': ' + why); }
    const foreign = Object.keys(SF.U).find(t => SF.U[t].f !== f && SF.U[t].wpn), q = JSON.stringify(S.owners[0].q); S.cmd(0, { k: 'buy', t: foreign }); assert.strictEqual(JSON.stringify(S.owners[0].q), q); S.cmd(0, { k: 'buy', t: k('rifle') }); assert.strictEqual(S.owners[0].q.i.length, 1);
    const C = new SF.Sim({ save: S.save() }); for (let i = 0; i < 400; i++) { S.step(); C.step(); } assert.strictEqual(C.hash(), S.hash(), 'save keeps the match identical');
    const old = JSON.parse(JSON.stringify(S.save()).replace(/"f":[012],/g, '')); if (f === 0) assert.strictEqual(new SF.Sim({ save: old }).owners[0].f, 0); } console.log('factions ok');
}
/* AI vs AI matches end-to-end */
let n = 0, done = 0, worst = 0, founded = 0, failed = 0; for (const diff of ['easy', 'normal', 'hard'].filter(d => !part || d === part)) for (const en of [1, 3]) for (let s = 1; s <= 2; s++) { const S = new SF.Sim({ size: en === 1 ? 48 : 64, seed: s * 101 + 3, enemies: en, credits: 4000, diff, demo: true }); let mx = 0, first = 0; const t0 = Date.now();
  while (!S.over && S.tick < 45 * 60 * T) { const a = performance.now(); S.step(); worst = Math.max(worst, performance.now() - a); mx = Math.max(mx, S.units.length); if (!first && S.ev.some(e => e.t === 'die')) first = S.tick; for (const e of S.ev) { if (e.t === 'founded') founded++; if (e.t === 'nofound') failed++; } S.ev.length = 0; for (const u of S.units) assert(isFinite(u.x) && isFinite(u.ang)); }
  n++; if (S.over) done++; console.log(diff, 'foes', en, 'over', S.over, 'min', (S.tick / T / 60).toFixed(1), 'firstLoss', (first / T / 60).toFixed(1), 'maxUnits', mx, 'ms/tick', ((Date.now() - t0) / S.tick).toFixed(3), S.owners.map(o => Math.round(o.stat.salt)).join('/')); }
console.log('matches finished', done + '/' + n, 'worst tick ms', worst.toFixed(1), 'AI bases founded', founded, 'aborted', failed); assert(done >= n * 0.7);
