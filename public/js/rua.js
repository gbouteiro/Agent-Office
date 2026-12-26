// Vida de rua, só pela graça: a estátua que muda de pose quando ninguém está a olhar, o Correia a caminho do trabalho
// no tejadilho do elétrico, os candeeiros que se acendem um a um, os estendais e o pescador azarado do cais.
import * as THREE from 'three';
import { Builder, VALLEY } from './cidade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), BRONZE = '#5f8f80';
// caixa rodada em volta do seu próprio centro
const turned = (B, w, h, d, color, x, y, z, rx = 0, rz = 0) => B.geo(new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz))), color, x, y, z);

// ---------------------------------------------------------------- estátua
const P = 2.1; // altura do pedestal
function horse(B, y = P, rear = 0) { // rear: empinado
  const c = Math.cos(rear), s = Math.sin(rear), at = (yy, z) => [y + .85 + (yy - .85) * c + (z + .4) * s, -.4 + (z + .4) * c - (yy - .85) * s];
  const part = (w, h, d, x, yy, z, rx = 0) => { const [Y, Z] = at(yy, z); turned(B, w, h, d, BRONZE, x, Y, Z, rx - rear); };
  part(.42, .5, 1.1, 0, .85, 0); part(.24, .62, .28, 0, 1.25, .6, .35); part(.2, .22, .46, 0, 1.55, .82, .3); part(.1, .5, .1, 0, .75, -.62, .5);
  for (const x of [-.14, .14]) { turned(B, .11, .65, .11, BRONZE, x, y + .32, -.42); if (rear) part(.11, .5, .11, x, .62, .62, -.9); else turned(B, .11, .65, .11, BRONZE, x, y + .32, .42); }
}
function rider(B, y, z, { sit = true, armL = 0, armR = 0, lean = 0 } = {}) { // braços: 0 = para baixo, PI = para cima
  const h = sit ? 0 : .5; turned(B, .3, .6, .24, BRONZE, 0, y + h + .3, z, lean); B.geo(new THREE.SphereGeometry(.15, 8, 6), BRONZE, 0, y + h + .76, z + Math.sin(lean) * .3); B.box(.34, .06, .3, BRONZE, 0, y + h + .86, z + Math.sin(lean) * .3);
  for (const [s, a] of [[-1, armL], [1, armR]]) { turned(B, .1, .52, .1, BRONZE, s * (.19 + Math.sin(a) * .22), y + h + .5 - Math.cos(a) * .22, z, 0, s * a); if (sit) turned(B, .11, .5, .13, BRONZE, s * .25, y, z + .08, -.25); else B.box(.12, .52, .13, BRONZE, s * .09, y, z); }
}
const POSES = [
  (B) => { horse(B); rider(B, P + 1.1, -.05); },
  (B) => { horse(B, P, .62); rider(B, P + 1.12, -.35, { armR: 2.6, lean: -.3 }); },
  (B) => { horse(B); rider(B, P + 1.1, -.05, { sit: false, armL: 1.6, armR: 1.6 }); }, // de pé em cima do cavalo, a fazer equilíbrio
  (B) => { rider(B, P, 0, { sit: false, armL: 2.9, armR: 2.9 }); horse(B, P + 1.42); }, // o cavalo às cavalitas
  (B) => { horse(B); rider(B, P - .02, .82, { lean: .35 }); turned(B, .14, .22, .03, '#dfe9ef', 0, P + .34, 1.14, -.6); }, // sentado na beira a ver o telemóvel
  (B) => { horse(B); rider(B, P + 1.1, -.05, { armL: 2.5, armR: 1.3 }); }, // a dançar
];

// ---------------------------------------------------------------- modelos
function correia() { // o pivô da Pombo TV, com a gravata e a pasta
  const B = new Builder(), grey = '#8f9bb0', dark = '#5d6a80';
  B.geo(new THREE.SphereGeometry(.3, 10, 8).scale(1.35, .95, .9), grey, 0, .5, 0); turned(B, .5, .08, .3, dark, -.45, .52, 0, 0, -.25); B.geo(new THREE.SphereGeometry(.2, 9, 7).scale(.8, 1.3, .8), '#5fa08c', .24, .78, 0); B.geo(new THREE.SphereGeometry(.19, 10, 8), grey, .3, 1.04, 0);
  B.geo(new THREE.ConeGeometry(.06, .2, 6).rotateZ(-Math.PI / 2), '#f3a43b', .54, 1.02, 0); for (const s of [-1, 1]) { B.geo(new THREE.SphereGeometry(.05, 6, 5), '#ffffff', .4, 1.09, s * .13); B.geo(new THREE.SphereGeometry(.026, 6, 5), '#23262e', .44, 1.09, s * .155); B.box(.04, .24, .04, '#f3a43b', 0, 0, s * .1); turned(B, .5, .3, .06, dark, -.05, .54, s * .27, 0, -.12); }
  turned(B, .05, .1, .12, '#c8402c', .42, .8, 0); turned(B, .04, .3, .1, '#c8402c', .43, .62, 0, 0, .12);
  B.box(.44, .3, .12, '#7a4a2c', .16, .02, .42); B.box(.16, .05, .04, '#4b2d1a', .16, .32, .42); B.box(.06, .06, .13, '#e6c25a', .16, .2, .42);
  return B.build();
}
function fisher() { // virado para o rio (-z), sentado num caixote
  const B = new Builder(); B.box(.6, .42, .5, '#b98a55'); B.box(.62, .05, .52, '#94693c', 0, .4, 0); B.box(.42, .55, .3, '#2f5f9e', 0, .44, .02); for (const s of [-1, 1]) { B.box(.16, .16, .5, '#3d4250', s * .12, .44, -.3); B.box(.15, .46, .16, '#3d4250', s * .12, 0, -.52); turned(B, .12, .42, .12, '#2f5f9e', s * .22, .76, -.18, .9); }
  B.geo(new THREE.SphereGeometry(.17, 9, 7), '#e2b08c', 0, 1.16, 0); B.box(.24, .1, .06, '#d8d5cc', 0, 1.02, -.15); B.geo(new THREE.CylinderGeometry(.34, .36, .05, 12), '#e7cf8f', 0, 1.25, 0); B.geo(new THREE.CylinderGeometry(.17, .2, .16, 10), '#e7cf8f', 0, 1.34, 0);
  B.geo(new THREE.CylinderGeometry(.2, .16, .34, 10), '#4f86c6', -.75, .17, 0); return B.build();
}
const CATCH = {
  bota() { const B = new Builder(); B.box(.2, .42, .24, '#6b4a33', 0, 0, 0); B.box(.2, .18, .46, '#6b4a33', 0, 0, -.12); B.box(.23, .05, .5, '#2f2a26', 0, -.04, -.12); B.box(.24, .07, .28, '#8a6446', 0, .38, 0); B.box(.06, .1, .06, '#5f9a55', .1, .2, .1); return B.build(); },
  pneu() { const B = new Builder(); B.geo(new THREE.TorusGeometry(.26, .11, 8, 16), '#2e3138', 0, .1, 0); B.box(.05, .2, .05, '#5f9a55', .2, -.14, .06); return B.build(); },
};
const SARDINE = 1 / 25; // “muito raramente”
const CYCLE = { wait: [22, 40], pull: 1.8, show: 5, drop: .8 };

export class Rua {
  constructor(world) { this.w = world; this.pose = 0; this.seen = false; this.lit = -1; this.phase = 'wait'; this.left = 12; this.last = 0; this.frustum = new THREE.Frustum(); this.ball = new THREE.Sphere(V(0, 0, 0), 2.6); this.m = new THREE.Matrix4(); }

  // `lines`: os estendais que o casario oferece ({ x, y, z, ry, w })
  layout(land, base, lit, lines) {
    const w = this.w, add = (geo, m, p) => { const o = new THREE.Mesh(geo, m); o.position.copy(p); land.add(o); return o; };
    // estátua: um modelo por pose, só um à vista
    this.ball.center.set(w.praca.x, VALLEY + P + 1, w.riverZ + 9);
    this.statues = POSES.map((f) => { const B = new Builder(); f(B); const o = add(B.build(), lit, V(w.praca.x, VALLEY, w.riverZ + 9)); o.visible = false; return o; }); this.statues[this.pose].visible = true;
    this.correia = new THREE.Mesh(correia(), base); this.correia.position.set(-.55, 1.28, 0); this.correia.scale.setScalar(.95); w.tram.add(this.correia);
    this.hang(add, base, lines);
    // pescador, cana, fio e o que vem no anzol
    const q = this.quay = V(w.cx + 11, VALLEY + .04, w.riverZ + .55); add(fisher(), base, q);
    this.rod = new THREE.Group(); this.rod.position.copy(q).add(V(.16, .72, -.36)); land.add(this.rod);
    const R = new Builder(); R.beam(V(0, 0, 0), V(0, 0, -2.5), .045, '#8a5a34'); this.rod.add(new THREE.Mesh(R.build(), base)); this.tip = new THREE.Object3D(); this.tip.position.set(0, 0, -2.5); this.rod.add(this.tip);
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, -1, 0)]), new THREE.LineBasicMaterial({ color: '#f4f5f3', transparent: true, opacity: .8 })); this.line.frustumCulled = false; land.add(this.line);
    const F = new Builder(); F.geo(new THREE.SphereGeometry(.09, 8, 6), '#d9432f'); this.float = add(F.build(), base, V(0, 0, 0));
    this.geos = Object.fromEntries(Object.entries(CATCH).map(([k, f]) => [k, f()])); this.prize = Object.fromEntries(Object.entries(this.geos).map(([k, g]) => { const o = add(g, base, V(0, 0, 0)); o.visible = false; return [k, o]; }));
    // a sardinha é uma fotografia a sério, de propósito, e não escurece com a noite
    this.fishM ||= new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.TextureLoader().load('/img/cidade/sardinha.webp'), { colorSpace: THREE.SRGBColorSpace }), transparent: true, side: THREE.DoubleSide, fog: false, toneMapped: false });
    const s = this.prize.sardinha = add(new THREE.PlaneGeometry(2.6, .57).rotateZ(-Math.PI / 2).translate(0, -1.3, 0), this.fishM, V(0, 0, 0)); s.visible = false;
    // as últimas pescarias ficam no cais
    this.pile = Array.from({ length: 4 }, (_, i) => { const o = add(this.geos.bota, base, V(q.x + 1 + (i % 2) * .55, q.y + .06, q.z + .1 + Math.floor(i / 2) * .6)); o.rotation.y = i * 1.9; o.visible = false; return o; }); this.caught = 0;
    this.hit = add(new THREE.BoxGeometry(1.8, 2.2, 1.8).translate(0, 1, 0), new THREE.MeshBasicMaterial({ visible: false }), q);
    this.phase = 'wait'; this.left = 12;
  }

  // -------------------------------------------------------------- estendais
  hang(add, base, lines) {
    const w = this.w, C = new Builder(), K = new Builder(), colors = ['#f7f5ee', '#d9574a', '#4f86c6', '#f0c25a', '#7fb39a', '#e8a0b0', '#f7f5ee', '#6a5fa0'];
    // as cuecas ficam no estendal mais perto da vista do escritório para a cidade
    const best = lines.filter((l) => l.front).reduce((a, b) => (Math.hypot(b.x - w.cx, (b.z - w.cz + w.hz + 24) * .6) < Math.hypot(a.x - w.cx, (a.z - w.cz + w.hz + 24) * .6) ? b : a));
    this.ends = [0];
    lines.forEach((l, n) => {
      const L = l.w * .82, out = .24; K.place(l.x, l.y, l.z, l.ry); K.box(L, .02, .02, '#8b8578', 0, 0, out); for (const s of [-1, 1]) K.box(.03, .03, out, '#59606e', s * L / 2, 0, out / 2);
      C.place(l.x, l.y, l.z, l.ry); const N = Math.max(3, Math.round(L / .34)), skip = l === best ? Math.floor(N / 2) : -1;
      for (let i = 0; i < N; i++) {
        const x = -L / 2 + (i + .5) * L / N, c = colors[(n * 3 + i * 5) % colors.length], k = (n + i * 2) % 4;
        if (i === skip) { this.pants(K, x, out); continue; }
        if (k === 0) { C.box(.22, .34, .02, c, x, -.34, out); C.box(.32, .1, .02, c, x, -.12, out); } // camisola
        else if (k === 1) { C.box(.22, .09, .02, c, x, -.09, out); for (const s of [-1, 1]) C.box(.09, .32, .02, c, x + s * .06, -.38, out); } // calças
        else if (k === 2) C.box(L / N * .92, .42, .02, c, x, -.42, out); // lençol
        else for (const s of [-1, 1]) C.box(.06, .17, .02, c, x + s * .06, -.17, out); // meias
      }
      this.ends.push(C.pos.length / 3);
    });
    this.clothes = add(C.build(), base, V(0, 0, 0)); add(K.build(), base, V(0, 0, 0)); this.best = best; this.rows = -1;
  }
  pants(B, x, out) { const c = '#ffffff', z = out + .02; B.box(.46, .1, .03, '#d9574a', x, -.1, z); B.box(.46, .16, .03, c, x, -.26, z); for (const s of [-1, 1]) B.box(.2, .13, .03, c, x + s * .13, -.38, z); for (const [a, b] of [[-.14, -.2], [.05, -.24], [.16, -.18], [-.12, -.34], [.14, -.33]]) for (const s of [-1, 1]) B.box(.045, .045, .01, '#d9574a', x + a, b, z + s * .018); }

  // ------------------------------------------------------------- candeeiros
  // ao anoitecer acendem-se por ordem, ao longo da avenida; de manhã apagam-se todos. Ao abrir a página de noite já estão acesos.
  lamps() {
    const l = this.w.lamps; if (!l || this.w.hour === undefined) return; const n = l.geometry.attributes.position.count, dark = this.w.day < .5;
    if (!dark) this.lit = 0; else if (this.lit < 0) this.lit = n;
    l.visible = dark; l.geometry.setDrawRange(0, Math.floor(this.lit));
  }

  // --------------------------------------------------------------- pescador
  pull() { if (this.phase !== 'wait') return false; this.left = 0; return true; }
  fish(dt, t) {
    this.left -= dt; const surface = VALLEY - .33;
    if (this.phase === 'wait' && this.left <= 0) { this.kind = Math.random() < SARDINE ? 'sardinha' : Math.random() < .55 ? 'bota' : 'pneu'; this.phase = 'pull'; this.left = CYCLE.pull; }
    else if (this.phase === 'pull' && this.left <= 0) { this.phase = 'show'; this.left = this.kind === 'sardinha' ? CYCLE.show * 2 : CYCLE.show; }
    else if (this.phase === 'show' && this.left <= 0) { this.phase = 'drop'; this.left = CYCLE.drop; if (this.kind !== 'sardinha') { const o = this.pile[this.caught++ % this.pile.length]; o.geometry = this.geos[this.kind]; o.rotation.x = this.kind === 'pneu' ? Math.PI / 2 : 0; o.visible = true; } }
    else if (this.phase === 'drop' && this.left <= 0) { this.phase = 'wait'; this.left = CYCLE.wait[0] + Math.random() * (CYCLE.wait[1] - CYCLE.wait[0]); }
    const up = this.phase === 'pull' ? THREE.MathUtils.smoothstep(1 - this.left / CYCLE.pull, 0, 1) : this.phase === 'show' ? 1 : this.phase === 'drop' ? THREE.MathUtils.smoothstep(this.left / CYCLE.drop, 0, 1) : 0;
    this.rod.rotation.x = .12 + up * .75 + (this.phase === 'wait' ? Math.sin(t * .7) * .015 : Math.sin(t * 16) * .03 * (1 - up)); this.rod.updateMatrixWorld(true);
    const a = this.tip.getWorldPosition(V(0, 0, 0)), end = V(a.x, surface + up * (a.y - surface - .55), a.z - (1 - up) * 1.2), pos = this.line.geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, end.x, end.y, end.z); pos.needsUpdate = true;
    this.float.visible = up < .05; this.float.position.copy(end).setY(surface + Math.sin(t * 2) * .03);
    for (const [k, o] of Object.entries(this.prize)) { o.visible = k === this.kind && (this.phase === 'pull' || this.phase === 'show'); if (o.visible) { o.position.copy(end); if (k !== 'sardinha') o.position.y -= .5; o.rotation.set(0, k === 'sardinha' ? Math.sin(t * .9) * .5 : t * .8, Math.sin(t * 3) * .12); } }
  }

  tick(dt, t, camera) {
    const w = this.w; if (!this.statues) return;
    // só muda depois de ter sido vista e de ficar 2 s fora do enquadramento (ou com a página escondida)
    const now = performance.now(), away = now - this.last > 5000; this.last = now;
    const looking = camera.position.distanceTo(this.ball.center) < 260 && this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(this.ball);
    this.gone = looking ? 0 : (this.gone || 0) + dt;
    if (this.seen && (this.gone > 2 || (away && !looking))) { const n = this.statues.length; this.statues[this.pose].visible = false; this.pose = (this.pose + 1 + Math.floor(Math.random() * (n - 1))) % n; this.statues[this.pose].visible = true; this.seen = false; }
    if (looking) this.seen = true;
    // das 9h às 9h30 e das 19h às 19h30
    const h = w.hour ?? 0; this.correia.visible = (h >= 9 && h < 9.5) || (h >= 19 && h < 19.5); this.correia.rotation.z = Math.sin(t * 5) * .03;
    const total = w.lamps.geometry.attributes.position.count; if (w.day < .5 && this.lit >= 0 && this.lit < total) { this.lit = Math.min(total, this.lit + dt * total / 30); this.lamps(); }
    // chove: as vizinhas recolhem a roupa, estendal a estendal; as cuecas ficam sempre
    const rows = Math.round((this.ends.length - 1) * (1 - THREE.MathUtils.smoothstep(w.wet, .05, .6))); if (rows !== this.rows) { this.rows = rows; this.clothes.geometry.setDrawRange(0, this.ends[rows]); this.clothes.visible = rows > 0; }
    this.fish(dt, t);
  }
}
