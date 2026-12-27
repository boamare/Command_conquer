/* Saltfront - map generator. Terrain: 0 salt flat, 1 silt, 2 ridge (blocked), 3 brine (blocked). */
(function () {
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  SF.rng = rng;
  SF.noise = function (seed) {
    const r = rng(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
    const g = (x, y) => P[((x & 63) + (y & 63) * 64)], s = t => t * t * (3 - 2 * t);
    return function (x, y) { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), v = s(y - Y);
      return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; };
  };
  SF.makeMap = function (N, seed) {
    const H = N / 2, r = rng(seed), n1 = SF.noise(seed + 1), n2 = SF.noise(seed + 2), n3 = SF.noise(seed + 3);
    const q = new Uint8Array(H * H), bl = new Float32Array(H * H), base = 8;
    const fb = (n, x, y, f) => n(x * f, y * f) * 0.7 + n(x * f * 2.3 + 9, y * f * 2.3 + 5) * 0.3;
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
      let t = fb(n3, x, y, 0.16) > 0.56 ? 1 : 0;
      const d = Math.hypot(x - base, y - base);
      if (d > 8.5) { if (fb(n1, x, y, 0.17) > 0.66) t = 2; else if (fb(n2, x, y, 0.13) > 0.68) t = 3; }
      if (x < 1 || y < 1) t = 2;
      q[y * H + x] = t;
    }
    const clear = (cx, cy, rad) => { for (let y = Math.max(1, Math.floor(cy - rad)); y <= Math.min(H - 1, cy + rad); y++) for (let x = Math.max(1, Math.floor(cx - rad)); x <= Math.min(H - 1, cx + rad); x++) if (Math.hypot(x - cx, y - cy) <= rad && q[y * H + x] > 1) q[y * H + x] = 1; };
    /* winding trails guarantee every corner connects */
    const trail = (x0, y0, x1, y1) => { const bend = (r() - 0.5) * H * 0.5, len = Math.hypot(x1 - x0, y1 - y0), k = Math.ceil(len * 2);
      for (let i = 0; i <= k; i++) { const t = i / k, b = Math.sin(t * Math.PI) * bend; clear(x0 + (x1 - x0) * t - (y1 - y0) / len * b, y0 + (y1 - y0) * t + (x1 - x0) / len * b, 1.7); } };
    trail(base, base, H - 1, 6 + r() * (H - 10)); trail(base, base, 6 + r() * (H - 10), H - 1); trail(base, base, H - 1, H - 1);
    const field = (cx, cy, rad, amt) => { clear(cx, cy, rad + 0.5); for (let y = 1; y < H; y++) for (let x = 1; x < H; x++) { const d = Math.hypot(x - cx, y - cy); if (d <= rad - 0.7 + r() * 0.9 && q[y * H + x] < 2) bl[y * H + x] = Math.round(amt * (1.15 - d / rad * 0.5)); } };
    const a = r() * 0.5 + 0.55; field(base + Math.cos(a) * 9, base + Math.sin(a) * 9, 3.2, 420);
    const fields = [[base + Math.cos(a) * 9, base + Math.sin(a) * 9]], want = N <= 48 ? 2 : N <= 64 ? 4 : 6;
    for (let i = 0; i < 400 && fields.length <= want; i++) { const x = 3 + r() * (H - 5), y = 3 + r() * (H - 5);
      if (Math.hypot(x - base, y - base) < 11 || fields.some(f => Math.hypot(f[0] - x, f[1] - y) < 8)) continue; fields.push([x, y]); field(x, y, 2 + r() * 1.4, 520); }
    const ter = new Uint8Array(N * N), bloom = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x < H ? x : N - 1 - x, Y = y < H ? y : N - 1 - y; ter[y * N + x] = q[Y * H + X]; bloom[y * N + x] = bl[Y * H + X]; }
    /* fill pockets that cannot be reached */
    const seen = new Uint8Array(N * N), st = [base * N + base]; seen[st[0]] = 1;
    while (st.length) { const i = st.pop(); for (const d of [1, -1, N, -N]) { const j = i + d; if (j >= 0 && j < N * N && !seen[j] && ter[j] < 2) { seen[j] = 1; st.push(j); } } }
    for (let i = 0; i < N * N; i++) if (!seen[i] && ter[i] < 2) { ter[i] = 2; bloom[i] = 0; }
    const f = N - 1 - base;
    return { N, ter, bloom, starts: [[base, f], [f, base], [base, base], [f, f]] };
  };
})();
