/* Saltfront - the missile silos of the three factions, the atomic missile and the dragon's nest. Same conventions as models.js. */
import * as T from 'three';
import { Kit, M as W, mat, tex, rng, glow } from './models.js';
import { MK } from './factions.js';
import { MD } from './drift.js';
const M = { ...W, ...MK, ...MD };
const kit = f => { const k = new Kit(); f(k); return k; }, TAU = Math.PI * 2, cs = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const white = mat(tex(701, '#d8d4ca', { panel: 2, chip: 30, streak: 40, grain: 14 }), 0.5, 0.15), warn = mat(tex(702, '#b9402a', { chip: 30, streak: 30, grain: 14 }), 0.55, 0.1), green = glow('#9dff6a', 1.6);
/* the missile standing upright, nose up; h: how much of it has risen out of the ground */
function upright(k, x, y, z, s = 1, body = white) {
  const g = new Kit(); g.position.set(x, y, z); g.scale.setScalar(s); k.add(g); g.cyl(0.19, 1.05, body, 0, 0, 0); g.cyl(0.194, 0.07, warn, 0, 0.72, 0); g.cyl(0.194, 0.05, M.black, 0, 0.3, 0);
  const pr = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pr.push(new T.Vector2(0.19 * Math.sqrt(Math.max(0, 1 - t * t)) + 0.0001, t * 0.46)); } g.put(new T.LatheGeometry(pr, 26), warn, 0, 1.05, 0);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.6, [c, d] = cs(a, 1); g.box(0.2, 0.3, 0.025, M.dark, c * 0.26, 0, d * 0.26, -a); } return g;
}
const shaft = (k, r, p) => { k.cyl(r, 0.02, M.black, 0, 0.16, 0.1); k.put(new T.TorusGeometry(r, 0.05, 8, 40), M.hazard, 0, 0.18, 0.1, Math.PI / 2); for (let i = 0; i < 12; i++) { const [c, s] = cs(i / 12 * TAU, r); k.box(0.07, 0.03, 0.07, M.dark, c, 0.2, 0.1 + s, -i / 12 * TAU); } if (p > 0) k.cyl(r * 0.6, 0.01, green, 0, 0.17, 0.1); };
/* two half-round doors that slide apart; p: 0 closed, 1 open */
const doors = (k, r, p, m) => { for (const e of [-1, 1]) { const g = new T.CylinderGeometry(r * 0.98, r * 0.98, 0.07, 28, 1, false, e > 0 ? 0 : Math.PI, Math.PI); k.put(g, m, e * p * r * 0.98, 0.235, 0.1); k.box(0.05, 0.02, r * 1.2, M.hazard, e * (p * r + 0.06), 0.265, 0.1); } };
const bl3 = {
  /* concrete drum with a light on the rim */
  silo: p => kit(k => { k.box(2.88, 0.07, 2.88, M.conc, 0, 0, 0); k.cyl(1.05, 0.13, M.wall, 0, 0.06, 0.1, 0.96); shaft(k, 0.55, p); doors(k, 0.55, p, M.plate);
    if (p) upright(k, 0, p < 1 ? -0.75 : 0.1, 0.1); for (const [x, z] of [[-1.08, -1.02], [1.08, -1.02]]) { k.box(0.62, 0.62, 0.66, M.wall, x, 0.07, z); k.box(0.7, 0.07, 0.74, M.roof, x, 0.69, z); k.box(0.14, 0.1, 0.03, M.lamp, x, 0.38, z + 0.335); } k.box(1.5, 0.3, 0.3, M.paint, 0, 0.07, -1.18); for (let i = 0; i < 5; i++) k.box(0.1, 0.08, 0.03, M.lamp, -0.5 + i * 0.25, 0.2, -1.02);
    k.cyl(0.17, 0.85, M.pale, -1.08, 0.76, -1.02, 0.13); k.cyl(0.2, 0.05, M.plate, -1.08, 1.58, -1.02); k.put(new T.SphereGeometry(0.1, 14, 10), M.red, -1.08, 1.7, -1.02); for (const x of [0.88, 1.18]) { k.cyl(0.14, 0.6, M.plate, x, 0.07, 0.95); k.put(new T.SphereGeometry(0.14, 16, 8, 0, TAU, 0, Math.PI / 2), M.pale, x, 0.67, 0.95); } k.rod([0.88, 0.5, 0.95], [0.4, 0.2, 0.55], 0.035, M.steel); k.box(0.4, 0.2, 0.3, M.paint, -1.05, 0.07, 1.0, 0.3); k.box(0.12, 0.14, 0.28, M.glass, -0.9, 0.2, 1.04, 0.3); }),
  /* brick works with chimneys; the missile comes up out of the furnace */
  doom: p => kit(k => { k.box(2.9, 0.07, 2.9, M.deck, 0, 0, 0); k.cyl(1.02, 0.13, M.iron, 0, 0.06, 0.1, 0.94, 8); shaft(k, 0.55, p); doors(k, 0.55, p, M.iron); if (p) upright(k, 0, p < 1 ? -0.75 : 0.1, 0.1, 1.04, M.iron);
    for (const x of [-1.1, 1.1]) { k.box(0.6, 0.55, 1.9, M.brick, x, 0.07, -0.42); k.box(0.68, 0.07, 1.98, M.iron, x, 0.62, -0.42); k.box(0.3, 0.06, 1.3, M.kpaint, x, 0.69, -0.42); for (const z of [-0.8, -0.3, 0.2]) k.box(0.03, 0.12, 0.18, M.ember, x - Math.sign(x) * 0.305, 0.3, z); } for (const x of [-1.1, 1.1]) { k.cyl(0.19, 1.25, M.brick, x, 0.69, -1.1, 0.14); k.cyl(0.18, 0.07, M.iron, x, 1.9, -1.1); k.cyl(0.11, 0.015, M.ember, x, 1.97, -1.1); }
    k.box(1.55, 0.42, 0.34, M.brick, 0, 0.07, -1.18); k.box(1.6, 0.06, 0.4, M.kpaint, 0, 0.49, -1.18); for (let i = 0; i < 4; i++) k.box(0.2, 0.18, 0.03, M.ember, -0.48 + i * 0.32, 0.18, -1.0); for (const x of [-1, 1]) { k.rod([x * 0.8, 0.5, 0.1], [x * 0.52, 0.24, 0.1], 0.05, M.rust); k.box(0.3, 0.3, 0.3, M.rust, x * 1.1, 0.07, 1.05, 0.2); } }),
  /* open launch pad with a lattice tower and swing arms */
  gantry: p => kit(k => { k.box(2.92, 0.07, 2.92, M.tarmac, 0, 0, 0); k.cyl(1.0, 0.1, M.alu, 0, 0.06, 0.1, 0.95, 12); shaft(k, 0.5, p); doors(k, 0.5, p, M.tskin); if (p) upright(k, 0, p < 1 ? -0.75 : 0.1, 0.1, 0.98);
    const X = -0.95, Z = -0.75, w = 0.2, H = 1.75; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.rod([X + a * w, 0.07, Z + b * w], [X + a * w, H, Z + b * w], 0.026, M.alu); for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.275; for (const [a, b, c, d] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { k.rod([X + a * w, y, Z + b * w], [X + c * w, y + 0.275, Z + d * w], 0.012, M.navy); k.rod([X + a * w, y, Z + b * w], [X + c * w, y, Z + d * w], 0.014, M.alu); } } k.box(0.52, 0.06, 0.52, M.tskin, X, H, Z); k.put(new T.SphereGeometry(0.05, 12, 8), M.red, X, H + 0.12, Z);
    for (const y of [0.75, 1.2]) k.rod([X + w, y, Z + w], p === 1 ? [-0.2, y, -0.02] : [X + 0.3, y, Z + 0.75], 0.035, M.hazard); k.box(0.95, 0.42, 0.6, M.alu, 0.85, 0.07, -1.02); k.box(1.02, 0.06, 0.66, M.tskin, 0.85, 0.49, -1.02); for (let i = 0; i < 4; i++) k.box(0.14, 0.12, 0.03, M.cyan, 0.52 + i * 0.22, 0.24, -0.71);
    for (const x of [0.75, 1.1]) { k.put(new T.SphereGeometry(0.2, 18, 12), M.alu, x, 0.34, 0.95); k.cyl(0.06, 0.16, M.navy, x, 0.06, 0.95); } k.rod([0.75, 0.25, 0.85], [0.35, 0.16, 0.45], 0.03, M.navy); k.box(0.5, 0.17, 0.26, M.tskin, -0.95, 0.1, 0.98, -0.25); k.box(0.14, 0.12, 0.22, M.glass, -0.76, 0.22, 1.03, -0.25); })
};
export const silos = Object.fromEntries(Object.entries(bl3).map(([k, f]) => [k, p => [f(p)]]));
/* in flight, nose along +x */
export const rocket = () => kit(k => { const g = upright(k, 0, 0, 0, 0.95); g.rotation.z = -Math.PI / 2; g.position.set(-0.7, 0, 0); });
/* the nest: a bowl of branches and bones between scorched stones, eggs, and the sleeper curled up around them */
const twig = mat(tex(711, '#5d4936', { rib: 9, grain: 40, dirt: 2 }), 0.97, 0, { bump: 3 }), ash = mat(tex(712, '#3a3331', { blot: 200, grain: 40 }), 0.98, 0, { bump: 3 }), bone = mat(tex(713, '#d9cfb6', { grain: 24, streak: 30 }), 0.8, 0), stone = mat(tex(714, '#6a625c', { blot: 220, grain: 40, chip: 20 }), 0.96, 0, { bump: 3 }), shell = mat(tex(715, '#c8a05a', { blot: 120, grain: 50 }), 0.45, 0.1, { bump: 2 });
export function nest(part) { const r = rng(733); return kit(k => {
  if (part !== 1) { k.cyl(1.15, 0.05, ash, 0, -0.02, 0, 0.95); for (let j = 0; j < 4; j++) for (let i = 0; i < 46; i++) { const a = (i + r() * 0.8) / 46 * TAU, R = 1.08 - j * 0.1 + r() * 0.1, y = 0.05 + j * 0.075 + r() * 0.05, L = 0.35 + r() * 0.35, b = a + Math.PI / 2 + (r() - 0.5) * 0.9, [x, z] = cs(a, R), [dx, dz] = cs(b, L / 2); k.rod([x - dx, y - 0.03 + r() * 0.05, z - dz], [x + dx, y + r() * 0.14, z + dz], 0.018 + r() * 0.022, r() < 0.14 ? bone : r() < 0.2 ? ash : twig, 0.008); }
    for (let i = 0; i < 9; i++) { const [x, z] = cs(i / 9 * TAU + r() * 0.4, 1.3 + r() * 0.14), s = 0.14 + r() * 0.17, o = k.put(new T.DodecahedronGeometry(s, 1), stone, x, s * 0.4, z, r() * 3, r() * 3, 0); o.scale.y = 0.8; } for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const x = 0.55 + i * 0.13; k.put(new T.TorusGeometry(0.17 - i * 0.02, 0.016, 6, 14, Math.PI * 0.8), bone, x, 0.24, 0.98 + e * 0.02, 0, Math.PI / 2, 0.3); } }
  if (part === 0) for (const [x, z, s] of [[-0.14, 0.05, 1], [0.16, 0.12, 0.92], [0.03, -0.18, 1.05]]) k.put(new T.SphereGeometry(0.13 * s, 18, 14), shell, x, 0.18, z, 0.2, 0, 0.25).scale.y = 1.3; }); }
