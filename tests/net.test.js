/* Online play without a browser: several rooms in one process, a relay that loses messages, random orders. node tests/net.test.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'), relay = require('./relay');
global.WebSocket = require('ws'); global.window = global;
for (const f of ['data', 'map', 'sim', 'ai', 'net']) vm.runInThisContext(fs.readFileSync(path.join(process.env.GAME_DIR || path.join(__dirname, '../game'), f + '.js'), 'utf8'), f);
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout: ' + what); await wait(20); } };
const player = code => { const P = { S: null }; P.R = new SF.Room(code, { change() {}, start: c => { P.S = new SF.Sim(c); } }); return P; };
/* random but plausible play, plus junk that must be ignored */
const play = P => {
  const S = P.S, me = S.me, o = S.owners[me], R = P.R, r = n => Math.floor(Math.random() * n), us = S.units.filter(u => u.o === me).map(u => u.id), at = () => ({ x: Math.random() * S.N, y: Math.random() * S.N });
  if (o.ready) { for (let i = 0; i < 400; i++) { const x = o.home[0] - 9 + r(20), y = o.home[1] - 9 + r(20); if (S.canPlace(me, o.ready, x, y)) { R.push({ k: 'place', t: o.ready, x, y }); break; } } } else R.push({ k: 'buy', t: S.kind(me, ['windmast', 'press', 'muster', 'dock', 'thorn', 'loft'].find(t => !S.has(me, t) && !S.refuse(me, S.kind(me, t))) || 'windmast') });
  R.push({ k: 'buy', t: Object.keys(SF.U)[r(Object.keys(SF.U).length)] }) /* two thirds of these belong to other factions and must be refused */; R.push(Object.assign({ k: r(2) ? 'move' : 'amove', u: us.filter(() => r(3) === 0) }, at()));
  /* special powers and upgrades, now and then with nonsense in them */
  S.owners[me].charge < 1 || R.push({ k: 'power', x: r(9) ? at().x : 'x', y: at().y }); { const B = S.blds.filter(b => b.o === me || !r(20)); if (B.length && !r(4)) R.push({ k: 'upgrade', id: B[r(B.length)].id }); }
  R.push([{ k: 'buy', t: 'constructor' }, { k: 'move', u: 'x', x: NaN, y: 1 }, { k: 'sell', id: 1 + r(20) === 3 ? 0 : -1 }, { k: '__proto__' }, { k: 'found', id: us[0], x: 3, y: 3 }][r(5)]);
};
const pump = (Ps, ticks) => { for (const P of Ps) { let n = 0; while (P.S && !P.S.over && n++ < 60 && P.S.tick < ticks) { if (P.S.tick % SF.Room.TICKS === 0 && !P.R.advance(P.S)) break; P.S.step(); P.S.ev.length = 0; if (P.S.tick % 100 === 0) play(P); } } };
const same = (Ps, what) => { for (const P of Ps) assert.strictEqual(P.R.lost, null, what + ': ' + P.R.lost); const h = Ps.map(P => P.S.hash()); assert(h.every(x => x === h[0]), what + ' hashes ' + h); };
(async () => {
  assert.strictEqual(SF.cleanCode(' ab-1 2é '), 'AB12É');
  const A = await relay.start(18831, 0.08), B = await relay.start(18832, 0.08); SF.RELAYS = ['ws://127.0.0.1:18831', 'ws://127.0.0.1:18832'];
  const other = player('OTHERCODE'), Ps = [player('TEST42')]; await until(() => Ps[0].R.isHost, 9000, 'host'); Ps.push(player('TEST42'), player('TEST42')); const [a] = Ps;
  await until(() => a.R.list.length === 3, 9000, 'three in the room'); assert.strictEqual(other.R.list.length <= 1, true, 'other code stays separate'); Ps[1].R.setFac(1); Ps[2].R.setFac(2); await until(() => a.R.facOf(Ps[1].R.id) === 1 && a.R.facOf(Ps[2].R.id) === 2, 9000, 'factions known'); a.R.setOpt({ size: 'small', credits: 8000, diff: 'normal', enemies: 1 });
  a.R.start(); await until(() => Ps.every(P => P.S), 9000, 'everyone starts'); assert.deepStrictEqual(Ps.map(P => P.S.me).sort(), [0, 1, 2]); assert.strictEqual(a.S.owners.length, 4); Ps.forEach((P, i) => assert.strictEqual(P.S.owners[P.S.me].f, i, 'faction of player ' + i));
  let end = 3000; await until(() => { pump(Ps, end); return Ps.every(P => P.S.over || P.S.tick >= end); }, 60000, 'play'); same(Ps, 'lossy play'); assert(a.S.blds.length > 6, 'orders arrived'); for (const e of a.S.units.concat(a.S.blds)) assert.strictEqual((SF.B[e.type] || SF.U[e.type]).f, a.S.owners[e.o].f, 'foreign ' + e.type); console.log('three players + computer in step, tick', a.S.tick, 'units', a.S.units.length);
  A.kick(); B.kick(); end += 600; await until(() => { pump(Ps, end); return Ps.every(P => P.S.over || P.S.tick >= end); }, 25000, 'reconnect'); same(Ps, 'after reconnect'); console.log('all links cut and restored ok');
  A.close(); end += 600; await until(() => { pump(Ps, end); return Ps.every(P => P.S.over || P.S.tick >= end); }, 15000, 'one relay'); same(Ps, 'one relay down'); console.log('one relay gone ok');
  const c = Ps[2], L = Ps.slice(0, 2); if (!a.S.over) { c.R.leave(); end += 300; await until(() => { pump(L, end); return L.every(P => P.S.over || P.S.tick >= end); }, 15000, 'leave'); same(L, 'after leaving'); assert(!L[0].S.owners[c.S.me].alive, 'leaver is out'); console.log('leaving ok'); }
  const b = Ps[1]; if (!a.S.over) { b.R.closed = true; clearInterval(b.R.tm); b.R.relays.forEach(r => r.close()); end += 300; const t = Date.now(); await until(() => { pump([a], end); return a.S.over || a.S.tick >= end; }, 45000, 'drop'); assert(!a.S.owners[b.S.me].alive); console.log('vanished player dropped after', Math.round((Date.now() - t) / 1000), 's'); }
  assert(!B.seen.some(m => m.includes('TEST42') || m.includes('"t"')), 'nothing readable on the relay'); console.log('net ok'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
