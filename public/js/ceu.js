// O que está no céu e o que ele deixa no rio: sol, lua, estrelas, o brilho na água, as luzes das pontes refletidas,
// o foco da torre, balões de ar quente e um bando de andorinhas. É só enfeite.
import * as THREE from 'three';
import { canvasTex, rng } from './kit.js';
import { VALLEY, GEO } from './cidade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FAR = 300, clamp = THREE.MathUtils.clamp;
// posição de um astro que nasce à direita, passa por cima do rio e se põe por trás da ponte (u de 0 a 1)
const arc = (u, high) => { const a = Math.PI * (.3 + u * .42), e = Math.sin(Math.PI * u) * high - .02; return V(Math.cos(a) * Math.cos(e), Math.sin(e), -Math.sin(a) * Math.cos(e)); };

function glitterTex() { // tracinhos de luz, mais densos ao centro
  const c = canvasTex(128, 512), r = rng(5); c.g.clearRect(0, 0, 128, 512);
  for (let i = 0; i < 420; i++) { const x = 64 + (r() + r() + r() - 1.5) * 62, l = 5 + r() * 20, k = 1 - Math.abs(x - 64) / 66; c.g.fillStyle = `rgba(255,255,255,${Math.max(0, k) * (.35 + r() * .65)})`; c.g.fillRect(x - l / 2, r() * 510, l, 1.5 + r() * 1.5); }
  c.tex.wrapT = THREE.RepeatWrapping; return c.tex;
}
function streakTex() { // risco de luz que se desfaz para os lados e para o fim
  const c = canvasTex(32, 128); c.g.clearRect(0, 0, 32, 128);
  for (let y = 0; y < 128; y += 3) { const k = 1 - y / 128, w = 8 + (y * 7 % 5) * 3; c.g.fillStyle = `rgba(255,255,255,${k * k * .9})`; c.g.fillRect(16 - w / 2 + (y * 5 % 7) - 3, y, w, 2); }
  return c.tex;
}
function moonTex() {
  const c = canvasTex(128, 128), g = c.g; g.clearRect(0, 0, 128, 128); g.fillStyle = '#fdf6df'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.fillStyle = 'rgba(190,186,170,.55)'; for (const [x, y, r] of [[44, 46, 14], [78, 38, 9], [70, 78, 17], [36, 82, 8], [92, 66, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return c.tex;
}
const light = (o) => ({ transparent: true, depthWrite: false, fog: false, toneMapped: false, ...o });

export class Ceu {
  constructor(w) {
    this.w = w; this.clear = 1; this.stars = 0; const add = (o, order) => { o.renderOrder = order; o.frustumCulled = false; w.group.add(o); return o; };
    const sprite = (map, color, s, order, o) => { const m = add(new THREE.Sprite(new THREE.SpriteMaterial(light({ map, color, ...o }))), order); m.scale.setScalar(s); return m; };
    this.halo = sprite(w.glow(), '#ffd9a0', 190, -9); this.sun = sprite(w.glow(), '#fff6dd', 44, -8); this.moonHalo = sprite(w.glow(), '#9fb4e6', 80, -9); this.moon = sprite(moonTex(), '#ffffff', 17, -8);
    // estrelas: mais juntas perto do horizonte do que lá em cima, para se verem da cidade
    const r = rng(41), p = [], size = 1500; for (let i = 0; i < size; i++) { const a = r() * 6.2832, e = .04 + r() ** 1.4 * 1.45; p.push(Math.cos(a) * Math.cos(e) * FAR, Math.sin(e) * FAR, Math.sin(a) * Math.cos(e) * FAR); }
    this.sky = add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial(light({ color: '#ffffff', size: 4, sizeAttenuation: false, map: w.glow() }))), -9);
    this.glitTex = glitterTex(); this.streak = streakTex(); this._m = new THREE.Object3D();
  }

  // o que depende do terreno (morre com ele: a geometria e as instâncias são libertadas em World.layout)
  layout(land, base, lights) {
    const w = this.w, y = VALLEY - .33; for (const m of this.own || []) m.dispose(); this.own = [];
    const mat = (o) => { const m = new THREE.MeshBasicMaterial(light({ blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o })); this.own.push(m); return m; };
    // caminho de luz do sol ou da lua; roda para apontar sempre a quem está a ver
    this.glit = new THREE.Mesh(new THREE.PlaneGeometry(26, 45).rotateX(-Math.PI / 2), mat({ map: this.glitTex })); this.glit.position.set(w.cx, y, w.riverZ - 23); land.add(this.glit);
    // reflexos: as luzes da ponte e as da outra margem
    const spots = lights.filter((p) => p.z < w.riverZ - 1 && p.z > w.riverZ - 45).map((p) => [p.x, p.z, 1]), r = rng(9); for (let i = 0; i < 46; i++) spots.push([w.cx - 108 + i * 4.7 + r() * 2, w.riverZ - 45.5, .7 + r() * .7]);
    this.refl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 7).rotateX(-Math.PI / 2).translate(0, 0, 3.5), mat({ map: this.streak, color: '#ffc777' }), spots.length);
    spots.forEach(([x, z, s], i) => { this._m.position.set(x, y + .02, z); this._m.rotation.set(0, 0, 0); this._m.scale.set(1, 1, s); this._m.updateMatrix(); this.refl.setMatrixAt(i, this._m.matrix); }); this.refl.frustumCulled = false; land.add(this.refl);
    // foco no alto da torre do rio
    const f = w.farol; this.lamp = new THREE.Group(); this.lamp.position.set(f.x, f.y + 9.9, f.z); land.add(this.lamp);
    const cone = mat({ color: '#ffe9b0' }); for (const s of [0, Math.PI]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(2.4, .12, 26, 10, 1, true).translate(0, 13, 0).rotateZ(-Math.PI / 2), cone); o.rotation.y = s; this.lamp.add(o); } this.cone = cone;
    // balões: dão a volta à cidade muito devagar, sempre para lá do escritório
    this.balloons = [['#3f69b8', '#f7f2e6', '#f6bd36'], ['#d5573f', '#f6bd36', '#3f69b8'], ['#5f9f86', '#f7f2e6', '#d5573f']].map((c, i) => { const o = new THREE.Mesh(GEO.balao(...c), base); o.scale.setScalar(1.25); land.add(o); return { o, a: .3 + i * .27, up: 0 }; });
    // andorinhas: duas asas que batem, em círculos por cima do castelo
    const wing = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .18, 0, 0, -.16, s * .62, 0, -.22], 3)); return g; };
    this.birds = [-1, 1].map((s) => { const o = new THREE.InstancedMesh(wing(s), new THREE.MeshBasicMaterial({ color: '#39424f', side: THREE.DoubleSide }), 18); this.own.push(o.material); o.frustumCulled = false; land.add(o); return { o, s }; });
  }

  // stars: 0 a 1, conforme a hora; grey: quanto o tempo tapa o céu
  setHour(stars, grey) { this.stars = stars; this.clear = Math.max(0, 1 - grey * 1.25); }

  tick(dt, t, camera) {
    const w = this.w, h = w.hour ?? 12, c = this.clear, day = w.day, at = camera.position;
    const su = (h - 6) / 14.6, sun = arc(su, .62), mu = ((h - 18.5 + 24) % 24) / 12, moon = arc(mu, .14), sunOn = su > -.02 && su < 1.02, moonOn = mu < 1;
    const low = clamp(1 - sun.y * 2.2, 0, 1); // perto do horizonte o sol fica laranja e o halo cresce
    for (const [o, d, on] of [[this.sun, sun, sunOn], [this.halo, sun, sunOn], [this.moon, moon, moonOn], [this.moonHalo, moon, moonOn]]) { o.visible = on; o.position.copy(at).addScaledVector(d, FAR); }
    this.sun.material.opacity = c; this.sun.material.color.set('#fff6dd').lerp(this._o ||= new THREE.Color('#ffb066'), low * .8); this.halo.material.opacity = c * (.25 + low * .5); this.halo.material.color.set('#ffe6b8').lerp(this._h ||= new THREE.Color('#ff8f5a'), low);
    const dark = 1 - Math.min(1, day * 1.6); this.moon.material.opacity = c * dark; this.moonHalo.material.opacity = c * dark * .45;
    this.sky.position.copy(at); this.sky.visible = this.stars * c > .03; this.sky.material.opacity = this.stars * c * (.82 + .1 * Math.sin(t * 1.7));

    // o brilho na água segue quem está a ver: fica na linha entre a câmara e o astro
    const night = !sunOn || day < .06, d = night ? moon : sun, zc = w.riverZ - 23, seen = (night ? moonOn : sunOn) && d.z < -.12 && at.z > zc + 5;
    this.glit.visible = seen && c > .05; if (this.glit.visible) { const k = clamp(d.x / -d.z, -2.2, 2.2); this.glit.position.x = at.x + k * (at.z - zc); this.glit.rotation.y = -Math.atan(k); this.glit.material.color.set(night ? '#b9ccf5' : '#fff0c8').lerp(this._o, night ? 0 : low * .8); this.glit.material.opacity = c * (night ? .75 * dark : .3 + low * .6); this.glitTex.offset.y = t * .012; }
    const lampsOn = 1 - Math.min(1, day * 2); this.refl.visible = this.lamp.visible = lampsOn > .02; this.refl.material.opacity = lampsOn * (.55 + .1 * Math.sin(t * 2.1)); this.cone.opacity = lampsOn * .13; this.lamp.rotation.y = t * .35;

    // balões: só voam de dia e com bom tempo; quando muda, descem para trás das casas
    const fly = day > .35 && w.wet < .1 && w.mist < .2;
    this.balloons.forEach((b, i) => { b.up = clamp(b.up + (fly ? dt : -dt) / 14, 0, 1); b.o.visible = b.up > 0; const p = w.around(Math.PI * (b.a + Math.sin(t * .011 + i * 2) * .1), 33 + i * 7); b.o.position.set(p.x, VALLEY - 7 + THREE.MathUtils.smoothstep(b.up, 0, 1) * (16 + i * 3.4) + Math.sin(t * .3 + i * 2) * .5, p.z); b.o.rotation.y = t * .05 + i; });
    const out = day > .25 && w.wet < .3, m = this._m, cx = w.cx - 63, cz = w.cz - 14;
    for (const { o, s } of this.birds) { o.visible = out; if (!out) continue; for (let i = 0; i < 18; i++) { const a = t * .32 + i * .19 + Math.sin(i * 7) * .3, r = 11 + Math.sin(i * 3.1 + t * .2) * 3.5; m.position.set(cx + Math.cos(a) * r, VALLEY + 17 + Math.sin(a * 2 + i) * 1.6, cz + Math.sin(a) * r); m.rotation.set(0, -a, s * Math.sin(t * 9 + i * 1.3) * .55, 'YXZ'); m.scale.setScalar(1); m.updateMatrix(); o.setMatrixAt(i, m.matrix); } o.instanceMatrix.needsUpdate = true; }
  }
}
