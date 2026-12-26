// Casca do escritório para o passeio a pé: sobe as paredes baixas até ao teto, abre janelas para a cidade e põe tetos com luz.
// Visto de cima fica escondida, senão não se via lá para dentro.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, instances } from './kit.js';
import { SHADES } from './comum.js';

const LOW = 1.1, H = 3.1, HIGH = 4.3, T = .14, DOOR = 1.3, HEAD = 2.4; // HIGH: o open space é mais alto (o quadro da equipa passa dos 4 m)

// walls: paredes baixas [largura, profundidade, x, z] feitas em office.buildRooms
export function buildShell(office, walls, { px1, xEnd, fz0, fz1 }) {
  const root = new THREE.Group(), m = office.main, h = office.hall, solid = [], stone = [], glass = [], lamps = [], beams = [], sight = [];
  const box = (list, w, hh, d, x, y, z) => list.push(new THREE.BoxGeometry(w, hh, d).translate(x, y, z));
  const add = (geos, mat) => { const o = new THREE.Mesh(mergeGeometries(geos), mat); o.receiveShadow = true; root.add(o); return o; };
  const near = (a, b) => Math.abs(a - b) < .1, terrace = office.rooms.find((r) => r.open);
  // dão para a rua (e por isso têm janelas): a frente, as pontas dos corredores, o lado do planeamento e a parede do terraço
  const outside = (w, d, x, z) => (w > d ? near(z, fz1) || (near(z, fz0) && terrace && x > terrace.x0) || (near(z, h.z0) && x > px1) : near(x, px1 + T / 2) || near(x, xEnd + T / 2) || (near(x, m.xMin - T / 2) && z < fz0));

  for (const [w, d, x, z] of walls) {
    if (!outside(w, d, x, z)) { box(solid, w, H - LOW, d, x, (LOW + H) / 2, z); sight.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); continue; }
    const along = w > d, len = along ? w : d, n = Math.max(1, Math.round(len / 1.5)), put = (list, l, hh, t, k, y) => box(list, along ? l : t, hh, along ? t : l, along ? x + k : x, y, along ? z : z + k);
    put(solid, len, H - HEAD, T, 0, (H + HEAD) / 2); put(glass, len, HEAD - LOW, .02, 0, (HEAD + LOW) / 2); put(stone, len, .06, T + .1, 0, LOW + .03);
    for (let i = 0; i <= n; i++) put(stone, .09, HEAD - LOW, T + .02, (i / n - .5) * (len - .09), (HEAD + LOW) / 2);
  }

  // por cima das portas, com a placa do nome virada para o corredor
  for (const r of office.rooms) {
    const right = r.side === 'right', { x, z } = r.door; box(solid, right ? T : DOOR, H - 2.36, right ? DOOR : T, x, (H + 2.36) / 2, z);
    const { g, tex } = canvasTex(512, 96); g.fillStyle = '#f7fafd'; g.fillRect(0, 0, 512, 96); g.strokeStyle = g.fillStyle = '#2450a4'; g.lineWidth = 7; g.strokeRect(9, 9, 494, 78);
    g.font = '700 46px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(r.name, 256, 51, 460); tex.needsUpdate = true;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .28), new THREE.MeshStandardMaterial({ map: tex, roughness: .4 })), out = T / 2 + .02;
    sign.position.set(right ? x - out : x, 2.68, right ? z : z + (r.side === 'back' ? out : -out)); sign.rotation.y = right ? -Math.PI / 2 : r.side === 'back' ? 0 : Math.PI; root.add(sign);
  }
  const entry = office.rooms.find((r) => r.entrance); if (entry) box(solid, T, H - 2.25, 1.56, entry.x0, (H + 2.25) / 2, fz0 + entry.entrance);

  // o open space sobe mais: faixa por cima das paredes altas e vigas onde abre para os corredores
  const W = m.xMax - m.xMin, D = m.zMax - m.zMin, cx = (m.xMin + m.xMax) / 2, cz = (m.zMin + m.zMax) / 2, up = (H + HIGH) / 2;
  box(solid, W, HIGH - H, T, cx, up, m.zMin - T / 2); box(solid, W, HIGH - H + .1, T, cx, up - .05, m.zMax + T / 2); box(solid, T, HIGH - H, D, m.xMin - T / 2, up, cz); box(solid, T, HIGH - H + .1, D, m.xMax + T / 2, up - .05, cz);
  for (let x = m.xMin + 1.6; x < m.xMax - .5; x += 3.2) box(beams, .16, .24, D, x, HIGH - .12, cz);

  // tetos e candeeiros
  const ceil = [], roof = (x0, x1, z0, z1, y, step) => {
    box(ceil, x1 - x0, .08, z1 - z0, (x0 + x1) / 2, y + .04, (z0 + z1) / 2);
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lamps.push(new THREE.Vector3(x0 + (i + .5) * (x1 - x0) / nx, y - (y > H ? .5 : .03), z0 + (j + .5) * (z1 - z0) / nz));
  };
  roof(m.xMin, m.xMax, m.zMin, m.zMax, HIGH, 3.2); roof(h.x0, h.x1, m.zMin, h.z0, H, 3.4); roof(m.xMin, xEnd, h.z0, h.z1, H, 3.4);
  for (const r of office.rooms) if (!r.open) roof(r.x0, r.x1, r.z0, r.z1, H, 3.2);

  add(solid, new THREE.MeshStandardMaterial({ color: '#efe9db', roughness: .95 })); add(stone, new THREE.MeshStandardMaterial({ color: '#fbfaf5', roughness: .8 }));
  add(beams, new THREE.MeshStandardMaterial({ color: '#c99e68', roughness: .8, emissive: '#c99e68', emissiveIntensity: .25 }));
  add(ceil, new THREE.MeshStandardMaterial({ color: '#f4efe3', roughness: 1, emissive: '#f4efe3', emissiveIntensity: .42 }));
  add(glass, new THREE.MeshBasicMaterial({ color: '#cfe4f5', transparent: true, opacity: .1, depthWrite: false }));
  instances(root, new THREE.BoxGeometry(1.1, .05, .24), new THREE.MeshBasicMaterial({ color: '#fff3d6' }), lamps);
  root.traverse((o) => { o.castShadow = false; }); // a luz do dia continua a entrar e quem anda não choca com o que está por cima
  root.visible = false; office.lowpoly.add(root);

  return {
    root,
    // vê-se b a partir de a? (as paredes tapam; portas e janelas não)
    sees(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z;
      return !sight.some(([x0, x1, z0, z1]) => {
        let lo = 0, hi = 1;
        for (const [p, d, u, v] of [[a.x, dx, x0, x1], [a.z, dz, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (p < u || p > v) return false; continue; } const s = (u - p) / d, e = (v - p) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); }
        return lo < hi;
      });
    },
  };
}
