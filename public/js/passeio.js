// Passear: andar pelo escritório em primeira pessoa (WASD ou setas, rato para olhar, E para falar, Esc para sair).
// Com o dedo: manípulo em baixo à esquerda para andar, arrastar o resto do ecrã para olhar, botão para falar.
import * as THREE from 'three';
import { $ } from './ui.js';

const EYE = 1.42, SPEED = 3, RADIUS = .24;
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }, TURN = { ArrowLeft: 1, ArrowRight: -1 };

export function createWalk({ scene, camera, canvas, office, workers, talk, onToggle }) {
  const hud = $('#walk-hud'), hint = $('#walk-hint'), pad = $('#walk-stick'), knob = pad.firstElementChild, talkBtn = $('#walk-talk'), keys = new Set(), touch = matchMedia('(pointer: coarse)');
  let on = false, yaw = 0, pitch = 0, saved = null, boxes = [], built = null, drag = null, locked = false, bob = 0, looked = 0, stick = null; // stick: { id, x, z } com x e z entre -1 e 1
  const lens = () => (innerWidth < innerHeight ? 78 : 62);
  // obstáculos: caixas de tudo o que está à altura da cintura
  const collect = () => {
    if (built === office.buildId) return; built = office.buildId; boxes = []; office.root.updateMatrixWorld(true);
    const b = new THREE.Box3();
    office.lowpoly.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.castShadow) return; b.setFromObject(o); if (b.min.y < 1 && b.max.y > .35) boxes.push([b.min.x - RADIUS, b.max.x + RADIUS, b.min.z - RADIUS, b.max.z + RADIUS]); });
  };
  const blocked = (x, z) => { const m = office.bounds; return x < m.xMin + .3 || x > m.xMax - .35 || z < m.zMin + .3 || z > m.zMax - .35 || boxes.some(([a, b, c, d]) => x > a && x < b && z > c && z < d); };
  // com paredes a sério, os balões de quem está noutra sala não se veem
  const tags = [];
  const hideTags = (now) => {
    if (now - looked < 200) return; looked = now; const p = new THREE.Vector3(); showTags();
    scene.traverseVisible((o) => { if (o.isCSS2DObject && !office.shell?.sees(camera.position, o.getWorldPosition(p))) { o.element.classList.add('walled'); tags.push(o.element); } });
  };
  const showTags = () => { for (const el of tags) el.classList.remove('walled'); tags.length = 0; };
  const nearest = () => { let best = null, bd = 2; for (const w of workers()) { const d = Math.hypot(w.group.position.x - camera.position.x, w.group.position.z - camera.position.z); if (d < bd && office.shell?.sees(camera.position, w.group.position) !== false) { bd = d; best = w; } } return best; };
  const setStick = (s) => { stick = s; knob.style.transform = s ? `translate(${s.x * 38}px, ${-s.z * 38}px)` : ''; };
  const release = () => { keys.clear(); drag = null; setStick(null); };
  const stop = () => {
    if (!on) return; on = false; release(); hud.hidden = true; document.body.classList.remove('walking'); if (document.pointerLockElement) document.exitPointerLock(); office.setWalking(false); showTags();
    camera.rotation.order = 'XYZ'; camera.fov = saved.fov; camera.position.copy(saved.pos); camera.quaternion.copy(saved.q); camera.updateProjectionMatrix(); onToggle(false);
  };
  // movimento cru do rato: no Windows, o browser recentra o ponteiro e às vezes conta esse salto como se fosse da mão
  const grab = async () => { try { await canvas.requestPointerLock?.({ unadjustedMovement: true }); } catch { try { await canvas.requestPointerLock?.(); } catch { /* sem rato preso, arrasta-se */ } } };
  const start = () => {
    if (on) return; office.setWalking(true); collect(); saved = { pos: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov }; on = true; locked = false;
    const h = office.hall; camera.position.set(h.x, EYE, h.z); yaw = .75; pitch = -.06; camera.fov = lens(); camera.rotation.order = 'YXZ'; camera.updateProjectionMatrix();
    hud.hidden = false; document.body.classList.add('walking'); onToggle(true); if (!touch.matches) grab();
  };
  addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.code === 'Escape') { e.stopPropagation(); stop(); return; }
    if (e.code === 'KeyE') { const w = nearest(); if (w) talk.say(w); }
    if (e.code in MOVE || e.code in TURN) { keys.add(e.code); e.preventDefault(); }
  }, true);
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', release);
  addEventListener('resize', () => { if (on) camera.fov = lens(); }); // o main.js atualiza a projeção a seguir
  const look = (dx, dy) => { yaw -= dx * .0028; pitch = Math.max(-1.2, Math.min(1.1, pitch - dy * .0028)); };
  // um salto isolado, muito maior do que o ritmo da mão, não é da mão: ignora-se (dois seguidos já contam)
  let pace = 0, skipped = false;
  const mouse = (dx, dy) => { const d = Math.hypot(dx, dy); if (d > 200 && d > pace * 6 + 60 && !skipped) { skipped = true; return; } skipped = false; pace += (d - pace) * .3; look(dx, dy); };
  // com o rato preso olha-se a mexer; se o browser não deixar, arrasta-se
  canvas.addEventListener('pointerdown', (e) => { if (on && !document.pointerLockElement && (!drag || drag.id === e.pointerId)) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: e.pointerType === 'touch' ? 1.7 : 1 }; });
  addEventListener('pointermove', (e) => { if (!on) return; if (document.pointerLockElement) mouse(e.movementX, e.movementY); else if (drag?.id === e.pointerId) { look((e.clientX - drag.x) * drag.k, (e.clientY - drag.y) * drag.k); drag.x = e.clientX; drag.y = e.clientY; } });
  // manípulo: cada dedo tem o seu pointerId, por isso pode-se andar e olhar ao mesmo tempo
  const steer = (e) => {
    const r = pad.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 38, z = -(e.clientY - r.top - r.height / 2) / 38, l = Math.hypot(x, z), k = l < .18 ? 0 : 1 / Math.max(1, l);
    setStick({ id: e.pointerId, x: x * k, z: z * k });
  };
  pad.addEventListener('pointerdown', (e) => { if (!on || stick) return; e.preventDefault(); steer(e); });
  addEventListener('pointermove', (e) => { if (stick?.id === e.pointerId) steer(e); });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (drag?.id === e.pointerId) drag = null; if (stick?.id === e.pointerId) setStick(null); });
  talkBtn.addEventListener('click', () => { const w = on && nearest(); if (w) talk.say(w); });
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { locked = true; pace = 0; skipped = false; } else if (locked && on) stop(); });
  $('#walk-exit').addEventListener('click', stop);
  return {
    start, stop, get on() { return on; },
    tick(dt) {
      if (!on) return; collect();
      let x = 0, z = 0; for (const k of keys) { if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } if (TURN[k]) yaw += TURN[k] * dt * 1.9; }
      if (stick) { x += stick.x; z += stick.z; }
      const l = Math.hypot(x, z), v = Math.min(1, l), p = camera.position; // v: o manípulo a meio anda mais devagar
      if (l) {
        const s = SPEED * dt * v / l, dx = (x * Math.cos(yaw) - z * Math.sin(yaw)) * s, dz = (-x * Math.sin(yaw) - z * Math.cos(yaw)) * s, inside = blocked(p.x, p.z);
        if (inside || !blocked(p.x + dx, p.z)) p.x += dx; if (inside || !blocked(p.x, p.z + dz)) p.z += dz; bob += dt * 9 * v;
      }
      p.y = EYE + Math.sin(bob) * .018; camera.rotation.set(pitch, yaw, 0);
      hideTags(performance.now()); const w = nearest();
      if (!touch.matches) { const t = w ? `E para falar com ${w.look.name}` : 'WASD ou setas para andar · rato para olhar · Esc para sair'; if (hint.textContent !== t) hint.textContent = t; return; }
      const t = w ? `${w.look.name} está ao pé de ti` : 'Usa o manípulo para andar e arrasta o ecrã para olhar'; if (hint.textContent !== t) hint.textContent = t; talkBtn.disabled = !w;
    },
  };
}
