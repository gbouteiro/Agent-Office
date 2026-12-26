// O largo, atrás do planeamento: ecrã gigante com o telejornal, roda da sorte e um público de pombos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, rng } from './kit.js';
import { drawWheel } from './roda.js';

const paint = (geo, c) => { const k = new THREE.Color(c), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
const birdGeo = () => { // corpo e cabeça separados: a cabeça debica
  const s = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz).translate(x, y, z), c), cone = (r, h, c, x, y, z, rx) => paint(new THREE.ConeGeometry(r, h, 6).rotateX(rx).translate(x, y, z), c);
  const legs = [-.03, .03].map((x) => paint(new THREE.CylinderGeometry(.007, .007, .09, 4).translate(x, .045, 0), '#d9573b'));
  return [mergeGeometries([s(.1, '#8494aa', 0, .15, 0, .85, .8, 1.25), cone(.06, .16, '#59677c', 0, .15, -.17, -Math.PI / 2), s(.055, '#5f6f86', .07, .16, -.01, .4, .8, 1.5), s(.055, '#5f6f86', -.07, .16, -.01, .4, .8, 1.5), ...legs]),
    mergeGeometries([s(.045, '#3f9c83', 0, .02, 0, 1, 1.3, 1), s(.045, '#8494aa', 0, .08, .015), cone(.014, .05, '#f3a43b', 0, .078, .072, Math.PI / 2), s(.009, '#e8692c', .038, .09, .03), s(.009, '#e8692c', -.038, .09, .03)])];
};

export function largo(k, tv) {
  const { W, D } = k, dark = k.mat('#23262d', { metalness: .4, roughness: .5 }), wood = k.mat('#9a6b43');
  k.floor((g, s) => { // calçada: ondas pretas e brancas
    g.fillStyle = '#ece8df'; g.fillRect(0, 0, s, s); g.strokeStyle = '#3e3d3f'; g.lineWidth = s * .13; for (const y of [s * .25, s * .75]) { g.beginPath(); for (let x = -8; x <= s + 8; x += 4) g.lineTo(x, y + Math.sin(x / s * Math.PI * 2) * s * .11); g.stroke(); }
    g.strokeStyle = 'rgba(120,110,100,.25)'; g.lineWidth = 1; for (let i = 0; i <= s; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
  }, 192, 2);
  // ecrã gigante
  const sw = 5.7, sh = sw * 9 / 16, sy = 1.35 + sh / 2; for (const x of [1, W - 1]) { k.box(.2, sy + sh / 2, .2, dark, x, (sy + sh / 2) / 2, .42); k.box(.7, .12, .8, dark, x, .06, .5); }
  const frame = k.box(sw + .24, sh + .24, .18, dark, W / 2, sy, .6), scr = k.screen(sw, sh, 768, 432, W / 2, sy, .7); k.light('#9cc4ff', 5, 8, W / 2, 2.2, 2.2);
  k.office.hotspots.push({ object: frame, action: 'telejornal' }, { object: scr.mesh, action: 'telejornal' });
  const eye = new THREE.Vector3(); let seen = 0, far = false; const mid = k.world(W / 2, .7, sy); scr.mesh.onBeforeRender = (_r, _s, cam) => { seen = 1; far = cam.position.distanceTo(mid) > 22; }; // só se desenha a emissão quando o ecrã está à vista, e mais devagar ao longe
  // bancos virados para o ecrã
  for (const [x, z] of [[1.7, 4.4], [3.7, 4.4]]) { for (let i = 0; i < 3; i++) k.box(1.7, .05, .13, wood, x, .43, z - .15 + i * .15); for (let i = 0; i < 2; i++) k.box(1.7, .12, .04, wood, x, .62 + i * .17, z + .24); for (const s of [-.65, .65]) k.box(.07, .42, .42, dark, x + s, .21, z); }
  // candeeiros
  for (const x of [.4, W - .4]) { k.cyl(.035, .06, 2.4, dark, x, 1.2, 5.6); const o = k.ball(.15, new THREE.MeshBasicMaterial({ color: '#ffe9b8' }), x, 2.5, 5.6); o.castShadow = false; }
  // roda da sorte
  const wheel = new THREE.Group(); k.add(wheel, W - 1, 1.22, 3.5, -.3); const R = .82, face = canvasTex(256, 256); k.box(.12, 1.2, .12, wood, W - .95, .6, 3.36); k.box(.8, .08, .5, wood, W - .95, .04, 3.36);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .08, 40).rotateX(Math.PI / 2), wood); disc.castShadow = true; const top = new THREE.Mesh(new THREE.CircleGeometry(R * .97, 40), new THREE.MeshStandardMaterial({ map: face.tex, transparent: true, roughness: .7 })); top.position.z = .046; const turn = new THREE.Group(); turn.add(disc, top); wheel.add(turn);
  const pin = new THREE.Mesh(new THREE.ConeGeometry(.07, .2, 4).rotateZ(Math.PI), k.mat('#e8692c')); pin.position.set(0, R + .06, .08); wheel.add(pin); k.office.hotspots.push({ object: wheel, action: 'roda' });
  // pombos
  const [bodyG, headG] = birdGeo(), bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), rand = rng(31);
  const birds = Array.from({ length: 9 }, (_, i) => { const g = new THREE.Group(), b = new THREE.Mesh(bodyG, bm), h = new THREE.Mesh(headG, bm); b.castShadow = true; h.position.set(0, .2, .1); g.add(b, h); const perch = i < 2; k.add(g, perch ? 1.3 + i * 2.1 : .8 + rand() * 3.6, perch ? .87 : 0, perch ? 4.64 : 1.5 + rand() * 2.1, Math.PI + (rand() - .5)); return { g, h, perch, to: null, wait: rand() * 6, o: rand() * 9 }; });
  // no banco, entre pombos de brincar, está um a sério; ninguém comenta
  const real = new THREE.Mesh(new THREE.PlaneGeometry(.62, .963).translate(0, .43, 0), new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load('/img/pombo.webp'), transparent: true, alphaTest: .35, roughness: 1 })); real.material.map.colorSpace = THREE.SRGBColorSpace;
  k.add(real, 4.05, .4, 4.42); real.onBeforeRender = (_r, _s, cam) => { real.rotation.y = Math.atan2(cam.position.x - real.getWorldPosition(eye).x, cam.position.z - eye.z); }; k.office.hotspots.push({ object: real, action: 'telejornal' });
  let acc = 0, spinT = 0, spinV = 0, key = '';
  return {
    spots: [], spin(s) { spinT = s; spinV = 11; },
    tick(dt, t) {
      if ((acc += dt) > (far ? .2 : .066) && seen) { acc = 0; seen = 0; tv.draw(scr.g, 768); scr.tex.needsUpdate = true; }
      if (spinT > 0) { spinT -= dt; turn.rotation.z -= spinV * dt; spinV *= Math.exp(-dt * .75); } else turn.rotation.z -= dt * .08;
      for (const b of birds) {
        const peck = !b.perch && !b.to && Math.sin(t * 1.3 + b.o) > .55; b.h.position.y += ((peck ? .07 : .2) - b.h.position.y) * Math.min(1, dt * 14); b.h.position.z = .1 + (b.to ? Math.sin(t * 16) * .02 : peck ? .03 : 0);
        if (b.perch) { b.h.rotation.y = Math.sin(t * .7 + b.o) * .7; continue; }
        if (b.to) { const p = b.g.position, d = b.to.clone().sub(p).setY(0), L = d.length(); if (L < .05) { b.to = null; b.wait = 2 + Math.random() * 7; } else { p.addScaledVector(d.normalize(), Math.min(L, dt * .45)); let a = Math.atan2(d.x, d.z) - b.g.rotation.y; b.g.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8); } }
        else if ((b.wait -= dt) < 0) b.to = new THREE.Vector3(.7 + Math.random() * (W - 2.9), 0, 1.4 + Math.random() * 2.3);
      }
    },
    update({ wheel: items = [], names = [] }) { tv.setNames(names); const s = JSON.stringify(items.map((x) => [x.name, x.color, x.weight])); if (s === key) return; key = s; drawWheel(face.g, 128, items); face.tex.needsUpdate = true; },
  };
}
