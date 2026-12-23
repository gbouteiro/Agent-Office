// A zona comum, onde a equipa trabalha: soalho em espinha, lambril de azulejo, tapetes, estantes cheias e o canto de estar.
import * as THREE from 'three';
import { piece, recolor } from './assets.js';
import { canvasTex, instances, rng } from './kit.js';

export const SHADES = { wall: '#f8f4ea', blue: '#2f56a6', oak: '#e9cfa3' };
const tiled = (c) => { c.tex.wrapS = c.tex.wrapT = THREE.RepeatWrapping; c.tex.anisotropy = 8; return c.tex; };
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });

// carvalho claro em espinha (o desenho repete-se sem costuras)
export function chevron() {
  const c = canvasTex(512, 512), g = c.g, tones = ['#e6c796', '#e1bf8b', '#ebcfa1', '#dcb984', '#e8cb9b'], C = 128, P = 32, S = 64;
  for (let k = 0; k < 4; k++) for (let i = -3; i < 512 / P + 3; i++) {
    const up = k % 2, x = k * C, y = i * P, a = up ? S : 0, b = up ? 0 : S, id = ((i + 16) % 16) * 7 + k * 5;
    g.fillStyle = tones[id % 5]; g.beginPath(); g.moveTo(x, y + a); g.lineTo(x + C, y + b); g.lineTo(x + C, y + b + P); g.lineTo(x, y + a + P); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(120,80,40,.16)'; g.lineWidth = 1.5; g.stroke();
  }
  return tiled(c);
}

// azulejo de padrão: quatro peças fazem uma flor
function azulejo() {
  const c = canvasTex(128, 128), g = c.g; g.fillStyle = '#f7fafd'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2f5db0';
  for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { g.beginPath(); g.arc(x, y, 40, 0, 7); g.fill(); }
  g.fillStyle = '#f7fafd'; for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill(); }
  g.fillStyle = '#5b86cf'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 15 : 38; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill();
  g.fillStyle = '#f3b52e'; g.beginPath(); g.arc(64, 64, 8, 0, 7); g.fill(); g.strokeStyle = '#c3d1e6'; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128);
  return c;
}
const DADO = .96, UNIT = .32;
export function tileDado(parent, { xMin, xMax, zMin, zMax }) {
  const img = azulejo(), panel = (len, x, z, ry) => {
    const t = new THREE.CanvasTexture(img.canvas); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(len / UNIT), DADO / UNIT); t.anisotropy = 8;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, DADO), new THREE.MeshStandardMaterial({ map: t, roughness: .45 })); p.position.set(0, DADO / 2, .012); p.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len, .06, .05), M(SHADES.blue)); cap.position.set(0, DADO + .03, .025); g.add(p, cap);
  };
  panel(xMax - xMin, (xMin + xMax) / 2, zMin, 0); panel(zMax - zMin, xMin, (zMin + zMax) / 2, Math.PI / 2);
}

// tapete claro com cercadura na cor da zona
export function rugTex(color, ratio) {
  const w = 512, h = Math.round(w / ratio), c = canvasTex(w, h), g = c.g, box = (m, lw, a) => { g.globalAlpha = a; g.lineWidth = lw; g.strokeRect(m, m, w - m * 2, h - m * 2); g.globalAlpha = 1; };
  g.fillStyle = '#eef2f6'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = color; box(9, 18, .8); box(30, 3, .8);
  g.globalAlpha = .13; for (let y = 52; y < h - 40; y += 26) for (let x = 52 + (y / 26 % 2 | 0) * 13; x < w - 40; x += 26) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); }
  g.globalAlpha = 1; return c.tex;
}

// painel de azulejos pintado: o rio, a ponte e um veleiro
function mural() {
  const c = canvasTex(768, 384), g = c.g, blue = (a) => `rgba(36,80,164,${a})`; g.fillStyle = '#f7fafd'; g.fillRect(0, 0, 768, 384);
  const sky = g.createLinearGradient(0, 40, 0, 230); sky.addColorStop(0, blue(.34)); sky.addColorStop(1, blue(.03)); g.fillStyle = sky; g.fillRect(40, 40, 688, 190);
  g.fillStyle = '#f7fafd'; g.beginPath(); g.arc(590, 108, 32, 0, 7); g.fill(); g.fillStyle = blue(.3); g.beginPath(); g.moveTo(40, 232); for (let x = 40; x <= 728; x += 12) g.lineTo(x, 206 - 22 * Math.sin(x * .011) - 9 * Math.sin(x * .031)); g.lineTo(728, 232); g.fill();
  g.fillStyle = blue(.18); g.fillRect(40, 230, 688, 114); g.strokeStyle = blue(.55); g.lineWidth = 3; for (let y = 246; y < 340; y += 15) for (let x = 50 + (y % 2) * 22; x < 700; x += 62) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 8, x + 28, y); g.stroke(); }
  g.strokeStyle = blue(.95); g.lineWidth = 5; g.beginPath(); g.moveTo(40, 192); g.lineTo(470, 192); g.stroke(); for (const x of [150, 340]) { g.fillStyle = blue(.95); g.fillRect(x - 5, 78, 10, 160); } g.lineWidth = 3; g.beginPath(); g.moveTo(40, 186); g.quadraticCurveTo(110, 160, 150, 80); g.quadraticCurveTo(245, 268, 340, 80); g.quadraticCurveTo(380, 160, 470, 188); g.stroke(); g.lineWidth = 1.5; for (let x = 170; x < 330; x += 16) { const u = (x - 150) / 190, y = (1 - u) ** 2 * 80 + 2 * u * (1 - u) * 268 + u * u * 80; g.beginPath(); g.moveTo(x, y); g.lineTo(x, 192); g.stroke(); }
  g.fillStyle = blue(.95); g.beginPath(); g.moveTo(540, 288); g.lineTo(668, 288); g.lineTo(644, 316); g.lineTo(562, 316); g.fill(); g.fillRect(601, 150, 5, 140); g.beginPath(); g.moveTo(610, 156); g.quadraticCurveTo(672, 220, 664, 276); g.lineTo(610, 276); g.fill(); g.fillStyle = blue(.5); g.beginPath(); g.moveTo(596, 172); g.quadraticCurveTo(556, 224, 548, 276); g.lineTo(596, 276); g.fill();
  g.strokeStyle = blue(.9); g.lineWidth = 10; g.strokeRect(18, 18, 732, 348); g.lineWidth = 3; g.strokeRect(36, 36, 696, 312); g.fillStyle = '#f3b52e'; for (const [x, y] of [[18, 18], [750, 18], [18, 366], [750, 366]]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(120,140,175,.45)'; g.lineWidth = 1.5; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 384); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(768, i * 64); g.stroke(); }
  return c.tex;
}

export function commonArea(office, { xMin, xMax, zMin, zMax, deskL, deskR, loungeX0, lx, lastAisle }) {
  const root = office.lowpoly, wood = { wood: SHADES.oak, woodDark: '#d8b885' }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (name, x, z, ry = 0, colors = wood, y = 0) => { const o = recolor(piece(name), colors); o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o; };
  const mesh = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m.isMaterial ? m : M(m)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; };

  // estar: sofá azul, poltrona amarela e tapete a condizer
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.5), new THREE.MeshStandardMaterial({ map: rugTex('#f0b43a', 1.6), roughness: 1 })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(lx + .1, .008, 3.25); carpet.receiveShadow = true; root.add(carpet);
  put('loungeSofa', lx + 1.75, 3.25, -Math.PI / 2, { ...wood, carpet: '#3f69b8' }); put('tableCoffee', lx + .1, 3.25, Math.PI / 2); put('loungeChairRelax', lx - 1.5, 3.7, Math.PI * .62, { ...wood, carpet: '#f0b43a', metal: '#5c6675' });
  put('books', lx + .1, 3.05, .4, {}, .46); put('lampRoundFloor', lx + 1.95, 4.5, 0, { metal: '#5c6675' });
  const glow = new THREE.PointLight('#ffc98a', 6, 6, 1.6); glow.position.set(lx + 1.95, 1.7, 4.5); glow.userData.base = 6; root.add(glow); office.lights.push(glow);

  // parede do fundo: rádio, estantes e painel pintado
  const side = put('kitchenCabinet', loungeX0 + 1, zMin + .45), top = side.userData.size.y, radio = put('radio', loungeX0 + .85, zMin + .4, 0, {}, top); office.hotspots.push({ object: radio, action: 'radio' }); put('plantSmall2', loungeX0 + 1.25, zMin + .4, 0, {}, top);
  const cases = [put('bookcaseClosedWide', loungeX0 + 2.9, zMin + .3), put('bookcaseClosedWide', xMin + .3, zMax - 1.4, Math.PI / 2), put('bookcaseOpen', deskL - 1.6, zMin + .3), put('bookcaseOpen', deskR + 1.4, zMin + .3)];
  const frame = mesh(new THREE.BoxGeometry(2.56, 1.31, .05), '#fbfaf5', loungeX0 + 2.55, 2.28, zMin + .03), art = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.21), new THREE.MeshStandardMaterial({ map: mural(), roughness: .4 })); art.position.z = .028; frame.add(art);
  fillShelves(root, cases);

  // plantas nos cantos, em vasos altos
  for (const [x, z, s] of [[xMin + .5, zMin + .5, 2.5], [xMax - .5, zMax - .55, 2.7], [xMin + .5, zMax - .45, 2.4]]) { const p = recolor(piece('pottedPlant', { scale: s }), { wood: '#f7f3e8', woodDark: '#8a6a4e' }); p.position.set(x, 0, z); p.rotation.y = x * 3; root.add(p); }

  // floreira comprida a fechar a sala do lado do corredor (daqui só se sai pela direita)
  const x0 = xMin + 1.5, x1 = loungeX0 + .4, fz = zMax - .34, len = x1 - x0, n = Math.max(1, Math.round(len / 2.4)), r = rng(19), leaves = [[], [], []], flowers = [];
  for (let i = 0; i < n; i++) { const w = len / n - .14, cx = x0 + (i + .5) * len / n; mesh(new THREE.BoxGeometry(w, .42, .4), SHADES.wall, cx, .21, fz); mesh(new THREE.BoxGeometry(w + .05, .06, .46), SHADES.oak, cx, .44, fz); for (let k = 0; k < w / .13; k++) { const p = V(cx - w / 2 + .1 + k * .13, .5 + r() * .12, fz + (r() - .5) * .24); leaves[k % 3].push(p); if (r() < .3) flowers.push(p.clone().add(V(0, .15, .03))); } }
  ['#5f9f55', '#79b064', '#4d8a4c'].forEach((c, i) => { instances(root, new THREE.IcosahedronGeometry(.15, 0).scale(1, 1.25, 1), M(c), leaves[i]).castShadow = true; }); instances(root, new THREE.IcosahedronGeometry(.045, 0), M('#f0b43a'), flowers);

  // sobrando espaço à frente das secretárias: uma mesa redonda com pufes
  const cz = (lastAisle + fz) / 2 + .35, cx = (deskL + deskR) / 2;
  if (fz - lastAisle > 2.5) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshStandardMaterial({ map: azulejoRug(), roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.set(cx, .008, cz); m.receiveShadow = true; root.add(m);
    const t = put('tableRound', cx, cz); t.scale.multiplyScalar(.62); put('plantSmall1', cx, cz, 0, {}, t.userData.size.y * .62);
    for (const [a, c] of [[.1, '#f0b43a'], [2.2, '#3f69b8'], [4.1, '#c9d8ee']]) { const p = mesh(new THREE.CylinderGeometry(.27, .29, .34, 18), c, cx + Math.cos(a) * .98, .17, cz + Math.sin(a) * .72); p.name = 'pufe'; }
    office.loungeSpots.push({ pos: V(cx + 1.75, 0, cz), face: -Math.PI / 2, mode: 'stand', kind: 'sala' });
  }
}
function azulejoRug() {
  const c = canvasTex(256, 256), g = c.g, ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }; ring(128, '#3f69b8'); ring(114, '#eef2f6'); ring(106, '#3f69b8'); ring(102, '#eef2f6');
  g.fillStyle = '#3f69b8'; for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i / 12 * Math.PI * 2); g.beginPath(); g.ellipse(0, -72, 9, 24, 0, 0, 7); g.fill(); g.restore(); } return c.tex;
}

// livros e caixas nas prateleiras; as alturas são as do modelo
const SHELVES = { bookcaseClosedWide: [.14, .62, 1.1], bookcaseOpen: [.26, .74, 1.22] };
function fillShelves(root, cases) {
  const r = rng(43), colors = ['#3f69b8', '#f0b43a', '#f7f3e8', '#c2553a', '#5f9f55', '#8fb0dd'], at = colors.map(() => []), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (const c of cases) {
    c.updateMatrix(); const s = c.userData.size, W = s.x - .16;
    for (const y of SHELVES[c.name]) { let x = -W / 2 + .04; while (x < W / 2 - .06) { if (r() < .12) { x += .12 + r() * .14; continue; } const w = .035 + r() * .035, h = .2 + r() * .12; at[Math.floor(r() * colors.length)].push(m.compose(V3(x + w / 2, y + h / 2, 0), q, V3(w, h, .2)).clone().premultiply(new THREE.Matrix4().compose(c.position, c.quaternion, V3(1, 1, 1)))); x += w + .006; } }
  }
  const box = new THREE.BoxGeometry(1, 1, 1); at.forEach((list, i) => { if (!list.length) return; const o = new THREE.InstancedMesh(box, M(colors[i]), list.length); list.forEach((x, k) => o.setMatrixAt(k, x)); root.add(o); });
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
