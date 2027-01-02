/* Saltfront - deterministic-ish game simulation. No DOM access, so it also runs under Node. */
(function () {
  const M = SF.math;
  const TK = SF.TICK, DT = 1 / TK, B = SF.B, U = SF.U, INF = 1e9;
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  SF.angDiff = angDiff;

  class Sim {
    constructor(o) {
      if (o.save) return this.load(o.save);
      const land = [0, 1, 2, 3].includes(o.land) ? o.land : o.land === -1 ? (o.seed >>> 4) % 4 : 0, tot = o.humans ? o.humans + (o.enemies || 0) : 1 + o.enemies, m = o.wild ? SF.wildMap(o.size, o.seed, land, tot) : SF.makeMap(o.size, o.seed, land); /* land -1: any landscape; wild: a new layout for every seed instead of the familiar one */
      /* online: 'humans' players come first, 'me' is the one at this device, computer rivals follow */
      this.me = o.me || 0; this.mp = !!o.humans; this.rs = o.seed | 0; const humans = o.demo ? 0 : o.humans || 1, total = o.humans ? o.humans + (o.enemies || 0) : 1 + o.enemies;
      Object.assign(this, { N: m.N, seed: o.seed, land, powers: [], hist: [], ter: m.ter, bloom: m.bloom, gold: m.gold, chests: m.chests, wrecks: m.wrecks, title: m.title || '', fires: [], tick: 0, nextId: 1, units: [], blds: [], shots: [], over: null, diff: o.diff });
      this.bloomMax = Float32Array.from(m.bloom);
      this.init();
      const s = o.seed % 4, order = [s, s ^ 1, (s + 2) % 4, ((s + 2) % 4) ^ 1];
      this.owners = [];
      for (let i = 0; i < total; i++) {
        const [x, y] = m.starts[o.wild ? i : order[i]];
        const w = (o.factions || [])[i], f = w === undefined && i === 0 ? 0 : w === 0 || w === 1 || w === 2 ? w : Math.floor(this.rand() * 3); /* anything else means random */
        this.owners.push({ id: i, f, human: i < humans, credits: o.credits, alive: true, home: [x, y], q: { b: [], i: [], v: [] }, ready: null, made: 0,
          stat: { kills: 0, lost: 0, razed: 0, salt: 0, built: 0, dragons: 0, by: {} }, charge: 0, alert: null, rally: {}, posts: [null, null, null], ai: i >= humans ? { next: 0, wave: 0, target: -1 } : null });
        this.addBld(i, SF.kind(f, 'anchor'), x - 1, y - 1);
        const sx = x < m.N / 2 ? 1 : -1, sy = y < m.N / 2 ? 1 : -1;
        for (let k = 0; k < 3; k++) this.addUnit(i, SF.kind(f, 'rifle'), x + 0.5 + sx * (2.6 + k * 0.5), y + 0.5 + sy * (3 - k * 0.5));
        this.addUnit(i, SF.FACTIONS[f].scout, x + 0.5 + sx * 3.4, y + 0.5 + sy * 3.4);
      }
      { const L = ['rush', 'fort', 'trade', 'raid']; for (let i = 3; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } let i = 0; for (const w of this.owners) if (w.ai) w.ai.style = L[i++ % 4]; }
      this.wild = []; this.wildN = 0; this.hunters = 0; this.nest = null; if (o.dragon) this.hide(); this.settle(); this.dragon = o.dragon ? this.tick + this.wait(SF.DRAGON.first) : 0; /* the tick a dragon arrives; 0: never */
      this.storm = null; this.sky = o.sky ? this.tick + this.wait(SF.SKY.first) : 0; /* the tick the next storm begins; 0: always calm */
      /* everything a replay needs: how the match began, and every order since */
      this.log = o.demo ? null : { v: SF.VERSION, o: { size: o.size, seed: o.seed, enemies: o.enemies, credits: o.credits, diff: o.diff, land: o.land, dragon: !!o.dragon, sky: !!o.sky, wild: !!o.wild, factions: (o.factions || []).slice(), humans: o.humans, me: o.me }, c: [] };
      this.vision();
    }
    init() {
      const n = this.N * this.N;
      this.occ = new Int32Array(n); this.blocked = new Uint8Array(n); this.vis = new Uint8Array(n); this.exps = []; this.exp = this.explored(this.me);
      for (let i = 0; i < n; i++) this.blocked[i] = SF.solid(this.ter[i]) ? 1 : 0;
      this.byId = new Map(); this.fields = new Map(); this.ev = []; this.head = new Int32Array(n); this.pow = [];
    }
    /* explored tiles of one player; every device tracks all human players because building rules depend on it */
    explored(o) { return this.exps[o] || (this.exps[o] = new Uint8Array(this.N * this.N)); }
    save() {
      const o = {}; for (const k of ['N', 'seed', 'tick', 'nextId', 'units', 'blds', 'shots', 'over', 'diff', 'owners', 'rs', 'chests', 'land', 'powers', 'hist', 'wild', 'wildN', 'hunters', 'wrecks', 'fires', 'dragon', 'nest', 'sky', 'storm', 'log', 'title']) o[k] = this[k];
      o.ter = Array.from(this.ter); o.bloom = Array.from(this.bloom, v => Math.round(v)); o.bloomMax = Array.from(this.bloomMax); o.gold = Array.from(this.gold); o.exp = Array.from(this.exp); o.v = 1;
      return JSON.stringify(o);
    }
    load(s) {
      const o = JSON.parse(s); Object.assign(this, o); this.ter = Uint8Array.from(o.ter); this.bloom = Float32Array.from(o.bloom); this.bloomMax = Float32Array.from(o.bloomMax); this.gold = Uint8Array.from(o.gold || new Array(o.ter.length).fill(0)); this.chests = o.chests || []; this.land = o.land || 0; this.powers = o.powers || []; this.hist = o.hist || []; this.wild = o.wild || []; this.wildN = o.wildN || 0; this.hunters = o.hunters || 0; this.wrecks = o.wrecks || []; this.fires = o.fires || []; this.dragon = o.dragon || 0; this.nest = o.nest || null; this.sky = o.sky || 0; this.storm = o.storm || null; this.title = o.title || ''; this.log = o.log && o.log.v === SF.VERSION ? o.log : null; if (this.log) this.log.c.push([this.tick, -1]); /* a saved match goes on slightly rounded, so a replay has to take the same step */ delete this.exp; if (this.rs === undefined) this.rs = this.seed | 0; this.me = 0; this.mp = false; for (const w of this.owners) { if (w.f === undefined) w.f = 0; w.charge = w.charge || 0; w.stat.by = w.stat.by || {}; w.rally = w.rally || {}; } /* saves from older versions */
      this.init(); this.exp.set(o.exp); for (const u of this.units.concat(this.wild)) this.byId.set(u.id, u); for (const b of this.blds) { this.byId.set(b.id, b); this.stamp(b, b.id); } this.vision();
    }
    /* what loading a saved match does, in place */
    reload() { this.log = null; const s = this.save(); for (const k of Object.keys(this)) delete this[k]; this.load(s); }
    /* an exact copy of the state and the way back to it, for jumping about in a replay */
    snap() { const o = Object.assign({}, this); o.ev = []; o.fields = null; return structuredClone(o); }
    restore(s) { for (const k of Object.keys(this)) delete this[k]; Object.assign(this, structuredClone(s)); this.fields = new Map(); }
    /* seeded, part of the match state */
    rand() { this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(this.rs ^ (this.rs >>> 15), 1 | this.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    emit(t, o) { if (this.ev.length < 600) this.ev.push(Object.assign({ t }, o)); }
    tileOf(x, y) { const N = this.N; return Math.max(0, Math.min(N - 1, y | 0)) * N + Math.max(0, Math.min(N - 1, x | 0)); }
    isBlocked(x, y) { return x < 0 || y < 0 || x >= this.N || y >= this.N || this.blocked[(y | 0) * this.N + (x | 0)] === 1; }

    /* ---------- entities ---------- */
    stamp(b, id) { const d = B[b.type]; for (let y = b.y; y < b.y + d.h; y++) for (let x = b.x; x < b.x + d.w; x++) { const i = y * this.N + x; this.occ[i] = id; this.blocked[i] = id || SF.solid(this.ter[i]) ? 1 : 0; } this.fields.clear(); }
    addBld(o, type, x, y) {
      const d = B[type], b = { id: this.nextId++, bld: true, type, o, x, y, cx: x + d.w / 2, cy: y + d.h / 2, hp: d.hp, max: d.hp, ang: Math.PI / 2, cd: 0, tid: 0, repair: false, lv: 0, up: 0, born: this.tick, seen: false, hit: -99 };
      this.blds.push(b); this.byId.set(b.id, b); this.stamp(b, b.id); this.book(o, type).b++; return b;
    }
    addUnit(o, type, x, y) {
      const d = U[type], u = { id: this.nextId++, type, o, x, y, px: x, py: y, ang: 0, ta: 0, hp: d.hp, max: d.hp, cd: 0, tid: 0, ord: { k: 'idle' }, post: [x, y], kills: 0, rank: 0, hit: -99, stuck: 0, cargo: 0, mv: 0 };
      if (d.cargo) u.ord = { k: 'harvest' };
      this.units.push(u); this.byId.set(u.id, u); this.book(o, type).b++; return u;
    }
    pos(e) { return e.bld ? [e.cx, e.cy] : [e.x, e.y]; }
    dist(u, e) { /* from point to edge of target */
      const x = u.bld ? u.cx : u.x, y = u.bld ? u.cy : u.y;
      if (e.bld) { const d = B[e.type]; return M.hyp(Math.max(e.x - x, 0, x - e.x - d.w), Math.max(e.y - y, 0, y - e.y - d.h)); }
      return Math.max(0, M.hyp(e.x - x, e.y - y) - U[e.type].r);
    }
    has(o, role) { return this.blds.some(b => b.o === o && B[b.type].role === role); }
    count(o, role) { let n = 0; for (const b of this.blds) if (b.o === o && B[b.type].role === role) n++; return n; }
    kind(o, role) { return SF.kind(this.owners[o].f, role); }
    armyCount(o) { let n = 0; for (const u of this.units) if (u.o === o) n++; return n; }
    /* calm: what it would be without the storm */
    power(o, calm) { let s = 0, u = 0; for (const b of this.blds) if (b.o === o) { const p = B[b.type].power; if (p > 0) s += p * (0.4 + 0.6 * b.hp / b.max) * (1 + SF.LEVEL.power * (b.lv || 0)); else u -= p; } const w = !calm && this.weather(); if (w) s *= w.power; return { sup: Math.round(s), use: u, low: u > Math.round(s) }; }

    /* ---------- commands ---------- */
    unlocked(o, type) {
      const isB = !!B[type], d = isB ? B[type] : U[type];
      const nm = role => B[this.kind(o, role)].name; if (d.f !== this.owners[o].f && !this.loot(o, type)) return 'another faction';
      if (isB && !this.has(o, 'anchor')) return nm('anchor'); if (!isB && !this.has(o, d.from)) return nm(d.from);
      for (const n of d.need || []) if (!this.has(o, n)) return nm(n); return null;
    }
    /* a captured factory also builds the fighting units of the faction it came from */
    loot(o, type) { const d = U[type]; return !!d && !!(d.wpn || d.heal) && d.f !== this.owners[o].f && this.blds.some(b => b.o === o && B[b.type].f === d.f && B[b.type].role === d.from); }
    /* why an order for this type would be refused, or null */
    refuse(o, type) {
      const ow = this.owners[o], isB = !!B[type], d = isB ? B[type] : U[type], q = ow.q[isB ? 'b' : d.cat];
      if (this.unlocked(o, type)) return 'locked'; if (d.role === 'silo' && this.has(o, 'silo')) return 'one'; if (ow.credits < d.cost) return 'funds';
      if (isB && (q.length >= 1 || ow.ready)) return 'busy'; if (q.length >= 12) return 'full';
      return !isB && this.armyCount(o) + ow.q.i.length + ow.q.v.length >= SF.UNIT_CAP ? 'cap' : null;
    }
    enqueue(o, type) {
      const no = this.refuse(o, type); if (no) return no; const ow = this.owners[o], isB = !!B[type], d = isB ? B[type] : U[type], q = ow.q[isB ? 'b' : d.cat];
      if (!isB && this.armyCount(o) + ow.q.i.length + ow.q.v.length >= SF.UNIT_CAP) return 'cap';
      ow.credits -= d.cost; q.push({ t: type, p: 0 }); return null;
    }
    cancel(o, type) {
      const ow = this.owners[o], isB = !!B[type], d = isB ? B[type] : U[type], q = ow.q[isB ? 'b' : d.cat];
      if (isB && ow.ready === type) { ow.ready = null; ow.credits += d.cost; return true; }
      for (let i = q.length - 1; i >= 0; i--) if (q[i].t === type) { q.splice(i, 1); ow.credits += d.cost; return true; } return false;
    }
    /* null when the footprint is free, otherwise the reason */
    obstacle(o, type, x, y, skip) {
      const d = B[type], N = this.N; if (x < 1 || y < 1 || x + d.w > N - 1 || y + d.h > N - 1) return 'edge';
      for (let j = y; j < y + d.h; j++) for (let i = x; i < x + d.w; i++) { const k = j * N + i; if (this.owners[o].human && !this.explored(o)[k]) return 'dark'; if (this.occ[k]) return 'built'; if (this.blocked[k]) return 'ground'; if (this.ter[k] === 4) return 'hill'; if (this.ter[k] === 5) return 'bridge'; if (this.bloomMax[k] > 0) return 'bloom'; }
      const H = this.nest; if (H && H.x > x - 1.3 && H.x < x + d.w + 1.3 && H.y > y - 1.3 && H.y < y + d.h + 1.3) return 'nest';
      for (const u of this.units) if (u.o !== o && u !== skip && !U[u.type].fly && u.x > x && u.x < x + d.w && u.y > y && u.y < y + d.h) return 'units';
      return null;
    }
    inReach(o, type, x, y) {
      const d = B[type], R = SF.BUILD_RADIUS + SF.FACTIONS[this.owners[o].f].reach; for (const b of this.blds) if (b.o === o && !B[b.type].turret) { const e = B[b.type], gx = Math.max(b.x - x - d.w, x - b.x - e.w), gy = Math.max(b.y - y - d.h, y - b.y - e.h); if (Math.max(gx, gy) < R) return true; } return false;
    }
    /* every tile that some legal placement would cover: 1 = buildable, 2 = in reach but obstructed */
    buildZone(o, type, anywhere) {
      const N = this.N, d = B[type], z = new Uint8Array(N * N); for (let y = 1; y <= N - d.h; y++) for (let x = 1; x <= N - d.w; x++) { if (!anywhere && !this.inReach(o, type, x, y)) continue; const ok = !this.obstacle(o, type, x, y); for (let j = y; j < y + d.h; j++) for (let i = x; i < x + d.w; i++) { const k = j * N + i; if (ok) z[k] = 1; else if (!z[k] && this.exp[k]) z[k] = 2; } } return z;
    }
    /* base vehicle: drive to the spot, then unfold into a new headquarters */
    found(u, x, y) { const t = U[u.type].founds, d = B[t]; if (this.obstacle(u.o, t, x, y)) return false; this.setMove(u, 'found', x + d.w / 2, y + d.h / 2); u.ord.bx = x; u.ord.by = y; return true; }
    stepFound(u, o) {
      const L = M.hyp(o.x - u.x, o.y - u.y), stop = () => { u.ord = { k: 'idle' }; u.post = [u.x, u.y]; };
      if (L < 1.2) { if (this.obstacle(u.o, U[u.type].founds, o.bx, o.by)) { stop(); this.emit('nofound', { o: u.o, x: u.x, y: u.y }); return; } u.hp = 0; this.byId.delete(u.id); const b = this.addBld(u.o, U[u.type].founds, o.bx, o.by); this.owners[u.o].stat.built++; this.emit('placed', { x: b.cx, y: b.cy, o: u.o }); this.emit('founded', { x: b.cx, y: b.cy, o: u.o }); return; }
      if (this.go(u, o.x, o.y, o.gt)) { stop(); this.emit('nofound', { o: u.o, x: u.x, y: u.y }); return; }
      if (this.tick % 20 === u.id % 20) { const m = M.hyp(u.x - (u.lx || 0), u.y - (u.ly || 0)); u.lx = u.x; u.ly = u.y; u.stuck = m < 0.15 ? u.stuck + 1 : 0; if (u.stuck > 12) { stop(); this.emit('nofound', { o: u.o, x: u.x, y: u.y }); } }
    }
    canPlace(o, type, x, y) { return this.inReach(o, type, x, y) && !this.obstacle(o, type, x, y); }
    place(o, x, y) {
      const ow = this.owners[o], type = ow.ready; if (!type || !this.canPlace(o, type, x, y)) return null;
      ow.ready = null; ow.stat.built++; const b = this.addBld(o, type, x, y); this.emit('placed', { x: b.cx, y: b.cy, o });
      if (B[type].role === 'press') this.spawn(o, this.kind(o, 'raker'), b); return b;
    }
    sell(b) { if (B[b.type].role === 'anchor' || b.inf) return; this.owners[b.o].credits += Math.round((B[b.type].cost + (b.lv || 0) * SF.upCost(b.type)) * 0.5 * b.hp / b.max); this.emit('sold', { x: b.cx, y: b.cy, o: b.o }); this.removeBld(b); }
    freeNear(x, y, skip) { /* nearest open tile centre, spiral */
      const X = Math.max(0, Math.min(this.N - 1, x | 0)), Y = Math.max(0, Math.min(this.N - 1, y | 0));
      for (let r = 0; r < this.N; r++) { let best = null, bd = INF; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = X + i, b = Y + j; if (this.isBlocked(a, b) || (skip && skip.has(b * this.N + a))) continue; const d = M.hyp(a + 0.5 - x, b + 0.5 - y); if (d < bd) { bd = d; best = [a + 0.5, b + 0.5]; } } if (best) return best; }
      return [x, y];
    }
    /* the tiles one can walk to from here, at most `most` of them */
    around(x, y, most) {
      const N = this.N, s = this.tileOf(x, y), seen = new Set([s]), L = [s]; if (this.blocked[s]) return L;
      for (let k = 0; k < L.length && L.length < most; k++) for (const d of [1, -1, N, -N]) { const t = L[k] + d; if (!seen.has(t) && !this.blocked[t]) { seen.add(t); L.push(t); } } return L;
    }
    /* like freeNear, but never a gap that buildings have closed off */
    wayOut(x, y) { const skip = new Set(); let first = null; for (let k = 0; k < 12; k++) { const p = this.freeNear(x, y, skip); first = first || p; const L = this.around(p[0], p[1], 40); if (L.length >= 40) return p; for (const t of L) skip.add(t); } return first; }
    /* the goal cannot be walked to: head for the closest tile that can */
    detour(u, o) {
      const N = this.N; let best = -1, bd = INF; for (const t of this.around(u.x, u.y, N * N)) { const d = M.hyp(t % N + 0.5 - o.x, ((t / N) | 0) + 0.5 - o.y); if (d < bd) { bd = d; best = t; } }
      if (best < 0 || best === this.tileOf(u.x, u.y)) return false; o.x = best % N + 0.5; o.y = ((best / N) | 0) + 0.5; o.gt = best; o.det = 1; u.los = undefined; return true;
    }
    spawn(o, type, b) {
      const d = B[b.type], p = U[type].fly ? this.freeNear(b.cx, b.y + d.h + 0.4) : this.wayOut(b.cx, b.y + d.h + 0.4), u = this.addUnit(o, type, p[0] + (this.rand() - 0.5) * 0.2, p[1]); u.ang = u.ta = Math.PI / 2;
      const at = this.owners[o].rally[SF.sort(type)]; if (at) this.muster(u, b, at); return u;
    }
    order(us, k, x, y, tid) {
      if (tid) { for (const u of us) { if (!U[u.type].wpn) { const e = this.byId.get(tid); if (e && e.bld && U[u.type].spy) { this.setMove(u, 'sneak', e.cx, e.cy); u.ord.e = tid; continue; } if (e && !U[u.type].cargo) { const p = this.pos(e); this.setMove(u, 'move', p[0], p[1]); } continue; } const e = this.byId.get(tid); if (e && !e.bld && U[e.type].fly && !U[u.type].wpn.air) { this.setMove(u, 'amove', e.x, e.y); continue; } u.ord = { k: 'attack', tid }; u.tid = tid; u.los = undefined; u.stuck = 0; } return; }
      if (us.length === 1) { const u = us[0], g = this.freeNear(x, y), f = !U[u.type].fly && this.isBlocked(x, y) ? g : [x, y]; this.setMove(u, k, f[0], f[1], this.tileOf(g[0], g[1])); return; }
      if (us.length) this.form(us, k, x, y);
    }
    /* Which way a group arriving at x, y should look: along its march, but never towards home, so that a retreat keeps the tanks between the guns and the enemy. */
    facing(o, x, y, vx, vy) {
      const h = this.owners[o].home; let hx = x - h[0], hy = y - h[1]; if (M.hyp(hx, hy) < 6) { hx = this.N / 2 - h[0]; hy = this.N / 2 - h[1]; }
      if (M.hyp(vx, vy) < 2 || vx * hx + vy * hy < 0) { vx = hx; vy = hy; } const L = M.hyp(vx, vy); return L < 0.01 ? [1, 0] : [vx / L, vy / L];
    }
    /* A free tile near the wished spot that is on the same side of ridges and water as the tapped point; otherwise closer to that point. */
    slot(g, F, x, y, used) {
      for (const f of [1, 0.6, 0.3]) { const a = Math.max(0.5, Math.min(this.N - 0.5, g[0] + (x - g[0]) * f)), b = Math.max(0.5, Math.min(this.N - 0.5, g[1] + (y - g[1]) * f)), s = this.freeNear(a, b, used); if (M.hyp(s[0] - a, s[1] - b) < 2.5 && F[this.tileOf(s[0], s[1])] < M.hyp(s[0] - g[0], s[1] - g[1]) * 1.4 + 3) return s; }
      return this.freeNear(g[0], g[1], used);
    }
    /* Tanks and infantry take the tapped point, everything else lines up behind them by SF.ROW. Aircraft share the depth but not the ground. */
    form(us, k, x, y) {
      let cx = 0, cy = 0; for (const u of us) { cx += u.x / us.length; cy += u.y / us.length; } const [dx, dy] = this.facing(us[0].o, x, y, x - cx, y - cy), g = this.freeNear(x, y), gt = this.tileOf(g[0], g[1]), F = this.field(gt), row = u => SF.ROW[U[u.type].job] || 0, side = u => u.x * -dy + u.y * dx, min = Math.min(...us.map(row));
      for (const air of [false, true]) {
        const used = new Set(), L = us.filter(u => !!U[u.type].fly === air); let free = -INF;
        for (const r of [...new Set(L.map(row))].sort((a, b) => a - b)) {
          const T = L.filter(u => row(u) === r).sort((a, b) => b.max - a.max || a.id - b.id), w = Math.max(3, Math.ceil(Math.sqrt(T.length * 2.2))), n = Math.ceil(T.length / w); let d = Math.max(r - min - (r === min ? (n - 1) / 2 : 0), free);
          for (let i = 0; i < T.length; i += w, d++) { const R = T.slice(i, i + w).sort((a, b) => side(a) - side(b) || a.id - b.id); R.forEach((u, q) => { const l = (q - (R.length - 1) / 2) * 1.15, a = g[0] - dx * d - dy * l, b = g[1] - dy * d + dx * l; if (air) { this.setMove(u, k, Math.max(0.5, Math.min(this.N - 0.5, a)), Math.max(0.5, Math.min(this.N - 0.5, b)), gt); return; } const s = this.slot(g, F, a, b, used); used.add(this.tileOf(s[0], s[1])); this.setMove(u, k, s[0], s[1], gt); }); }
          free = d;
        }
      }
    }
    /* The whole army goes back to the defence points. Every kind of unit is shared out evenly, each to the nearest point that still lacks some.
       They fight on the way, except close to enemy structures, where they would never get away. */
    defend(o) {
      const P = (this.owners[o].posts || []).filter(p => p); if (!P.length) return; const kinds = {}, got = P.map(() => 0), sent = P.map(() => []);
      for (const u of this.units) if (u.o === o && u.hp > 0 && (U[u.type].wpn || U[u.type].heal) && !U[u.type].cargo && !U[u.type].founds && !U[u.type].spy) (kinds[u.type] = kinds[u.type] || []).push(u);
      for (const t of Object.keys(kinds).sort((a, b) => U[b].cost - U[a].cost || (a < b ? -1 : 1))) {
        const L = kinds[t], n = P.map(() => Math.floor(L.length / P.length)), by = P.map((_, i) => i).sort((a, b) => got[a] - got[b] || a - b); for (let i = 0; i < L.length % P.length; i++) n[by[i]]++;
        const Q = []; for (const u of L) P.forEach((p, i) => Q.push([M.hyp(u.x - p[0], u.y - p[1]), u, i])); Q.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id || a[2] - b[2]); const done = new Set();
        for (const [, u, i] of Q) if (n[i] > 0 && !done.has(u.id)) { done.add(u.id); n[i]--; sent[i].push(u); got[i] += U[t].cost; }
      }
      P.forEach((p, i) => { if (!sent[i].length) return; this.order(sent[i], 'amove', p[0], p[1]); for (const u of sent[i]) if (this.blds.some(b => b.o !== o && M.hyp(b.cx - u.x, b.cy - u.y) < 12)) u.ord.k = 'move'; });
    }
    /* new units line up around the rally point of their kind in the same way */
    muster(u, b, at) {
      const [x, y] = at, vx = x - b.cx, vy = y - b.cy, L = M.hyp(vx, vy), [dx, dy] = this.facing(u.o, x, y, vx, vy), d = Math.min(SF.ROW[U[u.type].job] || 0, L * 0.6), g = this.freeNear(x, y), gt = this.tileOf(g[0], g[1]); if (U[u.type].fly) { this.setMove(u, 'move', x, y, gt); return; }
      const used = new Set(); for (const e of this.units) if (e !== u && e.o === u.o && !U[e.type].fly && e.post && M.hyp(e.post[0] - x, e.post[1] - y) < 12) used.add(this.tileOf(e.post[0], e.post[1])); const s = this.slot(g, this.field(gt), g[0] - dx * d, g[1] - dy * d, used); this.setMove(u, 'move', s[0], s[1], gt);
    }
    setMove(u, k, x, y, gt) { if (k === 'amove' && !U[u.type].wpn) k = 'move'; u.ord = { k, x, y, gt: gt === undefined ? this.tileOf(x, y) : gt }; u.tid = 0; u.los = undefined; u.stuck = 0; u.post = [x, y]; }
    stop(us) { for (const u of us) { u.ord = { k: 'idle' }; u.tid = 0; u.post = [u.x, u.y]; } }
    harvest(us, x, y) { for (const u of us) if (U[u.type].cargo) { u.ord = { k: 'harvest', f: this.bloom[this.tileOf(x, y)] > 0 ? this.tileOf(x, y) : undefined }; u.los = undefined; } }

    /* The single entry point for everything a player does. Input may come from another device, so nothing in it is trusted. */
    cmd(o, c) {
      const ow = this.owners[o]; if (!ow || !ow.alive || !c || typeof c !== 'object') return; const own = (t, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k), num = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= this.N;
      const e = id => { const x = this.byId.get(id); return x && x.o === o ? x : null; }, us = () => { const seen = new Set(); return (Array.isArray(c.u) ? c.u.slice(0, 200) : []).map(e).filter(x => x && !x.bld && !seen.has(x) && seen.add(x)); }, b = e(c.id), at = num(c.x) && num(c.y);
      if (this.log) this.log.c.push([this.tick, o, c]);
      switch (c.k) {
        case 'buy': if ((own(B, c.t) && B[c.t].role !== 'anchor') || own(U, c.t)) this.enqueue(o, c.t); break;
        case 'cancel': if (own(B, c.t) || own(U, c.t)) this.cancel(o, c.t); break;
        case 'place': if (at && c.t === ow.ready) this.place(o, c.x | 0, c.y | 0); break;
        case 'sell': if (b && b.bld) this.sell(b); break;
        case 'repair': if (b && b.bld) b.repair = !b.repair; break;
        case 'upgrade': if (b && b.bld) this.upgrade(b); break;
        case 'power': if (at) this.unleash(o, c.x, c.y); break;
        case 'nuke': if (at) this.launch(o, c.x, c.y); break;
        case 'tame': if (this.nest) for (const u of us()) if (U[u.type].spy) { this.setMove(u, 'nest', this.nest.x, this.nest.y); u.ord.t = 0; } break;
        case 'rally': if (c.t === 'i' || c.t === 'v' || c.t === 'a') { if (at) ow.rally[c.t] = [c.x, c.y]; else delete ow.rally[c.t]; } break; /* without a place: no point any more */
        case 'post': if (c.i === 0 || c.i === 1 || c.i === 2) { ow.posts = ow.posts || [null, null, null]; ow.posts[c.i] = at ? [c.x, c.y] : null; } break;
        case 'defend': this.defend(o); break;
        case 'move': case 'amove': if (at) this.order(us(), c.k, c.x, c.y); break;
        case 'attack': { const t = this.byId.get(c.e); if (t && t.o !== o) this.order(us(), 'attack', 0, 0, c.e); break; }
        case 'stop': this.stop(us()); break;
        case 'harvest': if (at) this.harvest(us(), c.x, c.y); break;
        case 'return': for (const u of us()) if (U[u.type].cargo) { u.ord = { k: 'harvest', home: 1 }; u.los = undefined; } break;
        case 'found': if (b && !b.bld && U[b.type].founds && at) this.found(b, c.x | 0, c.y | 0); break;
        case 'quit': this.eliminate(ow); this.checkEnd(); break;
      }
    }
    /* fingerprint of the match state, compared between devices */
    hash() { let h = this.tick ^ this.rs; const f = v => { h = Math.imul(h ^ (Math.round(v * 65536) | 0), 16777619); h ^= h >>> 13; }; for (const o of this.owners) { f(o.credits); f(o.charge); } for (const p of this.powers) { f(p.x); f(p.t); } for (const u of this.units) { f(u.id); f(u.x); f(u.y); f(u.hp); } for (const u of this.wild) { f(u.id); f(u.x); f(u.y); f(u.hp); } for (const p of this.fires) { f(p.x); f(p.y); } for (const b of this.blds) { f(b.id); f(b.hp); f(b.up || 0); f(b.o); f(b.inf ? b.inf.t : 0); f(b.load || 0); } if (this.storm) f(this.storm.from); f(this.sky); return h >>> 0; }

    /* ---------- path fields ---------- */
    field(gt) {
      let f = this.fields.get(gt); if (f) { this.fields.delete(gt); this.fields.set(gt, f); return f; }
      const N = this.N, n = N * N, D = new Float32Array(n).fill(INF), bl = this.blocked; let cur = [], buckets = [cur];
      const push = (i, d) => { D[i] = d; const b = Math.floor(d); (buckets[b] || (buckets[b] = [])).push(i); };
      const id = this.occ[gt]; if (id && this.byId.get(id)) { const b = this.byId.get(id), d = B[b.type]; for (let y = b.y; y < b.y + d.h; y++) for (let x = b.x; x < b.x + d.w; x++) push(y * N + x, 0); } else push(gt, 0);
      for (let b = 0; b < buckets.length; b++) { const L = buckets[b]; if (!L) continue;
        for (let k = 0; k < L.length; k++) { const i = L[k], d = D[i]; if (Math.floor(d) < b) continue; const x = i % N, y = (i / N) | 0;
          for (let j = -1; j <= 1; j++) for (let a = -1; a <= 1; a++) { if (!a && !j) continue; const X = x + a, Y = y + j; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const t = Y * N + X; if (bl[t]) continue;
            if (a && j && (bl[y * N + X] || bl[Y * N + x])) continue; const nd = d + (a && j ? 1.414 : 1); if (nd < D[t] - 1e-3) push(t, nd); } } }
      if (this.fields.size > 90) this.fields.delete(this.fields.keys().next().value);
      this.fields.set(gt, D); return D;
    }
    clear(x0, y0, x1, y1, r) {
      const dx = x1 - x0, dy = y1 - y0, L = M.hyp(dx, dy); if (L < 0.01) return true; const n = Math.ceil(L / 0.3), ox = -dy / L * r, oy = dx / L * r;
      for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + dx * t, y = y0 + dy * t; if (this.isBlocked(x + ox, y + oy) || this.isBlocked(x - ox, y - oy)) return false; } return true;
    }
    /* returns true when it cannot make any progress */
    go(u, tx, ty, gt) {
      const d = U[u.type], N = this.N; let ax = tx, ay = ty;
      if (!d.fly) {
        if (u.los === undefined || (this.tick + u.id) % 6 === 0) {
          const r = Math.min(0.34, d.r); u.los = this.clear(u.x, u.y, tx, ty, r);
          if (!u.los) {
            let F = this.field(gt), c = this.tileOf(u.x, u.y);
            if (F[c] >= INF && !this.blocked[c]) return true;
            if (F[c] < 1.5 && !this.blocked[this.tileOf(tx, ty)]) { const own = this.tileOf(tx, ty); if (own !== gt) { u.ord.gt = own; F = this.field(own); } }
            let bx = u.x, by = u.y;
            for (let s = 0; s < 5; s++) { const x = c % N, y = (c / N) | 0; let best = -1, bd = F[c];
              for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if ((!i && !j) || X < 0 || Y < 0 || X >= N || Y >= N) continue; const t = Y * N + X; if (F[t] >= bd) continue; if (i && j && (this.blocked[y * N + X] || this.blocked[Y * N + x])) continue; bd = F[t]; best = t; }
              if (best < 0) break; const wx = best % N + 0.5, wy = ((best / N) | 0) + 0.5; if (s > 0 && !this.clear(u.x, u.y, wx, wy, r)) break; bx = wx; by = wy; c = best; }
            u.wx = bx; u.wy = by;
          }
        }
        if (!u.los) { ax = u.wx; ay = u.wy; }
      }
      const dx = ax - u.x, dy = ay - u.y, L = M.hyp(dx, dy); if (L < 0.02) { if (!u.los) u.los = undefined; return false; }
      const want = M.atan(dy, dx), turn = (d.cat === 'i' ? 14 : d.r > 0.5 ? 2.6 : 5) * DT, a = angDiff(u.ang, want); u.ang += Math.max(-turn, Math.min(turn, a));
      const left = angDiff(u.ang, want), k = Math.max(0, M.cos(left)); let sp = d.speed * this.drag() * DT * (d.fly ? Math.max(0.3, k) : k * k); if (sp > L) sp = L;
      const mx = dx / L * sp, my = dy / L * sp; u.mv = 1; this.nudge(u, mx, my, d.fly); return false;
    }
    nudge(u, mx, my, fly) {
      const N = this.N, nx = Math.max(0.3, Math.min(N - 0.3, u.x + mx)), ny = Math.max(0.3, Math.min(N - 0.3, u.y + my));
      if (fly || !this.isBlocked(nx, ny)) { u.x = nx; u.y = ny; } else if (!this.isBlocked(nx, u.y)) u.x = nx; else if (!this.isBlocked(u.x, ny)) u.y = ny;
    }

    /* ---------- combat ---------- */
    high(u) { return !u.bld && !U[u.type].fly && this.ter[this.tileOf(u.x, u.y)] === 4; }
    /* reach of a weapon where it stands right now */
    reach(s, w) { return s.bld ? w.range + SF.LEVEL.range * (s.lv || 0) : w.range > 2.5 && this.high(s) ? w.range + SF.HILL.range : w.range; }
    /* ---------- structure levels ---------- */
    upgradeCheck(b) { return (b.lv || 0) >= SF.LEVEL.max ? 'max' : b.up ? 'busy' : this.owners[b.o].credits < SF.upCost(b.type) ? 'funds' : null; }
    upgrade(b) { if (this.upgradeCheck(b)) return false; this.owners[b.o].credits -= SF.upCost(b.type); b.up = 1e-6; return true; }
    /* structures of a kind, upgraded ones counting for more */
    strength(o, role) { let n = 0; for (const b of this.blds) if (b.o === o && B[b.type].role === role) n += (n ? 1 : 2) + SF.LEVEL.speed * 2 * (b.lv || 0); return n / 2; }
    /* ---------- special powers ---------- */
    powerCheck(o, x, y) { const ow = this.owners[o]; return !this.has(o, 'loft') ? 'locked' : ow.charge < 1 ? 'charging' : x !== undefined && ow.human && !this.explored(o)[this.tileOf(x, y)] ? 'dark' : null; }
    unleash(o, x, y) {
      if (this.powerCheck(o, x, y)) return false; const ow = this.owners[o], P = SF.POWER[ow.f], h = this.blds.find(b => b.o === o && B[b.type].role === 'anchor'), c = h ? [h.cx, h.cy] : ow.home; ow.charge = 0; ow.stat.powers = (ow.stat.powers || 0) + 1;
      const p = { k: P.k, o, x, y, a: M.atan(y - c[1], x - c[0]), t: this.tick }; this.powers.push(p); this.emit('power', { k: P.k, o, x, y, a: p.a, hits: this.units.concat(this.blds).filter(e => { const q = this.pos(e); return e.o !== o && M.hyp(q[0] - x, q[1] - y) < P.r + 1.5; }).map(e => e.o) }); return true;
    }
    /* ---------- the atomic missile ---------- */
    /* the silo of a player whose missile is furthest along, or undefined; its progress is b.load, so whoever takes the silo takes the missile */
    silo(o) { let s; for (const b of this.blds) if (b.o === o && B[b.type].role === 'silo' && (!s || (b.load || 0) > (s.load || 0))) s = b; return s; }
    launch(o, x, y) {
      const b = this.silo(o); if (!b || !(b.load >= 1)) return false; b.load = 0; const ow = this.owners[o]; ow.stat.nukes = (ow.stat.nukes || 0) + 1;
      this.powers.push({ k: 'nuke', o, x, y, x0: b.cx, y0: b.cy, a: 0, t: this.tick }); this.emit('launch', { o, x: b.cx, y: b.cy, tx: x, ty: y, hits: this.units.concat(this.blds).filter(e => { const q = this.pos(e); return M.hyp(q[0] - x, q[1] - y) < SF.NUKE.r + 1.5; }).map(e => e.o) }); return true;
    }
    detonate(p) {
      const K = SF.NUKE, src = { type: 'power', o: p.o, bld: true, cx: p.x, cy: p.y, hp: 0 }; this.emit('nuke', { o: p.o, x: p.x, y: p.y });
      for (const e of this.units.concat(this.wild, this.blds)) if (e.hp > 0) { const d = this.dist(p, e); if (d < K.r) this.damage(e, K.dmg * (d < K.r / 2 ? 1 : 1 - 1.5 * (d / K.r - 0.5)), 'nuke', src); }
      for (let i = 0; i < 26; i++) { const a = this.rand() * 6.2831, r = Math.sqrt(this.rand()) * K.r * 0.85; this.ignite(p.x + M.cos(a) * r, p.y + M.sin(a) * r); }
    }
    stepPowers() {
      const keep = []; for (const p of this.powers) { if (p.k === 'nuke') { const t = this.tick - p.t; if (t === SF.NUKE.fly * TK) this.detonate(p); if (t < (SF.NUKE.fly + SF.NUKE.glow) * TK) keep.push(p); continue; } const P = SF.POWER.find(q => q.k === p.k), t = this.tick - p.t; if (p.k === 'shield') { if (t < P.last * TK && this.owners[p.o].alive) keep.push(p); continue; }
        const s = t - Math.round(P.warn * TK); if (s < 0) { keep.push(p); continue; } const i = s / P.gap; if (s % P.gap === 0 && i < P.n) { let x, y, x0, y0, n;
          if (p.k === 'barrage') { const a = this.rand() * 6.2831, r = Math.sqrt(this.rand()) * P.r; x = p.x + M.cos(a) * r; y = p.y + M.sin(a) * r; x0 = x - M.cos(p.a) * 7; y0 = y - M.sin(p.a) * 7; n = 16; }
          else { const d = (i / (P.n - 1) - 0.5) * P.len; x = p.x + M.cos(p.a) * d + (this.rand() - 0.5) * 0.7; y = p.y + M.sin(p.a) * d + (this.rand() - 0.5) * 0.7; x0 = x - M.cos(p.a) * 1.2; y0 = y - M.sin(p.a) * 1.2; n = 9; }
          this.shots.push({ k: p.k === 'barrage' ? 'siege' : 'bomb', x0, y0, x: x0, y: y0, px: x0, py: y0, tx: x, ty: y, tid: 0, n, i: 0, dmg: P.dmg, sp: P.splash, src: 0, o: p.o, pw: p.k }); }
        if (i < P.n) keep.push(p); } this.powers = keep;
    }
    shielded(e) { for (const p of this.powers) if (p.k === 'shield' && p.o === e.o) { const q = this.pos(e); if (M.hyp(q[0] - p.x, q[1] - p.y) <= SF.POWER[0].r) return true; } return false; }
    /* service record of one type of unit or structure: b built, l lost, k destroyed, d damage dealt, in salt */
    book(o, type) { const T = this.owners[o].stat.by; return T[type] || (T[type] = { b: 0, l: 0, k: 0, d: 0 }); }
    canHit(w, e) { return e.bld || !U[e.type].fly || !!w.air; }
    acquire(s, w, range) {
      let best = null, bs = INF; const x = s.bld ? s.cx : s.x, y = s.bld ? s.cy : s.y;
      for (const e of this.units) { if (e.o === s.o || Math.abs(e.x - x) > range + 1 || Math.abs(e.y - y) > range + 1 || !this.canHit(w, e)) continue; const d = this.dist(s, e); if (d > range || (w.min && d < w.min) || (U[e.type].spy && d > SF.SPY.seen)) continue;
        const sc = d + (U[e.type].wpn ? 0 : 2.5) - SF.MUL[w.kind][U[e.type].armor] * 3; if (sc < bs) { bs = sc; best = e; } }
      for (const e of this.wild) if (e.type === 'dragon' && w.air) { if (e.rest > this.tick) continue; /* let sleeping dragons lie */ const d = this.dist(s, e); if (d <= range && d <= this.reach(s, w) && d + 1 < bs) { bs = d + 1; best = e; } } /* shot at on sight, but never chased from afar */ else if (e.mad > this.tick && e.foe === s.o && this.canHit(w, e)) { const d = this.dist(s, e); if (d <= range && !(w.min && d < w.min) && d < bs) { bs = d; best = e; } }
      for (const e of this.blds) { if (e.o === s.o) continue; const d = this.dist(s, e); if (d > range || (w.min && d < w.min)) continue; const sc = d + (B[e.type].turret || w.kind === 'charge' || w.kind === 'bomb' ? 0 : 6); if (sc < bs) { bs = sc; best = e; } }
      return best;
    }
    fire(s, w, e) {
      if (w.kind === 'fire') { const q = this.pos(e); this.breathe(s, q[0], q[1], M.cos(s.ang), M.sin(s.ang)); return; }
      const x = s.bld ? s.cx : s.x, y = s.bld ? s.cy : s.y, p = this.pos(e), a = s.bld ? s.ang : (U[s.type].turret ? s.ta : s.ang), dmg = w.dmg * (1 + (s.rank || 0) * SF.RANK.dmg + (s.lv || 0) * SF.LEVEL.dmg), m = s.bld ? 0.4 : U[s.type].r;
      const fx = x + M.cos(a) * m, fy = y + M.sin(a) * m; s.cd = w.cd * (0.92 + this.rand() * 0.16); s.fired = this.tick;
      this.emit('fire', { s: s.type, tf: !e.bld && !!U[e.type].fly, k: w.kind, x: fx, y: fy, tx: p[0], ty: p[1], a, o: s.o });
      if (w.kind === 'bullet' || w.kind === 'beam' || w.kind === 'long' || w.kind === 'flame' || w.kind === 'arc') { this.damage(e, dmg, w.kind, s); if (w.chain) this.leap(s, w, e, dmg); }
      else { const L = M.hyp(p[0] - x, p[1] - y), v = w.kind === 'pierce' ? 9 : w.kind === 'flak' ? 10 : w.kind === 'siege' ? 6 : w.kind === 'charge' ? 4 : w.kind === 'bomb' ? 2.2 : 13; this.shots.push({ k: w.kind, x0: fx, y0: fy, x: fx, y: fy, px: fx, py: fy, tx: p[0], ty: p[1], tid: e.id, n: Math.max(2, Math.round(L / v * TK)), i: 0, dmg, sp: w.splash || 0, src: s.id, st: s.type, o: s.o }); }
    }
    /* lightning that jumps on from target to target, weaker each time */
    leap(s, w, e, dmg) {
      const hit = [e]; for (let i = 0; i < w.chain; i++) { const a = this.pos(e); let best = null, bd = w.hop; for (const L of [this.units, this.wild, this.blds]) for (const q of L) { if (q.o === s.o || q.hp <= 0 || hit.includes(q) || !this.canHit(w, q) || (q.o < 0 && q.type !== 'dragon')) continue; const p = this.pos(q), d = M.hyp(p[0] - a[0], p[1] - a[1]); if (d < bd) { bd = d; best = q; } }
        if (!best) return; const p = this.pos(best); this.emit('leap', { x: a[0], y: a[1], tx: p[0], ty: p[1], f0: !e.bld && !!U[e.type].fly, f1: !best.bld && !!U[best.type].fly }); dmg *= w.fade; this.damage(best, dmg, w.kind, s); hit.push(best); e = best; }
    }
    damage(e, dmg, kind, src) {
      if (e.hp <= 0) return; const arm = e.bld ? 'struct' : U[e.type].armor; const by = src && src.o !== e.o ? src : null; dmg *= SF.MUL[kind][arm] * (1 - SF.RANK.armor * (e.rank || 0)); if (this.powers.length && this.shielded(e)) dmg *= SF.POWER[0].cut; if (by && by.type && !by.bld && !U[by.type].fly && !e.bld && this.high(e) && !this.high(by)) dmg *= SF.HILL.cover;
      const from = by && by.type && by.o >= 0 && e.o >= 0 ? this.book(by.o, by.type) : null; if (from) from.d += Math.min(dmg, e.hp) / e.max * ((e.bld ? B[e.type] : U[e.type]).cost || 2000); e.hp -= dmg; e.hit = this.tick; if (e.o < 0) { this.disturb(e, src); return; }
      const ow = this.owners[e.o], p = this.pos(e); if (src && src.o !== e.o && (e.bld || U[e.type].cargo || U[e.type].founds)) { if (!ow.alert || this.tick - ow.alert.t > 10 * TK) this.emit('alert', { o: e.o, x: p[0], y: p[1], haul: !e.bld && !!U[e.type].cargo }); const q = this.pos(src); if (!ow.alert || this.tick - ow.alert.t > TK) ow.alert = { t: this.tick, x: q[0], y: q[1] }; }
      if (src && !e.bld && src.o !== e.o && src.hp > 0 && e.ord.k === 'idle' && !e.tid && U[e.type].wpn && this.canHit(U[e.type].wpn, src)) e.tid = src.id;
      if (e.hp <= 0) {
        this.emit('die', { ang: e.ang, x: p[0], y: p[1], o: e.o, bld: !!e.bld, type: e.type });
        ow.stat.lost++; this.book(e.o, e.type).l++; if (from) from.k++; if (src && src.o >= 0 && src.o !== e.o) { const st = this.owners[src.o].stat; if (e.bld) st.razed++; else st.kills++; if (!src.bld) { src.kills += e.bld ? 2 : (U[e.type].cost > 600 ? 2 : 1); let r = 0; while (SF.RANKS[r + 1] && src.kills >= SF.RANKS[r + 1].at) r++; if (r > src.rank) { src.rank = r; this.emit('rank', { x: src.x, y: src.y, o: src.o, type: src.type, r }); } } }
        if (e.bld) this.removeBld(e); else this.byId.delete(e.id); if (e.type === 'dragon') this.slay(e, src);
      }
    }
    /* a dragon, wild or tamed, is dead: whoever did it gets its hoard, and another one comes later */
    slay(e, src) {
      this.dragon = this.tick + this.wait(SF.DRAGON.again); this.emit('slain', { x: e.x, y: e.y, o: src ? src.o : -1 }); const ow = src && src.o !== e.o && this.owners[src.o]; if (!ow) return;
      ow.stat.dragons = (ow.stat.dragons || 0) + 1; if (e.o >= 0 && ow.alive) { ow.credits += U.dragon.bounty; this.emit('bounty', { o: src.o, x: e.x, y: e.y, n: U.dragon.bounty, type: 'dragon' }); }
    }
    /* ---------- spies ---------- */
    /* does player o notice this unit? Everybody else's spies go unnoticed until they come close */
    spots(o, u) { if (u.o === o || !U[u.type].spy) return true; const r = SF.SPY.seen; return this.units.some(e => e.o === o && M.hyp(e.x - u.x, e.y - u.y) <= r) || this.blds.some(b => b.o === o && this.dist(u, b) <= r); }
    stepSneak(u, o) {
      const b = this.byId.get(o.e), stop = () => { u.ord = { k: 'idle' }; u.post = [u.x, u.y]; }; if (!b || b.o === u.o || b.inf) { stop(); return; }
      if (this.dist(u, b) < 0.75) {
        const ow = this.owners[b.o]; b.inf = { o: u.o, type: u.type, t: 0, c: 0 }; u.hp = 0; this.byId.delete(u.id); if (!ow.ai) ow.alert = { t: this.tick, x: b.cx, y: b.y + B[b.type].h + 0.7 };
        this.emit('sneak', { o: b.o, by: u.o, x: b.cx, y: b.cy, type: b.type }); return;
      }
      if (this.go(u, o.x, o.y, o.gt)) { stop(); return; }
      if (this.tick % 20 === u.id % 20) { const m = M.hyp(u.x - (u.lx || 0), u.y - (u.ly || 0)); u.lx = u.x; u.ly = u.y; u.stuck = m < 0.15 ? u.stuck + 1 : 0; if (u.stuck > 12) stop(); }
    }
    /* seconds a spy has to stay in this structure */
    turning(b) { return SF.SPY.time * (1 + b.hp / b.max) * (B[b.type].role === 'anchor' ? SF.SPY.hq : 1); }
    guarded(b) { return this.units.some(e => e.o === b.o && e.hp > 0 && U[e.type].cat === 'i' && !U[e.type].fly && U[e.type].wpn && this.dist(e, b) <= SF.SPY.guard); }
    stepInside(b) {
      const i = b.inf; if (!this.owners[i.o].alive) { b.inf = null; return; }
      if (this.guarded(b)) { i.c += DT; if (i.c >= SF.SPY.caught) { b.inf = null; this.owners[i.o].stat.lost++; this.book(i.o, i.type).l++; this.owners[b.o].stat.kills++; this.emit('caught', { o: b.o, by: i.o, x: b.cx, y: b.cy, type: b.type }); } return; }
      const ow = this.owners[b.o], n = SF.SPY.notice[this.diff]; if (ow.ai && i.t < n && i.t + DT >= n) ow.alert = { t: this.tick, x: b.cx, y: b.y + B[b.type].h + 0.7 }; i.t += DT; if (i.t >= this.turning(b)) this.take(b, i.o, i.type);
    }
    take(b, o, spy) {
      const was = b.o, k = this.book(o, spy); k.k++; k.d += (B[b.type].cost || 2000) * b.hp / b.max; this.owners[o].stat.razed++; this.owners[o].stat.taken = (this.owners[o].stat.taken || 0) + 1; this.owners[was].stat.lost++; this.book(was, b.type).l++;
      Object.assign(b, { o, inf: null, tid: 0, repair: false, up: 0, seen: true }); this.pow = this.owners.map(w => this.power(w.id));
      for (const q of this.units) if (q.tid === b.id && q.o === o) { q.tid = 0; if (q.ord.k === 'attack') { q.ord = { k: 'idle' }; q.post = [q.x, q.y]; } } for (const q of this.blds) if (q.tid === b.id && q.o === o) q.tid = 0;
      this.emit('taken', { o: was, by: o, x: b.cx, y: b.cy, type: b.type });
    }
    removeBld(b) { b.hp = 0; this.byId.delete(b.id); this.stamp(b, 0); this.blds = this.blds.filter(x => x !== b); }

    /* ---------- wildlife ---------- */
    /* a tile far from every base, or null; edge: where newcomers enter the map */
    range(edge) {
      const N = this.N; for (let i = 0; i < 40; i++) { let x = 2 + Math.floor(this.rand() * (N - 4)) + 0.5, y = 2 + Math.floor(this.rand() * (N - 4)) + 0.5; if (edge) { if (this.rand() < 0.5) x = x < N / 2 ? 1.5 : N - 1.5; else y = y < N / 2 ? 1.5 : N - 1.5; }
        if (this.calm(x, y, edge ? 9 : 7) && this.owners.every(o => M.hyp(o.home[0] - x, o.home[1] - y) > 11) && !(edge && this.units.some(u => M.hyp(u.x - x, u.y - y) < 10))) return [x, y]; } return null;
    }
    calm(x, y, r) { const t = this.ter[this.tileOf(x, y)]; return !this.isBlocked(x, y) && t !== 5 && !this.blds.some(b => M.hyp(b.cx - x, b.cy - y) < r); }
    addWild(type, x, y, herd) { const d = U[type], p = this.freeNear(x, y), a = this.rand() * 6.2831, u = { id: this.nextId++, type, o: -1, x: p[0], y: p[1], px: p[0], py: p[1], ang: a, ta: a, hp: d.hp, max: d.hp, cd: 0, ord: { k: 'idle' }, herd, to: null, run: 0, next: this.tick + Math.floor(this.rand() * 160), mad: 0, foe: -1, prey: 0, hit: -99, mv: 0 }; this.wild.push(u); this.byId.set(u.id, u); return u; }
    settle() {
      const kind = Object.keys(SF.WILD).find(k => SF.WILD[k].land === this.land); for (let h = 0; h < (SF.HERDS[this.N] || 2); h++) { const p = this.range(); if (!p) continue; const n = 2 + Math.floor(this.rand() * 3); for (let i = 0; i < n; i++) { this.addWild(kind, p[0] + (this.rand() - 0.5) * 3, p[1] + (this.rand() - 0.5) * 3, h); this.wildN++; } }
      this.hunters = 2 + Math.floor(this.rand() * 2) + (this.N >= 80 ? 1 : 0); for (let i = 0; i < this.hunters; i++) { const p = this.range(); if (p) this.addWild('trapper', p[0], p[1], -1 - i); }
    }
    /* somebody hurt an animal or a trapper */
    disturb(e, src) {
      const at = src ? this.pos(src) : [e.x, e.y];
      if (e.hp <= 0) { this.emit('die', { ang: e.ang, x: e.x, y: e.y, o: -1, type: e.type }); this.byId.delete(e.id); if (e.type === 'dragon') this.slay(e, src); const b = U[e.type].bounty, ow = src && this.owners[src.o]; if (b && ow && ow.alive) { ow.credits += b; this.emit('bounty', { o: src.o, x: e.x, y: e.y, n: b, type: e.type }); } }
      else if (U[e.type].wpn && src && src.o >= 0) { e.mad = this.tick + 12 * TK; e.foe = src.o; if (src.id) e.prey = src.id; }
      if (U[e.type].bite) { /* the herd turns on whoever stands close by, and runs from artillery, aircraft and trappers; a wounded animal runs in any case */
        const near = src && src.o >= 0 && !src.bld && !U[src.type].fly && src.hp > 0 && this.dist(e, src) < 9; if (near) this.enrage(e, src); for (const v of this.wild) if (v.hp > 0 && v.herd === e.herd && (!near || v.hp < v.max * 0.3)) this.flee(v, at[0], at[1]); }
    }
    flee(u, x, y) { u.mad = 0; u.prey = 0; u.foe = -1; u.calm = this.tick + 15 * TK; this.bolt(u, x, y); }
    /* armed troops on the ground: what wildlife picks a fight with. Beside a structure nobody is bothered, unless a fight is already on (o: with whom) */
    quarry(v) { const d = U[v.type]; return v.hp > 0 && !d.fly && !!(d.wpn || d.heal); }
    nearest(u, r, o) { let e = null, bd = r; for (const v of this.units) if (Math.abs(v.x - u.x) < r && Math.abs(v.y - u.y) < r && (o === undefined ? !this.blds.some(b => M.hyp(b.cx - v.x, b.cy - v.y) < 6.5) : v.o === o) && this.quarry(v)) { const D = this.dist(u, v); if (D < bd) { bd = D; e = v; } } return e; }
    /* an animal and the herd around it go for somebody */
    enrage(e, v) { const T = this.tick; if (e.mad <= T) this.emit('rage', { o: v.o, x: e.x, y: e.y, type: e.type }); for (const q of this.wild) if (q.hp > q.max * 0.3 && q.herd === e.herd && this.dist(q, e) < 7) { if (q.mad <= T) { q.den = [q.x, q.y]; q.stuck = 0; } q.mad = T + 8 * TK; q.foe = v.o; q.prey = v.id; } }
    charge(u, d) {
      const T = this.tick, done = () => { u.mad = 0; u.prey = 0; u.foe = -1; u.to = null; u.calm = T + 12 * TK; return false; };
      if (u.mad <= T) { if (u.foe >= 0) return done(); if (T < (u.calm || 0) || (T + u.id) % 8) return false; const v = this.nearest(u, d.temper); if (!v) return false; this.enrage(u, v); }
      let e = this.byId.get(u.prey); if (!e || e.bld || e.o !== u.foe || !this.quarry(e) || this.dist(u, e) > 9) { e = this.nearest(u, 4.5, u.foe); if (!e) return done(); u.prey = e.id; }
      if (M.hyp(u.x - u.den[0], u.y - u.den[1]) > 12) return done(); u.to = null; const D = this.dist(u, e), r = d.r + U[e.type].r + 0.25;
      if (D > r) { if (this.walk(u, e.x, e.y, d.run)) u.stuck = 0; else if (++u.stuck > 30) return done(); return true; }
      const a = angDiff(u.ang, M.atan(e.y - u.y, e.x - u.x)); u.ang += Math.max(-0.3, Math.min(0.3, a)); u.ta = u.ang; if (Math.abs(a) < 0.5 && u.cd <= 0) { u.cd = d.bite.cd * (0.9 + this.rand() * 0.2); u.mad = Math.max(u.mad, T + 4 * TK); this.emit('fire', { s: u.type, k: 'bite', x: u.x, y: u.y, tx: e.x, ty: e.y, a: u.ang, o: -1 }); this.damage(e, d.bite.dmg, 'bite', u); } return true;
    }
    /* run away from a point, in the first direction that is open */
    bolt(u, x, y) { const a = M.hyp(u.x - x, u.y - y) < 0.05 ? u.ang : M.atan(u.y - y, u.x - x); for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) for (const L of [6, 3]) { const X = u.x + M.cos(a + t) * L, Y = u.y + M.sin(a + t) * L; if (X > 1 && Y > 1 && X < this.N - 1 && Y < this.N - 1 && this.clear(u.x, u.y, X, Y, 0.25)) { u.to = [X, Y]; u.run = 1; return; } } }
    /* straight ahead, without path finding; false when something is in the way */
    walk(u, x, y, v) {
      const dx = x - u.x, dy = y - u.y, L = M.hyp(dx, dy); if (L < 0.15) return false; const a = angDiff(u.ang, M.atan(dy, dx)); u.ang += Math.max(-0.35, Math.min(0.35, a)); u.ta = u.ang; const s = Math.min(L, v * DT) * Math.max(0, M.cos(a)), ox = u.x, oy = u.y;
      this.nudge(u, dx / L * s, dy / L * s, false); u.mv = 1; return s < 0.001 || M.hyp(u.x - ox, u.y - oy) > s * 0.3;
    }
    stepWild() {
      const T = this.tick; let dead = false; for (const u of this.wild) {
        if (u.hp <= 0) { dead = true; continue; } if (u.type === 'dragon') { this.stepDragon(u); continue; } const d = U[u.type], w = d.wpn; u.px = u.x; u.py = u.y; u.mv = 0; if (u.cd > 0) u.cd -= DT; if (u.hp < u.max && T - u.hit > 15 * TK) u.hp = Math.min(u.max, u.hp + u.max * 0.02 * DT);
        if (this.isBlocked(u.x, u.y)) { const p = this.freeNear(u.x, u.y); u.x += (p[0] - u.x) * 0.2; u.y += (p[1] - u.y) * 0.2; u.to = null; continue; }
        if (w ? this.hunt(u, d, w) : d.bite && this.charge(u, d)) continue;
        if (!w && (T + u.id) % 8 === 0) for (const v of this.units) if (Math.abs(v.x - u.x) < 2.6 && Math.abs(v.y - u.y) < 2.6) { this.bolt(u, v.x, v.y); break; }
        if (u.to) { if (!this.walk(u, u.to[0], u.to[1], u.run ? d.run : d.speed)) { u.to = null; u.run = 0; u.next = T + 40 + Math.floor(this.rand() * 200); } continue; }
        if (T < u.next) continue; u.next = T + 60 + Math.floor(this.rand() * 200); /* stroll: the first of the herd leads, the others stay near it */
        const lead = this.wild.find(v => v.hp > 0 && v.herd === u.herd) || u, r = lead === u ? 6 : 2.5; for (let i = 0; i < 5; i++) { const x = lead.x + (this.rand() - 0.5) * 2 * r, y = lead.y + (this.rand() - 0.5) * 2 * r; if (x > 1 && y > 1 && x < this.N - 1 && y < this.N - 1 && this.calm(x, y, 7) && this.clear(u.x, u.y, x, y, 0.25)) { u.to = [x, y]; break; } }
      }
      if (dead) this.wild = this.wild.filter(u => u.hp > 0);
      if (this.dragon && T >= this.dragon) { this.dragon = 0; this.arrive(); }
      if (T % (45 * TK) === 0) { const n = this.wild.filter(u => !U[u.type].wpn).length, h = this.wild.filter(u => u.type === 'trapper').length; if (n < this.wildN) { const p = this.range(true); if (p) { const k = Object.keys(SF.WILD).find(q => SF.WILD[q].land === this.land), mate = this.wild.find(u => u.type === k); this.addWild(k, p[0], p[1], mate ? mate.herd : 0); } } if (h < this.hunters && this.rand() < 0.3) { const p = this.range(true); if (p) this.addWild('trapper', p[0], p[1], -1 - this.nextId); } }
    }
    /* a trapper with something to do: shoot at troops on its ground, fire back, or stalk an animal now and then */
    hunt(u, d, w) {
      const T = this.tick; let e = null; if (u.mad <= T && u.foe < 0 && T >= (u.calm || 0) && (T + u.id) % 10 === 0) { const v = this.nearest(u, d.temper); if (v) { u.mad = T + 12 * TK; u.foe = v.o; u.prey = v.id; this.emit('rage', { o: v.o, x: u.x, y: u.y, type: u.type }); } }
      if (u.mad > T) { e = this.byId.get(u.prey); if (!e || e.o !== u.foe || e.bld && this.dist(u, e) > w.range || !this.canHit(w, e) || this.dist(u, e) > 12) { e = null; if ((T + u.id) % 5 === 0) { let bd = d.sight; for (const v of this.units) if (v.o === u.foe) { const D = this.dist(u, v); if (D < bd) { bd = D; e = v; } } u.prey = e ? e.id : 0; } } }
      else { if (u.foe >= 0) { u.foe = -1; u.prey = 0; u.calm = T + 6 * TK; u.stalk = T + 30 * TK; } if (!u.stalk) u.stalk = T + (20 + Math.floor(this.rand() * 40)) * TK;
        if (T > u.stalk + 15 * TK) { u.stalk = T + (40 + Math.floor(this.rand() * 40)) * TK; u.prey = 0; }
        if (T >= u.stalk) { e = this.byId.get(u.prey); if (!e && (T + u.id) % 10 === 0) { let bd = 13; for (const v of this.wild) if (v.hp > 0 && !U[v.type].wpn) { const D = this.dist(u, v); if (D < bd) { bd = D; e = v; } } if (e) u.prey = e.id; else u.stalk = 0; } } }
      if (!e) return false; u.to = null; const p = this.pos(e), D = this.dist(u, e);
      if (D > w.range * 0.95) { this.walk(u, p[0], p[1], u.mad > T ? d.run : d.speed); return true; }
      const a = angDiff(u.ang, M.atan(p[1] - u.y, p[0] - u.x)); u.ang += Math.max(-0.3, Math.min(0.3, a)); u.ta = u.ang; if (Math.abs(a) < 0.3 && u.cd <= 0) this.fire(u, w, e); return true;
    }

    /* ---------- the dragon ---------- */
    /* ---------- storms ---------- */
    weather() { const s = this.storm; return s && this.tick >= s.from ? SF.SKY.kinds[s.k] : null; }
    eyes() { const w = this.weather(); return w ? w.sight : 1; }
    drag() { const w = this.weather(); return w ? w.speed : 1; }
    stepSky() {
      const T = this.tick, Y = SF.SKY; let s = this.storm;
      if (!s) { if (T < this.sky - Y.warn * TK) return; const L = Y.lands[this.land], k = L[Math.floor(this.rand() * L.length)]; s = this.storm = { k, from: this.sky, to: this.sky + this.wait(Y.last) }; this.emit('sky', { k, p: 'warn' }); return; }
      if (T === s.from) this.emit('sky', { k: s.k, p: 'on' }); if (T >= s.to) { this.storm = null; this.sky = T + this.wait(Y.gap); this.emit('sky', { k: s.k, p: 'off' }); return; }
      const w = this.weather(); if (w && w.every && (T - s.from) % Math.round(w.every * TK) === 0) this.lightning(w);
    }
    /* a powered coil close by draws the lightning and is charged at once; elsewhere it hits the ground */
    lightning(w) {
      const at = { x: 1 + this.rand() * (this.N - 2), y: 1 + this.rand() * (this.N - 2) }; let rod = null, bd = w.rod; for (const b of this.blds) if (B[b.type].grid && B[b.type].wpn.kind === 'arc' && !b.off) { const d = M.hyp(b.cx - at.x, b.cy - at.y); if (d < bd) { bd = d; rod = b; } }
      if (rod) { rod.cd = 0; this.emit('bolt', { x: rod.cx, y: rod.cy, rod: rod.type }); return; } this.emit('bolt', at);
      for (const e of this.units.concat(this.wild)) if (e.hp > 0) { const d = this.dist(at, e); if (d < w.r) this.damage(e, w.dmg * (1 - 0.5 * d / w.r), 'arc', null); } for (const b of this.blds.slice()) if (this.dist(at, b) < 0.4) this.damage(b, w.dmg, 'arc', null);
    }
    wait(r) { return Math.floor((r[0] + this.rand() * (r[1] - r[0])) * TK); }
    arrive() { const N = this.N, a = this.rand() * (N - 6) + 3, s = Math.floor(this.rand() * 4), u = this.addWild('dragon', 1, 1, -99); [u.x, u.y] = s === 0 ? [1, a] : s === 1 ? [N - 1, a] : s === 2 ? [a, 1] : [a, N - 1]; u.px = u.x; u.py = u.y; u.ang = u.ta = M.atan(N / 2 - u.y, N / 2 - u.x); u.cd = 4; u.rest = 0; this.airborne(u); this.emit('dragon', {}); }
    airborne(u) { u.left = this.tick; u.back = this.tick + this.wait(SF.DRAGON.out); }
    /* The nest: a spot one can walk to, as far as possible from every base and about equally far from all of them, tucked in between ridges or at the edge of the map. */
    hide() {
      const N = this.N, h = this.freeNear(...this.owners[0].home), ok = new Set(this.around(h[0], h[1], N * N)); let best = null, bs = -INF;
      for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) { let free = true, rock = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const k = (y + j) * N + x + i, near = Math.abs(i) < 2 && Math.abs(j) < 2; if (near && (!ok.has(k) || this.ter[k] > 1 || this.bloomMax[k] > 0)) free = false; else if (this.blocked[k]) rock++; }
        if (!free || this.chests.some(c => M.hyp(c.x - x, c.y - y) < 2.5)) continue; const D = this.owners.map(o => M.hyp(o.home[0] - x, o.home[1] - y)), a = Math.min(...D), s = a - 0.5 * (Math.max(...D) - a) * (D.length < 3 ? 1 : 0.4) + Math.min(rock, 14) * 0.45 + (Math.min(x, y, N - x, N - y) < 7 ? 2 : 0) + this.rand() * 4; if (s > bs) { bs = s; best = [x + 0.5, y + 0.5]; } }
      this.nest = best && { x: best[0], y: best[1] };
    }
    /* the wild dragon while it sleeps in its nest, or undefined */
    asleep() { return this.nest ? this.wild.find(u => u.type === 'dragon' && u.hp > 0 && u.rest > this.tick) : undefined; }
    /* a spy on its way to the nest: it waits there unseen until the dragon sleeps, then needs a few seconds beside it */
    stepNest(u, o) {
      const H = this.nest, stop = () => { u.ord = { k: 'idle' }; u.post = [u.x, u.y]; }; if (!H) { stop(); return; }
      if (M.hyp(H.x - u.x, H.y - u.y) > 1.2) { if (this.go(u, H.x, H.y, o.gt)) { stop(); return; } if (this.tick % 20 === u.id % 20) { const m = M.hyp(u.x - (u.lx || 0), u.y - (u.ly || 0)); u.lx = u.x; u.ly = u.y; u.stuck = m < 0.15 ? u.stuck + 1 : 0; if (u.stuck > 12) stop(); } return; }
      const d = this.asleep(); if (!o.at) { o.at = 1; this.emit('nest', { o: u.o, x: H.x, y: H.y, in: !!d }); } if (!d) { o.t = 0; return; } o.t += DT; if (o.t < SF.DRAGON.tame) return;
      u.hp = 0; this.byId.delete(u.id); this.wild = this.wild.filter(w => w !== d); this.byId.delete(d.id); const n = this.addUnit(u.o, 'dragon', d.x, d.y), st = this.owners[u.o].stat; n.hp = d.hp; n.ang = n.ta = d.ang; st.tamed = (st.tamed || 0) + 1; this.emit('tamed', { o: u.o, x: n.x, y: n.y });
    }
    /* On the wing it never stops: it glides from one random place to the next, about every other time over the structures of a player drawn by lot,
       and breathes fire on whatever comes before its nose. Whoever hurts it is hunted for a while. */
    stepDragon(u) {
      const T = this.tick, d = U.dragon, N = this.N; u.px = u.x; u.py = u.y; u.mv = 1; if (u.cd > 0) u.cd -= DT; if (u.hp < u.max && T - u.hit > 20 * TK) u.hp = Math.min(u.max, u.hp + u.max * 0.004 * DT);
      const H = this.nest;
      if (u.rest) { if (T < u.rest && T - u.hit > 2) { u.x += (H.x - u.x) * 0.12; u.y += (H.y - u.y) * 0.12; u.mv = 0; return; } u.rest = 0; u.to = null; this.airborne(u); }
      const F = SF.DRAGON.flee, k = F.filter(q => u.hp < u.max * q).length; if (k > (u.fled || 0)) { /* hurt: away to the far side */ u.mad = 0; u.shy = T + 12 * TK; u.next = u.shy; const x = u.x < N / 2 ? N - 3 : 3, y = u.y < N / 2 ? N - 3 : 3; u.to = this.rand() < 0.5 ? [x, y] : this.rand() < 0.5 ? [x, u.y] : [u.x, y]; } u.fled = k; const shy = u.shy > T;
      let prey = !shy && u.mad > T ? this.byId.get(u.prey) : null; if (prey && (prey.hp <= 0 || this.dist(u, prey) > 12)) prey = null;
      if (!u.to || T > u.next || M.hyp(u.to[0] - u.x, u.to[1] - u.y) < 1.5) { u.to = [2 + this.rand() * (N - 4), 2 + this.rand() * (N - 4)]; u.next = T + 22 * TK; if (this.rand() < 0.5) { const L = this.owners.filter(o => o.alive), o = L[Math.floor(this.rand() * L.length)], b = o && this.blds.filter(q => q.o === o.id); if (b && b.length) { const q = b[Math.floor(this.rand() * b.length)]; u.to = [q.cx, q.cy]; } } }
      const homing = H && !shy && u.mad <= T && T >= u.back; if (homing) { u.to = [H.x, H.y]; u.next = T + 22 * TK; if (M.hyp(H.x - u.x, H.y - u.y) < 1.6) { u.rest = T + Math.min(75 * TK, Math.round((T - u.left) * SF.DRAGON.nest / (1 - SF.DRAGON.nest))); return; } }
      const g = prey ? this.pos(prey) : u.to, L = M.hyp(g[0] - u.x, g[1] - u.y), a = L < 1.2 ? 0 : angDiff(u.ang, M.atan(g[1] - u.y, g[0] - u.x)), v = (shy ? d.run * 1.25 : prey ? d.run : d.speed) * DT; u.ang += Math.max(-0.08, Math.min(0.08, a)); u.ta = u.ang; const cx = M.cos(u.ang), cy = M.sin(u.ang); u.x = Math.max(0.5, Math.min(N - 0.5, u.x + cx * v)); u.y = Math.max(0.5, Math.min(N - 0.5, u.y + cy * v));
      if (shy || homing || u.cd > 0 || T % 3) return; const x = u.x + cx * 2.1, y = u.y + cy * 2.1; let e = null, bd = 1.7; for (const q of this.units) if (q.hp > 0 && q.ord.k !== 'nest') { /* a spy hiding at the nest goes unnoticed */ const D = M.hyp(q.x - x, q.y - y) - (q === prey ? 1 : 0); if (D < bd) { bd = D; e = q; } } if (!e) for (const b of this.blds) { const D = M.hyp(Math.max(b.x - x, 0, x - b.x - B[b.type].w), Math.max(b.y - y, 0, y - b.y - B[b.type].h)); if (D < Math.min(bd, 1.2)) { bd = D; e = b; } }
      if (e && e.bld) this.breathe(u, Math.max(e.x + 0.3, Math.min(e.x + B[e.type].w - 0.3, x)), Math.max(e.y + 0.3, Math.min(e.y + B[e.type].h - 0.3, y)), cx, cy); else if (e) this.breathe(u, e.x, e.y, cx, cy); else if (this.rand() < 0.02) this.breathe(u, x, y, cx, cy);
    }
    breathe(u, x, y, cx, cy) {
      const w = U.dragon.wpn; u.cd = w.cd * (0.8 + this.rand() * 0.8); u.fired = this.tick; this.emit('fire', { s: 'dragon', k: 'breath', x: u.x + cx * 1.2, y: u.y + cy * 1.2, tx: x, ty: y, a: u.ang, o: u.o }); const at = { x, y }, own = e => u.o >= 0 && e.o === u.o;
      for (const v of this.units.concat(this.wild)) if (v !== u && v.hp > 0 && !own(v)) { const D = this.dist(at, v); if (D < w.splash) this.damage(v, w.dmg * (1 - 0.5 * D / w.splash), 'fire', u); } for (const b of this.blds.slice()) if (!own(b) && this.dist(at, b) < 0.3) this.damage(b, w.dmg, 'fire', u);
      for (let i = -1; i < 3; i++) { const k = i * 0.75, X = x + cx * k + (this.rand() - 0.5) * 0.5, Y = y + cy * k + (this.rand() - 0.5) * 0.5; this.ignite(X, Y, u.o); }
    }
    /* o: the player whose tamed dragon lit it; that fire spares their own side */
    ignite(x, y, o) { if (x < 0 || y < 0 || x >= this.N || y >= this.N || this.ter[this.tileOf(x, y)] === 3 || this.fires.length > 80) return; this.fires.push({ x, y, o: o >= 0 ? o : -1, t: this.tick + Math.round(SF.DRAGON.burn * (0.8 + this.rand() * 0.4) * TK) }); }
    /* everything on the ground beside a fire burns, once however many fires there are; only the flames of a tamed dragon know friends */
    stepFires() {
      const T = this.tick, R = SF.DRAGON.r, F = this.fires = this.fires.filter(f => f.t > T), h = SF.DRAGON.dps * 0.5; if (!F.length || T % 10) return; const near = e => F.some(f => !(f.o >= 0 && f.o === e.o) && Math.abs(f.x - (e.bld ? e.cx : e.x)) < 3 && Math.abs(f.y - (e.bld ? e.cy : e.y)) < 3 && this.dist(f, e) < (e.bld ? 0.2 : R));
      for (const e of this.units.concat(this.wild)) if (e.hp > 0 && !U[e.type].fly && near(e)) this.damage(e, h, 'fire', null); for (const b of this.blds.slice()) if (near(b)) this.damage(b, h, 'fire', null);
    }

    /* ---------- step ---------- */
    step() {
      if (this.over) return; const T = ++this.tick;
      if (T % 10 === 1 || !this.pow.length) this.pow = this.owners.map(o => this.power(o.id));
      for (const o of this.owners) if (o.alive) { this.produce(o); if (o.ai) SF.think(this, o); }
      for (const b of this.blds.slice()) this.stepBld(b);
      for (const u of this.units) { u.px = u.x; u.py = u.y; u.mv = 0; }
      for (const u of this.units) if (u.hp > 0) this.stepUnit(u);
      this.stepWild(); if (this.sky) this.stepSky();
      if (this.fires.length) this.stepFires(); if (this.powers.length) this.stepPowers(); this.stepShots(); this.units = this.units.filter(u => u.hp > 0); this.separate();
      if (T % 5 === 0) { this.vision(); this.treasure(); } if (T % (10 * TK) === 1) this.record();
      if (T % 40 === 0) { for (let i = 0; i < this.bloom.length; i++) if (this.bloomMax[i] > 0 && this.bloom[i] < this.bloomMax[i]) this.bloom[i] = Math.min(this.bloomMax[i], this.bloom[i] + 1.6); this.checkEnd(); }
    }
    /* one point of the match statistics every ten seconds */
    record() { this.hist.push(this.owners.map(o => { let a = 0, n = 0; for (const u of this.units) if (u.o === o.id && !U[u.type].cargo && !U[u.type].founds) a += U[u.type].cost; for (const b of this.blds) if (b.o === o.id) n++; return [a, Math.round(o.stat.salt), n, o.stat.kills + o.stat.razed]; })); }
    produce(o) {
      const low = this.pow[o.id].low ? 0.5 : 1; if (o.charge < 1) { let lv = -1; for (const b of this.blds) if (b.o === o.id && B[b.type].role === 'loft') lv = Math.max(lv, b.lv || 0); if (lv >= 0) { o.charge += DT * low * (1 + SF.LEVEL.charge * lv) / SF.POWER[o.f].cd; if (o.charge >= 1) { o.charge = 1; this.emit('charged', { o: o.id }); } } }
      for (const c of ['b', 'i', 'v']) { const it = o.q[c][0]; if (!it || (c === 'b' && o.ready)) continue; const from = c === 'b' ? 'anchor' : c === 'i' ? 'muster' : 'dock', n = this.strength(o.id, from); if (!n) continue;
        it.p += DT * low * n; const d = c === 'b' ? B[it.t] : U[it.t];
        if (it.p >= d.time) { o.q[c].shift(); if (c === 'b') { o.ready = it.t; this.emit('ready', { o: o.id, type: it.t }); } else { const all = this.blds.filter(b => b.o === o.id && B[b.type].role === from), like = all.filter(b => B[b.type].f === d.f), ps = like.length ? like : all, b = ps[o.made++ % ps.length]; this.spawn(o.id, it.t, b); this.emit('unit', { o: o.id, type: it.t, x: b.cx, y: b.cy }); } } }
    }
    stepBld(b) {
      if (b.hp <= 0) return; if (b.inf) this.stepInside(b); const d = B[b.type], o = this.owners[b.o];
      if (b.repair) { if (b.hp >= b.max) b.repair = false; else { const c = d.cost ? d.cost * 0.4 * (b.max * 0.04 * DT) / b.max : 0.3 * DT * 10; if (o.credits >= c) { o.credits -= c; b.hp = Math.min(b.max, b.hp + b.max * 0.04 * DT); } } }
      const m = SF.FACTIONS[o.f].mend.bld; if (m && b.hp < b.max && this.tick - b.hit > 8 * TK) b.hp = Math.min(b.max, b.hp + b.max * m * DT);
      if (b.up) { b.up += DT * (this.pow[b.o] && this.pow[b.o].low ? 0.5 : 1) / Math.max(8, d.time * 1.5); if (b.up >= 1) { b.up = 0; b.lv = (b.lv || 0) + 1; const x = Math.round(d.hp * SF.LEVEL.hp); b.max += x; b.hp += x; this.emit('upgraded', { o: b.o, type: b.type, lv: b.lv, x: b.cx, y: b.cy }); } }
      if (d.role === 'silo' && !((b.load || 0) >= 1)) { b.load = (b.load || 0) + DT * (this.pow[b.o] && this.pow[b.o].low ? 0.5 : 1) * (1 + SF.LEVEL.charge * (b.lv || 0)) / SF.NUKE.time; if (b.load >= 1) { b.load = 1; this.emit('armed', { o: b.o, x: b.cx, y: b.cy }); } }
      if (!d.wpn || this.tick - b.born < TK) return; const w = d.wpn, far = this.reach(b, w); if (b.cd > 0) { const y = w.kind === 'arc' && this.weather(); b.cd -= DT * (y && y.charge || 1); } if (d.grid && this.pow[b.o] && this.pow[b.o].low) { b.off = 1; return; } b.off = 0;
      let e = b.tid && this.byId.get(b.tid); if (e && (this.dist(b, e) > far || (w.min && this.dist(b, e) < w.min))) e = null; if (!e && (this.tick + b.id) % 5 === 0) e = this.acquire(b, w, far); b.tid = e ? e.id : 0;
      if (e) { const p = this.pos(e), want = M.atan(p[1] - b.cy, p[0] - b.cx), a = angDiff(b.ang, want); b.ang += Math.max(-0.35, Math.min(0.35, a)); if (Math.abs(a) < 0.3 && b.cd <= 0) this.fire(b, w, e); }
    }
    stepUnit(u) {
      const d = U[u.type], w = d.wpn, o = u.ord, far = w ? this.reach(u, w) : 0; if (u.cd > 0) u.cd -= DT; if (u.rank >= 2 && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * 0.012 * DT);
      const m = SF.FACTIONS[this.owners[u.o].f].mend[d.cat]; if (m && u.hp < u.max && this.tick - u.hit > 8 * TK) u.hp = Math.min(u.max, u.hp + u.max * m * DT);
      if (!d.fly && this.isBlocked(u.x, u.y)) { const p = this.freeNear(u.x, u.y), L = M.hyp(p[0] - u.x, p[1] - u.y) || 1; u.x += (p[0] - u.x) / L * 0.12; u.y += (p[1] - u.y) / L * 0.12; u.los = undefined; return; }
      if (o.k === 'found') return this.stepFound(u, o); if (o.k === 'sneak') return this.stepSneak(u, o); if (o.k === 'nest') return this.stepNest(u, o);
      if (d.cargo && o.k === 'harvest') return this.stepRaker(u, d);
      if (d.heal) this.stepMend(u, d);
      let e = u.tid ? this.byId.get(u.tid) : null; if (!e) u.tid = 0;
      if (o.k === 'attack') { if (!e) { u.ord = { k: 'idle' }; u.post = [u.x, u.y]; return; } }
      else if (w && (this.tick + u.id) % 8 === 0) {
        if (o.k === 'move') { e = d.turret ? this.acquire(u, w, far) : null; }
        else { const near = this.acquire(u, w, far); if (near) e = near; else if (!e || o.k === 'amove') e = this.acquire(u, w, Math.max(d.sight * this.eyes(), far)); if (o.k === 'idle' && e && M.hyp(u.x - u.post[0], u.y - u.post[1]) > 6) e = null; }
        u.tid = e ? e.id : 0;
      }
      let moving = false;
      if (o.k === 'move' || (o.k === 'amove' && !e)) { moving = true; this.travel(u, o); }
      else if (o.k === 'idle' && !e && M.hyp(u.x - u.post[0], u.y - u.post[1]) > 1.6) { moving = true; if (this.go(u, u.post[0], u.post[1], this.tileOf(u.post[0], u.post[1])) || ++u.stuck > 200) { u.post = [u.x, u.y]; u.stuck = 0; } }
      if (e && w) {
        const D = this.dist(u, e), p = this.pos(e), want = M.atan(p[1] - u.y, p[0] - u.x);
        if (o.k !== 'move') { if (D > far * 0.95) { if (this.go(u, p[0], p[1], this.tileOf(p[0], p[1])) && o.k !== 'attack') u.tid = 0; moving = true; } else if (w.min && D < w.min) { this.go(u, u.x - M.cos(want) * 2, u.y - M.sin(want) * 2, this.tileOf(...this.freeNear(u.x - M.cos(want) * 2, u.y - M.sin(want) * 2))); moving = true; } }
        let al; if (d.turret) { al = angDiff(u.ta, want); u.ta += Math.max(-0.25, Math.min(0.25, al)); } else { if (!moving) { al = angDiff(u.ang, want); u.ang += Math.max(-0.3, Math.min(0.3, al)); } else al = angDiff(u.ang, want); }
        if (D <= far && !(w.min && D < w.min) && Math.abs(al) < 0.35 && u.cd <= 0) this.fire(u, w, e);
      } else if (d.turret) u.ta += Math.max(-0.12, Math.min(0.12, angDiff(u.ta, u.ang)));
    }
    travel(u, o) {
      const L = M.hyp(o.x - u.x, o.y - u.y), done = () => { u.ord = { k: 'idle' }; u.post = [u.x, u.y]; u.stuck = 0; };
      if (L < 0.12) return done(); if (this.go(u, o.x, o.y, o.gt)) { if (o.det || !this.detour(u, o)) done(); return; }
      const near = L < 2.5; if (this.tick % 10 === u.id % 10) { const m = M.hyp(u.x - (u.lx || 0), u.y - (u.ly || 0)); u.lx = u.x; u.ly = u.y; if (m < U[u.type].speed * 0.5 * 0.2) u.stuck++; else u.stuck = Math.max(0, u.stuck - 1); if (u.stuck > (near ? 2 : 16)) done(); }
    }
    stepMend(u, d) {
      if ((this.tick + u.id) % 10) return; let best = null, bf = 1; for (const e of this.units) if (e.o === u.o && e !== u && e.hp < e.max && M.hyp(e.x - u.x, e.y - u.y) < 3.5 && e.hp / e.max < bf) { bf = e.hp / e.max; best = e; }
      if (best) { best.hp = Math.min(best.max, best.hp + d.heal * 0.5); this.emit('heal', { x: best.x, y: best.y, sx: u.x, sy: u.y, o: u.o }); }
      else if (u.ord.k === 'idle') { let n = null, nd = 9; for (const e of this.units) if (e.o === u.o && e !== u && e.hp < e.max * 0.95) { const D = M.hyp(e.x - u.x, e.y - u.y); if (D < nd) { nd = D; n = e; } } if (n) this.setMove(u, 'move', n.x + (u.x > n.x ? 0.8 : -0.8), n.y); }
    }
    /* whoever reaches a chest first, on foot, on wheels or in the air, gets the salt at once */
    treasure() {
      if (!this.chests.length) return; const left = []; for (const c of this.chests) { let w = null, bd = 0.9; for (const u of this.units) { const d = M.hyp(u.x - c.x, u.y - c.y); if (d < bd) { bd = d; w = u.o; } }
        if (w === null) { const b = this.byId.get(this.occ[this.tileOf(c.x, c.y)]); if (b) w = b.o; } if (w === null) { left.push(c); continue; } const o = this.owners[w]; o.credits += SF.CHEST; o.stat.chests = (o.stat.chests || 0) + 1; this.emit('chest', { o: w, x: c.x, y: c.y }); }
      this.chests = left;
    }
    findBloom(u, ref) {
      const lure = this.owners[u.o].ai ? 7 : 0; /* people decide for themselves whether a goldbloom field is worth the risk */
      let best = -1, bs = INF; const N = this.N; for (let i = 0; i < this.bloom.length; i++) { if (this.bloom[i] < 25 || this.blocked[i]) continue; const x = i % N + 0.5, y = ((i / N) | 0) + 0.5, s = M.hyp(x - u.x, y - u.y) + M.hyp(x - ref[0], y - ref[1]) * 1.3 - Math.min(this.bloom[i], 200) * 0.005 - this.gold[i] * lure; if (s >= bs) continue; if (this.units.some(v => v !== u && v.ord.f === i && v.o === u.o)) continue; bs = s; best = i; } return best;
    }
    stepRaker(u, d) {
      const o = u.ord, N = this.N; let press = null, pd = INF; for (const b of this.blds) if (b.o === u.o && B[b.type].role === 'press') { const D = M.hyp(b.cx - u.x, b.cy - u.y); if (D < pd) { pd = D; press = b; } }
      if (!press) return; if (u.cargo >= d.cargo) o.home = 1;
      if (o.home) { if (u.cargo <= 0) { o.home = 0; u.los = undefined; return; }
        const y = press.y + B[press.type].h, dk = this.isBlocked(press.cx, y + 0.5) ? this.freeNear(press.cx, y + 0.5) : [press.cx, y + 0.5];
        if (M.hyp(dk[0] - u.x, dk[1] - u.y) > 1.5) { this.go(u, dk[0], dk[1], this.tileOf(dk[0], dk[1])); return; }
        const a = Math.min(u.cargo, 240 * DT), ow = this.owners[u.o], gd = a * (u.gold || 0) / u.cargo, g = (a + gd * (SF.RICH - 1)) * (ow.ai ? SF.DIFF[this.diff].income : 1) * (1 + SF.LEVEL.salt * (press.lv || 0)); u.gold = (u.gold || 0) - gd; u.cargo -= a; if (u.cargo <= 0) u.gold = 0; ow.credits += g; ow.stat.salt += g; if (this.tick % 10 === 0) this.emit('unload', { o: u.o, x: press.cx, y: press.cy }); return; }
      if (o.f === undefined || o.f < 0 || this.bloom[o.f] < 1) { if (o.f === -1 && (this.tick + u.id) % 40) return; o.f = this.findBloom(u, [press.cx, press.cy]); u.los = undefined; if (o.f < 0) { if (u.cargo > 0) o.home = 1; return; } }
      const x = o.f % N + 0.5, y = ((o.f / N) | 0) + 0.5; if (M.hyp(x - u.x, y - u.y) > 0.6) { if (this.go(u, x, y, o.f)) o.f = -1; else if (this.tick % 20 === u.id % 20) { const m = M.hyp(u.x - (u.lx || 0), u.y - (u.ly || 0)); u.lx = u.x; u.ly = u.y; u.stuck = m < 0.3 ? u.stuck + 1 : 0; if (u.stuck > 4) { u.stuck = 0; o.f = undefined; } } return; }
      const a = Math.min(42 * DT, this.bloom[o.f], d.cargo - u.cargo); this.bloom[o.f] -= a; u.cargo += a; if (this.gold[o.f]) u.gold = (u.gold || 0) + a; u.dig = this.tick;
    }
    stepShots() {
      const out = []; for (const s of this.shots) { s.px = s.x; s.py = s.y; s.i++; const e = this.byId.get(s.tid); if ((s.k === 'pierce' || s.k === 'flak') && e) { const p = this.pos(e); s.tx = p[0]; s.ty = p[1]; } const t = s.i / s.n; s.x = s.x0 + (s.tx - s.x0) * t; s.y = s.y0 + (s.ty - s.y0) * t; if (s.i < s.n) { out.push(s); continue; }
        const src = s.pw ? { type: 'power', o: s.o, bld: true, cx: s.x0, cy: s.y0, hp: 0 } : this.byId.get(s.src) || { type: s.st, o: s.o, bld: true, cx: s.x0, cy: s.y0, hp: 0 }; this.emit('hit', { k: s.k, x: s.tx, y: s.ty });
        if (!s.sp) { if (e) this.damage(e, s.dmg, s.k, src); continue; }
        const at = { x: s.tx, y: s.ty }; for (const v of this.units.concat(this.wild)) if (v.o !== s.o && !U[v.type].fly) { const D = this.dist(at, v); if (D < s.sp) this.damage(v, s.dmg * (1 - 0.6 * D / s.sp), s.k, src); }
        for (const v of this.blds.slice()) if (v.o !== s.o && this.dist(at, v) < 0.15) this.damage(v, s.dmg, s.k, src); }
      this.shots = out;
    }
    separate() {
      const N = this.N, H = this.head.fill(-1), us = this.units, nx = new Int32Array(us.length); for (let i = 0; i < us.length; i++) { const t = this.tileOf(us[i].x, us[i].y); nx[i] = H[t]; H[t] = i; }
      for (let i = 0; i < us.length; i++) { const a = us[i], da = U[a.type], X = a.x | 0, Y = a.y | 0;
        for (let y = Math.max(0, Y - 1); y <= Math.min(N - 1, Y + 1); y++) for (let x = Math.max(0, X - 1); x <= Math.min(N - 1, X + 1); x++) for (let j = H[y * N + x]; j >= 0; j = nx[j]) { if (j <= i) continue; const b = us[j], db = U[b.type]; if (!da.fly !== !db.fly) continue;
          let dx = b.x - a.x, dy = b.y - a.y, L = M.hyp(dx, dy); const R = da.r + db.r; if (L >= R) continue; if (L < 0.01) { dx = this.rand() - 0.5; dy = this.rand() - 0.5; L = M.hyp(dx, dy) || 1; }
          const p = Math.min(0.12, (R - L) * 0.4), ma = da.r * da.r * (a.mv ? 1 : 0.8), mb = db.r * db.r * (b.mv ? 1 : 0.8), k = mb / (ma + mb); dx /= L; dy /= L;
          const s = a.mv && b.mv ? 0.35 : 0; /* sidestep so head-on traffic passes */
          this.nudge(a, (-dx - dy * s) * p * k, (-dy + dx * s) * p * k, da.fly); this.nudge(b, (dx + dy * s) * p * (1 - k), (dy - dx * s) * p * (1 - k), db.fly); } }
    }
    vision() {
      const N = this.N, me = this.me, v = this.vis.fill(0); const see = (E, mine, x, y, r) => { const r2 = r * r; for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(N - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) { const a = i + 0.5 - x, b = j + 0.5 - y; if (a * a + b * b <= r2) { E[j * N + i] = 1; if (mine) v[j * N + i] = 1; } } };
      const F = this.eyes(), track = o => o === me || this.owners[o].human;
      for (const u of this.units) if (track(u.o)) see(this.explored(u.o), u.o === me, u.x, u.y, (U[u.type].sight + (this.high(u) ? SF.HILL.sight : 0)) * F); for (const b of this.blds) if (track(b.o)) see(this.explored(b.o), b.o === me, b.cx, b.cy, (B[b.type].sight + 1) * F); for (const b of this.blds) if (b.inf && track(b.inf.o)) see(this.explored(b.inf.o), b.inf.o === me, b.cx, b.cy, B[b.type].sight * F); /* a spy inside reports what the structure sees */
      for (const p of this.powers) if (p.k === 'nuke' && track(p.o) && this.tick - p.t > (SF.NUKE.fly - 1.5) * TK) see(this.explored(p.o), p.o === me, p.x, p.y, SF.NUKE.r);
      for (const b of this.blds) if (b.o !== me && !b.seen) { const d = B[b.type]; for (let y = b.y; y < b.y + d.h; y++) for (let x = b.x; x < b.x + d.w; x++) if (v[y * N + x]) b.seen = true; }
    }
    visible(x, y) { return this.vis[this.tileOf(x, y)] === 1; }
    eliminate(o) {
      if (!o.alive) return; o.alive = false; o.q = { b: [], i: [], v: [] }; o.ready = null; this.emit('fallen', { o: o.id });
      for (const u of this.units) if (u.o === o.id && u.type === 'dragon' && u.hp > 0) { const d = this.addWild('dragon', 1, 1, -99); d.x = d.px = u.x; d.y = d.py = u.y; d.ang = d.ta = u.ang; d.hp = u.hp; d.rest = 0; this.airborne(d); u.hp = 0; this.byId.delete(u.id); } /* a tamed dragon goes wild again */
      for (const u of this.units) if (u.o === o.id && u.hp > 0) { u.hp = 0; this.byId.delete(u.id); this.emit('die', { x: u.x, y: u.y, o: u.o, type: u.type, ang: u.ang }); }
      for (const b of this.blds.slice()) if (b.o === o.id) { this.emit('die', { x: b.cx, y: b.cy, o: b.o, bld: true, type: b.type }); this.removeBld(b); }
      this.units = this.units.filter(u => u.hp > 0);
    }
    checkEnd() {
      for (const o of this.owners) if (o.alive && !this.blds.some(b => b.o === o.id && !B[b.type].turret) && !this.units.some(u => u.o === o.id && U[u.type].founds)) this.eliminate(o);
      const al = this.owners.filter(o => o.alive);
      if (this.mp) { if (al.length <= 1 || !al.some(o => o.human)) this.over = al.length === 1 && al[0].id === this.me ? 'victory' : 'defeat'; } /* same tick on every device */
      else if (!this.owners[0].alive) this.over = 'defeat'; else if (al.length === 1) this.over = 'victory';
    }
  }
  SF.Sim = Sim;
})();
