// O desenho do farol, do castelo e da igreja. Tudo vai para a malha dos monumentos (cidade.js): não há materiais nem malhas novas.
// A luz, a sombra nos cantos e a variação de tom das pedras ficam nas cores dos vértices. O que mexe está em monumentos.js.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2;
const SUN = V(.42, .72, .55).normalize(), COLORS = new Map(), tint = (c) => { let k = COLORS.get(c); if (!k) COLORS.set(c, k = new THREE.Color(c)); return k; };
// contas próprias: usar o acaso da cidade mudava o sítio de todas as casas
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
// plantas: pontos [x, z] pela ordem frente-esquerda, frente-direita, trás-direita, trás-esquerda
const rect = (w, d, x = 0, z = 0) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
const out = ([ax, az], [bx, bz]) => { const l = Math.hypot(bx - ax, bz - az) || 1; return [(az - bz) / l, (bx - ax) / l]; };
const grow = (P, d) => P.map((p, i) => { const n = out(P[(i + P.length - 1) % P.length], p), m = out(p, P[(i + 1) % P.length]), k = d / Math.max(.35, 1 + n[0] * m[0] + n[1] * m[1]); return [p[0] + (n[0] + m[0]) * k, p[1] + (n[1] + m[1]) * k]; });
// arco: pontos [x, y] da base esquerda à base direita; `tip` faz a ogiva
function arch(w, h, seg = 6, tip = false) {
  const P = [[-w / 2, 0]], rise = tip ? Math.min(h * .6, w * .8) : w / 2, s = h - rise;
  for (let i = 0; i <= seg; i++) { const u = i / seg; if (!tip) P.push([-Math.cos(u * Math.PI) * w / 2, s + Math.sin(u * Math.PI) * rise]); else { const v = u < .5 ? u * 2 : 2 - u * 2, a = v * Math.PI / 3; P.push([(u < .5 ? 1 : -1) * (w / 2 - w * Math.cos(a)), s + Math.sin(a) / .866 * rise]); } }
  P.push([w / 2, 0]); return P;
}

class Obra {
  constructor(B, cell, seed) { this.B = B; this.cell = cell; this.base = B.m.clone(); this.m = new THREE.Matrix4(); this.rnd = rng(seed); this.fx = null; }
  // o que `f` desenhar fica deslocado e virado (a frente é +z)
  at(x, y, z, ry, f) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); f(); this.m.copy(keep); }
  // face de 3 ou 4 pontos; ao: sombra em cada ponto; N: normais em cada ponto, para as formas redondas
  face(pts, color, ao = 1, N = null, uv = this.cell.liso) {
    const B = this.B, p = pts.map((a) => V(...a).applyMatrix4(this.m)), flat = N ? null : p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), q = p.length === 4, c = tint(color), [u0, v0, u1, v1] = uv, t = q ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] : [[u0, v0], [u1, v0], [(u0 + u1) / 2, v1]];
    const col = p.map((a, i) => {
      const n = (N ? N[i].clone().transformDirection(this.m) : flat).clone().transformDirection(this.base), l = Math.pow(clamp(.5 + .5 * n.dot(SUN), 0, 1), 1.2), s = (.42 + .62 * l) * (ao[i] ?? ao);
      const k = [c.r * s * mix(.9, 1.03, l), c.g * s * mix(.92, 1, l), c.b * s * mix(1.06, .95, l)]; this.fx?.(k, a); return k;
    });
    for (const a of p) a.applyMatrix4(this.base);
    for (const i of q ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { B.pos.push(p[i].x, p[i].y, p[i].z); B.uv.push(...t[i]); B.col.push(...col[i]); }
  }
  // pano de parede em fiadas de pedra: base a0→b0, topo a1→b1. lo/hi: sombra em baixo e em cima; flare: a base abre em curva
  wall(a0, b0, a1, b1, y0, y1, color, { course = .45, block = .6, vary = .2, lo = .66, hi = 1, fade = .8, flare = false } = {}) {
    const ya = y0[0] ?? y0, yb = y0[1] ?? y0, H = y1 - Math.min(ya, yb), rows = Math.max(1, Math.round(H / course)), cols = Math.max(1, Math.round(Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) / block));
    const P = (u, v) => { const k = flare ? 1 - (1 - v) ** 2.4 : v; return [mix(mix(a0[0], b0[0], u), mix(a1[0], b1[0], u), k), mix(mix(ya, yb, u), y1, v), mix(mix(a0[1], b0[1], u), mix(a1[1], b1[1], u), k)]; };
    const S = (v) => Math.min(1, lo + (1 - lo) * v * H / fade) * Math.min(1, hi + (1 - hi) * (1 - v) * H / fade);
    for (let j = 0; j < rows; j++) { let tone = 1; const v = j / rows, w = (j + 1) / rows; for (let i = 0; i < cols; i++) { if (!i || (i + j) % 2) tone = 1 + (this.rnd() - .5) * vary; const u = i / cols, r = (i + 1) / cols, a = S(v) * tone, b = S(w) * tone; this.face([P(u, v), P(r, v), P(r, w), P(u, w)], color, [a, a, b, b]); } }
  }
  walls(P, Q, y0, y1, color, o) { P.forEach((a, i) => { const k = (i + 1) % P.length; this.wall(a, P[k], Q[i], Q[k], y0, y1, color, o); }); }
  cap(P, y, color, ao = 1) { for (let i = 1; i < P.length - 1; i++) this.face([P[0], P[i], P[i + 1]].map(([x, z]) => [x, y, z]), color, ao); }
  // perfil [saliência, altura] à volta de uma planta: cornijas, molduras e parapeitos
  sweep(P, prof, color, ao = 1) { for (let j = 0; j < prof.length - 1; j++) { const [d, y] = prof[j], [e, z] = prof[j + 1], A = grow(P, d), C = grow(P, e); for (let i = 0; i < P.length; i++) { const k = (i + 1) % P.length; this.face([[A[i][0], y, A[i][1]], [A[k][0], y, A[k][1]], [C[k][0], z, C[k][1]], [C[i][0], z, C[i][1]]], color, z > y + .001 || e < d ? ao : ao * .7); } } }
  // sólido de revolução com normais suaves; gomo: relevo dos gomos das cúpulas
  lathe(x, z, prof, seg, color, { gomo = 0, from = 0, to = TAU, ao = () => 1 } = {}) {
    const n = prof.length, full = to - from > 6.28, P = (i, j) => { const [r, y] = prof[clamp(j, 0, n - 1)], a = from + (to - from) * i / seg, k = r * (1 + (i % 2 ? -gomo : gomo)); return V(x + Math.cos(a) * k, y, z + Math.sin(a) * k); };
    const N = (i, j) => { const a = P(full ? (i + seg - 1) % seg : i - 1, j), b = P(i + 1, j), d = P(i, j + 1).sub(P(i, j - 1)).cross(b.sub(a)); if (d.lengthSq() < 1e-9) return V(0, 1, 0); if (gomo) { const r = P(i, j).sub(V(x, 0, z)).setY(0); d.normalize().addScaledVector(r.normalize(), i % 2 ? -.12 : .12); } return d.normalize(); };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const A = [[i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]].filter(([, k], q) => !(prof[k][0] < .001 && (q === 0 || q === 3))), c = Array.isArray(color) ? color[j] : color; this.face(A.map(([a, b]) => P(a, b).toArray()), c, A.map(([a, b]) => ao(b / (n - 1)) * (gomo && a % 2 ? .66 : 1)), A.map(([a, b]) => N(a, b))); }
  }
  block(w, h, d, color, x = 0, y = 0, z = 0, lo = 1, back = true) { const P = rect(w, d, x, z); P.forEach((a, i) => { if (i === 2 && !back) return; const b = P[(i + 1) % 4]; this.face([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]], color, [lo, lo, 1, 1]); }); this.cap(P, y + h, color); }
  slab(w, h, d, color, x, y, z, lo = 1) { this.block(w, h, d, color, x, y, z, lo, false); } // encostado a uma parede
  // faixa entre duas curvas, com espessura: frontões curvos, volutas e paredes por cima de um arco
  strip(lo, hi, z0, z1, color, { back = true, under = false, ends = true } = {}) {
    for (let i = 0; i < lo.length - 1; i++) { const [a, b] = lo[i], [c, d] = lo[i + 1], [e, f] = hi[i], [g, h] = hi[i + 1]; this.face([[a, b, z1], [c, d, z1], [g, h, z1], [e, f, z1]], color); this.face([[e, f, z1], [g, h, z1], [g, h, z0], [e, f, z0]], color); if (back) this.face([[c, d, z0], [a, b, z0], [e, f, z0], [g, h, z0]], color); if (under) this.face([[a, b, z0], [c, d, z0], [c, d, z1], [a, b, z1]], color, .7); }
    if (ends) { const n = lo.length - 1; this.face([[lo[0][0], lo[0][1], z0], [lo[0][0], lo[0][1], z1], [hi[0][0], hi[0][1], z1], [hi[0][0], hi[0][1], z0]], color); this.face([[lo[n][0], lo[n][1], z1], [lo[n][0], lo[n][1], z0], [hi[n][0], hi[n][1], z0], [hi[n][0], hi[n][1], z1]], color); }
  }
  // vão em arco com moldura saliente, na parede virada a +z
  window(w, h, frame, { fill = '#43525f', fw = .1, depth = .08, tip = false, seg = 6, sill = 0 } = {}) {
    const small = w < .55; if (small) depth = .03; // nos vãos pequenos a moldura é só a frente
    const I = arch(w, h, seg, tip), O = arch(w + fw * 2, h + fw, seg, tip), n = I.length;
    if (fill) for (let i = 0; i < n >> 1; i++) { const a = I[i], b = I[i + 1], c = I[n - 2 - i], d = I[n - 1 - i]; if (i + 1 < n - 2 - i) this.face([[a[0], a[1], .015], [d[0], d[1], .015], [c[0], c[1], .015], [b[0], b[1], .015]], fill, i ? .8 : 1.15); else this.face([[a[0], a[1], .015], [d[0], d[1], .015], [b[0], b[1], .015]], fill, .7); }
    for (let i = 0; i < n - 1; i++) { const a = I[i], b = I[i + 1], c = O[i], d = O[i + 1], t = i % 2 ? 1 : .93; this.face([[a[0], a[1], depth], [b[0], b[1], depth], [d[0], d[1], depth], [c[0], c[1], depth]], frame, t); if (!small) this.face([[c[0], c[1], 0], [c[0], c[1], depth], [d[0], d[1], depth], [d[0], d[1], 0]], frame); if (w > .7) this.face([[a[0], a[1], depth], [a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], depth]], frame, .7); }
    if (sill) this.block(w + fw * 3, .09, sill, frame, 0, -.09, sill / 2);
  }
  // repete `f` ao longo dos lados de uma planta, sempre virado para fora
  along(P, step, f, { sides = null, inset = 0 } = {}) { P.forEach((a, i) => { if (sides && !sides.includes(i)) return; const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / step)), n = out(a, b), ry = Math.atan2(n[0], n[1]); for (let j = 0; j < k; j++) { const u = (j + .5) / k; this.at(mix(a[0], b[0], u) - n[0] * inset, 0, mix(a[1], b[1], u) - n[1] * inset, ry, () => f(j, k, L / k)); } }); }
  // cordão manuelino: duas fitas torcidas à volta da planta
  rope(P, y, r, color, dark, step = .2) { const Q = grow(P, r * .9), R = grow(P, r * .1); P.forEach((_, i) => { const k = (i + 1) % P.length, L = Math.hypot(Q[k][0] - Q[i][0], Q[k][1] - Q[i][1]), n = Math.max(1, Math.round(L / step)), at = (A, u, yy) => [mix(A[i][0], A[k][0], u), yy, mix(A[i][1], A[k][1], u)]; for (let j = 0; j < n; j++) { const u = j / n, w = (j + 1) / n, s = .5 / n, c = j % 2 ? color : dark; this.face([at(R, u, y - r), at(R, w, y - r), at(Q, Math.min(1, w + s), y), at(Q, Math.min(1, u + s), y)], c, [.7, .7, 1, 1]); this.face([at(Q, u + s > 1 ? 1 : u + s, y), at(Q, Math.min(1, w + s), y), at(R, w, y + r), at(R, u, y + r)], c); } }); }
  // ameia em forma de escudo, com a cruz
  shield(w, h, t, color, cross) { const O = [[-.44, 0], [.44, 0], [.5, .66], [0, 1], [-.5, .66]].map(([x, y]) => [x * w, y * h]), n = O.length; for (let i = 1; i < n - 1; i++) { const f = [O[0], O[i], O[i + 1]]; this.face(f.map(([x, y]) => [x, y, t / 2]), color, [.8, i < 2 ? .8 : 1, 1]); this.face(f.reverse().map(([x, y]) => [x, y, -t / 2]), color, .9); } for (let i = 1; i < n; i++) { const a = O[i], b = O[(i + 1) % n]; if (b[1] || a[1]) this.face([[a[0], a[1], t / 2], [a[0], a[1], -t / 2], [b[0], b[1], -t / 2], [b[0], b[1], t / 2]], color); } for (const [x, y] of [[.09, .3], [.27, .1]]) this.face([[-x * w, (.47 - y) * h, t / 2 + .012], [x * w, (.47 - y) * h, t / 2 + .012], [x * w, (.47 + y) * h, t / 2 + .012], [-x * w, (.47 + y) * h, t / 2 + .012]], cross); }
  // ameia de castelo; algumas têm seteira
  merlon(w, h, t, color, slit) { const k = 1 + (this.rnd() - .5) * .24, a = rect(w, t); a.forEach((p, i) => { const q = a[(i + 1) % 4]; this.face([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], h, q[1]], [p[0], h, p[1]]], color, [.72, .72, k, k]); }); this.cap(a, h, color, k * 1.04); if (slit) this.face([[-.03, h * .25, t / 2 + .012], [.03, h * .25, t / 2 + .012], [.03, h * .8, t / 2 + .012], [-.03, h * .8, t / 2 + .012]], '#3a3128'); }
  // hera: folhas em losango, mais juntas em baixo; a parede é a face +z
  ivy(w, h, n) { for (let i = 0; i < n; i++) { const v = this.rnd() ** 1.5, x = (this.rnd() - .5) * w * (1 - v * .7) + Math.sin(v * 5) * w * .12, y = v * h, s = .13 + this.rnd() * .1, z = .03 + this.rnd() * .07, a = this.rnd() * 1.2 - .6, c = Math.cos(a) * s, d = Math.sin(a) * s; this.face([[x - d, y - c, z], [x + c, y - d, z + .04], [x + d, y + c, z], [x - c, y + d, z + .05]], ['#5f7f3a', '#4c6b34', '#76934a', '#3f5a2e'][i % 4], .8 + this.rnd() * .4); } }
}

// ---------------------------------------------------------------- farol
// Torre manuelina à beira-rio, com o rio para -z. O foco nasce a y = 9,9 (ceu.js) e o cata-vento roda a y = 11,75 (monumentos.js).
export function towerModel(B, cell) {
  const S = new Obra(B, cell, 41), c = '#efdfbf', trim = '#fbf1da', dark = '#c9b389', glass = '#3d4c5b', slate = '#f3e8cf';
  // a pedra escurece e esverdeia junto à água
  S.fx = (k, p) => { const w = clamp((1.15 - p.y) / 1.7, 0, 1) ** 1.3; if (w && p.z < 2.4) { k[0] *= mix(1, .42, w); k[1] *= mix(1, .5, w); k[2] *= mix(1, .44, w); } };
  const guarita = (x, z, y, r) => { // com o pé em cone e a cúpula de gomos
    S.lathe(x, z, [[.05, y - r * 2.1], [r * .6, y - r * 1.2], [r * 1.12, y - r * .1], [r, y + .06], [r, y + r * 2], [r * 1.2, y + r * 2.12], [r * 1.1, y + r * 2.35]], 6, [dark, c, trim, c, trim, trim], { ao: (v) => .72 + v * .3 });
    S.lathe(x, z, [[r * 1.06, y + r * 2.35], [r * 1.08, y + r * 2.8], [r * .72, y + r * 3.5], [.05, y + r * 3.95], [0, y + r * 4.7]], 8, slate, { gomo: .07 });
    for (let i = 0; i < 3; i++) S.at(x, y + r * .7, z, i * TAU / 3 + .4, () => S.face([[-.045, 0, r * 1.01], [.045, 0, r * 1.01], [.045, r * .9, r * 1.01], [-.045, r * .9, r * 1.01]], glass));
  };
  // baluarte com a proa redonda
  const prow = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [Math.cos(a) * 2.7, -2.7 - Math.sin(a) * 2.5]; }), Q = [[-2.7, 1.8], [2.7, 1.8], ...prow], foot = grow(Q, .28);
  S.walls(foot, Q, -1, 1.45, c, { flare: true, course: .62, block: 1, lo: .8, hi: .8, fade: .5 });
  S.rope(Q, 1.1, .1, trim, dark, .46); S.sweep(Q, [[0, 1.36], [.14, 1.46], [.14, 1.58], [-.22, 1.58], [-.22, 1.42]], trim); S.cap(grow(Q, -.22), 1.42, '#d9c8a4', .92);
  S.along(Q, 2.4, () => S.at(0, .18, .1, 0, () => S.window(.42, .52, trim, { fill: '#2a2f36', fw: .08, seg: 3 })), { sides: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
  S.along(Q, .86, (j, k, w) => S.at(0, 1.56, 0, 0, () => S.shield(Math.min(.6, w * .76), .56, .13, c, trim)), { inset: -.02 });
  for (const [x, z] of [[2.72, 1.7], [-2.72, 1.7], [2.5, -3.75], [-2.5, -3.75]]) guarita(x, z, 1.5, .4);
  S.at(0, .16, 1.86, 0, () => S.window(.8, 1.05, trim, { fill: '#5a3b26', fw: .13, tip: true, depth: .12 })); // porta do cais
  // corpo da torre, a afunilar
  const at = (y) => mix(3.16, 2.84, (y - 1.42) / 5.4), T = (y) => rect(at(y), at(y), 0, .2);
  S.walls(T(1.42), T(6.8), 1.42, 6.8, c, { lo: .55, hi: .6, fade: .9, course: .54, block: .75 });
  S.rope(T(3), 3, .11, trim, dark, .36); S.sweep(T(5.15), [[0, 5.06], [.09, 5.12], [.09, 5.2], [0, 5.26]], trim);
  for (let i = 0; i < 4; i++) S.at(0, 0, .2, i * Math.PI / 2, () => { const river = i === 2, z = (y) => at(y) / 2;
    // varanda: cachorros, balaústres e arcos; a do rio é a maior
    const w = river ? 2.3 : 1.15, n = river ? 5 : 2, d = river ? .62 : .4, y = 3.62;
    for (let k = 0; k <= n; k++) { const x = -w / 2 + .1 + k * (w - .2) / n; S.face([[x - .07, y - .42, z(y)], [x + .07, y - .42, z(y)], [x + .07, y, z(y) + d], [x - .07, y, z(y) + d]], dark); for (const s of [-1, 1]) S.face(s > 0 ? [[x + .07, y - .42, z(y)], [x + .07, y, z(y)], [x + .07, y, z(y) + d]] : [[x - .07, y - .42, z(y)], [x - .07, y, z(y) + d], [x - .07, y, z(y)]], dark); S.slab(.09, .82, .09, trim, x, y + .42, z(y) + d - .08); }
    S.slab(w + .1, .1, d + .04, trim, 0, y, z(y) + d / 2); S.slab(w, .3, .07, c, 0, y + .1, z(y) + d - .06); S.slab(w + .06, .06, .13, trim, 0, y + .4, z(y) + d - .07);
    S.face([[-w / 2, y + .1, z(4) + .02], [w / 2, y + .1, z(4) + .02], [w / 2, y + 1.2, z(4) + .02], [-w / 2, y + 1.2, z(4) + .02]], glass, [.8, .8, .5, .5]);
    for (let k = 0; k < n; k++) { const cw = (w - .2) / n, A = arch(cw - .09, .34, 3), x = -w / 2 + .1 + (k + .5) * cw; S.at(x, y + .92, z(y) + d - .13, 0, () => S.strip(A.slice(1, -1), A.slice(1, -1).map((p) => [p[0], .42]), 0, .09, trim, { back: false, under: true, ends: false })); }
    S.slab(w + .1, .1, d + .02, trim, 0, y + 1.32, z(y) + d / 2); S.face([[-w / 2 - .05, y + 1.42, z(y) + d + .02], [w / 2 + .05, y + 1.42, z(y) + d + .02], [w / 2, y + 1.74, z(5)], [-w / 2, y + 1.74, z(5)]], slate);
    for (const x of [-.42, .42]) S.at(x, 5.55, z(5.9), 0, () => S.window(.34, .72, trim, { fill: glass, fw: .07, seg: 3 }));
    if (!river) S.at(0, 2.05, z(2.4), 0, () => S.window(.3, .55, trim, { fill: glass, fw: .07, seg: 3 }));
  });
  // terraço em cachorrada, ameias e guaritas
  const G = rect(3.3, 3.3, 0, .2); S.along(T(6.6), .5, () => S.slab(.18, .34, .3, dark, 0, 6.42, .1, .7)); S.sweep(G, [[-.24, 6.74], [0, 6.76], [.06, 6.84], [.06, 7], [-.1, 7]], trim); S.cap(grow(G, -.1), 6.99, '#d9c8a4', .85);
  S.along(G, .66, (j, k) => { if (j && j < k - 1) S.at(0, 7, 0, 0, () => S.shield(.48, .54, .13, c, trim)); }, { inset: .02 }); for (const x of [-1, 1]) for (const z of [-1, 1]) guarita(x * 1.6, .2 + z * 1.6, 7, .36);
  // último piso e lanterna envidraçada
  const U = rect(2, 2, 0, .2), W = rect(1.86, 1.86, 0, .2); S.walls(U, W, 6.98, 8.5, c, { lo: .55, block: .65 }); S.sweep(W, [[0, 8.42], [.16, 8.54], [.16, 8.68], [-.5, 8.68]], trim); S.along(W, .62, () => S.lathe(0, .04, [[.1, 8.68], [.09, 8.86], [0, 9.06]], 4, trim));
  for (let i = 0; i < 4; i++) S.at(0, 7.4, .2, i * Math.PI / 2, () => S.at(0, 0, .97, 0, () => S.window(.4, .8, trim, { fill: glass, fw: .08, seg: 4 })));
  S.lathe(0, .2, [[.78, 8.68], [.78, 9.02], [.9, 9.08], [.9, 9.18], [.6, 9.18]], 8, trim, { ao: (v) => .75 + v * .25 });
  S.lathe(0, .2, [[.56, 9.18], [.56, 9.85], [.56, 10.5]], 8, '#ffdc8a', { ao: (v) => 1.25 - Math.abs(v - .5) * .5 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.at(Math.cos(a) * .57, 9.18, .2 + Math.sin(a) * .57, Math.PI / 2 - a, () => S.slab(.07, 1.34, .07, '#5a6470', 0, 0, 0)); }
  S.lathe(0, .2, [[.6, 10.48], [.78, 10.52], [.76, 10.66], [.52, 11.06], [.07, 11.34], [.05, 11.95], [.18, 12.1], [0, 12.32]], 12, ['#59707a', '#59707a', '#6b8791', '#6b8791', '#59606e', '#f3b52e', '#f3b52e'], { gomo: .035 });
  // cais de madeira
  S.fx = null; for (let i = 0; i < 9; i++) S.block(1.4, .1, .58, i % 3 ? '#a8784a' : '#94673c', 0, .1, 2.1 + i * .64); for (const z of [3.6, 7.2]) for (const x of [-.72, .72]) S.block(.13, 1.5, .13, '#6f4d30', x, -.8, z);
}

// -------------------------------------------------------------- castelo
// Muralha irregular que acompanha a colina. floor(x, z) é a altura do chão no referencial do castelo; a porta fica em GATE_AT, virada a GATE_RY.
export const GATE_AT = [2.96, 4.2], GATE_RY = .446;
export function castleModel(B, cell, floor) {
  const HEWN = { vary: .32 }, S = new Obra(B, cell, 73), c = '#dcc08a', c2 = '#c9a86f', trim = '#eed9ab', dark = '#33291f';
  // pontos da muralha, com a torre de cada canto: r redonda, q quadrada; altura acima do chão
  const P = [[1.79, 4.76], [4.13, 3.64], [6.35, 1.5, 'r', 4.6, 1.05], [6, -2.3, 'q', 3.7, 1.7], [3.3, -4.9, 'r', 5.6, 1], [-.9, -5.4, 'q', 4.1, 1.6], [-4.7, -3.9, 'r', 4.4, 1.1], [-6.5, -.5, 'q', 5.4, 1.9], [-5.3, 2.9, 'r', 3.9, .95], [-2.2, 4.8, 'q', 4.7, 1.6]];
  const crown = (Q, y, step = .96) => { S.sweep(Q, [[0, y - .26], [.12, y - .14], [.12, y], [-.16, y]], trim); S.cap(grow(Q, -.16), y - .02, c2, .8); S.along(Q, step, (j) => S.at(0, y, 0, 0, () => S.merlon(.54, .44, .2, c, j % 3 === 1)), { inset: .02, sides: Q.length > 4 ? Q.map((_, i) => i).filter((i) => i % 2) : null }); };
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length]; if (!i) return; // no primeiro lado está a casa da porta
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = out(a, b), steps = Math.max(1, Math.round(L / 2.1)), at = (u, d) => [mix(a[0], b[0], u) + n[0] * d, mix(a[1], b[1], u) + n[1] * d], g = (p) => floor(p[0], p[1]);
    for (let s = 0; s < steps; s++) { // a muralha sobe e desce em degraus
      const u = s / steps, w = (s + 1) / steps, y = Math.max(g(at(u, 0)), g(at(w, 0))) + 2.55 + ((i * 3 + s) % 3) * .14, A = at(u, .24), C = at(w, .24), D = at(u, -.24), E = at(w, -.24);
      S.wall(at(u, .55), at(w, .55), A, C, [g(at(u, .55)) - .4, g(at(w, .55)) - .4], y, c, { ...HEWN, flare: true, course: .66, block: 1.05, lo: .7 }); S.wall(E, D, E, D, [g(E) - .3, g(D) - .3], y, c2, { course: 4, block: 2.4, lo: .6 });
      S.face([A, C, E, D].map(([x, z]) => [x, y - .02, z]), c2, .88); for (const [p, q] of [[A, D], [E, C]]) S.face([[p[0], y - .6, p[1]], [q[0], y - .6, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]].reverse(), c2);
      const k = Math.round(L / steps / .98), ry = Math.atan2(n[0], n[1]); for (let j = 0; j < k; j++) { const p = at(mix(u, w, (j + .5) / k), .14); S.at(p[0], y, p[1], ry, () => S.merlon(.58, .42, .2, c, j % 3 === 1)); }
      if (s % 2 === 0) { const p = at((u + w) / 2, .27); S.at(p[0], y - 1.25, p[1], ry, () => S.face([[-.04, 0, .03], [.04, 0, .03], [.04, .55, .02], [-.04, .55, .02]], dark)); }
      if ((i + s) % 4 === 1) { const p = at((u + w) / 2, .4); S.at(p[0], g(p) - .1, p[1], ry, () => S.ivy(1.3, 2.3, 20)); }
    }
  });
  for (const [x, z, kind, h, r] of P) { if (!kind) continue; const g = floor(x, z), y = g + h, lo = g - .8;
    if (kind === 'r') { const rings = 7, prof = Array.from({ length: rings + 1 }, (_, j) => { const v = j / rings; return [r * (1 + .32 * (1 - v) ** 3), mix(lo, y, v)]; }); for (let j = 0; j < rings; j++) S.lathe(x, z, [prof[j], prof[j + 1]], 10, c, { ao: (v) => Math.min(1, .66 + (j + v) * .15) * (.9 + ((j * 7) % 5) * .035) }); const Q = Array.from({ length: 10 }, (_, i) => { const a = -i / 10 * TAU; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }); crown(Q, y, .8); }
    else { const T = rect(r * .94, r * .94, x, z); S.walls(rect(r * 1.28, r * 1.28, x, z), T, lo, y, c, { ...HEWN, flare: true, course: .74, block: .7 }); crown(T, y, .8); }
    const a = Math.atan2(x, z); S.at(x, y - 1.6, z, a, () => S.face([[-.045, 0, r * (kind === 'r' ? 1.03 : .5)], [.045, 0, r * (kind === 'r' ? 1.03 : .5)], [.045, .62, r * (kind === 'r' ? 1.02 : .5)], [-.045, .62, r * (kind === 'r' ? 1.02 : .5)]], dark)); }
  // torre de menagem, com um corpo mais baixo encostado, e a bandeira
  const K = rect(2.3, 2.3, -1, -1.1); S.walls(rect(2.75, 2.75, -1, -1.1), K, -.3, 6.3, c, { ...HEWN, flare: true, lo: .6, block: .9, course: .78 }); crown(K, 6.3, .8); const L = rect(1.9, 1.7, .95, -1.3); S.walls(L, L, -.2, 3.3, c2, { lo: .6, course: .9, block: 1 }); S.sweep(L, [[.02, 3.2], [.16, 3.28]], trim);
  S.face([[-.16, 3.28, -.3], [2.06, 3.28, -.3], [2.06, 4, -1.3], [-.16, 4, -1.3]], '#cf6b42', 1, null, cell.telha); S.face([[2.06, 3.28, -2.3], [-.16, 3.28, -2.3], [-.16, 4, -1.3], [2.06, 4, -1.3]], '#cf6b42', 1, null, cell.telha); S.face([[1.9, 3.28, -.45], [1.9, 3.28, -2.15], [1.9, 3.95, -1.3]], c2);
  for (let i = 0; i < 4; i++) S.at(-1, 0, -1.1, i * Math.PI / 2, () => { for (const y of [2.6, 4.5]) if (i !== 1 || y > 3) S.at(0, y, 1.16, 0, () => S.window(.34, .8, trim, { fill: dark, fw: .08, tip: true, seg: 4 })); }); S.at(.95, .2, -.45, 0, () => S.window(.6, 1.3, trim, { fill: '#5a3b26', tip: true }));
  S.block(.08, 2, .08, '#f4f5f3', -1, 6.3, -1.1); S.block(.44, .56, .04, '#2f7a4f', -.74, 7.68, -1.1); S.block(.66, .56, .04, '#c9392c', -.19, 7.68, -1.1);
  // casa da porta: a grade desce a z = 0,42 e recolhe para dentro da parede, por isso a frente é maciça até y = 4
  S.at(GATE_AT[0], 0, GATE_AT[1], GATE_RY, () => {
    const W = 1.32, X = 1.42, y0 = -1.1, y1 = 4.1, A = arch(W, 2.75, 6, true).map(([x, y]) => [x, y - .6]), H = A.map(([x], i) => [i && i < A.length - 1 ? x : x, y1]);
    for (const [s, a, b] of [[0, [-X, .75], [-W / 2, .75]], [1, [W / 2, .75], [X, .75]]]) S.wall(a, b, a, b, y0, y1, c, { ...HEWN, block: .4, lo: .7, course: .65 }); S.strip(A.slice(1, -1), H.slice(1, -1), .3, .75, c, { back: false, under: true, ends: false }); for (const x of [-1, 1]) S.face([[x * W / 2, y0, x > 0 ? .3 : .75], [x * W / 2, y0, x > 0 ? .75 : .3], [x * W / 2, A[1][1], x > 0 ? .75 : .3], [x * W / 2, A[1][1], x > 0 ? .3 : .75]].reverse(), c, .6);
    S.wall([X, .75], [X, -.8], [X, .75], [X, -.8], y0, y1, c, { course: .9, block: .8 }); S.wall([X, -.8], [-X, -.8], [X, -.8], [-X, -.8], y0, y1, c2, { block: 1, course: .9 }); S.wall([-X, -.8], [-X, .75], [-X, -.8], [-X, .75], y0, y1, c, { course: .9, block: .8 });
    S.face([[-.7, -.75, .3], [.7, -.75, .3], [.7, 2.6, .3], [-.7, 2.6, .3]], dark, [1, 1, .5, .5]); S.block(2, .16, 1.3, trim, 0, -.64, 1.05);
    S.at(0, -.6, .47, 0, () => S.window(W - .22, 2.62, '#6b4527', { fill: null, fw: .12, tip: true, seg: 6, depth: .1 })); S.at(0, -.6, .75, 0, () => S.window(W, 2.75, trim, { fill: null, fw: .22, tip: true, seg: 6, depth: .09 })); // aro de madeira e aduelas
    S.along([[-X, .75], [X, .75]], .4, () => S.slab(.18, .34, .26, c2, 0, 3.02, .1, .7), { sides: [0] }); S.block(X * 2 + .1, .95, .3, c, 0, 3.34, .9, .8); S.at(0, 3.42, 1.06, 0, () => S.shield(.52, .66, .06, trim, '#8a6a3c')); const R = [[-X - .05, 1.05], [X + .05, 1.05], [X + .05, -.8], [-X - .05, -.8]]; crown(R, 4.32, .72);
    S.block(.09, 3.5, .09, '#6b4a33', 0, 4.3, 0); // mastro da bandeira telha
    for (const s of [-1, 1]) { const Q = Array.from({ length: 8 }, (_, i) => { const a = -i / 8 * TAU; return [s * 1.75 + Math.cos(a) * .52, .5 + Math.sin(a) * .52]; }); S.lathe(s * 1.75, .5, [[.78, -1.3], [.62, -.5], [.53, .9], [.52, 2.6], [.52, 4.6]], 8, c, { ao: (v) => .7 + v * .3 }); crown(Q, 4.75, .5); S.face([[s * 1.75 - .04, 2.2, 1.04], [s * 1.75 + .04, 2.2, 1.04], [s * 1.75 + .04, 2.8, 1.04], [s * 1.75 - .04, 2.8, 1.04]], dark); }
  });
}

// --------------------------------------------------------------- igreja
// Barroco lisboeta, virada a +z. O sino pende de y = 7,75, z = 3,7 (monumentos.js) e as velas ficam no patamar, a z ≈ 4,8.
export function churchModel(B, cell) {
  const S = new Obra(B, cell, 19), c = '#fdfaf2', trim = '#dfcba2', stone = '#cdb88e', glass = '#4a5f75', lead = '#7f97ab', tile = '#cf6b42', plain = { course: 1.1, block: 1.4, vary: .03, lo: .74, fade: 1.1 };
  const telha = (p) => S.face(p, tile, 1, null, cell.telha), cross = (x, y, z, s) => { S.block(.07 * s, .7 * s, .07 * s, '#59606e', x, y, z); S.block(.36 * s, .07 * s, .07 * s, '#59606e', x, y + .4 * s, z); };
  const pilaster = (x, z, y0, y1, w = .22) => { S.slab(w, y1 - y0, .1, trim, x, y0, z + .05, .8); S.slab(w + .1, .14, .16, stone, x, y0, z + .06); S.slab(w + .1, .1, .16, stone, x, y1 - .1, z + .06); };
  // nave, transepto e abside, com telhados de telha
  const N = rect(4, 7.4, 0, .1), X = rect(5.8, 2.5, 0, -1.6); S.walls(N, N, -1, 4, c, plain); S.walls(X, X, -1, 4, c, plain);
  for (const Q of [N, X]) S.sweep(Q, [[0, 3.72], [.1, 3.8], [.1, 3.9], [.2, 4], [.2, 4.08], [-.1, 4.08]], trim); S.sweep(N, [[.08, -1], [.08, .28], [0, .34]], stone); S.sweep(X, [[.08, -1], [.08, .28], [0, .34]], stone);
  telha([[2.2, 4.08, 3.6], [2.2, 4.08, -3.7], [0, 5.35, -3.7], [0, 5.35, 3.6]]); telha([[-2.2, 4.08, -3.7], [-2.2, 4.08, 3.6], [0, 5.35, 3.6], [0, 5.35, -3.7]]); telha([[-3.05, 4.08, -.25], [3.05, 4.08, -.25], [3.05, 5.2, -1.6], [-3.05, 5.2, -1.6]]); telha([[3.05, 4.08, -2.95], [-3.05, 4.08, -2.95], [-3.05, 5.2, -1.6], [3.05, 5.2, -1.6]]);
  S.face([[2, 4.05, -3.62], [-2, 4.05, -3.62], [0, 5.3, -3.62]], c); for (const s of [-1, 1]) S.at(s * 2.9, 0, -1.6, s * Math.PI / 2, () => { S.face([[-1.25, 4.05, .02], [1.25, 4.05, .02], [0, 5.12, .02]], c); S.at(0, 1.7, 0, 0, () => S.window(.6, 1.5, trim, { fill: glass, sill: .16 })); for (const x of [-1.08, 1.08]) pilaster(x, 0, .3, 3.72, .2); });
  for (const s of [-1, 1]) for (const z of [.55, 1.95]) S.at(s * 2, 1.9, z, s * Math.PI / 2, () => S.window(.5, 1.2, trim, { fill: glass, sill: .14 }));
  S.lathe(0, -3.6, [[1.5, -1], [1.42, .3], [1.42, 3], [1.6, 3.12], [1.6, 3.22]], 7, [stone, c, trim, trim], { from: Math.PI, to: TAU, ao: (v) => .75 + v * .25 }); S.lathe(0, -3.6, [[1.62, 3.22], [.8, 3.72], [0, 4]], 7, tile, { from: Math.PI, to: TAU });
  // zimbório: tambor com janelas, cúpula de gomos e lanternim
  S.lathe(0, -1.6, [[1.86, 4.3], [1.86, 5.05], [1.72, 5.12], [1.72, 6.5], [1.95, 6.62], [1.95, 6.8], [1.78, 6.84]], 12, [c, trim, c, trim, trim, trim], { ao: (v) => .74 + v * .3 }); for (let i = 0; i < 8; i++) S.at(0, 0, -1.6, i / 8 * TAU, () => { if (i !== 4) S.at(0, 5.3, 1.69, 0, () => S.window(.4, .95, trim, { fill: glass, fw: .08, seg: 3 })); });
  S.lathe(0, -1.6, [[1.8, 6.84], [1.78, 7.3], [1.62, 7.85], [1.24, 8.42], [.42, 8.9]], 18, '#eef0ee', { gomo: .022 }); S.lathe(0, -1.6, [[.44, 8.86], [.32, 9], [.32, 9.62], [.46, 9.72], [.3, 10.02], [0, 10.24]], 8, [trim, glass, trim, lead, lead]); for (let i = 0; i < 4; i++) S.at(0, 9, -1.6, i * Math.PI / 2 + Math.PI / 4, () => S.block(.1, .64, .1, trim, 0, 0, .3)); cross(0, 10.2, -1.6, 1);
  // torres sineiras: cunhais, cornijas, vãos em arco e remate em bolbo
  for (const s of [-1, 1]) S.at(s * 2.45, 0, 3.45, 0, () => {
    const T = rect(1.6, 1.6), U = rect(1.42, 1.42); S.walls(T, T, -1, 4.3, c, plain); S.sweep(T, [[.08, -1], [.08, .28], [0, .34]], stone); S.sweep(T, [[0, 3.95], [.1, 4.05], [.1, 4.18], [.24, 4.32], [.24, 4.44], [-.1, 4.44]], trim); S.walls(U, U, 4.44, 6.6, c, { ...plain, lo: .7, fade: .5 }); S.sweep(U, [[0, 6.3], [.1, 6.4], [.1, 6.5], [.24, 6.64], [.24, 6.76], [-.2, 6.8]], trim);
    for (let i = 0; i < 4; i++) S.at(0, 0, 0, i * Math.PI / 2, () => { S.block(.24, 3.65, .24, trim, .75, .3, .75, .85); S.block(.2, 1.84, .2, trim, .66, 4.46, .66, .85); S.at(0, 4.85, .71, 0, () => { S.window(.6, 1.25, trim, { fill: '#39434f', fw: .1, depth: .1, sill: .16 }); if (i !== 2) S.lathe(0, .06, [[.17, .62], [.1, .76], [0, 1]], 6, '#b8862f'); }); if (i === 0 || i === (s > 0 ? 1 : 3)) { S.at(0, 2.5, .8, 0, () => S.window(.4, .85, trim, { fill: glass, sill: .12, seg: 4 })); } });
    for (const x of [-1, 1]) for (const z of [-1, 1]) S.lathe(x * .72, z * .72, [[.07, 6.78], [.14, 6.95], [.06, 7.1], [0, 7.42]], 3, trim);
    S.lathe(0, 0, [[.64, 6.78], [.76, 7.08], [.66, 7.5], [.4, 7.8], [.22, 8.08], [.3, 8.28], [.12, 8.58], [.04, 8.92]], 12, lead, { gomo: .045 }); cross(0, 8.86, 0, .8);
  });
  // fachada: pilastras, painéis de azulejo, rosácea e portal
  const F = 3.82; S.block(3.3, 5.3, .3, c, 0, -1, F - .15, .8); S.sweep([[-1.65, F], [1.65, F], [1.65, F - .2], [-1.65, F - .2]], [[0, 3.95], [.1, 4.05], [.1, 4.18], [.24, 4.32], [.24, 4.44], [-.05, 4.44]], trim); for (const x of [-1.5, -.78, .78, 1.5]) pilaster(x, F, 0, 3.95, .2);
  // azulejo: a faixa de tijoleira do atlas que não tem janelas, ao alto, com cercadura
  const [u0, v0, u1, v1] = cell.azulejo, band = [u0, v0, u1, mix(v0, v1, .115)]; for (const s of [-1, 1]) S.at(s * 1.14, .55, F, 0, () => { S.slab(.48, 2.7, .04, trim, 0, 0, .02); S.face([[-.21, .04, .05], [.21, .04, .05], [.21, 2.66, .05], [-.21, 2.66, .05]], '#3f6fb8'); for (let i = 0; i < 3; i++) { const a = -.17 + i * .34 / 3, b = a + .34 / 3; S.face([[b, .08, .06], [b, 2.62, .06], [a, 2.62, .06], [a, .08, .06]], '#ffffff', 1.05, null, band); } });
  S.at(0, 0, F, 0, () => S.window(.84, 1.72, stone, { fill: '#5a3a28', fw: .14, depth: .16, seg: 8 })); S.face([[-.012, 0, F + .03], [.012, 0, F + .03], [.012, 1.5, F + .03], [-.012, 1.5, F + .03]], '#2f1e15'); for (const x of [-.62, .62]) { S.lathe(x, F + .2, [[.13, 0], [.13, .12], [.09, .16], [.08, 1.8], [.13, 1.9], [.13, 1.98]], 6, [stone, stone, trim, stone, stone]); }
  const bow = (w, y, h, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1; return [u * w, y + h * (1 - Math.abs(u) ** 2.2)]; }); S.strip(bow(.86, 1.98, 0), bow(.86, 2.1, .3), F, F + .34, trim); S.lathe(0, F + .2, [[.1, 2.38], [.14, 2.5], [0, 2.7]], 6, stone);
  S.at(0, 3.24, F + .02, 0, () => { const R = (r, i) => [Math.cos(i / 16 * TAU) * r, Math.sin(i / 16 * TAU) * r]; for (let i = 0; i < 16; i++) { const [a, b] = R(.5, i), [d, e] = R(.5, i + 1), [f, g] = R(.38, i), [h, k] = R(.38, i + 1); S.face([[a, b, .08], [d, e, .08], [h, k, .08], [f, g, .08]], trim, i % 2 ? 1 : .92); S.face([[a, b, 0], [d, e, 0], [d, e, .08], [a, b, .08]], trim, .8); S.face([[0, 0, .03], [f, g, .03], [h, k, .03]], ['#3f6fb5', '#e0a63c', '#4a5f75', '#b9563c'][i >> 1 & 3], .9); if (i % 2 === 0) { const [x, y] = R(.022, i + 4); S.face([[-x, -y, .06], [f - x, g - y, .06], [f + x, g + y, .06], [x, y, .06]].reverse(), trim); } } });
  // frontão com volutas e a sineira, onde pende o sino que mexe
  const Z = 3.42, up = [[-1.62, 4.62], [-1.5, 4.95], [-1.34, 5.05], [-1.22, 5.2], [-1.2, 5.62], [-1.18, 6.1]]; for (const s of [-1, 1]) { const q = up.map(([x, y]) => [x * -s, y]), base = q.map(([x]) => [x, 4.44]); S.strip(s < 0 ? base : base.reverse(), s < 0 ? q : q.reverse(), Z, F - .02, c); }
  S.block(2.4, 1.36, .5, c, 0, 4.44, 3.62, .85); S.sweep(rect(2.4, .5, 0, 3.62), [[0, 5.68], [.09, 5.78], [.09, 5.9], [-.1, 5.9]], trim); S.at(0, 4.7, 3.87, 0, () => S.window(.5, .72, trim, { fill: glass, fw: .08, seg: 8 }));
  for (const s of [-1, 1]) { S.block(.3, 1.35, .5, c, s * 1.05, 5.88, 3.65, .85); S.at(0, 0, 3.9, 0, () => pilaster(s * 1.05, 0, 5.9, 7.24, .2)); S.lathe(s * 1.22, 3.65, [[.08, 7.4], [.15, 7.56], [.08, 7.74], [.11, 7.8], [0, 8.12]], 6, trim); }
  const I = Array.from({ length: 9 }, (_, i) => [-Math.cos(i / 8 * Math.PI) * .9, 7.23 + Math.sin(i / 8 * Math.PI) * .72]), O = I.map(([x], i) => [x * 1.34, 7.42 + Math.sin(i / 8 * Math.PI) ** .8 * .98]); S.strip(I, O, 3.4, 3.9, c, { under: true }); S.strip(O, O.map(([x, y]) => [x * 1.05, y + .13]), 3.34, 3.98, trim, { under: true }); S.lathe(0, 3.66, [[.14, 8.5], [.18, 8.62], [0, 8.8]], 6, trim); cross(0, 8.74, 3.66, 1.15);
  // patamar e degraus; as velas ficam no patamar, dos dois lados da porta
  const step = (w, d, y) => { S.block(w, 1, d, '#e6dac0', 0, y - 1, F + d / 2 - .1, .7); }; step(4.4, 2.3, -.14); step(4, 1.95, -.02); step(3.6, 1.6, .1);
}
