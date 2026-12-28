/* Local MQTT-over-WebSocket relay for the online tests. start(port, drop) loses that share of messages on purpose. */
const { WebSocketServer, createWebSocketStream } = require('ws'), http = require('http');
exports.start = (port, drop = 0) => new Promise(ok => {
  const aedes = require('aedes')(), srv = http.createServer(), wss = new WebSocketServer({ server: srv, handleProtocols: () => 'mqtt' }), seen = [];
  aedes.authorizePublish = (c, p, cb) => { if (seen.length < 500) seen.push(p.payload); cb(null); };
  aedes.authorizeForward = (c, p) => Math.random() < drop ? null : p;
  wss.on('connection', ws => { const s = createWebSocketStream(ws); s.on('error', () => {}); aedes.handle(s); });
  srv.listen(port, '127.0.0.1', () => ok({ seen, kick: () => wss.clients.forEach(c => c.terminate()), close: () => { wss.clients.forEach(c => c.terminate()); srv.close(); aedes.close(); } }));
});
