/* Saltfront - all artwork is drawn by code: cracked salt flats, coral-like bloom, land-yachts and slate-roofed yards. */
(function () {
  const PX = 96, TAU = Math.PI * 2; SF.PX = PX;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  SF.mk = mk;
  const poly = (g, p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); };
  const rr = (g, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  SF.rr = rr;
  const disc = (g, x, y, r, f, s, lw) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw || 2; g.stroke(); } };
  const INK = '#2b2730', STEEL = '#8b8a8e', PALE = '#d9d2c6', DARK = '#4b4850';

  /* ---------------- units: drawn facing right, centred ---------------- */
  const unitArt = {
    picket(g, p) { crew(g, p); g.fillStyle = INK; g.fillRect(4, 6, 24, 4); },
    harpooner(g, p) { crew(g, p); g.strokeStyle = '#d8d3cb'; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, 9); g.lineTo(32, 9); g.stroke(); g.fillStyle = p.light; poly(g, [[30, 3], [42, 9], [30, 15]]); g.fill(); },
    mender(g, p) { crew(g, p); g.fillStyle = '#f3efe6'; rr(g, -20, -8, 12, 16, 3); g.fill(); g.strokeStyle = '#3d8c5c'; g.lineWidth = 3; g.beginPath(); g.arc(-14, 0, 4, 0, TAU); g.stroke(); },
    skiff(g, p) {
      g.strokeStyle = DARK; g.lineWidth = 5; g.beginPath(); g.moveTo(-18, -28); g.lineTo(-10, 0); g.lineTo(-18, 28); g.stroke();
      g.fillStyle = INK; for (const y of [-31, 25]) { rr(g, -29, y, 20, 7, 3); g.fill(); } rr(g, 24, -4, 16, 8, 3); g.fill();
      g.fillStyle = p.main; poly(g, [[34, 0], [6, -11], [-28, -9], [-32, 0], [-28, 9], [6, 11]]); g.fill(); g.strokeStyle = p.dark; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = p.light; poly(g, [[-30, 0], [-6, -20], [-12, 0], [-6, 20]]); g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1; },
    skiff_t(g, p) { g.fillStyle = INK; g.fillRect(0, -4, 24, 3); g.fillRect(0, 1, 24, 3); disc(g, 0, 0, 8, STEEL, INK, 2); },
    bulwark(g, p) {
      for (const [x, y] of [[-32, -34], [6, -34], [-32, 20], [6, 20]]) { g.fillStyle = INK; rr(g, x, y, 28, 14, 5); g.fill(); g.fillStyle = '#6a6670'; for (let i = 0; i < 4; i++) g.fillRect(x + 4 + i * 6, y + 2, 2.5, 10); }
      g.fillStyle = p.dark; poly(g, [[38, 0], [24, -24], [-26, -24], [-36, 0], [-26, 24], [24, 24]]); g.fill(); g.fillStyle = p.main; poly(g, [[32, 0], [20, -19], [-23, -19], [-31, 0], [-23, 19], [20, 19]]); g.fill();
      g.fillStyle = p.light; g.globalAlpha = 0.5; poly(g, [[32, 0], [20, -19], [12, -19], [22, 0], [12, 19], [20, 19]]); g.fill(); g.globalAlpha = 1; g.fillStyle = INK; for (let i = 0; i < 3; i++) g.fillRect(-26, -9 + i * 7, 8, 3); },
    bulwark_t(g, p) { g.fillStyle = INK; g.fillRect(8, -4, 34, 8); g.fillStyle = STEEL; g.fillRect(8, -2, 32, 3); g.fillStyle = INK; rr(g, 38, -6, 8, 12, 2); g.fill(); disc(g, 0, 0, 14, p.light, p.dark, 3); disc(g, -3, 0, 6, p.main, p.dark, 2); },
    raker(g, p) {
      g.fillStyle = INK; for (const y of [-36, 25]) { rr(g, -34, y, 58, 11, 5); g.fill(); }
      g.fillStyle = p.main; rr(g, -38, -27, 64, 54, 10); g.fill(); g.strokeStyle = p.dark; g.lineWidth = 3; g.stroke();
      disc(g, -10, 0, 20, '#55424c', p.dark, 4); g.fillStyle = PALE; rr(g, 14, -14, 10, 28, 3); g.fill(); g.strokeStyle = STEEL; g.lineWidth = 5; g.beginPath(); g.moveTo(40, -36); g.lineTo(40, 36); g.moveTo(24, -16); g.lineTo(40, -16); g.moveTo(24, 16); g.lineTo(40, 16); g.stroke();
      g.strokeStyle = PALE; g.lineWidth = 3; for (let i = -34; i <= 34; i += 8.5) { g.beginPath(); g.moveTo(40, i); g.lineTo(50, i); g.stroke(); } },
    kite(g, p) {
      g.fillStyle = p.main; poly(g, [[40, 0], [-8, -42], [-22, -38], [-12, 0], [-22, 38], [-8, 42]]); g.fill(); g.strokeStyle = p.dark; g.lineWidth = 3; g.stroke();
      g.strokeStyle = p.light; g.lineWidth = 2; for (const y of [-34, -18, 18, 34]) { g.beginPath(); g.moveTo(34, 0); g.lineTo(-14, y); g.stroke(); }
      g.fillStyle = PALE; g.beginPath(); g.ellipse(4, 0, 24, 7, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.stroke(); disc(g, -26, 0, 12, 'rgba(43,39,48,.55)', INK, 3); },
    cairn(g, p) {
      g.strokeStyle = DARK; g.lineWidth = 6; for (const a of [0.7, 1.57, 2.44, -0.7, -1.57, -2.44]) { g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a) * 37, Math.sin(a) * 37); g.stroke(); disc(g, Math.cos(a) * 37, Math.sin(a) * 37, 5, INK); }
      disc(g, 0, 0, 26, p.dark); disc(g, -1, 0, 22, p.main); disc(g, -3, 0, 15, PALE, DARK, 2); g.fillStyle = INK; rr(g, -8, -9, 42, 18, 5); g.fill(); g.fillStyle = STEEL; rr(g, -5, -6, 34, 6, 3); g.fill(); disc(g, 32, 0, 6, '#17141b', STEEL, 2); },
    leviathan(g, p) {
      g.fillStyle = INK; for (const y of [-46, 30]) for (const x of [-54, -16, 22]) { rr(g, x, y, 34, 16, 6); g.fill(); }
      [[-54, 36], [-17, 38], [20, 34]].forEach(([x, w], i) => { g.fillStyle = p.dark; rr(g, x, -36, w, 72, 9); g.fill(); g.fillStyle = i === 1 ? p.main : p.main; rr(g, x + 4, -31, w - 8, 62, 6); g.fill(); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x + 6, -28, 5, 56); });
      g.fillStyle = PALE; poly(g, [[54, 0], [44, -22], [38, -22], [38, 22], [44, 22]]); g.fill(); g.fillStyle = INK; for (let i = 0; i < 4; i++) g.fillRect(-46, -20 + i * 12, 18, 4); },
    leviathan_t(g, p) { g.fillStyle = INK; for (const y of [-14, 6]) { g.fillRect(8, y, 48, 8); rr(g, 50, y - 2, 10, 12, 2); g.fill(); } g.fillStyle = p.light; poly(g, [[20, -20], [20, 20], [-14, 24], [-24, 0], [-14, -24]]); g.fill(); g.strokeStyle = p.dark; g.lineWidth = 4; g.stroke(); disc(g, -4, 0, 8, p.main, p.dark, 3); }
  };
  function crew(g, p) { g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 10, 17, 0, 0, TAU); g.fill(); g.fillStyle = p.dark; g.beginPath(); g.ellipse(0, 0, 8, 15, 0, 0, TAU); g.fill(); disc(g, 1, 0, 11.5, p.main, INK, 2); disc(g, 1, 0, 5.5, p.light); }
  const cache = {};
  SF.unitSprite = function (type, o, tur) {
    const k = type + o + (tur ? 't' : ''); if (cache[k]) return cache[k]; const c = mk(136, 136), g = c.getContext('2d'); g.translate(68, 68); g.lineJoin = 'round'; const f = unitArt[type + (tur ? '_t' : '')]; f(g, SF.OWNERS[o]); return cache[k] = c;
  };
  SF.shadowOf = function (type) { const k = 'sh' + type; if (cache[k]) return cache[k]; const s = SF.unitSprite(type, 0), c = mk(136, 136), g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2a2233'; g.fillRect(0, 0, 136, 136); return cache[k] = c; };

  /* ---------------- structures: roofs shifted up by height, south walls visible ---------------- */
  const UP = 40; SF.UP = UP;
  function block(g, x, y, w, h, z, roof, wall, r) { g.fillStyle = wall; rr(g, x, y + h - z - 6, w, z + 6, r || 3); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 2, y + h - 7, w - 4, 5); g.fillStyle = roof; rr(g, x, y - z, w, h, r || 3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; rr(g, x + 1.5, y - z + 1.5, w - 3, h - 3, r || 3); g.stroke(); }
  const slats = (g, x, y, w, h, n, c) => { g.fillStyle = c; for (let i = 1; i < n; i++) g.fillRect(x + w * i / n - 1, y + 4, 2, h - 8); };
  const drum = (g, x, y, r, z, top, wall) => { g.fillStyle = wall; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI); g.lineTo(x - r, y - z); g.lineTo(x + r, y - z); g.closePath(); g.fill(); g.beginPath(); g.ellipse(x, y - z, r, r * 0.8, 0, 0, TAU); g.fillStyle = top; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.stroke(); };
  const bldArt = {
    anchor(g, p, W, H) { block(g, 10, 20, W - 20, H - 28, 16, '#b9b0a4', '#77706c', 14); block(g, 24, 48, 84, 130, 34, p.main, p.dark, 8); slats(g, 24, 14, 84, 130, 5, 'rgba(0,0,0,.14)'); block(g, 128, 70, 120, 100, 24, PALE, '#8d8479', 8); drum(g, 204, 128, 30, 48, p.light, p.dark); disc(g, 204, 80, 13, INK); g.fillStyle = '#ffe2a8'; for (let i = 0; i < 4; i++) g.fillRect(34 + i * 18, 156, 9, 12); g.fillStyle = INK; rr(g, 136, 150, 34, 20, 3); g.fill(); g.fillStyle = p.light; g.fillRect(24, 74, 84, 9); },
    windmast(g, p, W, H) { drum(g, W / 2, H - 58, 62, 12, '#b9b0a4', '#77706c'); block(g, 28, H - 74, 52, 46, 18, p.main, p.dark, 6); block(g, W - 74, H - 68, 42, 38, 14, PALE, '#8d8479', 5); g.fillStyle = '#ffe2a8'; g.fillRect(38, H - 40, 8, 8); g.fillRect(54, H - 40, 8, 8); g.strokeStyle = DARK; g.lineWidth = 9; g.beginPath(); g.moveTo(W / 2, H - 66); g.lineTo(W / 2, 44); g.stroke(); },
    press(g, p, W, H) { block(g, 8, 24, W - 16, H - 32, 10, '#b9b0a4', '#77706c', 8); block(g, 18, 52, 104, 104, 34, p.main, p.dark, 6); slats(g, 18, 18, 104, 104, 6, 'rgba(0,0,0,.14)'); for (const x of [168, 236]) { drum(g, x, 92, 30, 44, '#e9a3a9', '#8d8479'); disc(g, x, 48, 14, '#c55e76'); } g.fillStyle = INK; rr(g, 108, H - 34, 74, 26, 4); g.fill(); g.fillStyle = p.light; for (let i = 0; i < 5; i++) g.fillRect(112 + i * 14, H - 32, 7, 6); },
    muster(g, p, W, H) { block(g, 8, 22, W - 16, H - 30, 8, '#c9bfae', '#77706c', 8); block(g, 20, 50, 70, 118, 28, p.main, p.dark, 5); block(g, 100, 50, 70, 74, 28, p.main, p.dark, 5); g.fillStyle = p.light; g.fillRect(52, 22, 6, 118); g.fillRect(132, 22, 6, 74); g.fillStyle = INK; rr(g, 38, 144, 34, 24, 3); g.fill(); g.strokeStyle = DARK; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(108, 138, 56, 34); g.setLineDash([]); },
    dock(g, p, W, H) { block(g, 6, 18, W - 12, H - 24, 10, '#b9b0a4', '#77706c', 6); block(g, 18, 46, 60, 222, 36, p.main, p.dark, 6); block(g, W - 78, 46, 60, 222, 36, p.main, p.dark, 6); g.fillStyle = '#4b4850'; g.fillRect(82, 22, W - 164, H - 34); g.fillStyle = '#d8a94a'; for (let i = 0; i < 7; i++) g.fillRect(88, 40 + i * 34, 8, 16), g.fillRect(W - 96, 40 + i * 34, 8, 16); g.fillStyle = STEEL; g.fillRect(18, 90, W - 36, 14); g.fillRect(18, 116, W - 36, 7); g.fillStyle = INK; rr(g, W / 2 - 15, 82, 30, 46, 4); g.fill(); g.fillStyle = p.light; g.fillRect(24, 20, 48, 8); g.fillRect(W - 72, 20, 48, 8); },
    loft(g, p, W, H) { drum(g, W / 2, H - 62, 72, 10, '#b9b0a4', '#77706c'); drum(g, W / 2, H - 72, 48, 34, p.main, p.dark); drum(g, W / 2, H - 110, 26, 26, PALE, '#8d8479'); g.fillStyle = '#ffe2a8'; for (let i = 0; i < 4; i++) g.fillRect(62 + i * 20, H - 62, 8, 12); },
    thorn(g, p, W, H) { drum(g, W / 2, H - 42, 40, 10, '#b9b0a4', '#77706c'); drum(g, W / 2, H - 50, 26, 16, p.main, p.dark); },
    lance(g, p, W, H) { drum(g, W / 2, H - 42, 42, 8, '#9c9490', '#5f5a58'); drum(g, W / 2, H - 48, 22, 40, p.dark, INK); }
  };
  SF.bldSprite = function (type, o) { const k = 'b' + type + o; if (cache[k]) return cache[k]; const d = SF.B[type], W = d.w * PX, H = d.h * PX, c = mk(W, H + UP), g = c.getContext('2d'); g.translate(0, UP); g.lineJoin = 'round'; bldArt[type](g, SF.OWNERS[o], W, H); return cache[k] = c; };
  /* moving parts, drawn live; origin is the footprint's top-left in PX units */
  SF.bldAnim = function (g, b, t, powered) {
    const p = SF.OWNERS[b.o], d = SF.B[b.type], W = d.w * PX, H = d.h * PX; g.lineJoin = 'round';
    if (b.type === 'windmast') { g.save(); g.translate(W / 2, 36); g.rotate(t * 1.6 + b.id); for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.fillStyle = i % 2 ? p.light : PALE; poly(g, [[4, 0], [16, -14], [60, -9], [56, 3]]); g.fill(); g.strokeStyle = 'rgba(43,39,48,.5)'; g.lineWidth = 2; g.stroke(); } disc(g, 0, 0, 8, INK); g.restore(); }
    else if (b.type === 'loft') { g.save(); g.translate(W / 2, H - 138); g.scale(1, 0.75); g.rotate(powered ? t * 0.9 : 0.4); g.strokeStyle = p.light; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 38, -0.9, 0.9); g.stroke(); g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, 0); g.lineTo(38, 0); g.stroke(); g.restore(); }
    else if (b.type === 'thorn') { g.save(); g.translate(W / 2, H - 66); g.rotate(b.ang); g.fillStyle = INK; for (const y of [-11, -2, 7]) g.fillRect(6, y, 34, 4); disc(g, 0, 0, 14, p.light, p.dark, 3); g.restore(); }
    else if (b.type === 'lance') { g.save(); g.translate(W / 2, H - 90); g.rotate(b.ang); g.fillStyle = PALE; poly(g, [[44, 0], [4, -12], [-22, -8], [-22, 8], [4, 12]]); g.fill(); g.strokeStyle = p.dark; g.lineWidth = 3; g.stroke(); const ch = powered ? Math.max(0, 1 - Math.max(0, b.cd) / 2.8) : 0; disc(g, 0, 0, 7, powered ? 'rgba(255,' + (150 + 90 * ch | 0) + ',120,1)' : '#666'); g.restore(); }
    else if (b.type === 'press') { const k = 0.5 + 0.5 * Math.sin(t * 2 + b.id); g.fillStyle = STEEL; rr(g, 50, 30 + k * 26, 40, 14, 4); g.fill(); g.fillStyle = INK; g.fillRect(66, 22, 8, 14 + k * 26); }
    else if (b.type === 'anchor') { g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(66, 60); g.lineTo(66, -26); g.stroke(); g.fillStyle = p.light; g.beginPath(); g.moveTo(66, -26); const w = Math.sin(t * 3) * 5; g.quadraticCurveTo(88, -30 + w, 112, -18 + w); g.quadraticCurveTo(88, -10 - w, 66, -4); g.fill(); }
  };

  /* ---------------- saltbloom ---------------- */
  SF.bloomSprite = function (v, lvl) { const k = 'bl' + v + lvl; if (cache[k]) return cache[k]; const c = mk(120, 120), g = c.getContext('2d'), r = SF.rng(v * 31 + 7); g.translate(60, 62); const n = [3, 6, 9][lvl];
    g.fillStyle = 'rgba(190,96,118,.28)'; g.beginPath(); g.ellipse(0, 6, 34 + lvl * 9, 26 + lvl * 7, 0, 0, TAU); g.fill();
    const L = []; for (let i = 0; i < n; i++) L.push([(r() - 0.5) * 72, (r() - 0.5) * 66, 9 + r() * 9 + lvl * 2]); L.sort((a, b) => a[1] - b[1]);
    for (const [x, y, s] of L) { g.fillStyle = 'rgba(70,30,60,.3)'; g.beginPath(); g.ellipse(x + 5, y + 5, s, s * 0.5, 0, 0, TAU); g.fill(); const hue = 340 + r() * 26; for (let j = 0; j < 7; j++) { const a = -Math.PI * (0.06 + j / 6 * 0.88); g.strokeStyle = `hsl(${hue},${62}%,${46 + j * 4}%)`; g.lineWidth = s * 0.34; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.9, x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.25); g.stroke(); disc(g, x + Math.cos(a) * s * 1.15, y + Math.sin(a) * s * 1.25, s * 0.17, '#ffe3dc'); } }
    return cache[k] = c; };

  /* ---------------- ground ---------------- */
  SF.Ground = class {
    constructor(S) { this.S = S; this.C = 8; this.R = 24; this.map = new Map(); this.n1 = SF.noise(S.seed + 11); this.n2 = SF.noise(S.seed + 12); const r = SF.rng(S.seed + 13); this.pt = new Float32Array(8192); for (let i = 0; i < 8192; i++) this.pt[i] = r(); }
    chunk(cx, cy) {
      const key = cx + cy * 64; let c = this.map.get(key); if (c) return c; const { S, C, R, n1, n2, pt } = this, N = S.N, sz = C * R + 2; c = mk(sz, sz); const g = c.getContext('2d'), im = g.createImageData(sz, sz), D = im.data;
      const T = (x, y, k) => S.ter[Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))] === k ? 1 : 0;
      const W = (x, y, k) => { x -= 0.5; y -= 0.5; const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return (T(X, Y, k) * (1 - u) + T(X + 1, Y, k) * u) * (1 - v) + (T(X, Y + 1, k) * (1 - u) + T(X + 1, Y + 1, k) * u) * v; };
      for (let j = 0; j < sz; j++) for (let i = 0; i < sz; i++) {
        const x = cx * C + (i - 0.5) / R, y = cy * C + (j - 0.5) / R, a = n1(x * 1.7, y * 1.7), b = n2(x * 5, y * 5), f = n1(x * 14, y * 14), wx = x + (a - 0.5) * 0.8 + (b - 0.5) * 0.3, wy = y + (n2(x * 1.7, y * 1.7) - 0.5) * 0.8 + (n1(x * 5 + 7, y * 5) - 0.5) * 0.3;
        /* cracked polygons: distance to the border between nearest cells */
        const sx = x * 0.85 + (b - 0.5) * 0.12, sy = y * 0.85 + (a - 0.5) * 0.2, X = Math.floor(sx), Y = Math.floor(sy); let d1 = 9, d2 = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const h = (((X + p) & 63) + ((Y + q) & 63) * 64) * 2, dx = X + p + pt[h] - sx, dy = Y + q + pt[h + 1] - sy, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } const e = Math.sqrt(d2) - Math.sqrt(d1);
        const silt = Math.min(1, Math.max(0, (W(wx, wy, 1) - 0.25) * 2)), ri = W(wx, wy, 2), br = W(wx, wy, 3), broad = n2(x * 0.25, y * 0.25) - 0.5; let r = 222 + broad * 24 - silt * 52, G = 209 + broad * 22 - silt * 56, B = 192 + broad * 14 - silt * 54, gr = (f - 0.5) * 12 + (a - 0.5) * 14;
        const cr = e < 0.07 ? (1 - e / 0.07) : 0, sh = e >= 0.07 && e < 0.17 ? (1 - (e - 0.07) / 0.1) : 0; gr += cr * 22 * (1 - silt * 0.6) - sh * 13; r += gr; G += gr; B += gr;
        if (br > 0.3) { const c = Math.min(1, (br - 0.3) / 0.16); r += (246 - r) * c; G += (241 - G) * c; B += (232 - B) * c; const m = Math.min(1, Math.max(0, (br - 0.47) / 0.07)); if (m > 0) { const k = Math.min(1, Math.max(0, br - 0.5) * 3), w = (f - 0.5) * 7 + Math.max(0, n1(x * 2.5, y * 6) - 0.68) * 50; r += (118 - k * 88 + w - r) * m; G += (178 - k * 74 + w - G) * m; B += (172 - k * 58 + w - B) * m; } }
        const rm = Math.min(1, Math.max(0, (ri - 0.46) / 0.08)); if (br < 0.5 && rm < 1) { const s = Math.min(1, Math.max(0, (W(wx - 0.32, wy - 0.42, 2) - 0.42) / 0.16)); r *= 1 - 0.34 * s; G *= 1 - 0.35 * s; B *= 1 - 0.26 * s; }
        if (rm > 0) { const hN = W(wx - 0.18, wy - 0.18, 2), l = (ri - hN) * 90 + (b - n2(x * 5 + 0.35, y * 5 + 0.35)) * 60 + (f - 0.5) * 16; const top = ri > 0.8 ? 10 : 0; r += (98 + l + top - r) * rm; G += (88 + l * 0.95 + top - G) * rm; B += (96 + l * 0.9 + top - B) * rm; }
        const o = (j * sz + i) * 4; D[o] = r; D[o + 1] = G; D[o + 2] = B; D[o + 3] = 255; }
      g.putImageData(im, 0, 0); this.map.set(key, c); return c;
    }
    draw(g, x0, y0, x1, y1, z, ox, oy, budget) { const C = this.C, M = Math.ceil(this.S.N / C); for (let cy = Math.max(0, Math.floor(y0 / C)); cy <= Math.min(M - 1, x1 && Math.floor(y1 / C)); cy++) for (let cx = Math.max(0, Math.floor(x0 / C)); cx <= Math.min(M - 1, Math.floor(x1 / C)); cx++) { if (!this.map.has(cx + cy * 64) && budget-- <= 0) { g.fillStyle = '#cbbfae'; g.fillRect(cx * C * z + ox, cy * C * z + oy, C * z + 1, C * z + 1); continue; } const X = Math.floor(cx * C * z + ox), Y = Math.floor(cy * C * z + oy), X2 = Math.floor((cx + 1) * C * z + ox), Y2 = Math.floor((cy + 1) * C * z + oy); g.drawImage(this.chunk(cx, cy), 1, 1, C * this.R, C * this.R, X, Y, X2 - X, Y2 - Y); } }
  };
})();
