// A paisagem parada à volta do escritório: casario, monumentos, pontes, miradouro, rio e barcos.
// Tudo vai para poucas malhas fundidas (uma por conjunto), com o sombreado já nas cores dos vértices e um só atlas de texturas.
import * as THREE from 'three';
import { canvasTex } from './kit.js';

export const VALLEY = -10;
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = THREE.MathUtils.smoothstep;
const STONE = '#e9e1d0', LIME = '#f7f2e6', TILE = ['#cf6b42', '#c25d38', '#d97f54', '#b9532f'], RED = '#c8402c', WHITE = '#f4f5f3';
// caiado, ocre, rosa-velho, verde-água, azul-claro: as cores das fachadas de Lisboa
const WALLS = ['#fbf6ea', '#fbf6ea', '#f5dc9c', '#f0c27c', '#f0bfb0', '#e59f8e', '#cfe3da', '#c4d9ea', '#f3e8d2'];

// ---------------------------------------------------------------- atlas
// células de 128×64; todas as fachadas têm as janelas nos mesmos sítios, para a camada da noite servir a todas
const WIN = [12, 52, 92], cell = (c, r) => [(c * 128 + 2) / 512, 1 - (r * 64 + 62) / 256, (c * 128 + 126) / 512, 1 - (r * 64 + 2) / 256];
export const CELL = { portadas: cell(0, 0), varanda: cell(1, 0), simples: cell(2, 0), azulejo: cell(3, 0), porta: cell(0, 1), loja: cell(1, 1), lado: cell(2, 1), liso: cell(3, 1), telha: cell(0, 2), arcada: cell(1, 2) };
const LIT = [cell(0, 0), cell(1, 0), cell(2, 0)];
let atlas = null, night = null, water = null;
function drawAtlas() {
  const { g, tex } = canvasTex(512, 256), at = (c, r, f) => { g.save(); g.translate(c * 128, r * 64); g.beginPath(); g.rect(0, 0, 128, 64); g.clip(); f(); g.restore(); }, R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256);
  const wall = () => { R('#eeeeee', 0, 0, 128, 64); R('#fff', 0, 0, 128, 4); }; // faixa de pedra entre andares
  const pane = (x, y = 16, h = 34) => { R('#fff', x - 3, y - 3, 30, h + 6); R('#55677a', x, y, 24, h); R('#7f95a8', x, y, 24, h * .4); R('#fff', x + 11, y, 2, h); R('#fff', x, y + h * .4, 24, 2); };
  at(0, 0, () => { wall(); for (const x of WIN) { pane(x); R('#3f7a5e', x - 9, 14, 7, 38); R('#3f7a5e', x + 26, 14, 7, 38); } });
  at(1, 0, () => { wall(); for (const x of WIN) { pane(x, 12, 44); R('#3b4452', x - 7, 38, 38, 2); for (let i = 0; i < 10; i++) R('#3b4452', x - 7 + i * 4, 38, 1.5, 20); R('#d8d8d8', x - 9, 58, 42, 4); } });
  at(2, 0, () => { wall(); for (const x of WIN) { pane(x); R('#cfcfcf', x - 5, 52, 34, 3); } });
  at(3, 0, () => { R('#f4f8fc', 0, 0, 128, 64); g.strokeStyle = '#5f8ac6'; g.lineWidth = 2; for (let y = 0; y < 64; y += 8) for (let x = 0; x < 128; x += 8) { g.beginPath(); g.arc(x + 4, y + 4, 2.6, 0, 7); g.stroke(); } R('#fff', 0, 0, 128, 4); for (const x of WIN) pane(x); });
  at(0, 1, () => { wall(); R('#cbc4b8', 0, 56, 128, 8); pane(WIN[0]); pane(WIN[2]); R('#fff', 48, 12, 32, 52); R('#2f5a4a', 52, 16, 24, 48); R('#24483b', 63, 16, 2, 48); });
  at(1, 1, () => { wall(); R('#fff', 8, 14, 112, 50); R('#4a5a68', 12, 18, 40, 44); R('#4a5a68', 76, 18, 40, 44); R('#6b4a33', 56, 18, 16, 46); for (let i = 0; i < 14; i++) R(i % 2 ? '#fff' : '#d0573a', 8 + i * 8, 10, 8, 13); });
  at(2, 1, () => { R('#eeeeee', 0, 0, 128, 64); pane(WIN[1]); });
  at(0, 2, () => { R('#f4f4f4', 0, 0, 128, 64); for (let x = 0; x < 128; x += 8) { R('#cfcfcf', x, 0, 2.5, 64); R('#fff', x + 4, 0, 2, 64); } for (let y = 10; y < 64; y += 13) R('rgba(110,50,30,.22)', 0, y, 128, 1.5); });
  at(1, 2, () => { wall(); for (const x of [6, 46, 86]) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, 12, 36, 60, [18, 18, 0, 0]); g.fill(); g.fillStyle = '#6a6470'; g.beginPath(); g.roundRect(x + 4, 16, 28, 60, [14, 14, 0, 0]); g.fill(); } });
  return tex;
}
function drawNight() {
  const { g, tex } = canvasTex(512, 256);
  [[0, 2], [1], [0, 1, 2]].forEach((on, c) => { for (const i of on) { g.fillStyle = i % 2 ? '#ffcb70' : '#ffe0a0'; g.fillRect(c * 128 + WIN[i], 16, 24, 34); } });
  return tex;
}
function drawWater() {
  const { g, tex } = canvasTex(256, 256); g.fillStyle = '#e6eef2'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const x = (i * 97) % 256, y = (i * 53) % 256, l = 14 + (i * 31) % 34; g.strokeStyle = i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(120,160,185,.4)'; g.lineWidth = 1 + i % 2; for (const o of [0, -256]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + l / 2, y - 4, x + o + l, y); g.stroke(); } }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return tex;
}
const atlasTex = () => (atlas ||= drawAtlas());

// ------------------------------------------------- construtor de malhas fundidas
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = V(0, 1, 0), FWD = V(0, 0, 1), ONE = V(1, 1, 1);
const CUBE = [[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]];
export class Builder {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.m = new THREE.Matrix4(); }
  // tudo o que vem a seguir fica nesta posição
  place(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.m.compose(V(x, y, z), _q.setFromAxisAngle(UP, ry), V(s, s, s)); return this; }
  // face com 3 ou 4 pontos (sentido contrário ao dos ponteiros); foot < 1 escurece os dois primeiros, junto ao chão
  face(pts, color, uv = CELL.liso, foot = 1, lift = 0) {
    const p = pts.map((a) => (a.isVector3 ? a.clone() : V(...a)).applyMatrix4(this.m)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
    if (lift) for (const a of p) a.addScaledVector(n, lift);
    const k = Math.min(1.04, .76 + Math.max(0, n.y) * .22 + n.x * .1 + n.z * .13), [u0, v0, u1, v1] = uv, t = p.length === 4 ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] : [[u0, v0], [u1, v0], [(u0 + u1) / 2, v1]]; _c.set(color);
    for (const i of p.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { const s = k * (i < 2 ? foot : 1); this.pos.push(p[i].x, p[i].y, p[i].z); this.uv.push(...t[i]); this.col.push(_c.r * s, _c.g * s, _c.b * s); }
  }
  // caixa assente em y, centrada em x/z
  box(w, h, d, color, x = 0, y = 0, z = 0, uv, foot) { for (const f of CUBE) this.face(f.map(([a, b, c]) => [x + a * w / 2, y + b * h, z + c * d / 2]), color, uv, foot); }
  // viga entre dois pontos
  beam(p, q, t, color, t2 = t) {
    const keep = this.m.clone(), d = q.clone().sub(p), l = d.length(); _q.setFromUnitVectors(FWD, d.divideScalar(l)); this.m.multiply(_m.compose(p.clone().lerp(q, .5), _q, ONE)); this.box(t, t2, l, color, 0, -t2 / 2, 0); this.m.copy(keep);
  }
  // qualquer geometria do three.js
  geo(g, color, x = 0, y = 0, z = 0) { const a = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < a.count; i += 3) this.face([0, 1, 2].map((k) => V(a.getX(i + k) + x, a.getY(i + k) + y, a.getZ(i + k) + z)), color); g.dispose(); }
  build() {
    const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    g.computeBoundingSphere(); return g;
  }
}

// ------------------------------------------------------------- relevo
// socalcos do miradouro: [distância à borda, altura, é muro]
const TERRACES = [[0, -.53], [.12, -1.5, 1], [3.1, -2.9], [3.25, -4, 1], [6.3, -5.6], [6.45, -6.8, 1], [9.9, -9.2], [10.9, VALLEY]];
export function hillY(d) {
  if (d <= 0) return -.53;
  for (let i = 1; i < TERRACES.length; i++) if (d <= TERRACES[i][0]) { const a = TERRACES[i - 1], b = TERRACES[i]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); }
  return VALLEY;
}
// colinas da cidade: castelo à esquerda, igreja à direita e mais duas nas costas da câmara
const hillsOf = (w) => [[w.cx - 63, w.cz - 14, 8, 17], [w.cx + 62, w.cz - 16, 6.5, 17], [w.cx + 26, w.cz + 82, 6, 22], [w.cx - 52, w.cz + 58, 5, 20]];
export function groundY(w, x, z) {
  const near = Math.max(Math.abs(x - w.cx) - w.hx, Math.abs(z - w.cz) - w.hz), k = smooth(near, 17, 30) * smooth(z, w.riverZ + 6, w.riverZ + 22); if (!k) return VALLEY;
  return VALLEY + k * hillsOf(w).reduce((n, [hx, hz, a, s]) => n + a * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (s * s)), 0);
}

export function buildGround(w, rand) {
  const land = new THREE.Group(), street = new THREE.Color('#d3cbbb'), green = new THREE.Color('#a9b77d'), N = 84, S = 230, B = new Builder();
  const far = new Builder(); // o resto da planície, até à neblina
  for (const [x0, x1, z0, z1] of [[-350, -S / 2, w.riverZ - w.cz, 350], [S / 2, 350, w.riverZ - w.cz, 350], [-S / 2, S / 2, S / 2, 350], [-350, 350, -400, w.riverZ - 46 - w.cz]]) far.face([[w.cx + x0, VALLEY, w.cz + z1], [w.cx + x1, VALLEY, w.cz + z1], [w.cx + x1, VALLEY, w.cz + z0], [w.cx + x0, VALLEY, w.cz + z0]], '#b7bf95');
  const X = (i) => w.cx - S / 2 + i / N * S, top = w.riverZ, Z = (j) => top + j / N * (w.cz + S / 2 - top), H = Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => groundY(w, X(i), Z(j)))), c = new THREE.Color();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const edge = smooth(Math.hypot(X(i) - w.cx, Z(j) - w.cz), 84, 112); c.copy(street).lerp(green, Math.min(1, edge + smooth(H[i][j], VALLEY + 4.8, VALLEY + 7) * .85)).multiplyScalar(.97 + rand() * .05);
    B.face([[X(i), H[i][j + 1], Z(j + 1)], [X(i + 1), H[i + 1][j + 1], Z(j + 1)], [X(i + 1), H[i + 1][j], Z(j)], [X(i), H[i][j], Z(j)]], c);
  }
  // serras no horizonte, em três planos; abrem onde passa o rio
  [[150, 13, '#9fb089'], [186, 20, '#93a996'], [226, 30, '#93a8b0']].forEach(([r, h, col], k) => {
    const n = 90, P = (i, y, rr) => { const a = i / n * Math.PI * 2; return V(w.cx + Math.cos(a) * rr, y, w.cz - 20 + Math.sin(a) * rr); };
    const peak = (i) => { const q = P(i, 0, r), gap = smooth(Math.abs(q.z - (w.riverZ - 23)), 26, 60), a = i / n * Math.PI * 2; return VALLEY + gap * h * (.5 + .22 * Math.sin(a * 5 + k * 2) + .16 * Math.sin(a * 11 + k) + .12 * Math.sin(a * 23 + k * 5)); };
    const front = (i) => P(i, VALLEY - .5, r - 16);
    for (let i = 0; i < n; i++) far.face([front(i + 1), front(i), P(i, peak(i), r), P((i + 1), peak((i + 1) % n), r)], col);
  });
  // estes ficam do lado de lá do rio
  const g = w.mat('#ffffff', { side: THREE.DoubleSide }); land.add(new THREE.Mesh(B.build(), g), new THREE.Mesh(far.build(), g)); return land;
}

// ------------------------------------------------------------- casario
function house(B, N, s, rand) {
  const { w, d, n, wall, up, side } = s, fh = .84, H = n * fh, roof = s.roof;
  B.place(s.x, s.y, s.z, s.ry); N.place(s.x, s.y, s.z, s.ry);
  const walls = [[[-w / 2, d / 2], [w / 2, d / 2], 1], [[w / 2, -d / 2], [-w / 2, -d / 2], 1], [[w / 2, d / 2], [w / 2, -d / 2], 0], [[-w / 2, -d / 2], [-w / 2, d / 2], 0]];
  for (const [a, b, street] of walls) {
    B.face([[a[0], -1.6, a[1]], [b[0], -1.6, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]], '#c9bfac'); // alicerce, para as ruas inclinadas
    for (let k = 0; k < n; k++) {
      const q = [[a[0], k * fh, a[1]], [b[0], k * fh, b[1]], [b[0], (k + 1) * fh, b[1]], [a[0], (k + 1) * fh, a[1]]];
      B.face(q, wall, !street ? (side ? CELL.lado : CELL.liso) : k ? up : s.shop ? CELL.loja : CELL.porta, k ? 1 : .84);
      if (street && rand() < .5) N.face(q, '#ffffff', LIT[Math.floor(rand() * 3)], 1, .02);
    }
  }
  const o = .13, rh = .3 + d * .2, i = s.hip ? Math.min(w * .32, d * .5) : 0, e = s.hip ? o : .02, y = H, A = [-w / 2 - e, y, d / 2 + o], C = [w / 2 + e, y, d / 2 + o], D = [w / 2 + e, y, -d / 2 - o], E = [-w / 2 - e, y, -d / 2 - o], F = [-w / 2 - e + i, y + rh, 0], G = [w / 2 + e - i, y + rh, 0];
  B.face([A, C, G, F], roof, CELL.telha); B.face([D, E, F, G], roof, CELL.telha);
  if (s.hip) { B.face([C, D, G], roof, CELL.telha); B.face([E, A, F], roof, CELL.telha); } else { B.face([[w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, y + rh, 0]], wall); B.face([[-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, y + rh, 0]], wall); }
  B.box(w + .1, .07, d + .1, LIME, 0, H - .07, 0); // cornija
  if (s.chimney) { const x = (s.chimney - .5) * w * .6; B.box(.2, .62, .26, LIME, x, H + rh * .35, -d * .2); B.box(.27, .09, .33, TILE[0], x, H + rh * .35 + .62, -d * .2); }
  if (s.dormer) for (const x of w > 2.3 ? [-w * .22, w * .22] : [0]) { B.box(.42, .42, .6, LIME, x, H + rh * .22, d * .27); B.box(.24, .26, .02, '#55677a', x, H + rh * .22 + .08, d * .27 + .31); B.box(.52, .07, .68, roof, x, H + rh * .22 + .42, d * .27); }
}

export function buildHouses(w, rand) {
  const B = new Builder(), N = new Builder(), M = new Builder(), trees = [], lamps = [], lines = [], sq = w.praca = { x: w.cx + 16, w: 30, z1: w.riverZ + 19 }, hills = hillsOf(w);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const free = (x, z) => z > w.riverZ + 5 && !(Math.abs(x - sq.x) < sq.w / 2 + 1.5 && z < sq.z1 + 2) && !(Math.abs(x - (w.cx - 34)) < 3 && z < w.riverZ + 15) && Math.hypot(x - hills[0][0], z - hills[0][1]) > 9.5 && Math.hypot(x - hills[1][0], z - hills[1][1]) > 7;
  for (let j = 0; j < 12; j++) {
    const d0 = 21 + j * 5, per = w.perimeter(d0); let a = rand(), run = 0, end = a + Math.PI * 2;
    while (a < end) {
      const p = w.around(a, d0), q = w.around(a + .01, d0), step = .01 / Math.hypot(q.x - p.x, q.z - p.z), wd = 1.9 + rand() * 1, at = w.around(a + wd / 2 * step, d0);
      // avenidas radiais e becos a cada punhado de casas: ali há árvores e candeeiros
      const avenue = Math.abs(((a / (Math.PI / 5)) % 1) - .5) > .5 - 1.7 / (per / 10);
      if (avenue || run <= 0) { if (free(at.x, at.z)) { const y = groundY(w, at.x, at.z); if (rand() < .75) trees.push(V(at.x, y, at.z)); else lamps.push(V(at.x, y + 1.5, at.z)); } a += (avenue ? 1.9 : 1.5) * step; run = 4 + Math.floor(rand() * 5); continue; }
      a += wd * step; run--;
      if (!free(at.x, at.z) || rand() < .03) continue;
      const kind = rand(), az = kind < .13, n = rand() < .2 ? 2 : rand() < .72 ? 3 : 4;
      const d = 2.3 + rand() * .9;
      // estendais nas fachadas viradas para o escritório das primeiras filas
      if (j < 5 && (lines.seen = (lines.seen || 0) + 1) % 4 === 0) { const back = V(0, 0, 1).applyAxisAngle(UP, at.ry + Math.PI); lines.push({ x: at.x + back.x * d / 2, y: groundY(w, at.x, at.z) + .84 * (n > 2 ? 2 : 1) + (n > 2 && lines.length % 2 ? -.84 : 0) + .12, z: at.z + back.z * d / 2, ry: at.ry + Math.PI, w: wd, front: !j }); }
      house(B, N, { x: at.x, z: at.z, y: groundY(w, at.x, at.z), ry: at.ry, w: wd, d, n: j ? n : Math.min(3, n), wall: az ? '#ffffff' : pick(WALLS), up: az ? CELL.azulejo : pick([CELL.portadas, CELL.varanda, CELL.simples, CELL.simples]), side: rand() < .4, shop: rand() < .3, roof: pick(TILE), hip: rand() < .35, chimney: rand() < .5 ? rand() : 0, dormer: rand() < .3 }, rand);
    }
  }
  // povoação do outro lado do rio
  for (let i = 0; i < 80; i++) { const x = w.cx - 110 + i * 2.7 + rand(), z = w.riverZ - 49 - rand() * 9; if (Math.abs(x - (w.cx - 34)) > 3 && Math.abs(x - (w.cx + 84)) > 4) house(B, N, { x, z, y: VALLEY, ry: rand() * .4 - .2, w: 2 + rand(), d: 2.4, n: 1 + Math.floor(rand() * 3), wall: pick(WALLS), up: CELL.simples, roof: pick(TILE), hip: rand() < .5 }, rand); }
  castle(M, hills[0], groundY(w, hills[0][0], hills[0][1]) - .5, trees, w);
  church(M, hills[1], groundY(w, hills[1][0], hills[1][1]) - .4, w);
  square(M, N, sq, w, lamps); riverTower(M, w);
  return { houses: B.build(), monuments: M.build(), lit: N.build(), trees, lamps, lines };
}

function castle(B, [x, z], y, trees, w) {
  const c = '#dcc9a0', n = 9, R = 6.3, P = Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * R, Math.sin(i / n * 6.2832) * R * .82]);
  w.castelo = { x, y, z, ry: .3 }; B.place(x, y, z, .3); // a porta e a grade estão em monumentos.js
  const merlons = (x0, z0, x1, z1, yy, t = .3) => { const l = Math.hypot(x1 - x0, z1 - z0), k = Math.floor(l / .62); for (let i = 0; i < k; i++) { const u = (i + .5) / k; B.box(t, .32, t, c, x0 + (x1 - x0) * u, yy, z0 + (z1 - z0) * u); } };
  P.forEach(([a, b], i) => {
    const [e, f] = P[(i + 1) % n]; B.beam(V(a, .8, b), V(e, .8, f), .45, c, 3); merlons(a, b, e, f, 2.3);
    if (i % 2 === 0) { const h = i % 4 ? 3.6 : 4.5, s = 1.5; B.box(s, h, s, '#e4d3ad', a, 0, b, CELL.liso, .85); for (const [p, q] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const k = p === q ? 1 : -1; merlons(a + p * s / 2, b + q * s / 2, a + (k > 0 ? -p : p) * s / 2, b + (k > 0 ? q : -q) * s / 2, h, .26); } }
  });
  B.box(2.4, 5.2, 2.4, '#e4d3ad', -.6, 0, -.4, CELL.liso, .85); for (const s of [-1, 1]) { merlons(-1.8, -.4 + s * 1.2, .6, -.4 + s * 1.2, 5.2, .28); merlons(-.6 + s * 1.2, -1.6, -.6 + s * 1.2, .8, 5.2, .28); }
  B.box(.08, 2, .08, WHITE, -.6, 5.2, -.4); B.box(1, .55, .04, '#2f7a4f', -.08, 6.6, -.4); B.box(.6, .55, .05, '#c9392c', .2, 6.6, -.4);
  for (let i = 0; i < 22; i++) { const b = i * 2.4 % 6.2832, a = b > .3 && b < 1.35 ? b + 1.1 : b, r = i % 3 ? 7.6 + (i % 4) * .5 : 3.6, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; trees.push(V(X, groundY(w, X, Z) - .1, Z)); }
}

// torre branca à beira do rio, com guaritas nos cantos e um baluarte à frente
function riverTower(B, w) {
  const p = w.farol = V(w.cx + 52, VALLEY, w.riverZ - 4.5), c = '#f3ead6', turret = (x, z, y, s) => { B.geo(new THREE.CylinderGeometry(s, s * .8, s * 2.6, 8), c, x, y + s * 1.3, z); B.geo(new THREE.SphereGeometry(s * 1.12, 8, 5, 0, 6.2832, 0, 1.5708), LIME, x, y + s * 2.6, z); };
  const merlons = (W, D, y, z0) => { for (const s of [-1, 1]) { for (let x = -W / 2 + .2; x < W / 2; x += .55) B.box(.3, .34, .16, c, x, y, z0 + s * D / 2); for (let z = -D / 2 + .3; z < D / 2; z += .55) B.box(.16, .34, .3, c, s * W / 2, y, z0 + z); } };
  B.place(p.x, p.y, p.z, .12); B.box(5.4, 2.6, 6.4, c, 0, -.9, -1.4, CELL.liso, .8); merlons(5.4, 6.4, 1.7, -1.4); B.box(5.6, .14, 6.6, STONE, 0, 1.35, -1.4);
  B.box(3, 6.4, 3, c, 0, 1.6, .2, CELL.liso, .9); B.box(3.3, .2, 3.3, STONE, 0, 5.6, .2); merlons(3.1, 3.1, 8, .2); B.box(1.9, 1.4, 1.9, c, 0, 8, .2); merlons(1.9, 1.9, 9.4, .2);
  for (const x of [-1, 1]) { for (const z of [-1, 1]) turret(x * 1.5, .2 + z * 1.5, 7, .34); turret(x * 2.7, -4.6, 1.3, .42); }
  B.box(2, .9, .4, LIME, 0, 3.7, -1.45); for (const x of [-.65, 0, .65]) B.box(.36, .7, .05, '#4d5c6e', x, 3.85, -1.67); for (const y of [2.4, 6.2]) for (const s of [-1, 1]) B.box(.4, .8, .05, '#4d5c6e', 0, y, .2 + s * 1.52);
  B.box(1.4, .14, 6, '#a5713f', 0, .1, 4.2);
}

function church(B, [x, z], y, w) {
  w.igreja = { x, y, z, ry: -.35 }; B.place(x, y, z, -.35); // a sineira está em monumentos.js
  B.box(4, 4, 8, LIME, 0, 0, 0, CELL.liso, .88); B.face([[-2.2, 4, 4.1], [2.2, 4, 4.1], [0, 5.3, 4.1]], LIME); B.face([[2.2, 4, 4.1], [2.2, 4, -4.1], [0, 5.3, -4.1], [0, 5.3, 4.1]], TILE[0], CELL.telha); B.face([[-2.2, 4, -4.1], [-2.2, 4, 4.1], [0, 5.3, 4.1], [0, 5.3, -4.1]], TILE[0], CELL.telha);
  B.box(1.1, 2, .1, '#4a3a30', 0, 0, 4); B.box(1.2, 1.1, .1, '#55677a', 0, 2.6, 4);
  for (const s of [-1, 1]) { B.box(1.6, 6.4, 1.6, LIME, s * 2.4, 0, 3.5, CELL.liso, .88); B.box(1.85, .2, 1.85, STONE, s * 2.4, 6.4, 3.5); for (const [w, d] of [[.5, 1.64], [1.64, .5]]) B.box(w, 1, d, '#55606e', s * 2.4, 4.9, 3.5); B.geo(new THREE.ConeGeometry(.85, 1.5, 8), '#8fa3b8', s * 2.4, 7.35, 3.5); }
  B.geo(new THREE.CylinderGeometry(1.7, 1.7, 1.8, 14), LIME, 0, 6, -1.6); B.geo(new THREE.SphereGeometry(1.8, 14, 8, 0, 6.2832, 0, 1.5708), WHITE, 0, 6.9, -1.6); B.geo(new THREE.CylinderGeometry(.35, .35, .8, 8), LIME, 0, 9, -1.6); B.geo(new THREE.ConeGeometry(.42, .5, 8), '#8fa3b8', 0, 9.65, -1.6);
}

// praça aberta ao rio: três alas amarelas com arcada, arco triunfal e estátua
function square(B, N, q, w, lamps) {
  const o = '#f2c75c', h = .95, z0 = w.riverZ + 2, z1 = q.z1, wing = (x, z, ww, d) => {
    B.place(x, VALLEY, z); N.place(x, VALLEY, z);
    const side = (a, b, l) => { const n = Math.max(1, Math.round(l / 2.6)); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const p = (u, y) => [a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u], f = [p(i / n, k * h), p((i + 1) / n, k * h), p((i + 1) / n, (k + 1) * h), p(i / n, (k + 1) * h)]; B.face(f, o, k ? CELL.simples : CELL.arcada, k ? 1 : .88); if (k && (i + k) % 2) N.face(f, '#ffffff', LIT[i % 3], 1, .02); } };
    const X = ww / 2, D = d / 2; side([-X, D], [X, D], ww); side([X, -D], [-X, -D], ww); side([X, D], [X, -D], d); side([-X, -D], [-X, D], d);
    B.box(ww + .2, .12, d + .2, LIME, 0, 3 * h - .1, 0); const y = 3 * h, i = Math.min(X, D), A = [-X - .1, y, D + .1], C = [X + .1, y, D + .1], E = [X + .1, y, -D - .1], G = [-X - .1, y, -D - .1], long = ww > d, r = y + 1, P = long ? [-X + i, r, 0] : [0, r, D - i], Q = long ? [X - i, r, 0] : [0, r, -D + i];
    if (long) { B.face([A, C, Q, P], TILE[1], CELL.telha); B.face([E, G, P, Q], TILE[1], CELL.telha); B.face([C, E, Q], TILE[1], CELL.telha); B.face([G, A, P], TILE[1], CELL.telha); } else { B.face([C, E, Q, P], TILE[1], CELL.telha); B.face([G, A, P, Q], TILE[1], CELL.telha); B.face([A, C, P], TILE[1], CELL.telha); B.face([E, G, Q], TILE[1], CELL.telha); }
  };
  const L = q.w / 2 - 1.5; for (const s of [-1, 1]) { wing(q.x + s * L, (z0 + z1) / 2, 3, z1 - z0); wing(q.x + s * (L / 2 + .6), z1 - 1.5, L - 3.6 - 1.2, 3); for (let i = 0; i < 4; i++) lamps.push(V(q.x + s * (L - 2.6), VALLEY + 1.5, z0 + 2 + i * 3.4)); }
  B.place(q.x, VALLEY + .04, 0); // chão de calçada em xadrez
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const s = (q.w - 6) / 8, t = (z1 - z0 - 3) / 5, a = -q.w / 2 + 3 + i * s, b = z0 + j * t; B.face([[a, 0, b + t], [a + s, 0, b + t], [a + s, 0, b], [a, 0, b]], (i + j) % 2 ? '#efe9db' : '#d8cfbd'); }
  // arco
  B.place(q.x, VALLEY, z1 - 1.5); for (const s of [-1, 1]) { B.box(1.5, 3.4, 2.2, STONE, s * 1.65, 0, 0, CELL.liso, .88); for (const z of [-1.15, 1.15]) B.box(.3, 3.1, .25, WHITE, s * 1.65, 0, z); }
  B.box(4.8, 1.3, 2.2, STONE, 0, 3.4, 0); B.box(5.2, .22, 2.6, WHITE, 0, 4.7, 0); B.box(2.6, .8, 1.6, STONE, 0, 4.92, 0); for (const x of [-.7, 0, .7]) B.box(.32, x ? .8 : 1.15, .32, WHITE, x, 5.72, 0);
}

// ------------------------------------------------------------- pontes
export function buildBridges(w) {
  const B = new Builder(), z = w.riverZ, lights = [];
  // a ponte vermelha: tabuleiro em treliça, torres com cruzes, cabos em parábola e pendurais
  { const x0 = w.cx - 34, deck = 5.6, top = 17, T = [-13, -33], ends = [16, -62], hw = 1.25;
    B.place(x0, VALLEY, z); const y = deck;
    B.box(hw * 2, .22, ends[0] - ends[1], '#6d6f76', 0, y, (ends[0] + ends[1]) / 2); for (const s of [-1, 1]) { B.box(.16, .34, ends[0] - ends[1], RED, s * hw, y, (ends[0] + ends[1]) / 2); B.box(.14, .14, ends[0] - ends[1], RED, s * hw, y - 1, (ends[0] + ends[1]) / 2); }
    for (let a = ends[1], i = 0; a < ends[0] - .1; a += 1.5, i++) for (const s of [-1, 1]) { B.beam(V(s * hw, y - .93, a + (i % 2 ? 1.5 : 0)), V(s * hw, y, a + (i % 2 ? 0 : 1.5)), .09, RED); if (s > 0) B.box(hw * 2, .1, .1, RED, 0, y - 1, a); }
    for (const t of T) {
      B.box(4.6, 1.8, 3, STONE, 0, -.6, t); for (const s of [-1, 1]) B.beam(V(s * 1.75, 1.2, t), V(s * 1.45, top, t), .5, RED, .7);
      for (const [a, b] of [[1.6, 4.2], [7, 10], [10, 13], [13, 16]]) for (const s of [-1, 1]) B.beam(V(-s * 1.6, a, t), V(s * 1.5, b, t), .17, RED); for (const h of [4.3, 7, 10, 13, 16.3]) B.box(3.2, .3, .5, RED, 0, h, t);
    }
    for (const s of [-1, 1]) {
      const X = s * 1.45, main = (u) => V(X, y + .9 + (top - y - .9) * (2 * u - 1) ** 2, T[0] + (T[1] - T[0]) * u), back = (t, e) => (u) => V(X, top + (y + .2 - top) * u - 1.5 * Math.sin(u * Math.PI) * .9, t + (e - t) * u);
      for (const [f, n] of [[main, 20], [back(T[0], ends[0]), 18], [back(T[1], ends[1]), 18]]) for (let i = 0; i < n; i++) { const p = f(i / n), q = f((i + 1) / n); B.beam(p, q, .15, RED); if (i && p.y > y + .4) B.beam(V(X, y + .2, p.z), p, .045, '#d8604c'); if (s > 0 && i % 2 === 0) lights.push(V(x0 + p.x, VALLEY + p.y, z + p.z)); }
    }
    for (const a of [7, 11.5, 15.5, -50, -55, -60]) B.box(2, y - 1, .7, STONE, 0, 0, a, CELL.liso, .85);
  }
  // a ponte branca, ao longe: viaduto baixo com dois pares de mastros atirantados
  { const x0 = w.cx + 84, y = 3; B.place(x0, VALLEY, z); B.box(3, .4, 84, WHITE, 0, y, -23); for (let a = 14; a > -64; a -= 4) B.box(2.2, y, .5, '#dfe3e4', 0, 0, a, CELL.liso, .85);
    for (const t of [-15, -31]) for (const s of [-1, 1]) { B.beam(V(s * 1.9, 0, t), V(s * 1.5, 13, t), .5, WHITE); B.box(3.4, .3, .5, WHITE, 0, 8.5, t); for (let i = 1; i <= 7; i++) for (const e of [-1, 1]) B.beam(V(s * 1.5, 12.6 - i * .5, t), V(s * 1.45, y + .4, t + e * i * 1.12), .05, WHITE); if (s > 0) lights.push(V(x0, VALLEY + 13.3, z + t)); } }
  // Cristo Rei, na margem de lá
  { B.place(w.cx - 48, VALLEY, z - 56); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.beam(V(a * 1.3, 0, b * 1.3), V(a * .8, 9, b * .8), .8, STONE); B.box(3, .7, 3, STONE, 0, 9, 0); B.box(.9, 3.2, .7, WHITE, 0, 9.7, 0); B.box(4.2, .45, .5, WHITE, 0, 12.1, 0); B.box(.5, .6, .5, WHITE, 0, 13, 0); }
  // cais ao longo do rio, com escadaria em frente à praça
  B.place(w.cx, VALLEY, z); B.box(240, 1.2, 1, STONE, 0, -1.02, 0); B.box(240, .06, 4, '#ddd5c4', 0, 0, 2.4); for (let i = 0; i < 4; i++) B.box(9 - i, .12, .5, LIME, w.praca.x - w.cx, .04 - i * .13, -.7 - i * .4);
  for (const s of [-1, 1]) { B.box(.45, 2.4, .45, STONE, w.praca.x - w.cx + s * 2.2, 0, -.4); B.geo(new THREE.SphereGeometry(.3, 8, 6), STONE, w.praca.x - w.cx + s * 2.2, 2.65, -.4); }
  return { geo: B.build(), lights };
}

// ------------------------------------------------------------- miradouro
export function buildHill(w, rand, gate) {
  const B = new Builder(), N = 150, A = (i) => i / N * Math.PI * 2, P = (i, d, y) => { const p = w.around(A(i), d); return V(p.x, y, p.z); };
  const grass = new THREE.Color('#9dbb63'), dry = new THREE.Color('#c2bf73'), c = new THREE.Color(), tint = (p) => c.copy(grass).lerp(dry, .32 + .3 * Math.sin(p.x * .23 + p.y) * Math.cos(p.z * .27)).multiplyScalar(.97 + rand() * .05);
  const band = (d0, y0, d1, y1, color) => { for (let i = 0; i < N; i++) { const a = P(i, d1, y1), b = P(i + 1, d1, y1); B.face([a, b, P(i + 1, d0, y0), P(i, d0, y0)], color === 'relva' ? tint(a) : typeof color === 'function' ? color(i) : color); } };
  for (let i = 0; i < N; i++) B.face([P(i, -1.9, -.53), P(i + 1, -1.9, -.53), [w.cx, -.53, w.cz]], '#aac270');
  for (let i = 1; i < TERRACES.length; i++) { const [d0, y0] = TERRACES[i - 1], [d1, y1, wall] = TERRACES[i]; if (wall) band(d0, y0, d1, y1, (k) => (k % 2 ? '#d9cdb4' : '#cfc2a8')); else { const m = (d0 + d1) / 2, y = (y0 + y1) / 2; band(d0, y0, m, y, 'relva'); band(m, y, d1, y1, 'relva'); } }
  // muretes caiados na beira de cada socalco e caminho de saibro por trás
  const strip = (a, b, color, up = .03) => band(a, hillY(a) + up, b, hillY(b) + up, color);
  for (const d of [3.1, 6.3, 9.9]) { strip(d - 1.02, d - .94, '#cbbd9c', .05); strip(d - .94, d - .22, (i) => (i % 2 ? '#eadfc6' : '#e5d9be'), .04); band(d - .2, hillY(d) + .3, d + .06, hillY(d) + .3, LIME); band(d + .06, hillY(d) + .3, d + .06, hillY(d) - .05, STONE); band(d - .2, hillY(d), d - .2, hillY(d) + .3, STONE); }
  // escadarias, do passeio à avenida
  const stairs = [-.5, -.17, -.83, .5].map((k) => k * Math.PI), LINE = [[-.1, -.5], [3.1, -2.84], [6.3, -5.54], [9.9, -9.06], [10.95, VALLEY + .06]];
  const lineY = (d) => { const i = Math.max(1, LINE.findIndex(([x]) => d <= x)), [a, y0] = LINE[i - 1], [b, y1] = LINE[i]; return y0 + (y1 - y0) * (d - a) / (b - a); };
  for (const a of stairs) {
    const at = (d) => { const p = w.around(a, d); return V(p.x, lineY(d), p.z); }, o = at(1).sub(at(0)), ry = Math.atan2(o.x, o.z), side = V(Math.cos(ry), 0, -Math.sin(ry));
    for (let d = 0, i = 0; d < 10.9; d += .3, i++) { const p = at(d); B.place(p.x, p.y - 1.1, p.z, ry); B.box(1.5, 1.1, .32, i % 2 ? '#f3ecdc' : '#e4dac4'); }
    B.place(); for (let i = 1; i < LINE.length; i++) for (const s of [-1, 1]) { const p = at(LINE[i - 1][0]).addScaledVector(side, s * .84), q = at(LINE[i][0]).addScaledVector(side, s * .84); B.beam(p.setY(p.y - .1), q.setY(q.y - .1), .2, LIME, .95); }
  }
  const nearStairs = (p, r = 1.3) => stairs.some((a) => [.5, 4.5, 8.5].some((d) => { const q = w.around(a, d), n = w.around(a, d + 1), k = Math.hypot(n.x - q.x, n.z - q.z); return Math.abs(((p.x - q.x) * (n.z - q.z) - (p.z - q.z) * (n.x - q.x)) / k) < r && (p.x - w.cx) * (q.x - w.cx) + (p.z - w.cz) * (q.z - w.cz) > 0; }));
  // passeio de calçada com lista preta, e balaustrada aberta em frente ao funicular
  band(-1.9, -.53, -1.6, -.52, '#6b6a70'); band(-1.6, -.52, -.55, -.52, (i) => (i % 6 < 3 ? '#efeadd' : '#e2dccb')); band(-.55, -.52, -.1, -.52, '#6b6a70'); band(-.1, -.52, 0, -.53, STONE);
  const atGate = (p, r) => p.x < w.b.xMin && Math.abs(p.z - gate) < r, open = (p) => atGate(p, 1.4) || nearStairs(p, .85);
  for (let i = 0; i < N * 2; i++) { const a = i / 2, p = P(a, -.12, -.5), q = P(a + .5, -.12, -.5); if (open(p) || open(q)) continue; B.place(); if (i % 12 === 0) B.box(.26, .62, .26, LIME, p.x, p.y, p.z); else B.box(.09, .4, .09, LIME, p.x, p.y, p.z); B.beam(p.clone().setY(-.07), q.clone().setY(-.07), .2, WHITE, .09); }
  // avenida: passeios, faixa de rodagem, carris e traços
  const R = w.ringD, y = VALLEY; band(R - 1.9, y + .02, R - 1.2, y + .07, '#e4decf'); band(R - 1.2, y + .05, R + 1.2, y + .05, '#7d7e86'); band(R + 1.2, y + .07, R + 1.9, y + .07, '#e4decf');
  for (const d of [-.75, -.33]) band(R + d, y + .065, R + d + .07, y + .065, '#c9ccd2'); for (let i = 0; i < N; i += 2) B.face([P(i + 1.1, R + .04, y + .066), P(i, R + .04, y + .066), P(i, R + .12, y + .066), P(i + 1.1, R + .12, y + .066)], '#f2efe6');
  // do lado de lá da avenida: calçada com losangos e, à frente, canteiros de relva com sebe
  const flat = (i, d, up) => { const p = P(i, d, 0); return p.setY(groundY(w, p.x, p.z) + up); }, patch = (i, n, a, b, up, color) => B.face([flat(i, b, up), flat(i + n, b, up), flat(i + n, a, up), flat(i, a, up)], color);
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) patch(i, 1, 14.9 + j * 1.55, 16.45 + j * 1.55, .035, (i + j) % 2 ? '#eae4d6' : '#dcd4c3');
  const front = (i) => A(i) > Math.PI * 1.2 && A(i) < Math.PI * 1.96, beds = [];
  for (let i = 0; i < N; i++) if (front(i) && i % 9 < 7 && Math.abs(i + .5 - N * .845) > 3) { patch(i, 1, 16, 19.2, .07, tint(P(i, 17, VALLEY))); for (const d of [16, 19.2]) { const p = flat(i, d, .05), q = flat(i + 1, d, .05); B.place(); B.beam(p, q, .26, '#6f9a52', .34); } if (i % 9 === 3) beds.push(flat(i + .5, 17.6, .03)); }

  // plantações em sectores: alfazema no socalco do meio, vinha no de baixo
  const lavender = [], vines = [], posts = [], LAV = [[-.42, -.24], [-.94, -.88], [.1, .42], [.62, .9]], VINE = [[-.78, -.55], [-.12, .3], [.56, .86]], within = (a, l) => l.some(([x, y]) => { const k = ((a / Math.PI + 1) % 2 + 2) % 2 - 1; return k > x && k < y; });
  const rows = (list, spans, ds, gap) => { for (const d of ds) { const n = Math.round(w.perimeter(d) / gap); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, p = w.around(a, d); if (within(a, spans) && !nearStairs(p) && !atGate(p, 2.4)) list.push(V(p.x, hillY(d) - .02, p.z)); } } };
  rows(lavender, LAV, [3.75, 4.25, 4.75], .5); rows(vines, VINE, [7.05, 7.75, 8.45], .72);

  // bancos e candeeiros ao longo dos caminhos
  for (const [d, gap] of [[2.2, 9], [5.4, 11], [9, 13]]) { const n = Math.round(w.perimeter(d) / gap); for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, p = w.around(a, d), q = w.around(a, d + 1); if (nearStairs(p, 1.6) || atGate(p, 2.6)) continue; if (i % 2) posts.push(V(p.x, hillY(d) - .05, p.z)); else { B.place(p.x, hillY(d) - .04, p.z, Math.atan2(q.x - p.x, q.z - p.z)); B.box(1.1, .07, .34, '#a5713f', 0, .3, 0); B.box(1.1, .3, .06, '#a5713f', 0, .42, -.18); for (const s of [-1, 1]) B.box(.07, .34, .3, '#3d4250', s * .42, 0, 0); } } }
  // quiosque verde com esplanada, num dos canteiros da frente
  { const p = flat(N * .845, 17.5, .05); B.place(p.x, p.y, p.z, .3); const G = '#2f6b52'; B.geo(new THREE.CylinderGeometry(2.6, 2.6, .06, 20), '#e9e1d0', 0, .06, 0); B.geo(new THREE.CylinderGeometry(.72, .72, .75, 8), G, 0, .45, 0); B.geo(new THREE.CylinderGeometry(.66, .66, .7, 8), '#dfeaf0', 0, 1.15, 0); for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * 6.2832; B.box(.09, 1.5, .09, G, Math.sin(t) * .7, .1, Math.cos(t) * .7); } B.geo(new THREE.CylinderGeometry(.8, 1.12, .28, 8), G, 0, 1.68, 0); B.geo(new THREE.ConeGeometry(.8, .5, 8), '#3f8166', 0, 2.05, 0); B.geo(new THREE.SphereGeometry(.09, 8, 6), '#f0b43a', 0, 2.36, 0);
    for (const [x, z, c] of [[-1.7, .7, '#f6bd36'], [1.6, 1, WHITE], [-.5, -1.8, '#4f86c6']]) { B.box(.05, 1.25, .05, '#8a6a4e', x, .08, z); B.geo(new THREE.ConeGeometry(.75, .34, 8), c, x, 1.42, z); B.geo(new THREE.CylinderGeometry(.27, .27, .05, 10), WHITE, x, .5, z); } }

  // onde crescem as árvores
  const pines = [], cypress = [], bushes = [];
  for (let i = 0; i < 150; i++) { const u = rand() * 6.2832, k = Math.floor(rand() * 3), d = [.7, 3.8, 7][k] + rand() * 1.2, p = w.around(u, d); if (atGate(p, 2.4) || nearStairs(p, 1.5) || (k && within(u, k === 1 ? LAV : VINE))) continue; const at = V(p.x, hillY(d) - .05, p.z); (k && i % 5 < 2 ? pines : k && i % 5 === 2 ? cypress : bushes).push(at); }
  return { geo: B.build(), pines, cypress, bushes, beds, lavender, vines, posts };
}

export const GEO = {
  arvore() { const B = new Builder(); B.geo(new THREE.CylinderGeometry(.07, .1, .8, 5), '#8a6a4e', 0, .4, 0); for (const [x, y, z, r] of [[0, 1.25, 0, .62], [.36, 1.05, .16, .42], [-.3, 1.1, -.2, .44]]) B.geo(new THREE.IcosahedronGeometry(r, r > .5 ? 1 : 0), '#ffffff', x, y, z); return B.build(); },
  pinheiro() { const B = new Builder(); B.geo(new THREE.CylinderGeometry(.07, .13, 1.7, 5), '#a07a5a', 0, .85, 0); for (const [x, y, z, r] of [[0, 1.95, 0, 1], [.5, 1.8, .3, .62], [-.45, 1.78, -.3, .66]]) B.geo(new THREE.SphereGeometry(r, 9, 6).scale(1, .42, 1), '#ffffff', x, y, z); return B.build(); },
  cipreste() { const B = new Builder(); B.geo(new THREE.ConeGeometry(.3, 2.4, 7), '#ffffff', 0, 1.25, 0); return B.build(); },
  arbusto() { const B = new Builder(); B.geo(new THREE.IcosahedronGeometry(.42, 1).scale(1, .75, 1), '#ffffff', 0, .25, 0); B.geo(new THREE.IcosahedronGeometry(.28, 1), '#f2f2f2', .38, .18, .1); return B.build(); },
  alfazema() { const B = new Builder(); B.geo(new THREE.IcosahedronGeometry(.2, 0).scale(1, .7, 1), '#8fa878', 0, .08, 0); B.geo(new THREE.ConeGeometry(.22, .36, 6).rotateX(Math.PI), '#9b83d6', 0, .3, 0); return B.build(); },
  videira() { const B = new Builder(); B.box(.05, .62, .05, '#8a6a4e'); B.geo(new THREE.IcosahedronGeometry(.36, 0).scale(1.2, .85, 1), '#ffffff', 0, .5, 0); return B.build(); },
  carro(color) { const B = new Builder(); B.box(.36, .17, .78, color, 0, .08, 0); B.box(.32, .15, .42, '#dfeaf0', 0, .25, -.04); B.box(.33, .03, .36, color, 0, .4, -.04); for (const s of [-1, 1]) for (const z of [-.24, .24]) B.box(.06, .15, .16, '#2c2f38', s * .17, 0, z); return B.build(); },
  // eléctrico 28: frente ao longo de x, como os outros veículos sobre carris
  eletrico(L) {
    const B = new Builder(), y = '#f6bd36'; B.box(L * .7, .2, .6, '#3d4250', 0, .02, 0); B.box(L, .42, .86, y, 0, .2, 0); B.box(L, .07, .89, LIME, 0, .58, 0); B.box(L * .97, .42, .8, '#5d7488', 0, .65, 0);
    const n = Math.round(L / .42); for (let i = 0; i <= n; i++) B.box(.07, .42, .86, LIME, -L * .485 + i / n * L * .97, .65, 0); B.box(L + .04, .1, .92, y, 0, 1.07, 0); B.box(L * .8, .12, .6, LIME, 0, 1.17, 0);
    for (const s of [-1, 1]) B.box(.05, .12, .2, '#fff3c4', s * (L / 2 + .02), .34, 0); if (L > 2) B.beam(V(-.2, 1.29, 0), V(.55, 1.85, 0), .04, '#3d4250'); return B.build();
  },
  veleiro() { const B = new Builder(); B.box(.5, .24, 1.7, WHITE, 0, 0, 0); B.face([[-.25, .24, .85], [0, .24, 1.3], [0, 0, 1.2], [-.25, 0, .85]].reverse(), WHITE); B.face([[.25, .24, .85], [0, .24, 1.3], [0, 0, 1.2], [.25, 0, .85]], WHITE); B.box(.05, 2.7, .05, '#8a6a4e', 0, .2, .15); for (const s of [1, -1]) { const a = [[.01 * s, .5, .1], [.01 * s, .5, -.95], [.01 * s, 2.75, .1]], b = [[.01 * s, .45, 1.1], [.01 * s, .45, .22], [.01 * s, 2.3, .2]]; B.face(s > 0 ? a : a.reverse(), '#ffffff'); B.face(s > 0 ? b : b.reverse(), '#f6bd36'); } return B.build(); },
  palmeira() { const B = new Builder(); for (let i = 0; i < 4; i++) B.geo(new THREE.CylinderGeometry(.075, .1, .62, 6), '#b08a62', Math.sin(i * .5) * .07, .3 + i * .58, 0); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, c = Math.cos(a), s = Math.sin(a), at = (r, y, k = 0) => [c * r - s * k, y, s * r + c * k]; for (const f of [[at(0, 2.45), at(.62, 2.62, -.15), at(.62, 2.62, .15)], [at(.62, 2.62, -.15), at(1.2, 2.2), at(.62, 2.62, .15)]]) { B.face(f, '#ffffff'); B.face([...f].reverse(), '#e4e4e4'); } } return B.build(); },
  // balão de ar quente: gomos em duas cores com uma faixa, e o cesto
  balao(c1, c2, band) {
    const B = new Builder(), P = [[.42, 1.3], [1.02, 2.15], [1.5, 3.1], [1.62, 3.95], [1.4, 4.8], [.82, 5.42], [0, 5.65]], n = 16, at = (k, i) => { const a = i / n * 6.2832; return [Math.sin(a) * P[k][0], P[k][1], Math.cos(a) * P[k][0]]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < P.length - 1; k++) { const c = k === 2 ? ((i % 2) ? band : LIME) : i % 2 ? c1 : c2; B.face(k === P.length - 2 ? [at(k, i), at(k, i + 1), at(k + 1, i)] : [at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)], c); }
    B.box(.56, .42, .56, '#a5713f', 0, 0, 0); B.box(.62, .07, .62, '#7a5230', 0, .4, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) B.beam(V(x * .26, .44, z * .26), V(x * .3, 1.32, z * .3), .03, '#6b5a48'); return B.build();
  },
  velas() { const B = new Builder(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (r, k) => [c * r - s * k, s * r + c * k, 0], f = [at(.3, 0), at(2.1, 0), at(2.1, .62)]; B.face(f, WHITE); B.face([...f].reverse(), WHITE); B.beam(V(0, 0, 0), V(c * 2.3, s * 2.3, 0), .06, '#7a5230'); } return B.build(); },
  moinho() { const B = new Builder(); B.geo(new THREE.CylinderGeometry(.85, 1.1, 2.6, 12), LIME, 0, 1.3, 0); B.geo(new THREE.CylinderGeometry(1.12, 1.14, .34, 12), '#3f69b8', 0, .17, 0); B.geo(new THREE.ConeGeometry(1.02, .95, 12), '#8f4a34', 0, 3.05, 0); B.box(.42, .8, .08, '#3f69b8', 0, .3, 1.06); return B.build(); },
  golfinho() { const B = new Builder(), c = '#6f8aa3'; B.geo(new THREE.SphereGeometry(.34, 10, 8).scale(.75, .8, 2.5), c); B.geo(new THREE.SphereGeometry(.28, 10, 8).scale(.7, .6, 2.3), '#dfe9ef', 0, -.1, .06); B.geo(new THREE.ConeGeometry(.1, .4, 6).rotateX(Math.PI / 2), c, 0, -.04, 1); B.geo(new THREE.ConeGeometry(.13, .4, 4).rotateX(-.6), c, 0, .36, -.1); for (const s of [-1, 1]) B.geo(new THREE.ConeGeometry(.13, .5, 4).scale(1, 1, .3).rotateZ(-s * 1.3).rotateY(s * .5), c, s * .22, 0, -.95); return B.build(); },
  cacilheiro() { const B = new Builder(); B.box(1.5, .5, 4.6, '#e4682f', 0, 0, 0); B.box(1.55, .12, 4.7, WHITE, 0, .5, 0); B.box(1.3, .6, 3.7, WHITE, 0, .62, 0); for (const s of [-1, 1]) B.box(.02, .26, 3.3, '#4d6378', s * .66, .82, 0); B.box(1, .5, 1.5, WHITE, 0, 1.22, .5); B.box(1.02, .22, 1.3, '#4d6378', 0, 1.4, .55); B.geo(new THREE.CylinderGeometry(.16, .18, .7, 8), '#e4682f', 0, 1.55, -.75); return B.build(); },
};
export const materials = (w) => ({ base: w.mat('#ffffff', { map: atlasTex() }), lit: w.mat('#ffffff', { map: atlasTex() }, .62), night: new THREE.MeshBasicMaterial({ map: (night ||= drawNight()), transparent: true, depthWrite: false }), water: w.mat('#7fbcd6', { map: (water ||= drawWater()) }) });
