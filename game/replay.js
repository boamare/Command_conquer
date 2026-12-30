/* Saltfront - replays. A match is worked out again from its beginning and the orders given, which takes little space. No DOM access. */
(function () {
  const GAP = 90 * SF.TICK; /* a copy of the state that often, so that going back is quick */
  class Replay {
    constructor(log, len) { this.log = log; this.len = len; this.i = 0; this.S = new SF.Sim(log.o); this.S.log = null; this.copies = []; this.keep(); }
    get done() { return this.S.tick >= this.len || !!this.S.over; }
    keep() { if (typeof structuredClone === 'function') this.copies.push({ t: this.S.tick, i: this.i, s: this.S.snap() }); }
    step() {
      const S = this.S, C = this.log.c; if (this.done) return;
      if (S.tick % GAP === 0 && S.tick > this.last()) this.keep();
      while (this.i < C.length && C[this.i][0] <= S.tick) { const c = C[this.i++]; if (c[1] < 0) { S.reload(); S.log = null; } else S.cmd(c[1], c[2]); }
      S.step();
    }
    last() { return this.copies.length ? this.copies[this.copies.length - 1].t : 0; }
    /* back to the latest copy at or before t; the caller steps on from there. Going forward needs a copy only if it saves work. */
    seek(t) {
      let c = null; for (const q of this.copies) if (q.t <= t) c = q; if (t >= this.S.tick && (!c || c.t <= this.S.tick)) return;
      if (c) { this.S.restore(c.s); this.i = c.i; } else { const S = new SF.Sim(this.log.o); for (const k of Object.keys(this.S)) delete this.S[k]; Object.assign(this.S, S); this.S.log = null; this.i = 0; }
    }
  }
  SF.Replay = Replay;
})();
