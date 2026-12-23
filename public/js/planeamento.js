// Sala de planeamento: calendário dos prazos, mapa do ritmo de trabalho e mesa para quem tem um prazo a chegar.
// Coordenadas locais como nas outras salas, mas a porta fica em z = D (a parede dos quadros é a do fundo, z = 0).
import * as THREE from 'three';
import { daysTo, daysText } from './prazos.js';

// rampa sequencial (um só tom, claro → escuro) para os minutos ativos por hora
export const HEAT = ['#e6edf6', '#94b1e1', '#6b92d4', '#3a66ba', '#1b3a7a'];
export const heatStep = (min) => (min <= 0 ? 0 : min <= 10 ? 1 : min <= 30 ? 2 : min <= 50 ? 3 : 4);

function fit(g, text, max) {
  let t = text; while (g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2);
  return t === text ? t : t + '…';
}

export function planeamento(k) {
  const { W, D } = k;
  k.floor((g, s) => {
    g.fillStyle = '#71869c'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#7b90a6'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 90; i++) g.fillRect((i * 37) % s, (i * 71) % s, 2, 5);
  }, 128, 1.6);

  const wood = k.mat('#8a6a4f'), dark = k.mat('#2f2b28', { roughness: .5 });
  // os dois quadros da parede do fundo: clicar abre a agenda e o ritmo
  const board = (x, action) => {
    const frame = k.box(2.86, 2.06, .06, wood, x, 1.6, .04);
    const s = k.screen(2.74, 1.94, 822, 582, x, 1.6, .075);
    k.office.hotspots.push({ object: frame, action }, { object: s.mesh, action });
    return s;
  };
  const cal = board(1.68, 'agenda'), rit = board(4.72, 'ritmo');

  const drawCal = (deadlines) => {
    const g = cal.g, now = new Date(), y = now.getFullYear(), m = now.getMonth();
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, 822, 582);
    g.fillStyle = '#d9774b'; g.fillRect(0, 0, 822, 74);
    g.fillStyle = '#fff'; g.font = '700 40px "Space Grotesk", sans-serif'; g.textAlign = 'left';
    const title = now.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }); g.fillText(title[0].toUpperCase() + title.slice(1), 24, 52);
    const first = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), rows = Math.ceil((first + n) / 7);
    const cw = 774 / 7, ch = 440 / rows;
    g.font = '600 20px "Space Grotesk", sans-serif'; g.fillStyle = '#847b72'; g.textAlign = 'center';
    ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].forEach((d, i) => g.fillText(d, 24 + cw * (i + .5), 104));
    for (let d = 1; d <= n; d++) {
      const i = first + d - 1, x = 24 + (i % 7) * cw, yy = 120 + ((i / 7) | 0) * ch, today = d === now.getDate();
      g.fillStyle = today ? '#1d1b19' : i % 7 > 4 ? '#efe6d8' : '#fff'; g.fillRect(x + 3, yy + 3, cw - 6, ch - 6);
      g.fillStyle = today ? '#fbf6ee' : d < now.getDate() ? '#b5ab9d' : '#4a4540'; g.font = '700 24px "Space Grotesk", sans-serif'; g.textAlign = 'left';
      g.fillText(String(d), x + 12, yy + 32);
      const here = deadlines.filter((p) => { const t = new Date(p.ts); return t.getFullYear() === y && t.getMonth() === m && t.getDate() === d; });
      here.slice(0, 2).forEach((p, j) => {
        g.fillStyle = p.color; g.fillRect(x + 8, yy + 40 + j * 22, 6, 18);
        g.fillStyle = today ? '#fbf6ee' : '#1d1b19'; g.font = '600 15px "Space Grotesk", sans-serif'; g.fillText(fit(g, p.name, cw - 34), x + 18, yy + 54 + j * 22);
      });
    }
    cal.tex.needsUpdate = true;
  };
  const drawRit = (stats) => {
    const g = rit.g; g.textAlign = 'left';
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, 822, 582);
    g.fillStyle = '#1d1b19'; g.font = '700 40px "Space Grotesk", sans-serif'; g.fillText('Ritmo', 24, 52);
    const days = stats?.days || [], total = days.slice(-7).reduce((a, d) => a + d.minutes, 0);
    g.textAlign = 'right'; g.font = '500 24px "Space Grotesk", sans-serif'; g.fillStyle = '#4a4540';
    g.fillText(`${Math.round(total / 60)} h nos últimos 7 dias`, 798, 50); g.textAlign = 'left';
    const cw = 716 / 24, ch = 456 / Math.max(1, days.length);
    days.forEach((d, i) => {
      g.fillStyle = '#847b72'; g.font = '500 17px "JetBrains Mono", monospace';
      const dt = new Date(d.ts); g.fillText(`${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`, 20, 90 + i * ch + ch * .65);
      d.hours.forEach((v, h) => { g.fillStyle = HEAT[heatStep(v)]; g.fillRect(84 + h * cw, 90 + i * ch, cw - 2, ch - 2); });
    });
    g.fillStyle = '#847b72'; g.font = '500 17px "JetBrains Mono", monospace';
    for (const h of [0, 6, 12, 18]) g.fillText(`${h}h`, 84 + h * cw, 570);
    rit.tex.needsUpdate = true;
  };

  // faixa por cima dos quadros: o próximo prazo
  k.box(W - .5, .3, .06, dark, W / 2, 2.86, .04);
  const strip = k.screen(W - .6, .24, 1200, 50, W / 2, 2.86, .075);
  const drawStrip = (list) => {
    const g = strip.g; g.fillStyle = '#14161c'; g.fillRect(0, 0, 1200, 50); g.textAlign = 'center'; g.font = '600 30px "JetBrains Mono", monospace';
    const p = list[0], d = p && daysTo(p.ts);
    g.fillStyle = !p ? '#7f8894' : d <= 3 ? '#ff8b6b' : '#ffd27a';
    g.fillText(p ? `PRÓXIMO PRAZO · ${fit(g, p.name, 480)} · ${daysText(d)}` : 'SEM PRAZOS MARCADOS', 600, 36);
    strip.tex.needsUpdate = true;
  };
  drawCal([]); drawRit(null); drawStrip([]);

  // mesa comprida com papéis, notas coladas, canecas e uma ampulheta
  const tx = W / 2, tz = 2.95;
  k.box(2.7, .06, 1.15, k.mat('#c08c5a', { roughness: .5 }), tx, .76, tz);
  for (const s of [-1, 1]) k.box(.08, .73, .9, dark, tx + s * 1.15, .365, tz);
  const paper = k.mat('#fbf6ee');
  [[-.75, -.2, .2], [-.35, .22, -.15], [.35, -.22, .1], [.85, .2, -.25]].forEach(([dx, dz, r]) => { k.box(.24, .008, .32, paper, tx + dx, .795, tz + dz, r); });
  ['#fff27a', '#ffb3a1', '#b9e8c9', '#bcd4ff'].forEach((c, i) => k.box(.1, .006, .1, k.mat(c), tx - .15 + (i % 2) * .13, .795, tz - .05 + (i / 2 | 0) * .13, i * .2));
  const glassM = new THREE.MeshStandardMaterial({ color: '#dff1f7', transparent: true, opacity: .35, roughness: .1, depthWrite: false });
  const hg = new THREE.Group(); k.add(hg, tx + .1, .79, tz + .32);
  const cone = (m, r, h, y, flip) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), m); o.position.y = y; if (flip) o.rotation.x = Math.PI; hg.add(o); return o; };
  for (const y of [.01, .3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .02, 18), wood); c.position.y = y; c.castShadow = true; hg.add(c); }
  cone(glassM, .07, .14, .09); cone(glassM, .07, .14, .22, true);
  const sandM = k.mat('#e8b43c'), low = cone(sandM, .058, .1, .07), up = cone(sandM, .058, .1, .24, true);

  const seats = [[tx - .75, tz - .95, 0], [tx + .75, tz - .95, 0], [tx - .75, tz + .95, Math.PI], [tx + .75, tz + .95, Math.PI]];
  for (const [x, z, f] of seats) k.piece('chairDesk', x, z, f);
  k.piece('pottedPlant', W - .5, D - .55, .6); k.piece('bookcaseOpen', .3, 3.6, Math.PI / 2);

  const spots = [
    ...seats.map(([x, z, f]) => k.spot(x, z, f, { mode: 'sit', kind: 'planeamento' })),
    k.spot(1.68, .95, Math.PI, { mode: 'act', act: { clip: 'interact', rest: 'idle', period: 4, on: 1.6 } }),
  ];
  let sand = 0;
  return {
    spots,
    tick(dt, t, occ) {
      // a ampulheta só corre quando há alguém a planear; quando acaba, vira-se
      if (![0, 1, 2, 3, 4].some(occ)) return;
      sand += dt / 40; if (sand >= 1.03) sand = 0;
      const u = Math.min(1, sand); low.scale.setScalar(Math.max(.05, u)); low.position.y = .02 + .05 * u; up.scale.setScalar(Math.max(.05, 1 - u)); up.position.y = .155 + .085 * (1 - u);
      hg.rotation.z = sand > 1 ? Math.PI * (sand - 1) / .03 : 0;
    },
    update(data) {
      const list = data.deadlines || [], day = new Date().toDateString();
      const a = day + JSON.stringify(list); if (a !== this._a) { this._a = a; drawCal(list); drawStrip(list.filter((p) => !p.done)); }
      const b = JSON.stringify(data.stats?.days); if (b !== this._b) { this._b = b; drawRit(data.stats); }
    },
  };
}
