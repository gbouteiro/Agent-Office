// Navio: quando um PR é fundido, lança-se um navio ao rio, com um contentor por commit. Apita, passa por baixo da ponte
// e a equipa livre vai para o terraço ver o fogo de artifício. A câmara acompanha; um clique ou uma tecla devolve-a.
import * as THREE from 'three';
import { canvasTex } from './kit.js';
import { shade, VALLEY } from './mundo.js';

const TIME = 32, SLIDE = 4.5, SAIL = 7.6, BRIDGE = 19.5, TERRACE = 26; // segundos: desliza, navega, terraço, telejornal
const BOX = ['#d9583b', '#2f7fa8', '#e0a83a', '#4f9a6a', '#8a6fb0', '#d7dde0'], MAX_BOX = 24;
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;

export class Ship {
  // ready(): se se pode começar agora; onStart(m), onNews(m), onHorn(), onFilm(on) e onEnd() tratam do resto da página
  constructor(world, office, hooks) { this.world = world; this.office = office; this.hooks = hooks; this.queue = []; this.now = null; this.filming = false; }
  add(merges) { this.queue.push(...merges); }

  build(m) {
    const w = this.world, g = this.group = new THREE.Group(), first = w.tinted.length, X = this.x0 = w.cx + 16, R = w.riverZ;
    const mesh = (p, geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(shade(geo), mat); o.position.set(x, y, z); p.add(o); return o; };
    const box = (p, a, b, c, mat, x, y, z) => mesh(p, new THREE.BoxGeometry(a, b, c), mat, x, y, z);
    const paint = w.mat(m.color, { side: THREE.DoubleSide }), white = w.mat('#f4efe4'), dark = w.mat('#2f3540'), wood = w.mat('#9a8a72'), red = w.mat('#a33a2c');
    // casco com a proa para -x; tudo abaixo dos 3,6 para caber por baixo da ponte
    const s = this.ship = new THREE.Group(); g.add(s);
    const deck = new THREE.Shape([[-7.6, 0], [-5, 1.45], [-3, 1.7], [6.6, 1.7], [7.1, 1.2], [7.1, -1.2], [6.6, -1.7], [-3, -1.7], [-5, -1.45]].map(([x, z]) => new THREE.Vector2(x, z)));
    const slab = (k, h) => new THREE.ExtrudeGeometry(deck, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(k, 1, k);
    mesh(s, slab(.95, .55), red, 0, -.5); mesh(s, slab(1, 1.35), paint, 0, .05); mesh(s, slab(1.015, .14), white, 0, 1.34);
    // nome pintado nos dois lados do casco
    const face = canvasTex(1600, 190), f = face.g; f.fillStyle = '#fbf6ee'; f.fillRect(0, 0, 1600, 190); f.fillStyle = '#1d1b19'; f.textBaseline = 'middle';
    f.font = '700 104px "Space Grotesk", sans-serif'; const tag = `PR #${m.number}`; f.fillText(tag, 40, 100); const tx = f.measureText(tag).width + 84; f.fillStyle = m.color; f.fillRect(tx - 28, 34, 8, 122); f.fillStyle = '#1d1b19';
    let size = 86, text = m.title || m.project; const font = () => { f.font = `600 ${size}px "Space Grotesk", sans-serif`; }; font(); while (size > 50 && f.measureText(text).width > 1560 - tx) { size -= 4; font(); } while (text.length > 2 && f.measureText(text).width > 1560 - tx) text = text.replace(/…$/, '').slice(0, -1).trimEnd() + '…'; f.fillText(text, tx, 102); face.tex.needsUpdate = true;
    this.face = face.tex; const pm = this.sign = new THREE.MeshBasicMaterial({ map: face.tex, toneMapped: false });
    for (const [z, ry] of [[1.73, 0], [-1.73, Math.PI]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.09), pm); o.position.set(1.8, .72, z); o.rotation.y = ry; s.add(o); }
    // ponte de comando, chaminé e contentores
    box(s, 1.7, 1.5, 2.6, white, 5.3, 2.2, 0); box(s, 1.75, .38, 2.7, dark, 5.27, 2.5, 0); box(s, 1.1, .3, 1.1, white, 5.4, 3.08, 0); mesh(s, new THREE.CylinderGeometry(.3, .34, .7, 12), paint, 5.7, 3.15, 0);
    const mats = BOX.map((c) => w.mat(c)), n = Math.min(MAX_BOX, Math.max(1, m.commits)); for (let i = 0; i < n; i++) box(s, 1.3, .7, 1.2, mats[(i * 5 + m.number) % 6], -3.6 + (i >> 1) % 6 * 1.42, 1.86 + Math.floor(i / 12) * .74, i % 2 ? .66 : -.66);
    // esteira
    this.foam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(.5, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); this.foam.position.set(5, 0, 0); s.add(this.foam);
    // rampa, postes e fita com laço
    const ramp = box(g, 17, .3, 10, wood, X, VALLEY + .12, R + 1); ramp.rotation.x = -.2;
    for (const x of [-4.5, 4.5]) { const o = box(g, .5, .24, 10, dark, X + x, VALLEY + .36, R + 1); o.rotation.x = -.2; }
    for (const x of [-8.6, 8.6]) box(g, .22, 3.2, .22, white, X + x, VALLEY + 1.5, R - .6);
    this.ribbon = [-1, 1].map((k) => { const p = new THREE.Group(); p.position.set(X + k * 8.6, VALLEY + 2.4, R - .6); box(p, 8.6, .32, .05, paint, -k * 4.3, 0, 0); g.add(p); return p; });
    this.bow = new THREE.Group(); this.bow.position.set(X, VALLEY + 2.4, R - .7); g.add(this.bow); for (const k of [-1, 1]) { const o = mesh(this.bow, new THREE.TorusGeometry(.34, .12, 8, 16), paint, k * .4, .1, 0); o.scale.y = .7; }
    this.owned = w.tinted.slice(first); w.applyTint(); w.group.add(g);
  }

  start(m, camera, still) {
    this.now = m; this.t = 0; this.last = -1; this.horned = 0; this.boom = 0; this.splash = this.told = false; this.build(m); this.place(0);
    this.room = this.office.front.terraco; this.filming = !still; if (this.filming) { this.back = camera.position.clone(); this.hooks.onFilm(true); }
    this.hooks.onStart(m);
  }
  // devolve a câmara; o navio segue viagem
  cut(camera) { if (!this.filming) return; this.filming = false; camera.position.copy(this.back); this.hooks.onFilm(false); }
  end(camera) {
    this.cut(camera); const w = this.world; w.group.remove(this.group); this.group.traverse((o) => o.geometry?.dispose()); this.foam.material.dispose(); this.sign.dispose(); this.face.dispose();
    for (const o of this.owned) o.m.dispose(); w.tinted = w.tinted.filter((o) => !this.owned.includes(o)); this.group = null; this.now = null; this.hooks.onEnd();
  }

  // posição do navio no instante t: rampa, mergulho de lado e viagem até passar a ponte
  at(t) {
    const R = this.world.riverZ, u = clamp((t - SLIDE) / 2.4, 0, 1) ** 2, s = Math.max(0, t - SAIL);
    return V(this.x0 - 6.2 * s * s / (s + 1.6), VALLEY + .1 + 1.55 * (1 - Math.min(1, u * 1.7)), R + 2.4 - u * 8.4 - smooth(s, 0, 8) * 17);
  }
  place(t) {
    const p = this.at(t), q = this.at(t + .1), s = Math.max(0, t - SAIL), wet = clamp((t - SLIDE - 1.8) / .5, 0, 1), roll = wet * Math.exp(-(t - SLIDE - 1.8) * .55), o = this.ship;
    o.position.copy(p); o.position.y += wet * (Math.sin(t * 1.6) * .05 - Math.sin((t - SLIDE - 1.8) * 3.2) * .5 * roll);
    o.rotation.set(-.2 * (1 - wet) + Math.sin((t - SLIDE) * 3.4) * .2 * roll, clamp(Math.atan2(q.z - p.z, p.x - q.x) * Math.min(1, s / 3), -.5, .5), 0);
    const v = p.distanceTo(q) * 10 * Math.min(1, s); this.foam.scale.set(3 + v * 1.8, 1, 3 + v * .12); this.foam.position.y = VALLEY + .1 - o.position.y; this.foam.material.opacity = Math.min(.4, v * .06);
    const cut = clamp((t - SLIDE - .25) / 1.1, 0, 1); this.bow.visible = !cut; this.ribbon.forEach((r, i) => { r.rotation.y = (i ? -1 : 1) * cut * 1.5; r.rotation.z = (i ? 1 : -1) * cut ** 2 * .45; });
  }

  // foguetes sobre o rio; no plano do terraço, maiores e à vista por cima das paredes
  firework() {
    // de dia só cores fortes, que se vejam contra o céu claro; dois anéis por foguete
    const w = this.world, r = this.room, far = this.t > BRIDGE, C = w.day < .5 ? ['#ffe08a', '#ff8f6b', '#8fd3ff', '#ffffff'] : ['#d92f45', '#7a3fc0', '#e8692c', '#1f7fb8'], c = C[Math.floor(Math.random() * 4)], j = (n) => (Math.random() - .5) * n;
    const at = far ? V((r.x0 + r.x1) / 2 + j(44), VALLEY + 28 + j(12), w.riverZ - 20 + j(10)) : this.ship.position.clone().add(V(j(22), 12 + j(6), -4 + j(8))), k = far ? 3.4 : 1.4;
    w.burst(at, c, 0, k); w.burst(at, this.now.color, .12, k * .55);
  }

  tick(dt, camera) {
    if (!this.now) { if (this.queue.length && this.hooks.ready()) this.start(this.queue.shift(), camera, matchMedia('(prefers-reduced-motion: reduce)').matches); return; }
    const t = this.t += dt; if (t >= TIME) return this.end(camera);
    this.place(t);
    if (!this.splash && t > SLIDE + 1.8) { this.splash = true; for (const x of [-5, 0, 5]) this.world.burst(V(this.x0 + x, VALLEY + .6, this.world.riverZ - 5.5), '#ffffff', 0, .8); }
    if (this.horned < 2 && t > [SAIL, SAIL + 6.5][this.horned]) { this.horned++; this.hooks.onHorn(); }
    if (!this.told && t > TERRACE - 1.5) { this.told = true; this.hooks.onNews(this.now); }
    if (t > SAIL + 1 && t > this.boom) { this.boom = t + (t > BRIDGE ? .35 : .7); this.firework(); }
    if (this.filming) this.film(camera, t);
  }

  film(camera, t) {
    const w = this.world, R = w.riverZ, shot = (pos, look) => { camera.position.copy(pos); camera.lookAt(look); };
    if (t < BRIDGE) { // da outra margem: a rampa, depois ao lado do navio, até ele passar a ponte
      const p = this.ship.position, k = smooth(t, SAIL - 1, SAIL + 4), a = V(this.x0 - 7 + t * .35, VALLEY + 6.5, R - 25), b = V(Math.max(p.x - 9, w.cx - 19), VALLEY + 6.8, R - 43);
      shot(a.lerp(b, k), V(this.x0, VALLEY + 1.8, R).lerp(p.clone().setY(VALLEY + 2.6), smooth(t, SLIDE, SLIDE + 2.5)));
    } else if (t < TERRACE) { // do terraço, atrás de quem acena
      const r = this.room, x = (r.x0 + r.x1) / 2, u = t - BRIDGE; shot(V(x + 1.6 - u * .25, 4.6, r.z1 + 7.5), V(x, 3.1, r.z0));
    } else { const s = this.office.square, x = (s.x0 + s.x1) / 2; shot(V(x + .3, 4.4, s.z0 + 10 - (t - TERRACE) * .3), V(x, 3, s.z0 + 1.2)); } // e na Pombo TV
  }
}
