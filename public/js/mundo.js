// O mundo lá fora: o escritório fica num miradouro e, em baixo, há uma cidade em que cada edifício alto é um projeto.
// Altura = horas de trabalho; janelas acesas = tarefas feitas; grua = a trabalhar; bandeira = concluído;
// farol laranja = precisa de ti; fumo = erro por resolver. O tempo (tempo.js) desenha-se aqui.
// Tudo com materiais "Basic" e sombreado nos vértices: as luzes do escritório não custam nada à cidade.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { canvasTex, rng } from './kit.js';
import { skyAt, daylight } from './office.js';

export const VALLEY = -10;
const FLOOR = .55;
const WALLS = ['#f6efe2', '#f3dcae', '#efc7b6', '#cfe0e6', '#f8f4ec', '#e9d3c0', '#dfe6d2'], ROOFS = ['#c8643c', '#b95832', '#d27a4c', '#a94f30'];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// sombreado fixo por orientação da face (luz a vir da direita e da frente)
export function shade(geo, k = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
  const n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const v = k * Math.min(1, .72 + Math.max(0, n.getY(i)) * .24 + n.getX(i) * .1 + n.getZ(i) * .14); c.set([v, v, v], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

// horas de trabalho de um projeto (o servidor dá-as para o Claude Code; para chats, estima-se pelas tarefas)
export function hoursOf(p) {
  if (p.activeMinutes) return p.activeMinutes / 60;
  if (p.source === 'chat') return p.progress.total * .4;
  return (p.timeline || []).reduce((n, [a, b]) => n + Math.max(0, b - a), 0) / 3600_000;
}
const floorsOf = (p) => Math.max(2, Math.min(15, 2 + Math.round(Math.sqrt(hoursOf(p)) * 1.7)));

export class World {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.tinted = []; this.towers = new Map(); this.bursts = []; this.t = 0; this.weather = 'limpo'; this.cloud = 0; this.wet = 0; this.mist = 0; this.bow = 0;
    this.on = true; this.day = 1; this.hits = [];
    this.fog = new THREE.Color(); this.tint = new THREE.Color('#ffffff');
    const sky = this.sky = canvasTex(8, 256);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(330, 24, 16), new THREE.MeshBasicMaterial({ map: sky.tex, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.dome.renderOrder = -10; this.group.add(this.dome);
  }
  mat(color, o = {}) { const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, ...o }); this.tinted.push({ m, base: new THREE.Color(color) }); return m; }

  // refaz o terreno à medida do escritório (chamado quando a sala é reconstruída)
  layout(bounds, door) {
    const key = JSON.stringify([bounds.xMin, bounds.xMax, bounds.zMin, bounds.zMax].map((v) => Math.round(v * 10)));
    if (key === this.key) return; this.key = key;
    if (this.land) { this.group.remove(this.land); this.land.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    for (const id of [...this.towers.keys()]) this.dropTower(id);
    for (const { m } of this.tinted) m.dispose(); this.tinted = [];
    const land = this.land = new THREE.Group(); this.group.add(land);
    const cx = this.cx = (bounds.xMin + bounds.xMax) / 2, cz = this.cz = (bounds.zMin + bounds.zMax) / 2;
    this.b = bounds; this.hx = (bounds.xMax - bounds.xMin) / 2 + 2.4; this.hz = (bounds.zMax - bounds.zMin) / 2 + 2.4;
    const rand = rng(77), dummy = new THREE.Object3D();

    // chão da cidade e rio
    const flat = (w, d, color, x, y, z) => { const o = new THREE.Mesh(shade(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)), this.mat(color)); o.position.set(x, y, z); land.add(o); return o; };
    const riverZ = this.riverZ = cz - this.hz - 46;
    flat(700, 700, '#a9a58a', cx, VALLEY, cz);
    this.river = flat(700, 46, '#5f9fc0', cx, VALLEY + .04, riverZ - 23);

    // colina do miradouro: relva em cima, encosta até ao vale
    const N = 96, pos = [], col = [], grass = new THREE.Color('#8fae62'), slope = new THREE.Color('#7d9a58'), rock = new THREE.Color('#b9a888');
    const ring = (d, y) => Array.from({ length: N }, (_, i) => { const p = this.around(i / N * Math.PI * 2, d); return V(p.x, y, p.z); });
    const top = ring(0, -.53), mid = ring(3.5, -4.2), low = ring(9, VALLEY);
    const tri = (a, b, c, k) => { for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(k.r, k.g, k.b); } };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, l = .82 + .18 * Math.cos(i / N * Math.PI * 2 - 1);
      tri(V(cx, -.53, cz), top[j], top[i], grass);
      const k1 = rock.clone().lerp(slope, .55 + .3 * rand()).multiplyScalar(l), k2 = slope.clone().multiplyScalar(l * (.92 + rand() * .1));
      tri(top[i], top[j], mid[j], k1); tri(top[i], mid[j], mid[i], k1); tri(mid[i], mid[j], low[j], k2); tri(mid[i], low[j], low[i], k2);
    }
    const hill = new THREE.BufferGeometry(); hill.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hill.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    land.add(new THREE.Mesh(hill, this.mat('#ffffff', { side: THREE.DoubleSide })));

    // avenida à volta da colina, onde anda o elétrico
    this.ringD = 13;
    const road = [], a0 = this.ringPath(this.ringD - 1), a1 = this.ringPath(this.ringD + 1);
    for (let i = 0; i < a0.length - 1; i++) road.push(a0[i], a1[i + 1], a1[i], a0[i], a0[i + 1], a1[i + 1]);
    const rg = new THREE.BufferGeometry().setFromPoints(road);
    const roadM = new THREE.Mesh(shade(rg), this.mat('#8b8780', { side: THREE.DoubleSide })); roadM.position.y = VALLEY + .03; land.add(roadM);

    // casario: ruas à volta da colina, com avenidas a cortar
    const spots = [];
    for (let j = 0; j < 12; j++) {
      const d = 21 + j * 5, per = this.perimeter(d), n = Math.floor(per / 3.1);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, p = this.around(a, d);
        if (rand() < .14 || Math.abs(((a / (Math.PI / 5)) % 1) - .5) > .5 - 1.5 / (per / 10) || p.z < riverZ + 4) continue;
        spots.push({ x: p.x, z: p.z, ry: p.ry, w: 1.9 + rand() * .9, d: 2 + rand() * 1.1, h: 1.5 + rand() * 2.4 + (rand() < .08 ? 2 : 0) });
      }
    }
    // paredes com janelas (de noite, uma segunda camada só com as janelas acesas)
    const win = (lit) => {
      const c = canvasTex(64, 64), g = c.g;
      if (!lit) { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); }
      for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) if (!lit || (x + y * 2) % 3 !== 1) { g.fillStyle = lit ? '#ffd98a' : '#66727c'; g.fillRect(9 + x * 19, 12 + y * 27, 8, 13); }
      return c.tex;
    };
    const box = shade(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)), cone = shade(new THREE.ConeGeometry(.76, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0));
    const inst = (geo, m, set, colors) => {
      const o = new THREE.InstancedMesh(geo, m, spots.length), c = new THREE.Color();
      spots.forEach((s, i) => { dummy.position.set(s.x, VALLEY, s.z); dummy.rotation.y = s.ry; set(s); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix); if (colors) o.setColorAt(i, c.set(colors[Math.floor(rand() * colors.length)])); });
      o.frustumCulled = false; land.add(o); return o;
    };
    inst(box, this.mat('#ffffff', { map: win(false) }), (s) => dummy.scale.set(s.w, s.h, s.d), WALLS);
    inst(cone, this.mat('#ffffff'), (s) => { dummy.position.y = VALLEY + s.h; dummy.scale.set(s.w * 1.02, .8, s.d * 1.02); }, ROOFS);
    this.nightWin = new THREE.MeshBasicMaterial({ map: win(true), transparent: true, depthWrite: false });
    this.nightHouses = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), this.nightWin, (s) => dummy.scale.set(s.w * 1.02, s.h, s.d * 1.02));

    // árvores na encosta
    const trees = []; for (let i = 0; i < 120; i++) { const a = rand() * 6.283, u = rand(), p = this.around(a, 3.8 + u * 7); trees.push(V(p.x, -4.2 - (u * 7 + .3) / 5.5 * 5.8, p.z)); }
    const tm = new THREE.InstancedMesh(shade(new THREE.IcosahedronGeometry(.6, 0).translate(0, .7, 0)), this.mat('#5f8a4c'), trees.length);
    trees.forEach((p, i) => { p.y = Math.max(VALLEY, p.y); dummy.position.copy(p); dummy.rotation.y = i; dummy.scale.setScalar(.8 + (i % 5) * .16); dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix); });
    land.add(tm);

    // ponte vermelha sobre o rio e colinas do outro lado
    const red = this.mat('#c2412d'), bridge = new THREE.Group(); bridge.position.set(cx - 34, VALLEY, riverZ - 23); land.add(bridge);
    const bar = (w, h, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(shade(new THREE.BoxGeometry(w, h, d)), red); o.position.set(x, y, z); o.rotation.x = rx; bridge.add(o); };
    bar(2, .35, 62, 0, 4, 0);
    for (const z of [-13, 13]) { for (const x of [-1.1, 1.1]) bar(.45, 13, .6, x, 6.5, z); for (const y of [7.5, 12.6]) bar(2.6, .4, .5, 0, y, z); }
    for (const x of [-1.1, 1.1]) {
      const c = new THREE.CatmullRomCurve3([V(x, 4.2, -31), V(x, 12.6, -13), V(x, 5.2, 0), V(x, 12.6, 13), V(x, 4.2, 31)]);
      bridge.add(new THREE.Mesh(shade(new THREE.TubeGeometry(c, 40, .1, 4)), red));
    }
    const far = this.mat('#7f9a78');
    for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(shade(new THREE.SphereGeometry(1, 14, 8)), far); m.position.set(cx - 150 + i * 30, VALLEY - 2, riverZ - 62 - (i % 3) * 9); m.scale.set(28, 9 + (i * 7) % 8, 16); land.add(m); }

    // funicular: sobe da avenida até à porta da receção
    const yel = this.mat('#efb52f'), zDoor = door ? door.z : cz, xTop = bounds.xMin - 1.2, xBot = cx - this.hx - 11.5;
    const A = V(xBot, VALLEY + .1, zDoor), B = V(xTop, -.4, zDoor), len = A.distanceTo(B), ang = Math.atan2(B.y - A.y, B.x - A.x);
    this.funi = { A, B, car: new THREE.Group() };
    for (const dz of [-.35, .35]) { const o = new THREE.Mesh(shade(new THREE.BoxGeometry(len, .1, .1)), this.mat('#5b5650')); o.position.copy(A).lerp(B, .5); o.position.z += dz; o.position.y += .6; o.rotation.z = ang; land.add(o); }
    for (let i = 0; i <= 6; i++) { const p = A.clone().lerp(B, i / 6), g = this.groundAt(p), h = Math.max(.1, p.y + .6 - g); const o = new THREE.Mesh(shade(new THREE.BoxGeometry(.2, h, .9)), this.mat('#9a8f7f')); o.position.set(p.x, g + h / 2, p.z); land.add(o); }
    this.tramCar(this.funi.car, yel, 1.7); land.add(this.funi.car);
    this.tram = new THREE.Group(); this.tramCar(this.tram, yel, 2.6); land.add(this.tram);
    this.path = this.ringPath(this.ringD);

    // candeeiros da avenida
    const lp = this.ringPath(this.ringD + 1.4, 64).map((p) => V(p.x, VALLEY + 1.3, p.z));
    this.lamps = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lp), new THREE.PointsMaterial({ color: '#ffd37a', size: .9, transparent: true, opacity: .95, depthWrite: false, map: this.glow() })); land.add(this.lamps);
    this.makeWeather(land, rand);
    this.applyTint();
  }

  glow() {
    if (this._glow) return this._glow;
    const c = canvasTex(64, 64), g = c.g.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.g.fillStyle = g; c.g.fillRect(0, 0, 64, 64); return (this._glow = c.tex);
  }
  tramCar(g, m, L) {
    const add = (w, h, d, mm, y) => { const o = new THREE.Mesh(shade(new THREE.BoxGeometry(w, h, d)), mm); o.position.y = y; g.add(o); };
    add(L, .55, .9, m, .5); add(L * .94, .42, .84, this.mat('#e9f3f5'), .95); add(L, .14, .95, m, 1.22); add(L * .8, .2, .7, this.mat('#4a4540'), .15);
  }

  // contorno arredondado do miradouro, `d` unidades para fora; a = 0 é a direita, PI/2 é o fundo
  around(a, d) {
    const c = Math.cos(a), s = -Math.sin(a), n = 5, k = 1 / (Math.abs(c) ** n + Math.abs(s) ** n) ** (1 / n), r = Math.max(0, 1 - d / 60);
    // quanto mais longe, mais redondo
    const kk = k * r + (1 - r), hx = this.hx + d, hz = this.hz + d;
    return { x: this.cx + c * kk * hx, z: this.cz + s * kk * hz, ry: Math.atan2(c / hx, s / hz) };
  }
  perimeter(d) { let n = 0, q = null; for (let i = 0; i <= 40; i++) { const p = this.around(i / 40 * Math.PI * 2, d); if (q) n += Math.hypot(p.x - q.x, p.z - q.z); q = p; } return n; }
  ringPath(d, n = 120) { return Array.from({ length: n + 1 }, (_, i) => { const p = this.around(i / n * Math.PI * 2, d); return V(p.x, 0, p.z); }); }
  groundAt(p) { // altura da encosta à esquerda (para os pilares do funicular)
    const d = this.cx - this.hx - p.x; return d <= 0 ? -.53 : d < 3.5 ? -.53 - d / 3.5 * 3.67 : d < 9 ? -4.2 - (d - 3.5) / 5.5 * 5.8 : VALLEY;
  }

  // -------------------------------------------------------------- edifícios
  // projects = já visíveis; colors = id -> cor de destaque
  update(projects, colors) {
    if (!this.land) return;
    const list = [...projects].sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const id of [...this.towers.keys()]) if (!list.some((p) => p.id === id)) this.dropTower(id);
    list.forEach((p, i) => {
      // do lado direito, pelo fundo, até ao lado esquerdo: o que se vê da câmara habitual
      const a = Math.PI * (.12 + 1.02 * (list.length > 1 ? i / (list.length - 1) : .5)), at = this.around(a, 16.8 + (list.length > 18 && i % 2 ? 6 : 0));
      const look = { f: floorsOf(p), pct: p.progress.pct, color: colors.get(p.id), stale: !!p.stale };
      const key = JSON.stringify([look, Math.round(at.x * 10), Math.round(at.z * 10)]);
      let t = this.towers.get(p.id);
      if (!t || t.key !== key) { const grow = t ? 1 : 0; this.dropTower(p.id); t = this.makeTower(p, look, at); t.key = key; t.grow = grow; this.towers.set(p.id, t); }
      const err = p.lastError || p.stuck?.kind === 'error';
      t.crane.visible = p.status === 'working'; t.flag.visible = p.status === 'done'; t.beam.visible = p.attention === 'permission'; t.smoke.visible = !!err;
      const h = hoursOf(p); t.tag.innerHTML = '<b></b><span></span>'; t.tag.querySelector('b').textContent = p.displayName;
      t.tag.querySelector('span').textContent = `${h < 1 ? '< 1 h' : Math.round(h) + ' h'}${p.progress.total ? ` · ${p.progress.done}/${p.progress.total}` : ''}`;
    });
    this.hits = [...this.towers.values()].map((t) => t.hit); this.applyTint();
  }
  makeTower(p, { f, pct, color, stale }, at) {
    const g = new THREE.Group(), H = f * FLOOR, W = 2.7, cols = 5; g.position.set(at.x, VALLEY, at.z); g.rotation.y = at.ry; this.group.add(g);
    const own = [], M = (c, o) => { const m = this.mat(c, o); own.push(m); return m; };
    const wall = new THREE.Color(color).lerp(new THREE.Color('#f4eee2'), .45); if (stale) wall.lerp(new THREE.Color('#8a9a78'), .6);
    // janelas: as acesas são a percentagem de tarefas feitas, espalhadas sempre da mesma maneira
    const base = canvasTex(cols * 16, f * 16), lit = canvasTex(cols * 16, f * 16), r = rng(parseInt(p.id.replace(/\D/g, '').slice(0, 6) || '7', 10) + 11);
    base.g.fillStyle = '#fff'; base.g.fillRect(0, 0, cols * 16, f * 16);
    const cells = Array.from({ length: cols * f }, (_, i) => [r(), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), on = new Set(cells.slice(0, Math.round(cells.length * pct / 100)));
    for (let i = 0; i < cols * f; i++) { const x = (i % cols) * 16 + 3, y = Math.floor(i / cols) * 16 + 3; base.g.fillStyle = '#55616c'; base.g.fillRect(x, y, 10, 10); if (on.has(i)) { lit.g.fillStyle = '#ffd673'; lit.g.fillRect(x, y, 10, 10); } }
    for (const c of [base, lit]) { c.tex.magFilter = THREE.NearestFilter; c.tex.needsUpdate = true; }
    const body = new THREE.Group(); g.add(body);
    const box = new THREE.BoxGeometry(W, H, W).translate(0, H / 2, 0), roof = M(wall.clone().multiplyScalar(.86));
    const side = M(wall, { map: base.tex }), walls = new THREE.Mesh(shade(box), side); body.add(walls);
    const litM = new THREE.MeshBasicMaterial({ map: lit.tex, transparent: true, depthWrite: false }); own.push(litM);
    const sides = new THREE.CylinderGeometry(W / Math.SQRT2 * 1.012, W / Math.SQRT2 * 1.012, H, 4, 1, true).rotateY(Math.PI / 4).translate(0, H / 2, 0);
    const uv = sides.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); lit.tex.wrapS = THREE.RepeatWrapping;
    body.add(new THREE.Mesh(sides, litM));
    const part = (w, h, d, m, x, y, z, parent = body) => { const o = new THREE.Mesh(shade(new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); parent.add(o); return o; };
    part(W + .3, .22, W + .3, roof, 0, H + .1, 0); part(W + .5, .3, W + .5, M('#b7ab97'), 0, .15, 0);
    if (stale) for (let i = 0; i < 6; i++) part(.5 + r() * .5, .5 + r() * H * .4, .1, M('#6f8f52'), (r() - .5) * W * .8, r() * H * .5 + .4, W / 2 + .04);
    // grua em cima, a rodar enquanto se trabalha
    const crane = new THREE.Group(), boom = new THREE.Group(), y = M('#f0b429'); crane.position.set(.6, H + .2, .6); boom.position.y = 2.1; part(.16, 2.2, .16, y, 0, 1.1, 0, crane); part(2.6, .13, .13, y, .7, 0, 0, boom); part(.4, .32, .3, M('#5b5650'), -.6, -.08, 0, boom); part(.03, 1, .03, M('#3d3530'), 1.7, -.5, 0, boom); part(.3, .22, .3, M('#c8643c'), 1.7, -1.05, 0, boom);
    crane.add(boom); body.add(crane);
    const flag = new THREE.Group(); flag.position.set(0, H + .2, 0); part(.07, 1.7, .07, M('#e8e2d6'), 0, .85, 0, flag); part(.9, .5, .04, M('#4f7fd1'), .48, 1.4, 0, flag); body.add(flag);
    // farol: vê-se do escritório
    const beamM = new THREE.MeshBasicMaterial({ color: '#ff8a3c', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, fog: false }); own.push(beamM);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, .35, 22, 12, 1, true).translate(0, 11, 0), beamM); beam.position.y = H; body.add(beam);
    const smoke = new THREE.Group(), sm = new THREE.SpriteMaterial({ map: this.glow(), color: '#6b5f5a', transparent: true, opacity: .75, depthWrite: false }); own.push(sm);
    for (let i = 0; i < 5; i++) smoke.add(new THREE.Sprite(sm)); smoke.position.y = H; body.add(smoke);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(W + .8, H + 2, W + .8).translate(0, H / 2 + 1, 0), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.project = p.id; g.add(hit); own.push(hit.material);
    const tag = document.createElement('div'); tag.className = 'city-tag'; tag.style.setProperty('--tc', color);
    const label = new CSS2DObject(tag); label.position.y = H + 2.6; g.add(label);
    return { g, body, boom, crane, flag, beam, beamM, smoke, hit, tag, H, own, tex: [base.tex, lit.tex], grow: 0, pos: V(at.x, VALLEY, at.z), out: V(at.x - this.cx, 0, at.z - this.cz).normalize() };
  }
  dropTower(id) {
    const t = this.towers.get(id); if (!t) return;
    t.tag.remove(); this.group.remove(t.g); t.g.traverse((o) => o.geometry && !o.isSprite && o.geometry.dispose()); for (const m of t.own) m.dispose(); for (const x of t.tex) x.dispose();
    this.tinted = this.tinted.filter((x) => !t.own.includes(x.m)); this.towers.delete(id);
  }
  // de onde ver um edifício: do lado de fora, com o miradouro por trás
  viewOf(id) { const t = this.towers.get(id); if (!t) return null; const target = V(t.pos.x, VALLEY + t.H * .7, t.pos.z); return { target, pos: target.clone().addScaledVector(t.out, 17).add(V(5, 9, 0)) }; }

  // ------------------------------------------------------------------ tempo
  makeWeather(land, rand) {
    // nuvens em redor (nunca por cima do escritório)
    const puffs = []; for (let i = 0; i < 16; i++) { const p = this.around(Math.PI * (.05 + i / 16 * 1.2), 20 + rand() * 26), y = 3 + rand() * 5; for (let k = 0; k < 6; k++) puffs.push([p.x + (k - 2.5) * 1.9, y + rand() * 1.1, p.z + (rand() - .5) * 2.4, 1.5 + rand() * 1.5]); }
    this.cloudM = this.mat('#ffffff', { transparent: true, opacity: 0, depthWrite: false });
    this.clouds = new THREE.InstancedMesh(shade(new THREE.IcosahedronGeometry(1, 1), 1.04), this.cloudM, puffs.length); const d = new THREE.Object3D();
    puffs.forEach(([x, y, z, s], i) => { d.position.set(x, y, z); d.scale.set(s * 1.2, s * .75, s); d.updateMatrix(); this.clouds.setMatrixAt(i, d.matrix); }); this.clouds.frustumCulled = false; land.add(this.clouds);
    // chuva à volta do escritório: traços que caem e recomeçam em cima
    const n = this.rainN = 900, arr = this.rainArr = new Float32Array(n * 6), b = this.b;
    for (let i = 0; i < n; i++) {
      let x, z; do { x = this.cx + (rand() - .5) * (this.hx * 2 + 60); z = this.cz + (rand() - .5) * (this.hz * 2 + 60); } while (x > b.xMin - 1 && x < b.xMax + 1 && z > b.zMin - 1 && z < b.zMax + 1);
      const y = VALLEY + rand() * 26; arr.set([x, y, z, x + .06, y + .9, z], i * 6);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    this.rainM = new THREE.LineBasicMaterial({ color: '#cfe2f2', transparent: true, opacity: 0, depthWrite: false }); this.rain = new THREE.LineSegments(geo, this.rainM); this.rain.frustumCulled = false; land.add(this.rain);
    // arco-íris sobre o rio
    this.bowG = new THREE.Group(); this.bowG.position.set(this.cx - 8, VALLEY, this.riverZ - 10); land.add(this.bowG);
    this.bowM = ['#e0503f', '#ee9a3a', '#f3d84c', '#62b56a', '#4f86d1', '#8a5cc2'].map((c, i) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, fog: false }); this.bowG.add(new THREE.Mesh(new THREE.TorusGeometry(38 - i * 1.1, .56, 5, 48, Math.PI), m)); return m; });
  }
  setWeather(w) { this.weather = w; }
  // hora do dia: céu, cor do ar e das casas
  setHour(hour) { this.hour = hour; this.day = daylight(hour); this.applyTint(); }
  applyTint() {
    const s = skyAt(this.hour ?? 12), grey = new THREE.Color(this.day > .4 ? '#a9b3ba' : '#2b3040'), k = Math.min(1, this.wet * .8 + this.mist * .75 + this.cloud * .25), mix = (c) => new THREE.Color(c).lerp(grey, k);
    const g = this.sky.g, gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + mix(s.top).getHexString()); gr.addColorStop(.36, '#' + mix(s.mid).getHexString()); gr.addColorStop(.52, '#' + mix(s.low).getHexString()); gr.addColorStop(1, '#' + mix(s.low).getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256); this.sky.tex.needsUpdate = true;
    this.fog.copy(mix(s.low));
    // de noite azulado, ao nascer e pôr do sol quente, de dia branco
    const warm = Math.max(0, 1 - Math.abs(this.day - .45) / .45);
    this.tint.set('#46517c').lerp(new THREE.Color('#ffffff'), this.day).lerp(new THREE.Color('#ffc79a'), warm * .45).multiplyScalar(1 - .28 * this.wet - .1 * this.cloud);
    for (const { m, base } of this.tinted) m.color.copy(base).multiply(this.tint);
    if (this.nightHouses) { this.nightHouses.visible = this.day < .5; this.nightWin.opacity = 1 - this.day * 2; this.lamps.visible = this.day < .5; }
  }

  // foguetes por cima do edifício quando acaba uma tarefa
  celebrate(id, color) {
    const t = this.towers.get(id); if (!t || !this.on) return;
    for (let k = 0; k < 3; k++) this.burst(V(t.pos.x + (k - 1) * 2.2, VALLEY + t.H + 6 + k * 1.6, t.pos.z), k === 1 ? '#ffe08a' : color, k * .45);
  }
  // um foguete: rebenta em `at` daqui a `wait` segundos, `k` vezes maior do que o normal
  burst(at, color, wait = 0, k = 1) {
    const n = 60, geo = new THREE.BufferGeometry(), vel = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < n; i++) vel.push(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar((2.6 + Math.random() * 1.6) * k));
    const o = new THREE.Points(geo, new THREE.PointsMaterial({ color, toneMapped: false, size: (this.day < .5 ? .55 : .95) * k, map: this.glow(), transparent: true, depthWrite: false, blending: this.day < .5 ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); o.frustumCulled = false; o.visible = false; this.group.add(o);
    this.bursts.push({ o, vel, at, t: -wait });
  }

  tick(dt, camera) {
    this.group.visible = this.on; if (!this.on || !this.land) return;
    this.t += dt; const t = this.t, w = this.weather, to = (v, goal, s = .5) => (Math.abs(goal - v) < .004 ? goal : v + (goal - v) * Math.min(1, dt * s));
    const before = [this.wet, this.mist, this.cloud].map((v) => Math.round(v * 40)).join();
    this.wet = to(this.wet, w === 'chuva' ? .7 : w === 'trovoada' ? 1 : 0); this.mist = to(this.mist, w === 'nevoeiro' ? 1 : 0); this.cloud = to(this.cloud, w === 'limpo' ? .12 : w === 'arcoiris' ? .3 : 1); this.bow = to(this.bow, w === 'arcoiris' ? 1 : 0, .4);
    if ([this.wet, this.mist, this.cloud].map((v) => Math.round(v * 40)).join() !== before) this.applyTint();
    this.dome.position.copy(camera.position);
    this.cloudM.opacity = .15 + this.cloud * .7; this.clouds.position.x = Math.sin(t * .02) * 7;
    this.rain.visible = this.wet > .02; this.rainM.opacity = this.wet * .55;
    if (this.rain.visible) { const a = this.rainArr, fall = dt * 19; for (let i = 0; i < this.rainN; i++) { let y = a[i * 6 + 1] - fall; if (y < VALLEY) y += 26; a[i * 6 + 1] = y; a[i * 6 + 4] = y + .9; } this.rain.geometry.attributes.position.needsUpdate = true; }
    this.bowG.visible = this.bow > .01; for (const m of this.bowM) m.opacity = this.bow * .42;
    for (const T of this.towers.values()) {
      if (T.grow < 1) { T.grow = Math.min(1, T.grow + dt * .7); T.body.scale.y = Math.max(.01, 1 - (1 - T.grow) ** 3); }
      T.boom.rotation.y = Math.sin(t * .25 + T.pos.x) * 1.6; T.flag.rotation.y = Math.sin(t * 1.3 + T.pos.x) * .3;
      if (T.beam.visible) { T.beamM.opacity = .2 + .16 * Math.sin(t * 2.4); T.beam.rotation.y = t * .5; }
      if (T.smoke.visible) T.smoke.children.forEach((s, i) => { const u = (t * .22 + i / 5) % 1; s.position.set(Math.sin(i * 2 + t * .3) * .4 + u * 1.2, u * 5, 0); s.scale.setScalar(.8 + u * 2.4); });
    }
    // elétrico na avenida; funicular sobe, espera e desce
    const P = this.path, u = (t * .006 % 1) * (P.length - 1), i = Math.floor(u), a = P[i], b = P[i + 1]; this.tram.position.lerpVectors(a, b, u - i).setY(VALLEY + .05); this.tram.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    const f = THREE.MathUtils.smoothstep(Math.abs(((t / 40) % 2) - 1), .15, .85); this.funi.car.position.lerpVectors(this.funi.A, this.funi.B, f).y += .7;
    for (const B of this.bursts) {
      B.t += dt; B.o.visible = B.t > 0 && B.t < 1.9; if (!B.o.visible) continue;
      const arr = B.o.geometry.attributes.position, e = 1 - Math.exp(-B.t * 2.2); B.vel.forEach((v, k) => arr.setXYZ(k, B.at.x + v.x * e, B.at.y + v.y * e - B.t * B.t * .7, B.at.z + v.z * e)); arr.needsUpdate = true; B.o.material.opacity = Math.max(0, 1 - B.t / 1.9);
    }
    this.bursts = this.bursts.filter((B) => { if (B.t < 1.9) return true; this.group.remove(B.o); B.o.geometry.dispose(); B.o.material.dispose(); return false; });
  }
}
