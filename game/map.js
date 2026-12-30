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
})();
