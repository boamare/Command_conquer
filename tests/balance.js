/* Faction balance: computer commanders play each other, sides swapped on every map. node tests/balance.js [seeds] [diff] [size] [first seed] [landscape 0-3]
   A match that is undecided after 30 minutes goes to the side with more salt in units and structures, or counts as even within 15 %. */
const fs = require('fs'), path = require('path'), vm = require('vm'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), os = require('os');
for (const f of ['data', 'map', 'sim', 'ai']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../game', f + '.js'), 'utf8'), f);
const PAIRS = [[0, 1], [0, 2], [1, 2]];
function match([seed, a, b, diff, size, land]) {
  const S = new SF.Sim({ size, seed, enemies: 1, credits: 4000, diff, demo: true, factions: [a, b], land }); while (!S.over && S.tick < 30 * 1200) { S.step(); S.ev.length = 0; }
  const al = S.owners.filter(o => o.alive); let w = al.length === 1 ? al[0].f : -1; if (w < 0) { const v = S.owners.map(o => S.units.filter(u => u.o === o.id).reduce((s, u) => s + SF.U[u.type].cost, 0) + S.blds.filter(q => q.o === o.id).reduce((s, q) => s + SF.B[q.type].cost, 0)); w = v[0] > v[1] * 1.15 ? a : v[1] > v[0] * 1.15 ? b : -1; }
  return { a, b, w, seat: w === a ? 0 : w === b ? 1 : -1, min: S.tick / 1200, over: al.length === 1 };
}
if (!isMainThread) { parentPort.postMessage(workerData.map(match)); }
else (async () => {
  const n = +process.argv[2] || 20, diff = process.argv[3] || 'normal', size = +process.argv[4] || 48, s0 = +process.argv[5] || 1, land = +process.argv[6] || 0, jobs = []; for (let s = s0; s < s0 + n; s++) for (const [a, b] of PAIRS) jobs.push([s * 131 + 7, a, b, diff, size, land], [s * 131 + 7, b, a, diff, size, land]);
  const k = Math.max(1, Math.min(os.cpus().length, 4)), R = (await Promise.all(Array.from({ length: k }, (_, i) => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: jobs.filter((_, j) => j % k === i) }); w.on('message', ok); w.on('error', no); })))).flat(), N = SF.FACTIONS.map(f => f.name), tot = [0, 0, 0], cnt = [0, 0, 0];
  for (const [a, b] of PAIRS) { const L = R.filter(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)), wa = L.filter(r => r.w === a).length, wb = L.filter(r => r.w === b).length; tot[a] += wa; tot[b] += wb; cnt[a] += wa + wb; cnt[b] += wa + wb; console.log(SF.LANDS[land].name, diff, size, N[a], wa, ':', wb, N[b], ' even', L.length - wa - wb, ' finished', L.filter(r => r.over).length + '/' + L.length, ' avg min', (L.reduce((s, r) => s + r.min, 0) / L.length).toFixed(1)); }
  console.log('win rate', N.map((x, i) => x + ' ' + Math.round(100 * tot[i] / (cnt[i] || 1)) + '%').join(', '));
})();
