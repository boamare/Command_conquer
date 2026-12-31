/* Saltfront - the global high scores: one JSON file in Vercel Blob, up to ten victories of every device, 100 places.
   GET  -> {top: [{n, s, f, d, e, t, at}]}   name, score, faction, difficulty, opponents, seconds, day
   POST {id, name, f, r} -> {rank, best, score, top}   r: the figures SF.score works with
   POST {id, gone: true} -> {top}   takes the device's own entries out
   The points are worked out here, and impossible figures are refused. The battle itself runs on the player's device, though,
   so somebody determined can still make up a plausible victory. */
const { get, put, BlobPreconditionFailedError } = require('@vercel/blob'), crypto = require('crypto');
require('../data.js'); const SF = globalThis.SF, FILE = process.env.VERCEL_ENV === 'preview' ? 'scores-preview.json' : 'scores.json' /* a trial deployment never touches the real list */, PLACES = 100, EACH = 10, SHOWN = 50;

async function read() {
  const b = await get(FILE, { access: 'private', useCache: false }); if (!b || b.statusCode !== 200) return { list: [], tag: null };
  return { list: JSON.parse(await new Response(b.stream).text()), tag: b.blob.etag.replace(/^W\//, '') }; /* a compressed answer (from about 1 KB) carries a weak tag, which the conditional write refuses */
}
const hash = v => crypto.createHash('sha256').update(v).digest('hex').slice(0, 20);
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/* figures of a victory that could have happened */
const sound = r => r && typeof r === 'object' && Object.hasOwn(SF.SCORE, r.diff) && int(r.foes, 1, 3) && int(r.sec, 90, 6 * 3600) && int(r.razed, 1, 600) && int(r.kills, 0, 5000) && int(r.lost, 0, 5000) && int(r.dragons, 0, 60) && r.kills <= r.sec * 1.5 && r.dragons <= 1 + r.sec / 240;
const open = L => L.slice(0, SHOWN).map(({ n, s, f, d, e, t, at }) => ({ n, s, f, d, e, t, at }));
const seen = new Map(); /* a brake on hammering, per running instance */
function hasty(ip) { const n = Date.now(), a = (seen.get(ip) || []).filter(t => n - t < 60000); a.push(n); seen.set(ip, a); if (seen.size > 2000) seen.clear(); return a.length > 12; }

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET, POST'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); return res.status(204).end(); }
    if (req.method === 'GET') { const { list } = await read(); res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60'); return res.status(200).json({ top: open(list) }); }
    res.setHeader('Cache-Control', 'no-store'); if (req.method !== 'POST') return res.status(405).json({ error: 'method' }); if (hasty(String(req.headers['x-forwarded-for'] || ''))) return res.status(429).json({ error: 'busy' });
    let m; try { m = typeof req.body === 'string' ? req.body.length > 2000 ? null : JSON.parse(req.body) : req.body; } catch (e) { m = null; } /* sent as text, so that the app needs no extra permission round trip */
    if (m && m.gone === true && typeof m.id === 'string' && /^[a-f0-9]{24}$/.test(m.id)) {
      const id = hash(m.id); for (let i = 0; i < 5; i++) { const { list, tag } = await read(), L = list.filter(x => x.id !== id); if (L.length === list.length) return res.status(200).json({ top: open(L) });
        try { await put(FILE, JSON.stringify(L), { access: 'private', contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60, allowOverwrite: true, ifMatch: tag }); return res.status(200).json({ top: open(L) }); } catch (e) { if (!(e instanceof BlobPreconditionFailedError) || i === 4) throw e; await new Promise(k => setTimeout(k, 80 + Math.random() * 250)); } }
    }
    const n = SF.cleanName(m && m.name), r = m && m.r; if (!n || !m || !int(m.f, 0, 2) || typeof m.id !== 'string' || !/^[a-f0-9]{24}$/.test(m.id) || !sound(r)) { if (m && m.r) console.warn('refused', JSON.stringify([!!n, m.f, r]).slice(0, 300)); return res.status(400).json({ error: 'figures' }); }
    const s = SF.score(r).total, id = hash(m.id), row = { id, n, s, f: m.f, d: r.diff, e: r.foes, t: r.sec, at: new Date().toISOString().slice(0, 10) };
    for (let i = 0; i < 5; i++) {
      /* the same victory sent twice (a repeat after a lost answer) stays one entry; a device holds its best ten */
      const { list, tag } = await read(), twin = list.find(x => x.id === id && x.s === s && x.t === r.sec && x.f === m.f), me = twin ? Object.assign({}, twin, { n }) : row, L = list.filter(x => x !== twin); L.push(me); L.sort((a, b) => b.s - a.s || (a.at < b.at ? -1 : 1));
      let mine = 0; const top = L.filter(x => x.id !== id || ++mine <= EACH).slice(0, PLACES), rank = top.indexOf(me) + 1, out = { rank, best: L.find(x => x.id === id).s, score: s, top: open(top) };
      if (!rank || (twin && twin.n === n)) return res.status(200).json(out);
      /* two victories at the same moment: whoever comes second reads again */
      try { await put(FILE, JSON.stringify(top), Object.assign({ access: 'private', contentType: 'application/json', addRandomSuffix: false, cacheControlMaxAge: 60 }, tag ? { allowOverwrite: true, ifMatch: tag } : { allowOverwrite: false })); return res.status(200).json(out); }
      catch (e) { if (!(e instanceof BlobPreconditionFailedError) && tag) throw e; if (i === 4) throw e; await new Promise(k => setTimeout(k, 80 + Math.random() * 250)); }
    }
  } catch (e) { console.error(e); res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'unavailable' }); }
};
