// A estátua da praça: cavalo e cavaleiro de bronze com pátina, em seis poses, e o pedestal com dois leões.
// As formas são secções ovais ao longo de um caminho, com luz suave já nas cores dos vértices.
import * as THREE from 'three';
import { Builder, CELL } from './cidade.js';
import { canvasTex } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c);
export const TOP = 3.3; // altura do pedestal
// cada metal: sombra, corpo, zonas viradas para cima (onde a chuva deixa a pátina) e brilho
const METAL = { bronze: ['#35291a', '#5b7d69', '#9cc7b1', '#f6e6b4'], escuro: ['#281f15', '#45594a', '#7ba38f', '#e0d0a0'], ouro: ['#7a5218', '#d9a437', '#f3cf6e', '#fff6cf'], vidro: ['#9fd4ff', '#bfe3ff', '#e2f3ff', '#ffffff'] };
const TONES = Object.fromEntries(Object.entries(METAL).map(([k, a]) => [k, a.map(C)]));
const SUN = V(.42, .72, .55).normalize(), UV = [(CELL.liso[0] + CELL.liso[2]) / 2, (CELL.liso[1] + CELL.liso[3]) / 2];

class Sculpt {
  constructor() { this.pos = []; this.uv = []; this.col = []; this.m = new THREE.Matrix4(); }
  // tudo o que `f` desenhar fica deslocado e rodado (relativo ao que já estava)
  at(x, y, z, [rx = 0, ry = 0, rz = 0], f, s = 1) { const keep = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s))); f(); this.m.copy(keep); }
  add(geo, metal = 'bronze') {
    geo.computeVertexNormals(); geo.applyMatrix4(this.m); const p = geo.attributes.position, n = geo.attributes.normal, [low, mid, high, shine] = TONES[metal], c = new THREE.Color(), N = V(0, 0, 0), ix = geo.index;
    for (let k = 0, l = ix ? ix.count : p.count; k < l; k++) {
      const i = ix ? ix.getX(k) : k; N.fromBufferAttribute(n, i).normalize(); const x = p.getX(i), y = p.getY(i), z = p.getZ(i), light = N.dot(SUN);
      const streak = .5 + .5 * Math.sin(x * 23 + Math.sin(y * 5 + z * 9) * 1.6), up = THREE.MathUtils.smoothstep(N.y, -.1, .95) * (.55 + .45 * streak);
      c.copy(low).lerp(mid, THREE.MathUtils.smoothstep(light, -.75, .45)).lerp(high, up * .8).lerp(shine, THREE.MathUtils.smoothstep(light, .88, 1) * .5);
      this.pos.push(x, y, z); this.uv.push(...UV); this.col.push(c.r, c.g, c.b);
    }
    geo.dispose();
  }
  // caminho de [x, y, z, meia largura, meia altura]; as pontas fecham
  loft(path, metal, seg = 12) {
    const P = path.map((a) => V(a[0], a[1], a[2])), n = P.length, dir = P[n - 1].clone().sub(P[0]).normalize(), ref = Math.abs(dir.x) > .8 ? V(0, 0, 1) : V(1, 0, 0), pos = [], idx = [];
    P.forEach((p, i) => {
      const t = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), side = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(), up = t.clone().cross(side), [, , , a, b = a] = path[i];
      for (let k = 0; k < seg; k++) { const w = k / seg * Math.PI * 2, q = p.clone().addScaledVector(side, Math.cos(w) * a).addScaledVector(up, Math.sin(w) * b); pos.push(q.x, q.y, q.z); }
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, d, a, d, c); }
    for (const [i, s] of [[0, -1], [n - 1, 1]]) { // ponta arredondada
      const r = Math.min(path[i][3], path[i][4] ?? path[i][3]) * .6, t = P[s < 0 ? 1 : n - 1].clone().sub(P[s < 0 ? 0 : n - 2]).normalize(), q = P[i].clone().addScaledVector(t, s * r), o = pos.length / 3; pos.push(q.x, q.y, q.z);
      for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + (k + 1) % seg; if (s < 0) idx.push(b, a, o); else idx.push(a, b, o); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.add(g, metal);
  }
  ball(r, x, y, z, metal, [sx, sy, sz] = [1, 1, 1]) { this.add(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), metal); }
  // pano: f(u, v) devolve um ponto; vê-se dos dois lados
  cloth(f, metal, nu = 14, nv = 8) {
    for (const flip of [0, 1]) { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv).toArray());
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(...(flip ? [a, d, b, a, c, d] : [a, b, d, a, d, c])); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.add(g, metal); }
  }
  build() { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', this.pos, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.computeBoundingSphere(); return g; }
}

// ---------------------------------------------------------------- cavalo
// virado para +z; `rear` levanta a frente em volta das ancas; `up` diz que patas estão no ar (fe, fd = frente; te = trás)
function horse(S, { rear = 0, up = [], neck = 'alto', look = 0 } = {}) {
  const hip = [1.02, -.5];
  const leg = (x, front, raised) => {
    const J = front ? (raised ? [[1.08, .44, .16], [.86, .52, .12], [.8, .86, .075], [.5, .84, .05], [.42, .8, .062]] : [[1.08, .44, .16], [.8, .46, .115], [.46, .5, .072], [.16, .47, .048], [.1, .49, .062]])
      : raised ? [[1.06, -.5, .22], [.8, -.34, .16], [.6, -.66, .08], [.3, -.72, .052], [.23, -.76, .066]] : [[1.06, -.5, .22], [.78, -.36, .16], [.5, -.64, .08], [.16, -.58, .052], [.1, -.56, .066]];
    S.loft(J.map(([y, z, r], i) => [x * (i ? 1 : .8), y, z, r * .86, r]), 'bronze', 10);
    const [y, z] = J[4]; S.loft([[x, y, z, .06, .07], [x, y - .1, z + .03, .08, .095]], 'escuro', 10);
  };
  const F = [up.includes('fe'), up.includes('fd')];
  if (rear) { for (const x of [-.19, .19]) S.loft([[x * .8, 1.02, -.5, .19, .24], [x, .72, -.3, .14, .16], [x, .46, -.6, .075, .08], [x, .14, -.5, .05, .052], [x, .1, -.48, .062, .066]], 'bronze', 10), S.loft([[x, .1, -.48, .06, .07], [x, 0, -.45, .08, .095]], 'escuro', 10); } else { leg(-.19, false, up.includes('te')); leg(.19, false, false); }
  S.at(0, hip[0], hip[1], [-rear, 0, 0], () => S.at(0, -hip[0], -hip[1], [], () => {
    leg(-.17, true, F[0] || rear > 0); leg(.17, true, F[1] || rear > 0);
    S.loft([[0, 1.14, -.8, .1, .12], [0, 1.15, -.7, .23, .25], [0, 1.15, -.5, .31, .33], [0, 1.1, -.2, .28, .29], [0, 1.08, .1, .29, .31], [0, 1.12, .36, .28, .34], [0, 1.17, .56, .22, .29], [0, 1.18, .68, .11, .16]], 'bronze', 16);
    for (const x of [-1, 1]) S.ball(.07, x * .1, 1.14, .66, 'bronze', [1, 1.3, .7]); // peito
    const k = neck === 'curioso' ? [[1.2, .44, .17, .3], [1.42, .74, .13, .22], [1.54, 1, .105, .165], [1.56, 1.16, .09, .13]] : [[1.2, .44, .17, .31], [1.48, .68, .135, .235], [1.76, .84, .105, .175], [1.95, .92, .09, .135]];
    const bend = (i) => look * [0, .3, .75, 1][i]; S.loft(k.map(([y, z, a, b], i) => [bend(i), y, z, a, b]), 'bronze', 14);
    // crina em madeixas, arreio e cabeça
    for (let i = 0; i <= 12; i++) { const u = i / 12 * 2.98, j = Math.min(2, Math.floor(u)), f = u - j, q = (n) => k[j][n] + (k[j + 1][n] - k[j][n]) * f, dy = k[j + 1][0] - k[j][0], dz = k[j + 1][1] - k[j][1], l = Math.hypot(dy, dz), y = q(0) + dz / l * q(3), z = q(1) - dy / l * q(3), x = bend(j) + (bend(j + 1) - bend(j)) * f; S.loft([[x, y - .02, z + .03, .045, .05], [x + .07, y + .02, z - .05, .05, .06], [x + .13, y - .1, z - .07, .035, .045], [x + .15, y - .2 - (i % 3) * .025, z - .03, .01, .012]], 'escuro', 7); }
    const [hy, hz] = k[3]; S.at(look, hy, hz, [neck === 'curioso' ? .25 : 0, look * 1.2, 0], () => {
      S.loft([[0, .08, -.1, .07, .08], [0, .06, .02, .1, .135], [0, -.02, .16, .088, .115], [0, -.14, .3, .062, .075], [0, -.22, .4, .062, .066], [0, -.25, .44, .045, .045]], 'bronze', 12);
      for (const x of [-1, 1]) { S.loft([[x * .055, .13, -.05, .035, .03], [x * .07, .24, -.04, .03, .018], [x * .06, .32, -.02, .004, .004]], 'bronze', 7); S.ball(.021, x * .088, .04, .1, 'escuro'); S.ball(.016, x * .045, -.2, .43, 'escuro'); }
      S.loft([[0, .15, -.02, .045, .04], [.02, .12, .1, .035, .03], [.01, .02, .18, .008, .008]], 'escuro', 7);
      S.add(new THREE.TorusGeometry(.082, .011, 5, 14).rotateX(-.85).translate(0, -.13, .29), 'ouro');
    });
    S.loft([[0, 1.25, -.74, .05], [0, 1.27, -.9, .075, .07], [0, 1.02, -1.08, .1, .1], [0, .68, -1.1, .095, .09], [.03, .42, -1.18, .05], [.05, .3, -1.3, .012]], 'escuro', 10);
    // xairel com barra dourada e cilha
    const drape = (e, l0, l1) => (u, v) => { const z = l0 + (l1 - l0) * v, w = (u - .5) * 3.5, a = .3 + e, b = .32 + e; return V(Math.sin(w) * a, 1.09 + Math.cos(w) * b, z); };
    S.cloth(drape(.02, -.42, .2), 'ouro', 16, 3); S.cloth(drape(.03, -.38, .16), 'escuro', 16, 3); S.add(new THREE.TorusGeometry(.325, .018, 5, 22).scale(.95, 1.02, 1).translate(0, 1.09, .24), 'escuro');
    S.loft([[0, 1.4, -.34, .16, .07], [0, 1.41, -.2, .17, .05], [0, 1.4, 0, .15, .045], [0, 1.44, .08, .09, .06]], 'escuro');
  }));
}

// ------------------------------------------------------------- cavaleiro
// a origem é a bacia; braços = [cotovelo, mão] de cada lado; pernas pelo nome
const LEGS = {
  montado: [[.12, .02, .04, .11], [.33, -.14, .26, .092], [.36, -.44, .2, .072], [.36, -.68, .12, .055], [.37, -.75, .17, .058], [.39, -.76, .33, .04]],
  de_pe: [[.1, 0, 0, .115], [.12, -.38, .05, .088], [.12, -.56, .02, .075], [.12, -.83, -.02, .055], [.13, -.9, .03, .06], [.15, -.92, .2, .042]],
  beira: [[.1, .02, .04, .115], [.14, .03, .42, .092], [.15, -.16, .46, .074], [.15, -.42, .42, .055], [.16, -.5, .47, .058], [.18, -.52, .63, .042]],
  atras: [[.1, .02, -.02, .115], [.14, .02, -.42, .086], [.15, .1, -.6, .07], [.16, .2, -.82, .05], [.16, .25, -.9, .05], [.17, .22, -1.05, .035]],
};
function rider(S, { legs = ['montado', 'montado'], arms, lean = 0, nod = 0, turn = 0, cape = [.75, .5], prop } = {}) {
  legs.forEach((k, i) => { const x = i ? 1 : -1, L = LEGS[k]; S.loft(L.map(([a, y, z, r]) => [x * a, y, z, r, r]), 'bronze', 10); const [a, y, z, r] = L[2]; S.ball(r * 1.28, x * a, y, z, 'escuro', [1, .5, 1]); });
  S.at(0, 0, 0, [lean, 0, 0], () => {
    // casaca: abas, tronco, faixa, ombros
    S.loft([[0, -.16, 0, .26, .22], [0, -.02, 0, .2, .17], [0, .1, 0, .165, .135], [0, .3, .02, .2, .155], [0, .46, .01, .225, .145], [0, .56, 0, .15, .11], [0, .62, 0, .07, .07], [0, .72, .01, .062, .065]], 'bronze', 14);
    S.add(new THREE.TorusGeometry(.15, .024, 6, 18).rotateX(Math.PI / 2).scale(1.08, 1, .92).translate(0, .1, 0), 'ouro'); S.loft([[-.19, .5, .1, .02, .035], [0, .32, .185, .02, .035], [.15, .13, .14, .02, .035]], 'ouro', 7);
    arms.forEach(([e, h], i) => { const x = i ? 1 : -1; S.loft([[x * .2, .5, 0, .09], [x * .25, .47, .01, .088], [...e, .064], [(e[0] + h[0]) / 2, (e[1] + h[1]) / 2, (e[2] + h[2]) / 2, .06], [...h, .04]], 'bronze', 9); S.ball(.055, ...h, 'bronze'); S.ball(.1, x * .235, .53, 0, 'ouro', [1.1, .5, 1.1]); });
    S.at(0, .8, .015, [nod, turn, 0], () => {
      S.ball(.115, 0, .04, 0, 'bronze', [.86, 1.12, 1]); S.loft([[0, .07, .1, .014], [0, .02, .145, .022], [0, 0, .11, .02]], 'bronze', 6); for (const x of [-1, 1]) { S.ball(.014, x * .04, .06, .1, 'escuro'); S.loft([[0, -.02, .12, .018], [x * .06, -.035, .11, .014], [x * .1, 0, .09, .004]], 'escuro', 6); }
      // elmo com crista e penacho
      S.add(new THREE.SphereGeometry(.132, 14, 7, 0, Math.PI * 2, 0, 1.6).scale(.95, 1.1, 1.08).translate(0, .075, -.01), 'escuro'); S.add(new THREE.TorusGeometry(.135, .017, 5, 18).rotateX(Math.PI / 2 - .12).scale(.95, 1, 1.12).translate(0, .085, 0), 'ouro');
      S.loft([[0, .2, .1, .02, .03], [0, .3, .1, .04, .06], [0, .38, -.02, .055, .08], [0, .34, -.18, .055, .08], [0, .2, -.3, .045, .06], [0, .06, -.34, .01, .015]], 'ouro', 9);
    });
    // capa com pregas: cai dos ombros; [comprimento, quanto voa para trás]
    const [len, fly] = cape; S.cloth((u, v) => { const w = (u - .5) * 2, spread = .23 + v * .2, fold = Math.sin(u * Math.PI * 6) * .035 * v; return V(w * spread, .57 - v * len + .04 * (1 - w * w), -.1 - Math.sin(v * 1.5) * fly * (.75 + .25 * (1 - w * w)) + fold + Math.abs(w) ** 3 * .08); }, 'escuro', 24, 9);
    prop?.();
  });
}
const REINS = [[-.3, .24, .12], [-.1, .16, .36]];
const POSES = [
  // clássica: a trote, com o bastão de comando
  (S) => { horse(S, { up: ['fd'] }); S.at(0, 1.5, -.1, [], () => rider(S, { arms: [REINS, [[.46, .42, .2], [.56, .52, .52]]], prop: () => S.loft([[.6, .34, .42, .022], [.55, .56, .56, .022], [.48, .86, .74, .028]], 'ouro', 7) })); },
  // empinado, de espada no ar
  (S) => { horse(S, { rear: .62 }); S.at(0, 1.62, -.42, [-.32, 0, 0], () => rider(S, { arms: [REINS, [[.44, .66, .02], [.4, .98, .1]]], cape: [.7, .75], prop: () => { S.loft([[.4, .94, .06, .014, .03], [.36, 1.4, .32, .012, .026], [.34, 1.62, .44, .002, .004]], 'ouro', 6); S.ball(.07, .4, 1.02, .12, 'ouro', [1.5, .35, .7]); } })); },
  // de pé na sela, num pé só
  (S) => { horse(S); S.at(0, 2.36, -.1, [], () => rider(S, { legs: ['atras', 'de_pe'], lean: .3, nod: -.3, arms: [[[-.48, .52, 0], [-.76, .62, .04]], [[.48, .52, 0], [.76, .62, .04]]], cape: [.55, .7] })); },
  // o cavalo às cavalitas
  (S) => { S.at(0, .93, 0, [], () => rider(S, { legs: ['de_pe', 'de_pe'], nod: .12, arms: [[[-.42, .66, .05], [-.27, .98, .1]], [[.42, .66, .05], [.27, .98, .1]]], cape: [.95, .18] })); S.at(0, 1.18, -.02, [], () => horse(S, { look: .16 })); },
  // sentado na beira a ver o telemóvel, com o cavalo a espreitar
  (S) => { S.at(-.12, 0, -.42, [], () => horse(S, { neck: 'curioso', look: .34 })); S.at(-.12, .12, 1.12, [], () => rider(S, { legs: ['beira', 'beira'], lean: .1, nod: .5, arms: [[[-.32, .2, .16], [-.07, .3, .38]], [[.32, .2, .16], [.07, .3, .38]]], cape: [.66, .12], prop: () => { S.add(new THREE.BoxGeometry(.13, .22, .018).rotateX(-.7).translate(0, .37, .42), 'escuro'); S.add(new THREE.BoxGeometry(.108, .19, .006).rotateX(-.7).translate(0, .378, .41), 'vidro'); } })); },
  // o “dab”, com o cavalo a acompanhar
  (S) => { horse(S, { up: ['fe', 'te'], look: -.12 }); S.at(0, 1.5, -.1, [0, 0, -.1], () => rider(S, { nod: .45, turn: .5, arms: [[[-.5, .64, .06], [-.76, .86, .1]], [[.36, .62, .24], [-.02, .84, .3]]] })); },
];
export const statues = () => POSES.map((f) => { const S = new Sculpt(); S.at(0, TOP, 0, [], () => f(S), 1.12); return S.build(); });

// -------------------------------------------------------------- pedestal
function lion(S) { // deitado, virado para +z
  S.loft([[0, .3, -.72, .12, .14], [0, .34, -.55, .24, .27], [0, .34, -.2, .22, .25], [0, .4, .15, .24, .3], [0, .5, .36, .2, .28]], 'bronze', 14); for (const x of [-1, 1]) { S.ball(.24, x * .16, .27, -.42, 'bronze', [.62, 1, 1.15]); S.loft([[x * .2, .1, -.42, .075], [x * .23, .07, -.05, .06], [x * .23, .06, .06, .075, .06]], 'bronze', 8); S.loft([[x * .17, .3, .2, .1], [x * .18, .1, .32, .075], [x * .17, .07, .7, .066], [x * .17, .07, .82, .085, .07]], 'bronze', 9); }
  // juba: madeixas grossas e curtas, coladas ao pescoço, mais compridas em baixo
  S.loft([[0, .74, .56, .2, .22], [0, .7, .42, .3, .33], [0, .6, .24, .3, .34], [0, .5, .08, .2, .24]], 'escuro', 14);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const a = (i + (j % 2) / 2) / 12 * 6.2832, c = Math.cos(a), d = Math.sin(a), r = .19 + j * .04, z = .6 - j * .12, y = .73 - j * .045, l = .1 + Math.max(0, -d) * .09; S.loft([[c * r, y + d * r * 1.08, z, .05, .03], [c * (r + .05), y + d * (r + .05) * 1.08 - .02, z - .07, .062, .035], [c * (r + .04), y + d * (r + .05) * 1.08 - l * .6, z - .07 - l, .012, .01]], 'escuro', 6); }
  S.ball(.19, 0, .74, .54, 'bronze', [.95, 1, .9]); S.loft([[0, .72, .62, .11, .1], [0, .68, .74, .085, .075], [0, .67, .79, .05, .045]], 'bronze', 10); S.ball(.035, 0, .73, .8, 'escuro', [1.3, .7, .6]); for (const x of [-1, 1]) { S.ball(.02, x * .075, .8, .69, 'escuro'); S.ball(.055, x * .15, .9, .5, 'bronze'); }
  S.loft([[0, .4, -.74, .05], [.26, .16, -.8, .042], [.42, .07, -.5, .036], [.44, .07, -.3, .034]], 'bronze', 7); S.ball(.07, .44, .08, -.22, 'escuro', [.8, .8, 1.4]);
}
export function pedestal() {
  const B = new Builder(), S = new Sculpt(), W = '#fbf8f0', L = '#efe7d6', D = '#d9cfba';
  const slab = (w, d, h, y, c) => B.box(w, h, d, c, 0, y, 0); B.place();
  slab(5.4, 5.6, .16, 0, D); slab(4.8, 5, .16, .16, L); slab(4.2, 4.4, .16, .32, W); // degraus
  slab(2.3, 3.5, .34, .48, L); slab(2.1, 3.3, .1, .82, W); slab(1.96, 3.16, .08, .92, D);
  slab(1.7, 2.9, 1.76, 1, W); // corpo
  for (const x of [-1, 1]) for (const z of [-1, 1]) { B.box(.26, 1.76, .26, L, x * .8, 1, z * 1.4); B.box(.32, .1, .32, W, x * .8, 1, z * 1.4); B.box(.32, .1, .32, W, x * .8, 2.6, z * 1.4); }
  slab(1.96, 3.16, .08, 2.76, D); slab(2.24, 3.44, .12, 2.84, W); for (let i = -7; i <= 7; i++) for (const x of [-1, 1]) B.box(.08, .08, .1, L, x * 1.03, 2.76, i * .22); for (let i = -4; i <= 4; i++) for (const z of [-1, 1]) B.box(.1, .08, .08, L, i * .22, 2.76, z * 1.63); // cornija com dentículos
  slab(2, 3.2, .1, 2.96, L); slab(1.8, 3, TOP - 3.06, 3.06, D);
  // almofadas laterais com moldura e coroa de louros
  for (const x of [-1, 1]) { B.box(.05, 1.2, 2.1, D, x * .855, 1.26, 0); B.box(.05, 1.04, 1.94, L, x * .87, 1.34, 0); S.add(new THREE.TorusGeometry(.33, .035, 6, 22).rotateY(Math.PI / 2).translate(x * .92, 1.86, 0), 'ouro'); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.2832; if (Math.abs(a - 1.57) < .25) continue; S.ball(.07, x * .94, 1.86 + Math.sin(a) * .34, Math.cos(a) * .34, 'bronze', [.4, .6, 1]); } S.ball(.15, x * .9, 1.86, 0, 'ouro', [.35, 1, 1]); }
  // leões dos dois lados, cada um no seu plinto
  for (const x of [-1, 1]) { B.box(1, .4, 2.1, L, x * 1.6, .48, 0); B.box(1.1, .08, 2.2, W, x * 1.6, .88, 0); S.at(x * 1.6, .96, -.02, [], () => lion(S), 1.12); }
  // guarda: pilaretes com bola dourada e correntes
  const P = []; for (const z of [-2.55, 2.55]) for (const x of [-2.45, -.95, .95, 2.45]) P.push([x, z]); for (const x of [-2.45, 2.45]) for (const z of [-.85, .85]) P.push([x, z]);
  for (const [x, z] of P) { S.loft([[x, .16, z, .075], [x, .24, z, .05], [x, .66, z, .042], [x, .7, z, .06]], 'escuro', 7); S.ball(.07, x, .78, z, 'ouro'); }
  const chain = (a, b, u, v) => S.loft(Array.from({ length: 7 }, (_, i) => { const k = i / 6; return [a + (u - a) * k, .64 - Math.sin(k * Math.PI) * .2, b + (v - b) * k, .018]; }), 'escuro', 5);
  for (const z of [-2.55, 2.55]) for (const s of [-1, 1]) chain(s * .95, z, s * 2.45, z); for (const x of [-2.45, 2.45]) for (const [a, b] of [[-2.55, -.85], [-.85, .85], [.85, 2.55]]) chain(x, a, x, b);
  return { stone: B.build(), metal: S.build() };
}
// a placa das duas frentes
let sign = null;
export function plaque() {
  if (sign) return sign; const c = canvasTex(512, 256), g = c.g; g.fillStyle = '#2f544d'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#e0b04a'; g.lineWidth = 8; g.strokeRect(14, 14, 484, 228); g.lineWidth = 2; g.strokeRect(26, 26, 460, 204);
  g.fillStyle = '#f0cc74'; g.textAlign = 'center'; g.font = '600 62px "Space Grotesk", sans-serif'; g.fillText('Ao commit', 256, 108); g.fillText('desconhecido', 256, 172); g.font = '500 28px "Space Grotesk", sans-serif'; g.fillText('MMXXVI', 256, 214); c.tex.needsUpdate = true; return (sign = c.tex);
}
export const plaqueGeo = () => { const g = new THREE.PlaneGeometry(1.2, .6), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3)); return g; };
