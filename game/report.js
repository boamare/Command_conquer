/* Saltfront - the report after a match: overview table, charts over time, service record of every unit type. */
(function () {
  const NS = 'http://www.w3.org/2000/svg', B = SF.B, U = SF.U, STEP = 10; /* seconds between samples, see Sim.record */
  /* chart colours of the four players: their game colours, tuned to stay apart for colour-blind players on the dark panel */
  const COL = ['#1fa89c', '#d96a45', '#9477d6', '#b98a1c'], fmt = v => Math.round(v).toLocaleString('en'), mmss = s => (s / 60 | 0) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const METRIC = [['Army value', 'Salt spent on the fighting units standing at each moment'], ['Salt gathered', 'Total salt brought in by harvesters'], ['Structures', 'Number of structures standing'], ['Destroyed', 'Enemy units and structures destroyed so far']];
  const sv = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const nice = m => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(m, 1)))); for (const k of [1, 2, 2.5, 4, 5, 8, 10]) if (k * p >= m) return Math.max(4, k * p); return 10 * p; };

  SF.report = function (c) {
    const { S, el, btn } = c; let tab = 'Overview', metric = 0, owner = S.me;
    const key = o => { const s = el('span', 'key'), i = el('i'); i.style.background = COL[o.id]; s.append(i, c.who(o.id) + (o.id === S.me ? ', you' : '')); return s; };

    function overview() {
      const t = el('table'), h = el('tr'); ['', 'Units destroyed', 'Structures razed or taken', 'Lost', 'Salt gathered'].forEach(x => h.appendChild(el('th', '', x))); t.appendChild(h);
      for (const o of S.owners) { const r = el('tr'), d = el('td'); d.appendChild(key(o)); r.appendChild(d); for (const v of [o.stat.kills, o.stat.razed, o.stat.lost, o.stat.salt]) r.appendChild(el('td', '', fmt(v))); t.appendChild(r); }
      const me = S.owners[S.me].stat, best = Object.entries(me.by).filter(([k, v]) => k !== 'power' && v.d > 0).sort((a, b) => b[1].d - a[1].d)[0], L = [];
      const tile = (n, v, more) => { const d = el('div'); d.append(el('span', '', n), el('b', '', v)); if (more) d.appendChild(el('span', '', more)); L.push(d); };
      tile('Match length', c.length, (S.title ? S.title + ', ' : '') + SF.LANDS[S.land].name); if (best) tile('Most effective', (U[best[0]] || B[best[0]]).name, fmt(best[1].d) + ' salt of damage'); const hero = S.units.filter(u => u.o === S.me && u.kills).sort((a, b) => b.kills - a.kills)[0]; if (hero) tile('Best survivor', U[hero.type].name, SF.RANKS[hero.rank].name + ', ' + hero.kills + ' points'); tile('Treasure chests', String(me.chests || 0), 'Special power uses: ' + (me.powers || 0));
      const g = el('div', 'tiles'); L.forEach(x => g.appendChild(x)); return [g, t];
    }

    function charts() {
      const pick = el('div', 'seg'), box = el('div', 'chart'), leg = el('div', 'legend'), note = el('p', 'dim'); METRIC.forEach(([n], i) => pick.appendChild(btn(n, i === metric ? 'on' : '', () => { metric = i; draw(); })));
      const H = S.hist, n = H.length, W = 700, HH = 250, L = 52, R = 12, T = 10, Bm = 26;
      function draw() {
        [...pick.children].forEach((b, i) => b.classList.toggle('on', i === metric)); note.textContent = METRIC[metric][1] + '. Touch the chart for the values at one moment.'; box.textContent = ''; leg.textContent = '';
        const val = (i, o) => (H[i][o] || [0, 0, 0, 0])[metric], mx = nice(Math.max(1, ...H.map((_, i) => Math.max(...S.owners.map(o => val(i, o.id)))))), x = i => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0), y = v => T + (HH - T - Bm) * (1 - v / mx);
        const s = sv('svg', { viewBox: `0 0 ${W} ${HH}`, role: 'img', 'aria-label': METRIC[metric][0] + ' over time' }, box), end = (n - 1) * STEP, gap = [60, 120, 300, 600, 900, 1800].find(g => end / g <= 7) || 3600;
        for (let i = 0; i <= 4; i++) { const v = mx * i / 4; sv('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: i ? '#3d3546' : '#6a5f74', 'stroke-width': 1 }, s); sv('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, s).textContent = v >= 10000 ? fmt(v / 1000) + 'k' : fmt(v); }
        for (let q = 0; q <= end; q += gap) sv('text', { x: x(q / STEP), y: HH - 6, 'text-anchor': !q ? 'start' : x(q / STEP) > W - 30 ? 'end' : 'middle' }, s).textContent = mmss(q);
        /* own line last, so it lies on top */
        for (const o of S.owners.slice().sort((a, b) => (a.id === S.me) - (b.id === S.me))) sv('polyline', { points: H.map((_, i) => x(i).toFixed(1) + ',' + y(val(i, o.id)).toFixed(1)).join(' '), fill: 'none', stroke: COL[o.id], 'stroke-width': o.id === S.me ? 3 : 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, s);
        const cross = sv('g', { visibility: 'hidden' }, s), ln = sv('line', { y1: T, y2: HH - Bm, stroke: '#b3a8b0', 'stroke-width': 1 }, cross), dots = S.owners.map(o => sv('circle', { r: 5, fill: COL[o.id], stroke: '#241f2b', 'stroke-width': 2 }, cross)), when = el('span', 'when'), out = S.owners.map(o => { const k = key(o), b = el('b'); k.appendChild(b); leg.appendChild(k); return b; }); leg.appendChild(when);
        const at = i => { when.textContent = i === n - 1 ? 'At the end' : 'At ' + mmss(i * STEP); S.owners.forEach((o, k) => { const v = val(i, o.id); out[k].textContent = fmt(v); dots[k].setAttribute('cx', x(i)); dots[k].setAttribute('cy', y(v)); }); ln.setAttribute('x1', x(i)); ln.setAttribute('x2', x(i)); }; at(n - 1);
        const move = e => { const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (n - 1)))); cross.setAttribute('visibility', 'visible'); at(i); }; s.addEventListener('pointerdown', move); s.addEventListener('pointermove', move); s.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { cross.setAttribute('visibility', 'hidden'); at(n - 1); } });
      }
      draw(); return [pick, leg, box, note];
    }

    function units() {
      const out = [], me = S.owners[owner]; if (S.owners.length > 1) { const p = el('div', 'seg'); S.owners.forEach(o => p.appendChild(btn(c.tag(o.id) + (o.id === S.me ? ' (you)' : ''), o.id === owner ? 'on' : '', () => { owner = o.id; draw(); }))); out.push(p); }
      const L = Object.entries(me.stat.by).filter(([k, v]) => k === 'power' ? v.d > 0 : U[k] ? !(U[k].cargo || U[k].founds) || v.k : B[k] && B[k].turret).sort((a, b) => b[1].d - a[1].d || b[1].b - a[1].b), mx = Math.max(1, ...L.map(([, v]) => v.d)), t = el('table', 'rec'), h = el('tr'); ['', 'Damage dealt, in salt', 'Destroyed', 'Built', 'Lost'].forEach(x => h.appendChild(el('th', '', x))); t.appendChild(h);
      for (const [k, v] of L) { const r = el('tr'), a = el('td'), d = el('td', 'dmg'), w = el('span'), i = el('i'), pw = k === 'power'; if (!pw) a.appendChild(c.icon(k)); a.appendChild(el('b', '', pw ? SF.POWER[me.f].name + (me.stat.nukes ? ' and missiles' : '') : (U[k] || B[k]).name)); i.style.width = Math.max(v.d ? 2 : 0, v.d / mx * 100) + '%'; w.appendChild(i); d.append(w, el('b', '', fmt(v.d))); r.append(a, d, el('td', '', fmt(v.k)), el('td', '', pw ? '' : fmt(v.b)), el('td', '', pw ? '' : fmt(v.l))); t.appendChild(r); }
      out.push(L.length ? t : el('p', '', 'No fighting units were built.')); return out;
    }

    function draw() { const tabs = el('div', 'seg tabs'); for (const n of ['Overview', 'Charts', 'Units']) tabs.appendChild(btn(n, n === tab ? 'on' : '', () => { tab = n; draw(); })); c.show('report', [...c.head, tabs, ...(tab === 'Overview' ? overview() : tab === 'Charts' ? charts() : units()), c.acts()]); }
    draw();
  };
})();
