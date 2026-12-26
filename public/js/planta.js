// Planta do escritório no canto: discreta em repouso, cresce ao passar o rato e deixa ir às salas e às pessoas.
import * as THREE from 'three';
import { $ } from './ui.js';

const W = 440, PAD = 6;
const short = (r) => { const n = r.name.replace(/^Sala de /, ''); return n[0].toUpperCase() + n.slice(1); };

// people() → [{ id, name, project, color, urgent, pos }]
export function createPlan({ office, people, camera, controls, walking, goRoom, goPoint, goPerson }) {
  const el = $('#minimap'), cv = el.querySelector('canvas'), info = $('#mm-info'), wx = $('#mm-wx'), g = cv.getContext('2d');
  let open = false, view = null, over = null, at = null, drag = null, touch = false; // over: { room } ou { person }
  const inRoom = (r) => people().filter((p) => office.roomAt(p.pos) === r);

  function draw() {
    el.hidden = !office.rooms.length; if (el.hidden) return;
    const b = office.bounds, dpr = Math.min(2, devicePixelRatio || 1), s = (W - PAD * 2) / (b.xMax - b.xMin), H = Math.round((b.zMax - b.zMin) * s + PAD * 2);
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; el.style.setProperty('--ratio', H / W); }
    const X = (x) => PAD + (x - b.xMin) * s, Z = (z) => PAD + (z - b.zMin) * s, m = office.main, h = office.hall, big = open ? 1 : 1.7;
    view = { s, b }; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const rect = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); };
    rect(m.xMin, m.zMin, m.xMax, m.zMax, '#dbe6f4'); rect(h.x0, m.zMin, h.x1, h.z1, '#eef3fa'); rect(m.xMin, h.z0, h.xEnd, h.z1, '#eef3fa');
    g.fillStyle = '#b9cbe4'; for (const st of office.stations) { const p = st.group.position; g.fillRect(X(p.x) - 7, Z(p.z) - 4, 14, 8); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const r of office.rooms) {
      const hot = over?.room === r; rect(r.x0, r.z0, r.x1, r.z1, hot ? '#2450a4' : '#ffffff');
      g.strokeStyle = '#2450a4'; g.lineWidth = big; g.strokeRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * s, (r.z1 - r.z0) * s);
      // a porta é a falha na parede
      const d = .65 * s, dx = X(r.door.x), dz = Z(r.door.z); g.strokeStyle = '#eef3fa'; g.lineWidth = big + 1.5; g.beginPath(); if (r.side === 'right') { g.moveTo(dx, dz - d); g.lineTo(dx, dz + d); } else { g.moveTo(dx - d, dz); g.lineTo(dx + d, dz); } g.stroke();
      if (open) { g.fillStyle = hot ? '#ffffff' : '#34466f'; g.font = '600 11.5px "Space Grotesk", sans-serif'; g.fillText(short(r), X((r.x0 + r.x1) / 2), Z(r.z1) - 11, (r.x1 - r.x0) * s - 5); }
    }
    // para onde se está a olhar
    const on = walking(), eye = on ? camera.position : controls.target, ex = X(eye.x), ez = Z(eye.z);
    if (ex > 0 && ex < W && ez > 0 && ez < H) {
      const f = camera.getWorldDirection(new THREE.Vector3()), a = Math.atan2(f.z, f.x), R = 34 * big; g.fillStyle = 'rgba(243,181,46,.45)'; g.beginPath(); g.moveTo(ex, ez); g.arc(ex, ez, R, a - .5, a + .5); g.fill();
      g.fillStyle = '#14264f'; g.beginPath(); g.arc(ex, ez, (on ? 5 : 3) * big, 0, 7); g.fill();
    }
    for (const p of people()) {
      const hot = over?.person?.id === p.id; g.beginPath(); g.arc(X(p.pos.x), Z(p.pos.z), (hot ? 7.5 : 5) * big, 0, 7); g.fillStyle = p.color; g.fill();
      g.strokeStyle = p.urgent ? '#c2431c' : '#ffffff'; g.lineWidth = (p.urgent ? 2.6 : 1.6) * big; g.stroke();
    }
  }
  function describe() {
    let t = '';
    if (over?.person) t = `${over.person.name}, ${over.person.project}${over.person.urgent ? ': precisa de ti' : ''}`;
    else if (over?.room) { const l = inRoom(over.room); t = `${over.room.name}: ${l.length ? l.map((p) => p.name).join(', ') : 'sem ninguém agora'}`; }
    info.textContent = t; info.hidden = !t; wx.classList.toggle('away', !!t); cv.style.cursor = over ? 'pointer' : 'crosshair';
  }
  const setOver = (o) => { if (o?.room === over?.room && o?.person?.id === over?.person?.id) return; over = o; describe(); draw(); };
  const setOpen = (v) => { if (open === v) return; open = v; el.classList.toggle('open', v); if (!v) { over = null; describe(); } draw(); };
  const point = (e) => { const r = cv.getBoundingClientRect(), k = W / r.width; return new THREE.Vector3(((e.clientX - r.left) * k - PAD) / view.s + view.b.xMin, 0, ((e.clientY - r.top) * k - PAD) / view.s + view.b.zMin); };
  const find = (p, reach = 10) => {
    const near = people().map((q) => ({ q, d: Math.hypot(q.pos.x - p.x, q.pos.z - p.z) * view.s })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < reach) return { person: near.q };
    const room = office.roomAt(p); return room ? { room } : null;
  };
  const go = (o, p) => { if (o?.person) goPerson(o.person.id); else if (o?.room) goRoom(o.room); else if (p) goPoint(p); };

  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setOpen(true); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) { setOpen(false); if (document.activeElement === cv) cv.blur(); } });
  cv.addEventListener('pointerdown', (e) => {
    if (!view || e.button) return; touch = e.pointerType !== 'mouse' && !open; if (touch) { setOpen(true); return; } // com o dedo, o primeiro toque só abre
    at = point(e); drag = { x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!view) return; const p = point(e);
    if (drag) { if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.moved = true; setOver(null); } if (drag.moved) goPoint(p); return; }
    setOver(find(p));
  });
  cv.addEventListener('pointerup', (e) => {
    if (touch) { touch = false; return; } // foi o toque que a abriu: fica aberta
    const finger = e.pointerType !== 'mouse', picked = drag && !drag.moved; if (picked) go(find(at, finger ? 16 : 10), at); drag = null;
    if (finger ? picked : !el.matches(':hover')) setOpen(false);
  });
  cv.addEventListener('pointercancel', () => { drag = null; touch = false; });
  addEventListener('pointerdown', (e) => { if (open && !el.contains(e.target)) setOpen(false); });
  // teclado: as setas percorrem as salas, Enter vai até lá
  cv.addEventListener('focus', () => { if (cv.matches(':focus-visible')) setOpen(true); }); cv.addEventListener('blur', () => { if (!el.matches(':hover')) setOpen(false); });
  cv.addEventListener('keydown', (e) => {
    const l = office.rooms, step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); setOpen(true); const i = l.indexOf(over?.room); setOver({ room: l[i < 0 ? 0 : (i + step + l.length) % l.length] }); } else if (e.key === 'Enter' && over) go(over);
  });
  setInterval(() => { draw(); if (over) describe(); }, 300);
  return { draw };
}

// menu “Explorar”: em baixo, abre para cima com as vistas e as brincadeiras
export function createDock(actions) {
  const el = $('#dock'), btn = $('#dock-toggle'), panel = $('#dock-panel');
  const set = (v) => { el.classList.toggle('open', v); btn.setAttribute('aria-expanded', String(v)); panel.inert = !v; };
  btn.addEventListener('click', () => set(!el.classList.contains('open')));
  for (const [id, run, stay] of actions) $(id).addEventListener('click', () => { if (!stay) { set(false); document.activeElement?.blur(); } run(); });
  addEventListener('pointerdown', (e) => { if (!el.contains(e.target)) set(false); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('open')) { e.stopPropagation(); set(false); btn.focus(); } });
  set(false);
}
