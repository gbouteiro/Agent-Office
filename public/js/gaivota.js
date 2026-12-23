// Gaivota: de vez em quando pousa no escritório, olha em volta e vai-se embora. Se houver piza, leva uma fatia. Clicar assusta-a.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Gull {
  constructor(scene, office, pizza) {
    this.office = office; this.pizza = pizza; this.state = 'away'; this.wait = 45; this.t = 0;
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }), white = M('#fbfbf8'), grey = M('#9aa7b8'), black = M('#2b2f38'), beak = M('#f3a43b');
    const g = this.group = new THREE.Group(); g.visible = false; g.scale.setScalar(1.25); scene.add(g);
    const add = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    add(g, new THREE.SphereGeometry(.13, 12, 9).scale(.8, .8, 1.5), white, 0, .22, 0); add(g, new THREE.ConeGeometry(.08, .2, 6).rotateX(-Math.PI / 2).scale(1, .4, 1), white, 0, .24, -.25);
    this.legs = new THREE.Group(); g.add(this.legs); for (const s of [-1, 1]) { add(this.legs, new THREE.CylinderGeometry(.01, .01, .14, 5), beak, s * .045, .07, 0); add(this.legs, new THREE.BoxGeometry(.05, .01, .07), beak, s * .045, .005, .02); }
    const h = this.head = new THREE.Group(); h.position.set(0, .32, .15); g.add(h); add(h, new THREE.SphereGeometry(.075, 12, 9), white, 0, .04, 0); add(h, new THREE.ConeGeometry(.024, .12, 6).rotateX(Math.PI / 2), beak, 0, .03, .12); for (const s of [-1, 1]) add(h, new THREE.SphereGeometry(.013, 6, 5), black, s * .055, .06, .045);
    this.slice = add(h, new THREE.ConeGeometry(.09, .2, 3).rotateX(Math.PI / 2).scale(1, .2, 1), M('#f0c04c'), 0, .02, .22); this.slice.visible = false;
    this.wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * .08, .27, 0); g.add(w); add(w, new THREE.BoxGeometry(.42, .02, .2), grey, s * .21, 0, 0); add(w, new THREE.BoxGeometry(.2, .018, .13), black, s * .5, 0, -.02); return { w, s }; });
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(.4), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.y = .2; g.add(this.hit);
  }
  // onde pode pousar: em cima das paredes do fundo e do ecrã gigante; ou junto à piza
  perch() {
    const m = this.office.main, q = this.office.square, thief = this.pizza.state === 'here';
    if (thief) return { at: this.pizza.box.getWorldPosition(V(0, 0, 0)).add(V(.42, 0, .1)).setY(0), face: -Math.PI / 2, thief };
    const all = [{ at: V(m.xMin + 3 + Math.random() * (m.xMax - m.xMin - 5), 3.1, m.zMin - .07), face: 0 }, { at: V(m.xMin - .07, 3.1, m.zMin + 2 + Math.random() * 5), face: Math.PI / 2 }];
    if (q) all.push({ at: V((q.x0 + q.x1) / 2 + (Math.random() - .5) * 3, 4.68, q.z0 + .6), face: 0 });
    return all[Math.floor(Math.random() * all.length)];
  }
  come() {
    if (this.state !== 'away' || !this.office.main) return false;
    this.goal = this.perch(); const a = Math.random() * Math.PI * 2; this.from = this.goal.at.clone().add(V(Math.cos(a) * 34, 15, -Math.abs(Math.sin(a)) * 34)); this.state = 'in'; this.t = 0; this.group.visible = true; this.slice.visible = false; return true;
  }
  // devolve true se ela estava pousada e fugiu
  scare() { if (this.state !== 'perch') return false; this.leave(); return true; }
  leave() { this.from = this.group.position.clone(); const a = Math.random() * Math.PI; this.to = this.from.clone().add(V(Math.cos(a) * 38, 18, -Math.sin(a) * 38)); this.state = 'out'; this.t = 0; }
  fly(a, b, u, dt) {
    const p = this.group.position, old = p.clone(); p.lerpVectors(a, b, u); p.y -= Math.sin(u * Math.PI) * 1.5 * (this.state === 'out' ? 0 : 1);
    const dx = p.x - old.x, dz = p.z - old.z; if (Math.hypot(dx, dz) > .001) this.group.rotation.y = Math.atan2(dx, dz);
    const flap = Math.sin(this.t * 13) * .6 + .1; for (const { w, s } of this.wings) { w.rotation.set(0, 0, s * flap); w.scale.x = 1; } this.legs.visible = false; this.head.rotation.set(0, 0, 0);
  }
  update(dt) {
    this.t += dt; const t = this.t, g = this.group;
    if (this.state === 'away') { if ((this.wait -= dt) < 0) this.come(); return; }
    if (this.state === 'in') {
      const u = Math.min(1, t / 6); this.fly(this.from, this.goal.at, 1 - (1 - u) ** 2, dt);
      if (u === 1) { this.state = 'perch'; this.t = 0; this.stay = this.goal.thief ? 5 : 25 + Math.random() * 20; g.rotation.y = this.goal.face; this.legs.visible = true; for (const { w, s } of this.wings) { w.rotation.set(0, s * 1.35, -s * .25); w.scale.x = .62; } }
    } else if (this.state === 'perch') {
      this.head.rotation.y = Math.sin(t * .9) * Math.sin(t * .37) * 1.3; const peck = this.goal.thief ? (t > 3.6 ? 1 : 0) : Math.max(0, Math.sin(t * 1.1) - .93) * 14; this.head.rotation.x = peck * .8; g.position.y = this.goal.at.y;
      if (t > this.stay) { if (this.goal.thief && this.pizza.state === 'here') { this.slice.visible = true; this.pizza.stolen(); } this.leave(); }
    } else { const u = Math.min(1, t / 5); this.fly(this.from, this.to, u * u * .6 + u * .4, dt); if (u === 1) { this.state = 'away'; g.visible = false; this.wait = 120 + Math.random() * 180; } }
  }
}
