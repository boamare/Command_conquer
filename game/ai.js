/* Saltfront - computer commander. Plays by the same costs and build rules as the player; difficulty changes income and tempo. */
(function () {
  const TK = SF.TICK, B = SF.B, U = SF.U;
    /* an outlying Anchor that still lacks its own press */
  function outpost(S, o) { return S.blds.find(b => b.o === o.id && b.type === 'anchor' && !(o.ai.skip || []).includes(b.id) && !S.blds.some(q => q.o === o.id && q.type === 'press' && Math.hypot(q.cx - b.cx, q.cy - b.cy) < 11)); }
  /* where to send a Founder: back home if the main Anchor is gone, otherwise beside an unclaimed bloom field */
  function site(S, o) {
    const mineA = S.blds.filter(b => b.o === o.id && b.type === 'anchor'), N = S.N, near = (cx, cy, r0, r1) => { let best = null, bd = 1e9; for (let y = Math.max(1, cy - r1 | 0); y < Math.min(N - 4, cy + r1); y++) for (let x = Math.max(1, cx - r1 | 0); x < Math.min(N - 4, cx + r1); x++) { const d = Math.hypot(x + 1.5 - cx, y + 1.5 - cy); if (d < r0 || d >= bd || d > r1) continue; let ok = !S.obstacle(o.id, 'anchor', x, y); for (let j = y - 1; ok && j < y + 4; j++) for (let i = x - 1; i < x + 4; i++) if (S.occ[S.tileOf(i, j)]) { ok = false; break; } if (ok) { bd = d; best = [x, y]; } } return best; };
    if (!mineA.length) return near(o.home[0], o.home[1], 0, 14);
    let f = -1, fd = 1e9; for (let i = 0; i < N * N; i += 3) if (S.bloomMax[i] > 0) { const x = i % N, y = i / N | 0; if (S.blds.some(b => Math.hypot(b.cx - x, b.cy - y) < (b.o === o.id ? 12 : 15))) continue; const d = Math.hypot(x - o.home[0], y - o.home[1]); if (d < fd) { fd = d; f = i; } }
    return f < 0 ? null : near(f % N, f / N | 0, 4, 9);
  }
  function spot(S, o, type, at) {
    const d = B[type], bs = S.blds.filter(b => b.o === o.id && !B[b.type].turret); if (!bs.length) return null;
    const H = at || o.home, C = S.N / 2, tur = d.turret; let best = null, bd = 1e9;
    for (let y = Math.max(1, H[1] - 15); y < Math.min(S.N, H[1] + 16); y++) for (let x = Math.max(1, H[0] - 15); x < Math.min(S.N, H[0] + 16); x++) {
      const cx = x + d.w / 2, cy = y + d.h / 2; let s = Math.hypot(cx - H[0], cy - H[1]);
      if (tur) s = Math.abs(s - 7) * 1.2 + Math.hypot(cx - C, cy - C) * 0.5; else if (type === 'press') { let n = 99; for (let i = 0; i < S.bloom.length; i++) if (S.bloomMax[i]) n = Math.min(n, Math.hypot(i % S.N - cx, ((i / S.N) | 0) - cy)); s = s * 0.4 + n; }
      s += Math.random() * 1.2; if (s >= bd) continue;
      let ok = true; const g = tur ? 0 : 1; /* keep lanes open between structures */
      for (let j = y - g; ok && j < y + d.h + g; j++) for (let i = x - g; i < x + d.w + g; i++) if (S.occ[S.tileOf(i, j)]) { ok = false; break; }
      if (!ok || !S.canPlace(o.id, type, x, y)) continue; bd = s; best = [x, y];
    }
    return best;
  }
  SF.think = function (S, o) {
    const D = SF.DIFF[S.diff], ai = o.ai; if (S.tick < ai.next) return; ai.next = S.tick + Math.round(D.think * TK * (0.8 + Math.random() * 0.4));
    const sec = S.tick / TK, c = {}, id = o.id; for (const b of S.blds) if (b.o === id) { c[b.type] = (c[b.type] || 0) + 1; if (b.hp < b.max * 0.7 && o.credits > 500) b.repair = true; } const n = t => c[t] || 0;
    if (o.ready) { const op = o.ready === 'press' && outpost(S, o), p = (op && spot(S, o, 'press', [op.cx, op.cy])) || spot(S, o, o.ready); if (op && (!p || Math.hypot(p[0] - op.cx, p[1] - op.cy) > 11)) (ai.skip = ai.skip || []).push(op.id); if (p) S.place(id, p[0], p[1]); else S.cancel(id, o.ready); }
    const fnd = S.units.find(u => u.o === id && u.type === 'founder'); if (fnd && fnd.ord.k === 'idle') { const p = site(S, o); if (p) S.found(fnd, p[0], p[1]); }
    const pw = S.power(id), mine = S.units.filter(u => u.o === id), rakers = mine.filter(u => u.type === 'raker').length + o.q.v.filter(q => q.t === 'raker').length, easy = S.diff === 'easy', hard = S.diff === 'hard';
    const army = mine.filter(u => !U[u.type].cargo && !U[u.type].founds), cap = Math.min(D.army, 8 + sec / (easy ? 32 : hard ? 9 : 16));
    let want = null, save = false;
    if (!n('windmast') || pw.sup - pw.use < 30) want = 'windmast'; else if (!n('press')) { want = 'press'; save = true; } else if (!n('muster')) want = 'muster'; else if (!n('dock')) { want = 'dock'; save = true; }
    else if (n('anchor') && outpost(S, o)) { want = 'press'; save = true; }
    else if (n('thorn') < 1 && sec > 150) want = 'thorn'; else if (n('press') < 2 && sec > 200) { want = 'press'; save = true; } else if (!n('loft') && sec > (easy ? 480 : 300)) { want = 'loft'; save = true; }
    else if (n('thorn') < (easy ? 2 : 3) && sec > 360) want = 'thorn'; else if (n('loft') && n('lance') < (easy ? 1 : hard ? 4 : 2)) want = 'lance'; else if (n('dock') < 2 && sec > 600 && !easy) want = 'dock'; else if (n('press') < 3 && sec > 700 && hard) want = 'press'; else if (n('muster') < 2 && sec > 500) want = 'muster';
    if (want && !o.ready && !o.q.b.length) S.enqueue(id, want);
    const needF = n('dock') && !fnd && !o.q.v.some(q => q.t === 'founder') && (!n('anchor') || (!easy && n('anchor') < 2 && n('press') >= 2 && sec > (hard ? 420 : 600) && !ai.tried && site(S, o)));
    if (needF && !S.enqueue(id, 'founder') && n('anchor')) ai.tried = 1; /* one expansion per match */
    const hold = needF && (!n('anchor') || mine.length > 14) ? U.founder.cost : save && !o.q.b.length && !o.ready ? B[want].cost : 0;
    if (n('dock') && n('press') && rakers < Math.min(6, n('press') * 2) && !o.q.v.length) S.enqueue(id, 'raker');
    else if (n('dock') && o.q.v.length < 2 && army.length < cap) { const pool = ['bulwark', 'bulwark', 'skiff']; if (n('loft')) pool.push('bulwark', 'cairn', 'kite', 'leviathan'); const t = pool[Math.random() * pool.length | 0]; if (o.credits >= hold + U[t].cost) S.enqueue(id, t); }
    if (n('muster') && o.q.i.length < 2 && army.length < cap) { const pool = ['picket', 'picket', 'harpooner']; if (n('dock')) pool.push('longeye', 'breaker'); if (n('loft') && mine.filter(u => u.type === 'mender').length < 3) pool.push('mender'); const t = pool[Math.random() * pool.length | 0]; if (o.credits >= hold + U[t].cost && mine.length < SF.UNIT_CAP - 12) S.enqueue(id, t); }
    /* army */
    const home = army.filter(u => !u.wave), idle = home.filter(u => u.ord.k === 'idle' && !u.tid);
    if (o.alert && S.tick - o.alert.t < 3 * TK) { const d = home.filter(u => u.ord.k === 'idle'); if (d.length) S.order(d, 'amove', o.alert.x, o.alert.y); }
    else { const C = S.N / 2, rx = o.home[0] + (C - o.home[0]) * 0.3, ry = o.home[1] + (C - o.home[1]) * 0.3, far = idle.filter(u => Math.hypot(u.x - rx, u.y - ry) > 6); if (far.length) S.order(far, 'amove', rx, ry); }
    const need = Math.min(D.maxWave, D.wave + ai.wave * 3);
    if (sec > D.first && home.length >= Math.min(need + 2, cap - 1)) { ai.wave++; home.sort((a, b) => a.id - b.id).slice(0, need).forEach(u => { u.wave = 1; }); ai.target = -1; }
    const w = army.filter(u => u.wave && u.ord.k === 'idle' && !u.tid);
    if (w.length) { const t = S.owners[ai.target]; if (!t || !t.alive) { const f = S.owners.filter(x => x.alive && x.id !== id); ai.target = f.length ? f[Math.random() * f.length | 0].id : -1; }
      let best = null, bd = 1e9; for (const b of S.blds) if (b.o === ai.target) { const L = Math.hypot(b.cx - w[0].x, b.cy - w[0].y); if (L < bd) { bd = L; best = b; } } if (best) S.order(w, 'amove', best.cx, best.cy); }
  };
})();
