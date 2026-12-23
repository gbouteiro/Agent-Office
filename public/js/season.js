// Decoração da época: Natal, 25 de Abril, Santos Populares e Halloween. Escolhida pela data ou nas definições.
import * as THREE from 'three';
import { instances } from './kit.js';

export const SEASON_LABELS = { auto: 'Automática (pela data)', nenhuma: 'Nenhuma', natal: 'Natal', cravos: '25 de Abril', santos: 'Santos Populares', halloween: 'Halloween' };

export function seasonFor(setting, date = new Date()) {
  if (setting && setting !== 'auto') return setting;
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  if (md >= 1201 || md <= 106) return 'natal';
  if (md >= 420 && md <= 430) return 'cravos';
  if (md >= 601 && md <= 630) return 'santos';
  if (md >= 1020 && md <= 1031) return 'halloween';
  return 'nenhuma';
}

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
const mesh = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

export function decorate(office, season) {
  if (season === 'nenhuma') return null;
  const root = new THREE.Group(); office.lowpoly.add(root);
  const m = office.main, h = office.hall, ticks = [];
  // peça central no canto da sala de estar
  const centre = new THREE.Group(); centre.position.set(m.xMax - .85, 0, m.zMin + .9); root.add(centre);
  // grinalda pendurada entre dois pontos; devolve os sítios dos objetos, um a cada `step`
  const garland = (a, b, step) => {
    const at = [];
    const n = Math.max(1, Math.round(a.distanceTo(b) / 2.6));
    for (let s = 0; s < n; s++) {
      const p = a.clone().lerp(b, s / n), q = a.clone().lerp(b, (s + 1) / n), mid = p.clone().lerp(q, .5); mid.y -= .42;
      const c = new THREE.QuadraticBezierCurve3(p, mid, q); mesh(root, new THREE.TubeGeometry(c, 14, .009, 4), M('#3d3530')).castShadow = false;
      const k = Math.round(p.distanceTo(q) / step); for (let i = 0; i < k; i++) at.push(c.getPoint((i + .5) / k));
    }
    return at;
  };
  const wall = [new THREE.Vector3(m.xMin + .12, 3, m.zMin + .1), new THREE.Vector3(m.xMin + .12, 3, m.zMax - .1)];
  const hall = [new THREE.Vector3(h.x0, 3, m.zMin + .1), new THREE.Vector3(h.x1 + 6.1, 3, m.zMin + .1)];
  const lights = (colors) => {
    const mats = colors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
    const at = [...garland(...wall, .32), ...garland(...hall, .32)]; for (const p of at) p.y -= .06;
    mats.forEach((mt, j) => instances(root, new THREE.SphereGeometry(.05, 8, 6), mt, at.filter((_, i) => i % mats.length === j)));
    ticks.push((dt, t) => mats.forEach((mt, i) => mt.color.set(colors[i]).multiplyScalar(.45 + .55 * Math.max(0, Math.sin(t * 2 + i * 1.6)))));
    return mats;
  };

  if (season === 'natal') {
    const mats = lights(['#ff5a4d', '#ffd75e', '#5bd88a', '#6aa8ff']), green = M('#2f6b46', { roughness: .95 });
    mesh(centre, new THREE.CylinderGeometry(.09, .11, .3, 10), M('#6b4a33'), 0, .15, 0);
    [[.68, .95, .7], [.54, .8, 1.2], [.38, .7, 1.65]].forEach(([r, hh, y]) => mesh(centre, new THREE.ConeGeometry(r, hh, 14), green, 0, y, 0));
    const balls = [[], [], [], []];
    for (let i = 0; i < 26; i++) { const u = i / 26, a = i * 2.4, r = .62 * (1 - u) + .06; balls[i % 4].push(new THREE.Vector3(Math.sin(a) * r, .45 + u * 1.4, Math.cos(a) * r)); }
    balls.forEach((at, i) => instances(centre, new THREE.SphereGeometry(.045, 8, 6), mats[i], at));
    const star = mesh(centre, new THREE.OctahedronGeometry(.12), new THREE.MeshBasicMaterial({ color: '#ffd75e' }), 0, 2.08, 0); ticks.push((dt) => { star.rotation.y += dt; });
    [['#c2485d', '#f7f1e3', -.65, .5, .3], ['#4f7fd1', '#ffd75e', -.25, .8, .24], ['#3f9b6b', '#f7f1e3', .4, .75, .27]].forEach(([c, rb, x, z, s]) => {
      mesh(centre, new THREE.BoxGeometry(s, s * .8, s), M(c), x, s * .4, z); mesh(centre, new THREE.BoxGeometry(s * 1.02, s * .82, .05), M(rb), x, s * .4, z); mesh(centre, new THREE.BoxGeometry(.05, s * .82, s * 1.02), M(rb), x, s * .4, z);
    });
  } else if (season === 'cravos') {
    const green = M('#4f8a5a');
    const carnation = (parent, x, y, z, hh, lean = 0) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = lean; parent.add(g);
      mesh(g, new THREE.CylinderGeometry(.01, .01, hh, 5), green, 0, hh / 2, 0);
      mesh(g, new THREE.IcosahedronGeometry(.07, 1), M('#d0312d', { flatShading: true }), 0, hh + .02, 0).scale.y = .75;
    };
    mesh(centre, new THREE.CylinderGeometry(.26, .18, .6, 18), M('#f2ece2', { roughness: .35 }), 0, .3, 0);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .05 + (i % 4) * .05; carnation(centre, Math.sin(a) * r, .55, Math.cos(a) * r, .5 + (i % 3) * .12, -Math.sin(a) * .3); }
    // floreiras por baixo das janelas
    for (let z = m.zMin + 2; z < m.zMax - 1; z += 3.2) {
      mesh(root, new THREE.BoxGeometry(.2, .16, 1.5), M('#8a6a4f'), m.xMin + .12, .86, z);
      for (let i = 0; i < 6; i++) carnation(root, m.xMin + .13, .9, z - .6 + i * .24, .2 + (i % 2) * .06, -.15);
    }
  } else if (season === 'santos') {
    const cols = ['#e8692c', '#3f9b6b', '#f0c419', '#4f7fd1', '#c2485d'].map((c) => M(c, { side: THREE.DoubleSide }));
    const flag = new THREE.CircleGeometry(.13, 3);
    for (const [line, ry] of [[wall, Math.PI / 2], [hall, 0]]) {
      const at = garland(...line, .3); for (const p of at) p.y -= .11;
      cols.forEach((m, j) => instances(root, flag, m, at.filter((_, i) => i % 5 === j), new THREE.Euler(0, ry, -Math.PI / 2, 'YXZ')));
    }
    for (let i = 0; i < 3; i++) { const p = hall[0].clone().lerp(hall[1], (i + .5) / 3); const b = mesh(root, new THREE.SphereGeometry(.19, 14, 10), new THREE.MeshBasicMaterial({ color: ['#ffb36b', '#ff8f8f', '#ffe08a'][i] }), p.x, 2.3, p.z + .22); b.scale.y = 1.2; ticks.push((dt, t) => { b.position.y = 2.3 + Math.sin(t + i) * .03; }); }
    // manjerico gigante com o cravo de papel e a bandeirinha
    mesh(centre, new THREE.CylinderGeometry(.34, .25, .5, 18), M('#b36a45'), 0, .25, 0);
    mesh(centre, new THREE.IcosahedronGeometry(.48, 2), M('#4f9a4a', { roughness: 1, flatShading: true }), 0, .88, 0);
    mesh(centre, new THREE.CylinderGeometry(.012, .012, .6, 5), M('#c99a6b'), .15, 1.5, .1); mesh(centre, new THREE.PlaneGeometry(.36, .24), cols[2], .34, 1.68, .1);
    for (let i = 0; i < 6; i++) mesh(centre, new THREE.IcosahedronGeometry(.06), cols[4], -.15 + Math.sin(i) * .06, 1.38 + (i % 2) * .04, .18 + Math.cos(i) * .06);
  } else if (season === 'halloween') {
    lights(['#ff8a2b', '#8a5cc2']);
    const skin = M('#e0701f'), glow = new THREE.MeshBasicMaterial({ color: '#ffd75e' });
    [[0, 0, .42], [-.7, .35, .28], [.05, .85, .22]].forEach(([x, z, r]) => {
      const g = new THREE.Group(); g.position.set(x, r * .8, z); g.rotation.y = -.25; centre.add(g);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, o = mesh(g, new THREE.SphereGeometry(r * .66, 12, 10), skin, Math.sin(a) * r * .42, 0, Math.cos(a) * r * .42); o.scale.y = 1.2; }
      mesh(g, new THREE.CylinderGeometry(r * .07, r * .12, r * .35, 6), M('#5e7a3a'), 0, r * .9, 0);
      for (const s of [-1, 1]) { const e = mesh(g, new THREE.CircleGeometry(r * .17, 3), glow, s * r * .33, r * .2, r * 1.09); e.rotation.z = Math.PI / 2; }
      mesh(g, new THREE.BoxGeometry(r * .7, r * .12, .02), glow, 0, -r * .25, r * 1.08);
    });
    ticks.push((dt, t) => glow.color.setHSL(.12, 1, .55 + Math.sin(t * 7) * .08));
    // morcegos às voltas no corredor
    const black = new THREE.MeshBasicMaterial({ color: '#1b1722', side: THREE.DoubleSide });
    for (let b = 0; b < 3; b++) {
      const g = new THREE.Group(); root.add(g); mesh(g, new THREE.SphereGeometry(.05, 8, 6), black);
      const w = [-1, 1].map((s) => { const p = new THREE.Group(); g.add(p); const t = mesh(p, new THREE.CircleGeometry(.14, 3), black, s * .12, 0, 0); t.rotation.set(-Math.PI / 2, 0, s < 0 ? Math.PI : 0); return p; });
      ticks.push((dt, t) => { const a = t * .5 + b * 2.1; g.position.set(h.x + Math.sin(a) * 2.6, 2.5 + Math.sin(a * 3) * .2, m.zMin + 3 + Math.cos(a) * 2); g.rotation.y = a + Math.PI / 2; w.forEach((p, i) => { p.rotation.z = (i ? 1 : -1) * Math.sin(t * 14 + b) * .7; }); });
    }
  }
  return { tick(dt, t) { for (const f of ticks) f(dt, t); } };
}
