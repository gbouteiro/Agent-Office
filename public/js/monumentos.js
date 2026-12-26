// O que mexe nos três monumentos com função: o cata-vento e a luz do farol (por onde começo), a porta do castelo (a guarda) e, na igreja, o sino e as velas (o confessionário).
// Os edifícios parados estão em cidade.js; o feixe do farol em ceu.js, que lê daqui para onde apontar (`bearing`).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Builder, VALLEY } from './cidade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = (v, goal, k) => v + (goal - v) * Math.min(1, k);
const STONE = '#dcc9a0', PALE = '#e4d3ad', LIME = '#f7f2e6', DARK = '#2b2622', GOLD = '#f3b52e', BRONZE = '#b8862f';
const still = matchMedia('(prefers-reduced-motion: reduce)');
const GATE = 2.25, RING_S = 2.7, CANDLES = 8; // quanto a grade sobe; duração de uma badalada; velas à porta da igreja

export class Monumentos {
  constructor(world) {
    this.w = world; this.goal = null; this.waiting = 0; this.confessed = 0; this.swing = 0; this.shut = 0; this.hits = []; this.t = 0;
    const tag = (color) => { const el = document.createElement('div'); el.className = 'city-tag'; el.style.setProperty('--tc', color); el.innerHTML = '<b></b><span></span>'; const o = new CSS2DObject(el); world.group.add(o); return o; };
    this.tags = { farol: tag(GOLD), guarda: tag(STONE), igreja: tag(BRONZE) };
    const glow = (color) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.glow(), color, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending })); s.renderOrder = 4; s.visible = false; world.group.add(s); return s; };
    this.halo = glow('#ffd58a'); this.lampada = glow('#ffc65c'); this.set({});
  }

  // morre com o terreno, como o resto da paisagem
  layout(land, lit) {
    const w = this.w, f = w.farol, c = w.castelo, s = w.igreja, add = (B, parent, m = lit) => { const o = new THREE.Mesh(B.build(), m); parent.add(o); return o; };
    const group = (parent, x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
    // farol: cata-vento dourado por cima da lâmpada; a seta mostra a direção mesmo de dia
    let B = new Builder(); B.box(.1, 2.2, .1, '#59606e'); B.geo(new THREE.SphereGeometry(.17, 8, 6), GOLD, 0, 2.2, 0); add(B, group(land, f.x, f.y + 9.9, f.z));
    B = new Builder(); B.box(3, .13, .13, GOLD); B.geo(new THREE.ConeGeometry(.36, .9, 6).rotateZ(-Math.PI / 2), GOLD, 1.8, .06, 0); B.box(.75, .8, .07, GOLD, -1.45, -.33, 0); this.vane = group(land, f.x, f.y + 11.75, f.z); add(B, this.vane);
    // castelo: porta virada ao miradouro, com a grade por trás da verga
    const gate = group(group(land, c.x, c.y, c.z, c.ry), 2.96, 0, 4.2, .446);
    B = new Builder(); for (const k of [-1, 1]) B.box(.65, 4.7, 1.5, PALE, k * .98, -.7, 0); B.box(1.31, 2, .5, PALE, 0, 2, .5); B.box(1.31, 4.7, .7, DARK, 0, -.7, -.05); B.box(2.85, .16, 1.7, STONE, 0, 4, 0);
    for (const x of [-1.15, -.4, .4, 1.15]) for (const z of [-.7, .7]) B.box(.36, .36, .26, STONE, x, 4.16, z); B.box(.09, 3.6, .09, '#6b4a33', 0, 4.1, 0); add(B, gate);
    B = new Builder(); for (let i = 0; i < 6; i++) B.box(.09, 2.3, .09, '#8d96a3', -.55 + i * .22, 0, 0); for (const y of [.35, 1, 1.65]) B.box(1.3, .1, .07, '#8d96a3', 0, y, 0); this.grade = group(gate, 0, GATE - .55, .42); add(B, this.grade);
    // só aparece com alguém à espera, por isso pode ser telha
    B = new Builder(); B.box(2.1, 1.15, .06, '#c2431c', 1.09); this.flag = group(gate, 0, 6.5, 0); add(B, this.flag, w.mat('#ffffff', {}, .62));
    // igreja: sineira por cima do frontão, com o sino pendurado pelo cimo
    const front = group(land, s.x, s.y, s.z, s.ry);
    B = new Builder(); B.box(2.7, 1, .7, LIME, 0, 4.5, 3.7); for (const k of [-1, 1]) B.box(.34, 2.4, .6, LIME, k * 1.16, 5.5, 3.7); B.box(3, .24, .8, '#e9e1d0', 0, 7.9, 3.7); B.geo(new THREE.ConeGeometry(1.7, .8, 4).rotateY(Math.PI / 4).scale(1, 1, .3), LIME, 0, 8.5, 3.7); B.box(.09, .8, .09, '#59606e', 0, 8.8, 3.7); B.box(.42, .09, .09, '#59606e', 0, 9.25, 3.7); add(B, front);
    B = new Builder(); B.box(1.9, .12, .12, '#6b4a33', 0, -.08); B.geo(new THREE.LatheGeometry([[.02, 0], [.24, -.04], [.31, -.3], [.36, -.8], [.5, -1.12], [.62, -1.24]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 14), BRONZE, 0, -.1); B.geo(new THREE.CylinderGeometry(.6, .6, .04, 14), '#5b431c', 0, -1.28); B.geo(new THREE.SphereGeometry(.13, 8, 6), '#4a3a2a', 0, -1.4); this.bell = group(front, 0, 7.75, 3.7); add(B, this.bell);
    // velas à porta, uma por confissão até CANDLES: cera (escurece à noite com o resto) e chama
    const rows = (geo, m) => { const o = new THREE.InstancedMesh(geo, m, CANDLES), M = new THREE.Matrix4(); for (let i = 0; i < CANDLES; i++) { const k = i >> 1, h = 1 + ((i * 5) % 4) * .16; o.setMatrixAt(i, M.makeScale(1, h, 1).setPosition((i % 2 ? 1 : -1) * (.85 + k * .27), 0, 4.75 + (k % 2) * .22)); } o.count = 0; o.frustumCulled = false; front.add(o); return o; };
    B = new Builder(); B.geo(new THREE.CylinderGeometry(.075, .085, .42, 7), '#fff3d6', 0, .21); B.geo(new THREE.CylinderGeometry(.12, .12, .04, 8), GOLD, 0, .02); this.wax = rows(B.build(), lit);
    this.flameM?.dispose(); this.flames = rows(new THREE.SphereGeometry(.075, 7, 6).scale(1, 2, 1).translate(0, .57, 0), this.flameM = new THREE.MeshBasicMaterial({ color: '#ffa632', toneMapped: false }));
    front.updateWorldMatrix(true, false); this.lampada.position.set(0, 1, 5.1).applyMatrix4(front.matrixWorld);
    // onde se clica e o nome por cima
    const box = (id, p, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z).translate(0, y / 2, 0), new THREE.MeshBasicMaterial({ visible: false })); o.position.set(p.x, p.y, p.z); o.userData.monument = id; land.add(o); return o; };
    for (const h of this.hits) h.material.dispose(); this.hits = [box('farol', f, 6, 13, 8), box('guarda', c, 14, 7.5, 12), box('igreja', s, 8, 11, 10)];
    this.tags.farol.position.set(f.x, f.y + 14.4, f.z); this.tags.guarda.position.set(c.x, c.y + 9.4, c.z); this.tags.igreja.position.set(s.x, s.y + 12.4, s.z);
  }

  // goal: { id, name } sugerido; waiting: quantos esperam por ti; confessed: confissões por absolver
  set({ goal = null, waiting = 0, confessed = 0 }) {
    const t = (o, name, sub) => { const [b, s] = o.element.children; if (b.textContent !== name) b.textContent = name; if (s.textContent !== sub) s.textContent = sub; };
    this.goal = goal; this.waiting = waiting; this.confessed = confessed;
    t(this.tags.farol, 'Farol', goal ? `começa por ${goal.name}` : 'por onde começo?');
    t(this.tags.guarda, 'Castelo', waiting ? `${waiting} à tua espera` : 'a guarda');
    t(this.tags.igreja, 'Igreja', confessed ? `${confessed} por verificar` : 'o confessionário');
  }
  ring() { this.swing = RING_S; }

  // direção (à volta de y) do farol para o edifício sugerido; null se não houver
  get bearing() { const t = this.goal && this.w.towers.get(this.goal.id), f = this.w.farol; return t && f ? Math.atan2(f.z - t.pos.z, t.pos.x - f.x) : null; }
  viewOf(id) {
    const w = this.w, p = { farol: w.farol, guarda: w.castelo, igreja: w.igreja }[id]; if (!p) return null;
    const [up, x, y, z] = { farol: [8.5, 21, 9, -20], guarda: [3, 14, 4.5, 15], igreja: [6, -9, 6, 24] }[id], target = V(p.x, p.y + up, p.z); return { target, pos: target.clone().add(V(x, y, z)) };
  }

  tick(dt) {
    if (!this.vane) return; const calm = still.matches, t = (this.t += dt), to = this.bearing;
    // sem sugestão, o cata-vento segue o vento
    const want = to ?? .5 + Math.sin(t * .13) * .8, d = Math.atan2(Math.sin(want - this.vane.rotation.y), Math.cos(want - this.vane.rotation.y)); this.vane.rotation.y += d * Math.min(1, dt * 1.4) + (calm ? 0 : Math.sin(t * 1.1) * .0006);
    // de noite, o edifício apontado apanha a luz enquanto o feixe lá está
    const T = this.goal && this.w.towers.get(this.goal.id), on = T ? this.w.ceu.held * (1 - Math.min(1, this.w.day * 2)) : 0; this.halo.visible = on > .02;
    if (this.halo.visible) { this.halo.position.set(T.pos.x, T.pos.y + T.H * .8, T.pos.z); this.halo.scale.setScalar(8 + T.H * .7); this.halo.material.opacity = on * .75; }
    this.shut = ease(this.shut, this.waiting ? 1 : 0, dt * 2.2); this.grade.position.y = -.55 + (1 - this.shut) * GATE; this.flag.visible = this.waiting > 0; this.flag.rotation.y = calm ? 0 : Math.sin(t * 1.6) * .28;
    this.swing = Math.max(0, this.swing - dt); const k = Math.min(1, this.swing / 2.5); this.bell.rotation.z = calm ? 0 : Math.sin((RING_S - this.swing) * Math.PI / 1.35) * .42 * k;
    const n = Math.min(CANDLES, this.confessed); this.wax.count = this.flames.count = n; this.lampada.visible = n > 0; this.lampada.scale.setScalar(3 + n * .45); this.lampada.material.opacity = (.16 + n * .05) * (1.25 - Math.min(1, this.w.day)) * (calm ? 1 : 1 + Math.sin(t * 7) * .05 + Math.sin(t * 11.3) * .04);
  }
}
