/* Saltfront - computer commander. Plays by the same costs and build rules as the player; difficulty changes income and tempo. */
(function () {
  const M = SF.math;
  const TK = SF.TICK, B = SF.B, U = SF.U;
    /* an outlying Anchor that still lacks its own press */
  function outpost(S, o) { return S.blds.find(b => b.o === o.id && B[b.type].role === 'anchor' && !(o.ai.skip || []).includes(b.id) && !S.blds.some(q => q.o === o.id && B[q.type].role === 'press' && M.hyp(q.cx - b.cx, q.cy - b.cy) < 11)); }
  /* where to send a Founder: back home if the main Anchor is gone, otherwise beside an unclaimed bloom field */
  function site(S, o) {
    const mineA = S.blds.filter(b => b.o === o.id && B[b.type].role === 'anchor'), N = S.N, near = (cx, cy, r0, r1) => { let best = null, bd = 1e9; for (let y = Math.max(1, cy - r1 | 0); y < Math.min(N - 4, cy + r1); y++) for (let x = Math.max(1, cx - r1 | 0); x < Math.min(N - 4, cx + r1); x++) { const d = M.hyp(x + 1.5 - cx, y + 1.5 - cy); if (d < r0 || d >= bd || d > r1) continue; let ok = !S.obstacle(o.id, S.kind(o.id, 'anchor'), x, y); for (let j = y - 1; ok && j < y + 4; j++) for (let i = x - 1; i < x + 4; i++) if (S.occ[S.tileOf(i, j)]) { ok = false; break; } if (ok) { bd = d; best = [x, y]; } } return best; };
    if (!mineA.length) return near(o.home[0], o.home[1], 0, 14);
    let f = -1, fd = 1e9; for (let i = 0; i < N * N; i += 3) if (S.bloomMax[i] > 0) { const x = i % N, y = i / N | 0; if (S.blds.some(b => M.hyp(b.cx - x, b.cy - y) < (b.o === o.id ? 12 : 15))) continue; const d = M.hyp(x - o.home[0], y - o.home[1]); if (d < fd) { fd = d; f = i; } }
    return f < 0 ? null : near(f % N, f / N | 0, 4, 9);
  }
  function spot(S, o, type, at) {
    const d = B[type], bs = S.blds.filter(b => b.o === o.id && !B[b.type].turret); if (!bs.length) return null;
    const H = at || o.home, C = S.N / 2, tur = d.turret; let best = null, bd = 1e9;
    for (let y = Math.max(1, H[1] - 15); y < Math.min(S.N, H[1] + 16); y++) for (let x = Math.max(1, H[0] - 15); x < Math.min(S.N, H[0] + 16); x++) {
      const cx = x + d.w / 2, cy = y + d.h / 2; let s = M.hyp(cx - H[0], cy - H[1]);
      if (tur) s = Math.abs(s - 7) * 1.2 + M.hyp(cx - C, cy - C) * 0.5; else if (d.role === 'press') { let n = 99; for (let i = 0; i < S.bloom.length; i++) if (S.bloomMax[i]) n = Math.min(n, M.hyp(i % S.N - cx, ((i / S.N) | 0) - cy)); s = s * 0.4 + n; }
      s += S.rand() * 1.2; if (s >= bd) continue;
      let ok = true; const g = tur ? 0 : 1; /* keep lanes open between structures */
      for (let j = y - g; ok && j < y + d.h + g; j++) for (let i = x - g; i < x + d.w + g; i++) if (S.occ[S.tileOf(i, j)]) { ok = false; break; }
      if (!ok || !S.canPlace(o.id, type, x, y)) continue; bd = s; best = [x, y];
    }
    return best;
  }
  /* what each character builds once the base stands: [role, up to how many, from which second, save up for it]; the first line that applies is next */
  const PLAN = {
    even: (easy, hard) => [['thorn', 1, 150], ['press', 2, 200, 1], ['loft', 1, easy ? 480 : 300, 1], ['thorn', easy ? 2 : 3, 360], ['lance', easy ? 1 : hard ? 4 : 2, 0], ['coil', hard ? 2 : 1, 0], ['dock', easy ? 1 : 2, 600], ['press', hard ? 3 : 2, 700], ['mortar', easy ? 1 : hard ? 3 : 2, 420], ['muster', 2, 500], ['silo', easy ? 0 : 1, 1150]],
    rush: (easy, hard) => [['muster', 2, easy ? 260 : 140], ['press', 2, 220, 1], ['thorn', 1, 320], ['dock', easy ? 1 : 2, 380], ['loft', 1, easy ? 560 : 420, 1], ['press', hard ? 3 : 2, 800], ['lance', hard ? 2 : 1, 700], ['thorn', 2, 800], ['silo', hard ? 1 : 0, 1400]],
    fort: (easy, hard) => [['thorn', easy ? 1 : 3, 50, 1], ['press', 2, 190, 1], ['thorn', easy ? 3 : 5, 230], ['loft', 1, easy ? 420 : 290, 1], ['lance', easy ? 1 : hard ? 4 : 3, 0, 1], ['mortar', easy ? 1 : 2, 300], ['coil', easy ? 1 : 2, 0], ['thorn', easy ? 4 : hard ? 8 : 6, 480], ['press', easy ? 2 : 3, 600, 1], ['lance', easy ? 2 : hard ? 7 : 5, 700], ['mortar', easy ? 2 : hard ? 5 : 4, 760], ['coil', hard ? 4 : 2, 800], ['silo', easy ? 0 : 1, hard ? 880 : 1060, 1], ['dock', easy ? 1 : 2, 900]],
    trade: (easy, hard) => [['press', 2, 60, 1], ['thorn', 1, 170], ['press', easy ? 2 : 3, 220, 1], ['thorn', 2, 330], ['loft', 1, easy ? 520 : 400, 1], ['press', easy ? 3 : 4, 500, 1], ['dock', 2, 540, 1], ['lance', easy ? 1 : hard ? 4 : 2, 600], ['muster', 2, 640], ['mortar', easy ? 1 : 2, 700], ['coil', 1, 700], ['silo', easy ? 0 : 1, hard ? 800 : 980, 1], ['dock', easy ? 2 : 3, 900]],
    raid: (easy, hard) => [['press', 2, 190, 1], ['dock', easy ? 1 : 2, 300], ['thorn', 1, 200], ['loft', 1, easy ? 480 : 310, 1], ['thorn', easy ? 2 : 3, 420], ['lance', easy ? 1 : hard ? 3 : 2, 450], ['press', hard ? 3 : 2, 650], ['muster', 2, 560], ['mortar', 1, 700], ['silo', hard ? 1 : 0, 1400]]
  };
  SF.think = function (S, o) {
    const D = SF.DIFF[S.diff], ai = o.ai, st = SF.STYLE[ai.style] || SF.STYLE.even; if (S.tick < ai.next) return; ai.next = S.tick + Math.round(D.think * TK * (0.8 + S.rand() * 0.4));
    const sec = S.tick / TK, c = {}, id = o.id; for (const b of S.blds) if (b.o === id) { const R = B[b.type].role; c[R] = (c[R] || 0) + 1; if (b.hp < b.max * 0.7 && o.credits > 500) b.repair = true; } const n = t => c[t] || 0;
    if (o.ready) { const op = B[o.ready].role === 'press' && outpost(S, o), p = (op && spot(S, o, o.ready, [op.cx, op.cy])) || spot(S, o, o.ready); if (op && (!p || M.hyp(p[0] - op.cx, p[1] - op.cy) > 11)) (ai.skip = ai.skip || []).push(op.id); if (p) S.place(id, p[0], p[1]); else S.cancel(id, o.ready); }
    const fnd = S.units.find(u => u.o === id && U[u.type].founds); if (fnd && fnd.ord.k === 'idle') { const p = site(S, o); if (p) S.found(fnd, p[0], p[1]); }
    const pw = S.power(id, true), mine = S.units.filter(u => u.o === id), rakers = mine.filter(u => U[u.type].cargo).length + o.q.v.filter(q => U[q.t].cargo).length, easy = S.diff === 'easy', hard = S.diff === 'hard';
    const army = mine.filter(u => !U[u.type].cargo && !U[u.type].founds && !U[u.type].spy), cap = Math.min(D.army * st.army, 8 + (Math.min(sec, 600) * st.early + Math.max(0, sec - 600) * st.late) / (easy ? 32 : hard ? 9 : 16));
    /* army size counts heads and value half and half, so neither many light units nor few heavy ones are favoured */
    const pts = u => 0.5 + U[u.type].cost / 860, worth = L => L.reduce((s, u) => s + pts(u), 0), force = worth(army);
    let want = null, save = false, dream = false;
    if (!n('windmast') || pw.sup - pw.use < 30 || (S.sky && n('loft') && (hard || ai.style === 'fort') && pw.sup * 0.6 < pw.use)) want = 'windmast'; else if (!n('press')) { want = 'press'; save = true; } else if (!n('muster')) want = 'muster'; else if (!n('dock')) { want = 'dock'; save = true; }
    else if (n('anchor') && outpost(S, o)) { want = 'press'; save = true; }
    else for (const [r, k, at, s] of PLAN[ai.style || 'even'](easy, hard)) { const t = SF.kind(o.f, r); if (k && t && n(r) < k && sec > at && !S.unlocked(id, t)) { if (r === 'silo' && o.credits < B[t].cost) { dream = true; continue; } /* too dear to wait for: everything else goes on */ want = r; save = !!s; break; } }
    want = want && SF.kind(o.f, want); const raker = SF.kind(o.f, 'raker'), fndr = SF.kind(o.f, 'founder');
    if (want && !o.ready && !o.q.b.length) S.enqueue(id, want);
    const needF = n('dock') && !fnd && !o.q.v.some(q => U[q.t].founds) && (!n('anchor') || ((!easy || ai.style === 'trade') && ai.style !== 'rush' && n('anchor') < 2 && n('press') >= 2 && sec > (hard ? 420 : 600) * (ai.style === 'trade' ? 0.7 : ai.style === 'fort' ? 1.4 : 1) && !ai.tried && site(S, o)));
    if (needF && !S.enqueue(id, fndr) && n('anchor')) ai.tried = 1; /* one expansion per match */
    const hold = needF && (!n('anchor') || mine.length > 14) ? U[fndr].cost : save && !o.q.b.length && !o.ready ? B[want].cost : dream && force > cap * 0.75 ? 5000 : 0;
    /* weighted choice from the faction's unlocked units, leaning towards weapons that can reach the aircraft rivals field */
    let foe = 0, sky = 0; for (const u of S.units) if (u.o !== id && U[u.type].wpn) { foe += U[u.type].cost; if (U[u.type].fly) sky += U[u.type].cost; } const air = foe ? sky / foe : 0;
    const choose = cat => { const L = []; let sum = 0; for (const t in U) { const d = U[t]; if (d.f !== o.f || d.cat !== cat || !d.pick || S.unlocked(id, t) || (d.heal && mine.filter(u => u.type === t).length > 2)) continue; const w = d.pick * (ai.style === 'raid' ? d.speed * d.speed / 5 : ai.style === 'fort' && d.job === 'siege' ? 2 : 1) * (d.wpn && d.wpn.kind === 'flak' ? 0.5 + 5 * air : d.wpn && d.wpn.air ? 1 + 2.5 * air * SF.MUL[d.wpn.kind].air : 1 - 0.6 * air); L.push([t, w]); sum += w; } let x = S.rand() * sum; for (const [t, w] of L) { x -= w; if (x <= 0) return t; } return L.length ? L[L.length - 1][0] : null; };
    if (n('dock') && n('press') && rakers < Math.min(st.haul * 3, n('press') * st.haul) && !o.q.v.length) S.enqueue(id, raker);
    else if (n('dock') && o.q.v.length < 2 && force < cap && mine.length < SF.UNIT_CAP - 6) { const t = choose('v'); if (t && o.credits >= hold + U[t].cost) S.enqueue(id, t); }
    const keen = !n('dock') || force < 6 || S.rand() < (SF.FACTIONS[o.f].foot || 1);
    if (keen && n('muster') && o.q.i.length < 2 && force < cap && mine.length < SF.UNIT_CAP - 6) { const t = choose('i'); if (t && o.credits >= hold + U[t].cost && mine.length < SF.UNIT_CAP - 12) S.enqueue(id, t); }
    /* now and then a spy goes for a structure that nobody watches */
    if (!easy && sec > 540 && n('muster') && n('loft')) {
      const ty = SF.kind(o.f, 'spy') || Object.keys(U).find(t => U[t].spy && U[t].f === o.f), spy = mine.find(u => u.type === ty);
      if (!spy && S.tick > (ai.spy || 0) && !o.q.i.some(q => q.t === ty) && o.credits >= hold + U[ty].cost && !S.enqueue(id, ty)) ai.spy = S.tick + (hard ? 150 : 240) * TK;
      if (spy && spy.ord.k === 'idle' && S.nest && S.wild.some(u => u.type === 'dragon') && S.rand() < (hard ? 0.4 : 0.2)) { S.setMove(spy, 'nest', S.nest.x, S.nest.y); spy.ord.t = 0; } /* or for the dragon */
      else if (spy && spy.ord.k === 'idle') { let best = null, bs = 1e9; for (const b of S.blds) { if (b.o === id || b.inf || B[b.type].turret) continue; let s = S.rand() * 5 + (({ silo: -2, dock: 0, press: 0.5, loft: 1, muster: 1 })[B[b.type].role] || 3); for (const e of S.units) if (e.o === b.o && U[e.type].wpn && M.hyp(e.x - b.cx, e.y - b.cy) < 4) s += 1; for (const e of S.blds) if (e.o === b.o && B[e.type].wpn && M.hyp(e.cx - b.cx, e.cy - b.cy) < 4.5) s += 2.5; if (s < bs) { bs = s; best = b; } } if (best) S.order([spy], 'attack', 0, 0, best.id); }
    }
    /* spare salt goes into higher levels, the special power into a fight */
    const builder = ai.style === 'fort' || ai.style === 'trade'; if ((!easy || builder) && sec > (builder ? 320 : 420) && o.credits > hold + (builder ? 1700 : 2600) && !S.blds.some(b => b.o === id && b.up)) { const L = S.blds.filter(b => b.o === id && (b.lv || 0) < (hard ? 2 : 1)), rk = b => ({ press: 0, dock: 1, thorn: 2, lance: 2, mortar: 2, coil: 2, loft: 3, windmast: 4, muster: 4, anchor: 5, silo: 6 })[B[b.type].role] + (b.lv || 0) * 3 - (ai.style === 'fort' && B[b.type].turret ? 3 : 0); L.sort((a, b) => rk(a) - rk(b) || a.id - b.id); if (L.length) S.upgrade(L[0]); }
    if (!S.powerCheck(id) && (!easy || sec > 600)) {
      const P = SF.POWER[o.f], sum = (x, y, own) => { let v = 0; for (const e of S.units) if ((e.o === id) === own && M.hyp(e.x - x, e.y - y) < P.r) v += U[e.type].cost; for (const b of S.blds) if ((b.o === id) === own && M.hyp(b.cx - x, b.cy - y) < P.r) v += (B[b.type].cost || 2000) * (own ? 0.4 : 0.7); return v; };
      let best = null, bv = P.k === 'shield' ? 1100 : 1500; const near = (x, y) => S.units.some(u => u.o === id && M.hyp(u.x - x, u.y - y) < 14) || S.blds.some(b => b.o === id && M.hyp(b.cx - x, b.cy - y) < 14), try1 = (x, y, own) => { const v = sum(x, y, own); if (v > bv) { bv = v; best = [x, y]; } };
      if (P.k === 'shield') { for (const e of mine) if (S.tick - e.hit < 40) try1(e.x, e.y, true); for (const b of S.blds) if (b.o === id && S.tick - b.hit < 40) try1(b.cx, b.cy, true); }
      else { for (const e of S.units) if (e.o !== id && e.ord.k !== 'move' && near(e.x, e.y)) try1(e.x, e.y, false); for (const b of S.blds) if (b.o !== id && near(b.cx, b.cy)) try1(b.cx, b.cy, false); }
      if (best) S.unleash(id, best[0], best[1]); }
    /* the missile goes where it hurts most, and never near its own troops */
    { const m = S.silo(id); if (m && m.load >= 1) { const R = SF.NUKE.r; let best = null, bv = 2400; for (const c of S.blds) { if (c.o === id) continue; let v = 0; for (const b of S.blds) { const d = M.hyp(b.cx - c.cx, b.cy - c.cy); if (d < R) v += (B[b.type].cost || 2500) * (b.o === id ? -3 : 1); } for (const u of S.units) { const d = M.hyp(u.x - c.cx, u.y - c.cy); if (d < R) v += U[u.type].cost * (u.o === id ? -1.5 : 0.6); } if (v > bv) { bv = v; best = c; } } if (best) S.launch(id, best.cx, best.cy); } }
    /* army */
    for (const ch of S.chests) { if (ch.go > S.tick) continue; let b = null, bd = 9; for (const u of army) { if (u.wave) continue; const d = M.hyp(u.x - ch.x, u.y - ch.y); if (d < bd) { bd = d; b = u; } } if (b) { S.order([b], 'move', ch.x, ch.y); ch.go = S.tick + 20 * TK; } }
    const home = army.filter(u => !u.wave), idle = home.filter(u => u.ord.k === 'idle' && !u.tid);
    if (o.alert && S.tick - o.alert.t < 3 * TK) { const d = home.filter(u => u.ord.k === 'idle'); if (d.length) S.order(d, 'amove', o.alert.x, o.alert.y); }
    else { const C = S.N / 2, rx = o.home[0] + (C - o.home[0]) * st.front, ry = o.home[1] + (C - o.home[1]) * st.front, far = idle.filter(u => M.hyp(u.x - rx, u.y - ry) > 9); if (far.length) S.order(far, 'amove', rx, ry); }
    const need = Math.min(D.maxWave * st.maxWave, D.wave * st.wave + ai.wave * st.step);
    if (sec > D.first * st.first && worth(home) >= Math.min(need + 2 + st.keep, cap - 1)) { ai.wave++; let v = 0; const fast = u => ai.style === 'raid' ? -U[u.type].speed : 0, go = Math.min(need, worth(home) - st.keep); for (const u of home.sort((a, b) => fast(a) - fast(b) || a.id - b.id)) { if (v >= go) break; v += pts(u); u.wave = 1; } ai.target = -1; }
    const w = army.filter(u => u.wave && u.ord.k === 'idle' && !u.tid);
    if (w.length) { const t = S.owners[ai.target]; if (!t || !t.alive) { const f = S.owners.filter(x => x.alive && x.id !== id); if (ai.style === 'rush') f.sort((a, b) => M.hyp(a.home[0] - o.home[0], a.home[1] - o.home[1]) - M.hyp(b.home[0] - o.home[0], b.home[1] - o.home[1]) || a.id - b.id); /* the aggressor picks on its neighbour */ ai.target = f.length ? f[ai.style === 'rush' ? 0 : S.rand() * f.length | 0].id : -1; }
      let best = null, bd = 1e9; if (ai.style === 'raid') for (const e of S.units) if (e.o === ai.target && U[e.type].cargo) { const L = M.hyp(e.x - w[0].x, e.y - w[0].y); if (L < bd) { bd = L; best = [e.x, e.y]; } } /* harvesters first, then whatever is left */
      if (!best) for (const b of S.blds) if (b.o === ai.target) { const L = M.hyp(b.cx - w[0].x, b.cy - w[0].y); if (L < bd) { bd = L; best = [b.cx, b.cy]; } } if (best) S.order(w, 'amove', best[0], best[1]); }
  };
})();
