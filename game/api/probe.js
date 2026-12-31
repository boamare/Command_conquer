/* Trial deployments only: runs the high-score service against its own list (scores-preview.json) and removes it again. */
const { del, get } = require('@vercel/blob'), h = require('./scores.js');
module.exports = async (req, res) => {
  if (process.env.VERCEL_ENV !== 'preview') return res.status(404).end();
  const log = [], call = async (body, ip) => { const t = Date.now(), r = { setHeader() {}, status(c) { this.c = c; return this; }, json(d) { this.d = d; return this; }, end() { return this; } }; await h({ method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: { 'x-forwarded-for': ip } }, r); return [r.c, r.d.rank, r.d.score, r.d.top ? r.d.top.length : r.d.error, Date.now() - t]; };
  const id = i => (i + 1).toString(16).padStart(24, '0');
  try {
    for (let i = 0; i < 24; i++) log.push(await call({ id: id(i >> 1), name: 'Test', f: i % 3, r: { diff: 'normal', foes: 3, sec: 1254 + i, kills: 100 + i, razed: 20, lost: 50, dragons: 1 } }, 'p' + i));
    log.push(['together', ...await Promise.all([31, 32, 33].map(i => call({ id: id(i), name: 'Test', f: 1, r: { diff: 'hard', foes: 2, sec: 1300 + i, kills: 90, razed: 20, lost: 30, dragons: 0 } }, 'q' + i)))]);
    log.push(['get', await call(null, 'g')]); const b = await get('scores.json', { access: 'private', useCache: false }); log.push(['real list, only read', JSON.parse(await new Response(b.stream).text()).length]);
  } catch (e) { log.push(String(e)); }
  await del('scores-preview.json'); res.status(200).json(log);
};
