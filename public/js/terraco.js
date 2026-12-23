// Terraço-jardim: um vaso por projeto (a planta cresce com as tarefas feitas e murcha se o projeto fica parado),
// telescópio e cadeiras para as pausas; à noite, céu com a fase real da lua.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, rng, instances } from './kit.js';

// fase da lua: 0 = nova, .5 = cheia (mês sinódico a partir da lua nova de 6 jan 2000)
export const moonPhase = (ts = Date.now()) => { const p = ((ts - Date.UTC(2000, 0, 6, 18, 14)) / 86400_000 / 29.530588853) % 1; return p < 0 ? p + 1 : p; };

const LEAF = { ok: '#4f9a6b', sede: '#b5a742', murcha: '#94714a' };
// saúde da planta: verde até 2 dias sem atividade, com sede até ficar "parado há muito", depois murcha
export function plantOf(p, staleDays) {
  const days = (Date.now() - p.lastActivity) / 86400_000, limit = staleDays || 7;
  const health = p.status === 'done' || days < 2 ? 'ok' : days < limit ? 'sede' : 'murcha';
  return { stage: p.status === 'done' ? 5 : p.progress.total ? Math.min(4, Math.floor(p.progress.pct / 25) + 1) : 1, health };
}

function makePlant(kit, { stage, health, color }) {
  const g = new THREE.Group(), leafM = kit.mat(LEAF[health], { side: THREE.DoubleSide }), h = .12 + stage * .1;
  const add = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const stem = new THREE.Group(); g.add(stem);
  // caule e folhas (e pétalas) numa só malha por cor
  const leaves = [], petals = [], M = new THREE.Object3D();
  const part = (list, geo, x, y, z, set) => { M.position.set(x, y, z); M.rotation.set(0, 0, 0, 'YXZ'); M.scale.set(1, 1, 1); set?.(M); M.updateMatrix(); list.push(geo.applyMatrix4(M.matrix)); };
  const flush = (list, m) => { if (!list.length) return; add(mergeGeometries(list), m, 0, 0, 0, stem); for (const x of list) x.dispose(); };
  part(leaves, new THREE.CylinderGeometry(.012, .018, h, 6), 0, h / 2, 0);
  for (let i = 0; i < 1 + stage * 2; i++) {
    const a = i * 2.4, y = h * (.25 + .7 * i / (1 + stage * 2));
    part(leaves, new THREE.SphereGeometry(.075 + stage * .008, 8, 5), Math.sin(a) * .08, y, Math.cos(a) * .08, (l) => { l.scale.set(.55, .25, 1.15); l.rotation.set(health === 'ok' ? -.35 : .7, a, 0, 'YXZ'); });
  }
  flush(leaves, leafM);
  if (stage >= 4) {
    const petal = kit.mat(health === 'ok' ? color : '#b89a78'), n = stage === 5 ? 7 : 4, r = stage === 5 ? .075 : .04;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; part(petals, new THREE.SphereGeometry(r * .62, 8, 6), Math.sin(a) * r, h + .02, Math.cos(a) * r, (o) => { o.scale.y = .55; }); }
    flush(petals, petal);
    add(new THREE.SphereGeometry(r * .55, 10, 8), kit.mat('#e8b43c'), 0, h + .035, 0, stem);
  }
  if (health !== 'ok') stem.rotation.z = health === 'sede' ? .22 : .6;
  g.userData.stem = stem; g.userData.lean = stem.rotation.z;
  return g;
}

export function terraco(k) {
  const { W, D } = k, rand = rng(23);
  k.floor((g, s) => {
    g.fillStyle = '#a9835d'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#b08a63', '#a47d57', '#ab855f', '#9f7852'][i]; g.fillRect(0, i * s / 4, s, s / 4 - 3); }
    g.fillStyle = 'rgba(60,35,15,.45)'; for (let i = 0; i < 4; i++) g.fillRect(0, (i + 1) * s / 4 - 3, s, 3);
  }, 128, 1.1);

  // guarda de vidro à frente e à direita
  const metal = k.mat('#3a3d42', { metalness: .5, roughness: .4 });
  const glass = new THREE.MeshStandardMaterial({ color: '#cfeaf5', transparent: true, opacity: .2, roughness: .05, depthWrite: false });
  const rail = (len, x, z, ry) => {
    k.box(len, .05, .07, metal, x, 1.0, z, ry); k.box(len, .8, .02, glass, x, .55, z, ry).castShadow = false;
    const n = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i <= n; i++) { const o = (i / n - .5) * len; k.box(.05, 1, .05, metal, ry ? x : x + o, .5, ry ? z + o : z); }
  };
  rail(W, W / 2, D - .03, 0); rail(D, W - .03, D / 2, Math.PI / 2);

  // vasos: ao longo da guarda da frente, depois à direita e à esquerda
  const slots = [];
  const nf = Math.floor((W - .9) / .92) + 1;
  const place = [];
  for (let i = 0; i < nf; i++) place.push([.45 + i * (W - .9) / Math.max(1, nf - 1), D - .42]);
  for (const x of [W - .45, .45]) for (let i = 0; i < 3; i++) place.push([x, D - 1.4 - i * .95]);
  const clay = k.mat('#b36a45'), soil = k.mat('#4a3425', { roughness: 1 });
  for (const [x, z] of place) {
    const pot = k.cyl(.17, .13, .26, clay, x, .13, z);
    const holder = new THREE.Group(); k.add(holder, x, .29, z);
    const el = document.createElement('div'); el.className = 'trophy-tag plant-tag';
    const tag = new CSS2DObject(el); tag.center.set(.5, 0); tag.visible = false; k.add(tag, x, .1, z + .2); k.office.signs.push(tag);
    const hot = { object: holder, action: 'projeto', id: null }, hotPot = { object: pot, action: 'projeto', id: null };
    k.office.hotspots.push(hot, hotPot);
    slots.push({ holder, tag, hot, hotPot, key: '', plant: null, grow: 1, phase: rand() * 6 });
  }

  instances(k.group, new THREE.CylinderGeometry(.185, .185, .05, 16), clay, place.map(([x, z]) => new THREE.Vector3(x, .26, z)));
  instances(k.group, new THREE.CylinderGeometry(.155, .155, .02, 16), soil, place.map(([x, z]) => new THREE.Vector3(x, .285, z)));

  // telescópio num tripé
  const tel = new THREE.Group(); k.add(tel, W / 2 + 1.35, 0, 1.75, .5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, leg = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.05, 6), k.mat('#8a6a4f')); leg.position.set(Math.sin(a) * .17, .5, Math.cos(a) * .17); leg.rotation.set(-Math.cos(a) * .33, 0, Math.sin(a) * .33); leg.castShadow = true; tel.add(leg); }
  const tube = new THREE.Group(); tube.position.y = 1.08; tube.rotation.x = -.55; tel.add(tube);
  const bar = (r1, r2, len, m, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 16), m); o.rotation.x = Math.PI / 2; o.position.z = z; o.castShadow = true; tube.add(o); };
  bar(.085, .07, .75, k.mat('#f2ece2', { roughness: .35 }), .15); bar(.095, .095, .07, k.mat('#d9774b'), .52); bar(.03, .035, .16, metal, -.29);

  // cadeiras, mesinha e regador
  k.piece('loungeChairRelax', W / 2 - 1.35, 2.5, .15); k.piece('loungeChairRelax', W / 2 - .05, 2.65, -.1);
  k.cyl(.2, .2, .03, k.mat('#efe8dc'), W / 2 - .72, .42, 2.95, 20); k.cyl(.025, .025, .42, metal, W / 2 - .72, .21, 2.95, 8);
  const can = k.mat('#4f7fd1', { metalness: .3, roughness: .4 });
  k.cyl(.09, .1, .17, can, W / 2 + .95, .085, 4.35); const spout = k.cyl(.012, .02, .22, can, W / 2 + 1.09, .13, 4.35, 8); spout.rotation.z = -.8;

  // fio de luzes em postes
  const bulbM = new THREE.MeshBasicMaterial({ color: '#ffe2a0' }), corners = [[.2, .3], [W - .15, .3], [W - .15, D - .15], [.2, D - .15]];
  for (const [x, z] of corners) k.cyl(.025, .025, 2.6, metal, x, 1.3, z, 8);
  const cordM = k.mat('#2f2b28'), bulbs = [];
  for (const [a, b] of [[0, 1], [1, 2], [3, 0], [0, 2]]) {
    const A = new THREE.Vector3(corners[a][0], 2.55, corners[a][1]), B = new THREE.Vector3(corners[b][0], 2.55, corners[b][1]);
    const M = A.clone().lerp(B, .5); M.y -= .55; const c = new THREE.QuadraticBezierCurve3(A, M, B);
    k.mesh(new THREE.TubeGeometry(c, 18, .008, 4), cordM, 0, 0, 0).castShadow = false;
    const n = Math.round(A.distanceTo(B) / .6);
    for (let i = 1; i < n; i++) { const p = c.getPoint(i / n); p.y -= .05; bulbs.push(p); }
  }
  instances(k.group, new THREE.SphereGeometry(.04, 8, 6), bulbM, bulbs);

  // céu da noite: estrelas, lua com a fase verdadeira e uma estrela cadente de vez em quando
  const night = new THREE.Group(); k.group.add(night);
  const cloud = (n, size, color, pos) => {
    const arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) arr.set(pos(i), i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const m = new THREE.PointsMaterial({ color, size, transparent: true, opacity: .9, depthWrite: false });
    const o = new THREE.Points(geo, m); o.frustumCulled = false; return { o, m, arr, geo };
  };
  const stars = cloud(130, .05, '#fff6d8', () => [rand() * W, 3.4 + rand() * 1.9, rand() * D]); night.add(stars.o);
  const flies = cloud(14, .07, '#e6ff8a', () => [rand() * W, .5 + rand(), rand() * D]); night.add(flies.o);
  const seeds = Array.from({ length: 14 }, () => [.4 + rand() * (W - .8), .5 + rand() * .9, 1 + rand() * (D - 1.4), rand() * 6]);
  const moonC = canvasTex(128, 128), moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonC.tex, transparent: true, depthWrite: false }));
  moon.scale.setScalar(.85); moon.position.set(W - .9, 4.3, .9); night.add(moon);
  let moonDay = '';
  const drawMoon = () => {
    const g = moonC.g, ph = moonPhase(); g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#39405c'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill();
    // metade iluminada mais (ou menos) a elipse do terminador; a crescer, a luz vem da direita
    const waxing = ph < .5, w = Math.cos(ph * Math.PI * 2) * 52; g.fillStyle = '#fbf0cf'; g.beginPath();
    g.arc(64, 64, 52, -Math.PI / 2, Math.PI / 2, !waxing);
    g.ellipse(64, 64, Math.abs(w), 52, 0, Math.PI / 2, -Math.PI / 2, waxing ? w > 0 : w < 0); g.fill();
    moonC.tex.needsUpdate = true;
  };
  const shoot = k.mesh(new THREE.CylinderGeometry(.004, .02, .7, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }), 0, 0, 0); shoot.castShadow = false; shoot.visible = false; shoot.rotation.z = 1.1;
  let shootT = 6;

  // de dia: borboletas
  const flutter = ['#e8692c', '#4f7fd1'].map((c, i) => {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
    const wings = [-1, 1].map((s) => { const p = new THREE.Group(), w = new THREE.Mesh(new THREE.CircleGeometry(.05, 8), m); w.rotation.x = -Math.PI / 2; w.position.x = s * .045; p.add(w); g.add(p); return p; });
    k.group.add(g); return { g, wings, p: i * 3 };
  });
  // no Natal neva
  const snow = k.office.season === 'natal' ? cloud(160, .055, '#ffffff', () => [rand() * W, rand() * 4, rand() * D]) : null;
  if (snow) k.group.add(snow.o);

  const spots = [
    { ...k.spot(W / 2 + 1.1, 1.3, .5), mode: 'interact', force: false, kind: 'telescopio' },
    { ...k.spot(W / 2 - 1.35, 2.5, .15), mode: 'sit', force: false, kind: 'terraco' },
    { ...k.spot(W / 2 - .05, 2.65, -.1), mode: 'sit', force: false, kind: 'terraco' },
    { ...k.spot(W / 2 + .75, D - 1.0, 0), mode: 'interact', force: false, kind: 'regar' },
    { ...k.spot(W / 2 - 1.2, D - 1.0, .2), mode: 'stand', force: false, kind: 'terraco' },
  ];
  return {
    spots,
    tick(dt, t) {
      const dark = k.office.day < .35;
      night.visible = dark; bulbM.color.set(dark ? '#ffe2a0' : '#d8cfbd');
      for (const s of slots) if (s.plant) {
        s.grow = Math.min(1, s.grow + dt * 1.2); s.plant.scale.setScalar(.2 + .8 * (1 - (1 - s.grow) ** 3));
        s.plant.userData.stem.rotation.z = s.plant.userData.lean + Math.sin(t * 1.1 + s.phase) * .035;
      }
      tube.rotation.y = Math.sin(t * .15) * .35;
      if (dark) {
        const d = new Date().toDateString(); if (d !== moonDay) { moonDay = d; drawMoon(); }
        stars.m.opacity = .7 + Math.sin(t * 1.7) * .2;
        seeds.forEach(([x, y, z, p], i) => flies.arr.set([x + Math.sin(t * .5 + p) * .35, y + Math.sin(t * .8 + p * 2) * .2, z + Math.cos(t * .4 + p) * .3], i * 3));
        flies.geo.attributes.position.needsUpdate = true; flies.m.opacity = .5 + Math.sin(t * 2.5) * .4;
        shootT -= dt; const u = -shootT / .8; shoot.visible = u > 0 && u < 1;
        if (shoot.visible) { shoot.position.set(W * (.9 - u * .7), 5 - u * 1.2, 1.2); shoot.material.opacity = 1 - u; }
        if (u >= 1) shootT = 14 + Math.random() * 20;
      } else shoot.visible = false;
      for (const b of flutter) {
        b.g.visible = !dark && !snow; const a = t * .5 + b.p;
        b.g.position.set(W / 2 + Math.sin(a) * W * .38, .8 + Math.sin(a * 2.7) * .25, D - 1 + Math.cos(a * 1.3) * .7); b.g.rotation.y = a;
        b.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 16 + b.p) * .9; });
      }
      if (snow) { for (let i = 0; i < 160; i++) { snow.arr[i * 3 + 1] -= dt * (.45 + (i % 5) * .08); snow.arr[i * 3] += Math.sin(t + i) * dt * .08; if (snow.arr[i * 3 + 1] < 0) snow.arr[i * 3 + 1] = 4; } snow.geo.attributes.position.needsUpdate = true; }
    },
    update(data) {
      const plants = data.plants || [];
      slots.forEach((s, i) => {
        const p = plants[i], key = p ? JSON.stringify(p) : ''; if (key === s.key) return;
        const first = s.key === '' || !p || JSON.parse(s.key).id !== p.id || JSON.parse(s.key).stage !== p.stage; s.key = key;
        if (s.plant) { s.plant.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); s.holder.remove(s.plant); s.plant = null; }
        s.hot.id = s.hotPot.id = p?.id || null; s.tag.visible = !!p;
        if (!p) return;
        s.plant = makePlant(k, p); s.holder.add(s.plant); s.grow = first ? 0 : 1;
        s.tag.element.textContent = p.name; s.tag.element.style.setProperty('--tc', LEAF[p.health]);
      });
    },
  };
}
