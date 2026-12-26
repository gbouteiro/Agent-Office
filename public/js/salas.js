// Salas da coluna da direita: arquivo de conversas, sala de reuniões (subagentes) e sala de servidores (comandos).
// Porta a meio da parede esquerda (x = 0). O mesmo contrato das outras salas: { spots, tick, update }.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { canvasTex, instances, rng } from './kit.js';

const since = (ts) => { const m = Math.max(0, Math.floor((Date.now() - ts) / 60_000)); return m < 1 ? '< 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const font = (g, n, w = 600, mono) => { g.font = `${w} ${n}px ${mono ? '"JetBrains Mono", monospace' : '"Space Grotesk", sans-serif'}`; };
const fit = (g, t, w) => { let s = String(t); if (g.measureText(s).width <= w) return s; while (s.length > 2 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });

// ------------------------------------------------------------------ arquivo
// Parede de gavetas: cada gaveta com etiqueta é uma conversa guardada. O robô arquivista tira e arruma pastas.
export function arquivo(k) {
  const { W, D } = k, wood = k.mat('#6b4a32'), dark = k.mat('#3f2a1c'), brass = k.mat('#c79a45', { metalness: .6, roughness: .35 }), paper = k.mat('#f1e4c4');
  k.floor((g, s) => { // espinha de peixe
    g.fillStyle = '#5a3c28'; g.fillRect(0, 0, s, s); const cols = ['#7a5337', '#6d4930', '#84593b', '#734d33'];
    for (let y = -1; y < 5; y++) for (let x = 0; x < 2; x++) for (const d of [0, 1]) { g.save(); g.translate((x + d * .5) * s / 2 + s / 8, y * s / 4 + s / 8); g.rotate(d ? -Math.PI / 4 : Math.PI / 4); g.fillStyle = cols[(x + y + d + 5) % 4]; g.fillRect(-s * .2, -s * .06, s * .4, s * .12); g.restore(); }
  }, 256, 1.3);
  k.box(3.4, .012, 2.2, k.mat('#2f5a45', { roughness: 1 }), 3.5, .008, 3.05); k.box(3.1, .012, 1.9, k.mat('#3c7056', { roughness: 1 }), 3.5, .012, 3.05);

  const COLS = 10, ROWS = 6, cw = (W - .8) / COLS, ch = .37, x0 = .4, y0 = .2, zf = .52, N = COLS * ROWS;
  const at = (i, z) => new THREE.Vector3(x0 + (i % COLS + .5) * cw, y0 + (ROWS - 1 - Math.floor(i / COLS) + .5) * ch, z);
  const body = k.box(W - .6, ROWS * ch + .32, .48, dark, W / 2, (ROWS * ch + .32) / 2, .26);
  k.box(W - .45, .09, .6, wood, W / 2, y0 + ROWS * ch + .15, .3); k.box(W - .45, .12, .6, wood, W / 2, .06, .3);
  const idx = Array.from({ length: N }, (_, i) => i), fronts = instances(k.group, new THREE.BoxGeometry(cw - .035, ch - .035, .04), k.mat('#8a6243'), idx.map((i) => at(i, zf)));
  instances(k.group, new THREE.TorusGeometry(.035, .009, 6, 12, Math.PI), brass, idx.map((i) => at(i, zf + .025).add(new THREE.Vector3(0, -.08, 0))), new THREE.Euler(Math.PI / 2 + .4, 0, 0));
  const labels = instances(k.group, new THREE.BoxGeometry(cw * .6, .1, .012), new THREE.MeshStandardMaterial({ roughness: .8 }), idx.map((i) => at(i, zf + .024).add(new THREE.Vector3(0, .06, 0))));
  const col = new THREE.Color(); for (const i of idx) labels.setColorAt(i, col.set('#5f4531'));
  // placa por cima das gavetas
  k.box(2.7, .4, .07, brass, W / 2, 2.82, .12); const plate = k.screen(2.58, .3, 860, 100, W / 2, 2.82, .16);

  // escada a correr num carril
  k.cyl(.02, .02, W - .5, brass, W / 2, 2.32, .66).rotation.z = Math.PI / 2;
  const ladder = new THREE.Group(); k.add(ladder, 1.3, 0, .86); ladder.rotation.x = -.09;
  for (const s of [-.2, .2]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.045, 2.4, .045), wood); o.position.set(s, 1.2, 0); o.castShadow = true; ladder.add(o); }
  instances(ladder, new THREE.BoxGeometry(.4, .035, .06), wood, Array.from({ length: 7 }, (_, i) => new THREE.Vector3(0, .3 + i * .31, 0)));

  // mesa de consulta: tampo com luz, candeeiro verde e pastas
  const T = { x: 3.5, z: 3.05 };
  k.box(1.9, .07, .95, wood, T.x, .76, T.z); k.box(1.5, .02, .6, glow('#fff3d2'), T.x, .803, T.z).castShadow = false;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(.08, .74, .08, dark, T.x + a * .85, .37, T.z + b * .38);
  k.cyl(.09, .11, .03, brass, T.x + .72, .81, T.z - .25); k.cyl(.012, .012, .34, brass, T.x + .72, .98, T.z - .25, 6);
  const shade = k.cyl(.07, .16, .12, k.mat('#2f8a5c', { emissive: '#1d6b43', emissiveIntensity: .5 }), T.x + .72, 1.17, T.z - .25); shade.scale.z = .75; k.light('#ffe0a0', 4, 5, T.x, 1.7, T.z);
  const rand = rng(9), tints = ['#d9b36c', '#c98f5a', '#8fae8a', '#a9b8c8'];
  for (let i = 0; i < 6; i++) k.box(.3, .025, .22, k.mat(tints[i % 4]), T.x - .68, .815 + i * .026, T.z - .12, (rand() - .5) * .5);
  for (const s of [-1, 1]) { const o = k.box(.2, .008, .27, paper, T.x + s * .105, .822, T.z + .05); o.rotation.z = s * .07; }
  k.piece('chairDesk', T.x - .5, T.z + .85, Math.PI); k.piece('chairDesk', T.x + .5, T.z + .85, Math.PI);
  // caixas por arrumar e globo
  [[W - .5, 1.55, 0], [W - .52, 2.1, .1], [W - .5, 1.8, 1]].forEach(([x, z, l]) => { k.box(.46, .34, .42, k.mat('#b58b5a'), x, .17 + l * .35, z, l * .2); k.box(.48, .06, .44, k.mat('#a37a4b'), x, .36 + l * .35, z, l * .2); });
  k.piece('pottedPlant', .5, D - .5); k.piece('lampRoundFloor', W - .45, D - .5);

  // robô arquivista
  const bot = new THREE.Group(); k.add(bot, 2, 0, 1.35); const shell = k.mat('#e9e2d2', { roughness: .4 }), join = (geo, m, x, y, z, parent = bot) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const wheel = join(new THREE.CylinderGeometry(.12, .12, .14, 16).rotateZ(Math.PI / 2), k.mat('#2f2b28'), 0, .12, 0); join(new THREE.CylinderGeometry(.15, .19, .42, 16), shell, 0, .44, 0); join(new THREE.TorusGeometry(.178, .016, 6, 20).rotateX(Math.PI / 2), brass, 0, .36, 0);
  const head = new THREE.Group(); head.position.y = .82; bot.add(head); join(new THREE.BoxGeometry(.32, .22, .24), shell, 0, 0, 0, head); join(new THREE.BoxGeometry(.26, .13, .02), k.mat('#1c2a26'), 0, 0, .122, head);
  const eyes = [-1, 1].map((s) => join(new THREE.SphereGeometry(.026, 10, 8), glow('#7fffc0'), s * .06, 0, .136, head)); join(new THREE.CylinderGeometry(.006, .006, .12, 5), brass, 0, .17, 0, head); join(new THREE.SphereGeometry(.02, 8, 6), glow('#ffb347'), 0, .24, 0, head);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * .19, .58, 0); bot.add(a); join(new THREE.CapsuleGeometry(.03, .22, 4, 8).rotateX(Math.PI / 2), brass, 0, 0, .13, a); return a; });
  const folder = join(new THREE.BoxGeometry(.28, .2, .03), k.mat('#d9b36c'), 0, .6, .3); folder.visible = false;
  const drawer = k.box(cw - .05, ch - .05, .4, k.mat('#a37a55'), 0, 0, zf); drawer.visible = false;
  let step = 0, stepT = 2, slot = 24, goal = new THREE.Vector3(2, 0, 1.35), key = '', filled = 0; const M = new THREE.Matrix4();
  const pick = () => { slot = Math.floor(Math.random() * (filled || N)); };
  const bench = () => goal.set(T.x - 1.25, 0, T.z);

  k.office.hotspots.push(...[body, fronts, plate.mesh, drawer].map((object) => ({ object, action: 'arquivo' })));
  const S = (x, z, f) => ({ ...k.spot(x, z, f), kind: 'arquivo', mode: 'interact' });
  return {
    spots: [S(T.x - .1, T.z - .8, 0), { ...S(T.x - .5, T.z + .85, Math.PI), mode: 'sit' }, { ...S(T.x + .5, T.z + .85, Math.PI), mode: 'sit' }, S(W - 1.1, 1.35, Math.PI)],
    tick(dt, t) {
      // tira uma pasta da gaveta, leva-a à mesa, volta e arruma-a
      const p = bot.position, d = goal.clone().sub(p).setY(0), L = d.length();
      if (L > .03) { p.addScaledVector(d.normalize(), Math.min(L, dt * 1.1)); wheel.rotation.x += dt * 8; const a = Math.atan2(d.x, d.z) - bot.rotation.y; bot.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); }
      else if ((stepT -= dt) < 0) {
        step = (step + 1) % 4; stepT = 2.2;
        if (step === 0) { pick(); goal.set(at(slot, 0).x, 0, 1.35); } if (step === 1) folder.visible = true; if (step === 2) { bench(); stepT = 3.5; } if (step === 3) { folder.visible = false; stepT = .6; }
      } else { const f = step < 2 ? Math.PI : Math.PI / 2, a = f - bot.rotation.y; bot.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); }
      const open = L <= .03 && step === 0 ? Math.sin(Math.min(1, (2.2 - stepT) / 1.1) * Math.PI / 2) : L <= .03 && step === 1 ? Math.max(0, stepT / 2.2) : 0;
      drawer.visible = open > .02; if (drawer.visible) { drawer.position.copy(at(slot, zf - .19 + open * .3)); }
      for (const a of arms) a.rotation.x = folder.visible ? -.1 : open > .1 ? -.5 : .9; head.rotation.y = Math.sin(t * .9) * .25; head.rotation.x = open > .1 ? -.25 : 0;
      const blink = t % 4 < .12 ? .1 : 1; for (const e of eyes) e.scale.y = blink;
      ladder.position.x = W / 2 + Math.sin(t * .07) * (W / 2 - .9);
    },
    update({ archive, colors }) {
      if (!archive) return; const s = JSON.stringify([archive, archive.projects.map((id) => colors.get(id))]); if (s === key) return; key = s; filled = Math.min(N, archive.projects.length);
      idx.forEach((i) => labels.setColorAt(i, col.set(i < filled ? colors.get(archive.projects[i]) || '#f1e4c4' : '#5f4531'))); labels.instanceColor.needsUpdate = true;
      const g = plate.g; g.fillStyle = '#2b1d13'; g.fillRect(0, 0, 860, 100); g.textAlign = 'center'; g.fillStyle = '#f3d58e'; font(g, 46, 700); g.fillText(`${archive.count} ${archive.count === 1 ? 'conversa recente' : 'conversas recentes'}`, 430, 66); plate.tex.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- reuniões
// Uma mesa por projeto com subagentes. Em cima de cada mesa ocupada há um holograma: um satélite por subagente.
export function reunioes(k) {
  const { W, D } = k, metal = k.mat('#2a2d33', { metalness: .4, roughness: .4 }), oak = k.mat('#b98a5c', { roughness: .5 }), cap = k.r.cap;
  k.floor((g, s) => { g.fillStyle = '#33475f'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(255,255,255,.045)'; for (let i = 0; i < 160; i++) g.fillRect((i * 53) % s, (i * 97) % s, 5, 2); g.strokeStyle = 'rgba(150,190,230,.12)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s); }, 128, 1.2);
  // ripado de madeira e ecrã grande
  instances(k.group, new THREE.BoxGeometry(.05, 1.5, .05), oak, Array.from({ length: Math.floor((W - .4) / .12) }, (_, i) => new THREE.Vector3(.25 + i * .12, .75, .12))); k.box(W - .3, .05, .12, k.mat('#8a6a4f'), W / 2, 1.52, .12);
  k.box(4.3, 1.02, .08, metal, W / 2, 1.2, .22); const tv = k.screen(4.2, .92, 1260, 276, W / 2, 1.2, .27); k.box(4.3, .03, .1, glow('#6fc3ff'), W / 2, .67, .23).castShadow = false;

  const tables = [], holos = [];
  for (let i = 0; i < cap; i++) {
    const tx = 1.9 + (i % 2) * 2.6, tz = 1.95 + ((i / 2) | 0) * 2.7;
    k.cyl(1.24, 1.24, .012, k.mat('#4a6480', { roughness: 1 }), tx, .01, tz, 40).castShadow = false;
    k.cyl(.6, .56, .06, oak, tx, .73, tz, 36); k.cyl(.615, .615, .02, k.mat('#8a6a4f'), tx, .69, tz, 36); k.cyl(.07, .1, .68, metal, tx, .35, tz, 14); k.cyl(.34, .38, .04, metal, tx, .02, tz, 24);
    k.cyl(.15, .17, .03, metal, tx, .775, tz, 20);
    const seats = [[0, .85, Math.PI], [0, -.85, 0], [.85, 0, -Math.PI / 2], [-.85, 0, Math.PI / 2]].map(([dx, dz, face]) => { k.piece('chairDesk', tx + dx, tz + dz, face); return { pos: k.world(tx + dx, tz + dz), face }; });
    tables.push(seats);
    // portátil de quem conduz a reunião e canecas
    k.box(.3, .015, .2, metal, tx, .77, tz + .38); const lid = k.box(.3, .2, .012, metal, tx, .865, tz + .27); lid.rotation.x = -.25; k.screen(.27, .17, 8, 8, tx, .866, tz + .279, 0).mesh.material = glow('#8fd0ff');
    k.cyl(.035, .03, .08, k.mat(['#d9774b', '#4f7fd1', '#3f9b6b', '#c9a227'][i % 4]), tx + .33, .8, tz + .2, 12);
    const holo = new THREE.Group(); k.add(holo, tx, 1.28, tz); holo.visible = false;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .1, .5, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#59c8ff', transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = -.24; holo.add(beam);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.15, 1), new THREE.MeshBasicMaterial({ color: '#7fdcff', wireframe: true })); holo.add(core);
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(.32, .005, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#59c8ff', transparent: true, opacity: .6 })); holo.add(orbit);
    const sats = Array.from({ length: 6 }, () => { const o = new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 8), glow('#ffb347')); o.visible = false; holo.add(o); return o; });
    holos.push({ holo, core, sats, n: 0 });
  }
  // quadro de vidro com post-its e aparador
  const glass = new THREE.MeshStandardMaterial({ color: '#d5f0fa', transparent: true, opacity: .28, roughness: .05, depthWrite: false, side: THREE.DoubleSide });
  k.box(.03, 1.1, 1.9, glass, W - .22, 1.35, D * .62).castShadow = false; for (const s of [-1, 1]) k.box(.06, 1.95, .06, metal, W - .22, .97, D * .62 + s * .98);
  const notes = ['#ffd66b', '#ff9d7a', '#8fd6a8', '#8fc4ff']; for (let c = 0; c < 4; c++) for (let r = 0; r < 3 - (c % 2); r++) k.box(.012, .19, .19, k.mat(notes[(c + r) % 4], { emissive: notes[(c + r) % 4], emissiveIntensity: .15 }), W - .245, 1.68 - r * .27, D * .62 - .66 + c * .43 + (r % 2) * .04).castShadow = false;
  k.piece('pottedPlant', W - .45, D - .42); k.piece('pottedPlant', .45, .55);
  let key = '';
  const draw = (items) => {
    const g = tv.g; g.textAlign = 'left'; g.fillStyle = '#101a28'; g.fillRect(0, 0, 1260, 276); g.fillStyle = '#59c8ff'; g.fillRect(0, 0, 1260, 6);
    if (!items.length) { g.fillStyle = '#ffffff'; font(g, 52, 700); g.fillText('Sala livre', 40, 92); g.fillStyle = '#9fb2c6'; font(g, 32, 500); g.fillText('Quando um projeto delega trabalho em subagentes,', 40, 160); g.fillText('reúnem-se aqui e vês o que cada um está a fazer.', 40, 204); tv.tex.needsUpdate = true; return; }
    const cw = 1200 / Math.min(2, items.length), rows = Math.ceil(items.length / 2), rh = 260 / rows, max = rows > 1 ? 1 : 4;
    items.forEach((it, i) => {
      const x = 30 + (i % 2) * cw, y = 54 + ((i / 2) | 0) * rh; g.fillStyle = it.color; g.fillRect(x, y - 24, 8, 30); g.fillStyle = '#ffffff'; font(g, 34, 700); g.fillText(fit(g, it.n > max ? `${it.name} · ${it.n} subagentes` : it.name, cw - 50), x + 22, y);
      const list = it.agents.length ? it.agents : Array.from({ length: it.n }, () => ({ label: '', ts: 0 }));
      list.slice(0, max).forEach((a, j) => { const yy = y + 48 + j * 44; g.fillStyle = '#ffb347'; g.beginPath(); g.arc(x + 28, yy - 8, 6, 0, 7); g.fill(); g.fillStyle = '#d5e2ef'; font(g, 29, 500); const time = a.ts ? since(a.ts) : ''; g.fillText(fit(g, a.label || 'Subagente a trabalhar', cw - 170), x + 44, yy); g.fillStyle = '#8fa6bd'; g.textAlign = 'right'; g.fillText(time, x + cw - 24, yy); g.textAlign = 'left'; });
    });
    tv.tex.needsUpdate = true;
  };
  return {
    spots: [], tables,
    tick(dt, t) {
      for (const h of holos) { h.holo.visible = h.n > 0; if (!h.n) continue; h.core.rotation.set(t * .4, t * .7, 0); h.holo.position.y = 1.28 + Math.sin(t * 1.4) * .02; h.sats.forEach((s, i) => { s.visible = i < h.n; const a = t * .9 + i / h.n * Math.PI * 2; s.position.set(Math.cos(a) * .32, 0, Math.sin(a) * .32); }); }
    },
    update({ meeting = [] }) {
      holos.forEach((h, i) => { h.n = Math.min(6, meeting[i]?.n || 0); });
      const s = JSON.stringify(meeting) + (meeting.length ? Math.floor(Date.now() / 60_000) : ''); if (s !== key) { key = s; draw(meeting); }
    },
  };
}

// -------------------------------------------------------------- servidores
// Um bastidor por comando a correr; vermelho se falhou, âmbar se ficou em segundo plano. O painel por cima diz há quanto tempo corre cada um.
export function servidores(k) {
  const { W, D } = k, cap = k.r.cap, black = k.mat('#171b22', { metalness: .4, roughness: .45 }), steel = k.mat('#454d59', { metalness: .5, roughness: .4 }), cyan = glow('#2fd4e8');
  k.floor((g, s) => { // chão técnico: placas com furos e juntas a brilhar
    g.fillStyle = '#262d38'; g.fillRect(0, 0, s, s); g.strokeStyle = '#1f7f92'; g.lineWidth = 3; g.strokeRect(0, 0, s, s); g.fillStyle = '#19202a'; for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) { g.beginPath(); g.arc(x * s / 8, y * s / 8, 3.2, 0, 7); g.fill(); }
  }, 128, .8);
  k.light('#38c8e8', 7, 7, W / 2 - .4, 2.1, D - 1.2);

  const UNITS = 9, LEDS = 3, racks = [], ledAt = [], strips = [];
  for (let i = 0; i < cap; i++) {
    const x = 1.75 + (i % 4) * 1.15, z = .85 + ((i / 4) | 0) * 1.5, g = new THREE.Group(); k.add(g, x, 0, z);
    const add = (w, h, d, m, X, Y, Z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(X, Y, Z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(.72, 2, .76, black, 0, 1.03, 0); add(.78, .06, .82, steel, 0, 2.05, 0); add(.78, .08, .82, steel, 0, .04, 0); for (const s of [-.33, .33]) add(.04, 1.92, .03, steel, s, 1.03, .39);
    const strip = add(.6, .025, .02, glow('#2a3440'), 0, 1.99, .4); strip.castShadow = false; strips.push(strip);
    for (let u = 0; u < UNITS; u++) for (let l = 0; l < LEDS; l++) ledAt.push(new THREE.Vector3(x + .13 + l * .055, .26 + u * .19, z + .402));
    const el = document.createElement('div'); el.className = 'rack-tag'; el.innerHTML = '<b></b><span></span>'; const tag = new CSS2DObject(el); tag.position.set(0, 2.12, 0); tag.center.set(.5, 1); tag.visible = false; g.add(tag); k.office.signs.push(tag);
    racks.push({ state: 'off', el, tag, strip });
  }
  const unitAt = []; for (let i = 0; i < cap; i++) for (let u = 0; u < UNITS; u++) unitAt.push(new THREE.Vector3(1.75 + (i % 4) * 1.15, .26 + u * .19, .85 + ((i / 4) | 0) * 1.5 + .385));
  const units = instances(k.group, new THREE.BoxGeometry(.58, .15, .02), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .3 }), unitAt), leds = instances(k.group, new THREE.BoxGeometry(.03, .03, .012), new THREE.MeshBasicMaterial(), ledAt);
  instances(k.group, new THREE.BoxGeometry(.24, .02, .012), k.mat('#12161c'), unitAt.map((v) => v.clone().add(new THREE.Vector3(-.14, 0, .012))));
  const C = new THREE.Color(); units.count && unitAt.forEach((_, i) => units.setColorAt(i, C.set('#363e4a'))); ledAt.forEach((_, i) => leds.setColorAt(i, C.set('#39424d')));

  // calhas de cabos por cima, com impulsos de luz quando há comandos a correr
  const rows = Math.ceil(cap / 4), pulses = [];
  for (let r = 0; r < rows; r++) {
    const z = .85 + r * 1.5 - .15; k.box(4.5, .04, .26, steel, 3.45, 2.42, z).castShadow = false; ['#2fd4e8', '#ff9d42', '#8a6bff'].forEach((c, j) => { const o = k.cyl(.018, .018, 4.5, k.mat(c), 3.45, 2.46, z - .07 + j * .07, 6); o.rotation.z = Math.PI / 2; o.castShadow = false; });
    for (let j = 0; j < 4; j++) { const p = k.box(.14, .03, .03, glow('#ffffff'), 0, 2.485, z - .07 + (j % 3) * .07); p.castShadow = false; pulses.push({ p, o: j / 4, v: .22 + (j % 3) * .06 }); }
    for (let j = 0; j < Math.min(4, cap - r * 4); j++) k.box(.05, .36, .05, k.mat('#2fd4e8'), 1.75 + j * 1.15 + .2, 2.24, z).castShadow = false;
  }
  for (const x of [1.25, 5.65]) k.box(.06, 2.42, .06, steel, x, 1.21, .4);

  // ar condicionado com ventoinhas, na parede da direita
  k.box(.42, 1.7, 1.5, k.mat('#cfd5da', { roughness: .4 }), W - .26, .85, D - 1.05); const fans = [];
  for (const y of [.5, 1.2]) { const f = new THREE.Group(); k.add(f, W - .49, y, D - 1.05); const rim = new THREE.Mesh(new THREE.TorusGeometry(.27, .025, 8, 28).rotateY(Math.PI / 2), steel); k.add(rim, W - .485, y, D - 1.05); for (let b = 0; b < 5; b++) { const a = new THREE.Group(), o = new THREE.Mesh(new THREE.BoxGeometry(.015, .22, .1), black); o.position.y = .13; o.rotation.y = .5; a.rotation.x = b / 5 * Math.PI * 2; a.add(o); f.add(a); } fans.push(f); }
  // consola e painel com os comandos
  k.box(1.5, .06, .55, steel, 3.1, .78, D - .75); for (const s of [-.65, .65]) k.box(.06, .76, .5, black, 3.1 + s, .38, D - .75); k.box(.55, .02, .18, black, 3.1, .82, D - .62);
  const nx = 3.1, nz = D - 1.15; k.box(2.9, .74, .06, black, nx, 1.3, nz); for (const s of [-1.2, 1.2]) k.box(.07, .95, .07, steel, nx + s, .47, nz - .02); const noc = k.screen(2.8, .66, 1120, 264, nx, 1.3, nz + .035);
  // luz de emergência
  const beacon = new THREE.Group(); k.add(beacon, 5.65, 2.5, .4); const domeM = glow('#5a1f22'), dome = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeM); beacon.add(dome); k.cyl(.12, .12, .05, steel, 5.65, 2.47, .4);
  const ray = new THREE.Mesh(new THREE.ConeGeometry(.32, 1.1, 16, 1, true).translate(0, -.55, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4040', transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); ray.position.y = .04; beacon.add(ray);

  let key = '', acc = 0, run = 0, fail = 0, back = 0; // back: em segundo plano
  const draw = (items) => {
    const g = noc.g; g.textAlign = 'left'; g.fillStyle = '#081016'; g.fillRect(0, 0, 1120, 264); g.fillStyle = fail ? '#ff5c5c' : '#2fd4e8'; g.fillRect(0, 0, 10, 264); font(g, 40, 700); g.fillText(run ? `${run} ${run === 1 ? 'comando a correr' : 'comandos a correr'}${back ? ` e ${back} em segundo plano` : ''}` : back ? `${back} em segundo plano` : fail ? 'Comando falhado' : 'Tudo parado', 36, 54);
    if (!items.length) { g.fillStyle = '#7f95a5'; font(g, 28, 500, true); g.fillText('à espera do próximo comando', 36, 140); }
    items.slice(0, 6).forEach((it, i) => { const x = 36 + (i % 2) * 545, y = 112 + ((i / 2) | 0) * 56; g.fillStyle = it.failed ? '#ff7a7a' : it.bg ? '#ffc061' : '#5bff9a'; font(g, 27, 500, true); g.fillText(fit(g, `${it.failed ? '✗' : it.bg ? '↻' : '›'} ${it.cmd}`, 330), x, y); g.fillStyle = '#9fb2c0'; g.textAlign = 'right'; g.fillText(it.ts ? since(it.ts) : '', x + 510, y); g.textAlign = 'left'; });
    noc.tex.needsUpdate = true;
  };
  return {
    spots: [],
    tick(dt, t) {
      for (const f of fans) f.rotation.x += dt * (run ? 9 : 2); beacon.visible = true; ray.visible = fail > 0; beacon.rotation.y = t * 4; domeM.color.set(fail ? '#ff4040' : '#5a1f22');
      for (const { p, o, v } of pulses) { p.visible = run > 0; p.position.x = 1.2 + ((t * v + o) % 1) * 4.5; }
      if ((acc += dt) < .13) return; acc = 0;
      racks.forEach((r, i) => { for (let n = 0; n < UNITS * LEDS; n++) { const j = i * UNITS * LEDS + n; if (r.state === 'off') C.set(n % 9 === 0 ? '#1f5a4a' : '#2b333d'); else if (r.state === 'fail') C.set(Math.floor(t * 3) % 2 ? '#ff3b3b' : '#4a1b1e'); else if (r.state === 'bg') C.set(Math.sin(t * 1.2 + n * .7) > .2 ? '#ffb347' : '#4a3820'); else C.set(Math.random() < .35 ? '#20463a' : n % 3 === 2 ? '#2fd4e8' : '#5bff9a'); leds.setColorAt(j, C); } });
      leds.instanceColor.needsUpdate = true;
    },
    update({ racks: items = [] }) {
      const s = JSON.stringify(items) + (items.length ? Math.floor(Date.now() / 60_000) : ''); if (s === key) return; key = s;
      back = items.filter((x) => x.bg).length; fail = items.filter((x) => x.failed).length; run = items.length - fail - back;
      racks.forEach((r, i) => {
        const it = items[i]; r.state = it ? (it.failed ? 'fail' : it.bg ? 'bg' : 'run') : 'off'; r.strip.material.color.set(r.state === 'fail' ? '#ff4040' : r.state === 'run' ? '#5bff9a' : r.state === 'bg' ? '#ffb347' : '#2a3440');
        for (let u = 0; u < UNITS; u++) units.setColorAt(i * UNITS + u, C.set(r.state === 'fail' ? '#5c2529' : '#363e4a'));
        r.tag.visible = !!it; r.el.classList.toggle('fail', !!it?.failed); r.el.classList.toggle('back', !!it?.bg); if (it) { r.el.querySelector('b').textContent = it.project; r.el.querySelector('span').textContent = it.bg ? `${it.cmd} há ${since(it.ts)}` : it.cmd; }
      });
      units.instanceColor.needsUpdate = true; draw(items);
    },
  };
}

// de trás para a frente; a última estica até ao corredor
export const RIGHT_ROOMS = [
  { id: 'arquivo', name: 'Arquivo', color: '#7a5337', build: arquivo, depth: () => 4.9 },
  { id: 'reunioes', name: 'Sala de reuniões', cap: 'meeting', color: '#33475f', build: reunioes, depth: (cap) => Math.max(4.6, 1.6 + Math.ceil(cap / 2) * 2.7) },
  { id: 'servidores', name: 'Sala de servidores', cap: 'servers', color: '#262d38', build: servidores, depth: (cap) => Math.max(4.4, 1.9 + Math.ceil(cap / 4) * 1.5) },
];
