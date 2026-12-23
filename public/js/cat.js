// A Bica, a gata do escritório: passeia, dorme nos tapetes e, quando alguém espera por ti, vai sentar-se ao pé dessa pessoa.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const V = (x, z) => new THREE.Vector3(x, 0, z);

export class Cat {
  constructor(scene, office) {
    this.office = office; this.path = []; this.mode = 'sit'; this.until = 0; this.t = 0; this.petUntil = 0; this.waiting = null; this.name = '';
    const g = this.group = new THREE.Group(); g.name = 'gata'; g.visible = false; scene.add(g);
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .85 });
    const fur = M('#d98a4b'), light = M('#f3dcc0'), dark = M('#a85f2b'), eye = new THREE.MeshBasicMaterial({ color: '#2b3a22' });
    const add = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    // corpo (gira à volta das ancas para se sentar)
    const body = this.body = new THREE.Group(); body.position.set(0, .2, -.1); g.add(body);
    const trunk = add(body, new THREE.CapsuleGeometry(.085, .2, 6, 12), fur, 0, 0, .12); trunk.rotation.x = Math.PI / 2;
    for (const z of [.04, .12, .2]) { const s = add(body, new THREE.TorusGeometry(.083, .009, 5, 14, Math.PI), dark, 0, .004, z); s.castShadow = false; }
    add(body, new THREE.SphereGeometry(.06, 10, 8), light, 0, -.02, .26);
    const head = this.head = new THREE.Group(); head.position.set(0, .1, .3); body.add(head);
    add(head, new THREE.SphereGeometry(.085, 14, 10), fur, 0, 0, 0); add(head, new THREE.SphereGeometry(.038, 10, 8), light, 0, -.025, .066);
    add(head, new THREE.SphereGeometry(.011, 6, 5), M('#c2485d'), 0, -.008, .1);
    this.eyes = [-1, 1].map((s) => add(head, new THREE.SphereGeometry(.013, 8, 6), eye, s * .035, .018, .075));
    for (const s of [-1, 1]) { const e = add(head, new THREE.ConeGeometry(.034, .07, 4), fur, s * .05, .085, -.005); e.rotation.z = -s * .25; }
    this.legs = [[-.05, .24], [.05, .24], [-.05, 0], [.05, 0]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, .18, z - .1); g.add(p); add(p, new THREE.CylinderGeometry(.022, .02, .18, 8), fur, 0, -.09, 0); add(p, new THREE.SphereGeometry(.026, 8, 6), light, 0, -.165, .01); return p; });
    this.tail = []; let parent = body; for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.position.set(0, i ? .085 : .04, i ? 0 : -.05); parent.add(p); add(p, new THREE.CapsuleGeometry(.018, .07, 4, 8), i === 3 ? light : fur, 0, .045, 0); this.tail.push(p); parent = p; }
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(.34, 8, 6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.hit.position.y = .2; g.add(this.hit);
    this.el = document.createElement('div'); this.el.className = 'cat-bubble';
    this.bubble = new CSS2DObject(this.el); this.bubble.position.set(0, .55, 0); this.bubble.center.set(.5, 1); this.bubble.visible = false; g.add(this.bubble);
  }

  // o escritório foi refeito: volta a um sítio que existe de certeza
  reset() {
    const m = this.office.main; if (!m) return;
    if (!this.placed) { this.placed = true; this.group.position.copy(V(m.xMax - 2.8, 3.6)); }
    this.path = []; this.mode = 'sit'; this.until = 0;
  }

  // sítios preferidos: tapete da sala de estar, janelas, frigorífico, biblioteca, planeamento e terraço
  pick() {
    const o = this.office, m = o.main, local = (id, x, z) => { const r = o.front[id]; return V(r.x0 + x, r.z0 + z); };
    const list = [
      [V(m.xMax - 2.8, 1.3), 'sleep'], [V(m.xMin + .6, m.zMin + 3.2), 'sit'], [V(m.xMax - 1.2, m.zMax - 1.7), 'sit'],
      [local('copa', 4.3, 1.5), 'sit'], [local('biblioteca', 3.6, 4.6), 'sleep'], [local('planeamento', 1.2, 4.6), 'sleep'],
      [local('terraco', 2.1, 3.7), o.day < .35 ? 'sit' : 'sleep'],
    ].filter(([p]) => p.distanceTo(this.group.position) > 1);
    return list[(Math.random() * list.length) | 0];
  }

  go(to, then) {
    const from = this.group.position.clone();
    this.path = this.office.route(from, to).filter((p, i, a) => i === a.length - 1 || p.distanceTo(i ? a[i - 1] : from) > .05);
    this.next = then; this.mode = 'walk';
  }

  // waiting = { id, name, pos } de quem espera uma autorização há mais tempo (ou null)
  setWaiting(w) {
    if (w?.id === this.waiting?.id && (!w || w.pos.distanceTo(this.waiting.pos) < .05)) { if (w) this.waiting.name = w.name; return; }
    this.waiting = w && { ...w, pos: w.pos.clone() };
    if (w) this.go(V(w.pos.x + .62, w.pos.z + .25), 'sit'); else this.until = 0;
  }

  // festinhas: devolve o projeto que precisa de ti, se for o caso
  pet() { this.petUntil = this.t + 3; return this.waiting?.id || null; }

  update(dt) {
    if (!this.group.visible || !this.placed) return;
    this.t += dt; const t = this.t, pos = this.group.position;
    if (this.mode === 'walk') {
      const next = this.path[0], d = next ? next.clone().sub(pos).setY(0) : null, L = d?.length() || 0, step = dt * (this.waiting ? 2.4 : 1.3);
      if (!next) { this.mode = this.next; this.until = t + 25 + Math.random() * 35; }
      else if (L <= step) { pos.copy(next); this.path.shift(); }
      else { pos.addScaledVector(d.normalize(), step); let a = Math.atan2(d.x, d.z) - this.group.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); this.group.rotation.y += a * Math.min(1, dt * 9); }
    } else if (!this.waiting && t > this.until && t > this.petUntil) this.go(...this.pick());

    const k = Math.min(1, dt * 6), to = (o, key, v) => { o[key] += (v - o[key]) * k; };
    const walk = this.mode === 'walk', sit = this.mode === 'sit', sleep = this.mode === 'sleep' && t > this.petUntil;
    to(this.body.rotation, 'x', sit ? -.75 : 0); to(this.body.position, 'y', sleep ? .09 : sit ? .12 : .2);
    to(this.head.rotation, 'x', sit ? .75 : sleep ? .5 : 0); to(this.head.rotation, 'y', walk || sleep ? 0 : Math.sin(t * .6) * .5);
    this.body.scale.y = sleep ? 1 + Math.sin(t * 1.8) * .04 : 1;
    this.legs.forEach((l, i) => { const back = i > 1; l.rotation.x = walk ? Math.sin(t * 13 + (i === 1 || i === 2 ? Math.PI : 0)) * .55 : 0; to(l.scale, 'y', sleep || (sit && back) ? .25 : 1); to(l.position, 'y', sleep || (sit && back) ? .06 : .18); });
    this.tail.forEach((p, i) => { p.rotation.x = sleep ? (i ? 0 : -1.5) : i ? .12 : -.7; p.rotation.z = sleep ? (i ? .55 : .4) : Math.sin(t * (this.waiting ? 5 : 1.8) - i * .6) * .22; });
    const shut = sleep || t < this.petUntil || t % 4 < .12; for (const e of this.eyes) e.scale.y = shut ? .15 : 1;
    const text = t < this.petUntil ? 'Prrr… ♥' : this.waiting && !walk ? `Miau! ${this.waiting.name} precisa de ti` : sleep && t % 6 < 3 ? 'zzz' : '';
    if (text !== this.text) { this.text = text; this.el.textContent = text; this.bubble.visible = !!text; }
  }
}
