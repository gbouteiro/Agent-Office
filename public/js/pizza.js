// Estafeta: ao fim de muito tempo seguido a pedir coisas ao Claude, chega uma piza à receção para lembrar uma pausa.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { store } from './ui.js';

export const EVERY = 90 * 60_000; // uma piza por cada 90 minutos seguidos
const GRASS = -.53, STAY = 10 * 60; // segundos até a caixa desaparecer sozinha
export const lasted = (ms) => { const m = Math.floor(ms / 60_000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };

export class Pizza {
  constructor(scene, office) {
    this.office = office; this.state = 'off'; this.t = 0; const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
    const add = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const red = M('#d8432f'), dark = M('#24262b'), skin = M('#e0a77f'), box = M('#e9d3a8'), white = M('#f7f1e4');
    // motorizada (a frente é +z)
    const g = this.bike = new THREE.Group(); g.visible = false; scene.add(g); this.wheels = [-.42, .46].map((z) => add(g, new THREE.TorusGeometry(.16, .055, 8, 18).rotateY(Math.PI / 2), dark, 0, .2, z));
    add(g, B(.24, .1, .62), red, 0, .3, 0); add(g, B(.26, .3, .46), red, 0, .46, -.32); add(g, B(.24, .08, .5), dark, 0, .64, -.28); const shield = add(g, B(.34, .62, .08), red, 0, .56, .34); shield.rotation.x = -.25; add(g, B(.5, .04, .04), dark, 0, .92, .28); add(g, new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), 0, .78, .4);
    add(g, B(.46, .4, .42), red, 0, .9, -.62); add(g, B(.47, .1, .43), white, 0, .92, -.62);
    // estafeta
    add(g, new THREE.CapsuleGeometry(.15, .3, 6, 12), M('#2f5fa8'), 0, .98, -.18); for (const s of [-1, 1]) { const a = add(g, new THREE.CapsuleGeometry(.045, .34, 4, 8), M('#2f5fa8'), s * .19, 1.02, .06); a.rotation.x = 1.15; const l = add(g, new THREE.CapsuleGeometry(.06, .3, 4, 8), dark, s * .11, .6, .02); l.rotation.x = .9; }
    add(g, new THREE.SphereGeometry(.15, 14, 10), skin, 0, 1.4, -.16); add(g, new THREE.SphereGeometry(.185, 16, 10, 0, 7, 0, 1.75), red, 0, 1.43, -.17); add(g, B(.24, .1, .03), M('#20303c', { roughness: .2 }), 0, 1.4, .01);
    // caixa de piza, num caixote
    const p = this.box = new THREE.Group(); p.visible = false; scene.add(p); add(p, B(.5, .04, .5), box, 0, .02, 0); this.lid = new THREE.Group(); this.lid.position.set(0, .05, -.25); add(this.lid, B(.5, .03, .5), white, 0, 0, .25); p.add(this.lid);
    add(p, new THREE.CylinderGeometry(.21, .21, .025, 24), M('#d9973f'), 0, .05, 0); add(p, new THREE.CylinderGeometry(.18, .18, .03, 24), M('#f0c04c'), 0, .053, 0); for (let i = 0; i < 6; i++) add(p, new THREE.CylinderGeometry(.03, .03, .034, 10), M('#b8322a'), Math.cos(i * 1.05) * .11, .054, Math.sin(i * 1.05) * .11);
    this.steam = Array.from({ length: 4 }, (_, i) => { const o = add(p, new THREE.SphereGeometry(.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .4, depthWrite: false }), 0, 0, 0); o.castShadow = false; o.userData.o = i / 4; return o; });
    this.crate = add(scene, B(.56, .5, .56), M('#a5753f'), 0, .25, 0); this.crate.visible = false;
    const el = this.el = document.createElement('button'); el.type = 'button'; el.className = 'pizza-tag'; el.addEventListener('pointerdown', (e) => e.stopPropagation()); el.addEventListener('click', () => this.eat()); this.tag = new CSS2DObject(el); this.tag.position.set(0, .75, 0); this.tag.center.set(.5, 1); this.tag.visible = false; p.add(this.tag);
  }
  // marathon = { since } enquanto dura; true quando sai uma entrega nova
  check(marathon, now = Date.now()) {
    if (!marathon) { if (this.state === 'here') this.eat(); return false; }
    const n = Math.floor((now - marathon.since) / EVERY), key = `${marathon.since}#${n}`; if (n < 1 || this.state !== 'off' || store.get('pizza', '') === key) return false;
    store.set('pizza', key); return this.order(lasted(now - marathon.since));
  }
  order(time) {
    const r = this.office.frontRoom('rececao'); if (!r || this.state !== 'off') return false; const e = r.entranceOut, b = this.office.bounds;
    this.stop = new THREE.Vector3(b.xMin - .75, GRASS, e.z + 1.6); this.far = new THREE.Vector3(b.xMin - 6.2, -6, e.z + 1.6); this.put = new THREE.Vector3(e.x + .1, 0, e.z + 1.25);
    this.el.textContent = time ? `🍕 ${time} seguidos. Come uma fatia e estica as pernas.` : '🍕 Piza para a mesa do canto!'; this.state = 'in'; this.t = 0; this.bike.visible = true; return true;
  }
  stolen() { this.el.textContent = '🍕 A gaivota levou uma fatia! Come o resto antes que ela volte.'; }
  eat() { this.box.visible = this.crate.visible = this.tag.visible = false; if (this.state === 'here') this.state = 'off'; }
  // sobe a encosta até à relva e segue até à porta
  ride(u) { const p = this.bike.position; p.lerpVectors(this.far, this.stop, u); p.y = Math.min(GRASS, -6 + u * 7.6); this.bike.rotation.x = p.y < GRASS - .01 ? -.6 : 0; }
  update(dt) {
    if (this.state === 'off') return; this.t += dt; const t = this.t, g = this.bike;
    if (this.state === 'in') { const u = Math.min(1, t / 3.2), e = 1 - (1 - u) ** 2; g.rotation.set(0, Math.PI / 2, 0, 'YXZ'); this.ride(e); for (const w of this.wheels) w.rotation.x += dt * 14 * (1 - u); if (u === 1) { this.state = 'drop'; this.t = 0; this.box.visible = this.crate.visible = true; this.crate.position.copy(this.put).setY(.25); } }
    else if (this.state === 'drop') { const u = Math.min(1, t / 1.1); this.box.position.lerpVectors(g.position.clone().setY(g.position.y + 1), this.put.clone().setY(.5), u); this.box.position.y += Math.sin(u * Math.PI) * 1.1; this.box.rotation.y = (1 - u) * 6; this.lid.rotation.x = 0; if (u === 1) { this.state = 'out'; this.t = 0; this.tag.visible = true; } }
    else if (this.state === 'out') { const turn = Math.min(1, Math.max(0, (t - .8) / 1)), u = Math.min(1, Math.max(0, (t - 1.8) / 2.8)); g.rotation.set(0, Math.PI / 2 + Math.PI * turn, 0, 'YXZ'); this.ride(1 - u * u); if (g.rotation.x) g.rotation.x *= -1; for (const w of this.wheels) w.rotation.x += dt * 14 * u; if (u === 1) { g.visible = false; this.state = this.box.visible ? 'here' : 'off'; this.t = 0; } }
    else if (t > STAY) this.eat();
    if (this.tag.visible) { this.lid.rotation.x += (-1.9 - this.lid.rotation.x) * Math.min(1, dt * 4); for (const s of this.steam) { const u = (performance.now() / 2600 + s.userData.o) % 1; s.position.set(Math.sin(u * 7 + s.userData.o * 9) * .05, .1 + u * .5, 0); s.material.opacity = .4 * (1 - u); s.scale.setScalar(.6 + u); } }
  }
}
