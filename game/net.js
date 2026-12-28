/* Saltfront - online play. Players who enter the same code meet in a room on public MQTT relays.
   Every device runs the same simulation; only commands travel, in numbered turns ("lockstep").
   The code never leaves the device: it is stretched into an encryption key and an unguessable topic name. */
(function () {
  const TICKS = 3, DELAY = 3, DROP = 30000, MAX = 4; /* one turn = 3 ticks = 150 ms; commands run 3 turns later */
  SF.RELAYS = SF.RELAYS || ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt']; /* all are used at once; any one shared relay is enough */
  const enc = new TextEncoder(), dec = new TextDecoder(), rnd = n => crypto.getRandomValues(new Uint8Array(n)), hex = a => Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  SF.cleanCode = c => String(c).normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 24);
  SF.newCode = () => Array.from(rnd(6), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b & 31]).join('');

  /* ---- minimal MQTT 3.1.1 client over WebSocket (QoS 0) ---- */
  class Relay {
    constructor(url, topic, onData, onState) { Object.assign(this, { url, topic, onData, onState, up: false, heard: 0, wait: 1000, dead: false, buf: new Uint8Array(0) }); this.open(); }
    static str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
    static pack(type, head, body) { const n = head.length + (body ? body.length : 0), len = []; let x = n; do { let b = x & 127; x >>= 7; len.push(x ? b | 128 : b); } while (x); const o = new Uint8Array(1 + len.length + n); o[0] = type; o.set(len, 1); o.set(head, 1 + len.length); if (body) o.set(body, 1 + len.length + head.length); return o; }
    open() {
      if (this.dead) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.retry(); return; } ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0); const born = Date.now(); let last = born, pinged = born;
      ws.onopen = () => ws.send(Relay.pack(0x10, [...Relay.str('MQTT'), 4, 2, 0, 30, ...Relay.str('sf' + hex(rnd(9)))]));
      ws.onmessage = e => { last = Date.now(); if (this.ws === ws && e.data instanceof ArrayBuffer) this.feed(new Uint8Array(e.data)); };
      const gone = () => { if (this.ws !== ws) return; clearInterval(tm); this.ws = null; this.set(false); this.retry(); }; ws.onclose = gone; ws.onerror = () => { try { ws.close(); } catch (e) { /* closed */ } };
      const tm = setInterval(() => { const n = Date.now(); if (n - last > 12000) { gone(); try { ws.close(); } catch (e) { /* closed */ } return; } if (this.up && n - pinged > 4000) { pinged = n; this.raw(new Uint8Array([0xC0, 0])); } }, 1000); this.tm = tm;
    }
    retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.wait); this.wait = Math.min(8000, this.wait * 1.6); }
    set(up) { if (this.up !== up) { this.up = up; this.onState(); } }
    raw(b) { if (this.ws && this.ws.readyState === 1) this.ws.send(b); }
    send(body) { if (this.up) this.raw(Relay.pack(0x30, Relay.str(this.topic), body)); }
    feed(d) {
      const j = new Uint8Array(this.buf.length + d.length); j.set(this.buf); j.set(d, this.buf.length); let p = 0;
      for (;;) { let q = p + 1, n = 0, sh = 0, b = 128; while (q < j.length && b & 128 && sh < 28) { b = j[q++]; n += (b & 127) * Math.pow(2, sh); sh += 7; } if (b & 128 || q + n > j.length) break; this.packet(j[p], j.subarray(q, q + n)); p = q + n; }
      this.buf = j.slice(p); if (this.buf.length > 262144) this.buf = new Uint8Array(0);
    }
    packet(t, b) {
      this.heard = Date.now(); t >>= 4; if (t === 2) { if (b[1] === 0) this.raw(Relay.pack(0x82, [0, 1, ...Relay.str(this.topic), 0])); else this.ws.close(); } else if (t === 9) { this.wait = 1000; this.set(true); }
      else if (t === 3 && b.length > 2) { const n = b[0] * 256 + b[1]; if (b.length > n + 2) this.onData(b.slice(n + 2)); }
    }
    close() { this.dead = true; clearInterval(this.tm); clearTimeout(this.rt); const w = this.ws; this.ws = null; if (w) { try { if (w.readyState === 1) w.send(new Uint8Array([0xE0, 0])); w.close(); } catch (e) { /* closed */ } } }
  }

  const fid = f => f === 1 || f === 2 ? f : 0; /* faction number from an untrusted message */
  /* ---- room: lobby first, then the match itself ---- */
  SF.Room = class {
    constructor(code, on) { /* on.change() lobby changed, on.start(config) match begins */
      Object.assign(this, { code, on, id: hex(rnd(6)), state: 'connecting', relays: [], peers: new Map(), list: [], host: null, opt: null, note: '', q: Promise.resolve(), p: Promise.resolve(), born: 0, closed: false, fac: 0, seenAt: Date.now(), polled: Date.now() });
      this.init().catch(() => { this.state = 'failed'; this.note = 'This device cannot open a secure connection.'; this.on.change(); });
    }
    async init() {
      const k = await crypto.subtle.importKey('raw', enc.encode(this.code), 'PBKDF2', false, ['deriveBits']), bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('saltfront room'), iterations: 150000 }, k, 384));
      this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); if (this.closed) return;
      const topic = 'saltfront/' + hex(bits.slice(32)); this.relays = SF.RELAYS.map(u => new Relay(u, topic, d => this.receive(d), () => this.linked())); this.tm = setInterval(() => this.poll(), 250);
    }
    get online() { return this.relays.some(r => r.up && Date.now() - r.heard < 11000); }
    linked() { if (this.state === 'connecting' && this.online) { this.state = 'lobby'; this.born = Date.now(); } this.on.change(); }
    /* encryption is asynchronous; the two queues keep messages in order */
    send(m) { const s = enc.encode(JSON.stringify(m)); this.q = this.q.then(async () => { const iv = rnd(12), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, s)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); for (const r of this.relays) r.send(o); }).catch(() => {}); return this.q; }
    receive(d) { if (d.length < 29 || d.length > 60000) return; this.p = this.p.then(async () => { let m; try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)))); } catch (e) { return; } if (!this.closed && m && typeof m === 'object') this.handle(m); }).catch(e => console.error(e)); }
    get isHost() { return this.host === this.id; }

    handle(m) {
      if (m.t === 'hi' && typeof m.id === 'string' && m.id !== this.id) {
        if (this.state === 'play') { if (this.isHost && !this.over) this.send(this.go.list.includes(m.id) ? this.go : { t: 'busy' }); return; }
        const fresh = !this.peers.has(m.id); this.peers.set(m.id, { at: Date.now(), v: m.v, f: fid(m.f) }); if (m.host) { if (this.isHost && this.id < m.id) return; this.host = m.id; this.list = Array.isArray(m.list) ? m.list.slice(0, MAX) : []; this.opt = m.opt; } if (this.isHost) this.members(); if (fresh) this.hello(); this.on.change();
      } else if (m.t === 'bye' && this.state !== 'play') { this.peers.delete(m.id); if (this.host === m.id) { this.host = null; this.list = []; this.born = Date.now(); } if (this.isHost) this.members(); this.on.change(); }
      else if (m.t === 'busy' && this.state === 'lobby' && !this.isHost) { this.busy = Date.now(); this.on.change(); }
      else if (m.t === 'go' && this.state === 'lobby' && Array.isArray(m.list) && m.list.includes(this.id) && m.v === SF.VERSION) this.begin(m);
      else if (this.state === 'play' && m.g === this.go.g) this.match(m);
    }
    hello() { this.send({ t: 'hi', id: this.id, v: SF.VERSION, f: this.fac, host: this.isHost, list: this.isHost ? this.list : undefined, opt: this.isHost ? this.opt : undefined }); }
    members() { const ok = id => id === this.id || (this.peers.has(id) && this.peers.get(id).v === SF.VERSION); this.list = this.list.filter(ok); if (!this.list.includes(this.id)) this.list.unshift(this.id); for (const id of this.peers.keys()) if (ok(id) && !this.list.includes(id) && this.list.length < MAX) this.list.push(id); }
    get mismatch() { for (const p of this.peers.values()) if (p.v !== SF.VERSION) return true; return false; }
    setFac(f) { this.fac = fid(f); this.hello(); }
    facOf(id) { return id === this.id ? this.fac : this.peers.has(id) ? this.peers.get(id).f : 0; }
    setOpt(o) { this.opt = o; if (this.isHost) this.hello(); }
    poll() {
      const n = Date.now(), gap = n - this.polled; this.polled = n; if (this.online && gap < 5000) this.seenAt = n;
      if (this.state === 'lobby') { for (const [id, p] of this.peers) if (n - p.at > 7000) { if (gap > 3000) p.at = n; else { this.peers.delete(id); if (this.host === id) { this.host = null; this.list = []; this.born = n; } if (this.isHost) this.members(); this.on.change(); } }
        if (this.busy && n - this.busy > 6000) { this.busy = 0; this.on.change(); } if (!this.host && this.online && !this.busy && n - this.born > 2500) { this.host = this.id; this.members(); this.on.change(); this.hello(); } if (n - (this.said || 0) > 1200) { this.said = n; this.hello(); } }
      else if (this.state === 'play') this.watch(n);
    }
    start() { if (!this.isHost || this.list.length < 2) return; const go = { t: 'go', v: SF.VERSION, g: hex(rnd(6)), seed: (rnd(4).reduce((a, b) => a * 256 + b, 0) >>> 1), list: this.list.slice(), f: this.list.map(id => this.facOf(id)), opt: this.opt }; this.send(go); this.begin(go); }

    /* ---- lockstep ---- */
    begin(go) {
      const o = go.opt || {}, H = go.list.length; if (H < 2 || H > MAX) return; this.go = go; this.state = 'play'; this.me = go.list.indexOf(this.id); this.turns = go.list.map(() => { const a = []; for (let i = 0; i < DELAY; i++) a[i] = []; return a; }); this.quit = go.list.map(() => Infinity); this.drops = {}; this.hashes = {}; this.theirs = go.list.map(() => ({})); this.out = []; this.turn = 0; this.stall = 0; this.lost = null; this.over = false; this.seenAt = Date.now();
      this.on.start({ factions: go.list.map((_, i) => fid((go.f || [])[i])), size: SF.SIZES[o.size] || 64, seed: go.seed >>> 0, humans: H, me: this.me, enemies: Math.max(0, Math.min(MAX - H, o.enemies | 0)), diff: SF.DIFF[o.diff] ? o.diff : 'easy', credits: [2500, 4000, 8000].includes(o.credits) ? o.credits : 4000, land: [0, 1, 2, 3].includes(o.land) ? o.land : -1 });
    }
    push(c) { if (this.out.length < 40) this.out.push(JSON.parse(JSON.stringify(c))); }
    missing(n) { const L = []; for (let p = 0; p < this.turns.length; p++) if (n <= this.quit[p] && this.drops[p] === undefined && !this.turns[p][n]) L.push(p); return L; }
    share(p, from, to) { const c = []; for (let i = from; i <= to && this.turns[p][i]; i++) c.push(this.turns[p][i]); if (c.length) this.send({ t: 't', g: this.go.g, p, n: from, c, h: p === this.me ? this.lastHash : undefined }); }
    /* Called when the simulation reaches a turn boundary. Applies everyone's commands, or returns false to wait. */
    advance(S) {
      if (this.lost) return false; const n = S.tick / TICKS; this.turn = n; if (this.missing(n).length) { if (!this.stall) this.stall = Date.now(); return false; } this.stall = 0;
      if (n % 20 === 0) { this.hashes[n] = S.hash(); delete this.hashes[n - 400]; this.lastHash = [n, this.hashes[n]]; this.compare(n); }
      for (let p = 0; p < this.turns.length; p++) { if (this.drops[p] !== undefined) { if (this.drops[p] <= n && this.quit[p] > n) { this.quit[p] = n; S.cmd(p, { k: 'quit' }); } if (this.drops[p] <= n) continue; } for (const c of this.turns[p][n] || []) { S.cmd(p, c); if (c && c.k === 'quit') this.quit[p] = Math.min(this.quit[p], n); } }
      const m = this.turns[this.me], k = n + DELAY; if (!m[k] && this.quit[this.me] === Infinity) { m[k] = this.out; this.out = []; } this.share(this.me, Math.max(0, k - 2), k); return true;
    }
    match(m) {
      const P = this.turns.length, slot = p => Number.isInteger(p) && p >= 0 && p < P;
      if (m.t === 't' && slot(m.p) && m.p !== this.me && Number.isInteger(m.n) && m.n >= 0 && Array.isArray(m.c)) { m.c.slice(0, 80).forEach((c, i) => { const n = m.n + i; if (n < this.turn + 4000 && !this.turns[m.p][n] && Array.isArray(c)) this.turns[m.p][n] = c.slice(0, 41); }); if (Array.isArray(m.h)) { this.theirs[m.p][m.h[0]] = m.h[1]; this.compare(m.h[0]); } }
      else if (m.t === 'need' && Number.isInteger(m.n) && m.n >= 0 && Array.isArray(m.w)) { for (const p of m.w.slice(0, MAX)) if (slot(p)) { if (this.drops[p] !== undefined) this.send({ t: 'drop', g: this.go.g, p, n: this.drops[p] }); this.share(p, m.n, m.n + 60); } }
      else if (m.t === 'drop' && slot(m.p) && Number.isInteger(m.n) && this.drops[m.p] === undefined) { if (m.p === this.me) this.lost = 'You were away too long and left the match.'; else this.drops[m.p] = m.n; }
    }
    compare(n) { const h = this.hashes[n]; if (h === undefined) return; for (const t of this.theirs) { if (t[n] !== undefined && t[n] !== h) this.lost = 'The devices no longer agree on the battle, so the match had to stop.'; delete t[n]; } }
    watch(n) {
      if (this.over || this.lost) return; if (n - this.seenAt > DROP) { this.lost = 'The connection was lost.'; return; } if (!this.stall) return; if (n - this.seenAt > 2000) { this.stall = n; return; } /* our own link is down: do not blame others */
      const w = this.missing(this.turn); if (!w.length) return; if (n - this.stall > 600 && n - (this.asked || 0) > 1000) { this.asked = n; this.send({ t: 'need', g: this.go.g, n: this.turn, w }); this.share(this.me, Math.max(0, this.turn - 3), this.turn + DELAY); }
      if (n - this.stall > DROP) { let a = 0; while (a < this.turns.length && (w.includes(a) || this.quit[a] < Infinity || this.drops[a] !== undefined)) a++; if (a === this.me) for (const p of w) { this.drops[p] = this.turn; this.send({ t: 'drop', g: this.go.g, p, n: this.turn }); } }
    }
    get waiting() { return this.stall && Date.now() - this.stall > 900 ? { who: this.missing(this.turn), left: Math.max(0, Math.ceil((DROP - (Date.now() - this.stall)) / 1000)) } : null; }
    /* turns we are behind the fastest other player */
    get behind() { let b = 0; if (this.state === 'play') for (let p = 0; p < this.turns.length; p++) if (p !== this.me) b = Math.max(b, this.turns[p].length - 1 - DELAY - this.turn); return b; }
    leave() {
      if (this.closed) return; let ms = 300; if (this.state === 'play') { if (!this.over && !this.lost && this.quit[this.me] === Infinity) { const m = this.turns[this.me], k = m.length; m[k] = this.out.concat({ k: 'quit' }); const say = () => this.share(this.me, Math.max(0, k - 5), k); say(); setTimeout(say, 400); setTimeout(say, 1000); ms = 1600; } } else if (this.key) this.send({ t: 'bye', id: this.id });
      this.over = true; clearInterval(this.tm); this.on = { change() {}, start() {} }; setTimeout(() => { this.closed = true; this.relays.forEach(r => r.close()); }, ms);
    }
  };
  SF.Room.TICKS = TICKS;
})();
