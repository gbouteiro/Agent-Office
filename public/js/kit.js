// Ajudas para construir salas em coordenadas locais (usadas por rooms.js, planeamento.js e terraco.js)
import * as THREE from 'three';
import { pace } from './fluidez.js';
import { piece } from './assets.js';

// aleatório previsível (as estantes ficam sempre iguais)
export function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export function canvasTex(w, h) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const tex = pace(new THREE.CanvasTexture(canvas)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { canvas, g: canvas.getContext('2d'), tex };
}

export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// muitos objetos iguais numa só chamada de desenho; `at` = posições (Vector3), rot = Euler comum opcional
export function instances(parent, geo, mat, at, rot = new THREE.Euler()) {
  const o = new THREE.InstancedMesh(geo, mat, at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(rot), one = new THREE.Vector3(1, 1, 1);
  at.forEach((p, i) => o.setMatrixAt(i, m.compose(p, q, one)));
  parent.add(o); return o;
}

// ajuda a construir uma sala em coordenadas locais
export class Kit {
  constructor(office, r, group) {
    this.office = office; this.r = r; this.group = group;
    this.W = r.x1 - r.x0; this.D = r.z1 - r.z0;
  }
  mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .8, ...o }); }
  add(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.group.add(o); return o; }
  mesh(geo, m, x, y, z, ry = 0) {
    const o = new THREE.Mesh(geo, m.isMaterial ? m : this.mat(m));
    o.castShadow = o.receiveShadow = true; return this.add(o, x, y, z, ry);
  }
  box(w, h, d, m, x, y, z, ry = 0) { return this.mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry); }
  cyl(rt, rb, h, m, x, y, z, seg = 16) { return this.mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z); }
  ball(rad, m, x, y, z, seg = 16) { return this.mesh(new THREE.SphereGeometry(rad, seg, Math.max(8, seg * .7 | 0)), m, x, y, z); }
  piece(name, x, z, ry = 0, y = 0) { return this.add(piece(name), x, y, z, ry); }
  world(x, z, y = 0) { return new THREE.Vector3(this.r.x0 + x, y, this.r.z0 + z); }
  // lugar para um trabalhador (por omissão: de pé, forçado pela sala)
  spot(x, z, face, extra = {}) { return { pos: this.world(x, z, extra.y || 0), face, mode: 'stand', force: true, ...extra }; }
  light(color, intensity, dist, x, y, z) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); l.userData.base = intensity;
    this.group.add(l); this.office.lights.push(l); return l;
  }
  // ecrã/quadro com textura de canvas (não é afetado pela luz)
  screen(w, h, cw, ch, x, y, z, ry = 0) {
    const c = canvasTex(cw, ch);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: c.tex, toneMapped: false }));
    this.add(m, x, y, z, ry); return { ...c, mesh: m };
  }
  floor(draw, size, tile) {
    const c = canvasTex(size, size); draw(c.g, size);
    c.tex.wrapS = c.tex.wrapT = THREE.RepeatWrapping; c.tex.repeat.set(this.W / tile, this.D / tile);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D), new THREE.MeshStandardMaterial({ map: c.tex, roughness: .85 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.add(m, this.W / 2, .003, this.D / 2);
  }
}
