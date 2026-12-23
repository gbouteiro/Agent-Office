// Salas da fila da frente: receção, biblioteca, copa, sala de jogos e ginásio.
// Cada sala é construída em coordenadas locais (x de 0 a W, z de 0 a D, porta para o corredor em z = 0)
// e devolve: spots (lugares para os trabalhadores, em coordenadas do mundo), tick (animações) e update (dados).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { piece, loadGLTF } from './assets.js';

export const FRONT_DEPTH = 5.6;

// aleatório previsível (as estantes ficam sempre iguais)
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function canvasTex(w, h) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { canvas, g: canvas.getContext('2d'), tex };
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ajuda a construir uma sala em coordenadas locais
class Kit {
  constructor(office, r, group) {
    this.office = office; this.r = r; this.group = group;
    this.W = r.x1 - r.x0; this.D = r.z1 - r.z0;
  }
  mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .8, ...o }); }
  add(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; this.group.add(o); return o; }
  mesh(geo, m, x, y, z, ry = 0) {
    const o = new THREE.Mesh(geo, m.isMaterial ? m : this.mat(m));
    o.castShadow = o.receiveShadow = true; return this.add(o, x, y, z, ry);
  }
  box(w, h, d, m, x, y, z, ry = 0) { return this.mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, ry); }
  cyl(rt, rb, h, m, x, y, z, seg = 16) { return this.mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z); }
  ball(rad, m, x, y, z, seg = 16) { return this.mesh(new THREE.SphereGeometry(rad, seg, Math.max(8, seg * .7 | 0)), m, x, y, z); }
  piece(name, x, z, ry = 0, y = 0) { return this.add(piece(name), x, y, z, ry); }
  world(x, z, y = 0) { return new THREE.Vector3(this.r.x0 + x, y, this.r.z0 + z); }
  // lugar para um trabalhador (por omissão: de pé, forçado pela sala)
  spot(x, z, face, extra = {}) { return { pos: this.world(x, z, extra.y || 0), face, mode: 'stand', force: true, ...extra }; }
  light(color, intensity, dist, x, y, z) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.set(x, y, z); l.userData.base = intensity;
    this.group.add(l); this.office.lights.push(l); return l;
  }
  // ecrã/quadro com textura de canvas (não é afetado pela luz)
  screen(w, h, cw, ch, x, y, z, ry = 0) {
    const c = canvasTex(cw, ch);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: c.tex, toneMapped: false }));
    this.add(m, x, y, z, ry); return { ...c, mesh: m };
  }
  floor(draw, size, tile) {
    const c = canvasTex(size, size); draw(c.g, size);
    c.tex.wrapS = c.tex.wrapT = THREE.RepeatWrapping; c.tex.repeat.set(this.W / tile, this.D / tile);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D), new THREE.MeshStandardMaterial({ map: c.tex, roughness: .85 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true; this.add(m, this.W / 2, .003, this.D / 2);
  }
}

// personagem fixa da sala (rececionista)
async function npc(model) {
  const gltf = await loadGLTF(`/models/characters/${model}.glb`);
  const m = cloneSkinned(gltf.scene); m.scale.setScalar(1.65);
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(m); const acts = {};
  for (const a of gltf.animations) acts[a.name] = mixer.clipAction(a);
  const n = { model: m, mixer, cur: null };
  n.play = (name) => { const a = acts[name]; if (!a || n.cur === a) return; a.reset().fadeIn(.3).play(); n.cur?.fadeOut(.3); n.cur = a; };
  n.play('idle');
  return n;
}

// pequenas partículas de vapor (café, canecas)
class Steam {
  constructor(kit, n = 10) {
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, depthWrite: false });
    this.parts = Array.from({ length: n }, () => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), this.mat.clone()); p.visible = false; kit.group.add(p);
      return { m: p, life: 0 };
    });
  }
  emit(x, y, z) {
    const p = this.parts.find((q) => q.life <= 0); if (!p) return;
    p.life = 1; p.x = x + (Math.random() - .5) * .04; p.y = y; p.z = z + (Math.random() - .5) * .04; p.m.visible = true;
  }
  tick(dt) {
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt * .7; p.y += dt * .28;
      p.m.position.set(p.x + Math.sin(p.life * 7) * .02, p.y, p.z);
      p.m.scale.setScalar(1 + (1 - p.life) * 1.6); p.m.material.opacity = Math.max(0, p.life) * .45;
      if (p.life <= 0) p.m.visible = false;
    }
  }
}

// ------------------------------------------------------------------ receção
function rececao(k) {
  const { W } = k; const ENT = 3.6; // z da entrada na parede esquerda
  k.floor((g, s) => {
    g.fillStyle = '#ece6dc'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#d6cfc3'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
    g.globalAlpha = .08; g.strokeStyle = '#8a7f70'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(Math.random() * s, 0); g.bezierCurveTo(s * .3, s * .5, s * .7, s * .2, Math.random() * s, s); g.stroke(); }
  }, 256, 1.2);

  // portas de vidro automáticas
  const glass = new THREE.MeshStandardMaterial({ color: '#cfeaf5', transparent: true, opacity: .32, roughness: .05, metalness: .3, depthWrite: false });
  const frame = k.mat('#2f2b28', { roughness: .4, metalness: .4 });
  const panes = [-1, 1].map((s) => { const p = k.box(.04, 2.05, .7, glass, 0, 1.06, ENT + s * .35); p.castShadow = false; p.userData.s = s; return p; });
  for (const p of panes) { const h = k.box(.05, .5, .03, frame, 0, 1.05, 0); p.add(h); h.position.set(0, 0, -p.userData.s * .3); }
  k.box(.16, .16, 1.65, frame, 0, 2.17, ENT);
  for (const s of [-1, 1]) k.box(.16, 2.25, .08, frame, 0, 1.12, ENT + s * .78);
  const entSign = k.screen(1.2, .26, 256, 56, -.09, 2.45, ENT, -Math.PI / 2);
  entSign.g.fillStyle = '#1d1b19'; entSign.g.fillRect(0, 0, 256, 56); entSign.g.fillStyle = '#fbf6ee'; entSign.g.font = '700 30px "Space Grotesk", sans-serif';
  entSign.g.textAlign = 'center'; entSign.g.fillText('ENTRADA', 128, 39); entSign.tex.needsUpdate = true;
  // lá fora: pátio, tapete, caminho e vasos
  k.box(2.6, .5, 2.6, k.mat('#5b4636', { roughness: 1 }), -1.3, -.26, ENT).castShadow = false;
  k.box(2.6, .04, 2.6, k.mat('#cbc3b4', { roughness: .95 }), -1.3, -.005, ENT).castShadow = false;
  k.box(.8, .02, 1.25, k.mat('#8b3a2e', { roughness: 1 }), -.55, .02, ENT).castShadow = false;
  for (let i = 0; i < 3; i++) k.box(.5, .03, .62, k.mat('#a59c8c'), -1.35 - i * .55, .02, ENT + (i % 2 ? .08 : -.08)).castShadow = false;
  k.piece('pottedPlant', -.45, ENT - 1.1); k.piece('pottedPlant', -.45, ENT + 1.1, 1.3);

  // balcão
  const wood = k.mat('#7a5a40'), stone = k.mat('#f2ece2', { roughness: .35 }), accent = k.mat('#d9774b');
  const cx = 3.3, zc = 2.6, L = 2.6;
  k.box(.6, 1.0, L, wood, cx, .5, zc);
  k.box(.76, .06, L + .12, stone, cx - .05, 1.03, zc);
  k.box(.03, .2, L - .2, accent, cx - .31, .82, zc);
  const front = k.screen(L - .4, .3, 512, 64, cx - .312, .5, zc, -Math.PI / 2);
  front.g.fillStyle = '#7a5a40'; front.g.fillRect(0, 0, 512, 64); front.g.fillStyle = '#fbf6ee'; front.g.font = '700 40px "Space Grotesk", sans-serif';
  front.g.textAlign = 'center'; front.g.fillText('R E C E Ç Ã O', 256, 46); front.tex.needsUpdate = true;
  k.piece('computerScreen', cx + .12, 2.05, Math.PI / 2, 1.06);
  const gold = k.mat('#e2b33c', { metalness: .8, roughness: .25 });
  k.cyl(.06, .07, .02, gold, cx - .16, 1.07, 3.15);
  k.mesh(new THREE.SphereGeometry(.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold, cx - .16, 1.08, 3.15);
  for (let i = 0; i < 3; i++) k.box(.2, .012, .13, k.mat(i % 2 ? '#f7f1e3' : '#efe2c9'), cx + .05, 1.068 + i * .013, 1.55 + i * .01, i * .1);
  k.piece('plantSmall1', cx, 3.72, 0, 1.06);

  // rececionista
  const desk = { npc: null };
  npc('mini_female_b').then((n) => { desk.npc = n; k.add(n.model, 4.05, 0, 2.55, -Math.PI / 2); });

  // fila: postes com corda
  const chrome = k.mat('#c9ccd1', { metalness: .9, roughness: .2 });
  const posts = [[.95, 2.0], [1.75, 2.0], [2.55, 2.0]];
  for (const [x, z] of posts) { k.cyl(.025, .025, .9, chrome, x, .45, z, 10); k.cyl(.12, .14, .03, chrome, x, .015, z, 16); k.ball(.04, chrome, x, .92, z, 10); }
  const rope = k.mat('#a3322e', { roughness: .5 });
  for (let i = 0; i < posts.length - 1; i++) {
    const [a, b] = [posts[i], posts[i + 1]];
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], .86, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, .62, a[1]), new THREE.Vector3(b[0], .86, b[1]));
    k.mesh(new THREE.TubeGeometry(curve, 16, .018, 6), rope, 0, 0, 0);
  }

  // cacifos do correio (um envelope por chat importado)
  const mbW = 1.4, cols = 4, rows = 4, cellW = mbW / cols, cellH = .36, mbX = .95, mbY0 = .45;
  const mw = k.mat('#8a6a4f');
  k.box(mbW + .08, rows * cellH + .1, .36, mw, mbX, mbY0 + rows * cellH / 2, .3);
  const holeM = k.mat('#3a2c22');
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = mbX - mbW / 2 + cellW * (c + .5), y = mbY0 + cellH * (r + .5);
    k.box(cellW - .05, cellH - .05, .02, holeM, x, y, .485);
    const env = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.BoxGeometry(.24, .15, .015), k.mat('#f7f1e3')); env.add(paper);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.24, .035, .017), k.mat('#d9774b')); stripe.position.y = .03; env.add(stripe);
    env.rotation.x = -.25; env.visible = false; k.add(env, x, y - .02, .52);
    cells.push({ env, stripe, pos: new THREE.Vector3(x, y - .02, .52) });
  }
  const mbTitle = k.screen(mbW, .22, 256, 40, mbX, mbY0 + rows * cellH + .2, .3);
  mbTitle.g.fillStyle = '#3d3530'; mbTitle.g.fillRect(0, 0, 256, 40); mbTitle.g.fillStyle = '#fbf6ee'; mbTitle.g.font = '600 24px "Space Grotesk", sans-serif';
  mbTitle.g.textAlign = 'center'; mbTitle.g.fillText('Correio · chats', 128, 28); mbTitle.tex.needsUpdate = true;

  // painel com relógio e contagem de chats
  k.cyl(.04, .04, 1.4, k.mat('#2f2b28'), 4.05, .7, .3);
  k.box(1.1, 1.05, .06, k.mat('#2f2b28'), 4.05, 1.85, .3);
  const panel = k.screen(1.0, .95, 256, 244, 4.05, 1.85, .335);
  let chatCount = 0, lastSec = -1;
  const drawPanel = () => {
    const g = panel.g; const now = new Date();
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, 256, 244);
    const cx2 = 128, cy = 92, R = 70;
    g.strokeStyle = '#1d1b19'; g.lineWidth = 5; g.beginPath(); g.arc(cx2, cy, R, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 2 : 4; g.beginPath(); g.moveTo(cx2 + Math.sin(a) * (R - 6), cy - Math.cos(a) * (R - 6)); g.lineTo(cx2 + Math.sin(a) * (R - 15), cy - Math.cos(a) * (R - 15)); g.stroke(); }
    const hand = (a, len, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx2, cy); g.lineTo(cx2 + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
    const h = now.getHours() % 12 + now.getMinutes() / 60, m = now.getMinutes() + now.getSeconds() / 60;
    hand(h / 12 * Math.PI * 2, 38, 6, '#1d1b19'); hand(m / 60 * Math.PI * 2, 56, 4, '#1d1b19'); hand(now.getSeconds() / 60 * Math.PI * 2, 60, 2, '#d9774b');
    g.fillStyle = '#d9774b'; g.beginPath(); g.arc(cx2, cy, 5, 0, 7); g.fill();
    g.fillStyle = '#1d1b19'; g.font = '700 26px "Space Grotesk", sans-serif'; g.textAlign = 'center';
    g.fillText(`${chatCount} chat${chatCount === 1 ? '' : 's'}`, 128, 200);
    g.fillStyle = '#847b72'; g.font = '500 17px "Space Grotesk", sans-serif'; g.fillText('importados da app Claude', 128, 226);
    panel.tex.needsUpdate = true;
  };

  // banco de espera, mesinha e planta
  const benchM = k.mat('#4f7fd1', { roughness: .6 }), legM = k.mat('#2f2b28');
  k.box(1.7, .1, .48, benchM, 2.1, .46, 5.1); k.box(1.7, .5, .08, benchM, 2.1, .76, 5.32);
  for (const x of [1.35, 2.85]) for (const z of [4.92, 5.28]) k.box(.05, .42, .05, legM, x, .21, z);
  k.cyl(.28, .28, .04, k.mat('#efe8dc'), .7, .5, 5.05, 20); k.cyl(.03, .03, .48, legM, .7, .25, 5.05, 8);
  for (let i = 0; i < 3; i++) k.box(.22, .01, .3, k.mat(['#c2485d', '#4f7fd1', '#e8d08f'][i]), .7 + (i - 1) * .04, .53 + i * .011, 5.05, i * .4);
  k.piece('pottedPlant', 4.3, 5.1, .5);

  // expositor do jornal do dia: clicar abre o jornal
  const stand = new THREE.Group(); k.add(stand, 3.5, 0, 4.95);
  const standM = k.mat('#8b3a2e', { roughness: .5 });
  const part = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; stand.add(o); return o; };
  part(new THREE.BoxGeometry(.62, .7, .4), standM, 0, .35, 0);
  part(new THREE.BoxGeometry(.72, .05, .72), standM, 0, .86, 0, .6);
  for (let i = 0; i < 3; i++) part(new THREE.BoxGeometry(.56, .012, .6), k.mat('#e9e2d3'), 0, .9 + i * .014, .01, .6);
  const paper = canvasTex(320, 340);
  part(new THREE.PlaneGeometry(.56, .6), new THREE.MeshBasicMaterial({ map: paper.tex, toneMapped: false }), 0, .945, .018, .6 - Math.PI / 2);
  k.office.hotspots.push({ object: stand, action: 'jornal' });
  const drawPaper = (j) => {
    const g = paper.g; g.fillStyle = '#f7f1e3'; g.fillRect(0, 0, 320, 340);
    g.fillStyle = '#1d1b19'; g.textAlign = 'center'; g.font = '700 42px "Space Grotesk", sans-serif'; g.fillText('O Escritório', 160, 46);
    g.fillRect(14, 58, 292, 3); g.font = '500 17px "Space Grotesk", sans-serif';
    g.fillText(new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' }), 160, 82); g.fillRect(14, 92, 292, 2);
    const n = j?.today.done || 0;
    g.fillStyle = '#b85a31'; g.font = '700 84px "Space Grotesk", sans-serif'; g.fillText(String(n), 160, 176);
    g.fillStyle = '#1d1b19'; g.font = '700 23px "Space Grotesk", sans-serif'; g.fillText(n === 1 ? 'tarefa concluída hoje' : 'tarefas concluídas hoje', 160, 210);
    g.textAlign = 'left'; g.fillStyle = '#b9b0a0';
    for (let c = 0; c < 2; c++) for (let i = 0; i < 8; i++) g.fillRect(16 + c * 150, 232 + i * 12, i === 7 ? 70 : 138, 5);
    paper.tex.needsUpdate = true;
  };
  drawPaper(null);

  // envelope a voar da porta para o cacifo
  const flying = [];
  const flyEnv = new THREE.Group();
  const deliver = (color) => {
    const free = cells.find((c) => !c.env.visible) || cells[cells.length - 1];
    const g = new THREE.Group();
    const paper = new THREE.Mesh(new THREE.BoxGeometry(.24, .15, .015), k.mat('#f7f1e3')); g.add(paper);
    const st = new THREE.Mesh(new THREE.BoxGeometry(.24, .035, .017), k.mat(color || '#d9774b')); st.position.y = .03; g.add(st);
    k.add(g, -.8, 1.3, ENT); flying.push({ g, t: 0, from: new THREE.Vector3(-.8, 1.3, ENT), to: free.pos.clone() });
  };
  k.group.add(flyEnv);

  const spots = [k.spot(2.55, 2.6, Math.PI / 2), k.spot(1.8, 2.72, Math.PI / 2), k.spot(1.05, 2.85, Math.PI / 2)];
  let open = 0;
  return {
    spots, deliver,
    entranceOut: k.world(-1.9, ENT), entranceIn: k.world(.9, ENT),
    tick(dt, t, occ, near) {
      const want = near(0, ENT, 1.9) ? 1 : 0;
      open += (want - open) * Math.min(1, dt * 5);
      for (const p of panes) p.position.z = ENT + p.userData.s * (.35 + open * .68);
      if (desk.npc) {
        desk.npc.play(occ(0) ? ((t % 4) < 1.6 ? 'interact-left' : 'emote-yes') : ((t % 9) < 1.2 ? 'interact-right' : 'idle'));
        desk.npc.mixer.update(dt);
      }
      const sec = Math.floor(Date.now() / 1000); if (sec !== lastSec) { lastSec = sec; drawPanel(); }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i]; f.t += dt / 1.4; const u = Math.min(1, f.t);
        f.g.position.lerpVectors(f.from, f.to, u); f.g.position.y += Math.sin(u * Math.PI) * .9;
        f.g.rotation.set(-.25 * u, (1 - u) * 6, Math.sin(u * 12) * .3 * (1 - u));
        if (u >= 1) { f.g.parent.remove(f.g); flying.splice(i, 1); this._pending?.(); }
      }
    },
    update(data) {
      const jk = `${new Date().toDateString()}|${data.journal?.today.done}`;
      if (jk !== this._jk) { this._jk = jk; drawPaper(data.journal); }
      const chats = data.chats || [];
      const key = chats.map((c) => c.color).join(',');
      if (key === this._key) return; this._key = key;
      chatCount = chats.length; lastSec = -1;
      const apply = () => cells.forEach((c, i) => { c.env.visible = i < chats.length; if (chats[i]) c.stripe.material.color.set(chats[i].color); });
      if (flying.length) this._pending = () => { apply(); this._pending = null; }; else apply();
    },
  };
}

// --------------------------------------------------------------- biblioteca
function biblioteca(k) {
  const { W, D } = k; const rand = rng(7);
  k.floor((g, s) => {
    g.fillStyle = '#2f4a3c'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(214,190,120,.22)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(s / 2, 8); g.lineTo(s - 8, s / 2); g.lineTo(s / 2, s - 8); g.lineTo(8, s / 2); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(214,190,120,.25)'; g.beginPath(); g.arc(s / 2, s / 2, 6, 0, 7); g.fill();
  }, 128, 1.1);
  k.piece('rugRound', 2.7, 2.6);

  // estantes nas paredes laterais, cheias de livros (InstancedMesh: uma só chamada de desenho)
  const wood = k.mat('#6b4a33'), woodD = k.mat('#4e3524');
  const levels = [.12, .58, 1.04, 1.5, 1.96], H = 2.4, Z0 = .55, Z1 = D - .35, L = Z1 - Z0;
  const books = [];
  for (const side of [0, 1]) {
    const x = side ? W - .22 : .22, dir = side ? -1 : 1; // dir: para onde a estante está virada
    k.box(.05, H, L, woodD, x - dir * .18, H / 2, (Z0 + Z1) / 2);
    for (const y of [...levels, H - .02]) k.box(.4, .04, L, wood, x, y, (Z0 + Z1) / 2);
    for (const z of [Z0, (Z0 + Z1) / 2, Z1]) k.box(.4, H, .05, wood, x, H / 2, z);
    for (const y of levels) {
      let z = Z0 + .05;
      while (z < Z1 - .08) {
        if (Math.abs(z - (Z0 + Z1) / 2) < .06) { z += .07; continue; }
        const w = .035 + rand() * .045, h = .26 + rand() * .14, d = .24 + rand() * .07;
        if (rand() < .06) { z += w + .05; continue; }
        const tilt = rand() < .05 ? (rand() - .5) * .5 : 0;
        books.push({ x: x + dir * (.17 - d / 2), y: y + .02 + h / 2, z: z + w / 2, w, h, d, tilt });
        z += w + .004;
      }
    }
  }
  const palette = ['#8c2f2a', '#2f5b8c', '#3f7a4f', '#c9a227', '#5b3f7a', '#d9774b', '#e8e0cc', '#2c2f36', '#7a4f2f', '#3d8a8a'];
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .7 }), books.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  books.forEach((b, i) => {
    q.setFromEuler(new THREE.Euler(b.tilt, 0, 0));
    mtx.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.d, b.h, b.w));
    inst.setMatrixAt(i, mtx); inst.setColorAt(i, col.set(palette[(rand() * palette.length) | 0]));
  });
  inst.castShadow = inst.receiveShadow = true; k.group.add(inst);

  // escada de biblioteca que desliza ao longo da estante da direita
  const brass = k.mat('#b8913a', { metalness: .7, roughness: .3 });
  k.cyl(.02, .02, L, brass, W - .45, H - .1, (Z0 + Z1) / 2, 8).rotation.x = Math.PI / 2;
  const ladder = new THREE.Group(); k.group.add(ladder);
  const lw = k.mat('#8a6a4f');
  for (const dz of [-.22, .22]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.55, .05), lw); rail.position.set(0, 1.2, dz); rail.castShadow = true; ladder.add(rail); }
  for (let i = 0; i < 7; i++) { const rung = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .44, 8), lw); rung.rotation.x = Math.PI / 2; rung.position.set(0, .3 + i * .32, 0); ladder.add(rung); }
  ladder.rotation.z = -.28; ladder.position.set(W - .95, 0, 2);

  // catálogo de fichas e estante fechada junto à porta
  k.box(1.5, 1.0, .45, wood, 1.05, .5, .32);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    k.box(.24, .19, .02, k.mat('#8a6a4f'), .51 + c * .27, .15 + r * .23, .555);
    k.ball(.018, brass, .51 + c * .27, .15 + r * .23, .57, 8);
  }
  k.piece('plantSmall2', .65, .32, 0, 1.0); k.piece('books', 1.4, .32, .3, 1.0);
  k.piece('bookcaseClosedWide', 4.35, .3);

  // mesa de leitura com candeeiros verdes
  const tx = 2.7, tz = 2.6;
  k.box(2.2, .06, 1.0, k.mat('#5e3d26', { roughness: .5 }), tx, .76, tz);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) k.box(.07, .73, .07, woodD, tx + dx * 1.0, .365, tz + dz * .42);
  const shadeM = k.mat('#1f6b4f', { emissive: '#0f3a2a', emissiveIntensity: .4, roughness: .3 });
  for (const lx of [2.2, 3.2]) {
    k.cyl(.07, .08, .02, brass, lx, .8, tz, 14); k.cyl(.01, .01, .3, brass, lx, .95, tz, 6);
    k.box(.32, .07, .14, shadeM, lx, 1.12, tz);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(.28, .1), new THREE.MeshBasicMaterial({ color: '#ffe7a8' })); glow.rotation.x = Math.PI / 2; k.add(glow, lx, 1.083, tz);
  }
  k.light('#ffdca0', 5, 5, tx, 1.9, tz);
  const seats = [[2.15, 1.85, 0], [3.25, 1.85, 0], [2.15, 3.35, Math.PI], [3.25, 3.35, Math.PI]];
  for (const [x, z, f] of seats) k.piece('chairDesk', x, z, f);
  // um livro aberto em frente de cada lugar ocupado, com uma página a virar
  const openBooks = seats.map(([x, z, f]) => {
    const g = new THREE.Group(); const bz = z + (f === 0 ? .42 : -.42);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(.34, .015, .24), k.mat('#8c2f2a')); g.add(cover);
    for (const s of [-1, 1]) { const pg = new THREE.Mesh(new THREE.BoxGeometry(.16, .012, .22), k.mat('#f4ecd8')); pg.position.set(s * .083, .012, 0); pg.rotation.z = -s * .06; g.add(pg); }
    const pivot = new THREE.Group(); pivot.position.y = .02; g.add(pivot);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(.16, .22), new THREE.MeshStandardMaterial({ color: '#fbf6ea', side: THREE.DoubleSide })); leaf.rotation.x = -Math.PI / 2; leaf.position.x = .08; pivot.add(leaf);
    g.rotation.y = f; g.scale.setScalar(.001); k.add(g, x, .8, bz, f);
    return { g, pivot, phase: Math.random() * 5 };
  });

  // canto de leitura: cadeirão, candeeiro e mesinha
  const nookFace = Math.atan2(2.7 - 4.55, 2.6 - 4.75);
  k.piece('loungeChairRelax', 4.55, 4.75, nookFace);
  k.piece('lampRoundFloor', 5.05, 5.25);
  k.light('#ffc98a', 3, 3, 5.05, 1.6, 5.25);
  k.cyl(.22, .22, .03, wood, 5.0, .55, 4.05, 18); k.cyl(.03, .03, .54, woodD, 5.0, .27, 4.05, 8);
  k.piece('books', 5.0, 4.05, .6, .565);

  // globo a rodar
  const globeTex = canvasTex(256, 128); const gg = globeTex.g;
  gg.fillStyle = '#3f78a8'; gg.fillRect(0, 0, 256, 128); gg.fillStyle = '#7fae6a';
  const gr = rng(3); for (let i = 0; i < 16; i++) { gg.beginPath(); gg.ellipse(gr() * 256, 20 + gr() * 88, 10 + gr() * 26, 6 + gr() * 16, gr() * 3, 0, 7); gg.fill(); }
  globeTex.tex.needsUpdate = true;
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const leg = k.cyl(.015, .015, .75, woodD, 1.05 + Math.sin(a) * .14, .36, 4.95 + Math.cos(a) * .14, 6); leg.rotation.set(Math.cos(a) * .2, 0, -Math.sin(a) * .2); }
  const globePivot = new THREE.Group(); globePivot.rotation.z = .41; k.add(globePivot, 1.05, 1.02, 4.95);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(.26, 28, 18), new THREE.MeshStandardMaterial({ map: globeTex.tex, roughness: .5 })); globe.castShadow = true; globePivot.add(globe);
  const mer = new THREE.Mesh(new THREE.TorusGeometry(.29, .012, 6, 40, Math.PI), brass); mer.rotation.y = Math.PI / 2; mer.rotation.x = Math.PI / 2; globePivot.add(mer);

  // posto de pesquisa (web): ecrã com uma pesquisa animada
  k.box(.5, 1.0, .5, k.mat('#3d3530'), 1.0, .5, 3.95);
  k.box(.08, .5, .66, k.mat('#2c2f36'), 1.06, 1.3, 3.95);
  const kiosk = k.screen(.6, .42, 256, 180, 1.105, 1.3, 3.95, Math.PI / 2);
  let kAcc = 0, kT = 0;
  const drawKiosk = (busy) => {
    const g = kiosk.g; g.fillStyle = '#f7f4ee'; g.fillRect(0, 0, 256, 180);
    g.fillStyle = '#d9774b'; g.fillRect(0, 0, 256, 18); g.fillStyle = '#fff'; g.font = '600 12px "Space Grotesk", sans-serif'; g.fillText('Pesquisa', 8, 13);
    g.fillStyle = '#fff'; g.strokeStyle = '#c9c1b5'; g.lineWidth = 2; roundRect(g, 12, 28, 232, 26, 13); g.fill(); g.stroke();
    const typed = busy ? Math.min(22, (kT * 9) % 34 | 0) : 0;
    g.fillStyle = '#4a4540'; for (let i = 0; i < typed; i++) g.fillRect(26 + i * 8, 38, 6, 8);
    if (busy && (kT * 3 | 0) % 2) g.fillRect(26 + typed * 8, 34, 2, 16);
    const nres = busy ? Math.min(4, Math.max(0, ((kT * 9) % 34 - 22) / 2.5 | 0)) : 3;
    for (let i = 0; i < nres; i++) {
      g.fillStyle = '#2d5aa8'; g.fillRect(14, 68 + i * 27, 120 + (i * 37) % 80, 7);
      g.fillStyle = '#b5aea4'; g.fillRect(14, 79 + i * 27, 200 - (i * 23) % 60, 5);
    }
    kiosk.tex.needsUpdate = true;
  };
  drawKiosk(false);

  // pó a flutuar na luz da mesa
  const dustN = 40, dustPos = new Float32Array(dustN * 3), dustSeed = [];
  for (let i = 0; i < dustN; i++) { dustSeed.push([1.6 + Math.random() * 2.2, 1 + Math.random() * 1.6, 1.9 + Math.random() * 1.4, Math.random() * 6]); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#fff1c2', size: .03, transparent: true, opacity: .55, depthWrite: false }));
  k.group.add(dust);

  const shelfAct = { clip: 'interact', rest: 'idle', period: 3.6, on: 1.5 };
  const spots = [
    ...seats.map(([x, z, f]) => k.spot(x, z, f, { mode: 'sit', kind: 'leitura' })),
    k.spot(4.55, 4.75, nookFace, { mode: 'sit', kind: 'leitura' }),
    k.spot(.9, 1.4, -Math.PI / 2, { mode: 'act', act: shelfAct }),
    k.spot(.9, 2.7, -Math.PI / 2, { mode: 'act', act: { ...shelfAct, period: 4.2 } }),
    k.spot(4.5, 1.5, Math.PI / 2, { mode: 'act', act: { ...shelfAct, period: 3.9 } }),
    k.spot(4.5, 3.3, Math.PI / 2, { mode: 'act', act: { ...shelfAct, period: 4.5 } }),
    k.spot(1.7, 3.95, -Math.PI / 2, { mode: 'act', act: { clip: 'interact', rest: 'idle', period: 2.2, on: 1.6 } }),
  ];
  return {
    spots,
    // ordem de preferência por tipo de ação: ler senta-se, procurar vai às estantes, web vai ao posto
    prefer: { read: [0, 1, 2, 3, 4, 5, 6, 7, 8], search: [5, 6, 7, 8, 0, 1, 2, 3, 4], web: [9, 5, 6, 7, 8, 0, 1, 2, 3] },
    tick(dt, t, occ) {
      openBooks.forEach((b, i) => {
        const on = occ(i); const s = b.g.scale.x + ((on ? 1 : .001) - b.g.scale.x) * Math.min(1, dt * 4); b.g.scale.setScalar(s);
        const ph = (t + b.phase) % 5; b.pivot.rotation.z = on && ph < .8 ? -(ph / .8) * Math.PI : 0;
      });
      ladder.position.z = (Z0 + Z1) / 2 + Math.sin(t * .18) * (L / 2 - .6);
      globe.rotation.y += dt * .35;
      for (let i = 0; i < dustN; i++) { const [x, y, z, p] = dustSeed[i]; dustPos[i * 3] = x + Math.sin(t * .2 + p) * .15; dustPos[i * 3 + 1] = y + Math.sin(t * .13 + p * 2) * .2; dustPos[i * 3 + 2] = z + Math.cos(t * .17 + p) * .15; }
      dustGeo.attributes.position.needsUpdate = true;
      kT += dt; if ((kAcc += dt) > .12) { kAcc = 0; drawKiosk(occ(9)); }
    },
  };
}

// --------------------------------------------------------------------- copa
function copa(k) {
  k.floor((g, s) => {
    g.fillStyle = '#efe3cf'; g.fillRect(0, 0, s, s); g.fillStyle = '#c8775a';
    g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = 'rgba(90,60,40,.18)'; g.lineWidth = 2; g.strokeRect(0, 0, s / 2, s / 2); g.strokeRect(s / 2, s / 2, s / 2, s / 2);
  }, 64, 1.0);

  // bancada: armários, máquina de café, azulejos e prateleira com canecas
  const c1 = k.piece('kitchenCabinet', .5, .45), c2 = k.piece('kitchenCabinet', 1.37, .45);
  const top = c1.userData.size.y;
  const machine = k.piece('kitchenCoffeeMachine', 1.37, .4, 0, top);
  const ms = machine.userData.size;
  const tiles = canvasTex(128, 128); tiles.g.fillStyle = '#f7f4ee'; tiles.g.fillRect(0, 0, 128, 128);
  tiles.g.strokeStyle = '#d8d0c4'; tiles.g.lineWidth = 3; for (let y = 0; y < 128; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < 128; x += 64) tiles.g.strokeRect(x + 1, y + 1, 62, 30);
  tiles.tex.wrapS = tiles.tex.wrapT = THREE.RepeatWrapping; tiles.tex.repeat.set(3, 2); tiles.tex.needsUpdate = true;
  k.box(1.85, 1.25, .05, new THREE.MeshStandardMaterial({ map: tiles.tex, roughness: .4 }), .93, top + .63, .06);
  k.box(1.0, .035, .18, k.mat('#8a6a4f'), .55, top + 1.05, .16);
  ['#d9774b', '#4f7fd1', '#3f9b6b', '#c9a227'].forEach((c, i) => { k.cyl(.04, .035, .09, k.mat(c, { roughness: .4 }), .2 + i * .22, top + 1.115, .16, 12); });
  // contador de sessões de hoje por cima da máquina
  k.box(.62, .36, .04, k.mat('#1d1b19'), 1.37, top + .78, .1);
  const counter = k.screen(.56, .3, 256, 136, 1.37, top + .78, .125);
  let shown = null, target = 0, roll = 1;
  const drawCounter = () => {
    const g = counter.g; g.fillStyle = '#1c2230'; g.fillRect(0, 0, 256, 136);
    g.save(); g.beginPath(); g.rect(0, 0, 256, 100); g.clip();
    g.fillStyle = '#ffd27a'; g.font = '700 72px "JetBrains Mono", monospace'; g.textAlign = 'center';
    const prev = shown ?? target, y = 82;
    if (roll < 1) { g.fillText(String(prev), 150, y - roll * 90); g.fillText(String(target), 150, y + (1 - roll) * 90); } else g.fillText(String(target), 150, y);
    g.restore();
    g.font = '44px sans-serif'; g.fillText('☕', 58, 78);
    g.fillStyle = '#c7c2ba'; g.font = '500 20px "Space Grotesk", sans-serif'; g.fillText('sessões hoje', 128, 124);
    counter.tex.needsUpdate = true;
  };
  // chávena a encher debaixo da máquina
  const cup = new THREE.Group(); const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(.045, .035, .08, 14, 1, true), k.mat('#fbf6ee', { side: THREE.DoubleSide })); cup.add(cupBody);
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(.04, .033, .07, 14), k.mat('#4a2c1a')); coffee.position.y = -.035; cup.add(coffee);
  k.add(cup, 1.37, top + .045, .55);
  const steam = new Steam(k, 24);

  // bebedouro com bolhas e frigorífico
  k.box(.38, .95, .38, k.mat('#f2f2f0'), 3.8, .475, .4);
  k.box(.1, .06, .05, k.mat('#4f7fd1'), 3.8, .8, .6);
  const bottle = k.cyl(.15, .15, .48, new THREE.MeshStandardMaterial({ color: '#9fd3ef', transparent: true, opacity: .45, roughness: .1, depthWrite: false }), 3.8, 1.2, .4, 20);
  bottle.castShadow = false; k.cyl(.06, .06, .06, k.mat('#2f5b8c'), 3.8, 1.47, .4, 12);
  const bubbles = Array.from({ length: 8 }, () => { const b = k.ball(.018, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7 }), 3.8, 1, .4, 8); b.castShadow = false; b.userData.y = Math.random(); b.userData.x = (Math.random() - .5) * .16; return b; });
  k.piece('kitchenFridgeBuiltIn', 4.85, .45);
  k.box(.45, .28, .32, k.mat('#2c2f36'), 3.05, top + .14, .35);
  const micro = k.screen(.2, .14, 64, 40, 3.0, top + .15, .515); micro.g.fillStyle = '#16302a'; micro.g.fillRect(0, 0, 64, 40); micro.tex.needsUpdate = true;
  k.piece('kitchenCabinet', 3.05, .45);

  // mesas com candeeiros suspensos
  const tables = [[1.4, 3.3], [3.75, 3.95]];
  for (const [x, z] of tables) k.piece('tableRound', x, z).scale.set(.7, 1, .7);
  const tableTop = .74;
  const lamps = tables.map(([x, z]) => {
    const g = new THREE.Group(); k.add(g, x, 3.15, z);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .9, 6), k.mat('#1d1b19')); cord.position.y = -.45; g.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(.24, .22, 20, 1, true), k.mat('#d9774b', { side: THREE.DoubleSide })); shade.position.y = -.95; g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe9b0' })); bulb.position.y = -1.03; g.add(bulb);
    return g;
  });
  k.light('#ffd9a0', 5, 6, 2.6, 2.0, 3.6);
  const seatDefs = [[.55, 3.3, Math.PI / 2, 0], [2.25, 3.3, -Math.PI / 2, 0], [3.75, 3.05, 0, 1], [3.75, 4.85, Math.PI, 1]];
  for (const [x, z, f] of seatDefs) k.piece('chairDesk', x, z, f);
  // caneca com vapor em frente de quem está sentado
  const mugs = seatDefs.map(([x, z, f, ti]) => {
    const [tx, tz] = tables[ti]; const mx = x + (tx - x) * .55, mz = z + (tz - z) * .55;
    const m = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(.045, .04, .09, 12), k.mat(['#4f7fd1', '#d9774b', '#3f9b6b', '#c2485d'][ti * 2 + (f > 0 ? 1 : 0) & 3])); body.position.y = .045; m.add(body);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(.025, .008, 6, 12), body.material); handle.position.set(.05, .05, 0); m.add(handle);
    m.visible = false; k.add(m, mx, tableTop, mz); return { m, x: mx, z: mz };
  });
  // fruteira na mesa grande
  k.mesh(new THREE.SphereGeometry(.13, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), k.mat('#e8e0cc', { side: THREE.DoubleSide }), 1.4, tableTop + .12, 3.3);
  [['#c2485d', -.04, 0], ['#e8b43c', .05, .03], ['#7fae6a', 0, -.05], ['#d9774b', .02, .06]].forEach(([c, dx, dz]) => k.ball(.045, k.mat(c, { roughness: .5 }), 1.4 + dx, tableTop + .07, 3.3 + dz, 10));

  // quadro de giz com as contas do dia
  const easelM = k.mat('#8a6a4f');
  const easel = new THREE.Group(); k.add(easel, 4.75, 0, 5.0, Math.PI / 4);
  for (const dx of [-.4, .4]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.75, .05), easelM); leg.position.set(dx, .87, 0); leg.rotation.x = -.08; easel.add(leg); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.6, .05), easelM); back.position.set(0, .8, -.3); back.rotation.x = .25; easel.add(back);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(.98, .74, .04), easelM); boardFrame.position.set(0, 1.25, .05); boardFrame.rotation.x = -.08; easel.add(boardFrame);
  const chalk = canvasTex(320, 240);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(.9, .66), new THREE.MeshBasicMaterial({ map: chalk.tex, toneMapped: false })); board.position.set(0, 1.25, .075); board.rotation.x = -.08; easel.add(board);
  const drawBoard = (today) => {
    const g = chalk.g; g.fillStyle = '#2c4a3e'; g.fillRect(0, 0, 320, 240);
    g.globalAlpha = .06; g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 320, Math.random() * 240, 30, 2); g.globalAlpha = 1;
    g.fillStyle = '#f4f1e8'; g.font = '700 34px "Space Grotesk", sans-serif'; g.fillText('Hoje', 22, 46);
    g.strokeStyle = '#f4f1e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(22, 56); g.lineTo(110, 54); g.stroke();
    g.font = '500 24px "Space Grotesk", sans-serif';
    const f = today?.first ? new Date(today.first) : null;
    const lines = [`${today?.sessions ?? 0} sessões`, `${today?.projects ?? 0} projetos`, f ? `1.º café ${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}` : 'ainda sem café'];
    lines.forEach((l, i) => { g.fillStyle = ['#f4f1e8', '#ffd27a', '#9fd3ef'][i]; g.fillText('· ' + l, 26, 98 + i * 40); });
    g.strokeStyle = '#f4f1e8'; g.lineWidth = 3; g.beginPath(); g.moveTo(240, 150); g.lineTo(290, 150); g.lineTo(285, 195); g.lineTo(245, 195); g.closePath(); g.stroke();
    g.beginPath(); g.arc(296, 168, 12, -1.3, 1.3); g.stroke();
    for (const x of [255, 270]) { g.beginPath(); g.moveTo(x, 140); g.bezierCurveTo(x - 8, 128, x + 8, 120, x, 106); g.stroke(); }
    chalk.tex.needsUpdate = true;
  };
  drawBoard(null);
  k.piece('pottedPlant', .45, 5.15, 2);

  const spots = [
    { ...k.spot(1.37, 1.25, Math.PI), mode: 'interact', force: false, kind: 'cafe' },
    { ...k.spot(3.8, 1.15, Math.PI), mode: 'interact', force: false, kind: 'agua' },
    { ...k.spot(4.85, 1.4, Math.PI * 1.05), mode: 'interact', force: false, kind: 'frigorifico' },
    ...seatDefs.map(([x, z, f]) => ({ ...k.spot(x, z, f), mode: 'sit', force: false, kind: 'copa' })),
  ];
  let fill = 0, stAcc = 0, cAcc = 0;
  return {
    spots, brewing: false, machinePos: k.world(1.37, .4, top),
    tick(dt, t, occ) {
      // café: a chávena enche e sai vapor quando alguém está na máquina (e de vez em quando sozinha)
      const brewing = occ(0); this.brewing = brewing;
      fill = brewing ? Math.min(1, fill + dt * .25) : Math.max(0, fill - dt * .5);
      coffee.scale.y = Math.max(.02, fill); coffee.position.y = -.035 + fill * .035; cup.visible = fill > .01 || brewing;
      if ((stAcc += dt) > (brewing ? .12 : .9)) { stAcc = 0; steam.emit(1.37, top + ms.y * .55, .5); }
      mugs.forEach((m, i) => { const on = occ(3 + i); m.m.visible = on; if (on && Math.random() < dt * 3) steam.emit(m.x, tableTop + .12, m.z); });
      steam.tick(dt);
      const water = occ(1);
      for (const b of bubbles) { b.userData.y = (b.userData.y + dt * (water ? .7 : .08)) % 1; b.position.set(3.8 + b.userData.x * Math.cos(b.userData.y * 9), 1.0 + b.userData.y * .42, .4 + b.userData.x * Math.sin(b.userData.y * 9)); }
      lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * .8 + i) * .025; l.rotation.x = Math.cos(t * .6 + i) * .02; });
      if (roll < 1) { roll = Math.min(1, roll + dt * 2.2); if ((cAcc += dt) > .03 || roll >= 1) { cAcc = 0; drawCounter(); if (roll >= 1) shown = target; } }
    },
    update(data) {
      const td = data.today; const key = JSON.stringify(td); if (key === this._key) return; this._key = key;
      const n = td?.sessions ?? 0;
      if (shown === null) { shown = n; target = n; roll = 1; drawCounter(); } else if (n !== target) { shown = target; target = n; roll = 0; }
      drawBoard(td);
    },
  };
}

// ------------------------------------------------------------ sala de jogos
function jogos(k) {
  const { W, D } = k;
  k.floor((g, s) => {
    g.fillStyle = '#2b2d4a'; g.fillRect(0, 0, s, s);
    const cols = ['#e8692c', '#4fd1c5', '#f0c419', '#c2485d', '#8a5cc2'];
    const r = rng(11);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = cols[i % cols.length]; g.globalAlpha = .55; const x = r() * s, y = r() * s, a = r() * 3;
      g.save(); g.translate(x, y); g.rotate(a);
      if (i % 3 === 0) g.fillRect(-8, -2, 16, 4); else if (i % 3 === 1) { g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(0, -6); g.lineTo(5, 4); g.lineTo(-5, 4); g.fill(); }
      g.restore();
    }
    g.globalAlpha = 1;
  }, 256, 2.2);

  // fita de LED à volta da sala, a mudar de cor
  const ledM = new THREE.MeshBasicMaterial({ color: '#ff3cac' });
  const strip = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .035, d), ledM); k.add(m, x, 1.13, z); };
  strip(.04, D - .2, .1, D / 2); strip(.04, D - .2, W - .1, D / 2); strip(W - .2, .04, W / 2, D - .1);
  strip(W / 2 - .75, .04, (W / 2 - .65) / 2, .1); strip(W / 2 - .75, .04, W - (W / 2 - .65) / 2, .1);

  // néon "GAME ON"
  const dark = k.mat('#1b1c2b', { roughness: .6 });
  for (const x of [.35, 1.75]) k.box(.06, 2.3, .06, dark, x, 1.15, .14);
  k.box(1.7, 1.0, .06, dark, 1.05, 1.8, .12);
  const neon = k.screen(1.6, .9, 320, 180, 1.05, 1.8, .155);
  const drawNeon = (on) => {
    const g = neon.g; g.fillStyle = '#12131f'; g.fillRect(0, 0, 320, 180);
    g.textAlign = 'center'; g.font = '800 64px "Space Grotesk", sans-serif';
    g.shadowColor = on ? '#ff3cac' : 'transparent'; g.shadowBlur = on ? 22 : 0; g.fillStyle = on ? '#ff8bd0' : '#5a3350'; g.fillText('GAME', 160, 78);
    g.shadowColor = on ? '#4fd1c5' : 'transparent'; g.fillStyle = on ? '#9ff3ea' : '#2f5550'; g.fillText('ON', 160, 146);
    g.shadowBlur = 0; neon.tex.needsUpdate = true;
  };
  drawNeon(true);

  // quadro de cortiça: projetos parados há muito
  const cork = k.mat('#8a6a4f');
  for (const x of [4.15, 5.75]) k.box(.06, 2.3, .06, cork, x, 1.15, .14);
  k.box(1.75, 1.15, .06, cork, 4.95, 1.75, .12);
  const remind = k.screen(1.62, 1.02, 320, 200, 4.95, 1.75, .155);
  const drawRemind = (list) => {
    const g = remind.g; g.fillStyle = '#c99a6b'; g.fillRect(0, 0, 320, 200);
    g.globalAlpha = .18; g.fillStyle = '#5b3a1c'; const r = rng(5); for (let i = 0; i < 300; i++) g.fillRect(r() * 320, r() * 200, 2, 2); g.globalAlpha = 1;
    g.fillStyle = '#fbf6ee'; g.save(); g.translate(18, 14); g.rotate(-.02); g.fillRect(0, 0, 210, 34); g.fillStyle = '#1d1b19'; g.font = '700 20px "Space Grotesk", sans-serif'; g.fillText('Parados há muito', 12, 24); g.restore();
    if (!list.length) { g.fillStyle = '#fbf6ee'; g.font = '500 18px "Space Grotesk", sans-serif'; g.fillText('Ninguém parado. Boa!', 24, 90); }
    list.slice(0, 4).forEach((it, i) => {
      const y = 60 + i * 34; g.save(); g.translate(22 + (i % 2) * 6, y); g.rotate((i % 2 ? .02 : -.015));
      g.fillStyle = ['#fff7b0', '#c8f0d8', '#ffd2c2', '#d6e4ff'][i]; g.fillRect(0, 0, 276, 28);
      g.fillStyle = '#1d1b19'; g.font = '500 16px "Space Grotesk", sans-serif';
      let n = it.name; while (g.measureText(n).width > 180 && n.length > 4) n = n.slice(0, -2); g.fillText(n === it.name ? n : n + '…', 10, 19);
      g.font = '600 15px "JetBrains Mono", monospace'; g.textAlign = 'right'; g.fillText(`${it.days} dias`, 266, 19); g.textAlign = 'left';
      g.fillStyle = ['#c2485d', '#4f7fd1', '#3f9b6b', '#c9a227'][i]; g.beginPath(); g.arc(138, 3, 5, 0, 7); g.fill();
      g.restore();
    });
    remind.tex.needsUpdate = true;
  };
  drawRemind([]);

  // mesa de pingue-pongue
  const px = 3.0, pz = 3.05;
  const tableM = k.mat('#1f6b4f', { roughness: .5 }), white = k.mat('#f7f7f2');
  k.box(2.2, .05, 1.2, tableM, px, .76, pz);
  k.box(2.2, .052, .025, white, px, .762, pz - .59); k.box(2.2, .052, .025, white, px, .762, pz + .59);
  k.box(.025, .052, 1.2, white, px - 1.09, .762, pz); k.box(.025, .052, 1.2, white, px + 1.09, .762, pz); k.box(2.2, .052, .012, white, px, .763, pz);
  const net = k.box(.015, .15, 1.3, new THREE.MeshStandardMaterial({ color: '#e8e8e8', transparent: true, opacity: .75 }), px, .86, pz); net.castShadow = false;
  for (const s of [-1, 1]) k.cyl(.015, .015, .18, dark, px, .85, pz + s * .66, 8);
  for (const dx of [-.9, .9]) for (const dz of [-.5, .5]) k.box(.06, .74, .06, dark, px + dx, .37, pz + dz);
  const paddles = [-1, 1].map((s) => {
    const g = new THREE.Group(); const head = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .015, 18), k.mat(s < 0 ? '#c2485d' : '#2c2f36')); g.add(head);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(.03, .015, .1), k.mat('#c99a6b')); handle.position.z = .12; g.add(handle);
    k.add(g, px + s * .7, .79, pz + .35, s * .4); return g;
  });
  const ball = k.ball(.03, k.mat('#ffa64d', { emissive: '#663300', emissiveIntensity: .3 }), px - .7, .8, pz - .3, 12);

  // máquinas de arcada na parede direita
  const arcades = [1.15, 2.05].map((z, i) => {
    const col = i ? '#2f5b8c' : '#5b3fa0';
    k.box(.7, 1.85, .66, k.mat(col, { roughness: .5 }), W - .38, .925, z);
    k.box(.02, 1.4, .1, k.mat('#f0c419'), W - .735, .9, z - .28); k.box(.02, 1.4, .1, k.mat('#f0c419'), W - .735, .9, z + .28);
    const panel = k.box(.32, .08, .6, k.mat('#1b1c2b'), W - .82, 1.0, z); panel.rotation.z = .25;
    k.cyl(.012, .012, .1, dark, W - .86, 1.08, z - .1, 6); k.ball(.03, k.mat('#c2485d'), W - .86, 1.14, z - .1, 10);
    ['#4fd1c5', '#f0c419'].forEach((c, j) => k.cyl(.025, .025, .03, k.mat(c, { emissive: c, emissiveIntensity: .4 }), W - .84, 1.05, z + .08 + j * .1, 10));
    const scr = k.screen(.5, .4, 160, 128, W - .735, 1.42, z, -Math.PI / 2); scr.mesh.rotation.x = 0; scr.mesh.rotation.y = -Math.PI / 2;
    const mq = k.screen(.6, .16, 160, 40, W - .735, 1.75, z, -Math.PI / 2);
    mq.g.fillStyle = '#12131f'; mq.g.fillRect(0, 0, 160, 40); mq.g.fillStyle = i ? '#9ff3ea' : '#ff8bd0'; mq.g.font = '800 26px "Space Grotesk", sans-serif'; mq.g.textAlign = 'center'; mq.g.fillText(i ? 'SNAKE' : 'INVADERS', 80, 30); mq.tex.needsUpdate = true;
    return { scr, kind: i, snake: [[8, 8], [7, 8], [6, 8]], dir: [1, 0], food: [12, 5] };
  });
  const drawArcade = (a, t, on) => {
    const g = a.scr.g; g.fillStyle = '#07080f'; g.fillRect(0, 0, 160, 128);
    if (a.kind === 0) {
      const off = Math.sin(t * 1.2) * 18;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
        g.fillStyle = ['#ff8bd0', '#9ff3ea', '#f0c419'][r]; const x = 22 + c * 20 + off, y = 14 + r * 16 + ((t * 2 | 0) % 2) * 2;
        g.fillRect(x, y, 12, 8); g.fillRect(x - 2, y + 4, 2, 4); g.fillRect(x + 12, y + 4, 2, 4);
      }
      const sx = 80 + Math.sin(t * (on ? 2.4 : .8)) * 56; g.fillStyle = '#4fd1c5'; g.fillRect(sx - 8, 112, 16, 6); g.fillRect(sx - 2, 106, 4, 6);
      g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const by = 104 - ((t * 90 + i * 37) % 90); g.fillRect(sx - 1 + i * 2, by, 2, 6); }
    } else {
      g.fillStyle = '#c2485d'; g.fillRect(a.food[0] * 10, a.food[1] * 10, 9, 9);
      g.fillStyle = '#7fe0a0'; for (const [x, y] of a.snake) g.fillRect(x * 10, y * 10, 9, 9);
    }
    g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < 128; y += 3) g.fillRect(0, y, 160, 1);
    a.scr.tex.needsUpdate = true;
  };
  const stepSnake = (a) => {
    const [hx, hy] = a.snake[0];
    if (Math.random() < .25) { const fx = Math.sign(a.food[0] - hx), fy = Math.sign(a.food[1] - hy); a.dir = fx && Math.random() < .6 ? [fx, 0] : fy ? [0, fy] : a.dir; }
    let nx = (hx + a.dir[0] + 16) % 16, ny = (hy + a.dir[1] + 12) % 12;
    a.snake.unshift([nx, ny]);
    if (nx === a.food[0] && ny === a.food[1]) { a.food = [(Math.random() * 16) | 0, (Math.random() * 12) | 0]; if (a.snake.length > 14) a.snake.length = 4; } else a.snake.pop();
  };

  // televisão com consola e pufes
  k.box(.45, .42, 1.2, k.mat('#3d3530'), .3, .21, 4.6);
  k.box(.08, .62, 1.05, k.mat('#1b1c2b'), .3, .78, 4.6);
  const tv = k.screen(.98, .55, 256, 144, .345, .78, 4.6, Math.PI / 2);
  k.box(.2, .05, .3, k.mat('#f7f7f2'), .3, .445, 4.25);
  const drawTv = (t, on) => {
    const g = tv.g; const sky = g.createLinearGradient(0, 0, 0, 72); sky.addColorStop(0, '#ff8b5c'); sky.addColorStop(1, '#ffd27a'); g.fillStyle = sky; g.fillRect(0, 0, 256, 72);
    g.fillStyle = '#3f9b6b'; g.fillRect(0, 72, 256, 72);
    g.fillStyle = '#3a3d47'; g.beginPath(); g.moveTo(118, 72); g.lineTo(138, 72); g.lineTo(236, 144); g.lineTo(20, 144); g.fill();
    g.fillStyle = '#f7f7f2'; const sp = on ? 2.4 : .6;
    for (let i = 0; i < 6; i++) { const u = ((t * sp + i / 6) % 1); const y = 72 + u * u * 72, w = 2 + u * 8; g.fillRect(128 - w / 2, y, w, 2 + u * 8); }
    const cx = 128 + Math.sin(t * 1.3) * 30; g.fillStyle = '#c2485d'; g.fillRect(cx - 14, 120, 28, 14); g.fillStyle = '#1b1c2b'; g.fillRect(cx - 16, 130, 6, 6); g.fillRect(cx + 10, 130, 6, 6);
    tv.tex.needsUpdate = true;
  };
  const beanM = [k.mat('#e8692c', { roughness: .9 }), k.mat('#4fd1c5', { roughness: .9 })];
  [[1.45, 4.15], [1.45, 5.0]].forEach(([x, z], i) => { const b = k.ball(.42, beanM[i], x, .2, z, 18); b.scale.set(1, .55, 1); });

  // matraquilhos
  const fx = 4.35, fz = 4.85;
  k.box(1.25, .28, .72, k.mat('#2c2f36'), fx, .72, fz);
  k.box(1.15, .01, .62, k.mat('#3f9b6b'), fx, .82, fz);
  for (const dx of [-.55, .55]) for (const dz of [-.3, .3]) k.box(.06, .6, .06, k.mat('#2c2f36'), fx + dx, .3, fz + dz);
  const rods = [-.42, -.14, .14, .42].map((dx, i) => {
    const g = new THREE.Group(); k.add(g, fx + dx, .9, fz);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.05, 8), k.mat('#c9ccd1', { metalness: .8, roughness: .2 })); rod.rotation.x = Math.PI / 2; g.add(rod);
    const n = i % 2 ? 3 : 2;
    for (let j = 0; j < n; j++) { const fig = new THREE.Mesh(new THREE.BoxGeometry(.05, .13, .035), k.mat(i < 2 ? '#c2485d' : '#4f7fd1')); fig.position.set(0, -.05, (j - (n - 1) / 2) * .18); g.add(fig); }
    const hnd = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .1, 8), k.mat('#1d1b19')); hnd.rotation.x = Math.PI / 2; hnd.position.z = (i < 2 ? -1 : 1) * .58; g.add(hnd);
    return g;
  });
  k.light('#b48cff', 5, 7, W / 2, 2.4, D / 2);

  const spots = [
    k.spot(px - 1.45, pz, Math.PI / 2, { mode: 'act', act: { clip: 'swing', rest: 'idle', period: 1.6, on: .4, sync: true, phase: .9 } }),
    k.spot(px + 1.45, pz, -Math.PI / 2, { mode: 'act', act: { clip: 'swing', rest: 'idle', period: 1.6, on: .4, sync: true, phase: .1 } }),
    k.spot(W - 1.15, 1.15, Math.PI / 2, { mode: 'act', act: { clip: 'interact', rest: 'idle', period: 1.1, on: .8 } }),
    k.spot(W - 1.15, 2.05, Math.PI / 2, { mode: 'act', act: { clip: 'interact', rest: 'idle', period: 1.3, on: .9 } }),
    k.spot(fx, fz - .62, 0, { mode: 'act', act: { clip: 'interact', rest: 'idle', period: .9, on: .6 } }),
    k.spot(1.45, 4.15, -Math.PI / 2, { mode: 'sit', y: .05 }),
    k.spot(1.45, 5.0, -Math.PI / 2, { mode: 'sit', y: .05 }),
  ];
  let acc = 0, neonOn = true, snakeAcc = 0;
  return {
    spots,
    // um só jogador vai para a arcada; dois ou mais jogam pingue-pongue
    order: (n) => (n === 1 ? [2] : [0, 1, 2, 3, 4, 5, 6]),
    tick(dt, t, occ) {
      ledM.color.setHSL((t * .05) % 1, .9, .6);
      const playing = occ(0) && occ(1);
      if (playing) {
        // a bola vai e volta (1,6 s), salta uma vez em cada meio-campo
        const P = 1.6, s = (performance.now() / 1000 / P) % 1, dir = s < .5 ? 1 : -1, u = (s % .5) * 2;
        const x = px + dir * (-1.0 + 2.0 * u);
        const y = u < .72 ? .79 + .3 * Math.sin(Math.PI * u / .72) * (1 - u * .3) : .79 + .22 * Math.sin(Math.PI * (u - .72) / .56);
        ball.position.set(x, y, pz + Math.sin(s * Math.PI * 4) * .25);
        // som: raquete no início de cada meia volta, mesa a seguir
        const beat = Math.floor(s * 2) * 2 + (u < .72 ? 0 : 1);
        if (beat !== this._beat) { this._beat = beat; k.office.onPong?.(k.world(x, pz, .8), beat % 2 === 0); }
        paddles.forEach((p) => { p.visible = false; });
      } else { ball.position.set(px - .7, .8, pz - .3); paddles.forEach((p) => { p.visible = true; }); }
      rods.forEach((r, i) => { r.rotation.z = occ(4) ? Math.sin(t * 9 + i * 1.7) * 1.1 : 0; r.position.z = (r.userData.z0 ??= r.position.z) + (occ(4) ? Math.sin(t * 3 + i) * .1 : 0); });
      if ((snakeAcc += dt) > .14) { snakeAcc = 0; stepSnake(arcades[1]); }
      if ((acc += dt) > .1) {
        acc = 0; arcades.forEach((a, i) => drawArcade(a, t, occ(2 + i))); drawTv(t, occ(5) || occ(6));
        const flick = Math.random() > .03; if (flick !== neonOn) { neonOn = flick; drawNeon(neonOn); }
      }
    },
    update(data) {
      const list = data.stale || []; const key = JSON.stringify(list); if (key === this._key) return; this._key = key;
      drawRemind(list);
    },
  };
}

// --------------------------------------------------------------- ginásio
function ginasio(k) {
  const { W } = k;
  k.floor((g, s) => {
    g.fillStyle = '#2a2a2c'; g.fillRect(0, 0, s, s);
    const r = rng(17); const cols = ['#4f7fd1', '#e8692c', '#f0f0f0', '#3f9b6b'];
    for (let i = 0; i < 260; i++) { g.fillStyle = cols[i % 4]; g.globalAlpha = .35; g.fillRect(r() * s, r() * s, 2, 2); }
    g.globalAlpha = .25; g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeRect(0, 0, s, s); g.globalAlpha = 1;
  }, 128, 1.0);
  const metal = k.mat('#9aa0a8', { metalness: .7, roughness: .3 }), black = k.mat('#1d1d20', { roughness: .5 }), red = k.mat('#a3322e', { roughness: .55 });

  // espelho e quadro das pausas longas
  for (const x of [.3, 1.9]) k.box(.06, 2.2, .06, black, x, 1.1, .12);
  k.box(1.66, 1.5, .05, black, 1.1, 1.4, .1);
  const mirror = k.screen(1.56, 1.4, 128, 128, 1.1, 1.4, .13);
  const mg = mirror.g.createLinearGradient(0, 0, 128, 128); mg.addColorStop(0, '#dfeef5'); mg.addColorStop(.5, '#a9c4d2'); mg.addColorStop(1, '#e8f3f7');
  mirror.g.fillStyle = mg; mirror.g.fillRect(0, 0, 128, 128); mirror.g.fillStyle = 'rgba(255,255,255,.5)';
  mirror.g.beginPath(); mirror.g.moveTo(20, 128); mirror.g.lineTo(52, 0); mirror.g.lineTo(64, 0); mirror.g.lineTo(32, 128); mirror.g.fill(); mirror.tex.needsUpdate = true;
  for (const x of [4.15, 5.75]) k.box(.06, 2.3, .06, black, x, 1.15, .14);
  k.box(1.7, 1.1, .05, black, 4.95, 1.75, .12);
  const board = k.screen(1.6, 1.0, 320, 200, 4.95, 1.75, .15);
  const drawBoard = (list) => {
    const g = board.g; g.fillStyle = '#1d1d20'; g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#e8692c'; g.fillRect(0, 0, 320, 40); g.fillStyle = '#fff'; g.font = '800 22px "Space Grotesk", sans-serif'; g.fillText('PAUSAS LONGAS', 16, 28);
    g.font = '24px sans-serif'; g.fillText('💪', 276, 30);
    if (!list.length) { g.fillStyle = '#9aa0a8'; g.font = '500 18px "Space Grotesk", sans-serif'; g.fillText('Ginásio vazio', 16, 90); }
    list.slice(0, 4).forEach((it, i) => {
      const y = 72 + i * 34; g.fillStyle = '#f0f0f0'; g.font = '500 18px "Space Grotesk", sans-serif';
      let n = it.name; while (g.measureText(n).width > 190 && n.length > 4) n = n.slice(0, -2); g.fillText(n === it.name ? n : n + '…', 16, y);
      g.fillStyle = '#7fe0a0'; g.font = '600 17px "JetBrains Mono", monospace'; g.textAlign = 'right'; g.fillText(it.h < 24 ? `${it.h} h` : `${Math.floor(it.h / 24)} d`, 304, y); g.textAlign = 'left';
    });
    board.tex.needsUpdate = true;
  };
  drawBoard([]);

  // passadeira
  const tx = 1.35, tz = 1.75;
  k.box(1.7, .16, .78, black, tx, .08, tz);
  const beltTex = canvasTex(64, 16); beltTex.g.fillStyle = '#303034'; beltTex.g.fillRect(0, 0, 64, 16); beltTex.g.fillStyle = '#4a4a50'; for (let x = 0; x < 64; x += 8) beltTex.g.fillRect(x, 0, 3, 16);
  beltTex.tex.wrapS = THREE.RepeatWrapping; beltTex.tex.repeat.set(6, 1); beltTex.tex.needsUpdate = true;
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(1.45, .56), new THREE.MeshStandardMaterial({ map: beltTex.tex, roughness: .9 })); belt.rotation.x = -Math.PI / 2; belt.receiveShadow = true; k.add(belt, tx - .05, .165, tz);
  for (const s of [-1, 1]) { k.cyl(.025, .025, 1.1, metal, tx + .78, .7, tz + s * .33, 8); const rail = k.cyl(.02, .02, .55, metal, tx + .52, 1.02, tz + s * .33, 8); rail.rotation.z = Math.PI / 2; }
  k.box(.18, .26, .74, black, tx + .8, 1.28, tz);
  const tread = k.screen(.12, .2, 64, 96, tx + .705, 1.3, tz, -Math.PI / 2);
  let km = 0;
  const drawTread = (on) => { const g = tread.g; g.fillStyle = '#0b1a12'; g.fillRect(0, 0, 64, 96); g.fillStyle = on ? '#7fe0a0' : '#2f5a40'; g.font = '700 22px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillText(on ? '12' : '0', 32, 34); g.font = '500 12px "JetBrains Mono", monospace'; g.fillText('km/h', 32, 50); g.fillText(km.toFixed(2), 32, 78); tread.tex.needsUpdate = true; };
  drawTread(false);

  // bicicleta
  const bx = 1.35, bz = 3.3;
  for (const dx of [-.45, .45]) k.box(.07, .05, .55, black, bx + dx, .025, bz);
  const tube = (a, b, r = .03) => { const v = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), red); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); m.castShadow = true; k.group.add(m); };
  const V = (x, y) => new THREE.Vector3(bx + x, y, bz);
  tube(V(-.45, .05), V(-.18, .78)); tube(V(-.18, .78), V(.35, 1.0)); tube(V(.45, .05), V(.35, 1.0)); tube(V(-.18, .4), V(.35, .55));
  k.box(.3, .06, .16, black, bx - .2, .84, bz);
  const hb = k.cyl(.02, .02, .5, black, bx + .38, 1.05, bz, 8); hb.rotation.x = Math.PI / 2;
  const fly = new THREE.Group(); k.add(fly, bx + .38, .4, bz);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .06, 24), metal); wheel.rotation.x = Math.PI / 2; fly.add(wheel);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(.48, .04, .07), red); fly.add(spoke);
  const crank = new THREE.Group(); k.add(crank, bx - .02, .42, bz);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.03, .2, .02), black); arm.position.set(0, s * .1, s * .12); crank.add(arm); const ped = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .06), black); ped.position.set(0, s * .2, s * .16); crank.add(ped); }

  // saco de boxe
  k.box(.12, 2.7, .12, black, W - .3, 1.35, 1.3); k.box(.85, .1, .1, black, W - .7, 2.65, 1.3);
  const bagPivot = new THREE.Group(); k.add(bagPivot, W - 1.05, 2.6, 1.3);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .4, 6), metal); chain.position.y = -.2; bagPivot.add(chain);
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, 1.0, 20), red); bag.position.y = -.9; bag.castShadow = true; bagPivot.add(bag);
  for (const y of [-.4, -1.4]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.215, .215, .06, 20), black); cap.position.y = y; bagPivot.add(cap); }
  let bagAng = 0, bagVel = 0, lastHit = 0;

  // pesos: suporte com halteres e barra
  k.box(.45, .05, 1.3, black, W - .35, .45, 3.4); k.box(.45, .05, 1.3, black, W - .35, .85, 3.4);
  for (const z of [2.8, 4.0]) for (const y of [.22, .62]) k.box(.05, .45, .05, black, W - .35, y, z);
  for (let i = 0; i < 5; i++) for (const y of [.5, .9]) {
    const z = 2.9 + i * .25, rr = .045 + i * .008;
    const h = k.cyl(.012, .012, .26, metal, W - .35, y + rr, z, 6); h.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const w = k.cyl(rr, rr, .06, black, W - .35 + s * .12, y + rr, z, 6); w.rotation.z = Math.PI / 2; }
  }
  const lx = 4.4, lz = 3.3;
  const barbell = new THREE.Group(); k.add(barbell, lx, .62, lz + .32);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.2, 8), metal); bar.rotation.z = Math.PI / 2; barbell.add(bar);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .05, 18), black); p.rotation.z = Math.PI / 2; p.position.x = s * .5; barbell.add(p); }

  // tapetes: corda de saltar e alongamentos
  k.box(1.0, .02, 1.5, k.mat('#4f7fd1', { roughness: .9 }), 1.4, .01, 4.85).castShadow = false;
  k.box(1.0, .02, 1.5, k.mat('#8a5cc2', { roughness: .9 }), 2.75, .01, 4.85).castShadow = false;
  const ropeG = new THREE.Group(); k.add(ropeG, 1.4, .62, 4.85);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(.62, .01, 6, 40), k.mat('#f0c419')); rope.rotation.y = Math.PI / 2; rope.scale.set(1, 1, .7); ropeG.add(rope);
  // bola de pilates, kettlebells e garrafas
  const fitBall = k.ball(.32, k.mat('#c2485d', { roughness: .4 }), W - .5, .32, 5.0, 24);
  [[3.75, 5.2, '#2c2f36'], [4.05, 5.25, '#e8692c']].forEach(([x, z, c]) => { k.ball(.1, k.mat(c), x, .1, z, 12); const hd = k.mesh(new THREE.TorusGeometry(.06, .015, 6, 14), k.mat(c), x, .21, z); hd.rotation.y = .3; });
  ['#4fd1c5', '#e8692c', '#4f7fd1'].forEach((c, i) => k.cyl(.035, .035, .2, k.mat(c, { roughness: .3 }), 2.3 + i * .1, .1, .35, 10));
  k.piece('pottedPlant', .45, 5.2, 1);
  k.light('#e8f0ff', 5, 7, W / 2, 2.4, 2.8);

  const spots = [
    k.spot(tx - .15, tz, Math.PI / 2, { mode: 'act', act: { clip: 'run' }, y: .17 }),
    k.spot(bx - .22, bz, Math.PI / 2, { mode: 'act', act: { clip: 'drive', sit: true }, y: .38 }),
    k.spot(W - 1.65, 1.3, Math.PI / 2, { mode: 'act', act: { clip: 'punch', rest: 'punchL', period: .9, on: .45 } }),
    k.spot(lx, lz, 0, { mode: 'act', act: { clip: 'hold' } }),
    k.spot(1.4, 4.85, 0, { mode: 'act', act: { clip: 'jump' } }),
    k.spot(2.75, 4.85, 0, { mode: 'act', act: { clip: 'crouch', rest: 'idle', period: 4, on: 2.2 } }),
  ];
  let acc = 0;
  return {
    spots,
    tick(dt, t, occ) {
      const run = occ(0);
      if (run) { beltTex.tex.offset.x += dt * 2.2; km += dt * 12 / 3600; }
      if ((acc += dt) > .25) { acc = 0; drawTread(run); }
      if (occ(1)) { fly.rotation.z -= dt * 9; crank.rotation.z -= dt * 5; }
      // saco: um empurrão a cada murro e oscilação amortecida
      if (occ(2) && t - lastHit > .45) { lastHit = t; bagVel += .9; }
      bagVel += (-bagAng * 9 - bagVel * 1.6) * dt; bagAng += bagVel * dt; bagPivot.rotation.z = bagAng * .5;
      barbell.visible = occ(3); barbell.position.y = .62 + Math.sin(t * 2.4) * .06;
      ropeG.visible = occ(4); ropeG.rotation.x = -t * 9;
      fitBall.position.y = .32 + Math.abs(Math.sin(t * 1.3)) * .015;
    },
    update(data) {
      const list = data.gym || []; const key = JSON.stringify(list); if (key === this._key) return; this._key = key;
      drawBoard(list);
    },
  };
}

// ordem na fila da frente (da esquerda para a direita)
export const FRONT_ROOMS = [
  { id: 'rececao', name: 'Receção', width: 4.8, color: '#ece6dc', entrance: 3.6, build: rececao },
  { id: 'biblioteca', name: 'Biblioteca', width: 5.4, color: '#2f4a3c', build: biblioteca },
  { id: 'copa', name: 'Copa', width: 5.4, color: '#c8775a', build: copa },
  { id: 'jogos', name: 'Sala de jogos', width: 6.0, color: '#2b2d4a', build: jogos },
  { id: 'ginasio', name: 'Ginásio', width: 6.0, color: '#2a2a2c', build: ginasio },
].map((d) => ({ ...d, depth: FRONT_DEPTH }));

export function buildFrontRoom(office, r, def) {
  const group = new THREE.Group(); group.position.set(r.x0, 0, r.z0); office.lowpoly.add(group);
  return def.build(new Kit(office, r, group));
}
