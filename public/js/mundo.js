// O mundo lá fora: o escritório fica num miradouro e, em baixo, há uma cidade em que cada edifício alto é um projeto.
// Altura = horas de trabalho; janelas acesas = tarefas feitas; grua = a trabalhar; bandeira = concluído;
// farol laranja = precisa de ti; fumo = erro por resolver. O tempo (tempo.js) desenha-se aqui.
// Tudo com materiais "Basic" e sombreado nos vértices: as luzes do escritório não custam nada à cidade.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { canvasTex, rng } from './kit.js';
import { skyAt, daylight } from './office.js';
import { Ceu } from './ceu.js';
import { Rua } from './rua.js';
import { Monumentos } from './monumentos.js';
import { VALLEY, GEO, buildBridges, buildGround, buildHill, buildHouses, groundY, hillY, materials } from './cidade.js';

const FLOOR = .62;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// sombreado fixo por orientação da face (luz a vir da direita e da frente)
function shade(geo, k = 1) {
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
    this.dome.renderOrder = -10; this.group.add(this.dome); this.ceu = new Ceu(this); this.rua = new Rua(this); this.monu = new Monumentos(this);
  }
  // glow > 0: à noite fica iluminado por projetores, em vez de escurecer como o resto
  mat(color, o = {}, glow = 0) { const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, ...o }); this.tinted.push({ m, base: new THREE.Color(color), glow }); return m; }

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

    this.riverZ = cz - this.hz - 46; this.ringD = 13;
    const zDoor = door ? door.z : cz, { base, lit, night, water } = materials(this), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); land.add(o); return o; };
    // muitos iguais: cada um com a sua cor, tamanho e rotação
    const plant = (geo, at, colors, min = .8, vary = .4) => {
      if (!at.length) return; const o = new THREE.InstancedMesh(geo, base, at.length), c = new THREE.Color();
      at.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, i * 1.7, 0); dummy.scale.setScalar(min + rand() * vary); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix); o.setColorAt(i, c.set(colors[Math.floor(rand() * colors.length)])); }); land.add(o);
    };

    // terreno, rio, miradouro e avenida
    land.add(buildGround(this, rand));
    const river = new THREE.PlaneGeometry(700, 46, 1, 1).rotateX(-Math.PI / 2), uv = river.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 4);
    this.water = water; add(shade(river), water, cx, VALLEY - .35, this.riverZ - 23);
    const hill = buildHill(this, rand, zDoor); add(hill.geo, base);
    plant(GEO.pinheiro(), hill.pines, ['#6f9a4f', '#7da657', '#638c4c'], .85, .4); plant(GEO.cipreste(), hill.cypress, ['#4f7a4c', '#5a8552'], .8, .4); plant(GEO.arbusto(), hill.bushes, ['#8fb45c', '#a3bf66', '#7ba258', '#d98fb0'], .7, .7);
    plant(GEO.alfazema(), hill.lavender, ['#ffffff', '#f3eaff'], .85, .35); plant(GEO.videira(), hill.vines, ['#7fa03f', '#93ad48', '#6d9140'], .85, .3); plant(GEO.arvore(), hill.beds, ['#8fb560', '#7fa858', '#a58ad0'], 1, .3);

    // cidade (e, de noite, as janelas acesas), pontes e árvores das ruas; uma em cada seis é um jacarandá
    const city = buildHouses(this, rand), bridges = buildBridges(this); add(city.houses, base); add(city.monuments, lit); add(bridges.geo, lit);
    this.nightWin = night; this.nightHouses = add(city.lit, night);
    plant(GEO.arvore(), city.trees, ['#7fa858', '#8fb560', '#6d984f', '#96b765', '#789f52', '#a58ad0'], .8, .5);

    // palmeiras no cais e moinhos na outra margem
    const palms = []; for (let x = -92; x < 108; x += 4.4) if (Math.abs(x + 34) > 3.5 && Math.abs(x - 16) > 6 && Math.abs(x - 84) > 4 && Math.abs(x - 52) > 3) palms.push(V(cx + x, VALLEY + .04, this.riverZ + 3.4)); plant(GEO.palmeira(), palms, ['#7fae56', '#8fbb60', '#74a24f'], .95, .3);
    const mill = GEO.moinho(), sails = GEO.velas(); this.mills = [[32, -62, 1.5], [41, -65, 1.7], [51, -62.5, 1.45]].map(([x, z, s]) => { const o = add(mill, lit, cx + x, VALLEY, this.riverZ + z), v = add(sails, lit, cx + x, VALLEY + 2.7 * s, this.riverZ + z + 1.25 * s); o.scale.setScalar(s); v.scale.setScalar(s); return v; });

    // funicular: sobe da avenida até à porta da receção
    const xTop = bounds.xMin - 1.2, xBot = cx - this.hx - 11.5;
    const A = V(xBot, VALLEY + .1, zDoor), B = V(xTop, -.4, zDoor), len = A.distanceTo(B), ang = Math.atan2(B.y - A.y, B.x - A.x);
    this.funi = { A, B, car: add(GEO.eletrico(1.7), base) };
    for (const dz of [-.35, .35]) { const o = add(shade(new THREE.BoxGeometry(len, .1, .1)), this.mat('#7a7680')); o.position.copy(A).lerp(B, .5); o.position.z += dz; o.position.y += .6; o.rotation.z = ang; }
    for (let i = 0; i <= 6; i++) { const p = A.clone().lerp(B, i / 6), g = this.groundAt(p), h = Math.max(.1, p.y + .6 - g); add(shade(new THREE.BoxGeometry(.2, h, .9)), this.mat('#d9cdb4'), p.x, g + h / 2, p.z); }

    // o que anda: elétrico numa faixa, carros na outra; veleiros e um cacilheiro no rio
    this.tram = add(GEO.eletrico(2.6), base); this.path = this.ringPath(this.ringD - .5); this.lane = this.ringPath(this.ringD + .62);
    this.cars = ['#d5573f', '#f4f5f3', '#4f86c6', '#3d4250', '#7fb39a', '#f0c25a', '#c9ccd2'].map((c) => add(GEO.carro(c), base));
    const sail = GEO.veleiro(); this.boats = Array.from({ length: 6 }, (_, i) => ({ o: add(sail, base), z: this.riverZ - 8 - i * 5.6, x: i * 47, v: (i % 2 ? -1 : 1) * (.5 + i % 3 * .16) })); this.ferry = add(GEO.cacilheiro(), base);

    // golfinhos: de vez em quando um grupo de três atravessa o rio aos saltos
    const fin = GEO.golfinho(), foam = new THREE.TorusGeometry(.55, .09, 5, 16).rotateX(Math.PI / 2); this.pod = [0, 1, 2].map((i) => ({ o: add(fin, base), ring: add(shade(foam.clone()), this.mat('#ffffff', { transparent: true, opacity: .8 })), i }));

    // candeeiros: avenida, ruas e luzes das pontes
    const posts = this.ringPath(this.ringD + 1.6, 64).slice(0, -1).map((p) => V(p.x, VALLEY, p.z)).concat(hill.posts); plant(shade(new THREE.CylinderGeometry(.035, .05, 1.3, 5).translate(0, .65, 0)), posts, ['#59606e'], 1, 0);
    this.lamps = new THREE.Points(new THREE.BufferGeometry().setFromPoints([...posts.map((p) => V(p.x, p.y + 1.35, p.z)), ...city.lamps, ...bridges.lights]), new THREE.PointsMaterial({ color: '#ffd37a', size: 1.7, transparent: true, opacity: .95, toneMapped: false, depthWrite: false, map: this.glow() })); land.add(this.lamps);
    this.makeWeather(land, rand); this.ceu.layout(land, base, bridges.lights); this.rua.layout(land, base, lit, city.lines); this.monu.layout(land, lit);
    this.applyTint();
  }

  glow() {
    if (this._glow) return this._glow;
    const c = canvasTex(64, 64), g = c.g.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.g.fillStyle = g; c.g.fillRect(0, 0, 64, 64); return (this._glow = c.tex);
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
    return hillY(this.cx - this.hx - p.x);
  }

  // cada passagem dura 22 s em cada 75 s; muda de lado e de distância à margem
  swim(t) {
    const n = Math.floor(t / 75), u = (t % 75) - 20, dir = n % 2 ? -1 : 1, top = VALLEY - .4, on = u > 0 && u < 22;
    for (const { o, ring, i } of this.pod) {
      const s = u / 1.9 - i * .28, a = s - Math.floor(s), jump = a / .62, x = (k) => this.cx + 6 + dir * ((k + .62 * Math.min(1, jump)) * 3.4 - 20), z = this.riverZ - 9 - (n * 7) % 16 - i * 1.5;
      o.visible = on && jump < 1; ring.visible = on;
      if (!on) continue;
      o.position.set(x(Math.floor(s)), top - .5 + Math.sin(jump * Math.PI) * 2.1, z); o.rotation.set(-Math.cos(jump * Math.PI) * .95, dir * Math.PI / 2, 0, 'YXZ');
      const w = jump < 1 ? jump : (a - .62) / .38; ring.position.set(this.cx + 6 + dir * ((Math.floor(s) + (jump < 1 ? 0 : .62)) * 3.4 - 20), top + .05, z); ring.scale.setScalar(.4 + w * 1.4); ring.material.opacity = .75 * (1 - Math.min(1, w));
    }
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
      t.tag.querySelector('span').textContent = `${h < 1 ? '< 1 h' : Math.round(h) + ' h'}${p.progress.total ? `, ${p.progress.done}/${p.progress.total}` : ''}`;
    });
    this.hits = [...this.towers.values()].map((t) => t.hit); this.applyTint();
  }
  // ao abrir a página, a cidade já está construída (só os edifícios novos crescem à vista)
  settle() { for (const T of this.towers.values()) { T.grow = 1; T.body.scale.y = 1; } }
  makeTower(p, { f, pct, color, stale }, at) {
    const g = new THREE.Group(), H = f * FLOOR, W = 2.7, cols = 5, ground = groundY(this, at.x, at.z); g.position.set(at.x, ground, at.z); g.rotation.y = at.ry; this.group.add(g);
    const own = [], M = (c, o) => { const m = this.mat(c, o); own.push(m); return m; };
    const wall = new THREE.Color(color).lerp(new THREE.Color('#f4eee2'), .45); if (stale) wall.lerp(new THREE.Color('#8a9a78'), .6);
    // janelas: as acesas são a percentagem de tarefas feitas, espalhadas sempre da mesma maneira
    const Q = 32, base = canvasTex(cols * Q, f * Q), lit = canvasTex(cols * Q, f * Q), r = rng(parseInt(p.id.replace(/\D/g, '').slice(0, 6) || '7', 10) + 11), G = base.g;
    const cells = Array.from({ length: cols * f }, (_, i) => [r(), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), on = new Set(cells.slice(0, Math.round(cells.length * pct / 100)));
    for (let i = 0; i < cols * f; i++) {
      const x = (i % cols) * Q, y = Math.floor(i / cols) * Q; G.fillStyle = '#ececec'; G.fillRect(x, y, Q, Q); G.fillStyle = '#fff'; G.fillRect(x, y, Q, 4); G.fillRect(x + 5, y + 7, 22, 21);
      G.fillStyle = '#5b7288'; G.fillRect(x + 7, y + 9, 18, 17); G.fillStyle = '#86a0b5'; G.fillRect(x + 7, y + 9, 18, 6); G.fillStyle = '#fff'; G.fillRect(x + 15, y + 9, 2, 17);
      if (on.has(i)) { lit.g.fillStyle = '#ffd673'; lit.g.fillRect(x + 7, y + 9, 8, 17); lit.g.fillRect(x + 17, y + 9, 8, 17); }
    }
    for (const c of [base, lit]) c.tex.needsUpdate = true;
    const body = new THREE.Group(); g.add(body);
    const box = new THREE.BoxGeometry(W, H, W).translate(0, H / 2, 0), roof = M(wall.clone().multiplyScalar(.86));
    const side = M(wall, { map: base.tex }), walls = new THREE.Mesh(shade(box), side); body.add(walls);
    const litM = new THREE.MeshBasicMaterial({ map: lit.tex, transparent: true, depthWrite: false }); own.push(litM);
    const sides = new THREE.CylinderGeometry(W / Math.SQRT2 * 1.012, W / Math.SQRT2 * 1.012, H, 4, 1, true).rotateY(Math.PI / 4).translate(0, H / 2, 0);
    const uv = sides.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); lit.tex.wrapS = THREE.RepeatWrapping;
    body.add(new THREE.Mesh(sides, litM));
    const part = (w, h, d, m, x, y, z, parent = body) => { const o = new THREE.Mesh(shade(new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); parent.add(o); return o; };
    const stone = M('#f4eee0'), col = M(color); part(W + .3, .2, W + .3, stone, 0, H + .1, 0); part(W - .3, .16, W - .3, roof, 0, H + .24, 0); part(W + .5, .2, W + .5, stone, 0, .06, 0);
    // cunhais de pedra, porta com toldo na cor do projeto e, no telhado, o depósito da água
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(.2, H, .2, stone, x * W / 2, H / 2, z * W / 2);
    for (const s of [-1, 1]) { part(.8, .95, .1, stone, 0, .55, s * (W / 2 + .03)); part(.56, .8, .1, M('#3d4a5c'), 0, .5, s * (W / 2 + .06)); part(1.3, .1, .5, col, 0, 1.1, s * (W / 2 + .25)); }
    part(.7, .5, .6, stone, -.7, H + .5, -.7); part(.8, .08, .7, col, -.7, H + .78, -.7);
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
    return { g, body, boom, crane, flag, beam, beamM, smoke, hit, tag, H, own, tex: [base.tex, lit.tex], grow: 0, pos: V(at.x, ground, at.z), out: V(at.x - this.cx, 0, at.z - this.cz).normalize() };
  }
  dropTower(id) {
    const t = this.towers.get(id); if (!t) return;
    t.tag.remove(); this.group.remove(t.g); t.g.traverse((o) => o.geometry && !o.isSprite && o.geometry.dispose()); for (const m of t.own) m.dispose(); for (const x of t.tex) x.dispose();
    this.tinted = this.tinted.filter((x) => !t.own.includes(x.m)); this.towers.delete(id);
  }
  // de onde ver um edifício: do lado de fora, com o miradouro por trás
  viewOf(id) { const t = this.towers.get(id); if (!t) return null; const target = V(t.pos.x, t.pos.y + t.H * .7, t.pos.z); return { target, pos: target.clone().addScaledVector(t.out, 17).add(V(5, 9, 0)) }; }

  // o cais visto do rio: pescador, praça e estátua
  riverView() { const x = this.cx + 13; return { target: V(x, VALLEY + 3, this.riverZ + 5), pos: V(x - 4, VALLEY + 5.5, this.riverZ - 13) }; }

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
    const s = skyAt(this.hour ?? 12), grey = new THREE.Color(this.day > .4 ? '#a9b3ba' : '#2b3040'), k = Math.min(1, this.wet * .8 + this.mist * .75 + this.cloud * .25), blue = THREE.MathUtils.smoothstep(this.day, .7, 1) * .85, mix = (c, b) => new THREE.Color(c).lerp(new THREE.Color(b), blue).lerp(grey, k), SKY = { top: mix(s.top, '#3f8fd2'), mid: mix(s.mid, '#86c0e8'), low: mix(s.low, '#d3e9f4') };
    const g = this.sky.g, gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#' + SKY.top.getHexString()); gr.addColorStop(.36, '#' + SKY.mid.getHexString()); gr.addColorStop(.52, '#' + SKY.low.getHexString()); gr.addColorStop(1, '#' + SKY.low.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256); this.sky.tex.needsUpdate = true;
    this.fog.copy(SKY.low);
    // de noite azulado, ao nascer e pôr do sol quente, de dia branco
    const warm = Math.max(0, 1 - Math.abs(this.day - .45) / .45);
    this.tint.set('#46517c').lerp(new THREE.Color('#ffffff'), this.day).lerp(new THREE.Color('#ffc79a'), warm * .45).multiplyScalar(1 - .28 * this.wet - .1 * this.cloud);
    const lamp = this.floodlight ||= new THREE.Color('#ffd9a0'), day = this.day;
    for (const { m, base, glow } of this.tinted) { m.color.copy(this.tint); if (glow) m.color.lerp(lamp, glow * Math.max(0, 1 - day * 2)); m.color.multiply(base); }
    this.ceu.setHour(s.stars, k);
    if (this.nightHouses) { this.nightHouses.visible = this.day < .5; this.nightWin.opacity = 1 - this.day * 2; this.rua.lamps(); }
  }

  // foguetes por cima do edifício quando acaba uma tarefa
  celebrate(id, color) {
    const t = this.towers.get(id); if (!t || !this.on) return;
    for (let k = 0; k < 3; k++) {
      const n = 60, geo = new THREE.BufferGeometry(), at = V(t.pos.x + (k - 1) * 2.2, t.pos.y + t.H + 6 + k * 1.6, t.pos.z), vel = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      for (let i = 0; i < n; i++) { const v = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(2.6 + Math.random() * 1.6); vel.push(v); }
      const o = new THREE.Points(geo, new THREE.PointsMaterial({ color: k === 1 ? '#ffe08a' : color, size: .55, map: this.glow(), transparent: true, depthWrite: false, blending: this.day < .5 ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false })); o.frustumCulled = false; o.visible = false; this.group.add(o);
      this.bursts.push({ o, vel, at, t: -k * .45 });
    }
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
    const run = (o, P, k, y, turn) => { const u = (((k % 1) + 1) % 1) * (P.length - 1), i = Math.floor(u), a = P[i], b = P[i + 1]; o.position.lerpVectors(a, b, u - i).setY(y); o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x) + turn; };
    run(this.tram, this.path, t * .006, VALLEY + .08, 0); this.cars.forEach((o, i) => run(o, this.lane, i / 7 + (i % 3) * .03 - t * .011, VALLEY + .07, -Math.PI / 2));
    // rio: a água corre devagar, os veleiros cruzam-na e o cacilheiro vai e vem entre a praça e a outra margem
    this.water.map.offset.set(t * .006, Math.sin(t * .1) * .04);
    for (const b of this.boats) { const x = (((b.x + t * b.v) % 260) + 260) % 260; b.o.position.set(this.cx - 130 + x, VALLEY - .42 + Math.sin(t * 1.1 + b.x) * .04, b.z); b.o.rotation.set(Math.sin(t * .8 + b.x) * .05, Math.sign(b.v) * Math.PI / 2, 0); }
    this.swim(t); this.mills.forEach((v, i) => { v.rotation.z = -t * (.5 + i * .07) * (1 + this.wet); }); this.ceu.tick(dt, t, camera); this.rua.tick(dt, t, camera); this.monu.tick(dt);
    const go = THREE.MathUtils.smootherstep(Math.abs(((t / 70) % 2) - 1), .08, .92); this.ferry.position.set(this.cx + 25, VALLEY - .5 + Math.sin(t * .9) * .03, this.riverZ - 4 - go * 37);
    const f = THREE.MathUtils.smoothstep(Math.abs(((t / 40) % 2) - 1), .15, .85); this.funi.car.position.lerpVectors(this.funi.A, this.funi.B, f).y += .62;
    for (const B of this.bursts) {
      B.t += dt; B.o.visible = B.t > 0 && B.t < 1.9; if (!B.o.visible) continue;
      const arr = B.o.geometry.attributes.position, e = 1 - Math.exp(-B.t * 2.2); B.vel.forEach((v, k) => arr.setXYZ(k, B.at.x + v.x * e, B.at.y + v.y * e - B.t * B.t * .7, B.at.z + v.z * e)); arr.needsUpdate = true; B.o.material.opacity = Math.max(0, 1 - B.t / 1.9);
    }
    this.bursts = this.bursts.filter((B) => { if (B.t < 1.9) return true; this.group.remove(B.o); B.o.geometry.dispose(); B.o.material.dispose(); return false; });
  }
}
