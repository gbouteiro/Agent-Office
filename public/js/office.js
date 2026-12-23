// O escritório: sala, zonas, mobiliário, secretárias, quadro, ecrãs e ciclo dia/noite
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { piece } from './assets.js';
import { WorkScreen, workOf } from './screens.js';
import { FRONT_ROOMS, FRONT_DEPTH, PLAN_ROOM, buildFrontRoom } from './rooms.js';
import { decorate } from './season.js';
import { daysTo } from './prazos.js';

export const DESK_DX = 2.5;   // espaço entre secretárias (x)
export const DESK_DZ = 3.0;   // espaço entre filas (z)

const RIGHT_ROOMS = [
  { id: 'arquivo', name: 'Arquivo', cap: 'archive', color: '#e9dcc4' },
  { id: 'reunioes', name: 'Sala de reuniões', cap: 'meeting', color: '#d5dde6' },
  { id: 'servidores', name: 'Sala de servidores', cap: 'servers', color: '#b9bdc4' },
];
const ARQ_COL = .9, ARQ_LEVELS = [.98, 1.58]; // arquivo: largura de cada coluna da estante e altura das prateleiras
const STATUS_COLORS = { working: '#3f9b6b', paused: '#d9a23f', idle: '#8d8a86', done: '#4f7fd1', attention: '#e8692c' };
const ZONE_COLORS = ['#d9774b', '#4f7fd1', '#3f9b6b', '#8a5cc2', '#c9a227', '#c2485d'];

function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const base = ['#c99a6b', '#c4935f', '#cfa274', '#c08c5a', '#caa06f'];
  const plank = 64;
  for (let y = 0; y < 512; y += plank) {
    let x = -((y / plank) % 2) * 128;
    while (x < 512) {
      const w = 160 + ((x * 7 + y * 3) % 5) * 30;
      g.fillStyle = base[((x + y) / 32 | 0) % base.length];
      g.fillRect(x, y, w, plank);
      g.strokeStyle = 'rgba(80,50,25,.25)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, plank - 2);
      g.globalAlpha = .07;
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#5a3a1c'; g.fillRect(x, y + 6 + i * 9, w, 2); }
      g.globalAlpha = 1;
      x += w;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// paletas do céu ao longo do dia (hora local)
const SKY = [
  { h: 0, top: '#0b1022', mid: '#1b2442', low: '#2a3358', stars: 1 },
  { h: 6, top: '#1f2b4a', mid: '#5a5f8a', low: '#e59a6a', stars: .4 },
  { h: 8, top: '#5d8fd0', mid: '#93bde8', low: '#e9e4d3', stars: 0 },
  { h: 13, top: '#4c86d4', mid: '#8fc0ef', low: '#e8f0f2', stars: 0 },
  { h: 18, top: '#3c5f9e', mid: '#c98a72', low: '#f2b071', stars: 0 },
  { h: 20, top: '#1f2b4a', mid: '#5a5f8a', low: '#e59a6a', stars: .3 },
  { h: 22, top: '#0b1022', mid: '#1b2442', low: '#2a3358', stars: 1 },
  { h: 24, top: '#0b1022', mid: '#1b2442', low: '#2a3358', stars: 1 },
];
export function skyAt(hour) {
  let i = 0; while (i < SKY.length - 2 && SKY[i + 1].h <= hour) i++;
  const a = SKY[i], b = SKY[i + 1]; const t = (hour - a.h) / (b.h - a.h);
  const mix = (x, y) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString();
  return { top: mix(a.top, b.top), mid: mix(a.mid, b.mid), low: mix(a.low, b.low), stars: a.stars + (b.stars - a.stars) * t };
}
// 0 = noite, 1 = meio-dia
export function daylight(hour) {
  if (hour < 6 || hour >= 21.5) return 0;
  if (hour < 8.5) return (hour - 6) / 2.5;
  if (hour > 18) return Math.max(0, 1 - (hour - 18) / 3.5);
  return 1;
}

// objetos temáticos para pôr na secretária
export function decorFor(project) {
  const t = `${project.name} ${project.path || ''} ${project.description || ''}`.toLowerCase();
  if (/(^|[^a-z])(vr|ar)([^a-z]|$)|solar|planet|espa[cç]o|astro|a-frame/.test(t)) return 'planeta';
  if (/rede|network|packet|cisco|router|tp1|switch/.test(t)) return 'router';
  if (/carta|card|riftbound|tcg|tabletop|deck/.test(t)) return 'cartas';
  if (/leetcode|neetcode|algoritm|relat|tese|report|livro|estudo|exame/.test(t)) return 'livros';
  return null;
}
function makeDecor(type, accent = '#d9774b') {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  if (type === 'planeta') {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .05, 16), M('#3d3530')); stand.position.y = .025;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .12, 6), M('#3d3530')); rod.position.y = .1;
    const planet = new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14), M('#e0a458')); planet.position.y = .24;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.16, .012, 6, 36), M('#f3e2b8')); ring.rotation.x = 1.25; ring.position.y = .24;
    g.add(stand, rod, planet, ring); g.userData.spin = planet;
  } else if (type === 'router') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(.3, .06, .18), M('#2c2f36')); body.position.y = .03;
    for (const x of [-.1, .1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(.01, .012, .2, 6), M('#2c2f36')); a.position.set(x, .15, -.07); a.rotation.z = x * 1.5; g.add(a); }
    for (let i = 0; i < 4; i++) { const led = new THREE.Mesh(new THREE.BoxGeometry(.018, .012, .005), new THREE.MeshBasicMaterial({ color: i % 2 ? '#5bff9a' : '#3ad1ff' })); led.position.set(-.09 + i * .05, .04, .092); g.add(led); g.userData.leds = (g.userData.leds || []).concat(led); }
    g.add(body);
  } else if (type === 'cartas') {
    const cols = [accent, '#f3ecdf', '#4f7fd1', '#c2485d', '#3f9b6b'];
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(.1, .004, .14), M(cols[i])); c.position.set(-.08 + i * .04, .004 + i * .004, 0); c.rotation.y = -.5 + i * .25; g.add(c); }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, .14), M('#3d2b55')); deck.position.set(.17, .025, .04); g.add(deck);
  } else if (type === 'livros') {
    const cols = ['#4f7fd1', accent, '#3f9b6b', '#c9a227'];
    cols.forEach((c, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.22 - i * .02, .045, .16), M(c)); b.position.set(0, .0225 + i * .045, 0); b.rotation.y = (i % 2 ? .15 : -.1); g.add(b); });
  } else if (type === 'planta') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.06, .05, .09, 12), M('#b36a45')); pot.position.y = .045; g.add(pot);
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.03, .18, 5), M('#4f9a6b')); l.position.set(Math.sin(i) * .03, .17, Math.cos(i) * .03); l.rotation.set(Math.sin(i * 2) * .4, 0, Math.cos(i * 2) * .4); g.add(l); }
  } else if (type === 'trofeu') {
    const gold = M('#e2b33c', { metalness: .7, roughness: .3 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(.1, .04, .1), M('#3d3530')); base.position.y = .02;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.015, .025, .08, 10), gold); stem.position.y = .08;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.07, .035, .1, 18, 1, true), gold); cup.position.y = .17;
    g.add(base, stem, cup);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function hexA(hex, a) { const c = new THREE.Color(hex); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; }

export class Office {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group(); this.root.name = 'office';
    this.lowpoly = new THREE.Group(); // tudo o que pode ser escondido quando há cena 3DGS
    this.root.add(this.lowpoly);
    scene.add(this.root);
    this.stations = [];
    this.loungeSpots = [];
    this.lights = [];
    this.wood = woodTexture();
    this.skyCanvas = document.createElement('canvas'); this.skyCanvas.width = 64; this.skyCanvas.height = 256;
    this.sky = new THREE.CanvasTexture(this.skyCanvas); this.sky.colorSpace = THREE.SRGBColorSpace;
    this.drawSky(20.5);
    this.boardCanvas = document.createElement('canvas'); this.boardCanvas.width = 1024; this.boardCanvas.height = 512;
    this.boardTex = new THREE.CanvasTexture(this.boardCanvas); this.boardTex.colorSpace = THREE.SRGBColorSpace; this.boardTex.anisotropy = 8;
    this.screenMats = {
      off: new THREE.MeshBasicMaterial({ color: '#1b2026' }),
      paused: new THREE.MeshBasicMaterial({ color: '#3a3326' }),
      done: new THREE.MeshBasicMaterial({ map: this.makeDoneTex() }),
    };
    this.signs = [];
    this.day = 0;              // luz do dia (0..1), atualizada por setTime
    this.season = 'nenhuma';   // decoração da época (escolhida em main.js antes de build)
    this.rooms = []; this.racks = []; this.hall = null; this.front = {};
    this.tvCanvas = document.createElement('canvas'); this.tvCanvas.width = 512; this.tvCanvas.height = 288;
    this.tvTex = new THREE.CanvasTexture(this.tvCanvas); this.tvTex.colorSpace = THREE.SRGBColorSpace;
  }

  drawSky(hour) {
    const s = skyAt(hour); const g = this.skyCanvas.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, s.top); gr.addColorStop(.55, s.mid); gr.addColorStop(1, s.low);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    if (s.stars > .05) { g.fillStyle = `rgba(255,255,255,${.85 * s.stars})`; for (let i = 0; i < 25; i++) g.fillRect((i * 37) % 64, (i * 53) % 120, 1, 1); }
    this.sky.needsUpdate = true;
  }

  // luzes e céu conforme a hora; devolve a luz do dia (0..1)
  setTime(hour) {
    this.drawSky(hour);
    const d = this.day = daylight(hour);
    for (const l of this.lights) l.intensity = l.userData.base * (d > .6 ? .15 : 1 - d * .9);
    return d;
  }

  makeDoneTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = '#16302a'; g.fillRect(0, 0, 128, 80);
    g.strokeStyle = '#6fe0a4'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(42, 42); g.lineTo(58, 56); g.lineTo(88, 24); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // anima os ecrãs de quem está a trabalhar (barato: 8 fps) e os objetos das secretárias
  tickScreens(dt) {
    this.tickRooms(dt);
    for (const s of this.stations) if (s.decor?.userData.spin) s.decor.userData.spin.rotation.y += dt * .6;
    if ((this._acc = (this._acc || 0) + dt) < 0.12) return;
    const step = this._acc; this._acc = 0;
    for (const st of this.stations) if (st.work && st.display.material === st.work.material) st.work.tick(step);
    const blink = (performance.now() / 300 | 0) % 2;
    for (const s of this.stations) if (s.decor?.userData.leds) s.decor.userData.leds.forEach((l, i) => { l.visible = !!((i + blink) % 2) || i === 0; });
    // bastidores: a correr pisca ao acaso, se falhou pisca tudo a vermelho
    for (const r of this.racks) {
      if (r.state === 'run') for (const l of r.leds) l.visible = Math.random() > .3;
      else if (r.state === 'fail') for (const l of r.leds) l.visible = !!blink;
    }
    // anel a piscar quando alguém precisa de ti
    for (const s of this.stations) if (s.status === 'attention') s.ring.material.opacity = .45 + .4 * Math.abs(Math.sin(performance.now() / 300));
  }

  // (re)constrói o escritório. spec = [{ zone, seats }] — uma zona por grupo de secretárias;
  // rooms = { archive, meeting, servers } — lugares de cada divisão (0 = a divisão não existe)
  build(spec, rooms = {}) {
    // o open space tem pelo menos a profundidade da coluna de salas à direita
    const col = RIGHT_ROOMS.reduce((n, d) => n + this.roomDepth(d.id, rooms[d.cap] || 0), 0);
    this.buildId = (this.buildId || 0) + 1;
    this.build_(spec, col);
    this.buildRooms(rooms);
    this.seasonDecor = decorate(this, this.season);
    return this.bounds;
  }

  build_(spec, minDepth = 0) {
    this.lowpoly.clear();
    for (const s of this.signs) s.element.remove();
    this.trophyGroup?.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
    for (const r of this.racks || []) r.tag?.element.remove();
    for (const s of this.stations) s.work?.dispose();
    this.hotspots = []; // objetos em que se pode clicar: { object, action }
    this.signs = []; this.stations = []; this.loungeSpots = []; this.lights = [];
    const single = spec.length === 1;
    // colunas e filas de cada zona
    const clusters = spec.map((z) => {
      const cols = single ? (z.seats <= 4 ? 2 : z.seats <= 9 ? 3 : 4) : 2;
      return { ...z, cols, rows: Math.ceil(z.seats / cols) };
    });
    const GAP = 1.9;
    let cursor = 0;
    for (const c of clusters) { c.x0 = cursor; cursor += (c.cols - 1) * DESK_DX + GAP + DESK_DX * .55; }
    const totalW = cursor - GAP - DESK_DX * .55;
    for (const c of clusters) c.x0 -= totalW / 2;
    const rows = Math.max(...clusters.map((c) => c.rows));
    const deskL = clusters[0].x0, deskR = clusters[clusters.length - 1].x0 + (clusters[clusters.length - 1].cols - 1) * DESK_DX;
    const xMin = deskL - 2.6, loungeX0 = deskR + 2.2, xMax = loungeX0 + 5.4;
    const zMin = -2.9, zMax = Math.max((rows - 1) * DESK_DZ + 2.6, 6.2, zMin + minDepth);
    this.bounds = { xMin, xMax, zMin, zMax, rows };
    const W = xMax - xMin, D = zMax - zMin, cx = (xMin + xMax) / 2, cz = (zMin + zMax) / 2;

    // chão
    this.wood.repeat.set(W / 4, D / 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: this.wood, roughness: .8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0, cz); floor.receiveShadow = true; floor.name = 'floor';
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + .3, .5, D + .3), new THREE.MeshStandardMaterial({ color: '#5b4636', roughness: 1 }));
    slab.position.set(cx, -.26, cz);
    if (this._floorParts) for (const o of this._floorParts) this.root.remove(o);
    this.root.add(floor, slab); this.floor = floor; this._floorParts = [floor, slab];

    // paredes: fundo (z = zMin) e esquerda (x = xMin), cortadas para se ver lá dentro
    const wallMat = new THREE.MeshStandardMaterial({ color: '#efe5d6', roughness: .95 });
    const H = 3.1, T = .18;
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + T, H, T), wallMat);
    back.position.set(cx, H / 2, zMin - T / 2); back.receiveShadow = true;
    const left = new THREE.Mesh(new THREE.BoxGeometry(T, H, D), wallMat);
    left.position.set(xMin - T / 2, H / 2, cz); left.receiveShadow = true;
    this.lowpoly.add(back, left);
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#8a6a4f' });
    const sk1 = new THREE.Mesh(new THREE.BoxGeometry(W, .14, .04), skirtMat); sk1.position.set(cx, .07, zMin + .02);
    const sk2 = new THREE.Mesh(new THREE.BoxGeometry(.04, .14, D), skirtMat); sk2.position.set(xMin + .02, .07, cz);
    this.lowpoly.add(sk1, sk2);

    // janelas na parede esquerda
    const glass = new THREE.MeshBasicMaterial({ map: this.sky });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#3d3530', roughness: .6 });
    for (let z = zMin + 2; z < zMax - 1; z += 3.2) {
      const win = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), glass); pane.rotation.y = Math.PI / 2; pane.position.x = .01;
      const fr = [[0, .78, 2, .08], [0, -.78, 2, .08], [.97, 0, .08, 1.6], [-.97, 0, .08, 1.6], [0, 0, .05, 1.5]];
      for (const [zz, yy, w, h] of fr) { const b = new THREE.Mesh(new THREE.BoxGeometry(.06, h, w), frameMat); b.position.set(.02, yy, zz); win.add(b); }
      win.add(pane); win.position.set(xMin + .005, 1.75, z);
      this.lowpoly.add(win);
      this.loungeSpots.push({ pos: new THREE.Vector3(xMin + .7, 0, z), face: -Math.PI / 2, mode: 'stand', kind: 'janela' });
    }

    // quadro de tarefas na parede do fundo
    const board = new THREE.Group();
    const bw = Math.min(6, Math.max(4, deskR - deskL + 1.6)), bh = bw / 2;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + .16, bh + .16, .06), frameMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }));
    face.position.z = .035; board.add(frame, face);
    board.position.set((deskL + deskR) / 2, .55 + bh / 2 + .5, zMin + .04);
    this.lowpoly.add(board); this.board = board;

    // zonas e postos de trabalho
    for (const [k, c] of clusters.entries()) {
      const color = ZONE_COLORS[k % ZONE_COLORS.length];
      if (!single || c.zone) {
        const w = (c.cols - 1) * DESK_DX + 2.2, d = (c.rows - 1) * DESK_DZ + 2.6;
        const rug = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: .16, roughness: 1, depthWrite: false }));
        rug.rotation.x = -Math.PI / 2; rug.position.set(c.x0 + (c.cols - 1) * DESK_DX / 2, .006, (c.rows - 1) * DESK_DZ / 2 + .35);
        this.lowpoly.add(rug);
        const el = document.createElement('div'); el.className = 'zone-sign'; el.textContent = c.zone || 'Geral'; el.style.setProperty('--zc', color);
        const sign = new CSS2DObject(el); sign.position.set(c.x0 + (c.cols - 1) * DESK_DX / 2, .05, (c.rows - 1) * DESK_DZ + 1.75);
        this.lowpoly.add(sign); this.signs.push(sign);
      }
      for (let s = 0; s < c.seats; s++) {
        const col = s % c.cols, r = (s / c.cols) | 0;
        const st = this.makeStation(this.stations.length, c.x0 + col * DESK_DX, r * DESK_DZ);
        st.zone = c.zone; st.seat = s; st.key = `${c.zone}#${s}`;
        this.stations.push(st);
      }
      // candeeiro de teto por zona (acende à noite)
      const pl = new THREE.PointLight('#ffd7a1', 9, 9, 1.4);
      pl.position.set(c.x0 + (c.cols - 1) * DESK_DX / 2, 2.7, (c.rows - 1) * DESK_DZ / 2 + .5);
      pl.userData.base = 9; this.lowpoly.add(pl); this.lights.push(pl);
    }

    // zona de pausa (direita)
    const lx = loungeX0 + 2.6;
    const rug = piece('rugRectangle'); rug.position.set(lx, 0, 2.4); rug.rotation.y = Math.PI / 2; this.lowpoly.add(rug);
    const sofa = piece('loungeSofa'); sofa.position.set(lx + 1.75, 0, 2.4); sofa.rotation.y = -Math.PI / 2; this.lowpoly.add(sofa);
    const table = piece('tableCoffee'); table.position.set(lx, 0, 2.4); table.rotation.y = Math.PI / 2; this.lowpoly.add(table);
    const arm = piece('loungeChairRelax'); arm.position.set(lx - 1.6, 0, 3.6); arm.rotation.y = Math.PI * .75; this.lowpoly.add(arm);
    // a cozinha passou para a copa: aqui fica um aparador com o rádio e uma estante
    const side = piece('kitchenCabinet'); side.position.set(loungeX0 + 1.0, 0, zMin + .45); this.lowpoly.add(side);
    const radio = piece('radio'); radio.position.set(loungeX0 + .85, side.userData.size.y, zMin + .4); this.lowpoly.add(radio); this.hotspots.push({ object: radio, action: 'radio' });
    const sp = piece('plantSmall2'); sp.position.set(loungeX0 + 1.25, side.userData.size.y, zMin + .4); this.lowpoly.add(sp);
    const bc4 = piece('bookcaseClosedWide'); bc4.position.set(loungeX0 + 2.9, 0, zMin + .3); this.lowpoly.add(bc4);
    const bc1 = piece('bookcaseClosedWide'); bc1.position.set(xMin + .3, 0, zMax - 1.4); bc1.rotation.y = Math.PI / 2; this.lowpoly.add(bc1);
    const bc2 = piece('bookcaseOpen'); bc2.position.set(deskL - 1.6, 0, zMin + .3); this.lowpoly.add(bc2);
    const bc3 = piece('bookcaseOpen'); bc3.position.set(deskR + 1.4, 0, zMin + .3); this.lowpoly.add(bc3);
    const plants = [[xMin + .45, zMin + .45], [xMax - .5, zMax - .5], [loungeX0 - .6, zMin + .4], [xMin + .45, zMax - .45]];
    for (const [px, pz] of plants) { const p = piece('pottedPlant'); p.position.set(px, 0, pz); p.rotation.y = px * 3; this.lowpoly.add(p); }
    const lamp = piece('lampRoundFloor'); lamp.position.set(lx + 1.8, 0, 4.0); this.lowpoly.add(lamp);
    const lampLight = new THREE.PointLight('#ffc98a', 6, 6, 1.6); lampLight.position.set(lx + 1.8, 1.7, 4.0); lampLight.userData.base = 6;
    this.lowpoly.add(lampLight); this.lights.push(lampLight);

    // sítios para as pausas: conversa, regar plantas, janela (o café e o frigorífico estão na copa)
    this.loungeSpots.push(
      { pos: new THREE.Vector3(loungeX0 + 1.0, 0, zMin + 1.25), face: Math.PI, mode: 'interact', kind: 'radio' },
      { pos: new THREE.Vector3(lx - 1.05, 0, 1.75), face: Math.PI * .6, mode: 'stand', kind: 'sala' },
      { pos: new THREE.Vector3(lx + .9, 0, 1.2), face: -Math.PI * .3, mode: 'stand', kind: 'sala' },
      { pos: new THREE.Vector3(loungeX0 - .25, 0, zMin + 1.05), face: Math.PI * .9, mode: 'interact', kind: 'planta' },
      { pos: new THREE.Vector3(xMax - 1.1, 0, zMax - 1.0), face: Math.PI * .25, mode: 'interact', kind: 'planta' },
    );
    // pares para conversar (um de frente para o outro)
    for (let z = 4.6, i = 0; z < zMax - .6 && i < 3; z += 1.6, i++) {
      const a = new THREE.Vector3(lx - .55, 0, z), b = new THREE.Vector3(lx + .45, 0, z);
      this.loungeSpots.push({ pos: a, face: Math.PI / 2, mode: 'chat', kind: 'conversa', pair: i }, { pos: b, face: -Math.PI / 2, mode: 'chat', kind: 'conversa', pair: i });
    }
  }

  // ------------------------------------------------ corredor e divisões
  // À direita do open space: corredor vertical com o arquivo, a sala de reuniões e a de servidores.
  // À frente: corredor horizontal com a receção, a biblioteca, a copa, a sala de jogos, o ginásio e o terraço.
  // Atrás desse corredor, à direita da coluna: a sala de planeamento.
  // Os dois corredores encontram-se no canto. Paredes baixas para se ver lá dentro.
  buildRooms(caps) {
    this.rooms = []; this.hall = null; this.front = {};
    this.main = { ...this.bounds }; // o open space, antes de lhe juntar o corredor e as salas
    this.trophySlots = []; this.meetingTables = []; this.racks = [];
    this.trophyGroup = null; this.tv = null;
    const b = this.bounds, m = this.main;
    const HW = 2.2, RW = 6.2, LOW = 1.1, H = 3.1, T = .14, DOOR = 1.3;
    const hx0 = m.xMax, hx1 = hx0 + HW, rx0 = hx1, rx1 = rx0 + RW;
    const hz0 = m.zMax, hz1 = hz0 + HW, fz0 = hz1, fz1 = fz0 + FRONT_DEPTH;

    // coluna da direita: a última sala estica até ao corredor da frente
    let z = m.zMin;
    RIGHT_ROOMS.forEach((d, i) => {
      const cap = Math.max(1, caps[d.cap] || 0);
      const depth = i === RIGHT_ROOMS.length - 1 ? m.zMax - z : this.roomDepth(d.id, cap);
      const r = { ...d, cap, side: 'right', x0: rx0, x1: rx1, z0: z, z1: z + depth };
      r.door = { x: rx0, z: z + depth / 2 };
      r.doorIn = new THREE.Vector3(rx0 + .9, 0, r.door.z); r.doorOut = new THREE.Vector3((hx0 + hx1) / 2, 0, r.door.z);
      this.rooms.push(r); z += depth;
    });
    const px1 = rx1 + PLAN_ROOM.width;
    const xEnd = Math.max(px1, m.xMin + FRONT_ROOMS.reduce((n, d) => n + d.width, 0));
    // fila da frente, da esquerda para a direita; a última (terraço) estica até à ponta do corredor
    let x = m.xMin;
    for (const d of FRONT_ROOMS) {
      const r = { ...d, side: 'front', x0: x, x1: d.open ? xEnd : x + d.width, z0: fz0, z1: fz1 };
      r.door = { x: (r.x0 + r.x1) / 2, z: fz0 };
      r.doorIn = new THREE.Vector3(r.door.x, 0, fz0 + .9); r.doorOut = new THREE.Vector3(r.door.x, 0, (hz0 + hz1) / 2);
      this.rooms.push(r); x += d.width;
    }
    const plan = { ...PLAN_ROOM, side: 'back', x0: rx1, x1: px1, z0: hz0 - PLAN_ROOM.depth, z1: hz0 };
    plan.door = { x: (rx1 + px1) / 2, z: hz0 };
    plan.doorIn = new THREE.Vector3(plan.door.x, 0, hz0 - .9); plan.doorOut = new THREE.Vector3(plan.door.x, 0, (hz0 + hz1) / 2);
    this.rooms.push(plan);
    this.hall = { x0: hx0, x1: hx1, x: (hx0 + hx1) / 2, z0: hz0, z1: hz1, z: (hz0 + hz1) / 2, xEnd };

    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...o });
    const box = (w, h, d, mat, x, y, zz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, zz); o.castShadow = o.receiveShadow = true; this.lowpoly.add(o); return o; };
    const plane = (w, d, mat, x, zz, y = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); o.rotation.x = -Math.PI / 2; o.position.set(x, y, zz); o.receiveShadow = true; this.lowpoly.add(o); return o; };

    // chão dos corredores (mosaico) e base
    const tile = document.createElement('canvas'); tile.width = tile.height = 64;
    const tg = tile.getContext('2d'); tg.fillStyle = '#d9d2c5'; tg.fillRect(0, 0, 64, 64); tg.strokeStyle = 'rgba(90,70,50,.18)'; tg.lineWidth = 2; tg.strokeRect(1, 1, 62, 62);
    const tileMat = (w, d) => { const t = new THREE.CanvasTexture(tile); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(w / .8, d / .8); return M('#ffffff', { map: t }); };
    plane(HW, hz0 - m.zMin, tileMat(HW, hz0 - m.zMin), (hx0 + hx1) / 2, (m.zMin + hz0) / 2);
    plane(xEnd - m.xMin, HW, tileMat(xEnd - m.xMin, HW), (m.xMin + xEnd) / 2, (hz0 + hz1) / 2);
    const slabMat = M('#5b4636', { roughness: 1 });
    const slab = (x0, x1, z0, z1) => { box(x1 - x0, .5, z1 - z0, slabMat, (x0 + x1) / 2, -.26, (z0 + z1) / 2).castShadow = false; };
    slab(hx0, rx1 + .15, m.zMin - .15, hz0);
    slab(m.xMin - .15, xEnd + .15, hz0, fz1 + .15);
    slab(rx1 + .15, px1 + .15, plan.z0 - .15, hz0);

    const wallMat = M('#efe5d6', { roughness: .95 }), lowMat = M('#e4d8c5', { roughness: .95 }), frameMat = M('#3d3530', { roughness: .6 });
    // parede do fundo continua por cima do corredor e da primeira sala; exterior direito baixo
    box(HW + RW + T, H, T, wallMat, (hx0 + rx1) / 2, H / 2, m.zMin - T / 2);
    box(T, LOW, hz0 - m.zMin, lowMat, rx1 + T / 2, LOW / 2, (m.zMin + hz0) / 2);
    // pontas do corredor da frente
    box(T, LOW, HW, lowMat, m.xMin - T / 2, LOW / 2, (hz0 + hz1) / 2);
    box(T, LOW, HW, lowMat, xEnd + T / 2, LOW / 2, (hz0 + hz1) / 2);
    if (xEnd > px1 + .01) box(xEnd - px1, LOW, T, lowMat, (px1 + xEnd) / 2, LOW / 2, hz0);
    // planeamento: parede do fundo alta (para os quadros) e lateral baixa
    box(PLAN_ROOM.width + T, H, T, wallMat, (rx1 + px1) / 2 + T / 2, H / 2, plan.z0 - T / 2);
    box(T, LOW, PLAN_ROOM.depth, lowMat, px1 + T / 2, LOW / 2, (plan.z0 + hz0) / 2);

    // parede com porta: ao longo de z (sala da direita) ou de x (salas ao longo do corredor da frente)
    const doorWall = (r) => {
      if (r.side === 'right') {
        const a1 = r.door.z - DOOR / 2, c0 = r.door.z + DOOR / 2;
        box(T, LOW, a1 - r.z0, lowMat, rx0, LOW / 2, (r.z0 + a1) / 2); box(T, LOW, r.z1 - c0, lowMat, rx0, LOW / 2, (c0 + r.z1) / 2);
        for (const dz of [a1, c0]) box(T + .04, 2.3, .1, frameMat, rx0, 1.15, dz);
        box(T + .04, .12, DOOR + .1, frameMat, rx0, 2.3, r.door.z);
      } else {
        const a1 = r.door.x - DOOR / 2, c0 = r.door.x + DOOR / 2;
        box(a1 - r.x0, LOW, T, lowMat, (r.x0 + a1) / 2, LOW / 2, r.door.z); box(r.x1 - c0, LOW, T, lowMat, (c0 + r.x1) / 2, LOW / 2, r.door.z);
        for (const dx of [a1, c0]) box(.1, 2.3, T + .04, frameMat, dx, 1.15, r.door.z);
        box(DOOR + .1, .12, T + .04, frameMat, r.door.x, 2.3, r.door.z);
      }
    };
    for (const r of this.rooms) {
      if (r.side === 'right') {
        plane(RW, r.z1 - r.z0, M(r.color), (rx0 + rx1) / 2, (r.z0 + r.z1) / 2, .002);
        box(RW, LOW, T, lowMat, (rx0 + rx1) / 2, LOW / 2, r.z1);
      } else if (r.side === 'front' && !r.open) {
        // parede da frente e divisória à direita; a primeira sala fecha também à esquerda (com a entrada, se tiver)
        box(r.x1 - r.x0, LOW, T, lowMat, (r.x0 + r.x1) / 2, LOW / 2, fz1);
        box(T, LOW, FRONT_DEPTH, lowMat, r.x1, LOW / 2, (fz0 + fz1) / 2);
        if (r.x0 === m.xMin) {
          if (r.entrance) {
            const e0 = fz0 + r.entrance - .78, e1 = fz0 + r.entrance + .78;
            box(T, LOW, e0 - fz0, lowMat, r.x0, LOW / 2, (fz0 + e0) / 2); box(T, LOW, fz1 - e1, lowMat, r.x0, LOW / 2, (e1 + fz1) / 2);
          } else box(T, LOW, FRONT_DEPTH, lowMat, r.x0, LOW / 2, (fz0 + fz1) / 2);
        }
      }
      doorWall(r);
      // placa por cima da porta: clicar leva a câmara até lá
      const el = document.createElement('button'); el.className = 'room-sign'; el.type = 'button'; el.textContent = r.name;
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', () => this.onRoomClick?.(r));
      const sign = new CSS2DObject(el); sign.position.set(r.door.x, 2.75, r.door.z);
      this.lowpoly.add(sign); this.signs.push(sign);
      const pl = new THREE.PointLight('#ffe2b8', 6, 8, 1.4); pl.position.set((r.x0 + r.x1) / 2, 2.6, (r.z0 + r.z1) / 2);
      pl.userData.base = 6; this.lowpoly.add(pl); this.lights.push(pl);
      if (r.side === 'right') this.furnishRoom(r);
      else {
        r.inst = buildFrontRoom(this, r, r); this.front[r.id] = r;
        // a copa e o terraço entram nas pausas normais (café, água, frigorífico, mesas, vista)
        if (r.id === 'copa' || r.id === 'terraco') this.loungeSpots.push(...r.inst.spots);
      }
    }
    b.xMax = xEnd + T; b.zMax = fz1 + T;
    // a receção tem uma porta para a rua: o pátio lá fora conta para a câmara
    b.xMin = Math.min(b.xMin, m.xMin - 2.6);
  }

  // profundidade de cada sala conforme o que tem lá dentro
  roomDepth(id, cap) {
    if (id === 'arquivo') return Math.max(4.4, (cap / 2) * ARQ_COL + 1.8);
    if (id === 'reunioes') return Math.max(4.4, 1.6 + Math.ceil(cap / 2) * 2.7);
    if (id === 'servidores') return Math.max(4.4, 1.6 + Math.ceil(cap / 4) * 1.5);
    return 4.4;
  }

  furnishRoom(r) {
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
    const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; this.lowpoly.add(o); return o; };
    const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = m.receiveShadow = true; return add(m, x, y, z); };
    if (r.id === 'arquivo') {
      // estante comprida na parede direita: uma coluna por par de troféus, dois níveis
      const cols = r.cap / 2, L = cols * ARQ_COL, z0 = r.z0 + 1, xs = r.x1 - .3, wood = M('#8a6a4f'), dark = M('#5e4632');
      box(.06, 2.05, L, dark, r.x1 - .07, 1.025, z0 + L / 2);
      for (const y of [.12, ...ARQ_LEVELS.map((v) => v - .02), 2.04]) box(.46, y < .2 ? .24 : .04, L, wood, xs, y < .2 ? .12 : y, z0 + L / 2);
      for (let k = 0; k <= cols; k++) box(.46, 2.05, .04, wood, xs, 1.025, z0 + k * ARQ_COL);
      for (let i = 0; i < r.cap; i++) {
        const col = i % cols, lvl = (i / cols) | 0, zc = z0 + (col + .5) * ARQ_COL;
        this.trophySlots.push({
          pos: new THREE.Vector3(xs - .02, ARQ_LEVELS[lvl], zc),
          stand: new THREE.Vector3(r.x1 - 1.1 - lvl * .85, 0, zc + .32),
        });
      }
      add(piece('pottedPlant'), r.x0 + .6, 0, r.z0 + .55);
      add(piece('loungeChairRelax'), r.x0 + 1.4, 0, r.z1 - .9, Math.PI * .8);
      this.trophyGroup = new THREE.Group(); this.lowpoly.add(this.trophyGroup); this.trophyKey = '';
    } else if (r.id === 'reunioes') {
      // TV de pé junto à parede do fundo da sala, virada para as mesas
      const cx = (r.x0 + r.x1) / 2, frame = M('#26282c');
      box(.08, 1.25, .08, frame, cx, .62, r.z0 + .3);
      box(1.9, .08, .5, frame, cx, .04, r.z0 + .3);
      box(1.7, 1, .07, frame, cx, 1.62, r.z0 + .3);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .9), new THREE.MeshBasicMaterial({ map: this.tvTex, toneMapped: false }));
      add(scr, cx, 1.62, r.z0 + .34); this.tvKey = '';
      // uma mesa redonda por projeto, quatro cadeiras: o trabalhador a sul, os estagiários à volta
      for (let k = 0; k < r.cap; k++) {
        const tx = r.x0 + 1.9 + (k % 2) * 2.6, tz = r.z0 + 1.95 + ((k / 2) | 0) * 2.7;
        add(piece('tableRound'), tx, 0, tz);
        const seats = [[0, .85, Math.PI], [0, -.85, 0], [.85, 0, -Math.PI / 2], [-.85, 0, Math.PI / 2]]
          .map(([dx, dz, face]) => ({ pos: new THREE.Vector3(tx + dx, 0, tz + dz), face }));
        for (const st of seats) add(piece('chairDesk'), st.pos.x, 0, st.pos.z, st.face);
        this.meetingTables.push(seats);
      }
    } else if (r.id === 'servidores') this.furnishServers(r);
  }

  // bastidores: filas de 4 com os LEDs virados para a frente (para a câmara)
  furnishServers(r) {
    const body = new THREE.MeshStandardMaterial({ color: '#22262d', roughness: .55, metalness: .3 });
    const trim = new THREE.MeshStandardMaterial({ color: '#3a404a', roughness: .5 });
    for (let i = 0; i < r.cap; i++) {
      const col = (i / 4) | 0, j = i % 4;
      const x = r.x0 + 1.75 + j * 1.15, z = r.z0 + .8 + col * 1.5;
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const b = new THREE.Mesh(new THREE.BoxGeometry(.6, 1.9, .7), body); b.position.y = .95; b.castShadow = b.receiveShadow = true;
      const front = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.75, .02), trim.clone()); front.position.set(0, .95, .36);
      g.add(b, front);
      const leds = [];
      for (let k = 0; k < 6; k++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(.34, .04, .02), new THREE.MeshBasicMaterial({ color: '#4a4f57' }));
        led.position.set(0, .35 + k * .25, .375); g.add(led); leds.push(led);
      }
      this.lowpoly.add(g);
      this.racks.push({ group: g, leds, front, state: 'off', tag: null });
    }
    this.rackKey = '';
  }

  // items = [{ project, cmd, failed }]: verde a correr, vermelho se falhou, apagado se não há nada
  setRacks(items) {
    const key = JSON.stringify(items); if (key === this.rackKey) return; this.rackKey = key;
    this.racks.forEach((r, i) => {
      const it = items[i];
      r.state = it ? (it.failed ? 'fail' : 'run') : 'off';
      r.front.material.color.set(r.state === 'fail' ? '#7a2226' : '#3a404a');
      for (const l of r.leds) { l.material.color.set(r.state === 'fail' ? '#ff4d4d' : r.state === 'run' ? '#5bff9a' : '#4a4f57'); l.visible = true; }
      if (r.tag) { r.tag.element.remove(); r.group.remove(r.tag); r.tag = null; }
      if (!it) return;
      const el = document.createElement('div'); el.className = 'rack-tag' + (it.failed ? ' fail' : '');
      el.innerHTML = '<b></b><span></span>'; el.querySelector('b').textContent = it.project; el.querySelector('span').textContent = it.cmd;
      r.tag = new CSS2DObject(el); r.tag.position.set(0, 2.05, 0); r.tag.center.set(.5, 1); r.group.add(r.tag);
    });
  }

  // reunião i: lugar do trabalhador e dos estagiários
  meetingSpot(i) {
    const t = this.meetingTables[i]; if (!t) return null;
    return { pos: t[0].pos.clone(), face: t[0].face, mode: 'sit', force: true, kind: 'reuniao' };
  }
  meetingInterns(i) {
    const t = this.meetingTables[i]; if (!t) return null;
    return { key: `reuniao#${i}`, group: this.lowpoly, seats: t.slice(1).map((s) => ({ ...s, sit: true })) };
  }

  // TV da sala de reuniões: projetos e número de subagentes
  drawMeeting(items) {
    const key = JSON.stringify(items); if (key === this.tvKey) return; this.tvKey = key;
    const g = this.tvCanvas.getContext('2d'); const W = 512, H = 288;
    g.fillStyle = '#1c2230'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d9774b'; g.fillRect(0, 0, W, 8);
    g.fillStyle = '#fbf6ee'; g.font = '700 44px "Space Grotesk", sans-serif'; g.fillText('Reunião', 28, 66);
    if (!items.length) { g.fillStyle = '#8f8a82'; g.font = '500 30px "Space Grotesk", sans-serif'; g.fillText('Sala livre', 28, 140); }
    items.slice(0, 4).forEach((it, i) => {
      const y = 128 + i * 46;
      g.fillStyle = '#e8e2d8'; g.font = '500 32px "Space Grotesk", sans-serif';
      let n = it.name; while (g.measureText(n).width > 250 && n.length > 4) n = n.slice(0, -2);
      g.fillText(n === it.name ? n : n + '…', 28, y);
      g.fillStyle = '#7fc4a0'; g.font = '600 30px "JetBrains Mono", monospace'; g.textAlign = 'right';
      g.fillText(`${it.n} subagente${it.n === 1 ? '' : 's'}`, W - 28, y); g.textAlign = 'left';
    });
    this.tvTex.needsUpdate = true;
  }

  // troféus dos projetos arquivados; extra = quantos não cabem na estante
  setTrophies(items, extra = 0) {
    if (!this.trophyGroup) return;
    const key = JSON.stringify([items, extra]); if (key === this.trophyKey) return; this.trophyKey = key;
    for (const o of this.trophyGroup.children) if (o.isCSS2DObject) o.element.remove();
    this.trophyGroup.clear();
    items.slice(0, this.trophySlots.length).forEach((it, i) => {
      const s = this.trophySlots[i];
      const t = makeDecor('trofeu'); t.scale.setScalar(1.9); t.position.copy(s.pos); this.trophyGroup.add(t);
      const el = document.createElement('div'); el.className = 'trophy-tag'; el.textContent = it.name; el.style.setProperty('--tc', it.color || '#4f7fd1');
      const tag = new CSS2DObject(el); tag.position.set(s.pos.x - .25, s.pos.y - .08, s.pos.z); tag.center.set(.5, 0); this.trophyGroup.add(tag);
    });
    if (extra > 0) {
      const r = this.rooms.find((x) => x.id === 'arquivo');
      const el = document.createElement('div'); el.className = 'trophy-tag more'; el.textContent = `+ ${extra} no arquivo`;
      const tag = new CSS2DObject(el); tag.position.set(r.x1 - .4, 2.3, r.z1 - .5); this.trophyGroup.add(tag);
    }
  }

  // onde fica o trabalhador de um projeto arquivado: em frente ao seu troféu
  archiveSpot(i) {
    const s = this.trophySlots[i]; if (!s) return null;
    return { pos: s.stand.clone(), face: Math.PI * .62, mode: 'stand', force: true, kind: 'arquivo' };
  }

  roomAt(p) {
    return this.rooms.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) || null;
  }
  isOutside(p) { return !!this.front.rececao && p.x < this.main.xMin - .05; }

  // caminho a pé: corredor entre as filas de secretárias, os dois corredores das salas e as portas.
  // Do open space sai-se sempre pelo corredor da direita (as filas de secretárias não deixam passar para a frente).
  route(from, to) {
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    const aisle = (p) => Math.max(Math.round((p.z - 1.75) / DESK_DZ) * DESK_DZ + 1.75, p.z);
    const h = this.hall;
    const pts = [];
    // vindo da rua: entra pela porta da receção
    if (this.isOutside(from)) {
      const rc = this.front.rececao.inst;
      return [rc.entranceIn.clone(), ...this.route(rc.entranceIn, to)];
    }
    const rf = this.roomAt(from), rt = this.roomAt(to);
    if (rf && rf === rt) return [to.clone()];
    if (!h) return [to.clone()];
    // ponto no corredor e como lá chegar
    const onV = (p) => Math.abs(p.x - h.x) < .01, onH = (p) => Math.abs(p.z - h.z) < .01, corner = V(h.x, h.z);
    const along = (a, c) => ((onV(a) && onV(c)) || (onH(a) && onH(c)) ? [c] : [corner, c]);
    let cur;
    if (rf) { pts.push(rf.doorIn.clone(), rf.doorOut.clone()); cur = rf.doorOut; }
    else {
      const a = aisle(from); pts.push(V(from.x, a));
      if (!rt) { pts.push(V(to.x, a), to.clone()); return pts; }
      cur = V(h.x, a); pts.push(cur);
    }
    if (rt) pts.push(...along(cur, rt.doorOut), rt.doorIn.clone());
    else { const a = aisle(to); const c = V(h.x, a); pts.push(...along(cur, c), V(to.x, a)); }
    pts.push(to.clone());
    return pts;
  }

  // ocupação dos lugares das salas da frente (para as animações): actors() = [{ pos, still }]
  tickRooms(dt) {
    if (!this.front) return;
    this._rt = (this._rt || 0) + dt;
    const t = this._rt;
    if ((this._occAcc = (this._occAcc || 0) + dt) > .2 || !this._actors) { this._occAcc = 0; this._actors = this.actors?.() || []; }
    this.seasonDecor?.tick(dt, t);
    const actors = this._actors;
    for (const r of Object.values(this.front)) {
      const spots = r.inst.spots;
      const occ = (i) => { const s = spots[i]; return !!s && actors.some((a) => a.still && (a.pos.x - s.pos.x) ** 2 + (a.pos.z - s.pos.z) ** 2 < .1); };
      const near = (x, z, rad) => actors.some((a) => (a.pos.x - r.x0 - x) ** 2 + (a.pos.z - r.z0 - z) ** 2 < rad * rad);
      r.inst.tick(dt, t, occ, near);
    }
  }
  updateRooms(data) { for (const r of Object.values(this.front || {})) r.inst.update?.(data); }
  frontRoom(id) { return this.front?.[id]?.inst || null; }

  makeStation(i, x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'station-' + i;
    const desk = piece('desk'); desk.rotation.y = Math.PI; g.add(desk);
    const screen = piece('computerScreen'); screen.position.set(0, desk.userData.size.y, -.22); g.add(screen);
    const ss = screen.userData.size;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(ss.x * .86, ss.y * .62), this.screenMats.off);
    disp.position.set(0, desk.userData.size.y + ss.y * .58, -.22 + ss.z / 2 - .045);
    g.add(disp);
    const kb = piece('computerKeyboard'); kb.position.set(0, desk.userData.size.y, .12); g.add(kb);
    const chair = piece('chairDesk'); chair.position.set(0, 0, .64); chair.rotation.y = Math.PI; g.add(chair);
    const extra = ['plantSmall1', 'books', 'plantSmall2', 'speaker', 'lampSquareTable'][i % 5];
    const ex = i % 2 ? -.55 : .55;
    const e = piece(extra); e.position.set(ex, desk.userData.size.y, -.1); g.add(e);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.52, .6, 40), new THREE.MeshBasicMaterial({ color: '#8d8a86', transparent: true, opacity: .55, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, .012, .66); g.add(ring);
    this.lowpoly.add(g);
    const st = {
      index: i, group: g, display: disp, ring, chairPos: new THREE.Vector3(x, 0, z + .64),
      standPos: new THREE.Vector3(x + .95, 0, z + .55), aisleZ: z + 1.75, deskTop: desk.userData.size.y,
      decor: null, decorKey: '', status: null, note: null, noteText: '',
      work: null,
      setScreen: (mode, project) => {
        if (mode !== 'work') { disp.material = this.screenMats[mode] || this.screenMats.off; return; }
        st.work ||= new WorkScreen(); st.work.set(workOf(project)); disp.material = st.work.material;
      },
      setStatus: (s) => { st.status = s; ring.material.color.set(STATUS_COLORS[s] || '#8d8a86'); ring.material.opacity = .55; ring.visible = !!s; },
      // nota do utilizador colada ao canto do monitor
      setNote: (text = '') => {
        if (text === st.noteText) return; st.noteText = text;
        if (st.note) { g.remove(st.note); st.note.material.map.dispose(); st.note.material.dispose(); st.note.geometry.dispose(); st.note = null; }
        if (!text) return;
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
        x.fillStyle = '#fff27a'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(120,100,0,.15)'; x.fillRect(0, 0, 128, 16);
        x.fillStyle = '#4a4012'; x.font = '700 21px "Space Grotesk", sans-serif';
        let line = '', y = 42; for (const w of text.split(/\s+/)) { if (line && x.measureText(line + ' ' + w).width > 112) { x.fillText(line, 8, y); y += 25; line = w; if (y > 118) break; } else line += (line ? ' ' : '') + w; } if (y <= 118) x.fillText(line, 8, y);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        st.note = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: t }));
        st.note.position.set(ss.x * .42, desk.userData.size.y + ss.y * .86, -.22 + ss.z / 2 + .012); st.note.rotation.z = -.08; g.add(st.note);
      },
      setDecor: (type, accent) => {
        const key = `${type}|${accent}`; if (key === st.decorKey) return; st.decorKey = key;
        if (st.decor) g.remove(st.decor); st.decor = null;
        if (!type || type === 'nenhum') return;
        st.decor = makeDecor(type, accent); st.decor.position.set(-ex * .95, desk.userData.size.y, -.05); g.add(st.decor);
      },
    };
    return st;
  }

  // posição no chão → secretária mais próxima (para arrastar trabalhadores)
  stationNear(p, max = 1.4) {
    let best = null, bd = max;
    for (const s of this.stations) {
      const c = s.group.position; const d = Math.hypot(p.x - c.x, p.z - (c.z + .3));
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  drawBoard(projects) {
    const g = this.boardCanvas.getContext('2d'); const W = 1024, H = 512;
    g.fillStyle = '#f7f2e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1d1b19'; g.font = '700 46px "Space Grotesk", sans-serif'; g.fillText('Quadro da equipa', 40, 62);
    const counts = { working: 0, paused: 0, idle: 0, done: 0 };
    let td = 0, tt = 0;
    for (const p of projects) { counts[p.status]++; td += p.progress.done; tt += p.progress.total; }
    const labels = [['working', 'A trabalhar'], ['paused', 'Em pausa'], ['done', 'Concluídos']];
    g.font = '500 24px "Space Grotesk", sans-serif';
    let x = 40;
    for (const [k, l] of labels) {
      g.fillStyle = STATUS_COLORS[k]; g.beginPath(); g.arc(x + 9, 104, 9, 0, 7); g.fill();
      g.fillStyle = '#4a4540'; const s = `${l} ${counts[k]}`; g.fillText(s, x + 26, 112); x += g.measureText(s).width + 46;
    }
    // coluna de prazos
    const dl = projects.filter((p) => p.deadlineTs && p.status !== 'done').sort((a, b) => a.deadlineTs - b.deadlineTs).slice(0, 5);
    const listW = dl.length ? 600 : 900;
    const list = projects.slice(0, 6);
    list.forEach((p, i) => {
      const y = 175 + i * 54;
      g.fillStyle = '#1d1b19'; g.font = '500 27px "Space Grotesk", sans-serif';
      let name = p.displayName; const maxW = listW - 330;
      while (g.measureText(name).width > maxW && name.length > 4) name = name.slice(0, -2);
      if (name !== p.displayName) name += '…';
      g.fillText(name, 40, y + 8);
      const bx = listW - 270, bwid = 190;
      g.fillStyle = '#e7ddcc'; g.fillRect(bx, y - 12, bwid, 22);
      g.fillStyle = STATUS_COLORS[p.status]; g.fillRect(bx, y - 12, bwid * (p.progress.total ? p.progress.done / p.progress.total : (p.status === 'done' ? 1 : 0)), 22);
      g.fillStyle = '#4a4540'; g.font = '400 22px "JetBrains Mono", monospace';
      g.fillText(p.progress.total ? `${p.progress.pct}%` : '—', bx + bwid + 14, y + 8);
    });
    if (!projects.length) { g.fillStyle = '#847b72'; g.font = '400 24px "Space Grotesk", sans-serif'; g.fillText('Ainda sem projetos. Abre uma sessão no Claude Code.', 40, 200); }
    if (projects.length > 6) { g.fillStyle = '#847b72'; g.font = '400 19px "Space Grotesk", sans-serif'; g.fillText(`+ ${projects.length - 6} projetos`, 40, 500); }
    if (dl.length) {
      g.fillStyle = '#efe5d3'; g.fillRect(640, 140, 350, 340);
      g.fillStyle = '#1d1b19'; g.font = '700 28px "Space Grotesk", sans-serif'; g.fillText('Prazos', 662, 182);
      dl.forEach((p, i) => {
        const y = 230 + i * 50; const days = daysTo(p.deadlineTs);
        g.fillStyle = days <= 3 ? '#c8463a' : '#4a4540'; g.font = '600 22px "JetBrains Mono", monospace';
        g.fillText(days < 0 ? 'passou' : days === 0 ? 'hoje' : `${days}d`, 662, y);
        g.fillStyle = '#1d1b19'; g.font = '500 22px "Space Grotesk", sans-serif';
        let n = p.displayName; while (g.measureText(n).width > 220 && n.length > 4) n = n.slice(0, -2);
        g.fillText(n === p.displayName ? n : n + '…', 745, y);
      });
    }
    g.textAlign = 'right'; g.fillStyle = '#847b72'; g.font = '400 24px "JetBrains Mono", monospace';
    g.fillText(`${td}/${tt} tarefas feitas`, W - 40, 62); g.textAlign = 'left';
    this.boardTex.needsUpdate = true;
  }
}
export { hexA };
