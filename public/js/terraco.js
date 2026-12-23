// Terraço: central de energia. Os tokens são a energia do escritório: o contador compara o gasto de hoje com o habitual,
// os painéis solares acesos são a parte da entrada que veio da cache e a turbina roda com quem está a trabalhar.
// Também há telescópio (para a cidade) e cadeiras para as pausas; à noite, céu com a fase real da lua.
import * as THREE from 'three';
import { canvasTex, rng, instances } from './kit.js';
import { fmtTokens } from './ui.js';

// fase da lua: 0 = nova, .5 = cheia (mês sinódico a partir da lua nova de 6 jan 2000)
export const moonPhase = (ts = Date.now()) => { const p = ((ts - Date.UTC(2000, 0, 6, 18, 14)) / 86400_000 / 29.530588853) % 1; return p < 0 ? p + 1 : p; };

// contas da energia: gasto novo de hoje, média dos outros dias com atividade e parte da entrada lida da cache
export function energyFacts(energy) {
  const today = energy.days.at(-1), before = energy.days.slice(0, -1).map((d) => d.used).filter(Boolean);
  const usual = before.length ? before.reduce((a, b) => a + b, 0) / before.length : 0, read = today.input + today.cacheRead;
  return { today, usual, ratio: usual ? today.used / usual : null, share: read ? today.cacheRead / read : 0 };
}
export const ratioText = (r) => (r === null ? 'ainda sem dias para comparar' : `${r.toFixed(1).replace('.', ',')}× o habitual`);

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

  // painéis solares junto à guarda da frente
  const N = Math.max(5, Math.floor((W - .8) / .86)), cell = (lit) => {
    const c = canvasTex(64, 64); c.g.fillStyle = lit ? '#2f7fd6' : '#2b3138'; c.g.fillRect(0, 0, 64, 64);
    c.g.strokeStyle = lit ? '#bfe3ff' : '#49515a'; c.g.lineWidth = 2; for (const v of [0, 16, 32, 48, 64]) { c.g.beginPath(); c.g.moveTo(v, 0); c.g.lineTo(v, 64); c.g.moveTo(0, v); c.g.lineTo(64, v); c.g.stroke(); }
    return new THREE.MeshStandardMaterial({ map: c.tex, roughness: .25, metalness: .2, emissive: lit ? '#2f7fd6' : '#000000', emissiveIntensity: lit ? .35 : 0 });
  };
  const litM = cell(true), offM = cell(false), panels = [];
  for (let i = 0; i < N; i++) {
    const x = .55 + i * (W - 1.1) / (N - 1), g = new THREE.Group(); k.add(g, x, .42, D - .5); g.rotation.x = .75;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(.78, .04, .62), metal), face = new THREE.Mesh(new THREE.PlaneGeometry(.72, .56).rotateX(-Math.PI / 2), offM); face.position.y = .024; frame.castShadow = true; g.add(frame, face); panels.push(face);
    k.box(.05, .4, .05, metal, x, .2, D - .55);
    k.office.hotspots.push({ object: g, action: 'energia' });
  }

  // contador: mostrador com ponteiro, os últimos 7 dias e quem mais gastou hoje
  const bw = Math.min(2.1, W / 2 - .75), bx = .3 + bw / 2;
  for (const s of [-1, 1]) k.box(.07, 1.9, .07, metal, bx + s * (bw / 2 - .1), .95, .3);
  const back = k.box(bw + .1, 1.36, .07, k.mat('#2f3338'), bx, 1.5, .34), panel = k.screen(bw, 1.26, 672, 404, bx, 1.5, .385);
  k.office.hotspots.push({ object: back, action: 'energia' }, { object: panel.mesh, action: 'energia' });

  // turbina: mais depressa quanto mais gente a trabalhar
  const white = k.mat('#f4f1ea', { roughness: .4 }); k.cyl(.035, .06, 2.7, white, W - .7, 1.35, .65, 12);
  const rotor = new THREE.Group(); k.add(rotor, W - .7, 2.7, .75); rotor.add(new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), k.mat('#d9774b')));
  for (let i = 0; i < 3; i++) { const arm = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.09, .85, .02), white); b.position.y = .46; b.castShadow = true; arm.rotation.z = i * Math.PI * 2 / 3; arm.add(b); rotor.add(arm); }
  let spin = 0, spinGoal = 0, shown = '';
  const drawPanel = (e) => {
    const g = panel.g, font = (n, w = 600) => { g.font = `${w} ${n}px "Space Grotesk", sans-serif`; }; g.fillStyle = '#14202a'; g.fillRect(0, 0, 672, 404); g.textAlign = 'left';
    g.fillStyle = '#ffd27a'; font(26, 700); g.fillText('ENERGIA DE HOJE', 24, 42);
    if (!e) { g.fillStyle = '#e8eef2'; font(24); g.fillText('Reinicia o servidor para veres o contador.', 24, 210); panel.tex.needsUpdate = true; return; }
    const { today, ratio, share } = energyFacts(e), cx = 170, cy = 210, R = 112;
    // mostrador de 0 a 2× o habitual, com o habitual ao centro
    g.lineWidth = 20; g.strokeStyle = '#33495a'; g.beginPath(); g.arc(cx, cy, R, Math.PI, 0); g.stroke();
    if (ratio !== null) {
      const a = Math.PI * (1 + Math.min(2, ratio) / 2); g.strokeStyle = '#ffb347'; g.beginPath(); g.arc(cx, cy, R, Math.PI, a); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - R - 14); g.lineTo(cx, cy - R + 14); g.stroke();
    }
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; font(44, 700); g.fillText(fmtTokens(today.used), cx, cy + 54); g.fillStyle = '#b9c8d2'; font(20); g.fillText('tokens gastos', cx, cy + 82); font(22); g.fillStyle = '#ffd27a'; g.fillText(ratioText(ratio), cx, cy + 116); g.fillStyle = '#8cc8ff'; g.fillText(`☀ ${Math.round(share * 100)}% da cache`, cx, cy + 150);
    const max = Math.max(1, ...e.days.map((d) => d.used)); e.days.forEach((d, i) => { const h = d.used / max * 120, x = 350 + i * 43; g.fillStyle = i === e.days.length - 1 ? '#ffb347' : '#5d7c92'; g.fillRect(x, 184 - h, 31, h); g.fillStyle = '#b9c8d2'; font(18); g.fillText(new Date(d.ts).toLocaleDateString('pt-PT', { weekday: 'narrow' }), x + 15, 206); });
    g.textAlign = 'left'; font(20); g.fillStyle = '#b9c8d2'; g.fillText('Quem mais gastou hoje', 350, 250);
    e.projects.slice(0, 4).forEach((p, i) => { const y = 284 + i * 31; g.fillStyle = '#ffffff'; font(21); let n = p.name; while (n.length > 3 && g.measureText(n).width > 205) n = n.slice(0, -2) + '…'; g.fillText(n, 350, y); g.textAlign = 'right'; g.fillStyle = '#ffd27a'; g.fillText(fmtTokens(p.used), 648, y); g.textAlign = 'left'; });
    if (!e.projects.length) { g.fillStyle = '#ffffff'; font(21); g.fillText('ainda ninguém', 350, 284); }
    panel.tex.needsUpdate = true;
  };

  // telescópio num tripé
  const tel = new THREE.Group(); k.add(tel, W / 2 + 1.35, 0, 1.75, .5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, leg = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.05, 6), k.mat('#8a6a4f')); leg.position.set(Math.sin(a) * .17, .5, Math.cos(a) * .17); leg.rotation.set(-Math.cos(a) * .33, 0, Math.sin(a) * .33); leg.castShadow = true; tel.add(leg); }
  const tube = new THREE.Group(); tube.position.y = 1.08; tube.rotation.x = -.55; tel.add(tube);
  const bar = (r1, r2, len, m, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 16), m); o.rotation.x = Math.PI / 2; o.position.z = z; o.castShadow = true; tube.add(o); };
  bar(.085, .07, .75, k.mat('#f2ece2', { roughness: .35 }), .15); bar(.095, .095, .07, k.mat('#d9774b'), .52); bar(.03, .035, .16, metal, -.29);
  k.office.hotspots.push({ object: tel, action: 'cidade' });

  // cadeiras e mesinha
  k.piece('loungeChairRelax', W / 2 - 1.35, 2.5, .15); k.piece('loungeChairRelax', W / 2 - .05, 2.65, -.1);
  k.cyl(.2, .2, .03, k.mat('#efe8dc'), W / 2 - .72, .42, 2.95, 20); k.cyl(.025, .025, .42, metal, W / 2 - .72, .21, 2.95, 8);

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
    { ...k.spot(bx, 1.2, Math.PI), mode: 'interact', force: false, kind: 'energia' },
    { ...k.spot(W / 2 + .75, D - 1.3, 0), mode: 'interact', force: false, kind: 'energia' },
  ];
  // quando há festa no rio (navio.js), a equipa livre vem para aqui acenar
  const party = [[-1.9, 1.7], [-.7, 1.9], [.5, 1.7], [1.7, 1.9], [-1.3, 3.1], [1.1, 3.2]].map(([x, z], i) => k.spot(W / 2 + x, z, Math.PI, { mode: 'act', kind: 'festa', act: { clip: i % 2 ? 'cheer' : 'wave', period: 2.6 + i * .3, on: 1.8 } }));
  return {
    spots, party,
    tick(dt, t) {
      const dark = k.office.day < .35;
      night.visible = dark; bulbM.color.set(dark ? '#ffe2a0' : '#d8cfbd');
      spin += (spinGoal - spin) * Math.min(1, dt); rotor.rotation.z -= spin * dt;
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
    update({ energy, working }) {
      spinGoal = working ? Math.min(6, .8 + working * .9) : 0;
      const key = JSON.stringify([energy, new Date().getDate()]); if (key === shown) return; shown = key;
      drawPanel(energy); const on = energy ? Math.round(energyFacts(energy).share * N) : 0; panels.forEach((p, n) => { p.material = n < on ? litM : offM; });
    },
  };
}
