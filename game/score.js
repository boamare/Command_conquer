/* Saltfront - the global high scores and the victory screen. */
(function () {
  const URL_ = location.protocol.startsWith('http') ? '/api/scores' : SF.SITE + 'api/scores', mmss = s => (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'), num = v => v.toLocaleString('en'), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const LEVEL = { easy: 'Calm', normal: 'Brisk', hard: 'Severe', human: 'Online' }; for (const k in SF.DIFF) LEVEL[k] = SF.DIFF[k].label;
  /* the service answers under two addresses. Some networks block young domains, so the second one is tried when the first cannot be reached or fails. */
  const HOSTS = [URL_, 'https://saltfront.vercel.app/api/scores']; let host = 0;
  async function ask(opt) { let err; for (let i = 0; i < 2; i++) { const h = (host + i) % 2; try { const d = await one(HOSTS[h], opt); host = h; return d; } catch (e) { err = e; if (e.status && e.status < 500) throw e; } } throw err; }
  async function one(url, opt) { const c = new AbortController(), tm = setTimeout(() => c.abort(), 9000); try { const r = await fetch(url, Object.assign({ signal: c.signal }, opt)); if (!r.ok) throw Object.assign(new Error('scores ' + r.status), { status: r.status }); return await r.json(); } finally { clearTimeout(tm); } }
  let got = null, busy = false;
  /* victories not yet entered wait on the device: they go in when the player leaves the victory screen, or at the next start */
  const waiting = () => { try { const q = JSON.parse(localStorage.getItem('sf.wins')); return Array.isArray(q) ? q : []; } catch (e) { return []; } }, keep = q => { try { localStorage.setItem('sf.wins', JSON.stringify(q.slice(-20))); } catch (e) { /* no storage */ } };
  const why = e => e.status === 400 ? 'The service did not accept the figures of this match.' : (e.status === 429 ? 'Too many tries at once.' : e.status ? 'The high-score service has a problem (' + e.status + ').' : 'No connection to the high scores.') + ' Your victory is kept on this device and goes in by itself later.';
  SF.scores = {
    wait(w) { keep(waiting().filter(x => x.key !== w.key).concat(w.name ? [w] : [])); },
    done(key) { keep(waiting().filter(x => x.key !== key)); },
    async flush() { if (busy) return; busy = true; try { for (const w of waiting()) { try { await SF.scores.send(w.id, w.name, w.f, w.r); } catch (e) { if (e.status !== 400) break; } SF.scores.done(w.key); } } finally { busy = false; } },
    load() { if (!got || Date.now() - got.at > 60000) { const p = ask(); got = { at: Date.now(), p }; p.catch(() => { got = null; }); } return got.p; },
    /* the device number only serves to keep one entry per device; the service stores a scrambled form and never shows it */
    async send(id, name, f, r) { const d = await ask({ method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ id, name, f, r }) }); got = { at: Date.now(), p: Promise.resolve(d) }; try { localStorage.setItem('sf.entered', id); } catch (e) { /* no storage */ } return d; },
    async drop(id) { const d = await ask({ method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ id, gone: true }) }); got = { at: Date.now(), p: Promise.resolve(d) }; localStorage.removeItem('sf.entered'); return d; }
  };
  /* rows of a high-score list; mine: my place, drawn in colour */
  function table(el, top, mine) {
    const t = el('table', 'board'), h = el('tr'); ['', 'Name', 'Points', 'Faction', 'Rivals', 'Time'].forEach(x => h.appendChild(el('th', '', x))); t.appendChild(h);
    top.forEach((e, i) => { const r = el('tr', i + 1 === mine ? 'me' : ''), f = SF.FACTIONS[e.f]; for (const [v, c] of [[i + 1, 'pl'], [SF.cleanName(e.n), 'nm'], [num(Number(e.s) || 0), 'pt'], [f ? f.name : '', 'f' + e.f], [(LEVEL[e.d] || '') + ' \u00d7 ' + e.e, ''], [mmss(e.t | 0), '']]) r.appendChild(el('td', c, String(v))); t.appendChild(r); });
    return t;
  }
  /* a box that fills itself when it comes into view */
  SF.board = function (el) {
    const box = el('div', 'boardbox', 'Loading'); const fill = d => { box.textContent = ''; box.appendChild(d.top.length ? table(el, d.top) : el('p', '', 'Nobody has entered a victory yet. The first place is free.'));
      let id = null; try { id = localStorage.getItem('sf.entered'); } catch (e) { /* no storage */ } if (!id) return; const b = el('button', 'drop', 'Remove my entries'); let sure = false; b.onclick = () => { if (!sure) { sure = true; b.textContent = 'Really remove them?'; return; } b.disabled = true; SF.scores.drop(id).then(fill, () => { b.disabled = false; sure = false; b.textContent = 'Did not work. Try again'; }); }; box.appendChild(b); };
    const go = () => SF.scores.load().then(fill, () => { box.textContent = 'The high scores cannot be reached right now.'; });
    if (typeof IntersectionObserver === 'undefined') go(); else { const o = new IntersectionObserver(L => { if (L.some(x => x.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: '300px' }); o.observe(box); } return box;
  };
  /* one line to type a name into; save(name) runs on every change */
  SF.nameField = function (el, value, save) { const r = el('label', 'row'), i = document.createElement('input'); i.className = 'name'; i.maxLength = 16; i.placeholder = 'Your name'; i.autocomplete = 'off'; i.spellcheck = false; i.value = value; i.setAttribute('aria-label', 'Your name'); i.onkeydown = e => e.stopPropagation(); i.oninput = () => save(SF.cleanName(i.value)); r.append(el('span', '', 'Your name'), i); return r; };

  /* rockets, embers and searchlights behind the victory screen */
  function sky(cv, col, pop) {
    const g = cv.getContext('2d'), P = []; let W = 0, H = 0, last = 0, next = 0.5, t = 0; const still = calm();
    const size = () => { const d = Math.min(1.5, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (w !== W || h !== H) { W = w; H = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); };
    const burst = (x, y, c, k) => { const n = 46 * k | 0, two = Math.random() < 0.5 ? '#fff3c0' : c; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + Math.random() * 0.1, v = (150 + Math.random() * 110) * k * (i % 3 ? 1 : 0.55); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.1 + Math.random() * 0.9, m: 2, c: i % 3 ? c : two, k: 's' }); } P.push({ x, y, vx: 0, vy: 0, l: 0.35, m: 0.35, c, k: 'g', r: 150 * k }); pop(); };
    function draw(now) {
      if (!cv.isConnected) return; const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; t += dt; size(); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const x = W * (0.08 + i * 0.28), a = -Math.PI / 2 + Math.sin(t * (0.28 + i * 0.07) + i * 1.9) * 0.5, L = H * 1.5, f = g.createLinearGradient(x, H, x + Math.cos(a) * L, H + Math.sin(a) * L); f.addColorStop(0, 'rgba(255,226,170,.20)'); f.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = f; g.beginPath(); g.moveTo(x, H + 10); g.lineTo(x + Math.cos(a - 0.07) * L, H + Math.sin(a - 0.07) * L); g.lineTo(x + Math.cos(a + 0.07) * L, H + Math.sin(a + 0.07) * L); g.fill(); }
      if (!still && t > next && P.length < 900) { next = t + (t < 6 ? 0.45 : 1.1) * (0.6 + Math.random()); P.push({ x: W * (0.06 + Math.random() * 0.88), y: H, vx: (Math.random() - 0.5) * 60, vy: -H * (0.95 + Math.random() * 0.45), l: 0.75 + Math.random() * 0.25, m: 1, c: ['#ffd45e', col, '#e8788a', '#7fd8ff'][Math.random() * 4 | 0], k: 'r' }); }
      if (!still && Math.random() < dt * 26) P.push({ x: Math.random() * W, y: H + 5, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 70, l: 4 + Math.random() * 3, m: 6, c: '#ff9a3c', k: 'e' });
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.l -= dt; if (p.l <= 0) { P.splice(i, 1); if (p.k === 'r') burst(p.x, p.y, p.c, Math.min(1.25, H / 560) * (0.8 + Math.random() * 0.5)); continue; } p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.min(1, p.l / p.m * 1.6);
        if (p.k === 's') { p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) + 70 * dt; g.globalAlpha = f; g.strokeStyle = p.c; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07); g.stroke(); }
        else { if (p.k === 'e') p.vx += Math.sin(t * 2 + i) * 20 * dt; const r = p.k === 'g' ? p.r * (1.3 - f * 0.4) : p.k === 'r' ? 9 : 5; g.globalAlpha = p.k === 'g' ? f * 0.7 : f * (p.k === 'e' ? 0.7 : 1); g.drawImage(SF.glow(p.c), p.x - r, p.y - r, r * 2, r * 2); if (p.k === 'r') { g.strokeStyle = 'rgba(255,220,150,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06); g.stroke(); } } }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (!still) requestAnimationFrame(draw);
    } requestAnimationFrame(draw);
  }
  /* c: {el, btn, show, f, o, r, sub, name, setName, id, report, acts, pop, note}; r: figures of the match, note: why it cannot be entered */
  SF.victory = function (c) {
    const { el, btn, r } = c, sc = SF.score(r), L = el('div', 'wl'), R = el('div', 'wr'), big = el('b', 'pts', '0'), bg = SF.pic(SF.SCENE[c.f]), cv = el('canvas', 'sky'), fl = el('canvas', 'flag'); bg.className = 'bg'; bg.loading = 'eager';
    L.append(fl, el('h1', '', 'Victory'), el('h2', '', 'The flats are yours'), el('p', 'sub', c.sub));
    const pts = el('div', 'total'); pts.append(big, el('span', '', 'points')); const dl = el('div', 'parts'); sc.parts.forEach(([n, v], i) => { if (n === 'Dragons slain' && !v) return; const d = el('div'); d.style.animationDelay = 0.7 + i * 0.16 + 's'; d.append(el('span', '', n), el('b', '', num(v))); dl.appendChild(d); }); { const d = el('div', 'mul'); d.style.animationDelay = '1.6s'; d.append(el('span', '', (LEVEL[r.diff] || '') + ', ' + ['one rival', 'two rivals', 'three rivals'][r.foes - 1]), el('b', '', '\u00d7 ' + sc.mul)); dl.appendChild(d); }
    R.append(pts, dl); const box = el('div', 'enter'); R.appendChild(box); let name = c.name; const key = Date.now() + '-' + sc.total, hold = () => SF.scores.wait({ key, id: c.id, name, f: c.f, r });
    if (c.note) box.appendChild(el('p', 'dim', c.note));
    else {
      const note = el('p', 'dim', 'Goes into the public high scores with name, points and faction when you leave this screen. Clear the name to leave it out.'), enter = async () => {
        if (!name) { note.textContent = 'Type your name first.'; note.className = 'err'; box.querySelector('input').focus(); return; } send.disabled = true; note.className = 'dim'; note.textContent = 'Sending';
        try { const d = await SF.scores.send(c.id, name, c.f, r); SF.scores.done(key); if (!box.isConnected) return; box.textContent = ''; R.classList.add('done'); const m = el('p', 'rank', d.rank ? 'Place ' + d.rank + ' in the world' + (d.best > d.score ? '. Your best: ' + num(d.best) : '') : 'Not among the best this time'); const from = Math.max(0, Math.min((d.rank || 1) - 3, d.top.length - 5)), cut = table(el, d.top, d.rank); [...cut.rows].forEach((x, i) => { if (i && (i <= from || i > from + 5)) x.remove(); }); box.append(m, cut); }
        catch (e) { note.className = 'err'; note.textContent = why(e); send.disabled = false; if (e.status !== 400 && ++tries < 6) setTimeout(() => { if (send.isConnected && !send.disabled) enter(); }, 4000 * tries); } }, send = btn('Enter high scores', 'send', enter); let tries = 0;
      box.append(SF.nameField(el, name, n => { name = n; c.setName(n); hold(); }), send, note); hold();
    }
    const a = c.acts(); a.insertBefore(btn('Battle report', '', c.report), a.children[1] || null); a.addEventListener('click', () => SF.scores.flush()); R.appendChild(a); c.show('win', [L, R]); const s = document.getElementById('screen'); s.prepend(bg, cv); sky(cv, SF.OWNERS[c.o].light, c.pop);
    const t0 = performance.now(), quiet = calm(), fg = fl.getContext('2d'); (function tick(n) { if (!big.isConnected) return; const q = quiet ? 1 : Math.max(0, Math.min(1, (n - t0 - 900) / 1700)), k = 1 - Math.pow(1 - q, 3); big.textContent = num(Math.round(sc.total * k)); const w = fl.clientWidth, h = fl.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (fl.width !== Math.round(w * d)) { fl.width = Math.round(w * d); fl.height = Math.round(h * d); } fg.setTransform(d, 0, 0, d, 0, 0); fg.clearRect(0, 0, w, h); SF.flag(fg, c.f, c.o, w * 0.12, h - 2, h * 0.94, w * 0.82, (n - t0) / 1000); if (!quiet) requestAnimationFrame(tick); })(t0 + (quiet ? 9000 : 0));
  };
  addEventListener('online', () => SF.scores.flush()); setInterval(() => { if (!document.hidden && !document.querySelector('.enter .send') && waiting().length) SF.scores.flush(); }, 60000);
})();
