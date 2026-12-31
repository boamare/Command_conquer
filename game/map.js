/* Saltfront - map generator. Terrain numbers are explained at SF.LANDS in data.js. */
(function () {
  const M = SF.math;
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  SF.rng = rng;
  SF.noise = function (seed) {
    const r = rng(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
    const g = (x, y) => P[((x & 63) + (y & 63) * 64)], s = t => t * t * (3 - 2 * t);
    return function (x, y) { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), v = s(y - Y);
      return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; };
  };
  SF.makeMap = function (N, seed, land) {
    land = land | 0;
    const H = N / 2, r = rng(seed), n1 = SF.noise(seed + 1), n2 = SF.noise(seed + 2), n3 = SF.noise(seed + 3);
    const q = new Uint8Array(H * H), bl = new Float32Array(H * H), base = 8;
    const fb = (n, x, y, f) => n(x * f, y * f) * 0.7 + n(x * f * 2.3 + 9, y * f * 2.3 + 5) * 0.3;
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
      let t = fb(n3, x, y, 0.16) > 0.56 ? 1 : 0;
      const d = M.hyp(x - base, y - base);
      if (d > 8.5) { if (fb(n1, x, y, 0.17) > [0.66, 0.68, 0.66, 9][land]) t = 2; else if (fb(n2, x, y, 0.13) > [0.68, 0.76, 0.67, 0.7][land] && (land !== 3 || ((x - 1) % 7 && (y - 1) % 7))) t = 3; }
      if (x < 1 || y < 1) t = 2;
      q[y * H + x] = t;
    }
    const clear = (cx, cy, rad) => { for (let y = Math.max(1, Math.floor(cy - rad)); y <= Math.min(H - 1, cy + rad); y++) for (let x = Math.max(1, Math.floor(cx - rad)); x <= Math.min(H - 1, cx + rad); x++) if (M.hyp(x - cx, y - cy) <= rad && q[y * H + x] > 1) q[y * H + x] = 1; };
    /* city blocks on a street grid */
    if (land === 3) for (let by = 1; by < H; by += 7) for (let bx = 1; bx < H; bx += 7) { const w = 3 + Math.floor(r() * 2.6), h = 3 + Math.floor(r() * 2.6), k = r(); if (k > 0.88) continue; for (let y = by + 1; y < Math.min(H, by + 1 + h); y++) for (let x = bx + 1; x < Math.min(H, bx + 1 + w); x++) if (M.hyp(x - base, y - base) > 9 && (r() > 0.05 || q[y * H + x] === 3)) q[y * H + x] = 2; }
    /* river (Frostlands) or rock wall (Ember Fields) in an arc around every base, open only at a few crossings */
    const arc = land === 1 || land === 2 ? 13.6 + (H - 24) * 0.36 : 0, half = land === 1 ? 1.15 : 1.05, gaps = [];
    if (arc) { for (const a of [-0.2 + r() * 0.4, 0.785, 1.57 - 0.2 + r() * 0.4]) gaps.push([base + M.cos(a) * arc, base + M.sin(a) * arc, a]); }
    /* winding trails guarantee every corner connects */
    const trail = (x0, y0, x1, y1) => { if (land === 3) return; /* streets do that job */ const bend = (r() - 0.5) * H * 0.5, len = M.hyp(x1 - x0, y1 - y0), k = Math.ceil(len * 2);
      for (let i = 0; i <= k; i++) { const t = i / k, b = M.sin(t * Math.PI) * bend; clear(x0 + (x1 - x0) * t - (y1 - y0) / len * b, y0 + (y1 - y0) * t + (x1 - x0) / len * b, 1.7); } };
    trail(base, base, H - 1, 6 + r() * (H - 10)); trail(base, base, 6 + r() * (H - 10), H - 1); trail(base, base, H - 1, H - 1);
    for (const [x, y] of gaps) { trail(base, base, x, y); trail(x, y, H - 1, H - 1); }
    const field = (cx, cy, rad, amt) => { clear(cx, cy, rad + 0.5); for (let y = 1; y < H; y++) for (let x = 1; x < H; x++) { const d = M.hyp(x - cx, y - cy); if (d <= rad - 0.7 + r() * 0.9 && q[y * H + x] < 2) bl[y * H + x] = Math.round(amt * (1.15 - d / rad * 0.5)); } };
    const a = r() * 0.5 + 0.55; field(base + M.cos(a) * 9, base + M.sin(a) * 9, 3.2, 420);
    const fields = [[base + M.cos(a) * 9, base + M.sin(a) * 9]], want = N <= 48 ? 2 : N <= 64 ? 4 : 6;
    for (let i = 0; i < 400 && fields.length <= want; i++) { const x = 3 + r() * (H - 5), y = 3 + r() * (H - 5);
      const tight = i > 200; /* small maps with a river or wall: accept closer fields rather than too few */ if (M.hyp(x - base, y - base) < (tight ? 10 : 11) || (arc && Math.abs(M.hyp(x - base, y - base) - arc) < (tight ? 1.9 : 2.6)) || fields.some(f => M.hyp(f[0] - x, f[1] - y) < (tight ? 6.2 : 8))) continue; fields.push([x, y]); field(x, y, 2 + r() * 1.4, 520); }
    /* a few goldbloom fields on the mirror lines, equally far from the bases they lie between */
    const gd = new Uint8Array(H * H), rich = (cx, cy, rad) => { trail(base, base, cx, cy); clear(cx, cy, rad + 1); for (let y = 1; y < H; y++) for (let x = 1; x < H; x++) if (M.hyp(x - cx, y - cy) <= rad) { gd[y * H + x] = 1; bl[y * H + x] = 560; } };
    rich(H - 0.5, H - 0.5, 2.6); if (N > 48) rich(H - 0.5, 4 + Math.floor(r() * 4), 2); if (N > 64) rich(4 + Math.floor(r() * 4), H - 0.5, 2);
    /* hills: a plateau ringed by cliffs, with two ramps */
    const hills = []; if (land !== 3) for (let i = 0; i < 300 && hills.length < (N > 48 ? 2 : 1); i++) { const x = 5 + Math.floor(r() * (H - 8)), y = 5 + Math.floor(r() * (H - 8)), d = M.hyp(x - base, y - base);
      if (d < 11 || (arc && Math.abs(d - arc) < 5.2) || fields.some(f => M.hyp(f[0] - x, f[1] - y) < 6) || hills.some(f => M.hyp(f[0] - x, f[1] - y) < 9)) continue; let ok = 1; for (let k = 0; k < H * H; k++) if (gd[k] && M.hyp(k % H - x, (k / H | 0) - y) < 5) { ok = 0; break; } if (!ok) continue; hills.push([x, y]);
      clear(x, y, 4.7); const a = r() * 3.14159, ax = M.cos(a), ay = M.sin(a); for (let v = Math.max(1, y - 4); v <= Math.min(H - 1, y + 4); v++) for (let u = Math.max(1, x - 4); u <= Math.min(H - 1, x + 4); u++) { const e = M.hyp(u - x, v - y), ramp = Math.abs((u - x) * ay - (v - y) * ax) < 1.1; if (e <= 3.5) { q[v * H + u] = e <= 2.4 || ramp ? 4 : 2; bl[v * H + u] = 0; } } }
    /* the arc goes in last, so nothing but its crossings opens it */
    if (arc) for (let y = 1; y < H; y++) for (let x = 1; x < H; x++) { const d = M.hyp(x - base, y - base) - arc + (n3(x * 0.3, y * 0.3) - 0.5) * 1.6; if (Math.abs(d) > half) continue; const g = gaps.some(([gx, gy, a]) => (a > 1.2 ? Math.abs(x - gx) : Math.abs(y - gy)) < 1.6 && M.hyp(x - gx, y - gy) < 5); if (land === 1) { q[y * H + x] = g ? 5 : 3; bl[y * H + x] = 0; } else if (!g) { q[y * H + x] = 2; bl[y * H + x] = 0; } else if (q[y * H + x] > 1) q[y * H + x] = 1; }
    const ter = new Uint8Array(N * N), bloom = new Float32Array(N * N), gold = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x < H ? x : N - 1 - x, Y = y < H ? y : N - 1 - y; ter[y * N + x] = q[Y * H + X]; bloom[y * N + x] = bl[Y * H + X]; gold[y * N + x] = gd[Y * H + X]; }
    /* fill pockets that cannot be reached */
    const seen = new Uint8Array(N * N), st = [base * N + base]; seen[st[0]] = 1;
    while (st.length) { const i = st.pop(); for (const d of [1, -1, N, -N]) { const j = i + d; if (j >= 0 && j < N * N && !seen[j] && !SF.solid(ter[j])) { seen[j] = 1; st.push(j); } } }
    for (let i = 0; i < N * N; i++) if (!seen[i] && !SF.solid(ter[i])) { ter[i] = 2; bloom[i] = 0; gold[i] = 0; }
    const f = N - 1 - base;
    /* hidden treasure: one chest per corner of the map (two on large maps), off the beaten track and never close to a base */
    const chests = [], nk = N > 64 ? 2 : 1;
    for (let q = 0; q < 4; q++) for (let k = 0; k < nk; k++) { let best = null, bs = -1; for (let i = 0; i < 60; i++) { const X = 2 + Math.floor(r() * (H - 2)), Y = 2 + Math.floor(r() * (H - 2)), d = M.hyp(X - base, Y - base), x = q & 1 ? N - 1 - X : X, y = q & 2 ? N - 1 - Y : Y, j = y * N + x;
      if (d < H * 0.42 || ter[j] > 1 || bloom[j] > 0 || chests.some(c => M.hyp(c.x - x, c.y - y) < 7)) continue; let w = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = x + a, v = y + b; if (u >= 0 && v >= 0 && u < N && v < N && SF.solid(ter[v * N + u])) w++; } w = Math.min(w, 9) + r() * 3; if (w > bs) { bs = w; best = { x: x + 0.5, y: y + 0.5 }; } } if (best) chests.push(best); }
    /* what earlier wars left: burnt-out houses (two by two tiles) and vehicles (one tile), the same in every corner. They stand clear of
       everything solid by two tiles, in a pinch by one, so they never close a passage, and away from bases, bloom and treasure. */
    const wrecks = [], cars = N <= 48 ? 3 : N <= 64 ? 5 : 7, homes = N <= 48 ? 1 : N <= 64 ? 2 : 3;
    for (const [w, want] of [[2, homes], [1, cars]]) for (let i = 0, n = 0; i < 500 && n < want; i++) {
      const X = 3 + Math.floor(r() * (H - 6)), Y = 3 + Math.floor(r() * (H - 6)), gap = i > 250 ? 1 : 2; if (M.hyp(X - base, Y - base) < 9.5 || wrecks.some(k => M.hyp(k.x - X, k.y - Y) < 4.5)) continue;
      let ok = true; for (let y = Y - gap; y < Y + w + gap && ok; y++) for (let x = X - gap; x < X + w + gap; x++) { const t = ter[y * N + x], in1 = x >= X && y >= Y && x < X + w && y < Y + w; if (t > 1 || bloom[y * N + x] > 0 && (in1 || gap === 2)) { ok = false; break; } }
      if (!ok) continue; const S4 = [0, 1, 2, 3].map(q => [q & 1 ? N - X - w : X, q & 2 ? N - Y - w : Y]); if (chests.some(c => S4.some(([x, y]) => M.hyp(c.x - x - w / 2, c.y - y - w / 2) < 3))) continue;
      n++; for (const [x, y] of S4) { wrecks.push({ x, y, w, v: Math.floor(r() * 6), f: r() < 0.6 ? 1 : 0 }); for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) ter[(y + b) * N + x + a] = 6; }
    }
    return { N, land, ter, bloom, gold, chests, wrecks, starts: [[base, f], [f, base], [base, base], [f, f]] };
  };

  /* ---------- a new layout for every seed ----------
     Fairness comes from symmetry alone: whatever one start has nearby, every other start has too. The kind of symmetry, the place of the
     bases, the shape of the land and what lies in the middle all change. Two players can share a map turned by half; more need quarters. */
  const TURN = {
    quarter: N => [(x, y) => [x, y], (x, y) => [N - 1 - x, N - 1 - y], (x, y) => [N - 1 - y, x], (x, y) => [y, N - 1 - x]],
    mirror4: N => [(x, y) => [x, y], (x, y) => [N - 1 - x, N - 1 - y], (x, y) => [N - 1 - x, y], (x, y) => [x, N - 1 - y]],
    half:    N => [(x, y) => [x, y], (x, y) => [N - 1 - x, N - 1 - y]],
    side:    N => [(x, y) => [x, y], (x, y) => [N - 1 - x, y]],
    level:   N => [(x, y) => [x, y], (x, y) => [x, N - 1 - y]],
    slant:   N => [(x, y) => [x, y], (x, y) => [y, x]]
  };
  /* rock and wet: share of the map; f: how coarse the shapes are; pick: how often */
  const SHAPE = {
    range:   { rock: 0.09, wet: 0.05, f: 0.13, pick: 1,   names: ['Range', 'Plain', 'Expanse', 'Flats'] },
    canyons: { rock: 0.27, wet: 0.02, f: 0.09, pick: 1.3, names: ['Canyons', 'Gorge', 'Labyrinth', 'Narrows'] },
    lakes:   { rock: 0.06, wet: 0.23, f: 0.1,  pick: 1.3, names: ['Lakes', 'Causeway', 'Shallows', 'Marsh'] },
    isle:    { rock: 0.1,  wet: 0.05, f: 0.12, pick: 1.1, names: ['Island', 'Lagoon', 'Isle', 'Sound'] },
    crater:  { rock: 0.09, wet: 0.05, f: 0.12, pick: 1.1, names: ['Crater', 'Cauldron', 'Bowl', 'Rim'] },
    river:   { rock: 0.1,  wet: 0.03, f: 0.12, pick: 1.2, names: ['Crossing', 'River', 'Bridges', 'Fords'] },
    heights: { rock: 0.1,  wet: 0.05, f: 0.12, pick: 1.1, names: ['Heights', 'Mesas', 'Terraces', 'Lookouts'] },
    town:    { rock: 0.08, wet: 0.04, f: 0.13, pick: 1,   names: ['Ghost Town', 'Ruins', 'Junction', 'Outpost'] },
    spokes:  { rock: 0.06, wet: 0.04, f: 0.13, pick: 1,   names: ['Wheel', 'Whirl', 'Spokes', 'Compass'] }
  };
  SF.SHAPES = Object.keys(SHAPE);
  const FIRST = ['Crooked', 'Silent', 'Broken', 'Widow\u2019s', 'Forgotten', 'Smuggler\u2019s', 'Hollow', 'Red', 'Bitter', 'Lost', 'Howling', 'Drowned', 'Old', 'Thirsty', 'Glass', 'Beggar\u2019s', 'Raven', 'Iron', 'Pale', 'Hangman\u2019s', 'Restless', 'Sleeping', 'Captain\u2019s', 'Burnt', 'Lonely', 'Stolen'];
  SF.wildMap = function (N, seed, land, players, force) {
    let kind = force; if (!kind) { const r = rng(seed ^ 0x33C1); let v = r() * Object.values(SHAPE).reduce((s, q) => s + q.pick, 0); for (const k in SHAPE) { kind = k; v -= SHAPE[k].pick; if (v <= 0) break; } }
    for (let k = 0; k < 40; k++) { const m = shape(N, (seed + Math.imul(k, 0x9E3779B1)) >>> 0, land | 0, players, k < 28 ? kind : 'range'); if (m) return m; }
    const m = SF.makeMap(N, seed, land); m.title = SF.LANDS[land | 0].name; const s = seed % 4, o = [s, s ^ 1, (s + 2) % 4, ((s + 2) % 4) ^ 1]; m.starts = o.map(i => m.starts[i]); return m; /* never needed in the tests, but an endless search must not happen */
  };
  function shape(N, seed, land, players, kind) {
    const r = rng(seed ^ 0x5A17F1A7), int = n => Math.floor(r() * n), of = L => L[int(L.length)], c = (N - 1) / 2, half = N / 2;
    const K = SHAPE[kind];
    const sym = players > 2 ? (r() < 0.65 || kind === 'spokes' ? 'quarter' : 'mirror4') : kind === 'spokes' ? of(['quarter', 'half']) : of(['half', 'half', 'half', 'quarter', 'quarter', 'mirror4', 'side', 'level', 'slant']), G = TURN[sym](N), n = G.length;
    const ter = new Uint8Array(N * N), bloom = new Float32Array(N * N), gold = new Uint8Array(N * N), hill = new Uint8Array(N * N), inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N, at = (x, y) => y * N + x;
    /* every change is made at once in all matching places */
    const put = (x, y, f) => { if (inside(x, y)) for (const g of G) { const [a, b] = g(x, y); f(at(a, b)); } }, disc = (cx, cy, rad, f) => { for (let y = Math.max(0, Math.floor(cy - rad)); y <= Math.min(N - 1, cy + rad); y++) for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(N - 1, cx + rad); x++) if (M.hyp(x - cx, y - cy) <= rad) put(x, y, f); };
    const orbit = (x, y) => G.map(g => g(x, y)), apart = (x, y, d) => orbit(x, y).every(([a, b], i) => !i || M.hyp(a - x, b - y) >= d);
    /* bases: anywhere with room around and enough distance to the next */
    let bx = 0, by = 0, ok = false; for (let i = 0; i < 300 && !ok; i++) { bx = 7 + int(N - 14); by = 7 + int(N - 14); const edge = Math.min(bx, by, N - 1 - bx, N - 1 - by); ok = edge <= N * 0.27 && apart(bx, by, N * (n > 2 ? 0.55 : 0.6)); } if (!ok) return null;
    const bases = orbit(bx, by), far = (x, y) => { let d = 1e9; for (const [a, b] of bases) d = Math.min(d, M.hyp(a - x, b - y)); return d; };
    /* smooth noise with the symmetry of the map */
    const field = (s, f, ridge) => { const A = SF.noise(seed + s), F = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const g of G) { const [a, b] = g(x, y), q = A(a * f + 3, b * f + 3) * 0.72 + A(a * f * 2.4 + 9, b * f * 2.4 + 5) * 0.28; v += q; } v /= n; F[at(x, y)] = ridge ? -Math.abs(v - 0.5) : v; } return F; };
    const top = (F, share) => { if (share <= 0) return 1e9; const L = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (far(x, y) > 9) L.push(F[at(x, y)]); L.sort((a, b) => b - a); return L[Math.min(L.length - 1, Math.floor(L.length * share))]; };
    const vary = 0.75 + r() * 0.55, Ra = field(1, K.f * (0.85 + r() * 0.4), kind === 'canyons'), We = field(2, K.f * (0.8 + r() * 0.4)), Ro = field(3, 0.14), tr = top(Ra, K.rock * vary), tw = top(We, K.wet * vary);
    for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; ter[i] = Ro[i] > 0.54 ? 1 : 0; if (far(x, y) <= 8.6) continue; if (Ra[i] >= tr) ter[i] = 2; else if (We[i] >= tw) ter[i] = 3; }
    const clear = (cx, cy, rad) => disc(cx, cy, rad, i => { if (ter[i] === 2 || ter[i] === 3) ter[i] = 1; });
    /* what stands in the middle */
    const mid = (x, y) => M.hyp(x - c, y - c), R0 = N * (0.13 + r() * 0.05), door = []; let core = 'open';
    if (kind === 'isle') { core = 'isle'; const R1 = R0 + 2.4 + N * 0.05; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = mid(x, y) + (Ro[at(x, y)] - 0.5) * 5, i = at(x, y); if (far(x, y) <= 8.6) continue; if (d < R0) ter[i] = 1; else if (d < R1) ter[i] = 3; } }
    if (kind === 'crater') { core = 'crater'; const w = r() * 6.28; for (let i = 0; i < (n > 2 ? 1 : 1 + int(2)); i++) door.push(w + i * 1.6); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = mid(x, y), i = at(x, y); if (far(x, y) <= 8.6) continue; if (d < R0 + 1) ter[i] = 1; else if (d < R0 + 2.6 + Ro[i]) ter[i] = 2; } for (const a of door) for (let k = 0; k <= R0 + 6; k++) clear(c + M.cos(a) * k, c + M.sin(a) * k, 1.6); }
    if (kind === 'spokes') { const arms = n * (n > 2 ? 1 : 2), tw2 = (0.4 + r() * 1.1) * (r() < 0.5 ? 1 : -1), w0 = r() * 6.28, inner = N * 0.14, outer = N * (0.4 + r() * 0.12); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = mid(x, y), i = at(x, y); if (far(x, y) <= 8.6 || d < inner || d > outer) continue; const a = (M.atan(y - c, x - c) + d / N * 2 * tw2 + w0 + 12.5664) / 6.28318 * arms, e = Math.abs(a - Math.floor(a) - 0.5) * 6.28318 * d / arms; if (e < 1.3) ter[i] = 2; } }
    /* a river between the starts, or two that cross, with proper bridges */
    const bridges = []; if (kind === 'river') {
      const dir = sym === 'side' ? 0 : sym === 'level' ? 1.5708 : sym === 'slant' ? 2.35619 : n > 2 ? 0 : M.atan(bases[1][1] - by, bases[1][0] - bx), wob = sym === 'half' || sym === 'quarter' ? 2 + r() * 4 : 0, wave = 2 + int(2), wid = 1.5 + r() * 0.7, ax = M.cos(dir), ay = M.sin(dir), wet = (x, y, t) => { const u = (x - c) * ax + (y - c) * ay, v = (y - c) * ax - (x - c) * ay; const p = t ? v : u, q = t ? -u : v; return Math.abs(p - M.sin(q / half * wave * 1.5708) * wob) < wid; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (far(x, y) > 7 && (wet(x, y, 0) || (n > 2 && wet(x, y, 1)))) ter[at(x, y)] = 3;
      for (const f of n > 2 ? [0.28 + r() * 0.12, 0.72 + r() * 0.1] : [0.12 + r() * 0.15, 0.62 + r() * 0.18].concat(sym === 'side' || sym === 'level' || sym === 'slant' ? [-0.2 - r() * 0.15, -0.65 - r() * 0.15] : [])) { const q = f * half, p = M.sin(q / half * wave * 1.5708) * wob; bridges.push([Math.round(c + ax * p - ay * q), Math.round(c + ay * p + ax * q), Math.abs(ax) >= Math.abs(ay)]); if (sym === 'mirror4') bridges.push([Math.round(c + ax * q), Math.round(c), false]); }
    }
    if (kind === 'isle') { const a = r() < 0.5; bridges.push([Math.round(c + (a ? R0 + 3 : 0)), Math.round(c + (a ? 0 : R0 + 3)), a]); if (n < 4) bridges.push([Math.round(c + (a ? 0 : R0 + 3)), Math.round(c + (a ? R0 + 3 : 0)), !a]); if (sym === 'side' || sym === 'level' || sym === 'slant') { bridges.push([Math.round(c - (a ? R0 + 3 : 0)), Math.round(c - (a ? 0 : R0 + 3)), a]); } }
    /* a town: blocks of ruins on a grid */
    if (kind === 'town') { const g = 6 + int(2), Z = N * (0.2 + r() * 0.08); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (far(x, y) <= 9.5 || mid(x, y) > Z) continue; const u = Math.abs(x - c) % g, v = Math.abs(y - c) % g, h = rng(Math.imul(Math.floor(Math.abs(x - c) / g) + Math.floor(Math.abs(y - c) / g), 7919) + seed)(); ter[at(x, y)] = u > 2.4 && v > 2.4 && u < g - 0.4 && v < g - 0.4 && h > 0.2 ? 2 : 0; } }
    clear(bx, by, 8.2);
    for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; if (!x || !y || x === N - 1 || y === N - 1) ter[i] = 2; }
    /* winding tracks through rock. They are dug only where something would be cut off, so walls stay walls; water gives way last of all */
    const track = (x0, y0, x1, y1, w, dry) => { const L = M.hyp(x1 - x0, y1 - y0) || 1, bend = (r() - 0.5) * L * 0.5, k = Math.ceil(L * 2); for (let i = 0; i <= k; i++) { const t = i / k, b = M.sin(t * 3.14159) * bend, x = Math.max(2, Math.min(N - 3, x0 + (x1 - x0) * t - (y1 - y0) / L * b)), y = Math.max(2, Math.min(N - 3, y0 + (y1 - y0) * t + (x1 - x0) / L * b)); disc(x, y, w, j => { if (ter[j] === 2 || (dry && ter[j] === 3)) ter[j] = 1; }); } };
    const guard = kind === 'river' || kind === 'isle', soaked = (x, y, d) => { if (!guard) return false; for (let v = Math.floor(y - d); v <= y + d; v++) for (let u = Math.floor(x - d); u <= x + d; u++) if (inside(u, v) && (ter[at(u, v)] === 3 || ter[at(u, v)] === 5) && M.hyp(u - x, v - y) <= d) return true; return false; };
    const reached = (x, y) => { const seen = new Uint8Array(N * N), st = [at(bx, by)], goal = at(Math.round(x), Math.round(y)); seen[st[0]] = 1; while (st.length) { const i = st.pop(); if (i === goal) return true; for (const d of [1, -1, N, -N]) { const j = i + d; if (j >= 0 && j < N * N && !seen[j] && !SF.solid(ter[j])) { seen[j] = 1; st.push(j); } } } return false; };
    const link = (x, y) => { x = Math.max(2, Math.min(N - 3, x)); y = Math.max(2, Math.min(N - 3, y)); if (!guard || ter[at(Math.round(x), Math.round(y))] !== 3) clear(x, y, 1.2); for (const dry of [0, 1]) { if (reached(x, y)) return; track(bx, by, x, y, 1.6, dry); } };
    /* bridges run straight from bank to bank, three tiles wide */
    for (const [x, y, across] of bridges) for (let w = -1; w <= 1; w++) for (const s of [-1, 1]) for (let k = s < 0 ? 1 : 0; k < 14; k++) { const X = across ? x + s * k : x + w, Y = across ? y + w : y + s * k; if (!inside(X, Y) || X < 1 || Y < 1 || X > N - 2 || Y > N - 2) break; const t = ter[at(X, Y)]; if (t !== 3 && t !== 5) { if (k > 1) { disc(X, Y, 1.6, j => { if (ter[j] === 2) ter[j] = 1; }); break; } if (t === 2) put(X, Y, j => { ter[j] = 1; }); continue; } put(X, Y, j => { ter[j] = 5; }); }
    for (const b of bridges) if (!reached(b[0], b[1])) track(bx, by, b[0], b[1], 1.6); for (const b of bases) link(b[0], b[1]); if (kind !== 'river') link(c, c);
    /* saltbloom: one field beside every base, the rest scattered in many small or few large patches */
    const fields = [], free = (x, y, d) => fields.every(f => orbit(f[0], f[1]).every(([a, b]) => M.hyp(a - x, b - y) >= d)), salt = (cx, cy, rad, amt, round) => { const a = r() * 3.14159, ax = M.cos(a), ay = M.sin(a), q = round ? 1 : 0.62 + r() * 0.38, E = Math.ceil(rad / q) + 1; cx = Math.round(cx); cy = Math.round(cy); for (let v = -E; v <= E; v++) for (let u = -E; u <= E; u++) { const d = M.hyp((u * ax + v * ay) * q, (v * ax - u * ay) / q) + (r() - 0.5) * 0.9, x = cx + u, y = cy + v; if (d > rad + 0.6 || !inside(x, y)) continue; put(x, y, i => { if (ter[i] === 2 || (ter[i] === 3 && !guard)) ter[i] = 1; if (d <= rad && ter[i] < 2) bloom[i] = Math.max(bloom[i], d < rad * 0.5 ? amt * 1.15 | 0 : amt); }); } fields.push([cx, cy]); };
    let a0 = -1; for (let i = 0; i < 60 && a0 < 0; i++) { const a = r() * 6.28318, x = bx + M.cos(a) * 9, y = by + M.sin(a) * 9; if (x > 4 && y > 4 && x < N - 5 && y < N - 5 && far(x, y) > 8 && (i > 45 || !soaked(x, y, 4))) a0 = a; } if (a0 < 0) return null; salt(bx + M.cos(a0) * 9, by + M.sin(a0) * 9, 3.1, 430, true);
    const rich = r(), want = 1 + Math.max(4 / n, Math.round((N <= 48 ? 2 : N <= 64 ? 3.6 : 5.4) * 4 / n * (0.55 + rich * 0.65))), size = 3 - rich * 1.1;
    for (let i = 0; i < 500 && fields.length < want; i++) { const x = 4 + r() * (N - 8), y = 4 + r() * (N - 8), j = at(Math.round(x), Math.round(y)); if (far(x, y) < 12 || mid(x, y) < (core === 'open' ? 6 : R0 + 6) || !free(x, y, i > 300 ? 6.5 : 8) || !(apart(x, y, 7) || i > 420) || (ter[j] > 1 && r() < 0.7) || soaked(x, y, i > 300 ? 3 : 4)) continue; link(x, y); salt(x, y, size + r() * 1.3, 520); }
    if (fields.length < 1 + 4 / n) return null;
    /* goldbloom in the middle, and often at one more lonely place */
    const rare = (cx, cy, rad) => { if (!soaked(cx, cy, rad + 1)) clear(cx, cy, rad + 1); disc(cx, cy, rad, i => { if (ter[i] < 2) { gold[i] = 1; bloom[i] = 560; } }); };
    if (kind !== 'river' && (core !== 'open' || r() < 0.7)) rare(c, c, core === 'open' ? 2 + r() * 0.8 : Math.min(3.4, R0 - 1.5)); const lone = N <= 48 ? (r() < 0.5 ? 1 : 0) : 1 + int(n > 2 ? 1.4 : 2); for (let i = 0, k = 0; i < 200 && k < lone; i++) { const x = 4 + int(N - 8), y = 4 + int(N - 8); if (far(x, y) < N * 0.3 || mid(x, y) < 9 || !free(x, y, 7) || ter[at(x, y)] > 1 || soaked(x, y, 3)) continue; k++; link(x, y); rare(x, y, 1.6); fields.push([x, y]); } if (!gold.some(v => v)) { for (let i = 0; i < 200 && !gold.some(v => v); i++) { const x = 4 + int(N - 8), y = 4 + int(N - 8); if (far(x, y) > N * 0.24 && ter[at(x, y)] < 2 && !soaked(x, y, 3)) { link(x, y); rare(x, y, 1.7); } } }
    /* hills with two ramps, as on the familiar maps */
    const tops = []; for (let i = 0, k = kind === 'heights' ? (N <= 48 ? 2 : N <= 64 ? 3 : 4) * (n > 2 ? 1 : 2) : (N <= 48 ? 1 : 2) * (r() < 0.75 ? 1 : 0); i < 400 && tops.length < k; i++) { const x = 6 + int(N - 12), y = 6 + int(N - 12); if (far(x, y) < 13 || !free(x, y, 6.5) || mid(x, y) < (core === 'open' ? 6.5 : R0 + 8) || !apart(x, y, 9) || tops.some(t => orbit(t[0], t[1]).some(([p, q]) => M.hyp(p - x, q - y) < 9)) || bridges.some(b => orbit(b[0], b[1]).some(([p, q]) => M.hyp(p - x, q - y) < 8))) continue; let bad = 0; for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const j = at(x + u, y + v); if (inside(x + u, y + v) && M.hyp(u, v) < 5.2 && (gold[j] || ter[j] === 5 || (ter[j] === 3 && guard))) bad = 1; } if (bad) continue; tops.push([x, y]);
      clear(x, y, 4.8); const a = r() * 3.14159, ax = M.cos(a), ay = M.sin(a), e0 = 2.4 + (r() < 0.4 ? 0.8 : 0); for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const e = M.hyp(u, v), ramp = Math.abs(u * ay - v * ax) < 1.1; if (e <= e0 + 1.1) put(x + u, y + v, j => { ter[j] = e <= e0 || ramp ? 4 : 2; bloom[j] = 0; hill[j] = 1; }); } link(x, y); }
    for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0; if (!x || !y || x === N - 1 || y === N - 1) { ter[i] = 2; } if (ter[i] > 1) { bloom[i] = 0; gold[i] = 0; } }
    /* walk the map: whatever cannot be reached becomes rock, and a map that cuts somebody off or sends them all around is thrown away */
    const steps = new Int32Array(N * N).fill(-1); let q = [at(bx, by)]; steps[q[0]] = 0; while (q.length) { const nx = []; for (const i of q) for (const d of [1, -1, N, -N]) { const j = i + d; if (j >= 0 && j < N * N && steps[j] < 0 && !SF.solid(ter[j])) { steps[j] = steps[i] + 1; nx.push(j); } } q = nx; }
    for (const [x, y] of bases) { const s = steps[at(x, y)]; if (s < 0 || s > (Math.abs(x - bx) + Math.abs(y - by)) * 2.2 + 14) return null; }
    let open = 0; for (let i = 0; i < N * N; i++) { if (SF.solid(ter[i])) continue; if (steps[i] < 0) { ter[i] = 2; bloom[i] = 0; gold[i] = 0; } else open++; } if (open < N * N * 0.5 || !gold.some(v => v)) return null;
    let room = 0, near = 0; for (let y = Math.max(1, by - 9); y <= Math.min(N - 2, by + 9); y++) for (let x = Math.max(1, bx - 9); x <= Math.min(N - 2, bx + 9); x++) { if (ter[at(x, y)] < 2 && !bloom[at(x, y)]) room++; if (bloom[at(x, y)]) near++; } if (room < 130 || near < 14) return null;
    /* treasure in the corners nobody passes */
    const chests = []; for (let k = 0, nk = (N > 64 ? 2 : 1) * 4 / n; k < nk; k++) { let best = null, bs = -1; for (let i = 0; i < 90; i++) { const x = 2 + int(N - 4), y = 2 + int(N - 4), j = at(x, y); if (ter[j] > 1 || bloom[j] > 0 || far(x, y) < N * 0.2 || !apart(x, y, 3) || chests.some(h => M.hyp(h.x - x, h.y - y) < 7)) continue; let w = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!inside(x + a, y + b) || SF.solid(ter[at(x + a, y + b)])) w++; w = Math.min(w, 9) + steps[j] * 0.04 + r() * 3; if (w > bs) { bs = w; best = [x, y]; } } if (best) for (const [x, y] of orbit(best[0], best[1])) chests.push({ x: x + 0.5, y: y + 0.5 }); }
    if (!chests.length) return null;
    const wrecks = [], big = kind === 'town' ? 2 : 1, cars = Math.ceil((N <= 48 ? 3 : N <= 64 ? 5 : 7) * 4 / n * big), homes = Math.ceil((N <= 48 ? 1 : N <= 64 ? 2 : 3) * 4 / n * big);
    for (const [w, want2] of [[2, homes], [1, cars]]) for (let i = 0, k = 0; i < 700 && k < want2; i++) {
      const X = 3 + int(N - 6 - w), Y = 3 + int(N - 6 - w), gap = i > 350 ? 1 : 2, S = G.map(g => { const [a, b] = g(X, Y), [e, f] = g(X + w - 1, Y + w - 1); return [Math.min(a, e), Math.min(b, f)]; }); if (far(X, Y) < 9.5 || S.some(([x, y], j) => S.some(([u, v], l) => l > j && M.hyp(u - x, v - y) < 4)) || wrecks.some(z => M.hyp(z.x - X, z.y - Y) < (big > 1 ? 3.5 : 4.5))) continue;
      let fine = true; for (let y = Y - gap; y < Y + w + gap && fine; y++) for (let x = X - gap; x < X + w + gap; x++) { const t = ter[at(x, y)], own = x >= X && y >= Y && x < X + w && y < Y + w; if (t > 1 || bloom[at(x, y)] > 0 && (own || gap === 2)) { fine = false; break; } } if (!fine || chests.some(h => S.some(([x, y]) => M.hyp(h.x - x - w / 2, h.y - y - w / 2) < 3))) continue;
      k++; for (const [x, y] of S) { wrecks.push({ x, y, w, v: int(6), f: r() < 0.6 ? 1 : 0 }); for (let b = 0; b < w; b++) for (let a = 0; a < w; a++) ter[at(x + a, y + b)] = 6; }
    }
    /* who starts where is drawn by lot. With three on a map for four, one place stays empty */
    const starts = bases.slice(); for (let i = starts.length - 1; i > 0; i--) { const j = int(i + 1); [starts[i], starts[j]] = [starts[j], starts[i]]; }
    return { N, land, ter, bloom, gold, chests, wrecks, starts, title: of(FIRST) + ' ' + of(K.names), shape: kind, sym };
  }
})();
